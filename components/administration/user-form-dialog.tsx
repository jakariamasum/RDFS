'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { FormDialog } from '@/components/shared/form-dialog'
import { FormSelect } from '@/components/shared/form-select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ROLE_LABELS, WORK_STATUS_META } from '@/lib/constants/labels'
import { getDistricts, getDivisionNames, getUpazilas } from '@/lib/constants/locations'
import { administrationService, getErrorMessage } from '@/lib/services'
import { ROLES, WORK_STATUSES, type Role, type User, type WorkStatus } from '@/lib/types'

interface UserFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'edit'
  initial?: User | null
  onSaved: () => void
}

interface FormState {
  name: string
  email: string
  phone: string
  role: Role
  designation: string
  organization: string
  division: string
  district: string
  upazila: string
  workStatus: WorkStatus
  isActive: boolean
}

const EMPTY_FORM: FormState = {
  name: '',
  email: '',
  phone: '',
  role: 'FIELD_OFFICER',
  designation: '',
  organization: '',
  division: '',
  district: '',
  upazila: '',
  workStatus: 'ACTIVE',
  isActive: true,
}

function formFromUser(user: User): FormState {
  return {
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    designation: user.designation,
    organization: user.organization,
    division: user.assignedDivision ?? '',
    district: user.assignedDistrict ?? '',
    upazila: user.assignedUpazila ?? '',
    workStatus: user.workStatus ?? 'ACTIVE',
    isActive: user.isActive,
  }
}

function defaultsForRole(role: Role): Pick<FormState, 'division' | 'district' | 'upazila'> {
  if (role === 'BENEFICIARY') return { division: '', district: '', upazila: '' }
  const division = getDivisionNames()[0] ?? ''
  const district = getDistricts(division)[0]?.name ?? ''
  const upazila = getUpazilas(division, district)[0]?.name ?? ''
  return { division, district, upazila }
}

