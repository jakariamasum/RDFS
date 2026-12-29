'use client'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

export interface SelectOption {
  value: string
  label: string
}

interface FormSelectProps {
  id?: string
  value: string
  onValueChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  className?: string
  disabled?: boolean
  size?: 'sm' | 'default'
  invalid?: boolean
  ariaLabel?: string
}

export function FormSelect({
  id,
  value,
  onValueChange,
  options,
  placeholder = 'Select…',
  className,
  disabled,
  size = 'default',
  invalid,
  ariaLabel,
}: FormSelectProps) {
  return (
    <Select
      value={value === '' ? null : value}
      items={options}
      disabled={disabled}
      onValueChange={(next) => onValueChange(typeof next === 'string' ? next : '')}
    >
      <SelectTrigger
        id={id}
        size={size}
        className={cn('w-full min-w-0', className)}
        aria-invalid={invalid || undefined}
        aria-label={ariaLabel}
        disabled={disabled}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
