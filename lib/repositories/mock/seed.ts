import {
  DEMO_DOCUMENT_TEMPLATES,
  STANDARD_DEMO_DOCUMENT_CATEGORIES,
} from '@/lib/constants/applications'
import { APP_ORGANIZATION } from '@/lib/constants/app'
import { DEMO_IP_ADDRESS, resolveAuditModule } from '@/lib/constants/audit'
import { DEFAULT_CAMPAIGN_ELIGIBILITY_RULES } from '@/lib/constants/campaigns'
import { FRAUD_RULE_DEFINITIONS } from '@/lib/constants/fraud'
import {
  NOTIFICATION_CATEGORY_ORDER,
  defaultNotificationPreference,
  notificationChannelsFor,
} from '@/lib/constants/notifications'
import { BANGLADESH_LOCATIONS, VILLAGES, WARDS } from '@/lib/constants/locations'
import { DEMO_GPS_SITES, VERIFICATION_EVIDENCE_TEMPLATES } from '@/lib/constants/verification'
import { evaluateEligibilityRules } from '@/lib/services/eligibility-rules'
import { DISASTER_TYPES } from '@/lib/types'
import type {
  Application,
  ApplicationAddressInfo,
  ApplicationDisasterInfo,
  ApplicationHouseholdInfo,
  ApplicationPersonalInfo,
  ApplicationStatus,
  ApplicationStatusEvent,
  AppSettings,
  AuditLog,
  Beneficiary,
  BeneficiaryDocument,
  BeneficiaryStatus,
  Campaign,
  CampaignCategory,
  CampaignEligibilityRules,
  CampaignStatus,
  Complaint,
  ComplaintAttachment,
  ComplaintCategory,
  ComplaintEvent,
  ComplaintEventKind,
  ComplaintInternalNote,
  ComplaintStatus,
  DamageCategory,
  DamageLevel,
  DisasterType,
  DisplacementStatus,
  Distribution,
  DistributionConfirmationMethod,
  DistributionEntitlement,
  DistributionEvent,
  DistributionEventKind,
  DistributionItemLine,
  DistributionStatus,
  EntitlementStatus,
  DocumentCategory,
  DocumentStatus,
  DuplicateReviewRecord,
  EligibilityAssessment,
  EligibilityAssessmentEvent,
  EligibilityOverrideRecord,
  FraudAlert,
  FraudAlertType,
  FraudEvidence,
  FraudInvestigationEvent,
  FraudRule,
  HousingCondition,
  InventoryCategory,
  InventoryItem,
  InventoryItemStatus,
  InventoryTransaction,
  InventoryTransactionDirection,
  InventoryTransactionType,
  InventoryUnit,
  LocationRef,
  Notification,
  NotificationCategory,
  NotificationChannel,
  NotificationPreference,
  NotificationRelatedRecord,
  Priority,
  ReliefPackage,
  ReliefPackageLine,
  RiskLevel,
  Severity,
  User,
  Verification,
  VerificationCase,
  VerificationCaseEvent,
  VerificationCaseStatus,
  VerificationEvidence,
  VerificationMethod,
  VerificationReport,
  VerificationReportOutcome,
  VerificationReview,
} from '@/lib/types'

const DAY = 86_400_000

export const COLLECTIONS = [
  'users',
  'campaigns',
  'beneficiaries',
  'applications',
  'documents',
  'duplicateReviews',
  'verifications',
  'verificationCases',
  'eligibilityAssessments',
  'inventory',
  'inventoryTransactions',
  'reliefPackages',
  'distributions',
  'distributionEntitlements',
  'fraudAlerts',
  'fraudRules',
  'complaints',
  'notifications',
  'notificationPreferences',
  'auditLogs',
  'settings',
] as const

export type CollectionName = (typeof COLLECTIONS)[number]

export type SeedData = Record<CollectionName, unknown[]>

/* -------------------------------------------------------------------------- */
/*                          Deterministic RNG helpers                          */
/* -------------------------------------------------------------------------- */

function createRng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rng = createRng(20260417)

function random(): number {
  return rng()
}

function int(min: number, max: number): number {
  return Math.floor(random() * (max - min + 1)) + min
}

function chance(probability: number): boolean {
  return random() < probability
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(random() * items.length)]
}

function digits(length: number): string {
  let out = ''
  for (let index = 0; index < length; index += 1) out += String(int(0, 9))
  return out
}

function uuid(): string {
  const hex = '0123456789abcdef'
  const segment = (length: number) =>
    Array.from({ length }, () => hex[int(0, 15)]).join('')
  const variant = ['8', '9', 'a', 'b'][int(0, 3)]
  return `${segment(8)}-${segment(4)}-4${segment(3)}-${variant}${segment(3)}-${segment(12)}`
}

/* -------------------------------------------------------------------------- */
/*                              Date utilities                                */
/* -------------------------------------------------------------------------- */

const NOW = new Date()

