import { useEffect, useState, type DependencyList, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ActionButton, EmptyState, Skeleton, StatusBadge } from './index'
import { normalizeWorkflowStatus } from '../lib/workflow-ui'

export const money = (value: number) =>
  `LKR ${value.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const dateTime = (value: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  )

export const today = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)!.value).join('-')
}

export function useResource<T>(loader: () => Promise<T>, deps: DependencyList = []) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [revision, refresh] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setData(undefined)
    loader()
      .then(value => {
        if (active) setData(value)
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load this page.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, revision])

  return { data, error, loading, reload: () => refresh(n => n + 1) }
}

export function Resource({
  loading,
  error,
  retry,
  children,
}: {
  loading: boolean
  error: string
  retry: () => void
  children: ReactNode
}) {
  if (loading) return <Skeleton rows={5} />
  if (error) {
    return (
      <div role="alert" className="sf-card p-6">
        <h2 className="sf-display font-semibold">We couldn’t load this</h2>
        <p className="my-3 text-sm text-text-secondary">{error}</p>
        <ActionButton onClick={retry}>Try again</ActionButton>
      </div>
    )
  }
  return <>{children}</>
}

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div>
        {eyebrow && <p className="sf-mono mb-1.5 text-xs font-medium text-text-secondary">{eyebrow}</p>}
        <h1 className="sf-display sf-headline-balance text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-text-secondary">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </header>
  )
}

export const statusLabel = (status: string) => normalizeWorkflowStatus(status).label

export function RecordStatus({ status }: { status: string }) {
  const mapped = normalizeWorkflowStatus(status)
  return <StatusBadge status={mapped.status} label={mapped.label} />
}

export function EmptyRecords({ title }: { title: string }) {
  return (
    <EmptyState title={title} description="Your records will appear here as your service request progresses.">
      <Link className="sf-link" to="/companies">
        Browse companies →
      </Link>
    </EmptyState>
  )
}

export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <p
      role={error ? 'alert' : 'status'}
      className={`rounded-docket border p-3.5 text-sm ${
        error
          ? 'border-[var(--sf-error)] bg-[var(--sf-error-bg)] text-[var(--sf-error)]'
          : 'border-border bg-paper text-foreground'
      }`}
    >
      {children}
    </p>
  )
}
