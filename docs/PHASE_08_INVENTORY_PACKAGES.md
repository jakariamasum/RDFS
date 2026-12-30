# Phase 08 — Inventory and relief package management

Phase 08 delivers the inventory module (stock catalogue, stock ledger and stock movements) and
relief packages (configurable household kits built from inventory items). Everything runs on the
browser-local mock repository layer; PostgreSQL / Prisma are still intentionally not wired.

`DATA_VERSION` is now **`v8`** (`rdfps:v8:*`). Old `rdfps:v7:*` demo data is ignored and a fresh
interconnected seed is created. The mock database also validates stored seed shapes and rebuilds
the version if a browser cached an older structure under the same version.

---

## 1. Domain model

All types live in `lib/types/index.ts`.

### Inventory item

`InventoryItem` rows are stock lots: the same product can exist at multiple storage locations,
grouped by `productKey`.

| Field | Meaning |
| --- | --- |
| `id` | Internal UUID. |
| `sku` | Item ID / item code shown across the workspace (unique per lot, e.g. `FD-RICE-50`, `FD-RICE-50-KHL`). |
| `productKey` | Product key shared by lots of the same product at different locations. |
| `name` | Item name. |
| `category` | `FOOD`, `WATER`, `MEDICINE`, `HYGIENE`, `CLOTHING`, `SHELTER`, `OTHER`. |
| `description` | What the item is and how it is packed. |
| `unit` | `KG`, `LITER`, `PACK`, `PIECE`, `KIT`, `SACK`. |
| `quantityOnHand` | Physical stock on hand. |
| `quantityReserved` | Quantity set aside for scheduled distributions. |
| `reorderLevel` | Minimum stock level (low-stock threshold). |
| `warehouse` | Storage location (warehouse / depot / upazila store). |
| `unitCostBdt` | Unit cost in BDT. |
| `expiryDate` | Batch expiry date or `null` for non-perishables. |
| `status` | `ACTIVE` or `INACTIVE` (enabled / disabled item). |
| `updatedAt` | Last update timestamp. |

Derived values are never stored:

- **Available** = `max(0, quantityOnHand − quantityReserved)`.
- **Usable** = available quantity excluding expired batches and disabled items.
- **Stock value** = `quantityOnHand × unitCostBdt`.
- **Stock state** (`INACTIVE`, `EXPIRED`, `OUT_OF_STOCK`, `LOW_STOCK`, `IN_STOCK`) is derived from
  status, expiry, available quantity and minimum stock.

### Inventory transaction

`InventoryTransaction` is the immutable stock ledger. `previousQuantity` and `newQuantity` track
the item's **available** quantity before and after each movement, so every ledger line reconciles.

| Field | Meaning |
| --- | --- |
| `id`, `code` | UUID and transaction ID (`TXN-2026-0001`). |
| `itemId`, `itemCode`, `itemName` | Item snapshot at the time of the movement. |
| `type` | `STOCK_RECEIVED`, `STOCK_ADJUSTMENT`, `STOCK_TRANSFER`, `STOCK_RESERVED`, `STOCK_RELEASED`, `STOCK_DISTRIBUTED`. |
| `direction` | `IN` (adds to available stock) or `OUT` (removes from available stock). |
| `quantity` | Positive quantity moved. |
| `previousQuantity`, `newQuantity` | Available stock before and after. |
| `location` | Storage location where the movement happened. |
| `destinationLocation` | Destination warehouse for a transfer (source leg only). |
| `reference` | Source document or auto-generated reference (`GRN-…`, `ADJ-…`, `TRF-…`, `RSV-…`, `RLS-…`, `DST-…`). |
| `responsibleUserId`, `responsibleUserName` | User who recorded the movement. |
| `reason`, `createdAt` | Mandatory reason (3–240 characters) and timestamp. |

Stock effect by type:

