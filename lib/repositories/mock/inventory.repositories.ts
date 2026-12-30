import type { InventoryItem, InventoryTransaction, ReliefPackage, UUID } from '@/lib/types'
import { generateId } from '@/lib/utils/id'
import type {
  InventoryRepository,
  InventoryTransactionRepository,
  ReliefPackageRepository,
  StockOperationOutcome,
  StockOperationSnapshot,
} from '../interfaces'
import { readTable, writeTable } from './database'
import { compareValues, nextCode, simulateLatency } from './helpers'

function cloneRows<T>(rows: T[]): T[] {
  return rows.map((row) => ({ ...row }))
}

export class MockInventoryRepository implements InventoryRepository {
  async findAll(): Promise<InventoryItem[]> {
    await simulateLatency()
    return readTable<InventoryItem>('inventory')
  }

  async findById(id: UUID): Promise<InventoryItem | null> {
    await simulateLatency()
    return readTable<InventoryItem>('inventory').find((item) => item.id === id) ?? null
  }

  async findByProductKey(productKey: string): Promise<InventoryItem[]> {
    await simulateLatency()
    return readTable<InventoryItem>('inventory').filter((item) => item.productKey === productKey)
  }

  async create(data: Omit<InventoryItem, 'id'>): Promise<InventoryItem> {
    await simulateLatency()
    const row: InventoryItem = { ...data, id: generateId() }
    writeTable('inventory', [row, ...readTable<InventoryItem>('inventory')])
    return row
  }

  async update(
    id: UUID,
    data: Partial<
      Pick<
        InventoryItem,
        | 'sku'
        | 'productKey'
        | 'name'
        | 'category'
        | 'description'
        | 'unit'
        | 'reorderLevel'
        | 'warehouse'
        | 'unitCostBdt'
        | 'expiryDate'
        | 'status'
      >
    >,
  ): Promise<InventoryItem> {
    await simulateLatency()
    const rows = readTable<InventoryItem>('inventory')
    const existing = rows.find((item) => item.id === id)
    if (!existing) throw new Error('Inventory item not found')
    const updated: InventoryItem = {
      ...existing,
      ...data,
      updatedAt: new Date().toISOString(),
    }
    writeTable(
      'inventory',
      rows.map((item) => (item.id === id ? updated : item)),
    )
    return updated
  }

  /**
   * Simulated atomic stock operation.
   *
   * The operation receives deep-enough copies of the inventory and ledger
   * tables, returns the next state for both, and the adapter commits them
   * together. If the callback throws — or a write fails half-way — both tables
   * are restored to the pre-operation snapshot so stock and ledger never drift.
   */
  async runStockOperation<T>(
    work: (snapshot: StockOperationSnapshot) => StockOperationOutcome<T>,
  ): Promise<T> {
    await simulateLatency()
    const itemsSnapshot = cloneRows(readTable<InventoryItem>('inventory'))
    const transactionsSnapshot = cloneRows(readTable<InventoryTransaction>('inventoryTransactions'))
    try {
      const outcome = work({
        items: cloneRows(itemsSnapshot),
        transactions: cloneRows(transactionsSnapshot),
      })
      writeTable('inventory', outcome.items)
      writeTable('inventoryTransactions', outcome.transactions)
      return outcome.result
    } catch (error) {
      // Roll back both tables to their pre-operation snapshot.
      writeTable('inventory', itemsSnapshot)
      writeTable('inventoryTransactions', transactionsSnapshot)
      throw error
    }
  }
}

export class MockInventoryTransactionRepository implements InventoryTransactionRepository {
  async findAll(): Promise<InventoryTransaction[]> {
    await simulateLatency()
    return [...readTable<InventoryTransaction>('inventoryTransactions')].sort(
      (a, b) => compareValues(a.createdAt, b.createdAt) * -1,
    )
  }

  async findByItemId(itemId: UUID): Promise<InventoryTransaction[]> {
    await simulateLatency()
    return readTable<InventoryTransaction>('inventoryTransactions')
      .filter((entry) => entry.itemId === itemId)
      .sort((a, b) => compareValues(a.createdAt, b.createdAt) * -1)
  }
}

export class MockReliefPackageRepository implements ReliefPackageRepository {
  async findAll(): Promise<ReliefPackage[]> {
    await simulateLatency()
    return readTable<ReliefPackage>('reliefPackages')
  }

  async findById(id: UUID): Promise<ReliefPackage | null> {
    await simulateLatency()
    return readTable<ReliefPackage>('reliefPackages').find((item) => item.id === id) ?? null
  }

  async create(
    data: Omit<ReliefPackage, 'id' | 'code' | 'createdAt' | 'updatedAt'>,
  ): Promise<ReliefPackage> {
    await simulateLatency()
    const rows = readTable<ReliefPackage>('reliefPackages')
    const now = new Date().toISOString()
    const record: ReliefPackage = {
      ...data,
      id: generateId(),
      code: nextCode(rows, 'PKG'),
      createdAt: now,
      updatedAt: now,
    }
    writeTable('reliefPackages', [record, ...rows])
    return record
  }

  async update(
    id: UUID,
    data: Partial<
      Omit<ReliefPackage, 'id' | 'code' | 'createdAt' | 'createdBy' | 'createdByName'>
    >,
  ): Promise<ReliefPackage> {
    await simulateLatency()
    const rows = readTable<ReliefPackage>('reliefPackages')
    const existing = rows.find((item) => item.id === id)
    if (!existing) throw new Error('Relief package not found')
    const updated: ReliefPackage = {
      ...existing,
      ...data,
      updatedAt: new Date().toISOString(),
    }
    writeTable(
      'reliefPackages',
      rows.map((item) => (item.id === id ? updated : item)),
    )
    return updated
  }
}
