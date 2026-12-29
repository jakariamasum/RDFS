'use client'

import { Search, X } from 'lucide-react'
import { useRef } from 'react'

import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

interface SearchInputProps
  extends Omit<React.ComponentProps<typeof Input>, 'type' | 'value' | 'onChange'> {
  value: string
  onChange: (value: string) => void
  ariaLabel: string
  containerClassName?: string
  onClear?: () => void
}

/** Debounce at the call site with `useDebouncedValue` for server-side search. */
export function SearchInput({
  value,
  onChange,
  ariaLabel,
  placeholder = 'Search…',
  containerClassName,
  className,
  onClear,
  disabled,
  ...props
}: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  function handleClear() {
    onChange('')
    onClear?.()
    inputRef.current?.focus()
  }

  return (
    <div className={cn('relative w-full', containerClassName)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        disabled={disabled}
        className={cn(
          'peer pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden',
          className,
        )}
        {...props}
      />
      {value && !disabled && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