| Type | Direction | On hand | Reserved | Available |
| --- | --- | --- | --- | --- |
| `STOCK_RECEIVED` | `IN` | + qty | — | + qty |
| `STOCK_ADJUSTMENT` | `IN` / `OUT` | ± qty | — | ± qty |
| `STOCK_TRANSFER` | `OUT` source / `IN` destination | − qty source, + qty destination | — | − qty source, + qty destination |
| `STOCK_RESERVED` | `OUT` | — | + qty | − qty |
| `STOCK_RELEASED` | `IN` | — | − qty | + qty |
| `STOCK_DISTRIBUTED` | `OUT` | − qty | — | − qty |

### Relief package

`ReliefPackage` is a reusable household kit definition.

| Field | Meaning |
| --- | --- |
| `id`, `code` | UUID and package code (`PKG-2026-0001`). |
| `name`, `description` | Package name and purpose. |
| `status` | `ACTIVE` (enabled) or `INACTIVE` (disabled). |
| `items` | Array of `{ inventoryItemId, quantity }` — configurable item lines. |
| `campaignIds` | Campaigns associated with the package. |
| `notes` | Internal notes. |
| `createdBy`, `createdByName`, `updatedBy`, `updatedByName`, timestamps | Audit metadata. |

Derived package projections (`ReliefPackageRow`, `ReliefPackageDetailData`) include estimated
value (Σ quantity × current unit cost), item count, total units, per-line usable stock, shortfall,
max buildable packages, overall availability (`AVAILABLE`, `PARTIAL`, `UNAVAILABLE`), shortage
count and linked campaign summaries.

New collections: `inventoryTransactions` and `reliefPackages`. The existing `inventory` collection
gains the extended fields above.

---

## 2. Centralized stock logic

- **`lib/services/stock-calculations.ts`** — pure shared rules: `calculateAvailableQuantity`,
  `calculateUsableQuantity`, `calculateStockValue`, `calculateStockState`, `daysUntilExpiry`,
  `isItemExpired`, `isItemExpiringSoon`, `buildInventoryItemRow`, `isLowStock`.
- **`lib/services/inventory.service.ts`** — every read and write goes through this service:
  - Reads: `getDashboard`, `listItems`, `getItem`, `listTransactions`, `getLowStockWarnings`.
  - Item master: `createItem` (auto SKU when blank), `updateItem`.
  - Stock movements: `receiveStock`, `adjustStock` (increase / decrease / set exact count),
    `transferStock`, `reserveStock`, `releaseStock`, `distributeStock`.
  - Every mutation re-checks permissions, validates inputs, updates the item row and writes the
    matching ledger transaction, then records an audit entry.
- **`lib/services/package.service.ts`** — `reliefPackageService`:
  - Reads: `getDashboard`, `list`, `getDetail`, `getFormOptions`, `checkAvailability`,
    `getCampaignLinkWarning`.
  - Mutations: `create`, `update`, `setStatus`.
  - Validation: name 3–80 chars, description ≤ 400 chars, notes ≤ 300 chars, 1–30 unique item
    lines, whole-number line quantities 1–10,000, valid inventory items and campaign ids.

### Prevent negative stock

- Receive: quantity must be a positive whole number.
- Adjustment decrease: rejected when quantity exceeds **available** stock (reserved stock cannot be
  reduced). Adjustment set: rejected when the target is below the reserved quantity.
- Transfer: rejected when quantity exceeds the source's available stock.
- Reserve: rejected when quantity exceeds usable stock (expired / disabled / reserved excluded).
- Release: rejected when quantity exceeds the reserved quantity.
- Distribution: rejected when quantity exceeds usable stock.
- Disabling an item is blocked while it has a reserved quantity.
- Moving a lot with stock on hand to another storage location is blocked in the item form; use
  **Transfer stock** instead.

### Simulated atomic operations

`InventoryRepository.runStockOperation` in `lib/repositories/mock/inventory.repositories.ts` takes
a pure callback that receives copies of the `inventory` and `inventoryTransactions` tables and
returns the next state for both plus a result. The adapter writes both tables only after the
callback returns. If the callback throws — or a write fails half-way — both tables are restored to
the pre-operation snapshot, mirroring a database transaction. Every stock-changing service method
runs inside this operation.

