import { useId } from 'react'

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  id,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  description?: string
  disabled?: boolean
  id?: string
}) {
  const generated = useId()
  const switchId = id ?? generated

  return (
    <div className="flex items-start justify-between gap-4 py-1">
      <div className="min-w-0">
        <label htmlFor={switchId} className="cursor-pointer text-sm font-medium text-foreground">
          {label}
        </label>
        {description && (
          <p className="mt-0.5 text-xs text-text-secondary">{description}</p>
        )}
      </div>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:cursor-not-allowed disabled:opacity-50 ${
          checked
            ? 'border-signal-hover bg-signal'
            : 'border-border bg-wash'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 rounded-full transition-transform ${
            checked ? 'translate-x-6 bg-ink' : 'translate-x-1 bg-text-secondary'
          }`}
        />
      </button>
    </div>
  )
}