function iso(dayOffset: number, hour = 9, minute = 0): string {
  const date = new Date(NOW.getTime() + dayOffset * DAY)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

function addDays(dateIso: string, days: number, hour = 10): string {
  const date = new Date(dateIso)
  date.setDate(date.getDate() + days)
  date.setHours(hour, (days * 7) % 60, 0, 0)
  return date.toISOString()
}

/** Like iso(), but never returns a timestamp in the future (activity must already have happened). */
function pastIso(dayOffset: number, hour: number, minute: number): string {
  const value = iso(dayOffset, hour, minute)
  if (new Date(value).getTime() <= NOW.getTime()) return value
  return new Date(NOW.getTime() - int(15, 120) * 60_000).toISOString()
}

/* -------------------------------------------------------------------------- */
/*                                  Pools                                     */
/* -------------------------------------------------------------------------- */

const MALE_FIRST = [
  'Abdul', 'Mizanur', 'Rafiqul', 'Jahangir', 'Shahidul', 'Kamrul', 'Sohel', 'Nazrul',
  'Anwar', 'Faruk', 'Mokbul', 'Rustom', 'Habibur', 'Delwar', 'Sirajul', 'Alamgir',
  'Jasim', 'Nurul', 'Shafiqul', 'Tanvir', 'Rezaul', 'Moshiur',
]
const MALE_LAST = [
  'Islam', 'Hossain', 'Rahman', 'Uddin', 'Mia', 'Sarker', 'Mondal', 'Sheikh',
  'Talukder', 'Biswas', 'Khan', 'Ahmed',
]
const FEMALE_FIRST = [
  'Rahima', 'Fatema', 'Sabina', 'Nusrat', 'Ayesha', 'Kulsum', 'Parvin', 'Shirin',
  'Jahanara', 'Rokeya', 'Halima', 'Salma', 'Momtaz', 'Nasima', 'Rehana', 'Taslima',
  'Bilkis', 'Anowara',
]
const FEMALE_LAST = ['Begum', 'Khatun', 'Akhter', 'Sultana', 'Jahan', 'Bibi', 'Nessa', 'Parvin']

const OCCUPATIONS = [
  'Day labourer', 'Rickshaw puller', 'Farmer', 'Small trader', 'Factory worker',
  'Fisherman', 'Weaver', 'Domestic worker', 'Van driver', 'Homemaker',
  'Seasonal agricultural labourer', 'Unemployed',
]

/* -------------------------------------------------------------------------- */
/*                                   Users                                    */
/* -------------------------------------------------------------------------- */

const createdAtBase = iso(-320, 10)

const users: User[] = [
  {
    id: uuid(),
    name: 'Md. Rafiqul Islam',
    email: 'admin@reliefcare.demo',
    role: 'ADMIN',
    phone: '01711000101',
    designation: 'National Program Director',
    organization: 'Ministry of Disaster Management & Relief',
    createdAt: createdAtBase,
    isActive: true,
    officerCode: 'ADM-0001',
    assignedDivision: 'Dhaka',
    assignedDistrict: 'Dhaka',
    assignedUpazila: 'Savar',
    workStatus: 'ACTIVE',
    passwordResetAt: null,
    updatedAt: createdAtBase,
  },
  {
    id: uuid(),
    name: 'Sabina Akter',
    email: 'officer@reliefcare.demo',
    role: 'FIELD_OFFICER',
    phone: '01711000102',
    designation: 'Upazila Relief Officer',
    organization: 'Savar Upazila Administration',
    createdAt: createdAtBase,
    isActive: true,
    officerCode: 'FO-0001',
    assignedDivision: 'Dhaka',
    assignedDistrict: 'Dhaka',
    assignedUpazila: 'Savar',
    workStatus: 'ACTIVE',
    passwordResetAt: null,
    updatedAt: createdAtBase,
  },
  {
    id: uuid(),
    name: 'Jahangir Alam',
    email: 'jahangir.alam@rdfps.gov.bd',
    role: 'FIELD_OFFICER',
    phone: '01711000103',
    designation: 'Field Verification Officer',
    organization: 'Ukhia Upazila Administration',
    createdAt: createdAtBase,
    isActive: true,
    officerCode: 'FO-0002',
    assignedDivision: "Chattogram",
    assignedDistrict: "Cox's Bazar",
    assignedUpazila: 'Ukhia',
    workStatus: 'ACTIVE',
    passwordResetAt: null,
    updatedAt: createdAtBase,
  },
  {
    id: uuid(),
    name: 'Nusrat Jahan',
    email: 'nusrat.jahan@rdfps.gov.bd',
    role: 'FIELD_OFFICER',
    phone: '01711000104',
    designation: 'Field Verification Officer',
    organization: 'Shyamnagar Upazila Administration',
    createdAt: createdAtBase,
    isActive: true,
    officerCode: 'FO-0003',
    assignedDivision: 'Khulna',
    assignedDistrict: 'Satkhira',
    assignedUpazila: 'Shyamnagar',
    workStatus: 'ACTIVE',
    passwordResetAt: null,
    updatedAt: createdAtBase,
  },
  {
    id: uuid(),
    name: 'Rahima Begum',
    email: 'beneficiary@reliefcare.demo',
    role: 'BENEFICIARY',
    phone: '01812345601',
    designation: 'Household head',
    organization: 'Palongkhali, Ukhia',
    createdAt: iso(-52, 11),
    isActive: true,
  },
  {
    id: uuid(),
    name: 'Abdul Karim',
    email: 'abdul.karim@example.com',
    role: 'BENEFICIARY',
    phone: '01812345602',
    designation: 'Household head',
    organization: 'Burigoalini, Shyamnagar',
    createdAt: iso(-41, 10),
    isActive: true,
  },
  {
    id: uuid(),
    name: 'Fatema Khatun',
    email: 'fatema.khatun@example.com',
    role: 'BENEFICIARY',
    phone: '01812345603',
    designation: 'Household head',
    organization: 'Chilmari, Kurigram',
    createdAt: iso(-30, 12),
    isActive: true,
  },
  {
    id: uuid(),
    name: 'Mizanur Rahman',
    email: 'mizanur.rahman@example.com',
    role: 'BENEFICIARY',
    phone: '01812345604',
    designation: 'Household head',
    organization: 'Bakerganj, Barishal',
    createdAt: iso(-13, 9),
    isActive: true,
  },
]

const [admin, officerSabina, officerJahangir, officerNusrat] = users
const fieldOfficers = [officerSabina, officerJahangir, officerNusrat]
const managerPool = [admin, officerSabina, officerJahangir, officerNusrat]

/* -------------------------------------------------------------------------- */
/*                          System settings (Phase 13)                        */
/* -------------------------------------------------------------------------- */

const settings: AppSettings[] = [
  {
    id: 'app-settings',
    general: {
      workspaceName: 'ReliefCare',
      supportEmail: 'support@reliefcare.demo',
      timezone: 'Asia/Dhaka',
      language: 'EN',
    },
    organization: {
      organizationName: APP_ORGANIZATION,
      organizationCode: 'MDMR',
      address: 'Building 4, Bangladesh Secretariat, Dhaka 1000',
      contactEmail: 'relief@reliefcare.demo',
      contactPhone: '02 9540000',
      website: 'https://reliefcare.demo',
    },
    regional: {
      defaultDivision: 'Dhaka',
      defaultDistrict: 'Dhaka',
      defaultUpazila: 'Savar',
      timezone: 'Asia/Dhaka',
      currencyCode: 'BDT',
      currencySymbol: 'Tk',
      dateFormat: 'DD MMM YYYY',
      timeFormat: '12H',
    },
    notifications: {
      defaultCategories: Object.fromEntries(
        NOTIFICATION_CATEGORY_ORDER.map((category) => [category, true]),
      ) as AppSettings['notifications']['defaultCategories'],
      defaultChannels: { EMAIL: true, SMS: true, PUSH: true },
      digestTime: '08:00',
      criticalAlertsOnly: false,
    },
    updatedAt: iso(-1, 9, 30),
    updatedById: admin.id,
    updatedByName: admin.name,
  },
]

/* -------------------------------------------------------------------------- */
/*                                 Campaigns                                  */
/* -------------------------------------------------------------------------- */

interface CampaignSeed {
  title: string
  description: string
  category: CampaignCategory
  status: CampaignStatus
  priority: Priority
  startOffset: number
  endOffset: number
  target: number
  budget: number
  location: LocationRef
  manager: User
}

function locationOf(
  division: string,
  district: string,
  upazila: string,
  union: string,
  ward: string,
  village: string,
): LocationRef {
  return { division, district, upazila, union, ward, village }
}

const campaignSeeds: CampaignSeed[] = [
  {
    title: 'Winter Relief Drive — Char Communities of Kurigram',
    description:
      'Distribution of blankets, shawls and children’s sweaters to ultra-poor households across Chilmari and Ulipur upazilas during the peak winter window.',
    category: 'WINTER_RELIEF',
    status: 'ACTIVE',
    priority: 'HIGH',
    startOffset: -25,
    endOffset: 45,
    target: 120,
    budget: 1_140_000,
    location: locationOf('Rangpur', 'Kurigram', 'Chilmari', 'Chilmari', '03', 'Char Para'),
    manager: officerSabina,
  },
  {
    title: 'Cyclone Rehabilitation — Coastal Satkhira',
    description:
      'Emergency housing repair kits and tarpaulin sheets for households damaged by Cyclone Remal in the Shyamnagar saline belt.',
    category: 'SHELTER',
    status: 'ACTIVE',
    priority: 'CRITICAL',
    startOffset: -40,
    endOffset: 30,
    target: 90,
    budget: 1_260_000,
    location: locationOf('Khulna', 'Satkhira', 'Shyamnagar', 'Burigoalini', '06', 'Khal Para'),
    manager: officerNusrat,
  },
  {
    title: 'Emergency Food Support — Ukhia & Teknaf',
    description:
      'Monthly fortified food packages (rice, flour, oil and lentils) for host-community households hosting displaced families in Cox’s Bazar.',
    category: 'FOOD_SECURITY',
    status: 'ACTIVE',
    priority: 'HIGH',
    startOffset: -60,
    endOffset: 20,
    target: 180,
    budget: 1_350_000,
    location: locationOf("Chattogram", "Cox's Bazar", 'Ukhia', 'Palongkhali', '04', 'Notun Para'),
    manager: officerJahangir,
  },
  {
    title: 'Clean Water & Sanitation — Haor Basin',
    description:
      'Water purification tablets, 20-litre containers and hygiene kits for haor communities whose tubewells were submerged during flash floods.',
    category: 'WATER_SANITATION',
    status: 'PAUSED',
    priority: 'MEDIUM',
    startOffset: -30,
    endOffset: 60,
    target: 80,
    budget: 360_000,
    location: locationOf('Sylhet', 'Sunamganj', 'Tahirpur', 'Badaghat', '02', 'Majhipara'),
    manager: admin,
  },
  {
    title: 'Mobile Health Camps — Barishal Division',
    description:
      'Fortnightly mobile medical camps with essential medicine packs and maternal health referrals across Barishal Sadar and Bakerganj.',
    category: 'HEALTHCARE',
    status: 'ACTIVE',
    priority: 'MEDIUM',
    startOffset: -14,
    endOffset: 45,
    target: 110,
    budget: 418_000,
    location: locationOf('Barishal', 'Barishal', 'Barishal Sadar', 'Kashipur', '05', 'Bazar Para'),
    manager: officerSabina,
  },
  {
    title: 'School Kit Distribution — Mymensingh',
    description:
      'Back-to-school kits with notebooks, stationery and school bags for children from low-income households in Muktagachha and Haluaghat.',
    category: 'EDUCATION',
    status: 'DRAFT',
    priority: 'MEDIUM',
    startOffset: 12,
    endOffset: 75,
    target: 140,
    budget: 364_000,
    location: locationOf('Mymensingh', 'Mymensingh', 'Muktagachha', 'Dulla', '01', 'Purbo Para'),
    manager: officerJahangir,
  },
  {
    title: 'Flood Recovery Cash Assistance — Bogura',
    description:
      'Completed multipurpose cash grant cycle for flood-affected families in Bogura Sadar, disbursed through bKash and union digital centres.',
    category: 'MULTIPURPOSE',
    status: 'COMPLETED',
    priority: 'LOW',
    startOffset: -120,
    endOffset: -20,
    target: 60,
    budget: 540_000,
    location: locationOf('Rajshahi', 'Bogura', 'Bogura Sadar', 'Namuja', '07', 'Uttar Para'),
    manager: admin,
  },
  {
    title: 'Riverbank Erosion Rehabilitation — Sirajganj',
    description:
      'Housing support and relocation grants for families displaced by Jamuna riverbank erosion in Ullapara and Sirajganj Sadar.',
    category: 'SHELTER',
    status: 'ACTIVE',
    priority: 'HIGH',
    startOffset: -20,
    endOffset: 50,
    target: 70,
    budget: 1_120_000,
    location: locationOf('Rajshahi', 'Sirajganj', 'Ullapara', 'Salanga', '08', 'Char Para'),
    manager: officerNusrat,
  },
  {
    title: 'Winter Clothing for Char Communities — Bhola',
    description:
      'Seasonal winter clothing distribution completed across Char Fasson and Bhola Sadar, covering elderly and child-headed households.',
    category: 'WINTER_RELIEF',
    status: 'COMPLETED',
    priority: 'MEDIUM',
    startOffset: -90,
    endOffset: -15,
    target: 60,
    budget: 210_000,
    location: locationOf('Barishal', 'Bhola', 'Char Fasson', 'Dhal Char', '02', 'Char Para'),
    manager: officerJahangir,
  },
  {
    title: 'Urban Slum Nutrition Program — Dhaka',
    description:
      'High-energy biscuits and fortified flour for malnourished children and nursing mothers in urban informal settlements around Keraniganj.',
    category: 'FOOD_SECURITY',
    status: 'ACTIVE',
    priority: 'MEDIUM',
    startOffset: -10,
    endOffset: 80,
    target: 130,
    budget: 546_000,
    location: locationOf('Dhaka', 'Dhaka', 'Keraniganj', 'Teghoria', '04', 'Bepari Para'),
    manager: officerSabina,
  },
  {
    title: 'Elderly Care Medical Support — Jashore',
    description:
      'Planned medical outreach for elderly citizens living without family support in Keshabpur and Jashore Sadar, including free medicine packs.',
    category: 'HEALTHCARE',
    status: 'DRAFT',
    priority: 'LOW',
    startOffset: 20,
    endOffset: 110,
    target: 50,
    budget: 150_000,
    location: locationOf('Khulna', 'Jashore', 'Keshabpur', 'Sagardari', '06', 'Dakshin Para'),
    manager: officerNusrat,
  },
  {
    title: 'Sanitation Recovery — Patuakhali',
    description:
      'Sanitation recovery programme that installed emergency latrines after tidal flooding in Kalapara. Cancelled after the emergency phase closed and unspent budget was reallocated; the record is retained for audit.',
    category: 'WATER_SANITATION',
    status: 'CANCELLED',
    priority: 'LOW',
    startOffset: -200,
    endOffset: -120,
    target: 65,
    budget: 422_500,
    location: locationOf('Barishal', 'Patuakhali', 'Kalapara', 'Lalua', '03', 'Paschim Para'),
    manager: admin,
  },
]

interface CampaignManagementSeed {
  disasterType: DisasterType
  assignedOfficers: User[]
  affectedWards: string[]
  affectedVillages: string[]
  eligibilityRules?: Partial<CampaignEligibilityRules>
}

/** Phase 05 campaign management metadata, indexed to match campaignSeeds. */
const campaignManagementSeeds: CampaignManagementSeed[] = [
  {
    disasterType: 'WINTER_COLD_WAVE',
    assignedOfficers: [officerSabina],
    affectedWards: ['01', '02', '03'],
    affectedVillages: ['Char Para', 'Uttar Para', 'Majhipara'],
    eligibilityRules: { maxHouseholdSize: 10 },
  },
  {
    disasterType: 'CYCLONE',
    assignedOfficers: [officerNusrat],
    affectedWards: ['04', '05', '06'],
    affectedVillages: ['Khal Para', 'Dakshin Para', 'Bazar Para'],
  },
  {
    disasterType: 'FLOOD',
    assignedOfficers: [officerJahangir, officerNusrat],
    affectedWards: ['03', '04', '05'],
    affectedVillages: ['Notun Para', 'Uttar Para', 'Paschim Para'],
    eligibilityRules: { maxMonthlyIncomeBdt: 9000, minHouseholdSize: 2 },
  },
  {
    disasterType: 'FLOOD',
    assignedOfficers: [officerJahangir],
    affectedWards: ['01', '02'],
    affectedVillages: ['Majhipara', 'Bazar Para'],
  },
  {
    disasterType: 'EPIDEMIC',
    assignedOfficers: [officerSabina],
    affectedWards: ['04', '05', '06'],
    affectedVillages: ['Bazar Para', 'Paschim Para', 'Notun Para'],
  },
  {
    disasterType: 'FLOOD',
    assignedOfficers: [officerJahangir],
    affectedWards: ['01', '02'],
    affectedVillages: ['Purbo Para', 'Uttar Para'],
  },
  {
    disasterType: 'FLOOD',
    assignedOfficers: [officerNusrat],
    affectedWards: ['06', '07', '08'],
    affectedVillages: ['Uttar Para', 'Dakshin Para'],
  },
  {
    disasterType: 'RIVERBANK_EROSION',
    assignedOfficers: [officerNusrat],
    affectedWards: ['07', '08', '09'],
    affectedVillages: ['Char Para', 'Khal Para'],
    eligibilityRules: { maxMonthlyIncomeBdt: 11000 },
  },
  {
    disasterType: 'WINTER_COLD_WAVE',
    assignedOfficers: [officerJahangir],
    affectedWards: ['01', '02', '03'],
    affectedVillages: ['Char Para', 'Dakshin Para'],
  },
  {
    disasterType: 'WATERLOGGING',
    assignedOfficers: [officerSabina],
    affectedWards: ['03', '04'],
    affectedVillages: ['Bepari Para', 'Bazar Para', 'Khal Para'],
    eligibilityRules: { maxMonthlyIncomeBdt: 12500 },
  },
  {
    disasterType: 'OTHER',
    assignedOfficers: [officerNusrat],
    affectedWards: ['05', '06'],
    affectedVillages: ['Dakshin Para', 'Purbo Para'],
  },
  {
    disasterType: 'CYCLONE',
    assignedOfficers: [],
    affectedWards: ['02', '03', '04'],
    affectedVillages: ['Paschim Para', 'Char Para'],
  },
]

const CANCELLATION_REASON =
  'Tidal flooding receded and remaining budget was reallocated to the Cyclone Rehabilitation campaign.'

const campaigns: Campaign[] = campaignSeeds.map((seed, index) => {
  const management = campaignManagementSeeds[index]
  const cancellationOffset = seed.endOffset + 5
  return {
    id: uuid(),
    code: `RD-2026-${String(index + 1).padStart(4, '0')}`,
    title: seed.title,
    description: seed.description,
    disasterType: management.disasterType,
    category: seed.category,
    status: seed.status,
    priority: seed.priority,
    startDate: iso(seed.startOffset, 9),
    endDate: iso(seed.endOffset, 17),
    targetBeneficiaries: seed.target,
    budgetBdt: seed.budget,
    location: seed.location,
    affectedWards: management.affectedWards,
    affectedVillages: management.affectedVillages,
    coordinatorId: seed.manager.id,
    assignedOfficerIds: management.assignedOfficers.map((officer) => officer.id),
    eligibilityRules: { ...DEFAULT_CAMPAIGN_ELIGIBILITY_RULES, ...management.eligibilityRules },
    cancelledAt: seed.status === 'CANCELLED' ? iso(cancellationOffset, 12) : null,
    cancellationReason: seed.status === 'CANCELLED' ? CANCELLATION_REASON : null,
    createdAt: iso(seed.startOffset - 14, 11, 30),
    updatedAt:
      seed.status === 'CANCELLED'
        ? iso(cancellationOffset, 12)
        : iso(Math.min(seed.startOffset + 6, -1), 15, 15),
  }
})

const campaignBySeed = (index: number): Campaign => campaigns[index]

/* -------------------------------------------------------------------------- */
/*                               Beneficiaries                                */
/* -------------------------------------------------------------------------- */

function campaignById(index: number): Campaign {
  return campaignBySeed(index)
}

const beneficiaryDemoSeeds: Array<{
  fullName: string
  userId: string | null
  nid: string
  phone: string
  gender: Beneficiary['gender']
  dateOfBirth: string
  householdSize: number
  monthlyIncomeBdt: number
  occupation: string
  location: LocationRef
  status: BeneficiaryStatus
  riskLevel: RiskLevel
  registeredAt: string
  verifiedAt: string | null
  verifiedBy: string | null
  campaignIds: string[]
  notes: string
}> = [
  {
    fullName: 'Rahima Begum',
    userId: users[4].id,
    nid: '7821456390123',
    phone: '01812345601',
    gender: 'FEMALE',
    dateOfBirth: '1979-03-14T00:00:00.000Z',
    householdSize: 6,
    monthlyIncomeBdt: 4200,
    occupation: 'Homemaker',
    location: locationOf("Chattogram", "Cox's Bazar", 'Ukhia', 'Palongkhali', '04', 'Notun Para'),
    status: 'VERIFIED',
    riskLevel: 'LOW',
    registeredAt: iso(-52, 11),
    verifiedAt: iso(-50, 15),
    verifiedBy: officerJahangir.id,
    campaignIds: [campaignById(2).id],
    notes: 'Widow heading a six-member household; verified through a union parishad field visit.',
  },
  {
    fullName: 'Abdul Karim',
    userId: users[5].id,
    nid: '4651239870456',
    phone: '01812345602',
    gender: 'MALE',
    dateOfBirth: '1972-08-02T00:00:00.000Z',
    householdSize: 5,
    monthlyIncomeBdt: 6800,
    occupation: 'Fisherman',
    location: locationOf('Khulna', 'Satkhira', 'Shyamnagar', 'Burigoalini', '06', 'Khal Para'),
    status: 'VERIFIED',
    riskLevel: 'LOW',
    registeredAt: iso(-41, 10),
    verifiedAt: iso(-39, 13),
    verifiedBy: officerNusrat.id,
    campaignIds: [campaignById(1).id],
    notes: 'House partially damaged by Cyclone Remal; repair kit approved after site inspection.',
  },
  {
    fullName: 'Fatema Khatun',
    userId: users[6].id,
    nid: '5598741236003',
    phone: '01812345603',
    gender: 'FEMALE',
    dateOfBirth: '1968-11-21T00:00:00.000Z',
    householdSize: 4,
    monthlyIncomeBdt: 3500,
    occupation: 'Seasonal agricultural labourer',
    location: locationOf('Rangpur', 'Kurigram', 'Chilmari', 'Chilmari', '03', 'Char Para'),
    status: 'VERIFIED',
    riskLevel: 'LOW',
    registeredAt: iso(-30, 12),
    verifiedAt: iso(-28, 11),
    verifiedBy: officerSabina.id,
    campaignIds: [campaignById(0).id, campaignById(8).id],
    notes: 'Landless household on an erosion-prone char; receives winter relief every season.',
  },
  {
    fullName: 'Mizanur Rahman',
    userId: users[7].id,
    nid: '3278451009632',
    phone: '01812345604',
    gender: 'MALE',
    dateOfBirth: '1983-06-09T00:00:00.000Z',
    householdSize: 5,
    monthlyIncomeBdt: 7200,
    occupation: 'Small trader',
    location: locationOf('Barishal', 'Barishal', 'Bakerganj', 'Durgapasha', '05', 'Bazar Para'),
    status: 'VERIFIED',
    riskLevel: 'LOW',
    registeredAt: iso(-13, 9),
    verifiedAt: iso(-11, 16),
    verifiedBy: officerSabina.id,
    campaignIds: [campaignById(4).id],
    notes: 'Family enrolled in the mobile health camp after referral from the union health worker.',
  },
]

interface FocusArea {
  division: string
  district: string
  upazila: string
}

const focusAreas: FocusArea[] = campaignSeeds.map((seed) => ({
  division: seed.location.division,
  district: seed.location.district,
  upazila: seed.location.upazila,
}))

function randomLocation(): LocationRef {
  const focus = focusAreas[int(0, focusAreas.length - 1)]
  const divisionNode = BANGLADESH_LOCATIONS.find((node) => node.name === focus.division)
  const districtNode = divisionNode?.districts.find((node) => node.name === focus.district)
  const upazilaNode =
    districtNode?.upazilas.find((node) => node.name === focus.upazila) ?? districtNode?.upazilas[0]
  const union = upazilaNode ? pick(upazilaNode.unions) : 'Chilmari'
  return {
    division: focus.division,
    district: focus.district,
    upazila: upazilaNode?.name ?? focus.upazila,
    union,
    ward: pick(WARDS),
    village: pick(VILLAGES),
  }
}

const PHOTO_PORTRAIT_COUNT = 5
const HOUSING_POOL: HousingCondition[] = [
  'OWNED_KATCHA',
  'OWNED_KATCHA',
  'OWNED_SEMI_PAKKA',
  'OWNED_SEMI_PAKKA',
  'OWNED_PAKKA',
  'RENTED',
  'TEMP_SHELTER',
  'HOMELESS',
]
const DAMAGE_CATEGORY_POOL: DamageCategory[] = [
  'MINOR',
  'MODERATE',
  'MODERATE',
  'SEVERE',
  'SEVERE',
  'CATASTROPHIC',
]
const DAMAGE_LEVEL_POOL: DamageLevel[] = ['NONE', 'PARTIAL', 'PARTIAL', 'SEVERE', 'TOTAL']
const DISPLACEMENT_POOL: DisplacementStatus[] = [
  'NOT_DISPLACED',
  'NOT_DISPLACED',
  'TEMPORARILY_DISPLACED',
  'RELOCATED',
  'IN_SHELTER',
]
const DISASTER_PHRASES: Record<DisasterType, string> = {
  FLOOD: 'flood waters',
  CYCLONE: 'cyclone winds and storm surge',
  RIVERBANK_EROSION: 'riverbank erosion',
  LANDSLIDE: 'a hillside landslide',
  DROUGHT: 'prolonged drought',
  FIRE: 'a homestead fire',
  EARTHQUAKE: 'an earthquake',
  WINTER_COLD_WAVE: 'a severe winter cold wave',
  WATERLOGGING: 'prolonged waterlogging',
  EPIDEMIC: 'a disease outbreak',
  OTHER: 'a local disaster',
}

interface BeneficiaryExtraInput {
  householdSize: number
  dateOfBirth: string
  location: LocationRef
  campaignIds: string[]
}

function buildBeneficiaryExtras(input: BeneficiaryExtraInput, index: number) {
  const linkedCampaign = campaigns.find((campaign) => input.campaignIds.includes(campaign.id))
  const disasterType: DisasterType = linkedCampaign?.disasterType ?? pick(DISASTER_TYPES)
  const childrenCount = int(0, Math.max(0, input.householdSize - 1))
  const elderlyCount = int(0, Math.max(0, Math.min(2, input.householdSize - 1 - childrenCount)))
  const disabilityCount = chance(0.22) ? 1 : 0
  const damageCategory = pick(DAMAGE_CATEGORY_POOL)
  const houseDamage: DamageLevel =
    damageCategory === 'CATASTROPHIC'
      ? 'TOTAL'
      : damageCategory === 'SEVERE'
        ? pick(['SEVERE', 'TOTAL'] as const)
        : damageCategory === 'MODERATE'
          ? pick(['PARTIAL', 'SEVERE'] as const)
          : pick(['NONE', 'PARTIAL'] as const)
  const livelihoodDamage = pick(DAMAGE_LEVEL_POOL)
  const displacementStatus: DisplacementStatus =
    damageCategory === 'CATASTROPHIC'
      ? pick(['IN_SHELTER', 'TEMPORARILY_DISPLACED', 'RELOCATED'] as const)
      : pick(DISPLACEMENT_POOL)
  const road = pick([
    'Main Road',
    'Bazar Road',
    'Union Parishad Road',
    'School Lane',
    'Embankment Road',
  ])
  const impactLine =
    damageCategory === 'CATASTROPHIC'
      ? 'lost most belongings and shelter'
      : damageCategory === 'SEVERE'
        ? 'sustained heavy damage to home and livelihood'
        : damageCategory === 'MODERATE'
          ? 'reported partial damage and income loss'
          : 'reported limited damage and disruption'
  return {
    fatherName: `${pick(MALE_FIRST)} ${pick(MALE_LAST)}`,
    motherName: `${pick(FEMALE_FIRST)} ${pick(FEMALE_LAST)}`,
    birthRegistrationNumber: `${new Date(input.dateOfBirth).getUTCFullYear()}${digits(13)}`,
    photographUrl: `/demo/photos/portrait-${(index % PHOTO_PORTRAIT_COUNT) + 1}.png`,
    childrenCount,
    elderlyCount,
    disabilityCount,
    housingCondition: pick(HOUSING_POOL),
    detailedAddress: `House ${int(1, 140)}, ${input.location.village} ${road}`,
    disasterType,
    damageCategory,
    houseDamage,
    livelihoodDamage,
    displacementStatus,
    disasterDescription: `Household in ${input.location.village} affected by ${DISASTER_PHRASES[disasterType]}; ${impactLine}.`,
  }
}

type BeneficiaryBaseInput = Pick<
  Beneficiary,
  | 'userId'
  | 'fullName'
  | 'nid'
  | 'phone'
  | 'gender'
  | 'dateOfBirth'
  | 'householdSize'
  | 'monthlyIncomeBdt'
  | 'occupation'
  | 'location'
  | 'campaignIds'
>

function buildBeneficiary(
  index: number,
  data: (typeof beneficiaryDemoSeeds)[number],
): Beneficiary {
  const base: BeneficiaryBaseInput = {
    userId: data.userId,
    fullName: data.fullName,
    nid: data.nid,
    phone: data.phone,
    gender: data.gender,
    dateOfBirth: data.dateOfBirth,
    householdSize: data.householdSize,
    monthlyIncomeBdt: data.monthlyIncomeBdt,
    occupation: data.occupation,
    location: data.location,
    campaignIds: data.campaignIds,
  }
  return {
    ...base,
    ...buildBeneficiaryExtras(base, index),
    id: uuid(),
    code: `BEN-2026-${String(index + 1).padStart(4, '0')}`,
    status: data.status,
    riskLevel: data.riskLevel,
    registeredAt: data.registeredAt,
    verifiedAt: data.verifiedAt,
    verifiedBy: data.verifiedBy,
    notes: data.notes,
  }
}

const beneficiaries: Beneficiary[] = beneficiaryDemoSeeds.map((data, index) =>
  buildBeneficiary(index, data),
)

const GENERATED_BENEFICIARIES = 44
const registrableCampaigns = campaigns.filter((campaign) => campaign.status !== 'DRAFT')

for (let index = 0; index < GENERATED_BENEFICIARIES; index += 1) {
  const female = chance(0.56)
  const first = female ? pick(FEMALE_FIRST) : pick(MALE_FIRST)
  const last = female ? pick(FEMALE_LAST) : pick(MALE_LAST)
  const statusRoll = random()
  const status: BeneficiaryStatus =
    statusRoll < 0.6
      ? 'VERIFIED'
      : statusRoll < 0.84
        ? 'PENDING'
        : statusRoll < 0.93
          ? 'SUSPENDED'
          : 'REJECTED'
  const riskLevel: RiskLevel =
    status === 'VERIFIED' ? (chance(0.14) ? 'MEDIUM' : 'LOW') : chance(0.4) ? 'MEDIUM' : 'LOW'
  const registeredOffset = -int(6, 180)
  const registeredAt = iso(registeredOffset, int(9, 16), int(0, 55))
  const verifiedAt = status === 'VERIFIED' ? addDays(registeredAt, int(1, 5), int(10, 16)) : null
  const campaign1 = registrableCampaigns[(index + 4) % registrableCampaigns.length]
  const linkedIds = [campaign1.id]
  if (chance(0.35)) {
    const second = pick(registrableCampaigns)
    if (second.id !== campaign1.id) linkedIds.push(second.id)
  }
  const year = 1960 + int(0, 38)

  const base: BeneficiaryBaseInput = {
    userId: null,
    fullName: `${first} ${last}`,
    nid: `${female ? '4' : '3'}${digits(12)}`,
    phone: `01${pick(['3', '5', '6', '7', '8', '9'])}${digits(8)}`,
    gender: female ? 'FEMALE' : 'MALE',
    dateOfBirth: new Date(Date.UTC(year, int(0, 11), int(1, 28))).toISOString(),
    householdSize: int(2, 9),
    monthlyIncomeBdt: int(2500, 14500),
    occupation: pick(OCCUPATIONS),
    location: randomLocation(),
    campaignIds: linkedIds,
  }

  beneficiaries.push({
    ...base,
    ...buildBeneficiaryExtras(base, beneficiaries.length),
    id: uuid(),
    code: `BEN-2026-${String(beneficiaries.length + 1).padStart(4, '0')}`,
    status,
    riskLevel,
    registeredAt,
    verifiedAt,
    verifiedBy: verifiedAt ? pick(fieldOfficers).id : null,
    notes: chance(0.3)
      ? pick([
          'Registered during union parishad outreach camp.',
          'Referred by local ward member; documents collected on site.',
          'Previously received seasonal relief; re-verified this cycle.',
          'Household head has a disability card on file.',
        ])
      : '',
  })
}

/* -------------------------------------------------------------------------- */
/*                         Applications & verifications                       */
/* -------------------------------------------------------------------------- */

const applications: Application[] = []
const verifications: Verification[] = []

function pickVerificationMethod(): VerificationMethod {
  return pick(['FIELD_VISIT', 'DOCUMENT_REVIEW', 'PHONE_INTERVIEW', 'BIOMETRIC'])
}

function snapshotFromBeneficiary(beneficiary: Beneficiary): {
  personal: ApplicationPersonalInfo
  household: ApplicationHouseholdInfo
  address: ApplicationAddressInfo
  disaster: ApplicationDisasterInfo
} {
  return {
    personal: {
      fullName: beneficiary.fullName,
      fatherName: beneficiary.fatherName,
      motherName: beneficiary.motherName,
      dateOfBirth: beneficiary.dateOfBirth,
      gender: beneficiary.gender,
      phone: beneficiary.phone,
      nid: beneficiary.nid,
      birthRegistrationNumber: beneficiary.birthRegistrationNumber,
      photographUrl: beneficiary.photographUrl,
    },
    household: {
      householdSize: beneficiary.householdSize,
      childrenCount: beneficiary.childrenCount,
      elderlyCount: beneficiary.elderlyCount,
      disabilityCount: beneficiary.disabilityCount,
      occupation: beneficiary.occupation,
      monthlyIncomeBdt: beneficiary.monthlyIncomeBdt,
      housingCondition: beneficiary.housingCondition,
    },
    address: { ...beneficiary.location, detailedAddress: beneficiary.detailedAddress },
    disaster: {
      disasterType: beneficiary.disasterType,
      damageCategory: beneficiary.damageCategory,
      houseDamage: beneficiary.houseDamage,
      livelihoodDamage: beneficiary.livelihoodDamage,
      displacementStatus: beneficiary.displacementStatus,
      description: beneficiary.disasterDescription,
    },
  }
}

function clampToNow(value: string): string {
  if (new Date(value).getTime() <= NOW.getTime()) return value
  return new Date(NOW.getTime() - int(20, 180) * 60_000).toISOString()
}

function between(startIso: string, endIso: string, fraction: number): string {
  const start = new Date(startIso).getTime()
  const end = new Date(endIso).getTime()
  if (end <= start) return clampToNow(endIso)
  return new Date(start + Math.round((end - start) * fraction)).toISOString()
}

function applicationDecisionNotes(status: ApplicationStatus): string | null {
  switch (status) {
    case 'ELIGIBLE':
      return 'Household eligibility confirmed against the union parishad poverty register.'
    case 'INELIGIBLE':
      return 'Household income and asset assessment did not meet the campaign eligibility criteria.'
    case 'REJECTED':
      return 'Application rejected after document screening — identity documents could not be verified.'
    case 'VERIFIED':
      return 'Field verification completed; household record confirmed and awaiting eligibility decision.'
    default:
      return null
  }
}

function buildApplicationHistory(input: {
  status: ApplicationStatus
  createdAt: string
  submittedAt: string
  reviewedAt: string | null
  decisionNotes: string | null
  intakeName: string
  reviewerId: string | null
  reviewerName: string
}): ApplicationStatusEvent[] {
  const events: ApplicationStatusEvent[] = [
    {
      status: 'DRAFT',
      at: input.createdAt,
      byId: null,
      byName: input.intakeName,
      note: 'Draft application created.',
    },
  ]
  if (input.status === 'DRAFT') return events
  events.push({
    status: 'SUBMITTED',
    at: input.submittedAt,
    byId: null,
    byName: input.intakeName,
    note: 'Application submitted for review.',
  })

  const chain: ApplicationStatus[] = []
  if (input.status === 'UNDER_REVIEW') chain.push('UNDER_REVIEW')
  else if (input.status === 'PENDING_VERIFICATION') chain.push('UNDER_REVIEW', 'PENDING_VERIFICATION')
  else if (input.status === 'VERIFIED') chain.push('UNDER_REVIEW', 'PENDING_VERIFICATION', 'VERIFIED')
  else if (input.status === 'ELIGIBLE')
    chain.push('UNDER_REVIEW', 'PENDING_VERIFICATION', 'VERIFIED', 'ELIGIBLE')
  else if (input.status === 'INELIGIBLE') chain.push('UNDER_REVIEW', 'INELIGIBLE')
  else if (input.status === 'REJECTED') chain.push('UNDER_REVIEW', 'REJECTED')

  const fallbackEnd = clampToNow(
    new Date(Math.min(NOW.getTime(), new Date(input.submittedAt).getTime() + 2 * DAY)).toISOString(),
  )
  const end = input.reviewedAt ?? fallbackEnd
  chain.forEach((status, index) => {
    const isFinal = input.reviewedAt !== null && index === chain.length - 1 && status === input.status
    const timestamp = isFinal
      ? input.reviewedAt!
      : between(input.submittedAt, end, (index + 1) / (chain.length + 0.4))
    events.push({
      status,
      at: clampToNow(timestamp),
      byId: isFinal ? input.reviewerId : null,
      byName: isFinal ? input.reviewerName : 'Review desk',
      note: isFinal ? input.decisionNotes : null,
    })
  })
  return events
}

beneficiaries.forEach((beneficiary) => {
  beneficiary.campaignIds.forEach((campaignId) => {
    const campaign = campaigns.find((item) => item.id === campaignId)
    if (!campaign) return
    const startOffset = Math.round((new Date(campaign.startDate).getTime() - NOW.getTime()) / DAY)

    let status: ApplicationStatus
    if (beneficiary.status === 'VERIFIED') {
      if (campaign.status === 'DRAFT') {
        status = 'SUBMITTED'
      } else {
        const roll = random()
        status =
          roll < 0.68
            ? 'ELIGIBLE'
            : roll < 0.78
              ? 'VERIFIED'
              : roll < 0.88
                ? 'PENDING_VERIFICATION'
                : 'UNDER_REVIEW'
      }
    } else if (beneficiary.status === 'PENDING') {
      const roll = random()
      status = roll < 0.35 ? 'SUBMITTED' : roll < 0.68 ? 'UNDER_REVIEW' : 'PENDING_VERIFICATION'
    } else {
      status = chance(0.55) ? 'INELIGIBLE' : 'REJECTED'
    }

    const submittedOffset = Math.min(0, startOffset + int(1, 9))
    const submittedAt = iso(submittedOffset, int(9, 15), int(0, 55))
    const createdAt = addDays(submittedAt, -1, int(9, 15))
    const hasReviewTimestamp =
      status === 'ELIGIBLE' ||
      status === 'VERIFIED' ||
      status === 'INELIGIBLE' ||
      status === 'REJECTED'
    const reviewedAt = hasReviewTimestamp ? clampToNow(addDays(submittedAt, int(2, 6), int(10, 16))) : null
    const reviewer =
      status === 'ELIGIBLE' || status === 'VERIFIED'
        ? chance(0.5)
          ? admin
          : pick(fieldOfficers)
        : chance(0.6)
          ? admin
          : pick(fieldOfficers)
    const intakeOfficer = pick(fieldOfficers)
    const decisionNotes = applicationDecisionNotes(status)
    const snapshot = snapshotFromBeneficiary(beneficiary)

    const application: Application = {
      id: uuid(),
      code: `APP-2026-${String(applications.length + 1).padStart(4, '0')}`,
      campaignId,
      beneficiaryId: beneficiary.id,
      status,
      householdSize: beneficiary.householdSize,
      submittedAt,
      reviewedAt,
      reviewedBy: reviewedAt ? reviewer.id : null,
      decisionNotes,
      ...snapshot,
      submittedBy: intakeOfficer.id,
      lastUpdatedBy: reviewedAt ? reviewer.id : intakeOfficer.id,
      createdAt,
      updatedAt: reviewedAt ?? submittedAt,
      history: buildApplicationHistory({
        status,
        createdAt,
        submittedAt,
        reviewedAt,
        decisionNotes,
        intakeName: intakeOfficer.name,
        reviewerId: reviewer.id,
        reviewerName: reviewer.name,
      }),
    }
    applications.push(application)

    if (status === 'SUBMITTED') return

    const verificationStatus: Verification['status'] =
      status === 'ELIGIBLE' || status === 'VERIFIED'
        ? 'VERIFIED'
        : status === 'PENDING_VERIFICATION'
          ? chance(0.5)
            ? 'IN_PROGRESS'
            : 'SCHEDULED'
          : status === 'UNDER_REVIEW'
            ? 'SCHEDULED'
            : 'FLAGGED'

    const scheduledAt =
      verificationStatus === 'IN_PROGRESS'
        ? clampToNow(iso(0, int(9, 15), int(0, 55)))
        : verificationStatus === 'SCHEDULED'
          ? iso(int(0, 8), int(9, 15), int(0, 55))
          : addDays(submittedAt, int(1, 3), int(10, 15))
    const completed =
      verificationStatus === 'VERIFIED' || verificationStatus === 'FLAGGED'
        ? clampToNow(reviewedAt ?? addDays(submittedAt, int(2, 4), 14))
        : null

    verifications.push({
      id: uuid(),
      applicationId: application.id,
      beneficiaryId: beneficiary.id,
      officerId: pick(fieldOfficers).id,
      method: pickVerificationMethod(),
      status: verificationStatus,
      score:
        verificationStatus === 'VERIFIED'
          ? int(74, 98)
          : verificationStatus === 'FLAGGED'
            ? int(32, 58)
            : null,
      scheduledAt,
      completedAt: completed ? clampToNow(completed) : null,
      findings:
        verificationStatus === 'VERIFIED'
          ? pick([
              'Physical visit confirmed household composition and income level.',
              'NID and land records matched the submitted application.',
              'Income statement verified with ward member and local employer.',
            ])
          : verificationStatus === 'FLAGGED'
            ? pick([
                'Household income exceeds the eligibility ceiling.',
                'Applicant could not be located at the declared address.',
                'NID details did not match the national database excerpt.',
              ])
            : null,
    })
  })
})

/* --------------------------- Draft applications --------------------------- */

const draftSources = [beneficiaries[6], beneficiaries[10], beneficiaries[14], beneficiaries[22]].filter(
  (beneficiary): beneficiary is Beneficiary => Boolean(beneficiary),
)

draftSources.forEach((beneficiary, index) => {
  const campaign = registrableCampaigns[(index + 5) % registrableCampaigns.length]
  if (!campaign) return
  const createdIso = clampToNow(iso(-int(1, 5), int(10, 16), int(0, 55)))
  const intakeOfficer = pick(fieldOfficers)
  const snapshot = snapshotFromBeneficiary(beneficiary)
  snapshot.disaster.disasterType = campaign.disasterType
  applications.push({
    id: uuid(),
    code: `APP-2026-${String(applications.length + 1).padStart(4, '0')}`,
    campaignId: campaign.id,
    beneficiaryId: beneficiary.id,
    status: 'DRAFT',
    householdSize: beneficiary.householdSize,
    submittedAt: createdIso,
    reviewedAt: null,
    reviewedBy: null,
    decisionNotes: null,
    ...snapshot,
    submittedBy: null,
    lastUpdatedBy: intakeOfficer.id,
    createdAt: createdIso,
    updatedAt: createdIso,
    history: [
      {
        status: 'DRAFT',
        at: createdIso,
        byId: intakeOfficer.id,
        byName: intakeOfficer.name,
        note: 'Draft created during household intake visit.',
      },
    ],
  })
})

/* ------------------- Planted duplicate-review scenarios ------------------ */

function registerPlantedBeneficiary(
  source: Beneficiary,
  overrides: Partial<Beneficiary>,
  campaign: Campaign,
  submittedOffset: number,
): { beneficiary: Beneficiary; application: Application } {
  const beneficiary: Beneficiary = {
    ...source,
    id: uuid(),
    code: `BEN-2026-${String(beneficiaries.length + 1).padStart(4, '0')}`,
    userId: null,
    status: 'PENDING',
    riskLevel: 'MEDIUM',
    registeredAt: iso(submittedOffset - 2, 10),
    verifiedAt: null,
    verifiedBy: null,
    campaignIds: [campaign.id],
    notes: 'Demo record planted to exercise duplicate detection and manual review.',
    ...overrides,
  }
  beneficiaries.push(beneficiary)

  const submittedAt = iso(submittedOffset, int(10, 14), int(0, 55))
  const createdAt = addDays(submittedAt, -1, 10)
  const intakeOfficer = pick(fieldOfficers)
  const snapshot = snapshotFromBeneficiary(beneficiary)
  snapshot.disaster.disasterType = campaign.disasterType
  const decisionNotes: string | null = null
  const application: Application = {
    id: uuid(),
    code: `APP-2026-${String(applications.length + 1).padStart(4, '0')}`,
    campaignId: campaign.id,
    beneficiaryId: beneficiary.id,
    status: 'SUBMITTED',
    householdSize: beneficiary.householdSize,
    submittedAt,
    reviewedAt: null,
    reviewedBy: null,
    decisionNotes,
    ...snapshot,
    submittedBy: intakeOfficer.id,
    lastUpdatedBy: intakeOfficer.id,
    createdAt,
    updatedAt: submittedAt,
    history: buildApplicationHistory({
      status: 'SUBMITTED',
      createdAt,
      submittedAt,
      reviewedAt: null,
      decisionNotes: null,
      intakeName: intakeOfficer.name,
      reviewerId: intakeOfficer.id,
      reviewerName: intakeOfficer.name,
    }),
  }
  applications.push(application)
  return { beneficiary, application }
}

const activeCampaigns = campaigns.filter((campaign) => campaign.status === 'ACTIVE')
const dupSourceA = beneficiaries[3]
const dupSourceB = beneficiaries[4]
const dupSourceC = beneficiaries[7]
const campaignForA =
  campaigns.find((campaign) => campaign.id === dupSourceA.campaignIds[0]) ?? activeCampaigns[0]
const campaignForB =
  campaigns.find((campaign) => campaign.id === dupSourceB.campaignIds[0]) ??
  activeCampaigns[1] ??
  activeCampaigns[0]
const campaignForC =
  activeCampaigns.find(
    (campaign) => campaign.id !== campaignForB.id && campaign.id !== campaignForA.id,
  ) ?? activeCampaigns[0]

function freshBirthRegistrationNumber(dateOfBirth: string): string {
  return `${new Date(dateOfBirth).getUTCFullYear()}${digits(13)}`
}

// Exact NID + mobile + similar name + similar household against an existing record.
const plantedA = registerPlantedBeneficiary(
  dupSourceA,
  {
    fullName: `${dupSourceA.fullName} Mia`,
    nid: dupSourceA.nid,
    phone: dupSourceA.phone,
    birthRegistrationNumber: freshBirthRegistrationNumber(dupSourceA.dateOfBirth),
  },
  campaignForA,
  -2,
)

// Exact birth registration number against an existing record.
const plantedB = registerPlantedBeneficiary(
  dupSourceB,
  {
    fullName: `${dupSourceB.fullName} ${dupSourceB.gender === 'FEMALE' ? 'Khatun' : 'Mia'}`,
    nid: `${dupSourceB.gender === 'FEMALE' ? '4' : '3'}${digits(12)}`,
    birthRegistrationNumber: dupSourceB.birthRegistrationNumber,
    phone: `01${pick(['7', '8', '9'])}${digits(8)}`,
    location: { ...dupSourceB.location },
    householdSize: dupSourceB.householdSize,
    monthlyIncomeBdt: dupSourceB.monthlyIncomeBdt,
  },
  campaignForB,
  -2,
)

// Similar household record only (same village, household size and income band).
const plantedC = registerPlantedBeneficiary(
  dupSourceC,
  {
    fullName: `${pick(FEMALE_FIRST)} ${pick(FEMALE_LAST)}`,
    gender: 'FEMALE',
    nid: `4${digits(12)}`,
    birthRegistrationNumber: freshBirthRegistrationNumber(dupSourceC.dateOfBirth),
    phone: `01${pick(['5', '6'])}${digits(8)}`,
    location: { ...dupSourceC.location },
    householdSize: dupSourceC.householdSize,
    monthlyIncomeBdt: Math.max(0, dupSourceC.monthlyIncomeBdt + int(-400, 400)),
    fatherName: `${pick(MALE_FIRST)} ${pick(MALE_LAST)}`,
    motherName: `${pick(FEMALE_FIRST)} ${pick(FEMALE_LAST)}`,
  },
  campaignForC,
  -2,
)

const duplicateReviews: DuplicateReviewRecord[] = [
  {
    id: uuid(),
    applicationId: plantedA.application.id,
    matchKey: `beneficiary:${dupSourceA.id}`,
    status: 'CLEARED',
    riskLevel: 'HIGH',
    reasonSummary: 'Exact NID match, matching mobile number, similar full name',
    reviewerId: admin.id,
    reviewerName: admin.name,
    notes: 'Field officer confirmed the same household head; the registry name was corrected with the fuller surname.',
    reviewedAt: pastIso(-1, 16, 10),
    createdAt: pastIso(-1, 15, 40),
  },
  {
    id: uuid(),
    applicationId: plantedB.application.id,
    matchKey: `beneficiary:${dupSourceB.id}`,
    status: 'CONFIRMED_DUPLICATE',
    riskLevel: 'HIGH',
    reasonSummary: 'Exact birth registration number match',
    reviewerId: admin.id,
    reviewerName: admin.name,
    notes: 'Birth registration number already belongs to an existing household record. Referred for manual follow-up — the application is not automatically rejected.',
    reviewedAt: pastIso(-1, 14, 25),
    createdAt: pastIso(-1, 13, 50),
  },
]

// Keep the planted scenario references meaningful for the reader.
void plantedC

/* -------------------------------------------------------------------------- */
/*                                 Inventory                                  */
/* -------------------------------------------------------------------------- */

interface InventorySeed {
  sku: string
  /** Product key shared by the same product stored at multiple locations. */
  productKey?: string
  name: string
  category: InventoryCategory
  description: string
  unit: InventoryUnit
  onHand: number
  reserved: number
  reorder: number
  warehouse: string
  unitCost: number
  expiryOffset: number | null
  status?: InventoryItemStatus
}

const W_CENTRAL = 'Central Warehouse — Savar'
const W_CHATTOGRAM = 'Regional Depot — Chattogram'
const W_KHULNA = 'Regional Depot — Khulna'
const W_RANGPUR = 'Regional Depot — Rangpur'
const W_BARISHAL = 'Regional Depot — Barishal'
const W_SYLHET = 'Regional Depot — Sylhet'
const W_UKHIA = 'Upazila Store — Ukhia'

const inventorySeeds: InventorySeed[] = [
  { sku: 'FD-RICE-50', name: 'Rice (Miniket)', category: 'FOOD', description: 'Fine-grain Miniket rice packed in 50 kg sacks for household food rations.', unit: 'KG', onHand: 28500, reserved: 6400, reorder: 5000, warehouse: W_CENTRAL, unitCost: 62, expiryOffset: 210 },
  { sku: 'FD-RICE-50-KHL', productKey: 'FD-RICE-50', name: 'Rice (Miniket)', category: 'FOOD', description: 'Fine-grain Miniket rice held at the Khulna regional depot for cyclone response.', unit: 'KG', onHand: 3200, reserved: 400, reorder: 800, warehouse: W_KHULNA, unitCost: 62, expiryOffset: 210 },
  { sku: 'FD-FLOUR-25', name: 'Fortified Wheat Flour', category: 'FOOD', description: 'Vitamin-fortified wheat flour in 25 kg sacks for family ration packs.', unit: 'KG', onHand: 12400, reserved: 2100, reorder: 3000, warehouse: W_CENTRAL, unitCost: 54, expiryOffset: 180 },
  { sku: 'FD-OIL-5L', name: 'Soybean Oil (5L bottle)', category: 'FOOD', description: 'Refined soybean cooking oil in sealed five-litre bottles.', unit: 'LITER', onHand: 8900, reserved: 1800, reorder: 2500, warehouse: W_CHATTOGRAM, unitCost: 172, expiryOffset: 240 },
  { sku: 'FD-LENTIL-01', name: 'Lentil (Masoor Dal)', category: 'FOOD', description: 'Red lentil pulses for protein in emergency food packages.', unit: 'KG', onHand: 6400, reserved: 900, reorder: 2000, warehouse: W_RANGPUR, unitCost: 118, expiryOffset: 150 },
  { sku: 'FD-BISCUIT-HE', name: 'High-energy Biscuits', category: 'FOOD', description: 'Fortified high-energy biscuits for children and elderly household members. Current batch expires soon.', unit: 'PACK', onHand: 4200, reserved: 700, reorder: 1500, warehouse: W_CENTRAL, unitCost: 35, expiryOffset: 14 },
  { sku: 'MD-ORS-01', name: 'Oral Rehydration Salts', category: 'MEDICINE', description: 'WHO-standard ORS sachets for treating dehydration in field clinics.', unit: 'PACK', onHand: 7600, reserved: 400, reorder: 2000, warehouse: W_BARISHAL, unitCost: 12, expiryOffset: 400 },
  { sku: 'MD-PARA-500', name: 'Paracetamol 500mg (strip)', category: 'MEDICINE', description: 'Paracetamol 500 mg blister strips for fever and pain relief.', unit: 'PACK', onHand: 3100, reserved: 250, reorder: 1000, warehouse: W_BARISHAL, unitCost: 45, expiryOffset: 300 },
  { sku: 'MD-KIT-01', name: 'First Aid Kit', category: 'MEDICINE', description: 'Basic first aid kit with dressings, antiseptic and bandages for field teams.', unit: 'KIT', onHand: 640, reserved: 120, reorder: 200, warehouse: W_CENTRAL, unitCost: 1450, expiryOffset: null },
  { sku: 'MD-KIT-01-UKH', productKey: 'MD-KIT-01', name: 'First Aid Kit', category: 'MEDICINE', description: 'First aid kits pre-positioned at the Ukhia upazila store for mobile health camps.', unit: 'KIT', onHand: 180, reserved: 20, reorder: 60, warehouse: W_UKHIA, unitCost: 1450, expiryOffset: null },
  { sku: 'MD-ANTIBIO-01', name: 'Antibiotic Course Pack', category: 'MEDICINE', description: 'Five-day antibiotic course packs dispensed under medical supervision.', unit: 'PACK', onHand: 480, reserved: 60, reorder: 600, warehouse: W_CHATTOGRAM, unitCost: 320, expiryOffset: 90 },
  { sku: 'MD-ZINC-20', name: 'Zinc Tablets 20mg', category: 'MEDICINE', description: 'Zinc tablets used alongside ORS for childhood diarrhoea. Quarantined batch past expiry.', unit: 'PACK', onHand: 300, reserved: 0, reorder: 200, warehouse: W_BARISHAL, unitCost: 18, expiryOffset: -12 },
  { sku: 'SH-TARPAULIN-12', name: 'Tarpaulin Sheet (12x16 ft)', category: 'SHELTER', description: 'Heavy-duty waterproof tarpaulin sheet for emergency roof and shelter repair.', unit: 'PIECE', onHand: 5200, reserved: 900, reorder: 1500, warehouse: W_KHULNA, unitCost: 780, expiryOffset: null },
  { sku: 'SH-ROPE-8MM', name: 'Rope 8mm (50m coil)', category: 'SHELTER', description: 'Weather-resistant rope coils for securing tarpaulins and shelters.', unit: 'PIECE', onHand: 1900, reserved: 200, reorder: 500, warehouse: W_KHULNA, unitCost: 340, expiryOffset: null },
  { sku: 'SH-REPAIRKIT', name: 'Housing Repair Kit', category: 'SHELTER', description: 'Tools, nails and timber fixings for minor house repairs after a disaster.', unit: 'KIT', onHand: 380, reserved: 50, reorder: 400, warehouse: W_KHULNA, unitCost: 3200, expiryOffset: null },
  { sku: 'SH-BLANKET-01', name: 'Blanket (2.5 kg)', category: 'CLOTHING', description: 'Warm 2.5 kg blanket for winter relief distributions.', unit: 'PIECE', onHand: 6800, reserved: 1100, reorder: 2000, warehouse: W_RANGPUR, unitCost: 620, expiryOffset: null },
  { sku: 'WT-PURIFY-01', name: 'Water Purification Tablets', category: 'WATER', description: 'Chlorine purification tablets treating 20 litres of unsafe drinking water per tablet.', unit: 'PACK', onHand: 5400, reserved: 300, reorder: 1500, warehouse: W_SYLHET, unitCost: 28, expiryOffset: 365 },
  { sku: 'WT-CONTAINER-20', name: 'Plastic Water Container 20L', category: 'WATER', description: 'Food-grade 20 litre jerrycan with lid for safe water storage and transport.', unit: 'PIECE', onHand: 1400, reserved: 200, reorder: 350, warehouse: W_SYLHET, unitCost: 420, expiryOffset: null },
  { sku: 'HY-SANITIZER-250', name: 'Hand Sanitizer 250ml', category: 'HYGIENE', description: 'Alcohol-based hand sanitiser gel in 250 ml bottles.', unit: 'PIECE', onHand: 2200, reserved: 150, reorder: 600, warehouse: W_SYLHET, unitCost: 140, expiryOffset: 200 },
  { sku: 'HY-KIT-01', name: 'Family Hygiene Kit', category: 'HYGIENE', description: 'Hygiene kit with soap, sanitary pads, towels and water treatment supplies for a family of five.', unit: 'KIT', onHand: 900, reserved: 150, reorder: 250, warehouse: W_BARISHAL, unitCost: 1250, expiryOffset: null },
  { sku: 'OT-SCHOOLKIT', name: 'School Kit (Grade 1-5)', category: 'OTHER', description: 'School kit with exercise books, pencils, a school bag and a geometry box.', unit: 'KIT', onHand: 1800, reserved: 200, reorder: 500, warehouse: W_CENTRAL, unitCost: 1150, expiryOffset: null },
  { sku: 'OT-NOTEBOOK', name: 'Notebook Bundle (6 pcs)', category: 'OTHER', description: 'Bundle of six ruled exercise notebooks for school-going children.', unit: 'PACK', onHand: 2600, reserved: 300, reorder: 800, warehouse: W_CENTRAL, unitCost: 260, expiryOffset: null },
  { sku: 'CL-SHAWL-01', name: 'Winter Shawl', category: 'CLOTHING', description: 'Thick woven winter shawl for elderly household members.', unit: 'PIECE', onHand: 3900, reserved: 400, reorder: 1200, warehouse: W_RANGPUR, unitCost: 380, expiryOffset: null },
  { sku: 'CL-SWEATER-KID', name: 'Sweater (Children)', category: 'CLOTHING', description: 'Warm knitted sweater for children aged 4 to 12 years.', unit: 'PIECE', onHand: 4500, reserved: 300, reorder: 1000, warehouse: W_RANGPUR, unitCost: 480, expiryOffset: null },
  { sku: 'CL-JACKET-KID', name: 'Winter Jacket (Children)', category: 'CLOTHING', description: 'Quilted windproof jacket for children during cold waves.', unit: 'PIECE', onHand: 1200, reserved: 100, reorder: 400, warehouse: W_RANGPUR, unitCost: 720, expiryOffset: null },
]

const inventory: InventoryItem[] = inventorySeeds.map((seed) => ({
  id: uuid(),
  sku: seed.sku,
  productKey: seed.productKey ?? seed.sku,
  name: seed.name,
  category: seed.category,
  description: seed.description,
  unit: seed.unit,
  quantityOnHand: seed.onHand,
  quantityReserved: seed.reserved,
  reorderLevel: seed.reorder,
  warehouse: seed.warehouse,
  unitCostBdt: seed.unitCost,
  expiryDate: seed.expiryOffset === null ? null : iso(seed.expiryOffset, 0),
  status: seed.status ?? 'ACTIVE',
  updatedAt: iso(-int(0, 9), int(9, 17), int(0, 55)),
}))

const inventoryBySku = (sku: string): InventoryItem => {
  const item = inventory.find((entry) => entry.sku === sku)
  if (!item) throw new Error(`Seed inventory item missing: ${sku}`)
  return item
}

/* -------------------------------------------------------------------------- */
/*                               Distributions                                */
/* -------------------------------------------------------------------------- */

// Phase 09 distribution records are generated after eligibility assessments,
// relief packages and inventory exist, so each record can carry its resolved
// package lines and the household's campaign entitlement.
const distributions: Distribution[] = []
const distributionEntitlements: DistributionEntitlement[] = []

/* -------------------------------------------------------------------------- */
/*                          Inventory stock ledger                            */
/* -------------------------------------------------------------------------- */

const inventoryTransactions: InventoryTransaction[] = []
let inventoryTxnSequence = 0
const stockReferenceCounters = new Map<string, number>()

function nextInventoryTxnCode(): string {
  inventoryTxnSequence += 1
  return `TXN-2026-${String(inventoryTxnSequence).padStart(4, '0')}`
}

function nextStockReference(prefix: string): string {
  const next = (stockReferenceCounters.get(prefix) ?? 0) + 1
  stockReferenceCounters.set(prefix, next)
  return `${prefix}-2026-${String(next).padStart(4, '0')}`
}

interface SeedStockEvent {
  type: InventoryTransactionType
  direction: InventoryTransactionDirection
  quantity: number
  dayOffset: number
  reason: string
  reference: string
  destinationLocation: string | null
  actor: User
}

const stockStaff = [admin, ...fieldOfficers]

function stockEvent(
  type: InventoryTransactionType,
  direction: InventoryTransactionDirection,
  quantity: number,
  dayOffset: number,
  reason: string,
  extra: Partial<Pick<SeedStockEvent, 'reference' | 'destinationLocation' | 'actor'>> = {},
): SeedStockEvent {
  return {
    type,
    direction,
    quantity,
    dayOffset,
    reason,
    reference: extra.reference ?? nextStockReference('TXN'),
    destinationLocation: extra.destinationLocation ?? null,
    actor: extra.actor ?? pick(stockStaff),
  }
}

const stockEventsByItem = new Map<string, SeedStockEvent[]>()

function addStockEvent(item: InventoryItem, event: SeedStockEvent): void {
  const list = stockEventsByItem.get(item.id)
  if (list) list.push(event)
  else stockEventsByItem.set(item.id, [event])
}

inventory.forEach((item, index) => {
  const base = Math.max(1, item.quantityOnHand)
  const releasedQty =
    item.quantityReserved > 40 && index % 5 === 2
      ? Math.max(1, Math.floor(item.quantityReserved * 0.2))
      : 0
  const reservedToSeed = Math.max(0, item.quantityReserved - releasedQty)

  addStockEvent(
    item,
    stockEvent(
      'STOCK_RECEIVED',
      'IN',
      Math.max(1, Math.round(base * (0.04 + (index % 3) * 0.02))),
      -int(1, 4),
      'Goods received from central procurement',
      { reference: nextStockReference('GRN') },
    ),
  )
  if (index % 4 === 0 || index % 4 === 2) {
    addStockEvent(
      item,
      stockEvent(
        'STOCK_DISTRIBUTED',
        'OUT',
        Math.max(1, Math.round(base * 0.06)),
        -int(6, 10),
        'Issued to an active relief campaign',
        { reference: nextStockReference('DST') },
      ),
    )
  }
  if (index % 4 === 1) {
    addStockEvent(
      item,
      stockEvent(
        'STOCK_ADJUSTMENT',
        'OUT',
        Math.max(1, Math.round(base * 0.005)),
        -int(7, 11),
        'Damaged stock written off after warehouse inspection',
        { reference: nextStockReference('ADJ') },
      ),
    )
  }
  if (index % 4 === 3) {
    addStockEvent(
      item,
      stockEvent(
        'STOCK_ADJUSTMENT',
        'IN',
        Math.max(1, Math.round(base * 0.01)),
        -int(7, 11),
        'Physical count correction — surplus found',
        { reference: nextStockReference('ADJ') },
      ),
    )
  }
  if (releasedQty > 0) {
    addStockEvent(
      item,
      stockEvent(
        'STOCK_RELEASED',
        'IN',
        releasedQty,
        -int(9, 14),
        'Unused reservation released back to available stock',
        { reference: nextStockReference('RLS') },
      ),
    )
  }
  if (reservedToSeed > 0) {
    addStockEvent(
      item,
      stockEvent(
        'STOCK_RESERVED',
        'OUT',
        reservedToSeed,
        -int(11, 18),
        'Reserved against scheduled campaign distribution',
        { reference: nextStockReference('RSV') },
      ),
    )
  }
  addStockEvent(
    item,
    stockEvent(
      'STOCK_RECEIVED',
      'IN',
      Math.max(1, Math.round(base * (0.25 + (index % 3) * 0.1))),
      -int(24, 40),
      'Quarterly replenishment consignment',
      { reference: nextStockReference('GRN') },
    ),
  )
  if (index % 3 === 0) {
    addStockEvent(
      item,
      stockEvent(
        'STOCK_ADJUSTMENT',
        'IN',
        Math.max(1, Math.round(base * 0.05)),
        -int(46, 60),
        'Opening stock balance migrated to the stock ledger',
        { reference: nextStockReference('ADJ') },
      ),
    )
  }
})

// Transfers move stock between two location lots under one shared reference.
const seedTransfers = [
  {
    fromSku: 'FD-RICE-50',
    toSku: 'FD-RICE-50-KHL',
    quantity: 1500,
    outDay: -13,
    inDay: -12,
    outReason: 'Transfer to Regional Depot — Khulna ahead of cyclone season',
    inReason: 'Transfer received from Central Warehouse — Savar',
  },
  {
    fromSku: 'MD-KIT-01',
    toSku: 'MD-KIT-01-UKH',
    quantity: 60,
    outDay: -10,
    inDay: -9,
    outReason: 'Pre-position first aid kits at Ukhia upazila store',
    inReason: 'Transfer received from Central Warehouse — Savar',
  },
]

seedTransfers.forEach((transfer) => {
  const source = inventoryBySku(transfer.fromSku)
  const destination = inventoryBySku(transfer.toSku)
  const reference = nextStockReference('TRF')
  addStockEvent(
    source,
    stockEvent('STOCK_TRANSFER', 'OUT', transfer.quantity, transfer.outDay, transfer.outReason, {
      reference,
      destinationLocation: destination.warehouse,
    }),
  )
  addStockEvent(
    destination,
    stockEvent('STOCK_TRANSFER', 'IN', transfer.quantity, transfer.inDay, transfer.inReason, {
      reference,
    }),
  )
})

inventory.forEach((item) => {
  const events = (stockEventsByItem.get(item.id) ?? []).sort((a, b) => b.dayOffset - a.dayOffset)
  let available = Math.max(0, item.quantityOnHand - item.quantityReserved)
  events.forEach((event) => {
    let quantity = event.quantity
    if (event.direction === 'IN') {
      if (available <= 0) return
      quantity = Math.min(quantity, available)
    }
    const previousQuantity = event.direction === 'IN' ? available - quantity : available + quantity
    const record: InventoryTransaction = {
      id: uuid(),
      code: nextInventoryTxnCode(),
      itemId: item.id,
      itemCode: item.sku,
      itemName: item.name,
      type: event.type,
      direction: event.direction,
      quantity,
      previousQuantity,
      newQuantity: available,
      location: item.warehouse,
      destinationLocation: event.destinationLocation,
      reference: event.reference,
      responsibleUserId: event.actor.id,
      responsibleUserName: event.actor.name,
      reason: event.reason,
      createdAt: pastIso(event.dayOffset, int(9, 16), int(0, 55)),
    }
    inventoryTransactions.push(record)
    available = previousQuantity
  })
})

inventoryTransactions.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

/* -------------------------------------------------------------------------- */
/*                              Relief packages                               */
/* -------------------------------------------------------------------------- */

const reliefPackages: ReliefPackage[] = []

function packageLine(sku: string, quantity: number): ReliefPackageLine {
  return { inventoryItemId: inventoryBySku(sku).id, quantity }
}

function reliefPackageSeed(input: {
  name: string
  description: string
  status: ReliefPackage['status']
  lines: ReliefPackageLine[]
  campaignIds: string[]
  notes?: string
  createdOffset: number
  updatedOffset: number
}): ReliefPackage {
  const record: ReliefPackage = {
    id: uuid(),
    code: `PKG-2026-${String(reliefPackages.length + 1).padStart(4, '0')}`,
    name: input.name,
    description: input.description,
    status: input.status,
    items: input.lines,
    campaignIds: input.campaignIds,
    notes: input.notes ?? '',
    createdBy: admin.id,
    createdByName: admin.name,
    updatedBy: admin.id,
    updatedByName: admin.name,
    createdAt: iso(input.createdOffset, 10, 15),
    updatedAt: iso(input.updatedOffset, 15, 30),
  }
  reliefPackages.push(record)
  return record
}

reliefPackageSeed({
  name: 'Emergency Food Package',
  description:
    'Two-week staple food ration for a family of five: rice, flour, cooking oil, lentils and high-energy biscuits.',
  status: 'ACTIVE',
  lines: [
    packageLine('FD-RICE-50', 25),
    packageLine('FD-FLOUR-25', 10),
    packageLine('FD-OIL-5L', 5),
    packageLine('FD-LENTIL-01', 5),
    packageLine('FD-BISCUIT-HE', 4),
  ],
  campaignIds: [campaignById(2).id, campaignById(9).id, campaignById(6).id],
  notes: 'Ration is sized for a household of five for fourteen days.',
  createdOffset: -64,
  updatedOffset: -6,
})

reliefPackageSeed({
  name: 'Flood Relief Package',
  description:
    'Food, water treatment, shelter and hygiene supplies bundled for flood-affected families.',
  status: 'ACTIVE',
  lines: [
    packageLine('FD-RICE-50', 20),
    packageLine('WT-PURIFY-01', 6),
    packageLine('SH-TARPAULIN-12', 2),
    packageLine('SH-ROPE-8MM', 2),
    packageLine('HY-SANITIZER-250', 2),
  ],
  campaignIds: [campaignById(1).id, campaignById(7).id],
  notes: 'Includes one tarpaulin and rope set for emergency roof repair.',
  createdOffset: -58,
  updatedOffset: -9,
})

reliefPackageSeed({
  name: 'Family Hygiene Package',
  description:
    'Hygiene and safe-water supplies for a household of five: family hygiene kit, sanitiser, purification tablets and a water container.',
  status: 'ACTIVE',
  lines: [
    packageLine('HY-KIT-01', 1),
    packageLine('HY-SANITIZER-250', 3),
    packageLine('WT-PURIFY-01', 4),
    packageLine('WT-CONTAINER-20', 1),
  ],
  campaignIds: [campaignById(3).id, campaignById(11).id],
  notes: 'Designed for waterlogged and flood-affected unions.',
  createdOffset: -50,
  updatedOffset: -12,
})

reliefPackageSeed({
  name: 'Medical Support Package',
  description:
    'Essential medicines and first aid supplies for a household with sick or injured members.',
  status: 'ACTIVE',
  lines: [
    packageLine('MD-KIT-01', 1),
    packageLine('MD-ORS-01', 10),
    packageLine('MD-PARA-500', 6),
    packageLine('MD-ANTIBIO-01', 2),
  ],
  campaignIds: [campaignById(4).id, campaignById(10).id],
  notes: 'Antibiotics are handed over only through the camp medical officer.',
  createdOffset: -44,
  updatedOffset: -4,
})

reliefPackageSeed({
  name: 'Winter Clothing Package',
  description:
    'Warm clothing for a household during a cold wave: shawls, children’s sweaters, a blanket and a winter jacket.',
  status: 'ACTIVE',
  lines: [
    packageLine('CL-SHAWL-01', 2),
    packageLine('CL-SWEATER-KID', 2),
    packageLine('SH-BLANKET-01', 2),
    packageLine('CL-JACKET-KID', 1),
  ],
  campaignIds: [campaignById(0).id, campaignById(8).id],
  notes: 'Sized for two adults and two children.',
  createdOffset: -38,
  updatedOffset: -8,
})

reliefPackageSeed({
  name: 'Elderly Care Medical Package',
  description:
    'Extended medicines for elderly households, including paracetamol, zinc tablets, antibiotics and a first aid kit.',
  status: 'ACTIVE',
  lines: [
    packageLine('MD-KIT-01', 1),
    packageLine('MD-PARA-500', 8),
    packageLine('MD-ZINC-20', 4),
    packageLine('MD-ANTIBIO-01', 120),
  ],
  campaignIds: [campaignById(10).id, campaignById(4).id],
  notes: 'Zinc batch is quarantined pending disposal — package cannot be built until restocked.',
  createdOffset: -20,
  updatedOffset: -3,
})

reliefPackageSeed({
  name: 'Shelter Repair Package',
  description:
    'Repair materials for a damaged house: a housing repair kit, tarpaulin sheets and rope coils.',
  status: 'ACTIVE',
  lines: [
    packageLine('SH-REPAIRKIT', 400),
    packageLine('SH-TARPAULIN-12', 2),
    packageLine('SH-ROPE-8MM', 4),
  ],
  campaignIds: [campaignById(7).id, campaignById(1).id],
  notes: 'Housing repair kits are below the requested quantity — awaiting replenishment.',
  createdOffset: -16,
  updatedOffset: -2,
})

reliefPackageSeed({
  name: 'School Kit Package',
  description: 'School bag, stationery kit and notebooks for primary-school children.',
  status: 'INACTIVE',
  lines: [packageLine('OT-SCHOOLKIT', 1), packageLine('OT-NOTEBOOK', 2)],
  campaignIds: [campaignById(5).id],
  notes: 'Disabled until the school kit campaign is activated.',
  createdOffset: -14,
  updatedOffset: -5,
})

/* -------------------------------------------------------------------------- */
/*                             Beneficiary documents                          */
/* -------------------------------------------------------------------------- */

const documents: BeneficiaryDocument[] = []
const userNameById = new Map(users.map((user) => [user.id, user.name]))

beneficiaries.forEach((beneficiary) => {
  const linkedApplication =
    applications.find(
      (application) => application.beneficiaryId === beneficiary.id && application.status === 'DRAFT',
    ) ??
    applications.find(
      (application) => application.beneficiaryId === beneficiary.id && application.status !== 'DRAFT',
    ) ??
    applications.find((application) => application.beneficiaryId === beneficiary.id)

  const categories: DocumentCategory[] = [...STANDARD_DEMO_DOCUMENT_CATEGORIES]
  if (chance(0.55)) categories.push('BIRTH_CERTIFICATE')
  if (chance(0.3)) categories.push('LAND_RECORD')
  if (beneficiary.disabilityCount > 0) categories.push('DISABILITY_CARD')

  const uploaderId = beneficiary.verifiedBy ?? pick(fieldOfficers).id
  const uploaderName = userNameById.get(uploaderId) ?? 'Field officer'
  const uploadDate = beneficiary.registeredAt

  categories.forEach((category) => {
    const template = DEMO_DOCUMENT_TEMPLATES[category]
    const roll = random()
    const status: DocumentStatus =
      beneficiary.status === 'VERIFIED'
        ? roll < 0.82
          ? 'VERIFIED'
          : roll < 0.94
            ? 'PENDING'
            : 'REJECTED'
        : beneficiary.status === 'PENDING'
          ? roll < 0.72
            ? 'PENDING'
            : roll < 0.9
              ? 'VERIFIED'
              : 'REJECTED'
          : roll < 0.5
            ? 'PENDING'
            : roll < 0.75
              ? 'REJECTED'
              : 'VERIFIED'
    const reviewed = status !== 'PENDING'
    const reviewer = status === 'VERIFIED' ? admin : pick(fieldOfficers)
    documents.push({
      id: uuid(),
      code: `DOC-2026-${String(documents.length + 1).padStart(4, '0')}`,
      beneficiaryId: beneficiary.id,
      applicationId: linkedApplication?.id ?? null,
      category,
      fileName: template.fileName,
      mimeType: template.mimeType,
      sizeBytes: template.sizeBytes,
      source: 'DEMO',
      attachmentKey: template.attachmentKey,
      status,
      notes: null,
      uploadedAt: clampToNow(addDays(uploadDate, int(0, 1), int(9, 15))),
      uploadedBy: uploaderId,
      uploadedByName: uploaderName,
      reviewedAt: reviewed ? clampToNow(addDays(uploadDate, int(1, 4), int(10, 16))) : null,
      reviewedBy: reviewed ? reviewer.id : null,
      reviewedByName: reviewed ? reviewer.name : null,
    })
  })
})

/* -------------------------------------------------------------------------- */
/*                               Fraud alerts                                 */
/* -------------------------------------------------------------------------- */

interface FraudSeed {
  type: FraudAlertType
  severity: Severity
  status: FraudAlert['status']
  beneficiaryIndex: number
  summary: string
  detail: string
  resolution?: string
}

const fraudSeeds: FraudSeed[] = [
  {
    type: 'DOCUMENT_TAMPERING',
    severity: 'CRITICAL',
    status: 'OPEN',
    beneficiaryIndex: 9,
    summary: 'NID scan shows signs of digital alteration on the birth-date field',
    detail:
      'Forensic check of the uploaded NID copy detected a mismatched font baseline and compression artefact around the date-of-birth field. The record was submitted twice with different birth years.',
  },
  {
    type: 'OFFICER_ANOMALY',
    severity: 'CRITICAL',
    status: 'OPEN',
    beneficiaryIndex: 14,
    summary: '4 relief handovers confirmed by one officer within 35 minutes at one distribution point',
    detail:
      'Four separate household distributions were confirmed from the same device at a single distribution point within 35 minutes, each with an OTP reference issued faster than the standard verification pace, without the usual beneficiary attendance checks.',
  },
  {
    type: 'DUPLICATE_IDENTITY',
    severity: 'HIGH',
    status: 'OPEN',
    beneficiaryIndex: 21,
    summary: 'Same NID linked to two active households in the same union',
    detail:
      'The national ID number appears on two beneficiary profiles registered 34 days apart with different names but an identical date of birth and address fingerprint.',
  },
  {
    type: 'REPEATED_CLAIM',
    severity: 'HIGH',
    status: 'OPEN',
    beneficiaryIndex: 27,
    summary: 'Three relief claims logged for the same household in one distribution cycle',
    detail:
      'Distribution records show the household collected a full food package at three separate points on the same day, exceeding the once-per-cycle entitlement.',
  },
  {
    type: 'INCOME_DISCREPANCY',
    severity: 'HIGH',
    status: 'UNDER_INVESTIGATION',
    beneficiaryIndex: 33,
    summary: 'Declared monthly income is 62% below the verified employment record',
    detail:
      'Payroll records from a local garment unit show a monthly wage materially higher than the amount declared on the application, suggesting deliberate under-reporting.',
  },
  {
    type: 'LOCATION_MISMATCH',
    severity: 'MEDIUM',
    status: 'OPEN',
    beneficiaryIndex: 38,
    summary: 'Registered address falls 11 km outside the campaign catchment area',
    detail:
      'GPS coordinates captured during a prior distribution place the household outside the union declared on the application. Review whether the beneficiary is enrolled in the correct campaign.',
  },
  {
    type: 'DUPLICATE_IDENTITY',
    severity: 'MEDIUM',
    status: 'UNDER_INVESTIGATION',
    beneficiaryIndex: 42,
    summary: 'Mobile number shared across four beneficiary profiles',
    detail:
      'A single mobile number is registered against four separate applications in the same upazila. Field officers are confirming whether this is a shared community phone or a coordinated claim.',
  },
  {
    type: 'INCOME_DISCREPANCY',
    severity: 'MEDIUM',
    status: 'RESOLVED',
    beneficiaryIndex: 12,
    summary: 'Income declaration inconsistent with asset ownership record',
    detail:
      'Land registry data listed a cultivable plot that was not declared. The household clarified the plot was inherited jointly and not under their cultivation.',
    resolution:
      'Field visit confirmed the plot is jointly held and fallow. Income declaration updated and the application was allowed to proceed.',
  },
  {
    type: 'REPEATED_CLAIM',
    severity: 'MEDIUM',
    status: 'RESOLVED',
    beneficiaryIndex: 18,
    summary: 'Duplicate distribution entry created during a manual stock adjustment',
    detail:
      'The same household appeared twice in a single distribution sheet after a stock reconciliation was entered manually.',
    resolution:
      'Warehouse officer confirmed a clerical duplication. The second entry was voided and the distribution register corrected.',
  },
  {
    type: 'LOCATION_MISMATCH',
    severity: 'LOW',
    status: 'DISMISSED',
    beneficiaryIndex: 30,
    summary: 'Address geocode differed from the ward boundary by 400 metres',
    detail:
      'A routine geofence check flagged the registered address as marginally outside the ward boundary.',
    resolution:
      'Boundary survey confirmed the household sits on a boundary char that shifts seasonally. Alert dismissed as a false positive.',
  },
  {
    type: 'OFFICER_ANOMALY',
    severity: 'MEDIUM',
    status: 'DISMISSED',
    beneficiaryIndex: 36,
    summary: 'Verification completed after standard working hours',
    detail:
      'A verification record was submitted at 22:40 from the field device, outside the operating window.',
    resolution:
      'Officer explained the case was submitted after returning from a remote char with no network coverage. Supervisor confirmed the site visit.',
  },
  {
    type: 'DOCUMENT_TAMPERING',
    severity: 'HIGH',
    status: 'UNDER_INVESTIGATION',
    beneficiaryIndex: 24,
    summary: 'Two identity documents rejected for the same household during verification',
    detail:
      'Both the NID copy and the passport photograph submitted for this household were rejected during document verification — the NID image shows a mismatched font baseline and the photograph does not match the applicant record. Request the original documents before accepting the household.',
  },
  {
    type: 'DUPLICATE_IDENTITY',
    severity: 'HIGH',
    status: 'UNDER_INVESTIGATION',
    beneficiaryIndex: 16,
    summary: 'Two beneficiary profiles share the same NID and household composition',
    detail:
      'A second profile registered in a neighbouring union matches this NID, date of birth and household size, with a different mobile number.',
  },
]

const fraudRules: FraudRule[] = FRAUD_RULE_DEFINITIONS.map((definition) => {
  const lastExecutedAt = iso(-int(1, 3), int(6, 20), int(0, 55))
  return {
    id: uuid(),
    code: definition.code,
    name: definition.name,
    description: definition.description,
    category: definition.category,
    severity: definition.severity,
    type: definition.type,
    enabled: true,
    threshold: definition.threshold,
    thresholdUnit: definition.thresholdUnit,
    thresholdLabel: definition.thresholdLabel,
    conditionSummary: definition.conditionSummary,
    conditions: definition.conditions.map((item) => ({ ...item })),
    lastExecutedAt,
    lastRunEvaluated: int(18, 180),
    lastRunMatches: 0,
    lastRunNewAlerts: 0,
    lastRunDurationMs: int(2, 16),
    totalRuns: int(4, 18),
    totalMatches: 0,
    createdAt: iso(-int(45, 90), 10, 0),
    updatedAt: lastExecutedAt,
    updatedByName: admin.name,
  }
})

const fraudRulesByCode = new Map(fraudRules.map((rule) => [rule.code, rule]))

/** Seeded alerts map to the rule that best explains their detection signal. */
const FRAUD_SEED_RULE_CODES = [
  'FR-023',
  'FR-008',
  'FR-001',
  'FR-005',
  'FR-022',
  'FR-009',
  'FR-002',
  'FR-022',
  'FR-005',
  'FR-009',
  'FR-024',
  'FR-023',
  'FR-001',
]

function shiftMinutes(baseIso: string, minutes: number): string {
  return new Date(new Date(baseIso).getTime() + minutes * 60_000).toISOString()
}

const fraudAlerts: FraudAlert[] = fraudSeeds.map((seed, index) => {
  const beneficiary = beneficiaries[seed.beneficiaryIndex]
  if (beneficiary && (seed.severity === 'CRITICAL' || seed.severity === 'HIGH')) {
    beneficiary.riskLevel = 'HIGH'
  } else if (beneficiary && seed.severity === 'MEDIUM' && beneficiary.riskLevel === 'LOW') {
    beneficiary.riskLevel = 'MEDIUM'
  }
  const application = applications.find((item) => item.beneficiaryId === beneficiary?.id) ?? null
  const campaign = campaigns.find((item) => item.id === application?.campaignId) ?? null
  const rule = fraudRulesByCode.get(FRAUD_SEED_RULE_CODES[index]) ?? fraudRules[0]
  const status = seed.status
  const resolved = status === 'RESOLVED' || status === 'DISMISSED'
  const investigated = status === 'UNDER_INVESTIGATION' || resolved
  const detectedOffset = resolved ? -int(8, 150) : -int(1, 120)
  const detectedAt = iso(detectedOffset, int(8, 18), int(0, 55))
  const assignedAt = investigated ? shiftMinutes(detectedAt, int(45, 300)) : null
  const startedAt = investigated ? shiftMinutes(assignedAt ?? detectedAt, int(15, 180)) : null
  const resolvedAt = resolved ? addDays(detectedAt, int(2, 6), int(11, 16)) : null
  const assignedTo = investigated ? admin.id : null
  const assignedToName = investigated ? admin.name : null

  const evidence: FraudEvidence[] = [
    {
      id: uuid(),
      kind: 'DETECTION',
      label: 'Rule signal',
      value: seed.summary,
      source: `Rule engine · ${rule.code}`,
      entityType: 'FraudSignal',
      entityId: null,
      href: null,
      recordedAt: detectedAt,
      recordedByName: 'Rule engine',
    },
  ]
  if (beneficiary) {
    evidence.push({
      id: uuid(),
      kind: 'DETECTION',
      label: 'Household record',
      value: `${beneficiary.fullName} · ${beneficiary.code} · NID ending ${beneficiary.nid.slice(-4)} · ${beneficiary.location.upazila}, ${beneficiary.location.district}`,
      source: 'Beneficiary registry',
      entityType: 'Beneficiary',
      entityId: beneficiary.id,
      href: `/beneficiaries/${beneficiary.id}`,
      recordedAt: detectedAt,
      recordedByName: 'Rule engine',
    })
  }
  if (application) {
    evidence.push({
      id: uuid(),
      kind: 'DETECTION',
      label: 'Linked application',
      value: `${application.code} · ${application.status.replaceAll('_', ' ')} · submitted ${application.submittedAt.slice(0, 10)}`,
      source: 'Application register',
      entityType: 'Application',
      entityId: application.id,
      href: `/applications/${application.id}`,
      recordedAt: detectedAt,
      recordedByName: 'Rule engine',
    })
  }
  if (campaign) {
    evidence.push({
      id: uuid(),
      kind: 'DETECTION',
      label: 'Campaign context',
      value: `${campaign.code} · ${campaign.title} · ${campaign.location.upazila}, ${campaign.location.district}`,
      source: 'Campaign register',
      entityType: 'Campaign',
      entityId: campaign.id,
      href: `/campaigns/${campaign.id}`,
      recordedAt: detectedAt,
      recordedByName: 'Rule engine',
    })
  }
  evidence.push({
    id: uuid(),
    kind: 'DETECTION',
    label: 'Detection reason',
    value: seed.detail,
    source: `Rule engine · ${rule.code}`,
    entityType: 'FraudSignal',
    entityId: null,
    href: null,
    recordedAt: detectedAt,
    recordedByName: 'Rule engine',
  })

  const history: FraudInvestigationEvent[] = [
    {
      id: uuid(),
      kind: 'DETECTED',
      title: `Alert raised by ${rule.code}`,
      note: seed.summary,
      at: detectedAt,
      byId: null,
      byName: 'Rule engine',
      status: 'OPEN',
      evidenceId: null,
    },
  ]
  if (investigated && assignedAt) {
    history.push({
      id: uuid(),
      kind: 'ASSIGNED',
      title: `Assigned to ${admin.name}`,
      note: 'Initial triage owner assigned for review.',
      at: assignedAt,
      byId: admin.id,
      byName: admin.name,
      status: 'OPEN',
      evidenceId: null,
    })
  }
  if (investigated && startedAt) {
    history.push({
      id: uuid(),
      kind: 'INVESTIGATION_STARTED',
      title: 'Investigation started',
      note: 'Reviewing linked records and supporting evidence.',
      at: startedAt,
      byId: admin.id,
      byName: admin.name,
      status: 'UNDER_INVESTIGATION',
      evidenceId: null,
    })
  }
  if (resolved && resolvedAt) {
    history.push({
      id: uuid(),
      kind: status === 'RESOLVED' ? 'RESOLVED' : 'DISMISSED',
      title: status === 'RESOLVED' ? 'Alert resolved' : 'Dismissed as a false positive',
      note: seed.resolution ?? null,
      at: resolvedAt,
      byId: admin.id,
      byName: admin.name,
      status,
      evidenceId: null,
    })
  }

  return {
    id: uuid(),
    code: `FRD-2026-${String(index + 1).padStart(4, '0')}`,
    type: rule.type,
    category: rule.category,
    ruleId: rule.id,
    ruleCode: rule.code,
    ruleName: rule.name,
    severity: seed.severity,
    status,
    subjectKey: `seed:${rule.code}:${index + 1}`,
    beneficiaryId: beneficiary?.id ?? null,
    campaignId: campaign?.id ?? null,
    applicationId: application?.id ?? null,
    distributionId: null,
    officerId: null,
    inventoryTransactionId: null,
    summary: seed.summary,
    detail: seed.detail,
    detectionReason: seed.detail,
    evidence,
    detectedAt,
    assignedTo,
    assignedToName,
    resolvedAt,
    resolution: seed.resolution ?? null,
    history,
    updatedAt: history[history.length - 1]?.at ?? detectedAt,
  }
})

fraudRules.forEach((rule) => {
  const matches = fraudAlerts.filter((alert) => alert.ruleCode === rule.code).length
  rule.lastRunMatches = matches
  rule.totalMatches = matches
})

/* -------------------------------------------------------------------------- */
/*                                 Complaints                                 */
/* -------------------------------------------------------------------------- */

interface ComplaintSeed {
  category: ComplaintCategory
  status: ComplaintStatus
  priority: Priority
  beneficiaryIndex: number
  subject: string
  description: string
  resolution?: string
  attachments?: Array<{ label: string; fileName: string; fileType: string; sizeKb: number }>
  internalNotes?: Array<{ body: string; dayOffset: number }>
}

const complaintSeeds: ComplaintSeed[] = [
  {
    category: 'RELIEF_NOT_RECEIVED',
    status: 'SUBMITTED',
    priority: 'HIGH',
    beneficiaryIndex: 0,
    subject: 'Approved relief package was not handed over on the distribution day',
    description:
      'The household was told to collect the approved food package at the union distribution point, but the token was turned away and no relief was handed over. Households with later tokens were served at the same point.',
    attachments: [
      {
        label: 'Distribution slip',
        fileName: 'distribution-slip-2026.jpg',
        fileType: 'image/jpeg',
        sizeKb: 412,
      },
      {
        label: 'Token receipt photo',
        fileName: 'token-receipt.jpg',
        fileType: 'image/jpeg',
        sizeKb: 268,
      },
    ],
  },
  {
    category: 'INCORRECT_QUANTITY',
    status: 'RESOLVED',
    priority: 'MEDIUM',
    beneficiaryIndex: 0,
    subject: 'Rice and oil quantities were lower than the approved package',
    description:
      'The approved package lists 15 kg of rice and 2 litres of cooking oil, but only 10 kg of rice and one litre of oil were handed over at the distribution point.',
    resolution:
      'Stock ledger reviewed with the distribution team. The missing 5 kg of rice and 1 litre of oil were handed over from the union depot and the handover sheet was corrected.',
    attachments: [
      {
        label: 'Distribution slip',
        fileName: 'handover-slip-corrected.jpg',
        fileType: 'image/jpeg',
        sizeKb: 356,
      },
    ],
  },
  {
    category: 'INCORRECT_QUANTITY',
    status: 'UNDER_REVIEW',
    priority: 'MEDIUM',
    beneficiaryIndex: 8,
    subject: 'Rice package received 5 kg short of the announced quantity',
    description:
      'The distribution slip mentions 15 kg of rice but the sack weighed 10 kg at the local shop scale.',
    attachments: [
      { label: 'Scale reading photo', fileName: 'rice-sack-weight.jpg', fileType: 'image/jpeg', sizeKb: 512 },
    ],
  },
  {
    category: 'INCORRECT_PACKAGE',
    status: 'RESOLVED',
    priority: 'MEDIUM',
    beneficiaryIndex: 11,
    subject: 'Tarpaulin sheet tore during the first rainfall',
    description:
      'The sheet received for roof repair split along the stitching after one night of rain.',
    resolution: 'Item replaced from the regional depot and the batch flagged for supplier review.',
  },
  {
    category: 'OFFICER_MISCONDUCT',
    status: 'INVESTIGATING',
    priority: 'CRITICAL',
    beneficiaryIndex: 15,
    subject: 'Volunteer demanded payment to prioritise the beneficiary list',
    description:
      'A distribution point volunteer asked for 200 taka to move the household to the front of the queue.',
    attachments: [
      { label: 'Signed statement', fileName: 'statement-shyamnagar.pdf', fileType: 'application/pdf', sizeKb: 184 },
    ],
    internalNotes: [
      {
        body: 'Spoke with the union digital centre operator. The distribution point was staffed by two volunteers; the named volunteer will be interviewed before the next handover day.',
        dayOffset: 4,
      },
      {
        body: 'Requested the attendance sheet for the distribution point from the upazila relief office.',
        dayOffset: 6,
      },
    ],
  },
  {
    category: 'APPLICATION_REJECTION',
    status: 'SUBMITTED',
    priority: 'MEDIUM',
    beneficiaryIndex: 19,
    subject: 'Application marked ineligible without a field visit',
    description:
      'The household was rejected for not meeting the income criteria even though no officer visited the address.',
  },
  {
    category: 'RELIEF_NOT_RECEIVED',
    status: 'CLOSED',
    priority: 'LOW',
    beneficiaryIndex: 23,
    subject: 'Distribution slot changed without prior notice',
    description: 'The distribution was moved from Tuesday to Thursday with no SMS notice to the household.',
    resolution: 'Union digital centre now sends an SMS notice at least 24 hours before distribution.',
  },
  {
    category: 'INCORRECT_PACKAGE',
    status: 'INVESTIGATING',
    priority: 'HIGH',
    beneficiaryIndex: 29,
    subject: 'Winter blankets caused skin irritation',
    description: 'Two of the four blankets distributed in this cycle had a strong chemical smell and caused a rash.',
    internalNotes: [
      {
        body: 'Batch number collected from the household. Checking the inventory receipt against the supplier delivery note.',
        dayOffset: 3,
      },
    ],
  },
  {
    category: 'INCORRECT_QUANTITY',
    status: 'CLOSED',
    priority: 'MEDIUM',
    beneficiaryIndex: 34,
    subject: 'Hygiene kit missing soap and water purification tablets',
    description: 'The sealed kit contained only three of the five listed items.',
    resolution: 'Missing items handed over from the depot stock and the kit count corrected.',
  },
  {
    category: 'VERIFICATION_ISSUE',
    status: 'ASSIGNED',
    priority: 'MEDIUM',
    beneficiaryIndex: 40,
    subject: 'Verification visit recorded the wrong household member count',
    description:
      'The field officer recorded four household members, but six people live in the household and two of them were present during the visit.',
    internalNotes: [
      {
        body: 'Requested the field verification report and the household declaration for comparison.',
        dayOffset: 2,
      },
    ],
  },
  {
    category: 'OFFICER_MISCONDUCT',
    status: 'RESOLVED',
    priority: 'MEDIUM',
    beneficiaryIndex: 41,
    subject: 'Officer refused to share the verification receipt copy',
    description: 'The beneficiary asked for a copy of the verification form and was told it is not provided.',
    resolution: 'Officer counselled on transparency guidelines and the receipt copy was issued.',
  },
  {
    category: 'UNFAIR_DISTRIBUTION',
    status: 'REJECTED',
    priority: 'LOW',
    beneficiaryIndex: 42,
    subject: 'Neighbouring household added to the list ahead of eligible households',
    description:
      'A household that is not registered in the ward received a package before families that had already been verified.',
    resolution:
      'Queue order and the verified household list were checked against the distribution register. Every recipient was on the published list, so the complaint was rejected. The register copy was shared with the complainant.',
  },
  {
    category: 'UNFAIR_DISTRIBUTION',
    status: 'UNDER_REVIEW',
    priority: 'HIGH',
    beneficiaryIndex: 12,
    subject: 'Households without tokens were turned away at the distribution point',
    description:
      'Several verified households whose names were on the published list were turned away because they had not received a token.',
  },
  {
    category: 'OTHER',
    status: 'CLOSED',
    priority: 'LOW',
    beneficiaryIndex: 5,
    subject: 'Request to add a newly married daughter to the household list',
    description: 'The household composition has changed and needs to be updated for the next distribution cycle.',
    resolution: 'Household composition updated at the union digital centre and the change recorded.',
  },
]

function complaintEvent(
  kind: ComplaintEventKind,
  title: string,
  description: string | null,
  at: string,
  actorId: string | null,
  actorName: string,
  internal = false,
): ComplaintEvent {
  return {
    id: uuid(),
    kind,
    title,
    description,
    actorId,
    actorName,
    createdAt: at,
    internal,
  }
}

const COMPLAINT_STATUS_RANK: Record<ComplaintStatus, number> = {
  SUBMITTED: 0,
  UNDER_REVIEW: 1,
  ASSIGNED: 2,
  INVESTIGATING: 3,
  RESOLVED: 4,
  REJECTED: 4,
  CLOSED: 5,
}

const complaints: Complaint[] = complaintSeeds.map((seed, index) => {
  const beneficiary = beneficiaries[seed.beneficiaryIndex]
  const campaignId = beneficiary?.campaignIds[0] ?? null
  const beneficiaryName = beneficiary?.fullName ?? 'Beneficiary'
  const submittedAt = iso(-int(3, 34), int(9, 16), int(0, 55))
  const resolved = seed.status === 'RESOLVED' || seed.status === 'REJECTED' || seed.status === 'CLOSED'
  const resolvedAt = resolved ? addDays(submittedAt, int(3, 9), int(10, 17)) : null
  const assigned = seed.status !== 'SUBMITTED' && seed.status !== 'UNDER_REVIEW' && seed.status !== 'REJECTED'

  const history: ComplaintEvent[] = [
    complaintEvent(
      'SUBMITTED',
      'Complaint submitted',
      `${beneficiaryName} filed the complaint through the beneficiary portal.`,
      submittedAt,
      beneficiary?.userId ?? null,
      beneficiaryName,
    ),
  ]
  const internalNotes: ComplaintInternalNote[] = []
  const rank = COMPLAINT_STATUS_RANK[seed.status]

  if (rank >= 1) {
    history.push(
      complaintEvent(
        'STATUS_CHANGE',
        'Under review',
        'The grievance desk opened the complaint for triage.',
        addDays(submittedAt, 1, 10),
        admin.id,
        admin.name,
      ),
    )
  }
  if (rank >= 2 && seed.status !== 'REJECTED') {
    history.push(
      complaintEvent(
        'ASSIGNED',
        `Assigned to ${admin.name}`,
        `${admin.designation} · ${admin.organization}`,
        addDays(submittedAt, 2, 11),
        admin.id,
        admin.name,
      ),
    )
  }
  if (rank >= 3 && seed.status !== 'REJECTED') {
    history.push(
      complaintEvent(
        'STATUS_CHANGE',
        'Investigation started',
        'Field records, distribution registers and stock ledger entries are being reviewed.',
        addDays(submittedAt, 3, 12),
        admin.id,
        admin.name,
      ),
    )
  }
  if (seed.status === 'RESOLVED' && resolvedAt) {
    history.push(
      complaintEvent(
        'RESOLVED',
        'Complaint resolved',
        seed.resolution ?? 'The grievance desk recorded a resolution.',
        resolvedAt,
        admin.id,
        admin.name,
      ),
    )
  }
  if (seed.status === 'REJECTED' && resolvedAt) {
    history.push(
      complaintEvent(
        'REJECTED',
        'Complaint rejected',
        seed.resolution ?? 'The complaint was rejected after review.',
        resolvedAt,
        admin.id,
        admin.name,
      ),
    )
  }
  if (seed.status === 'CLOSED' && resolvedAt) {
    if (seed.resolution) {
      history.push(
        complaintEvent('RESOLVED', 'Outcome recorded', seed.resolution, resolvedAt, admin.id, admin.name),
      )
    }
    history.push(
      complaintEvent(
        'CLOSED',
        'Complaint closed',
        'No further action is required. The household was informed of the outcome.',
        resolvedAt,
        admin.id,
        admin.name,
      ),
    )
  }

  seed.internalNotes?.forEach((note) => {
    const at = addDays(submittedAt, note.dayOffset, int(10, 15))
    internalNotes.push({
      id: uuid(),
      body: note.body,
      authorId: admin.id,
      authorName: admin.name,
      createdAt: at,
    })
    history.push(
      complaintEvent('NOTE', 'Internal note added', null, at, admin.id, admin.name, true),
    )
  })

  history.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
  internalNotes.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))

  const attachments: ComplaintAttachment[] = (seed.attachments ?? []).map((file) => ({
    id: uuid(),
    ...file,
    source: 'BENEFICIARY',
    uploadedAt: addDays(submittedAt, 0, 10),
    uploadedByName: beneficiaryName,
  }))

  const latestEventAt = history.reduce(
    (latest, event) => (event.createdAt > latest ? event.createdAt : latest),
    submittedAt,
  )
  const updatedAt = resolvedAt && resolvedAt > latestEventAt ? resolvedAt : latestEventAt

  return {
    id: uuid(),
    code: `CMP-2026-${String(index + 1).padStart(4, '0')}`,
    beneficiaryId: beneficiary?.id ?? null,
    campaignId,
    category: seed.category,
    subject: seed.subject,
    description: seed.description,
    attachments,
    submittedAt,
    updatedAt,
    priority: seed.priority,
    assignedTo: assigned ? admin.id : null,
    assignedToName: assigned ? admin.name : null,
    status: seed.status,
    resolution: seed.resolution ?? null,
    resolvedAt,
    internalNotes,
    history,
  }
})

