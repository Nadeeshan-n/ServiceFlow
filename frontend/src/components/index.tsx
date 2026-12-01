import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import {
  BadgeCheck, Ban, Banknote, Bell, BriefcaseBusiness, Building2, CalendarCheck2, CalendarDays,
  CheckCheck, ChevronDown, CircleCheck, CircleX, ClipboardList, Clock3, Columns3, Download, Ellipsis,
  Eye, FileSearch, FileText, Grid2X2, House, LayoutDashboard, ListFilter, LogOut, MapPin, Menu, MessageCircleQuestion,
  Pencil, Play, Plus, Receipt, Search, Settings, ShieldAlert, ShieldCheck, Sparkles, Star, StarHalf, TriangleAlert, Upload, UserRound,
  UserRoundCheck, Users, X, type LucideIcon
} from 'lucide-react'

import { formatCitation, type ApiCitation } from '../lib/citations'

const cx = (...classes: Array<string | false | undefined>) => classes.filter(Boolean).join(' ')

const iconMap = {
  dashboard: LayoutDashboard,
  pipeline: Columns3,
  browse: Search,
  categories: Grid2X2,
  requests: ClipboardList,
  quotations: FileText,
  jobs: BriefcaseBusiness,
  schedule: CalendarDays,
  invoices: Receipt,
  disputes: ShieldAlert,
  notifications: Bell,
  ai: Sparkles,
  company: Building2,
  business: Building2,
  team: Users,
  settings: Settings,
} satisfies Record<string, LucideIcon>

export type NavIcon = keyof typeof iconMap

export { Tabs } from './Tabs'
export { SlideOverDrawer } from './SlideOverDrawer'
export { WorkflowStepper } from './WorkflowStepper'
export { ToggleSwitch } from './ToggleSwitch'
export { FilterToolbar } from './FilterToolbar'

export type ActionVariant = 'stamp' | 'secondary' | 'stub' | 'void' | 'ghost' | 'icon'

export function ActionButton({
  variant = 'stub',
  size = 'default',
  icon: Icon,
  children,
  className,
  title,
  'aria-label': ariaLabel,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ActionVariant
  size?: 'default' | 'small'
  icon?: LucideIcon
}) {
  if (variant === 'icon' && !ariaLabel) throw new Error('Icon-only ActionButton requires aria-label')
  return (
    <button
      type="button"
      {...props}
      aria-label={ariaLabel}
      title={title ?? (variant === 'icon' ? ariaLabel : undefined)}
      className={cx(
        'sf-action inline-flex shrink-0 items-center justify-center gap-2 rounded-docket font-semibold whitespace-nowrap',
        variant === 'icon'
          ? 'h-10 w-10 sf-stub'
          : size === 'small'
            ? 'min-h-9 px-3.5 text-[13px]'
            : 'min-h-10 px-4 text-sm',
        variant !== 'icon' && ('sf-' + variant),
        className,
      )}
    >
      {Icon && <Icon size={variant === 'icon' ? 17 : 16} strokeWidth={2} aria-hidden="true" />}
      {children}
    </button>
  )
}

export type WorkflowStatus =
  | 'awaiting'
  | 'approved'
  | 'declined'
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'paid'
  | 'unpaid'
  | 'cancelled'

const statuses: Record<WorkflowStatus, { label: string; icon: LucideIcon; color: string; bg: string; solid?: boolean }> = {
  awaiting: { label: 'Awaiting response', icon: Clock3, color: 'var(--sf-warning)', bg: 'var(--sf-warning-bg)' },
  approved: { label: 'Approved', icon: CircleCheck, color: 'var(--sf-success)', bg: 'var(--sf-success-bg)' },
  declined: { label: 'Declined', icon: CircleX, color: 'var(--sf-error)', bg: 'var(--sf-error-bg)' },
  scheduled: { label: 'Scheduled', icon: CalendarCheck2, color: 'var(--sf-info)', bg: 'var(--sf-info-bg)' },
  in_progress: { label: 'In progress', icon: Play, color: 'var(--sf-info)', bg: 'var(--sf-info-bg)' },
  completed: { label: 'Completed', icon: CheckCheck, color: 'var(--sf-success)', bg: 'var(--sf-success-bg)' },
  paid: { label: 'Paid', icon: BadgeCheck, color: 'var(--sf-success-solid-fg)', bg: 'var(--sf-success)', solid: true },
  unpaid: { label: 'Unpaid', icon: TriangleAlert, color: 'var(--sf-warning)', bg: 'var(--sf-warning-bg)' },
  cancelled: { label: 'Cancelled', icon: Ban, color: 'var(--sf-cancelled-solid-fg)', bg: 'var(--sf-cancelled)', solid: true },
}