Transfers between locations: if a lot of the same `productKey` already exists at the destination,
its quantity is increased; otherwise a new lot is created at the destination with a
location-suffixed SKU (e.g. `MD-ANTIBIO-01-SYL`). Both legs share one transfer reference and are
written atomically.

### Insufficient inventory warnings

- Inline warnings in the receive / adjust / transfer / reservation dialogs preview the
  post-operation quantity and block clearly impossible quantities.
- Service errors explain the exact limit (e.g. `Only 420 packs of Antibiotic Course Pack is
  available — reserved stock cannot be reduced.`).
- Package forms show per-line shortage warnings and an availability badge while editing.
- Package detail pages show a shortage banner listing each short line, its usable stock and the
  shortfall, and the interactive availability check reports shortages for any requested quantity.

---

## 3. Routes and screens

| Route | Screen |
| --- | --- |
| `/inventory` | `InventoryDashboardView` — stock valuation, available / reserved units, low-stock, expiring soon, expired batches, 30-day movements, alert banner, low-stock list, expiry monitoring, recent stock movements, valuation by category, storage locations, relief package summary and quick **Add item** dialog. |
| `/inventory/items` | `InventoryItemsView` — search, category / location / status / expiry filters, sortable columns (item, available, value, expiry), pagination, add item dialog, per-row actions menu (view, edit, receive stock, stock adjustment, transfer stock). |
| `/inventory/items/[id]` | `InventoryItemDetailView` — stock position cards, alerts, item information, stock ledger for the item, stock position panel with adjustment / transfer / reserve / release actions, relief package usage and other lots of the same product. |
| `/inventory/transactions` | `InventoryTransactionsView` — ledger entries and received / distributed / adjustment KPIs, search, type / location / direction filters, pagination and optional `?itemId=` scope (linked from item details). |
| `/relief-packages` | `ReliefPackagesView` — package KPIs, search, status / availability / campaign filters, package cards with contents preview, value, buildable count, campaign count and enable / disable actions. |
| `/relief-packages/new` | `ReliefPackageFormView` — template starter, package details, item quantity builder with live line value and usability, summary card, campaign associations and status. |
| `/relief-packages/[id]` | `ReliefPackageDetailView` — availability banner, KPI cards, items table with usable stock and shortages, campaign associations, interactive availability checker ("Packages to build") and package metadata. |
| `/relief-packages/[id]/edit` | `ReliefPackageFormView` in edit mode — prefilled from the saved package. |

Shared UI:

- `components/inventory/inventory-subnav.tsx` — section switcher for inventory and packages.
- `components/inventory/inventory-status.tsx` — stock state badge, category badge, transaction type
  badge and signed quantity indicator.
- `components/inventory/inventory-transaction-table.tsx` — reusable ledger table.
- `components/inventory/inventory-item-form-dialog.tsx`, `stock-receive-dialog.tsx`,
  `stock-adjust-dialog.tsx`, `stock-transfer-dialog.tsx`, `stock-reservation-dialog.tsx` —
  interactive stock operations with live previews and validation.
- `components/relief-packages/relief-package-status.tsx` — enabled / disabled and availability
  badges.
- `components/relief-packages/relief-package-items-editor.tsx` — item lines builder with
  quantity inputs, line values, availability checks and summary helper.
- `components/relief-packages/relief-packages-view.tsx`, `relief-package-form-view.tsx`,
  `relief-package-detail-view.tsx`.

---

## 4. Permissions

New permissions in `lib/constants/permissions.ts` (Administrator only):

- `inventory.manage` — add and edit inventory items.
- `inventory.adjust` — receive stock, record stock adjustments, reserve and release stock.
- `inventory.transfer` — transfer stock between storage locations.
- `packages.manage` — create, edit, enable and disable relief packages.

Existing permissions remain: `inventory.view` for the inventory screens and `packages.view` for
the package screens. Route guards use the first path segment (`/inventory`, `/relief-packages`), so
nested routes inherit the same access rule. Field Officers and Beneficiaries do not have inventory
or package permissions; direct visits land on `/access-denied`. Sidebar navigation marks
**Inventory** and **Relief Packages** as ready modules.