/* -------------------------------------------------------------------------- */
/*                               Notifications                                */
/* -------------------------------------------------------------------------- */

const notificationPreferences: NotificationPreference[] = users.map((user) => ({
  userId: user.id,
  ...defaultNotificationPreference(),
  updatedAt: pastIso(-30, 9, 0),
}))

const preferenceByUser = new Map(notificationPreferences.map((item) => [item.userId, item]))
const notifications: Notification[] = []

interface NotificationSeedInput {
  userId: string
  category: NotificationCategory
  title: string
  message: string
  severity: Notification['severity']
  dayOffset: number
  read: boolean
  href?: string | null
  related?: NotificationRelatedRecord | null
  source: string
  channels?: NotificationChannel[]
}

function notify(input: NotificationSeedInput): void {
  const preference = preferenceByUser.get(input.userId)
  const createdAt = pastIso(input.dayOffset, int(8, 17), int(0, 55))
  notifications.push({
    id: uuid(),
    userId: input.userId,
    category: input.category,
    title: input.title,
    message: input.message,
    severity: input.severity,
    read: input.read,
    readAt: input.read ? createdAt : null,
    createdAt,
    href: input.href ?? null,
    related: input.related ?? null,
    channels:
      input.channels ??
      (preference ? notificationChannelsFor(input.category, preference.channels) : ['IN_APP']),
    source: input.source,
  })
}

