import {
  DEMO_DOCUMENT_TEMPLATES,
  STANDARD_DEMO_DOCUMENT_CATEGORIES,
} from '@/lib/constants/applications'
import { DEFAULT_CAMPAIGN_ELIGIBILITY_RULES } from '@/lib/constants/campaigns'
import { BANGLADESH_LOCATIONS, VILLAGES, WARDS } from '@/lib/constants/locations'
import { DISASTER_TYPES } from '@/lib/types'
import type {
  Application,
  ApplicationAddressInfo,
  ApplicationDisasterInfo,
  ApplicationHouseholdInfo,
  ApplicationPersonalInfo,
  ApplicationStatus,
  ApplicationStatusEvent,
  AuditLog,
  Beneficiary,
  BeneficiaryDocument,
  BeneficiaryStatus,
  Campaign,
  CampaignCategory,
  CampaignEligibilityRules,
  CampaignStatus,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  DamageCategory,
  DamageLevel,
  DisasterType,
  DisplacementStatus,
  Distribution,
  DocumentCategory,
  DocumentStatus,
  DuplicateReviewRecord,
  FraudAlert,
  FraudAlertType,
  HousingCondition,
  InventoryCategory,
  InventoryItem,
  InventoryUnit,
  LocationRef,
  Notification,
  Priority,
  RiskLevel,
  Severity,
  User,
  Verification,
  VerificationMethod,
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
  'inventory',
  'distributions',
  'fraudAlerts',
  'complaints',
  'notifications',
  'auditLogs',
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
  name: string
  category: InventoryCategory
  unit: InventoryUnit
  onHand: number
  reserved: number
  reorder: number
  warehouse: string
  unitCost: number
  expiryOffset: number | null
}

const W_CENTRAL = 'Central Warehouse — Savar'
const W_CHATTOGRAM = 'Regional Depot — Chattogram'
const W_KHULNA = 'Regional Depot — Khulna'
const W_RANGPUR = 'Regional Depot — Rangpur'
const W_BARISHAL = 'Regional Depot — Barishal'
const W_SYLHET = 'Regional Depot — Sylhet'