export function UserFormDialog({
  open,
  onOpenChange,
  mode,
  initial,
  onSaved,
}: UserFormDialogProps) {
  const { actor } = useAuth()
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const isSelf = mode === 'edit' && Boolean(initial && actor && initial.id === actor.id)

  useEffect(() => {
    if (!open) return
    setError(null)
    if (mode === 'edit' && initial) {
      setForm(formFromUser(initial))
    } else {
      setForm({ ...EMPTY_FORM, ...defaultsForRole(EMPTY_FORM.role) })
    }
  }, [open, mode, initial])

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function handleRole(role: Role) {
    setForm((current) => {
      if (role === 'BENEFICIARY') {
        return { ...current, role, division: '', district: '', upazila: '' }
      }
      if (current.role === 'BENEFICIARY' || !current.division) {
        return { ...current, role, ...defaultsForRole(role) }
      }
      return { ...current, role }
    })
  }

  function handleDivision(division: string) {
    const district = getDistricts(division)[0]?.name ?? ''
    const upazila = getUpazilas(division, district)[0]?.name ?? ''
    setForm((current) => ({ ...current, division, district, upazila }))
  }

  function handleDistrict(district: string) {
    const upazila = getUpazilas(form.division, district)[0]?.name ?? ''
    setForm((current) => ({ ...current, district, upazila }))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor) return
    setError(null)

    if (form.name.trim().length < 2) {
      setError('Enter the user’s full name.')
      return
    }
    if (!form.email.trim()) {
      setError('Enter an email address.')
      return
    }
    if (!form.phone.trim()) {
      setError('Enter a mobile number.')
      return
    }
    if (form.role !== 'BENEFICIARY' && (!form.division || !form.district || !form.upazila)) {
      setError('Select the assigned division, district and upazila.')
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone,
        role: form.role,
        designation: form.designation,
        organization: form.organization,
        assignedDivision: form.division || null,
        assignedDistrict: form.district || null,
        assignedUpazila: form.upazila || null,
        workStatus: form.workStatus,
        isActive: form.isActive,
      }
      if (mode === 'create') {
        await administrationService.createUser(payload, actor)
        toast.success('User created', {
          description: `${form.name} was added as ${ROLE_LABELS[form.role].toLowerCase()}.`,
        })
      } else if (initial) {
        await administrationService.updateUser(initial.id, payload, actor)
        toast.success('User updated', { description: `${form.name}’s details were saved.` })
      }
      onOpenChange(false)
      onSaved()
    } catch (submitError) {
      setError(getErrorMessage(submitError))
    } finally {
      setSubmitting(false)
    }
  }

  const showCoverage = form.role !== 'BENEFICIARY'
  const districtOptions = getDistricts(form.division).map((entry) => ({ value: entry.name, label: entry.name }))
  const upazilaOptions = getUpazilas(form.division, form.district).map((entry) => ({
    value: entry.name,
    label: entry.name,
  }))

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={mode === 'create' ? 'Create user' : `Edit ${initial?.name ?? 'user'}`}
      description={
        mode === 'create'
          ? 'Add a workspace account. Role permissions come from the central permission matrix.'
          : isSelf
            ? 'You are editing your own account. Role, email and account status are locked for the signed-in admin.'
            : 'Update account details, role and status. Every change is written to the audit trail.'
      }
      onSubmit={handleSubmit}
      submitLabel={mode === 'create' ? 'Create user' : 'Save changes'}
      submittingLabel={mode === 'create' ? 'Creating…' : 'Saving…'}
      submitting={submitting}
      size="lg"
    >
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="user-name">Full name</Label>
          <Input
            id="user-name"
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder="e.g. Farhana Yasmin"
            autoComplete="off"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="user-email">Email address</Label>
          <Input
            id="user-email"
            type="email"
            value={form.email}
            onChange={(event) => update('email', event.target.value)}
            placeholder="name@reliefcare.demo"
            disabled={isSelf}
            autoComplete="off"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="user-phone">Mobile number</Label>
          <Input
            id="user-phone"
            value={form.phone}
            onChange={(event) => update('phone', event.target.value)}
            placeholder="01XXXXXXXXX"
            inputMode="numeric"
            autoComplete="off"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="user-role">Role</Label>
          <FormSelect
            id="user-role"
            value={form.role}
            onValueChange={(value) => handleRole(value as Role)}
            options={ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }))}
            disabled={isSelf}
            ariaLabel="User role"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="user-designation">Designation</Label>
          <Input
            id="user-designation"
            value={form.designation}
            onChange={(event) => update('designation', event.target.value)}
            placeholder="e.g. Upazila Relief Officer"
            autoComplete="off"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="user-organization">Organisation</Label>
          <Input
            id="user-organization"
            value={form.organization}
            onChange={(event) => update('organization', event.target.value)}
            placeholder="e.g. Savar Upazila Administration"
            autoComplete="off"
          />
        </div>
      </div>

      {showCoverage && (
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold text-foreground">Assigned area</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="user-division">Division</Label>
              <FormSelect
                id="user-division"
                value={form.division}
                onValueChange={handleDivision}
                options={getDivisionNames().map((name) => ({ value: name, label: name }))}
                placeholder="Select division"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-district">District</Label>
              <FormSelect
                id="user-district"
                value={form.district}
                onValueChange={handleDistrict}
                options={districtOptions}
                placeholder="Select district"
                disabled={!form.division}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-upazila">Upazila</Label>
              <FormSelect
                id="user-upazila"
                value={form.upazila}
                onValueChange={(value) => update('upazila', value)}
                options={upazilaOptions}
                placeholder="Select upazila"
                disabled={!form.district}
              />
            </div>
          </div>
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="user-work-status">Work status</Label>
          <FormSelect
            id="user-work-status"
            value={form.workStatus}
            onValueChange={(value) => update('workStatus', value as WorkStatus)}
            options={WORK_STATUSES.map((status) => ({
              value: status,
              label: WORK_STATUS_META[status].label,
            }))}
          />
        </div>
        {mode === 'edit' && (
          <div className="flex items-start justify-between gap-4 rounded-lg border border-border bg-muted/30 px-3.5 py-3">
            <div>
              <Label htmlFor="user-active">Account active</Label>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {isSelf
                  ? 'You cannot deactivate your own signed-in account.'
                  : 'Deactivated accounts cannot sign in or be assigned new work.'}
              </p>
            </div>
            <Switch
              id="user-active"
              checked={form.isActive}
              onCheckedChange={(checked) => update('isActive', checked)}
              disabled={isSelf}
            />
          </div>
        )}
      </div>
    </FormDialog>
  )
}