const criticalAlert = fraudAlerts.find((alert) => alert.severity === 'CRITICAL') ?? fraudAlerts[0]
notify({
  userId: admin.id,
  category: 'FRAUD_INVESTIGATION_ASSIGNMENT',
  title: 'Critical fraud alert assigned to you',
  message: criticalAlert
    ? `${criticalAlert.code} — ${criticalAlert.summary} Open the alert, review the evidence and record the outcome.`
    : 'A critical fraud alert is waiting for an investigator.',
  severity: 'ERROR',
  dayOffset: 0,
  read: false,
  href: criticalAlert ? '/fraud-monitoring/alerts' : '/fraud-monitoring',
  related: {
    type: 'FRAUD_ALERT',
    id: criticalAlert?.id ?? null,
    label: criticalAlert?.code ?? 'Fraud alert queue',
    href: '/fraud-monitoring/alerts',
  },
  source: 'seed:fraud-assignment',
})

const pausedCampaign = campaignById(3)
notify({
  userId: admin.id,
  category: 'CAMPAIGN_ANNOUNCEMENT',
  title: 'Campaign paused for review',
  message: `${pausedCampaign.title} was paused pending a water quality assessment.`,
  severity: 'WARNING',
  dayOffset: -2,
  read: false,
  href: `/campaigns/${pausedCampaign.id}`,
  related: {
    type: 'CAMPAIGN',
    id: pausedCampaign.id,
    label: pausedCampaign.code,
    href: `/campaigns/${pausedCampaign.id}`,
  },
  source: 'seed:campaign-announcement',
})