const inventorySeeds: InventorySeed[] = [
  { sku: 'FD-RICE-50', name: 'Rice (Miniket)', category: 'FOOD', unit: 'KG', onHand: 28500, reserved: 6400, reorder: 5000, warehouse: W_CENTRAL, unitCost: 62, expiryOffset: 210 },
  { sku: 'FD-FLOUR-25', name: 'Fortified Wheat Flour', category: 'FOOD', unit: 'KG', onHand: 12400, reserved: 2100, reorder: 3000, warehouse: W_CENTRAL, unitCost: 54, expiryOffset: 180 },
  { sku: 'FD-OIL-5L', name: 'Soybean Oil (5L bottle)', category: 'FOOD', unit: 'LITER', onHand: 8900, reserved: 1800, reorder: 2500, warehouse: W_CHATTOGRAM, unitCost: 172, expiryOffset: 240 },
  { sku: 'FD-LENTIL-01', name: 'Lentil (Masoor Dal)', category: 'FOOD', unit: 'KG', onHand: 6400, reserved: 900, reorder: 2000, warehouse: W_RANGPUR, unitCost: 118, expiryOffset: 150 },
  { sku: 'FD-BISCUIT-HE', name: 'High-energy Biscuits', category: 'FOOD', unit: 'PACK', onHand: 4200, reserved: 700, reorder: 1500, warehouse: W_CENTRAL, unitCost: 35, expiryOffset: 120 },
  { sku: 'MD-ORS-01', name: 'Oral Rehydration Salts', category: 'MEDICAL', unit: 'PACK', onHand: 7600, reserved: 400, reorder: 2000, warehouse: W_BARISHAL, unitCost: 12, expiryOffset: 400 },
  { sku: 'MD-PARA-500', name: 'Paracetamol 500mg (strip)', category: 'MEDICAL', unit: 'PACK', onHand: 3100, reserved: 250, reorder: 1000, warehouse: W_BARISHAL, unitCost: 45, expiryOffset: 300 },
  { sku: 'MD-KIT-01', name: 'First Aid Kit', category: 'MEDICAL', unit: 'KIT', onHand: 640, reserved: 120, reorder: 200, warehouse: W_CENTRAL, unitCost: 1450, expiryOffset: null },
  { sku: 'MD-ANTIBIO-01', name: 'Antibiotic Course Pack', category: 'MEDICAL', unit: 'PACK', onHand: 480, reserved: 60, reorder: 600, warehouse: W_CHATTOGRAM, unitCost: 320, expiryOffset: 90 },
  { sku: 'SH-TARPAULIN-12', name: 'Tarpaulin Sheet (12x16 ft)', category: 'SHELTER', unit: 'PIECE', onHand: 5200, reserved: 900, reorder: 1500, warehouse: W_KHULNA, unitCost: 780, expiryOffset: null },
  { sku: 'SH-ROPE-8MM', name: 'Rope 8mm (50m coil)', category: 'SHELTER', unit: 'PIECE', onHand: 1900, reserved: 200, reorder: 500, warehouse: W_KHULNA, unitCost: 340, expiryOffset: null },
  { sku: 'SH-REPAIRKIT', name: 'Housing Repair Kit', category: 'SHELTER', unit: 'KIT', onHand: 380, reserved: 50, reorder: 400, warehouse: W_KHULNA, unitCost: 3200, expiryOffset: null },
  { sku: 'SH-BLANKET-01', name: 'Blanket (2.5 kg)', category: 'SHELTER', unit: 'PIECE', onHand: 6800, reserved: 1100, reorder: 2000, warehouse: W_RANGPUR, unitCost: 620, expiryOffset: null },
  { sku: 'WS-PURIFY-01', name: 'Water Purification Tablets', category: 'WASH', unit: 'PACK', onHand: 5400, reserved: 300, reorder: 1500, warehouse: W_SYLHET, unitCost: 28, expiryOffset: 365 },
  { sku: 'WS-SANITIZER-250', name: 'Hand Sanitizer 250ml', category: 'WASH', unit: 'PIECE', onHand: 2200, reserved: 150, reorder: 600, warehouse: W_SYLHET, unitCost: 140, expiryOffset: 200 },
  { sku: 'WS-CONTAINER-20', name: 'Plastic Water Container 20L', category: 'WASH', unit: 'PIECE', onHand: 1400, reserved: 200, reorder: 350, warehouse: W_SYLHET, unitCost: 420, expiryOffset: null },
  { sku: 'ED-SCHOOLKIT', name: 'School Kit (Grade 1-5)', category: 'EDUCATION', unit: 'KIT', onHand: 1800, reserved: 200, reorder: 500, warehouse: W_CENTRAL, unitCost: 1150, expiryOffset: null },
  { sku: 'ED-NOTEBOOK', name: 'Notebook Bundle (6 pcs)', category: 'EDUCATION', unit: 'PACK', onHand: 2600, reserved: 300, reorder: 800, warehouse: W_CENTRAL, unitCost: 260, expiryOffset: null },
  { sku: 'WN-SHAWL-01', name: 'Winter Shawl', category: 'WINTER', unit: 'PIECE', onHand: 3900, reserved: 400, reorder: 1200, warehouse: W_RANGPUR, unitCost: 380, expiryOffset: null },
  { sku: 'WN-SWEATER-KID', name: 'Sweater (Children)', category: 'WINTER', unit: 'PIECE', onHand: 4500, reserved: 300, reorder: 1000, warehouse: W_RANGPUR, unitCost: 480, expiryOffset: null },
]

