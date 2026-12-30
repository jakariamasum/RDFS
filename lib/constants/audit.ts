export interface AuditModuleDefinition {
  id: string
  entityTypes: string[]
}

/**
 * Module catalogue for administration audit records. Existing services record
 * an `entityType`; `resolveAuditModule` maps it to the workspace module so the
 * audit trail can be grouped and filtered without changing every caller.
 */
export const AUDIT_MODULE_DEFINITIONS: AuditModuleDefinition[] = [
  { id: 'Authentication', entityTypes: ['Session'] },
  { id: 'Users', entityTypes: ['User'] },
  { id: 'Field Officers', entityTypes: ['FieldOfficer'] },
  { id: 'Campaigns', entityTypes: ['Campaign'] },
  { id: 'Beneficiaries', entityTypes: ['Beneficiary'] },
  { id: 'Applications', entityTypes: ['Application'] },
  { id: 'Documents', entityTypes: ['Document', 'BeneficiaryDocument'] },
  { id: 'Verification', entityTypes: ['VerificationCase', 'Verification'] },
  { id: 'Eligibility', entityTypes: ['EligibilityAssessment'] },
  { id: 'Distribution', entityTypes: ['Distribution', 'DistributionEntitlement', 'Entitlement'] },
  { id: 'Inventory', entityTypes: ['InventoryItem', 'InventoryTransaction'] },
  { id: 'Relief Packages', entityTypes: ['ReliefPackage'] },
  { id: 'Fraud Monitoring', entityTypes: ['FraudAlert', 'FraudRule', 'FraudEvaluation', 'FraudSignal'] },
  { id: 'Complaints', entityTypes: ['Complaint'] },
  { id: 'Reports', entityTypes: ['Report'] },
  { id: 'Settings', entityTypes: ['AppSettings'] },
  { id: 'Demo Data', entityTypes: ['System'] },
]

export const AUDIT_MODULES: string[] = AUDIT_MODULE_DEFINITIONS.map((module) => module.id)

export const AUDIT_ENTITY_TYPES: string[] = Array.from(
  new Set(AUDIT_MODULE_DEFINITIONS.flatMap((module) => module.entityTypes)),
).sort()

export function resolveAuditModule(entityType: string): string {
  return (
    AUDIT_MODULE_DEFINITIONS.find((module) => module.entityTypes.includes(entityType))?.id ??
    'System'
  )
}

/** Placeholder only — browser-local demo records have no real network source. */
export const DEMO_IP_ADDRESS = '127.0.0.1 (demo placeholder)'