export function StatusBadge({ status, label }: { status: WorkflowStatus; label?: string }) {
  const config = statuses[status] ?? statuses.awaiting
  const Icon = config.icon
  return (
    <span
      className="sf-tag"
      style={{
        color: config.color,
        background: config.bg,
        ...(config.solid ? { borderColor: config.bg } : {}),
      }}
    >
      <Icon size={13} strokeWidth={2} aria-hidden="true" />
      {label ?? config.label}
    </span>
  )
}

type FieldBase = { label: string; hint?: string; error?: string; required?: boolean; id?: string }

export function TextField({ label, hint, error, id, required, className, ...props }: FieldBase & InputHTMLAttributes<HTMLInputElement>) {
  const generated = useId()
  const fieldId = id ?? generated
  const messageId = fieldId + '-message'
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-[13px] font-medium text-foreground">
        {label}
        {required && <span className="ml-1 text-[var(--sf-error)]" aria-hidden="true">*</span>}
      </label>
      <input
        {...props}
        id={fieldId}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error || hint ? messageId : undefined}
        className={cx('sf-input', className)}
      />
      {(error || hint) && (
        <p id={messageId} className={cx('text-[13px]', error ? 'text-[var(--sf-error)]' : 'text-text-secondary')}>
          {error && <TriangleAlert className="mr-1 inline" size={13} aria-hidden="true" />}
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

export function SelectField({ label, hint, error, id, required, children, className, ...props }: FieldBase & SelectHTMLAttributes<HTMLSelectElement>) {
  const generated = useId()
  const fieldId = id ?? generated
  const messageId = fieldId + '-message'
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-[13px] font-medium text-foreground">
        {label}
        {required && <span className="ml-1 text-[var(--sf-error)]" aria-hidden="true">*</span>}
      </label>
      <select
        {...props}
        id={fieldId}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error || hint ? messageId : undefined}
        className={cx('sf-input', className)}
      >
        {children}
      </select>
      {(error || hint) && (
        <p id={messageId} className={cx('text-[13px]', error ? 'text-[var(--sf-error)]' : 'text-text-secondary')}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

export function TextAreaField({ label, hint, error, id, required, className, ...props }: FieldBase & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const generated = useId()
  const fieldId = id ?? generated
  const messageId = fieldId + '-message'
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-[13px] font-medium text-foreground">
        {label}
        {required && <span className="ml-1 text-[var(--sf-error)]" aria-hidden="true">*</span>}
      </label>
      <textarea
        {...props}
        id={fieldId}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error || hint ? messageId : undefined}
        className={cx('sf-input min-h-24', className)}
      />
      {(error || hint) && (
        <p id={messageId} className={cx('text-[13px]', error ? 'text-[var(--sf-error)]' : 'text-text-secondary')}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

export const DateField = (props: Omit<React.ComponentProps<typeof TextField>, 'type'>) => <TextField {...props} type="date" />
export const TimeField = (props: Omit<React.ComponentProps<typeof TextField>, 'type'>) => <TextField {...props} type="time" />

export function StarRating({ rating, size = 14, className }: { rating: number; size?: number; className?: string }) {
  const stars = [1, 2, 3, 4, 5].map(index => {
    if (rating >= index - 0.25) return 'full'
    if (rating >= index - 0.75) return 'half'
    return 'empty'
  })
  return (
    <span className={cx('inline-flex items-center gap-0.5', className)} role="img" aria-label={`Rated ${rating.toFixed(1)} out of 5`}>
      {stars.map((kind, index) =>
        kind === 'full' ? (
          <Star key={index} size={size} className="text-signal-text" fill="currentColor" aria-hidden="true" />
        ) : kind === 'half' ? (
          <StarHalf key={index} size={size} className="text-signal-text" fill="currentColor" aria-hidden="true" />
        ) : (
          <Star key={index} size={size} className="text-text-secondary" aria-hidden="true" />
        ),
      )}
    </span>
  )
}

export function SurfaceCard({ children, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={cx('sf-card', className)}>{children}</div>
}

export function DetailRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2.5 last:border-0">
      <span className="inline-flex items-center gap-2 text-[13px] text-text-secondary">
        <Icon size={15} aria-hidden="true" />
        {label}
      </span>
      <span className="sf-tabular text-right text-sm font-medium text-foreground">{children}</span>
    </div>
  )
}

export function JobTicketCard({ id, title, status, client, schedule, employee, amount, children }: {
  id: string; title: string; status: WorkflowStatus; client: string; schedule: string; employee?: string; amount?: string; children?: ReactNode
}) {
  return (
    <SurfaceCard className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
        <h3 className="sf-display text-base font-semibold">{title}</h3>
        <span className="sf-mono sf-tabular text-xs text-text-secondary">{id}</span>
      </div>
      <div className="space-y-2 px-5 py-4">
        <StatusBadge status={status} />
        <DetailRow icon={UserRound} label="Client">{client}</DetailRow>
        <DetailRow icon={CalendarDays} label="Schedule">{schedule}</DetailRow>
        {employee && <DetailRow icon={UserRoundCheck} label="Employee">{employee}</DetailRow>}
      </div>
      <div className="sf-separator flex items-center justify-between gap-3 px-5 py-4">
        <span className="text-xs font-medium text-text-secondary">Job total</span>
        <strong className="sf-tabular font-mono text-base font-semibold">{amount ?? 'Pending quote'}</strong>
      </div>
      {children && <div className="border-t border-line px-5 py-4">{children}</div>}
    </SurfaceCard>
  )
}

export function RequestCard({ id, service, client, description, status, submitted, children }: {
  id: string; service: string; client: string; description: string; status: WorkflowStatus; submitted: string; children?: ReactNode
}) {
  return (
    <SurfaceCard className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
        <h3 className="sf-display font-semibold">{service}</h3>
        <span className="sf-mono sf-tabular text-xs text-text-secondary">{id}</span>
      </div>
      <div className="space-y-3 px-5 py-4">
        <StatusBadge status={status} />
        <p className="text-sm text-foreground">{description}</p>
        <DetailRow icon={UserRound} label="Client">{client}</DetailRow>
        <DetailRow icon={CalendarDays} label="Submitted">{submitted}</DetailRow>
      </div>
      {children && <div className="sf-separator px-5 py-4">{children}</div>}
    </SurfaceCard>
  )
}

export function QuotationCard({ id, service, fee, callout, total, status, children }: {
  id: string; service: string; fee: string; callout: string; total: string; status: WorkflowStatus; children?: ReactNode
}) {
  return (
    <SurfaceCard className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="sf-display font-semibold">{service}</h3>
        <span className="sf-mono sf-tabular text-xs text-text-secondary">{id}</span>
      </div>
      <div className="my-4"><StatusBadge status={status} /></div>
      <DetailRow icon={BriefcaseBusiness} label="Service fee">{fee}</DetailRow>
      <DetailRow icon={MapPin} label="Call-out">{callout}</DetailRow>
      <div className="sf-separator mt-3 flex justify-between pt-4">
        <span className="text-xs font-medium text-text-secondary">Quoted total</span>
        <strong className="sf-tabular text-lg font-semibold">{total}</strong>
      </div>
      {children && <div className="mt-4">{children}</div>}
    </SurfaceCard>
  )
}

export function InvoiceCard({ number, client, fee, callout, total, status, onDownload }: {
  number: string; client: string; fee: string; callout: string; total: string; status: 'paid' | 'unpaid'; onDownload?: () => void
}) {
  return (
    <SurfaceCard className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="sf-display font-semibold">Invoice {number}</h3>
        <StatusBadge status={status} />
      </div>
      <DetailRow icon={UserRound} label="Client">{client}</DetailRow>
      <DetailRow icon={BriefcaseBusiness} label="Service fee">{fee}</DetailRow>
      <DetailRow icon={MapPin} label="Call-out">{callout}</DetailRow>
      <div className="sf-separator mt-3 flex justify-between pt-4">
        <span className="text-xs font-medium text-text-secondary">Total</span>
        <strong className="sf-tabular text-lg font-semibold">{total}</strong>
      </div>
      {onDownload && (
        <div className="mt-5">
          <ActionButton icon={Download} size="small" onClick={onDownload}>Download invoice</ActionButton>
        </div>
      )}
    </SurfaceCard>
  )
}

export function MetricCard({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <SurfaceCard className="p-5">
      <p className="text-xs font-medium text-text-secondary">{label}</p>
      <strong className="sf-display sf-tabular mt-2 block text-2xl font-bold">{value}</strong>
      {detail && <p className="mt-1 text-xs text-text-secondary">{detail}</p>}
    </SurfaceCard>
  )
}

export function ProviderCard({ initials, name, category, location, rating, startingPrice, jobs, onView }: {
  initials: string; name: string; category: string; location: string; rating: string; startingPrice: string; jobs: number; onView: () => void
}) {
  return (
    <SurfaceCard className="p-5">
      <div className="flex items-start gap-3">
        <span className="sf-display flex h-11 w-11 shrink-0 items-center justify-center rounded-docket bg-graphite text-sm font-semibold text-white">
          {initials}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="sf-display truncate font-semibold">{name}</h3>
            <span className="rounded-docket bg-graphite p-1 text-white" role="img" aria-label="Verified provider" title="Verified provider">
              <ShieldCheck size={14} aria-hidden="true" />
            </span>
          </div>
          <p className="text-xs text-text-secondary">{category}</p>
        </div>
      </div>
      <div className="mt-4 space-y-1 text-sm text-text-secondary">
        <p><MapPin size={14} className="mr-1.5 inline" aria-hidden="true" />{location}</p>
        <p><span className="text-signal-text" aria-hidden="true">★</span> <span className="sf-tabular">{rating}</span> · {jobs} jobs</p>
      </div>
      <div className="sf-separator mt-4 flex items-center justify-between gap-3 pt-4">
        <span className="sf-tabular text-sm font-medium">From {startingPrice}</span>
        <ActionButton variant="stamp" size="small" onClick={onView}>View profile</ActionButton>
      </div>
    </SurfaceCard>
  )
}

export type NavItem = { label: string; href: string; icon: NavIcon; count?: number }

export const roleNav: Record<'client' | 'manager' | 'employee' | 'admin', NavItem[]> = {
  client: [
    { label: 'Dashboard', href: '/client', icon: 'dashboard' },
    { label: 'Browse services', href: '/companies', icon: 'browse' },
    { label: 'Requests', href: '/client?tab=requests', icon: 'requests' },
    { label: 'Quotations', href: '/client?tab=quotations', icon: 'quotations' },
    { label: 'Jobs', href: '/client?tab=jobs', icon: 'jobs' },
    { label: 'Invoices', href: '/client?tab=invoices', icon: 'invoices' },
    { label: 'Disputes', href: '/client?tab=disputes', icon: 'disputes' },
    { label: 'Notifications', href: '/client?tab=notifications', icon: 'notifications' },
    { label: 'Profile', href: '/client?tab=profile', icon: 'settings' },
  ],
  manager: [
    { label: 'Dashboard', href: '/manager', icon: 'dashboard' },
    { label: 'Pipeline', href: '/manager/pipeline', icon: 'pipeline' },
    { label: 'Requests', href: '/manager/requests', icon: 'requests' },
    { label: 'Quotations', href: '/manager/quotations', icon: 'quotations' },
    { label: 'Jobs', href: '/manager/jobs', icon: 'jobs' },
    { label: 'Schedule', href: '/manager/schedule', icon: 'schedule' },
    { label: 'Invoices', href: '/manager/invoices', icon: 'invoices' },
    { label: 'Disputes', href: '/manager/disputes', icon: 'disputes' },
    { label: 'My Business', href: '/manager/business', icon: 'business' },
    { label: 'Team', href: '/manager/team', icon: 'team' },
  ],
  employee: [
    { label: 'My Day', href: '/employee/jobs', icon: 'jobs' },
  ],
  admin: [
    { label: 'Dashboard', href: '/admin', icon: 'dashboard' },
    { label: 'Verification', href: '/admin/companies', icon: 'company' },
    { label: 'Catalog', href: '/admin/catalog', icon: 'categories' },
    { label: 'Requests & Jobs', href: '/admin/requests', icon: 'jobs' },
    { label: 'Disputes', href: '/admin/disputes', icon: 'disputes' },
    { label: 'Settings', href: '/admin/settings', icon: 'settings' },
  ],
}

export function AppSidebar({ items, activeHref, userName, subtitle, onNavigate, onLogout }: {
  items: NavItem[]; activeHref: string; userName: string; subtitle: string; onNavigate?: (href: string) => void; onLogout?: () => void
}) {
  const [open, setOpen] = useState(false)
  const initials = userName.split(' ').map(x => x[0]).join('').slice(0, 2).toUpperCase() || 'SF'

  return (
    <aside className="bg-[var(--sf-sidebar-bg)] text-white md:flex md:w-[240px] md:shrink-0 md:flex-col md:border-r md:border-white/10">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <a
          href="/"
          onClick={e => {
            if (onNavigate) {
              e.preventDefault()
              onNavigate('/')
            }
          }}
          className="sf-display flex items-center gap-2.5 text-base font-bold whitespace-nowrap text-white"
        >
          <span className="sf-mono grid h-8 w-8 place-items-center rounded-docket bg-signal text-xs font-semibold text-ink">
            SF
          </span>
          <span>ServiceFlow</span>
        </a>
        <button
          type="button"
          className="rounded-docket p-2 text-white hover:bg-white/10 md:hidden"
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-expanded={open}
          aria-controls="sf-sidebar-nav"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <nav id="sf-sidebar-nav" aria-label="App navigation" className={cx('flex-1 px-3 py-4 md:flex md:flex-col', !open && 'hidden')}>
        <div className="space-y-1">
          {items.map(item => {
            const Icon = iconMap[item.icon]
            const active = item.href === activeHref
            return (
              <a
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={e => {
                  if (onNavigate) {
                    e.preventDefault()
                    onNavigate(item.href)
                  }
                  setOpen(false)
                }}
                className={cx(
                  'flex min-h-10 items-center gap-3 rounded-docket px-3 text-[13.5px] font-medium whitespace-nowrap transition-colors',
                  active
                    ? 'bg-signal font-semibold text-ink'
                    : 'text-[#CBD0D8] hover:bg-white/10 hover:text-white',
                )}
              >
                <Icon size={18} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.count != null && (
                  <span
                    className={cx(
                      'sf-mono sf-tabular ml-auto rounded-docket px-1.5 py-0.5 text-xs',
                      active ? 'bg-ink text-signal' : 'bg-white/15 text-white',
                    )}
                  >
                    {item.count}
                  </span>
                )}
              </a>
            )
          })}
        </div>

        <div className="mt-auto pt-6">
          <div className="flex items-center gap-3 border-t border-white/10 px-2 pt-4">
            <div className="sf-mono grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-semibold text-signal">
              {initials}
            </div>
            <div className="min-w-0">
              <strong className="block truncate text-[13px] font-semibold text-white">{userName}</strong>
              <span className="block truncate text-xs text-[#A6AEBA]">{subtitle}</span>
            </div>
          </div>

          <div className="mt-3 space-y-1 border-t border-white/10 pt-3">
            <a
              href="/"
              onClick={e => {
                if (onNavigate) {
                  e.preventDefault()
                  onNavigate('/')
                }
                setOpen(false)
              }}
              className="flex min-h-10 items-center gap-3 rounded-docket px-3 text-[13.5px] font-medium text-[#CBD0D8] hover:bg-white/10 hover:text-white"
            >
              <House size={18} strokeWidth={2} aria-hidden="true" />
              Home
            </a>
            <button
              type="button"
              onClick={() => {
                onLogout?.()
                setOpen(false)
              }}
              className="flex min-h-10 w-full items-center gap-3 rounded-docket px-3 text-left text-[13.5px] font-medium text-[#CBD0D8] hover:bg-white/10 hover:text-white"
            >
              <LogOut size={18} strokeWidth={2} aria-hidden="true" />
              Log out
            </button>
          </div>
        </div>
      </nav>
    </aside>
  )
}

export type Column<T> = { key: string; heading: string; render: (item: T) => ReactNode }

export function ResponsiveTable<T extends { id: string }>({ columns, rows, caption, empty }: {
  columns: Column<T>[]; rows: T[]; caption: string; empty?: ReactNode
}) {
  if (!rows.length) {
    return (
      <EmptyState title="No records yet" description="New records will appear here.">
        {empty}
      </EmptyState>
    )
  }
  return (
    <>
      <div className="hidden overflow-x-auto sf-card md:block">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-wash">
            <tr>
              {columns.map(col => (
                <th scope="col" key={col.key} className="px-4 py-3 text-xs font-semibold text-text-secondary">
                  {col.heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id} className="border-t border-line transition-colors hover:bg-wash/60">
                {columns.map(col => (
                  <td key={col.key} className="px-4 py-3 align-top">
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden" role="list" aria-label={caption}>
        {rows.map(row => (
          <SurfaceCard key={row.id} role="listitem" className="space-y-3 p-4">
            {columns.map(col => (
              <div key={col.key} className="flex justify-between gap-3">
                <span className="text-xs font-medium text-text-secondary">{col.heading}</span>
                <span className="text-right text-sm">{col.render(row)}</span>
              </div>
            ))}
          </SurfaceCard>
        ))}
      </div>
    </>
  )
}

export function Modal({ open, title, description, children, onClose }: {
  open: boolean; title: string; description?: string; children: ReactNode; onClose: () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusable = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]),[href],input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])',
        ) ?? [],
      )
    focusable()[0]?.focus()
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current()
      if (event.key === 'Tab') {
        const controls = focusable()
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
    document.addEventListener('keydown', handler)
    return () => {
      document.removeEventListener('keydown', handler)
      previous?.focus()
    }
  }, [open])
  const headingId = useId()
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#17191C]/50 p-4 backdrop-blur-[1px]"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={headingId} className="sf-card max-h-[90dvh] w-full max-w-2xl overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id={headingId} className="sf-display text-xl font-semibold">{title}</h2>
          <ActionButton variant="icon" icon={X} aria-label="Close dialog" onClick={onClose} />
        </div>
        {description && <p className="mt-2 text-sm text-text-secondary">{description}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </div>
  )
}

export function EmptyState({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return (
    <div className="rounded-docket border border-dashed border-border bg-surface px-6 py-10 text-center">
      <ClipboardList className="mx-auto mb-3 text-text-secondary" size={28} aria-hidden="true" />
      <h3 className="sf-display text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 text-sm text-text-secondary">{description}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="sf-card space-y-3 p-5">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden="true" className="sf-skeleton h-4 rounded-docket" style={{ width: i % 2 ? '70%' : '95%' }} />
      ))}
    </div>
  )
}

export function FlowAIPanel({ question, answer, source, page, citations, loading = false }: {
  question: string; answer?: string; source?: string; page?: number; citations?: ApiCitation[]; loading?: boolean
}) {
  const displayCitations = (citations ?? [])
    .map(c => formatCitation(c))
    .filter((c): c is string => c !== null)

  return (
    <SurfaceCard className="max-w-xl p-5">
      <h3 className="sf-display flex items-center gap-2 font-bold">
        <Sparkles className="text-signal-text" size={18} aria-hidden="true" />
        Flow AI
      </h3>
      <div className="mt-4 flex gap-2 rounded-docket border border-line bg-paper p-3 text-sm">
        <MessageCircleQuestion className="mt-0.5 shrink-0" size={16} aria-hidden="true" />
        <span>{question}</span>
      </div>
      {loading ? (
        <div className="mt-4"><Skeleton rows={2} /></div>
      ) : (
        <>
          <div className="mt-4 flex gap-2 text-sm">
            <Sparkles className="mt-0.5 shrink-0 text-signal-text" size={16} aria-hidden="true" />
            <p>{answer ?? 'The uploaded policy document does not provide enough evidence to answer this question.'}</p>
          </div>
          {displayCitations.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {displayCitations.map((text, i) => (
                <div key={i} className="sf-mono inline-flex items-center gap-2 rounded-docket border border-border px-2.5 py-1 text-xs text-text-secondary">
                  <FileSearch size={14} aria-hidden="true" />
                  {text}
                </div>
              ))}
            </div>
          )}
          {displayCitations.length === 0 && answer && source && page != null && (
            <div className="sf-mono mt-4 inline-flex items-center gap-2 rounded-docket border border-border px-2.5 py-1 text-xs text-text-secondary">
              <FileSearch size={14} aria-hidden="true" />
              Source: {source} · Page {page}
            </div>
          )}
        </>
      )}
    </SurfaceCard>
  )
}

export const icons = { Plus, Pencil, Eye, ListFilter, Download, Upload, Ellipsis, Banknote, CalendarDays, Clock3, MapPin, ChevronDown }