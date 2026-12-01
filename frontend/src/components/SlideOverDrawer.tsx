import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { ActionButton } from './index'

export type DrawerSize = 'sm' | 'md' | 'lg'

const sizeMap: Record<DrawerSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
}

export function SlideOverDrawer({
  open,
  title,
  subtitle,
  description,
  size = 'md',
  footer,
  onClose,
  children,
}: {
  open: boolean
  title: string
  subtitle?: string
  description?: string
  size?: DrawerSize
  footer?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const headingId = useId()

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const getFocusable = () =>
      Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]),[href],input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])',
        ) ?? [],
      )
    const timer = window.setTimeout(() => {
      getFocusable()[0]?.focus()
    }, 10)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        closeRef.current()
        return
      }
      if (event.key === 'Tab') {
        const controls = getFocusable()
        if (!controls.length) return
        const first = controls[0]
        const last = controls[controls.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('keydown', onKeyDown)
      previous?.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#17191C]/45 backdrop-blur-[1px]"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className={`flex h-full w-full ${sizeMap[size]} flex-col border-l border-border bg-surface text-foreground shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div className="min-w-0">
            {subtitle && (
              <p className="sf-mono mb-1 text-xs text-text-secondary truncate">{subtitle}</p>
            )}
            <h2 id={headingId} className="sf-display text-lg font-semibold leading-snug">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-sm text-text-secondary">{description}</p>
            )}
          </div>
          <ActionButton
            variant="icon"
            icon={X}
            aria-label={`Close ${title}`}
            onClick={onClose}
            className="shrink-0"
          />
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line bg-paper px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
