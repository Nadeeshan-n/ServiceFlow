import { Search, X } from 'lucide-react'
import type { ReactNode } from 'react'

export function FilterToolbar({
  search,
  onSearchChange,
  searchPlaceholder = 'Search…',
  searchLabel = 'Search records',
  children,
  resultSummary,
  hasActiveFilters = false,
  onClear,
}: {
  search: string
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
  searchLabel?: string
  children?: ReactNode
  resultSummary?: ReactNode
  hasActiveFilters?: boolean
  onClear?: () => void
}) {
  return (
    <div className="mb-5 space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-docket border border-border bg-surface p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
          />
          <input
            type="search"
            aria-label={searchLabel}
            value={search}
            onChange={e => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="sf-input min-h-10 w-full pl-9 text-sm"
          />
        </div>
        {children}
        {hasActiveFilters && onClear && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-docket border border-border bg-paper px-3 text-xs font-semibold text-text-secondary hover:border-foreground hover:text-foreground"
          >
            <X size={14} aria-hidden="true" />
            Clear
          </button>
        )}
      </div>
      {resultSummary && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
          {resultSummary}
        </div>
      )}
    </div>
  )
}