const inventory: InventoryItem[] = inventorySeeds.map((seed) => ({
  id: uuid(),
  sku: seed.sku,
  name: seed.name,
  category: seed.category,
  unit: seed.unit,
  quantityOnHand: seed.onHand,
  quantityReserved: seed.reserved,
  reorderLevel: seed.reorder,
  warehouse: seed.warehouse,
  unitCostBdt: seed.unitCost,
  expiryDate: seed.expiryOffset === null ? null : iso(seed.expiryOffset, 0),
  updatedAt: iso(-int(0, 9), int(9, 17), int(0, 55)),
}))

const inventoryBySku = (sku: string): InventoryItem => {
  const item = inventory.find((entry) => entry.sku === sku)
  if (!item) throw new Error(`Seed inventory item missing: ${sku}`)
  return item
}

const CAMPAIGN_ITEM_SKUS: Record<CampaignCategory, string[]> = {
  FOOD_SECURITY: ['FD-RICE-50', 'FD-FLOUR-25', 'FD-OIL-5L', 'FD-LENTIL-01', 'FD-BISCUIT-HE'],
  HEALTHCARE: ['MD-ORS-01', 'MD-PARA-500', 'MD-KIT-01', 'MD-ANTIBIO-01'],
  SHELTER: ['SH-TARPAULIN-12', 'SH-ROPE-8MM', 'SH-REPAIRKIT', 'SH-BLANKET-01'],
  EDUCATION: ['ED-SCHOOLKIT', 'ED-NOTEBOOK'],
  WATER_SANITATION: ['WS-PURIFY-01', 'WS-SANITIZER-250', 'WS-CONTAINER-20'],
  WINTER_RELIEF: ['WN-SHAWL-01', 'WN-SWEATER-KID', 'SH-BLANKET-01'],
  MULTIPURPOSE: ['FD-RICE-50', 'SH-BLANKET-01', 'MD-KIT-01'],
}

function quantityForUnit(unit: InventoryUnit, householdSize: number): number {
  const extra = Math.floor(householdSize / 4)
  switch (unit) {
    case 'KG':
      return 10 + extra * 5
    case 'LITER':
      return 2 + extra
    case 'PACK':
      return 2 + extra
    case 'PIECE':
      return 2 + extra
    case 'KIT':
      return 1
    case 'SACK':
      return 1
  }
}

/* -------------------------------------------------------------------------- */
/*                               Distributions                                */
/* -------------------------------------------------------------------------- */

const distributions: Distribution[] = []