---

## 5. Seed data

- **25 inventory lots** across 7 storage locations covering all 7 categories, including
  location clones (`FD-RICE-50-KHL`, `MD-KIT-01-UKH`), a low-stock item
  (`MD-ANTIBIO-01`, `SH-REPAIRKIT`), a soon-expiring batch (`FD-BISCUIT-HE`, 14 days) and an
  expired quarantined batch (`MD-ZINC-20`).
- **117 stock ledger entries** across all six transaction types, including paired
  `STOCK_TRANSFER` entries between Central Warehouse and Khulna / Ukhia under shared references.
- **8 relief packages**: Emergency Food Package, Flood Relief Package, Family Hygiene Package,
  Medical Support Package, Winter Clothing Package, Elderly Care Medical Package (partially
  available — expired zinc), Shelter Repair Package (partially available — short repair kits) and
  School Kit Package (disabled example).
- Audit entries for a stock receipt, a transfer, package creation/update and package disable.
- Campaign item mapping updated to the new SKUs and categories so campaign distribution data,
  dashboards and the beneficiary portal continue to resolve inventory items.

---

## 6. Verification

| Check | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | No type errors |
| `pnpm exec next build` | Production build succeeds with all Phase 08 routes |
| Browser: inventory overview | KPIs, low-stock, expiry, valuation, locations and recent movements render from seeded data |
| Browser: items list + filters | Search, filters, sorting, pagination and row actions menu work |
| Browser: receive stock | Receiving 80 packs changed available 420 → 500 and created `TXN-2026-0118` |
| Browser: stock adjustment | Decreasing below available was blocked with an insufficient-stock warning; valid decrease 500 → 480 created `TXN-2026-0119` |
| Browser: transfer between locations | Transferring 30 packs created source OUT leg, destination lot `MD-ANTIBIO-01-SYL` and shared transfer reference; source available 480 → 450 |
| Browser: add item | New item `Portable Solar Lamp` created with auto SKU `OT-POR-SOL`, opening stock 250 and an opening `STOCK_RECEIVED` transaction |
| Browser: item detail | Stock cards, warnings, ledger reconciliation, package usage, other lots and reserve / release buttons render |
| Browser: transactions | Ledger list, KPIs, filters and pagination render |
| Browser: relief packages list | 8 packages, 7 enabled, availability counts and enable / disable actions work |
| Browser: package detail + availability check | Shortage banner lists expired zinc; checking 2 packages reports 1 line short, 8 packs shortfall and per-line needs vs usable stock |
| Browser: edit package | Quantity change 25 → 30 updated live value to Tk 3,990 and persisted; detail shows 30 kg |
| Browser: create package | Template starter, items, campaign association and create flow produced `PKG-2026-0009` linked to Cyclone Rehabilitation |
| Browser: enable / disable package | Disable shows disabled notice and Enable restores the package; audit + toast recorded |
| Browser: access control | Field Officer visiting `/inventory` is redirected to `/access-denied?from=%2Finventory` |
| Regression | Admin dashboard, campaign details and campaign Inventory tab render on a fresh `rdfps:v8` seed |

---

## 7. Limitations and production notes

- Data is browser-local (`localStorage`, `rdfps:v8:*`). `runStockOperation` simulates database
  atomicity in memory; a production adapter should replace it with a real SQL transaction and row
  locks on the inventory table.
- Stock valuation uses current unit cost; weighted-average or FIFO costing is out of scope for the
  mock layer.
- Distribution planning is not implemented in Phase 08: `STOCK_DISTRIBUTED`, `STOCK_RESERVED` and
  `STOCK_RELEASED` movements exist in the service and ledger, and reserve / release are available
  on the item page, but scheduled distribution records still come from the legacy distribution
  seed. Phase 09 should connect distributions to these stock operations.
- Package availability is computed for one package at a time in listings; the detail page's
  interactive availability check evaluates any requested quantity.
- `getCampaignLinkWarning` is available in the package service for a future distribution planner.