const triageComplaint = complaints.find((complaint) => complaint.status === 'SUBMITTED') ?? complaints[0]
notify({
  userId: admin.id,
  category: 'COMPLAINT_UPDATE',
  title: 'New high-priority complaint submitted',
  message: triageComplaint
    ? `${triageComplaint.code} — ${triageComplaint.subject}. Review the complaint and assign an investigator.`
    : 'A beneficiary grievance is waiting for triage.',
  severity: 'WARNING',
  dayOffset: -1,
  read: false,
  href: triageComplaint ? `/complaints/${triageComplaint.id}` : '/complaints',
  related: {
    type: 'COMPLAINT',
    id: triageComplaint?.id ?? null,
    label: triageComplaint?.code ?? 'Complaints',
    href: triageComplaint ? `/complaints/${triageComplaint.id}` : '/complaints',
  },
  source: 'seed:complaint-submitted',
})

notify({
  userId: admin.id,
  category: 'SYSTEM',
  title: 'Low stock thresholds crossed',
  message: 'Two inventory lines — Antibiotic Course Pack and Housing Repair Kit — are below their reorder level.',
  severity: 'INFO',
  dayOffset: -4,
  read: true,
  href: '/inventory',
  related: { type: 'INVENTORY', id: null, label: 'Inventory stock', href: '/inventory' },
  source: 'seed:system-stock',
})