applications
  .filter((application) => application.status === 'ELIGIBLE')
  .forEach((application) => {
    const campaign = campaigns.find((item) => item.id === application.campaignId)
    const beneficiary = beneficiaries.find((item) => item.id === application.beneficiaryId)
    if (!campaign || !beneficiary) return
    const startOffset = Math.round((new Date(campaign.startDate).getTime() - NOW.getTime()) / DAY)
    if (startOffset >= 0) return

    const openSkus = [...CAMPAIGN_ITEM_SKUS[campaign.category]]
    const itemCount = Math.min(openSkus.length, int(2, 3))
    const packageItems: InventoryItem[] = []
    for (let index = 0; index < itemCount; index += 1) {
      const [sku] = openSkus.splice(int(0, openSkus.length - 1), 1)
      packageItems.push(inventoryBySku(sku))
    }
    const lo = startOffset + 2
    const endOffset = Math.round((new Date(campaign.endDate).getTime() - NOW.getTime()) / DAY)
    const latestOffset = Math.max(lo, Math.min(0, endOffset))
    const deliveredOffset = lo + int(0, Math.max(0, latestOffset - lo))

    if (chance(0.93)) {
      packageItems.forEach((item) => {
        const deliveredAt = iso(deliveredOffset, int(9, 16), int(0, 55))
        distributions.push({
          id: uuid(),
          code: `DST-2026-${String(distributions.length + 1).padStart(4, '0')}`,
          campaignId: campaign.id,
          beneficiaryId: beneficiary.id,
          inventoryItemId: item.id,
          quantity: quantityForUnit(item.unit, beneficiary.householdSize),
          unit: item.unit,
          status: 'DELIVERED',
          scheduledAt: addDays(deliveredAt, -1, 8),
          deliveredAt,
          officerId: pick(fieldOfficers).id,
          location: beneficiary.location,
        })
      })
    }

    if (campaign.status === 'ACTIVE' && chance(0.3)) {
      const scheduledOffset = int(1, 18)
      const inTransit = chance(0.3)
      const nextSku =
        openSkus.length > 0 ? pick(openSkus) : pick(CAMPAIGN_ITEM_SKUS[campaign.category])
      const nextItem = inventoryBySku(nextSku)
      distributions.push({
        id: uuid(),
        code: `DST-2026-${String(distributions.length + 1).padStart(4, '0')}`,
        campaignId: campaign.id,
        beneficiaryId: beneficiary.id,
        inventoryItemId: nextItem.id,
        quantity: quantityForUnit(nextItem.unit, beneficiary.householdSize),
        unit: nextItem.unit,
        status: inTransit ? 'IN_TRANSIT' : 'PLANNED',
        scheduledAt: iso(scheduledOffset, int(9, 15)),
        deliveredAt: null,
        officerId: pick(fieldOfficers).id,
        location: beneficiary.location,
      })
    }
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
    summary: '14 approvals from a single device within 26 minutes at one distribution point',
    detail:
      'Verification approvals for 14 unrelated households were completed from the same device fingerprint at a single distribution point in under half an hour, bypassing the standard field-visit evidence upload.',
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
    summary: 'Reused shortlist letter attached to four unrelated applications',
    detail:
      'A union parishad recommendation letter was attached to four applications with different beneficiary names and the same reference number.',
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

const fraudAlerts: FraudAlert[] = fraudSeeds.map((seed, index) => {
  const beneficiary = beneficiaries[seed.beneficiaryIndex]
  if (beneficiary && (seed.severity === 'CRITICAL' || seed.severity === 'HIGH')) {
    beneficiary.riskLevel = 'HIGH'
  } else if (beneficiary && seed.severity === 'MEDIUM' && beneficiary.riskLevel === 'LOW') {
    beneficiary.riskLevel = 'MEDIUM'
  }
  const application = applications.find((item) => item.beneficiaryId === beneficiary?.id) ?? null
  const campaign = campaigns.find((item) => item.id === application?.campaignId) ?? null
  const distribution = distributions.find((item) => item.beneficiaryId === beneficiary?.id) ?? null
  const resolved = seed.status === 'RESOLVED' || seed.status === 'DISMISSED'
  const detectedOffset = resolved ? -int(8, 150) : -int(1, 120)
  const detectedAt = iso(detectedOffset, int(8, 18), int(0, 55))
  return {
    id: uuid(),
    code: `FRD-2026-${String(index + 1).padStart(4, '0')}`,
    type: seed.type,
    severity: seed.severity,
    status: seed.status,
    beneficiaryId: beneficiary?.id ?? null,
    campaignId: campaign?.id ?? null,
    applicationId: application?.id ?? null,
    distributionId: distribution?.id ?? null,
    summary: seed.summary,
    detail: seed.detail,
    detectedAt,
    assignedTo: resolved || seed.status === 'UNDER_INVESTIGATION' ? admin.id : null,
    resolvedAt: resolved ? addDays(detectedAt, int(2, 6), int(11, 16)) : null,
    resolution: seed.resolution ?? null,
  }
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
}

const complaintSeeds: ComplaintSeed[] = [
  {
    category: 'DELAYED_AID',
    status: 'IN_REVIEW',
    priority: 'HIGH',
    beneficiaryIndex: 0,
    subject: 'Scheduled relief package not received after approval',
    description:
      'The application was approved 18 days ago but no distribution notice has been received and the helpline could not confirm a delivery date.',
  },
  {
    category: 'INCOMPLETE_QUANTITY',
    status: 'OPEN',
    priority: 'MEDIUM',
    beneficiaryIndex: 8,
    subject: 'Rice package received 5 kg short of the announced quantity',
    description:
      'The distribution slip mentions 15 kg of rice but the sack weighed 10 kg at the local shop scale.',
  },
  {
    category: 'QUALITY_ISSUE',
    status: 'RESOLVED',
    priority: 'MEDIUM',
    beneficiaryIndex: 11,
    subject: 'Tarpaulin sheet tore during the first rainfall',
    description:
      'The sheet received for roof repair split along the stitching after one night of rain.',
    resolution: 'Item replaced from the regional depot and the batch flagged for supplier review.',
  },
  {
    category: 'STAFF_CONDUCT',
    status: 'ESCALATED',
    priority: 'HIGH',
    beneficiaryIndex: 15,
    subject: 'Volunteer demanded payment to prioritise the beneficiary list',
    description:
      'A distribution point volunteer asked for 200 taka to move the household to the front of the queue.',
  },
  {
    category: 'ELIGIBILITY_DISPUTE',
    status: 'OPEN',
    priority: 'MEDIUM',
    beneficiaryIndex: 19,
    subject: 'Application marked ineligible without a field visit',
    description:
      'The household was rejected for not meeting the income criteria even though no officer visited the address.',
  },
  {
    category: 'DELAYED_AID',
    status: 'CLOSED',
    priority: 'LOW',
    beneficiaryIndex: 23,
    subject: 'Distribution slot changed without prior notice',
    description: 'The distribution was moved from Tuesday to Thursday with no SMS notice to the household.',
    resolution: 'Union digital centre now sends an SMS notice at least 24 hours before distribution.',
  },
  {
    category: 'QUALITY_ISSUE',
    status: 'IN_REVIEW',
    priority: 'HIGH',
    beneficiaryIndex: 29,
    subject: 'Winter blankets caused skin irritation',
    description: 'Two of the four blankets distributed in this cycle had a strong chemical smell and caused rash.',
  },
  {
    category: 'INCOMPLETE_QUANTITY',
    status: 'CLOSED',
    priority: 'MEDIUM',
    beneficiaryIndex: 34,
    subject: 'Hygiene kit missing soap and water purification tablets',
    description: 'The sealed kit contained only three of the five listed items.',
    resolution: 'Missing items handed over from the depot stock and the kit count corrected.',
  },
  {
    category: 'OTHER',
    status: 'OPEN',
    priority: 'LOW',
    beneficiaryIndex: 40,
    subject: 'Request to add a newly married daughter to the household list',
    description: 'The household composition has changed and needs to be updated for the next distribution cycle.',
  },
  {
    category: 'STAFF_CONDUCT',
    status: 'RESOLVED',
    priority: 'MEDIUM',
    beneficiaryIndex: 41,
    subject: 'Officer refused to share the verification receipt copy',
    description: 'The beneficiary asked for a copy of the verification form and was told it is not provided.',
    resolution: 'Officer counselled on transparency guidelines and the receipt copy was issued.',
  },
]

const complaints: Complaint[] = complaintSeeds.map((seed, index) => {
  const beneficiary = beneficiaries[seed.beneficiaryIndex]
  const campaignId = beneficiary?.campaignIds[0] ?? null
  const submittedOffset = -int(1, 28)
  const submittedAt = iso(submittedOffset, int(9, 17), int(0, 55))
  const resolved = seed.status === 'RESOLVED' || seed.status === 'CLOSED'
  return {
    id: uuid(),
    ticketNo: `CMP-2026-${String(index + 1).padStart(4, '0')}`,
    beneficiaryId: beneficiary?.id ?? null,
    campaignId,
    category: seed.category,
    subject: seed.subject,
    description: seed.description,
    priority: seed.priority,
    status: seed.status,
    submittedAt,
    assignedTo: seed.status === 'OPEN' ? null : admin.id,
    resolvedAt: resolved ? addDays(submittedAt, int(2, 7), int(10, 17)) : null,
    resolution: seed.resolution ?? null,
  }
})

/* -------------------------------------------------------------------------- */
/*                               Notifications                                */
/* -------------------------------------------------------------------------- */

const notifications: Notification[] = []

function notify(
  userId: string,
  title: string,
  message: string,
  type: Notification['type'],
  dayOffset: number,
  read: boolean,
  href: string | null = null,
): void {
  notifications.push({
    id: uuid(),
    userId,
    title,
    message,
    type,
    read,
    createdAt: pastIso(dayOffset, int(8, 17), int(0, 55)),
    href,
  })
}

notify(
  admin.id,
  'Critical fraud alert raised',
  'Document tampering detected on an NID scan in the Ukhia food support campaign. Immediate review required.',
  'ERROR',
  0,
  false,
)
notify(
  admin.id,
  'Campaign paused for review',
  'Clean Water & Sanitation — Haor Basin was paused pending a water quality assessment.',
  'WARNING',
  -2,
  false,
  '/campaigns',
)
notify(
  admin.id,
  'Complaint escalated',
  'A staff conduct complaint from Shyamnagar has been escalated to the district oversight committee.',
  'WARNING',
  -3,
  true,
)
notify(
  admin.id,
  'Low stock thresholds crossed',
  'Two inventory lines — Antibiotic Course Pack and Housing Repair Kit — are below their reorder level.',
  'INFO',
  -4,
  true,
)
notify(
  admin.id,
  'Weekly distribution summary ready',
  '184 households received relief items in the last 7 days across 5 active campaigns.',
  'SUCCESS',
  -6,
  true,
  '/dashboard',
)

fieldOfficers.forEach((officer, index) => {
  notify(
    officer.id,
    'Verification visits scheduled',
    `${4 + index} household verification visits are queued for your upazila this week.`,
    'INFO',
    -index,
    index === 0,
  )
  notify(
    officer.id,
    'Distribution sheet updated',
    'A distribution schedule in your area was updated. Review the revised household list before departure.',
    'INFO',
    -2 - index,
    true,
    '/campaigns',
  )
  notify(
    officer.id,
    'Duplicate entry flagged',
    'One of your recent beneficiary registrations matched an existing NID. Please confirm household details.',
    'WARNING',
    -5 - index,
    false,
    '/beneficiaries',
  )
})

const portalUsers = users.filter((user) => user.role === 'BENEFICIARY')
const portalMessages: Array<[string, string, Notification['type'], boolean]> = [
  ['Application approved', 'Your application has been approved. You will receive an SMS before the distribution date.', 'SUCCESS', true],
  ['Distribution scheduled', 'Your relief items are scheduled for delivery at your local distribution point this week.', 'INFO', false],
  ['Verification completed', 'A field officer verified your household information. No further action is needed.', 'SUCCESS', true],
]

portalUsers.forEach((user, index) => {
  const messages = portalMessages.slice(index % 2, (index % 2) + 2)
  messages.forEach(([title, message, type, read], messageIndex) => {
    notify(user.id, title, message, type, -(messageIndex + 1 + index), read, '/portal')
  })
  notify(
    user.id,
    'Welcome to the beneficiary portal',
    'Track your applications, scheduled distributions and notifications from this account.',
    'INFO',
    -(10 + index),
    true,
    '/portal',
  )
})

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
    inventory: inventory.map((item) => ({ ...item })),
    distributions: distributions.map((item) => ({ ...item })),
    fraudAlerts: fraudAlerts.map((item) => ({ ...item })),
    complaints: complaints.map((item) => ({ ...item })),
    notifications: notifications.map((item) => ({ ...item })),
    auditLogs: auditLogs.map((item) => ({ ...item })),
  }
}
