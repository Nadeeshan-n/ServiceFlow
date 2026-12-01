import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'

type Props<T extends string> = {
  label: string
  items: readonly { key: T; label: string }[]
  value: T
  onChange: (value: T) => void
  children: ReactNode
}

export function Tabs<T extends string>({ label, items, value, onChange, children }: Props<T>) {
  const id = useId()
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const selected = list.current?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!selected || !list.current) return
    const bounds = list.current.getBoundingClientRect()
    const tab = selected.getBoundingClientRect()
    if (tab.left < bounds.left) list.current.scrollLeft -= bounds.left - tab.left
    else if (tab.right > bounds.right) list.current.scrollLeft += tab.right - bounds.right
  }, [value])

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offsets: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, Home: -index, End: items.length - 1 - index }
    if (!(event.key in offsets)) return
    event.preventDefault()
    const next = (index + offsets[event.key] + items.length) % items.length
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
    onChange(items[next].key)
  }

  return (
    <>
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        className="mb-5 flex items-center gap-1 overflow-x-auto border-b border-line pb-px"
      >
        {items.map((item, index) => {
          const selected = value === item.key
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              id={`${id}-${item.key}`}
              aria-selected={selected}
              aria-controls={`${id}-panel`}
              tabIndex={selected ? 0 : -1}
              onKeyDown={event => navigate(event, index)}
              onClick={() => onChange(item.key)}
              className={`shrink-0 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                selected
                  ? 'border-[var(--sf-signal-hover)] font-semibold text-foreground'
                  : 'border-transparent text-text-secondary hover:text-foreground'
              }`}
            >
              {item.label}
            </button>
          )
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${value}`} tabIndex={0}>
        {children}
      </div>
    </>
  )
}