notify({
  userId: admin.id,
  category: 'DISTRIBUTION_UPDATE',
  title: 'Weekly distribution summary ready',
  message: '184 households received relief items in the last 7 days across 5 active campaigns.',
  severity: 'SUCCESS',
  dayOffset: -6,
  read: true,
  href: '/distribution/reports',
  related: { type: 'DISTRIBUTION', id: null, label: 'Distribution reports', href: '/distribution/reports' },
  source: 'seed:distribution-summary',
})

fieldOfficers.forEach((officer, index) => {
  notify({
    userId: officer.id,
    category: 'VERIFICATION_UPDATE',
    title: 'Verification visits scheduled',
    message: `${4 + index} household verification visits are queued for your upazila this week.`,
    severity: 'INFO',
    dayOffset: -index,
    read: index === 0,
    href: '/verification/assignments',
    related: { type: 'VERIFICATION', id: null, label: 'Verification assignments', href: '/verification/assignments' },
    source: 'seed:verification-schedule',
  })
  notify({
    userId: officer.id,
    category: 'CAMPAIGN_ANNOUNCEMENT',
    title: 'Distribution sheet updated',
    message: 'A distribution schedule in your area was updated. Review the revised household list before departure.',
    severity: 'INFO',
    dayOffset: -2 - index,
    read: true,
    href: '/distribution',
    related: { type: 'DISTRIBUTION', id: null, label: 'Distribution schedule', href: '/distribution' },
    source: 'seed:distribution-schedule',
  })
  notify({
    userId: officer.id,
    category: 'APPLICATION_UPDATE',
    title: 'Duplicate entry flagged',
    message: 'One of your recent beneficiary registrations matched an existing NID. Please confirm household details.',
    severity: 'WARNING',
    dayOffset: -5 - index,
    read: false,
    href: '/beneficiaries',
    related: { type: 'APPLICATION', id: null, label: 'Duplicate review', href: '/beneficiaries' },
    source: 'seed:duplicate-flagged',
  })
})

const portalUsers = users.filter((user) => user.role === 'BENEFICIARY')
const portalMessages: Array<{
  category: NotificationCategory
  title: string
  message: string
  severity: Notification['severity']
  read: boolean
  related: NotificationRelatedRecord
}> = [
  {
    category: 'ELIGIBILITY_DECISION',
    title: 'Application approved',
    message: 'Your application has been approved. You will receive a simulated SMS before the distribution date.',
    severity: 'SUCCESS',
    read: true,
    related: { type: 'ELIGIBILITY', id: null, label: 'Eligibility decision', href: '/portal' },
  },
  {
    category: 'DISTRIBUTION_UPDATE',
    title: 'Distribution scheduled',
    message: 'Your relief items are scheduled for delivery at your local distribution point this week.',
    severity: 'INFO',
    read: false,
    related: { type: 'DISTRIBUTION', id: null, label: 'Distribution schedule', href: '/portal' },
  },
  {
    category: 'VERIFICATION_UPDATE',
    title: 'Verification completed',
    message: 'A field officer verified your household information. No further action is needed.',
    severity: 'SUCCESS',
    read: true,
    related: { type: 'VERIFICATION', id: null, label: 'Household verification', href: '/portal' },
  },
]

portalUsers.forEach((user, index) => {
  const messages = portalMessages.slice(index % 2, (index % 2) + 2)
  messages.forEach((message, messageIndex) => {
    notify({
      userId: user.id,
      category: message.category,
      title: message.title,
      message: message.message,
      severity: message.severity,
      dayOffset: -(messageIndex + 1 + index),
      read: message.read,
      href: '/portal',
      related: message.related,
      source: 'seed:portal-update',
    })
  })
  const beneficiary = beneficiaries.find((item) => item.userId === user.id)
  const ownComplaint = beneficiary
    ? complaints.find((complaint) => complaint.beneficiaryId === beneficiary.id)
    : undefined
  if (ownComplaint) {
    notify({
      userId: user.id,
      category: 'COMPLAINT_UPDATE',
      title: 'Complaint update',
      message: `Complaint ${ownComplaint.code} — ${ownComplaint.subject}. Open your complaints list to follow its progress.`,
      severity: 'INFO',
      dayOffset: -2,
      read: index > 0,
      href: '/portal',
      related: {
        type: 'COMPLAINT',
        id: ownComplaint.id,
        label: ownComplaint.code,
        href: '/portal',
      },
      source: 'seed:complaint-update',
    })
  }
  notify({
    userId: user.id,
    category: 'SYSTEM',
    title: 'Welcome to the beneficiary portal',
    message: 'Track your applications, scheduled distributions, complaints and notifications from this account.',
    severity: 'INFO',
    dayOffset: -(10 + index),
    read: true,
    href: '/portal',
    related: { type: 'PORTAL', id: null, label: 'Beneficiary portal', href: '/portal' },
    source: 'seed:system-welcome',
  })
})

notifications.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

/* -------------------------------------------------------------------------- */
/*                                 Audit trail                                */
/* -------------------------------------------------------------------------- */

const auditLogs: AuditLog[] = []

function audit(
  actor: User,
  action: AuditLog['action'],
  entityType: string,
  entityId: string | null,
  summary: string,
  dayOffset: number,
  hour = int(9, 17),
  minute = int(0, 55),
): void {
  auditLogs.push({
    id: uuid(),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    entityType,
    entityId,
    summary,
    createdAt: pastIso(dayOffset, hour, minute),
    module: resolveAuditModule(entityType),
    ipAddress: DEMO_IP_ADDRESS,
    changes: [],
  })
}

audit(admin, 'STATUS_CHANGE', 'Campaign', campaignById(3).id, 'Paused "Clean Water & Sanitation — Haor Basin" pending water quality assessment', -2, 11, 20)
audit(admin, 'UPDATE', 'Campaign', campaignById(2).id, 'Updated eligibility rules for "Emergency Food Support — Ukhia & Teknaf": income ceiling Tk 9,000, minimum household size 2', -7, 10, 30)
audit(admin, 'UPDATE', 'Campaign', campaignById(2).id, 'Assigned Nusrat Jahan as an additional field officer for "Emergency Food Support — Ukhia & Teknaf"', -6, 14, 5)
audit(admin, 'STATUS_CHANGE', 'Campaign', campaignById(11).id, 'Cancelled "Sanitation Recovery — Patuakhali" — tidal flooding receded; remaining budget reallocated', -115, 12, 0)
audit(admin, 'CREATE', 'Campaign', campaignById(11).id, 'Created campaign "Sanitation Recovery — Patuakhali"', -200, 10, 5)
audit(admin, 'STATUS_CHANGE', 'Campaign', campaignById(6).id, 'Marked "Flood Recovery Cash Assistance — Bogura" as completed', -20, 16, 40)
audit(admin, 'STATUS_CHANGE', 'Campaign', campaignById(8).id, 'Marked "Winter Clothing for Char Communities — Bhola" as completed', -15, 14, 10)
audit(admin, 'CREATE', 'Campaign', campaignById(5).id, 'Created draft campaign "School Kit Distribution — Mymensingh"', -26, 12, 30)
audit(admin, 'UPDATE', 'Campaign', campaignById(9).id, 'Increased beneficiary target for "Urban Slum Nutrition Program — Dhaka" to 130 households', -8, 15, 5)
audit(officerNusrat, 'STATUS_CHANGE', 'Campaign', campaignById(1).id, 'Escalated priority of "Cyclone Rehabilitation — Coastal Satkhira" to critical', -12, 9, 45)
audit(officerSabina, 'UPDATE', 'Beneficiary', beneficiaries[0].id, `Updated household income for ${beneficiaries[0].fullName}`, -49, 13, 15)
audit(officerJahangir, 'STATUS_CHANGE', 'Beneficiary', beneficiaries[0].id, `Verified beneficiary ${beneficiaries[0].fullName} after a field visit`, -50, 15, 20)
audit(officerJahangir, 'CREATE', 'Beneficiary', beneficiaries[0].id, `Registered beneficiary ${beneficiaries[0].fullName} (BEN-2026-0001)`, -52, 11, 10)
audit(officerNusrat, 'STATUS_CHANGE', 'Beneficiary', beneficiaries[1].id, `Verified beneficiary ${beneficiaries[1].fullName}`, -39, 13, 30)
audit(officerSabina, 'CREATE', 'Beneficiary', beneficiaries[2].id, `Registered beneficiary ${beneficiaries[2].fullName} (BEN-2026-0003)`, -30, 12, 25)

for (let index = 0; index < 14; index += 1) {
  const beneficiary = beneficiaries[5 + index * 2]
  const officer = pick(fieldOfficers)
  if (!beneficiary) continue
  const createdOffset = Math.round((new Date(beneficiary.registeredAt).getTime() - NOW.getTime()) / DAY)
  audit(
    officer,
    'CREATE',
    'Beneficiary',
    beneficiary.id,
    `Registered beneficiary ${beneficiary.fullName} (${beneficiary.code})`,
    createdOffset,
    int(9, 16),
    int(0, 55),
  )
  if (beneficiary.verifiedAt) {
    const verifiedOffset = Math.round((new Date(beneficiary.verifiedAt).getTime() - NOW.getTime()) / DAY)
    audit(
      officer,
      'STATUS_CHANGE',
      'Beneficiary',
      beneficiary.id,
      `Verification completed for ${beneficiary.fullName}`,
      verifiedOffset,
      int(10, 16),
      int(0, 55),
    )
  }
}

audit(admin, 'LOGIN', 'Session', admin.id, `${admin.name} signed in`, -1, 8, 52)
audit(officerSabina, 'LOGIN', 'Session', officerSabina.id, `${officerSabina.name} signed in`, 0, 9, 10)
audit(officerJahangir, 'LOGIN', 'Session', officerJahangir.id, `${officerJahangir.name} signed in`, -1, 9, 35)
audit(officerNusrat, 'LOGIN', 'Session', officerNusrat.id, `${officerNusrat.name} signed in`, 0, 8, 5)

auditLogs.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

/* -------------------------------------------------------------------------- */
/*           Phase 07 — field verification cases & eligibility                */
/* -------------------------------------------------------------------------- */

const verificationCases: VerificationCase[] = []
const eligibilityAssessments: EligibilityAssessment[] = []

const phaseBeneficiaryById = new Map(beneficiaries.map((item) => [item.id, item]))
const phaseCampaignById = new Map(campaigns.map((item) => [item.id, item]))
const phaseUserById = new Map(users.map((item) => [item.id, item]))
const caseByApplicationId = new Map<string, VerificationCase>()

const VERIFIED_REMARKS = [
  'Visited the homestead with the ward member. Identity, household composition, address, damage and income match the application.',
  'Household was present during the visit. NID sighted, house damage confirmed and income cross-checked with the union parishad.',
  'Field visit completed. All five verification areas were confirmed and photographs of the damaged structure were collected.',
]

const INVESTIGATION_REMARKS = [
  'The household head was unavailable and neighbours could not confirm the declared income. A follow-up visit is needed.',
  'Visible house damage is lighter than declared. Referred for further investigation before an eligibility decision.',
]

function buildSeedEvidence(
  index: number,
  capturedAt: string,
  outcome: VerificationReportOutcome,
): VerificationEvidence[] {
  const kinds: Array<(typeof VERIFICATION_EVIDENCE_TEMPLATES)[number]['kind']> =
    outcome === 'VERIFIED'
      ? ['DISASTER_DAMAGE', 'IDENTITY', 'INCOME']
      : index % 2 === 0
        ? ['DISASTER_DAMAGE', 'OTHER']
        : ['IDENTITY', 'ADDRESS']
  return kinds.map((kind) => {
    const template = VERIFICATION_EVIDENCE_TEMPLATES.find((item) => item.kind === kind)!
    return {
      id: uuid(),
      kind,
      label: template.label,
      fileName: template.fileName,
      attachmentKey: template.attachmentKey,
      capturedAt,
    }
  })
}

function buildSeedReport(input: {
  application: Application
  beneficiary: Beneficiary
  officer: User
  index: number
  completedAt: string
  outcome: VerificationReportOutcome
}): VerificationReport {
  const { application, beneficiary, officer, index, completedAt, outcome } = input
  const site = DEMO_GPS_SITES[index % DEMO_GPS_SITES.length]
  const verified = outcome === 'VERIFIED'
  return {
    id: uuid(),
    applicationId: application.id,
    outcome,
    verificationDate: completedAt,
    submittedAt: completedAt,
    submittedById: officer.id,
    submittedByName: officer.name,
    identity: {
      nidSighted: verified,
      nameMatches: verified,
      photoMatches: verified || chance(0.4),
      notes: verified
        ? 'National ID card sighted; name and photograph matched the applicant.'
        : 'Applicant details could not be fully matched during the visit.',
    },
    household: {
      verifiedMemberCount: verified
        ? beneficiary.householdSize
        : Math.max(1, beneficiary.householdSize - 1),
      childrenCount: beneficiary.childrenCount,
      elderlyCount: beneficiary.elderlyCount,
      disabilityCount: beneficiary.disabilityCount,
      matchesDeclared: verified,
      notes: verified
        ? 'Household members present during the visit matched the application.'
        : 'Member count differed from the application; follow-up required.',
    },
    address: {
      matchesDeclared: verified,
      landmark: `${beneficiary.location.village} homestead, ${beneficiary.location.ward}`,
      latitude: site.latitude,
      longitude: site.longitude,
      notes: verified
        ? `Located at ${site.label}. Homestead matches the declared address.`
        : `Location recorded at ${site.label}; address details need confirmation.`,
    },
    disaster: {
      houseDamage: beneficiary.houseDamage,
      matchesDeclared: verified,
      notes: verified
        ? 'House damage observed on site matches the declared damage category.'
        : 'Observed damage does not fully match the declaration.',
    },
    income: {
      verifiedMonthlyIncomeBdt: verified
        ? beneficiary.monthlyIncomeBdt
        : beneficiary.monthlyIncomeBdt + 1500,
      matchesDeclared: verified,
      notes: verified
        ? 'Income cross-checked with the ward member and local employer.'
        : 'Income could not be confirmed; neighbours reported a higher amount.',
    },
    evidence: buildSeedEvidence(index, completedAt, outcome),
    remarks: verified ? pick(VERIFIED_REMARKS) : pick(INVESTIGATION_REMARKS),
  }
}

applications.forEach((application, index) => {
  if (!['PENDING_VERIFICATION', 'VERIFIED', 'ELIGIBLE', 'INELIGIBLE'].includes(application.status)) return
  const beneficiary = phaseBeneficiaryById.get(application.beneficiaryId)
  const campaign = phaseCampaignById.get(application.campaignId)
  if (!beneficiary || !campaign) return

  const sentEvent = [...application.history]
    .reverse()
    .find((event) => event.status === 'PENDING_VERIFICATION')
  const createdAt = clampToNow(sentEvent?.at ?? addDays(application.submittedAt, 2, 11))

  const campaignOfficers = campaign.assignedOfficerIds
    .map((officerId) => phaseUserById.get(officerId))
    .filter((user): user is User => Boolean(user && user.role === 'FIELD_OFFICER'))
  const officerPool = campaignOfficers.length > 0 ? campaignOfficers : fieldOfficers
  const officer = index % 3 === 0 ? officerSabina : officerPool[index % officerPool.length]

  let status: VerificationCaseStatus
  if (application.status === 'PENDING_VERIFICATION') {
    status =
      index % 9 === 0 ? 'REQUIRES_INVESTIGATION' : index % 5 === 0 ? 'IN_PROGRESS' : 'PENDING'
  } else {
    status = 'VERIFIED'
  }

  const unassigned = status === 'PENDING' && index % 4 === 1
  const assignedAt = clampToNow(addDays(createdAt, 1, int(9, 12)))
  const overdue = (status === 'PENDING' || status === 'IN_PROGRESS') && index % 6 === 0
  const deadline = unassigned
    ? null
    : overdue
      ? iso(-int(1, 4), 17)
      : clampToNow(addDays(assignedAt, int(2, 5), 17))

  const hasReport = status === 'VERIFIED' || status === 'REQUIRES_INVESTIGATION'
  const reportAt = hasReport
    ? clampToNow(addDays(application.submittedAt, int(3, 5), int(11, 16)))
    : null
  const outcome: VerificationReportOutcome | null = hasReport
    ? status === 'REQUIRES_INVESTIGATION'
      ? 'REQUIRES_INVESTIGATION'
      : 'VERIFIED'
    : null
  const report =
    reportAt && outcome
      ? buildSeedReport({
          application,
          beneficiary,
          officer,
          index,
          completedAt: reportAt,
          outcome,
        })
      : null

  const reviewAt = reportAt ? clampToNow(addDays(reportAt, 1, 10)) : null
  const review: VerificationReview | null =
    status === 'VERIFIED' && reportAt && reviewAt && index % 3 !== 0
      ? {
          decision: 'ACCEPTED',
          note: 'Report checked against the evidence collected during the field visit.',
          reviewedAt: reviewAt,
          reviewedById: admin.id,
          reviewedByName: admin.name,
        }
      : null

  const history: VerificationCaseEvent[] = [
    {
      id: uuid(),
      kind: 'created',
      title: 'Verification case opened',
      description: `Application ${application.code} was sent for field verification.`,
      at: createdAt,
      byId: null,
      byName: 'Review desk',
    },
  ]
  if (!unassigned) {
    history.push({
      id: uuid(),
      kind: 'assigned',
      title: `Assigned to ${officer.name}`,
      description: deadline
        ? `Field visit deadline set for the case.`
        : 'Field visit assigned without a deadline.',
      at: assignedAt,
      byId: admin.id,
      byName: admin.name,
    })
  }
  if (status === 'IN_PROGRESS') {
    history.push({
      id: uuid(),
      kind: 'started',
      title: 'Field verification started',
      description: 'The assigned officer began the household verification visit.',
      at: clampToNow(addDays(assignedAt, 1, 10)),
      byId: officer.id,
      byName: officer.name,
    })
  }
  if (report && outcome) {
    history.push({
      id: uuid(),
      kind: 'report',
      title: `Verification report submitted — ${outcome === 'VERIFIED' ? 'verified' : 'requires investigation'}`,
      description: report.remarks,
      at: reportAt!,
      byId: officer.id,
      byName: officer.name,
    })
  }
  if (review) {
    history.push({
      id: uuid(),
      kind: 'review',
      title: 'Report accepted by administrator',
      description: review.note,
      at: review.reviewedAt,
      byId: admin.id,
      byName: admin.name,
    })
  }

  const record: VerificationCase = {
    id: uuid(),
    code: `VER-2026-${String(verificationCases.length + 1).padStart(4, '0')}`,
    applicationId: application.id,
    beneficiaryId: beneficiary.id,
    campaignId: campaign.id,
    status,
    priority: campaign.priority,
    assignedOfficerId: unassigned ? null : officer.id,
    assignedOfficerName: unassigned ? null : officer.name,
    assignedById: unassigned ? null : admin.id,
    assignedByName: unassigned ? null : admin.name,
    assignedAt: unassigned ? null : assignedAt,
    deadline,
    report,
    review,
    history,
    createdAt,
    updatedAt: review?.reviewedAt ?? reportAt ?? assignedAt ?? createdAt,
  }
  verificationCases.push(record)
  caseByApplicationId.set(application.id, record)
})

function applyApplicationDecision(
  application: Application,
  status: Application['status'],
  at: string,
  byId: string | null,
  byName: string,
  note: string,
): void {
  application.status = status
  application.reviewedAt = at
  if (byId) application.reviewedBy = byId
  if (at > application.updatedAt) application.updatedAt = at
  application.history.push({ status, at, byId, byName, note })
}

// Most households were registered inside the area their campaign covers. One
// in four is deliberately left outside the affected wards so the affected-area
// criterion produces genuine ineligibility cases.
const alignedBeneficiaries = new Set<string>()
applications.forEach((application, index) => {
  if (!['VERIFIED', 'ELIGIBLE', 'INELIGIBLE'].includes(application.status)) return
  const beneficiary = phaseBeneficiaryById.get(application.beneficiaryId)
  const campaign = phaseCampaignById.get(application.campaignId)
  if (!beneficiary || !campaign) return
  if (alignedBeneficiaries.has(beneficiary.id)) return
  alignedBeneficiaries.add(beneficiary.id)
  if (index % 4 === 0) return
  const ward = campaign.affectedWards[index % campaign.affectedWards.length] ?? beneficiary.location.ward
  const village =
    campaign.affectedVillages[index % campaign.affectedVillages.length] ?? beneficiary.location.village
  const locationPatch = {
    division: campaign.location.division,
    district: campaign.location.district,
    upazila: campaign.location.upazila,
    union: campaign.location.union,
    ward,
    village,
  }
  beneficiary.location = { ...beneficiary.location, ...locationPatch }
  application.address = { ...application.address, ...locationPatch }
})

// Reject a few required identity documents so the assessment engine produces
// realistic REQUIRES_REVIEW cases that wait for an administrator decision.
const verifiedApplicationsForAssessment = applications.filter(
  (application) => application.status === 'VERIFIED',
)
const reviewDocumentBeneficiaries = new Set<string>()
let reviewDocumentCount = 0
verifiedApplicationsForAssessment.forEach((application, index) => {
  if (reviewDocumentCount >= 4) return
  if (index % 3 !== 1 || reviewDocumentBeneficiaries.has(application.beneficiaryId)) return
  const candidate = documents.find(
    (document) =>
      document.beneficiaryId === application.beneficiaryId &&
      (document.category === 'NID_FRONT' || document.category === 'PHOTOGRAPH') &&
      document.status !== 'REJECTED',
  )
  if (!candidate) return
  candidate.status = 'REJECTED'
  candidate.reviewedAt = clampToNow(new Date(Date.now() - 2 * DAY).toISOString())
  candidate.reviewedBy = admin.id
  candidate.reviewedByName = admin.name
  candidate.notes = 'Rejected during document verification — a clearer copy is required.'
  reviewDocumentBeneficiaries.add(application.beneficiaryId)
  reviewDocumentCount += 1
})

let manuallyAssessApplications = 0
applications.forEach((application, applicationIndex) => {
  if (!['VERIFIED', 'ELIGIBLE', 'INELIGIBLE'].includes(application.status)) return
  const beneficiary = phaseBeneficiaryById.get(application.beneficiaryId)
  const campaign = phaseCampaignById.get(application.campaignId)
  const verificationCase = caseByApplicationId.get(application.id)
  if (!beneficiary || !campaign || !verificationCase) return

  // Leave a couple of verified applications for an administrator to assess by hand.
  if (
    application.status === 'VERIFIED' &&
    applicationIndex % 11 === 4 &&
    manuallyAssessApplications < 2
  ) {
    manuallyAssessApplications += 1
    return
  }

  const outcome = evaluateEligibilityRules({
    beneficiary,
    application,
    campaign,
    verificationCase,
    documents: documents.filter((document) => document.beneficiaryId === beneficiary.id),
    fraudAlerts: fraudAlerts.filter((alert) => alert.beneficiaryId === beneficiary.id),
    duplicateConfirmed: duplicateReviews.some(
      (review) => review.applicationId === application.id && review.status === 'CONFIRMED_DUPLICATE',
    ),
    rules: campaign.eligibilityRules,
  })

  const assessedAt = clampToNow(
    addDays(verificationCase.report?.submittedAt ?? verificationCase.updatedAt, 1, int(10, 15)),
  )
  const automaticResult = outcome.result
  let finalResult = outcome.result
  const overrides: EligibilityOverrideRecord[] = []
  let overrideAt: string | null = null

  if (application.status === 'ELIGIBLE') {
    finalResult = 'ELIGIBLE'
    if (automaticResult !== 'ELIGIBLE') {
      overrideAt = clampToNow(addDays(assessedAt, 1, int(10, 15)))
      overrides.push({
        id: uuid(),
        previousResult: automaticResult,
        newResult: 'ELIGIBLE',
        reason:
          automaticResult === 'INELIGIBLE'
            ? 'Review desk re-checked income and damage evidence on a site visit and confirmed the household qualifies.'
            : 'Documents pending at the time of assessment were verified manually by the review desk.',
        at: overrideAt,
        byId: admin.id,
        byName: admin.name,
      })
    }
  } else if (application.status === 'INELIGIBLE') {
    finalResult = 'INELIGIBLE'
    if (automaticResult !== 'INELIGIBLE') {
      overrideAt = clampToNow(addDays(assessedAt, 1, int(10, 15)))
      overrides.push({
        id: uuid(),
        previousResult: automaticResult,
        newResult: 'INELIGIBLE',
        reason:
          automaticResult === 'ELIGIBLE'
            ? 'The household was found to be receiving benefits under another active campaign; marked ineligible after administrative review.'
            : 'Administrative review confirmed the household does not meet the campaign criteria.',
        at: overrideAt,
        byId: admin.id,
        byName: admin.name,
      })
    }
  } else if (application.status === 'VERIFIED' && automaticResult === 'ELIGIBLE') {
    // An automatic eligible outcome immediately releases the application.
    applyApplicationDecision(
      application,
      'ELIGIBLE',
      assessedAt,
      null,
      'Eligibility engine',
      outcome.explanation,
    )
  } else if (application.status === 'VERIFIED' && automaticResult === 'INELIGIBLE') {
    applyApplicationDecision(
      application,
      'INELIGIBLE',
      assessedAt,
      null,
      'Eligibility engine',
      outcome.explanation,
    )
  }

  const override = overrides[0] ?? null
  const history: EligibilityAssessmentEvent[] = [
    {
      id: uuid(),
      kind: 'assessed',
      title: 'Automatic assessment completed',
      description: outcome.explanation,
      at: assessedAt,
      byId: null,
      byName: 'Eligibility engine (automated)',
      result: automaticResult,
    },
  ]
  if (override) {
    history.push({
      id: uuid(),
      kind: 'override',
      title: `Administrative override — ${override.previousResult} → ${override.newResult}`,
      description: override.reason,
      at: override.at,
      byId: admin.id,
      byName: admin.name,
      result: override.newResult,
    })
  }

  eligibilityAssessments.push({
    id: uuid(),
    code: `ELG-2026-${String(eligibilityAssessments.length + 1).padStart(4, '0')}`,
    applicationId: application.id,
    beneficiaryId: beneficiary.id,
    campaignId: campaign.id,
    result: finalResult,
    automaticResult,
    explanation: override
      ? `${outcome.explanation} Administrative override by ${admin.name}: ${override.reason}`
      : outcome.explanation,
    criteria: outcome.criteria,
    assessedAt,
    assessedById: null,
    assessedByName: 'Eligibility engine (automated)',
    reviewedById: override ? admin.id : null,
    reviewedByName: override ? admin.name : null,
    reviewedAt: override ? override.at : null,
    rulesSnapshot: { ...campaign.eligibilityRules },
    overrides,
    history,
    updatedAt: overrideAt ?? assessedAt,
  })
})

const firstOverriddenAssessment = eligibilityAssessments.find((item) => item.overrides.length > 0)
const firstOpenCase = verificationCases.find((item) => item.status === 'PENDING' && item.assignedOfficerId)
audit(
  admin,
  'UPDATE',
  'Campaign',
  campaignById(2).id,
  'Configured campaign eligibility criteria — affected-area residence, verified application, required documents and duplicate restrictions',
  -7,
  10,
  36,
)
if (firstOpenCase) {
  audit(
    admin,
    'UPDATE',
    'VerificationCase',
    firstOpenCase.id,
    `Assigned verification case ${firstOpenCase.code} to ${firstOpenCase.assignedOfficerName}`,
    -3,
    11,
    15,
  )
}
if (firstOverriddenAssessment) {
  audit(
    admin,
    'UPDATE',
    'EligibilityAssessment',
    firstOverriddenAssessment.id,
    `Overrode eligibility assessment ${firstOverriddenAssessment.code} to ${firstOverriddenAssessment.result} — ${firstOverriddenAssessment.overrides[0].reason}`,
    -2,
    12,
    40,
  )
}

/* -------------------------------------------------------------------------- */
/*       Phase 09 — distribution records, entitlements & receipts             */
/* -------------------------------------------------------------------------- */

const phaseInventoryList = inventory
const phaseInventoryIdMap = new Map<string, InventoryItem>(
  phaseInventoryList.map((item) => [item.id, item]),
)

const DISTRIBUTION_POINT_TEMPLATES: Array<(beneficiary: Beneficiary) => string> = [
  (beneficiary) => `${beneficiary.location.union} Union Parishad field point`,
  (beneficiary) => `${beneficiary.location.upazila} Upazila Parishad ground`,
  (beneficiary) => `${beneficiary.location.ward} Community Centre`,
  (beneficiary) => `${beneficiary.location.village} Primary School field point`,
]

function distributionPointFor(beneficiary: Beneficiary, index: number): string {
  return DISTRIBUTION_POINT_TEMPLATES[index % DISTRIBUTION_POINT_TEMPLATES.length](beneficiary)
}

function packageIsDistributable(pkg: ReliefPackage): boolean {
  if (pkg.items.length === 0) return false
  return pkg.items.every((line) => {
    const item = phaseInventoryIdMap.get(line.inventoryItemId)
    if (!item || item.status !== 'ACTIVE') return false
    if (item.expiryDate && new Date(item.expiryDate).getTime() < NOW.getTime()) return false
    // Seeded allocations must be buildable from the seeded usable stock.
    return item.quantityOnHand - item.quantityReserved >= line.quantity
  })
}

function pickDistributionPackage(campaign: Campaign, index: number): ReliefPackage | null {
  const distributable = reliefPackages.filter(packageIsDistributable)
  if (distributable.length === 0) return null
  const linkedActive = distributable.filter(
    (pkg) => pkg.status === 'ACTIVE' && pkg.campaignIds.includes(campaign.id),
  )
  if (linkedActive.length > 0) return linkedActive[index % linkedActive.length]
  const active = distributable.filter((pkg) => pkg.status === 'ACTIVE')
  if (active.length > 0) return active[index % active.length]
  return distributable[index % distributable.length]
}

let distributionSequence = 0
let entitlementSequence = 0

function nextDistributionCode(): string {
  distributionSequence += 1
  return `DST-2026-${String(distributionSequence).padStart(4, '0')}`
}

function nextEntitlementCode(): string {
  entitlementSequence += 1
  return `ENT-2026-${String(entitlementSequence).padStart(4, '0')}`
}

/** Keeps seeded confirmed records within the reserved quantity on each item. */
const seedReservedRemaining = new Map<string, number>(
  phaseInventoryList.map((item) => [item.id, item.quantityReserved]),
)

function canSeedReservation(lines: DistributionItemLine[]): boolean {
  return lines.every((line) => (seedReservedRemaining.get(line.inventoryItemId) ?? 0) >= line.quantity)
}

function holdSeedReservation(lines: DistributionItemLine[]): void {
  lines.forEach((line) => {
    seedReservedRemaining.set(
      line.inventoryItemId,
      (seedReservedRemaining.get(line.inventoryItemId) ?? 0) - line.quantity,
    )
  })
}

/** Builds ascending past timestamps so a seeded history reads oldest → newest. */
function pastSequence(anchorIso: string, dayOffsets: number[]): string[] {
  const values: string[] = []
  let previous = 0
  dayOffsets.forEach((offset, position) => {
    let time = new Date(addDays(anchorIso, offset, 10 + position)).getTime()
    const cap = NOW.getTime() - (dayOffsets.length - position) * 3_600_000
    if (time > cap) time = cap
    if (time <= previous) time = previous + 60_000
    previous = time
    values.push(new Date(time).toISOString())
  })
  return values
}

function distributionEvent(
  kind: DistributionEventKind,
  title: string,
  description: string | null,
  at: string,
  byId: string | null,
  byName: string,
  status: DistributionStatus,
): DistributionEvent {
  return { id: uuid(), kind, title, description, at, byId, byName, status }
}

const CONFIRMATION_METHODS_SEED: DistributionConfirmationMethod[] = [
  'MANUAL',
  'MANUAL',
  'SIGNATURE',
  'OTP',
  'QR_CODE',
  'MANUAL',
  'SIGNATURE',
]

const seededEntitlementKeys = new Set<string>()

let seededConfirmedOpen = 0
let seededPendingOpen = 0
let seededRequiresReview = 0
let seededCancelled = 0

const MAX_SEED_CONFIRMED = 5
const MAX_SEED_PENDING = 3
const MAX_SEED_REVIEW = 2
const MAX_SEED_CANCELLED = 4

eligibilityAssessments.forEach((assessment, index) => {
  if (assessment.result !== 'ELIGIBLE') return
  const campaign = phaseCampaignById.get(assessment.campaignId)
  const beneficiary = phaseBeneficiaryById.get(assessment.beneficiaryId)
  if (!campaign || !beneficiary) return
  if (beneficiary.status !== 'VERIFIED') return
  if (campaign.status === 'DRAFT') return

  const entitlementKey = `${campaign.id}:${beneficiary.id}`
  if (seededEntitlementKeys.has(entitlementKey)) return
  seededEntitlementKeys.add(entitlementKey)

  const pkg = pickDistributionPackage(campaign, index)
  const issuedAt = clampToNow(addDays(assessment.assessedAt, 1, 10))

  // Eligible households whose campaign has no distributable package still
  // receive their entitlement so the eligibility list shows them as available.
  if (!pkg) {
    distributionEntitlements.push({
      id: uuid(),
      code: nextEntitlementCode(),
      key: entitlementKey,
      campaignId: campaign.id,
      beneficiaryId: beneficiary.id,
      status: 'AVAILABLE',
      distributionId: null,
      distributionCode: null,
      packageId: null,
      issuedAt,
      updatedAt: issuedAt,
      reservedAt: null,
      consumedAt: null,
      releasedAt: null,
      releaseReason: null,
    })
    return
  }

  const items: DistributionItemLine[] = pkg.items.map((line) => {
    const item = phaseInventoryIdMap.get(line.inventoryItemId)!
    return {
      inventoryItemId: item.id,
      sku: item.sku,
      name: item.name,
      category: item.category,
      unit: item.unit,
      quantityPerPackage: line.quantity,
      quantity: line.quantity,
      unitCostBdt: item.unitCostBdt,
      lineValueBdt: line.quantity * item.unitCostBdt,
      warehouse: item.warehouse,
    }
  })
  const totalQuantity = items.reduce((total, line) => total + line.quantity, 0)
  const estimatedValueBdt = items.reduce((total, line) => total + line.lineValueBdt, 0)
  const locationLabel = distributionPointFor(beneficiary, index)
  const confirmationMethod = CONFIRMATION_METHODS_SEED[index % CONFIRMATION_METHODS_SEED.length]

  const campaignOfficerIds = campaign.assignedOfficerIds.filter((officerId) => {
    const user = phaseUserById.get(officerId)
    return Boolean(user && user.role === 'FIELD_OFFICER' && user.isActive)
  })
  const officerPool: User[] =
    campaignOfficerIds.length > 0
      ? campaignOfficerIds.map((officerId) => phaseUserById.get(officerId)!)
      : [fieldOfficers[index % fieldOfficers.length]]
  const officer = officerPool[index % officerPool.length]

  const canReserve = canSeedReservation(items)
  const campaignOpen = campaign.status === 'ACTIVE'

  const wantsCancel = index % 11 === 3 && seededCancelled < MAX_SEED_CANCELLED
  const wantsReview =
    !wantsCancel &&
    campaign.status !== 'CANCELLED' &&
    index % 9 === 7 &&
    seededRequiresReview < MAX_SEED_REVIEW &&
    canReserve
  const wantsConfirmed =
    !wantsCancel &&
    !wantsReview &&
    campaignOpen &&
    index % 6 === 2 &&
    seededConfirmedOpen < MAX_SEED_CONFIRMED &&
    canReserve
  const wantsPending =
    !wantsCancel &&
    !wantsReview &&
    !wantsConfirmed &&
    campaignOpen &&
    index % 8 === 5 &&
    seededPendingOpen < MAX_SEED_PENDING

  let status: DistributionStatus = 'COMPLETED'
  if (wantsCancel) status = 'CANCELLED'
  else if (wantsReview) status = 'REQUIRES_REVIEW'
  else if (wantsConfirmed) status = 'CONFIRMED'
  else if (wantsPending) status = 'PENDING'

  const code = nextDistributionCode()
  const receiptCode = code.replace('DST', 'RCP')
  const id = uuid()
  const entitlementId = uuid()
  const entitlementCode = nextEntitlementCode()

  let createdAt = ''
  let confirmedAt: string | null = null
  let completedAt: string | null = null
  let cancelledAt: string | null = null
  let distributionDate = ''
  let reason: string | null = null
  let previousStatus: DistributionStatus | null = null
  let confirmationReference: string | null = null
  let notes = ''
  let history: DistributionEvent[] = []
  let entitlementStatus: EntitlementStatus = 'RESERVED'
  let entitlementReservedAt: string | null = null
  let entitlementConsumedAt: string | null = null
  let entitlementReleasedAt: string | null = null
  let entitlementReleaseReason: string | null = null

  if (status === 'COMPLETED') {
    const [created, scheduled, completed] = pastSequence(assessment.assessedAt, [1, 2, 3])
    createdAt = created
    confirmedAt = scheduled
    distributionDate = scheduled
    completedAt = completed
    confirmationReference = `${confirmationMethod.slice(0, 3)}-2026-${String(index + 1).padStart(4, '0')}`
    notes = 'Handed over at the distribution point against the household entitlement.'
    history = [
      distributionEvent(
        'CREATED',
        'Distribution prepared',
        `${pkg.name} prepared for ${beneficiary.fullName}.`,
        created,
        admin.id,
        admin.name,
        'PENDING',
      ),
      distributionEvent(
        'CONFIRMED',
        'Distribution confirmed and stock reserved',
        `${items.length} item line${items.length === 1 ? '' : 's'} reserved from inventory for the household.`,
        scheduled,
        officer.id,
        officer.name,
        'CONFIRMED',
      ),
      distributionEvent(
        'COMPLETED',
        'Relief package handed over',
        `Receipt ${receiptCode} issued after ${confirmationMethod.toLowerCase()} confirmation.`,
        completed,
        officer.id,
        officer.name,
        'COMPLETED',
      ),
    ]
    entitlementStatus = 'CONSUMED'
    entitlementReservedAt = scheduled
    entitlementConsumedAt = completed
  } else if (status === 'CONFIRMED') {
    createdAt = iso(-int(1, 3), int(9, 15))
    confirmedAt = createdAt
    distributionDate = iso(int(2, 12), int(9, 15))
    notes = 'Stock reserved for the upcoming distribution cycle.'
    history = [
      distributionEvent(
        'CREATED',
        'Distribution prepared',
        `${pkg.name} prepared for ${beneficiary.fullName}.`,
        createdAt,
        admin.id,
        admin.name,
        'PENDING',
      ),
      distributionEvent(
        'CONFIRMED',
        'Distribution confirmed and stock reserved',
        `${items.length} item line${items.length === 1 ? '' : 's'} reserved. Handover scheduled for ${distributionDate.slice(0, 10)}.`,
        confirmedAt,
        officer.id,
        officer.name,
        'CONFIRMED',
      ),
    ]
    holdSeedReservation(items)
    seededConfirmedOpen += 1
    entitlementReservedAt = confirmedAt
  } else if (status === 'PENDING') {
    createdAt = iso(-int(0, 2), int(9, 15))
    distributionDate = iso(int(4, 16), int(9, 15))
    notes = 'Awaiting confirmation and stock reservation.'
    history = [
      distributionEvent(
        'CREATED',
        'Distribution saved as pending',
        `${pkg.name} prepared for ${beneficiary.fullName}; stock is not reserved until the distribution is confirmed.`,
        createdAt,
        officer.id,
        officer.name,
        'PENDING',
      ),
    ]
    seededPendingOpen += 1
  } else if (status === 'REQUIRES_REVIEW') {
    const [created, scheduled, flagged] = pastSequence(assessment.assessedAt, [1, 2, 4])
    createdAt = created
    confirmedAt = scheduled
    distributionDate = scheduled
    previousStatus = 'CONFIRMED'
    reason = 'Household representative could not complete the simulated confirmation at the distribution point — referred for review.'
    notes = 'Stock remains reserved while the record awaits administrator review.'
    confirmationReference = `MAN-2026-${String(index + 1).padStart(4, '0')}`
    history = [
      distributionEvent(
        'CREATED',
        'Distribution prepared',
        `${pkg.name} prepared for ${beneficiary.fullName}.`,
        created,
        admin.id,
        admin.name,
        'PENDING',
      ),
      distributionEvent(
        'CONFIRMED',
        'Distribution confirmed and stock reserved',
        `${items.length} item line${items.length === 1 ? '' : 's'} reserved for the household.`,
        scheduled,
        officer.id,
        officer.name,
        'CONFIRMED',
      ),
      distributionEvent(
        'FLAGGED',
        'Flagged for review',
        reason,
        flagged,
        admin.id,
        admin.name,
        'REQUIRES_REVIEW',
      ),
    ]
    holdSeedReservation(items)
    seededRequiresReview += 1
    entitlementReservedAt = scheduled
  } else {
    const [created, cancelled] = pastSequence(assessment.assessedAt, [1, 3])
    createdAt = created
    distributionDate = created
    cancelledAt = cancelled
    previousStatus = 'PENDING'
    reason = 'Household did not attend the distribution point — cancelled so the entitlement can be rescheduled.'
    notes = 'Cancelled before stock was reserved. The campaign entitlement is available again.'
    history = [
      distributionEvent(
        'CREATED',
        'Distribution prepared',
        `${pkg.name} prepared for ${beneficiary.fullName}.`,
        created,
        admin.id,
        admin.name,
        'PENDING',
      ),
      distributionEvent(
        'CANCELLED',
        'Distribution cancelled',
        reason,
        cancelled,
        admin.id,
        admin.name,
        'CANCELLED',
      ),
    ]
    entitlementStatus = 'AVAILABLE'
    entitlementReleasedAt = cancelled
    entitlementReleaseReason = reason
    seededCancelled += 1
  }

  const record: Distribution = {
    id,
    code,
    entitlementKey,
    campaignId: campaign.id,
    beneficiaryId: beneficiary.id,
    packageId: pkg.id,
    packageCode: pkg.code,
    packageName: pkg.name,
    packageCount: 1,
    officerId: officer.id,
    officerName: officer.name,
    distributionDate,
    location: beneficiary.location,
    locationLabel,
    items,
    totalQuantity,
    estimatedValueBdt,
    confirmationMethod,
    confirmationReference,
    status,
    notes,
    receiptCode,
    reason,
    previousStatus,
    createdAt,
    createdById: admin.id,
    createdByName: admin.name,
    confirmedAt,
    completedAt,
    cancelledAt,
    updatedAt: cancelledAt ?? completedAt ?? confirmedAt ?? createdAt,
    history,
  }
  distributions.push(record)

  distributionEntitlements.push({
    id: entitlementId,
    code: entitlementCode,
    key: entitlementKey,
    campaignId: campaign.id,
    beneficiaryId: beneficiary.id,
    status: entitlementStatus,
    distributionId: entitlementStatus === 'AVAILABLE' ? null : id,
    distributionCode: entitlementStatus === 'AVAILABLE' ? null : code,
    packageId: entitlementStatus === 'AVAILABLE' ? null : pkg.id,
    issuedAt,
    updatedAt: cancelledAt ?? completedAt ?? confirmedAt ?? createdAt,
    reservedAt: entitlementReservedAt,
    consumedAt: entitlementConsumedAt,
    releasedAt: entitlementReleasedAt,
    releaseReason: entitlementReleaseReason,
  })
})

// Link fraud alerts that were seeded before distribution records existed.
fraudAlerts.forEach((alert) => {
  if (!alert.distributionId && alert.beneficiaryId) {
    const match =
      distributions.find(
        (item) => item.beneficiaryId === alert.beneficiaryId && item.status === 'COMPLETED',
      ) ?? distributions.find((item) => item.beneficiaryId === alert.beneficiaryId)
    if (match) alert.distributionId = match.id
  }
  if (!alert.distributionId) return
  const distribution = distributions.find((item) => item.id === alert.distributionId)
  if (!distribution) return
  if (!alert.officerId) alert.officerId = distribution.officerId
  if (!alert.evidence.some((item) => item.entityType === 'Distribution')) {
    alert.evidence.push({
      id: uuid(),
      kind: 'DETECTION',
      label: 'Related distribution',
      value: `${distribution.code} · ${distribution.packageName} · ${distribution.status.replaceAll('_', ' ')} · ${distribution.locationLabel}`,
      source: 'Distribution register',
      entityType: 'Distribution',
      entityId: distribution.id,
      href: `/distribution/${distribution.id}`,
      recordedAt: alert.detectedAt,
      recordedByName: 'Rule engine',
    })
  }
})

distributions.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

const seedCompletedDistribution = distributions.find((item) => item.status === 'COMPLETED')
if (seedCompletedDistribution) {
  const completedOffset = Math.round(
    (new Date(seedCompletedDistribution.completedAt ?? seedCompletedDistribution.createdAt).getTime() -
      NOW.getTime()) /
      DAY,
  )
  audit(
    admin,
    'CREATE',
    'Distribution',
    seedCompletedDistribution.id,
    `Completed distribution ${seedCompletedDistribution.code} — ${seedCompletedDistribution.packageName} to ${phaseBeneficiaryById.get(seedCompletedDistribution.beneficiaryId)?.fullName ?? 'household'} (Tk ${Math.round(seedCompletedDistribution.estimatedValueBdt).toLocaleString('en-IN')})`,
    completedOffset,
    14,
    25,
  )
}
const seedConfirmedDistribution = distributions.find((item) => item.status === 'CONFIRMED')
if (seedConfirmedDistribution) {
  const createdOffset = Math.round(
    (new Date(seedConfirmedDistribution.createdAt).getTime() - NOW.getTime()) / DAY,
  )
  audit(
    admin,
    'UPDATE',
    'Distribution',
    seedConfirmedDistribution.id,
    `Confirmed distribution ${seedConfirmedDistribution.code} and reserved stock for ${seedConfirmedDistribution.packageName}`,
    createdOffset,
    11,
    10,
  )
}
const seedReviewDistribution = distributions.find((item) => item.status === 'REQUIRES_REVIEW')
if (seedReviewDistribution) {
  const reviewOffset = Math.round(
    (new Date(seedReviewDistribution.updatedAt).getTime() - NOW.getTime()) / DAY,
  )
  audit(
    admin,
    'STATUS_CHANGE',
    'Distribution',
    seedReviewDistribution.id,
    `Flagged distribution ${seedReviewDistribution.code} for review — ${seedReviewDistribution.reason}`,
    reviewOffset,
    15,
    40,
  )
}

/* -------------------------------------------------------------------------- */
/*          Phase 08 — inventory, stock ledger & relief packages              */
/* -------------------------------------------------------------------------- */

const riceStock = inventoryBySku('FD-RICE-50')
audit(
  officerSabina,
  'UPDATE',
  'InventoryItem',
  riceStock.id,
  `Received stock for ${riceStock.name} (${riceStock.sku}) into ${riceStock.warehouse}`,
  -3,
  11,
  10,
)
audit(
  admin,
  'UPDATE',
  'InventoryItem',
  riceStock.id,
  `Transferred 1,500 kg of ${riceStock.name} to Regional Depot — Khulna`,
  -13,
  14,
  20,
)
const foodPackageSeed = reliefPackages[0]
if (foodPackageSeed) {
  audit(
    admin,
    'CREATE',
    'ReliefPackage',
    foodPackageSeed.id,
    `Created relief package ${foodPackageSeed.code} — ${foodPackageSeed.name}`,
    -64,
    10,
    20,
  )
  audit(
    admin,
    'UPDATE',
    'ReliefPackage',
    foodPackageSeed.id,
    `Updated item quantities for ${foodPackageSeed.name} and linked it to ${foodPackageSeed.campaignIds.length} campaigns`,
    -6,
    15,
    30,
  )
}
const schoolPackageSeed = reliefPackages[reliefPackages.length - 1]
if (schoolPackageSeed) {
  audit(
    admin,
    'STATUS_CHANGE',
    'ReliefPackage',
    schoolPackageSeed.id,
    `Disabled relief package ${schoolPackageSeed.code} — ${schoolPackageSeed.name}`,
    -5,
    11,
    45,
  )
}
auditLogs.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

/* -------------------------------------------------------------------------- */
/*                                  Export                                    */
/* -------------------------------------------------------------------------- */

export function buildSeedData(): SeedData {
  return {
    users: users.map((item) => ({ ...item })),
    campaigns: campaigns.map((item) => ({ ...item })),
    beneficiaries: beneficiaries.map((item) => ({ ...item })),
    applications: applications.map((item) => ({ ...item })),
    documents: documents.map((item) => ({ ...item })),
    duplicateReviews: duplicateReviews.map((item) => ({ ...item })),
    verifications: verifications.map((item) => ({ ...item })),
    verificationCases: verificationCases.map((item) => ({ ...item })),
    eligibilityAssessments: eligibilityAssessments.map((item) => ({ ...item })),
    inventory: inventory.map((item) => ({ ...item })),
    inventoryTransactions: inventoryTransactions.map((item) => ({ ...item })),
    reliefPackages: reliefPackages.map((item) => ({ ...item })),
    distributions: distributions.map((item) => ({ ...item })),
    distributionEntitlements: distributionEntitlements.map((item) => ({ ...item })),
    fraudAlerts: fraudAlerts.map((item) => ({ ...item })),
    fraudRules: fraudRules.map((item) => ({
      ...item,
      conditions: item.conditions.map((entry) => ({ ...entry })),
    })),
    complaints: complaints.map((item) => ({ ...item })),
    notifications: notifications.map((item) => ({ ...item })),
    notificationPreferences: notificationPreferences.map((item) => ({
      ...item,
      categories: { ...item.categories },
      channels: { ...item.channels },
    })),
    auditLogs: auditLogs.map((item) => ({ ...item })),
    settings: settings.map((item) => ({
      ...item,
      general: { ...item.general },
      organization: { ...item.organization },
      regional: { ...item.regional },
      notifications: {
        ...item.notifications,
        defaultCategories: { ...item.notifications.defaultCategories },
        defaultChannels: { ...item.notifications.defaultChannels },
      },
    })),
  }
}
