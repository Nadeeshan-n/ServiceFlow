import type { Company } from '../types/client'
import type { AdminProviderRow, InvoiceRow, JobRow, PaymentRow, QuotationRow, RequestRow } from '../types/provider'

export type DonutSegment = {
  key: string
  label: string
  count: number
  color: string
}

export type BarDatum = {
  key: string
  label: string
  value: number
}

export type FunnelStep = {
  key: string
  label: string
  count: number
  shareOfReceived: number | null
}

export type RatingBucket = {
  stars: 5 | 4 | 3 | 2 | 1
  count: number
  percent: number
}

export type RatingsBreakdown = {
  total: number
  average: number | null
  buckets: RatingBucket[]
}

export type ServiceCount = {
  serviceId: number
  name: string
  count: number
}

export type TopProviderEntry = {
  id: number
  name: string
  type: string
  verificationStatus: string
  completedJobs: number
  rating: number | null
  reviewCount: number
}

const COLOMBO_TZ = 'Asia/Colombo'
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

const monthFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: COLOMBO_TZ,
  year: 'numeric',
  month: '2-digit',
})

const weekdayFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: COLOMBO_TZ,
  weekday: 'short',
})

export function toColomboMonthKey(value?: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const parts = monthFormatter.formatToParts(date)
  const year = parts.find(p => p.type === 'year')?.value
  const month = parts.find(p => p.type === 'month')?.value
  return year && month ? `${year}-${month}` : null
}

export function buildMonthWindow(anchor: Date, count = 6): Array<{ key: string; label: string }> {
  const anchorKey = toColomboMonthKey(anchor.toISOString())
  const [anchorYearStr, anchorMonthStr] = (anchorKey ?? '2026-01').split('-')
  const anchorYear = Number(anchorYearStr)
  const anchorMonthIndex = Number(anchorMonthStr) - 1

  const raw: Array<{ year: number; monthIndex: number; key: string }> = []
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const d = new Date(Date.UTC(anchorYear, anchorMonthIndex - offset, 15))
    const year = d.getUTCFullYear()
    const monthIndex = d.getUTCMonth()
    const key = `${year}-${String(monthIndex + 1).padStart(2, '0')}`
    raw.push({ year, monthIndex, key })
  }

  const spansMultipleYears = new Set(raw.map(item => item.year)).size > 1
  return raw.map(item => ({
    key: item.key,
    label: spansMultipleYears
      ? `${SHORT_MONTHS[item.monthIndex]} '${String(item.year).slice(-2)}`
      : SHORT_MONTHS[item.monthIndex],
  }))
}

export function computeMonthlyRevenue(
  invoices: InvoiceRow[],
  payments: PaymentRow[],
  now = new Date(),
): {
  buckets: BarDatum[]
  totalCollected: number
  hasData: boolean
} {
  const window = buildMonthWindow(now, 6)
  const totalsByMonth = new Map<string, number>(window.map(m => [m.key, 0]))
  const invoicesWithPayments = new Set<number>()

  for (const payment of payments) {
    invoicesWithPayments.add(payment.invoice_id)
    const key = toColomboMonthKey(payment.received_at)
    const amount = Number(payment.amount || 0)
    if (key && totalsByMonth.has(key) && Number.isFinite(amount) && amount > 0) {
      totalsByMonth.set(key, (totalsByMonth.get(key) ?? 0) + amount)
    }
  }

  // Only fall back to invoice paid_at/paid_amount when an invoice reports paid_amount > 0
  // and no payment rows were returned for that invoice.
  for (const invoice of invoices) {
    if (invoicesWithPayments.has(invoice.id)) continue
    const paidAmount = Number(invoice.paid_amount || 0)
    if (!Number.isFinite(paidAmount) || paidAmount <= 0) continue
    const key = toColomboMonthKey(invoice.paid_at)
    if (key && totalsByMonth.has(key)) {
      totalsByMonth.set(key, (totalsByMonth.get(key) ?? 0) + paidAmount)
    }
  }

  const buckets = window.map(m => ({
    key: m.key,
    label: m.label,
    value: Number((totalsByMonth.get(m.key) ?? 0).toFixed(2)),
  }))
  const totalCollected = buckets.reduce((sum, item) => sum + item.value, 0)

  return {
    buckets,
    totalCollected,
    hasData: buckets.some(item => item.value > 0),
  }
}

export function computeJobsByStatus(jobs: JobRow[]): {
  total: number
  segments: DonutSegment[]
} {
  let completed = 0
  let inProgress = 0
  let awaiting = 0
  let cancelled = 0

  for (const job of jobs) {
    if (job.status === 'COMPLETED') completed += 1
    else if (job.status === 'IN_PROGRESS') inProgress += 1
    else if (job.status === 'CANCELLED') cancelled += 1
    else awaiting += 1
  }

  const segments: DonutSegment[] = [
    { key: 'completed', label: 'Completed', count: completed, color: 'var(--sf-success)' },
    { key: 'in_progress', label: 'In progress', count: inProgress, color: 'var(--sf-info)' },
    { key: 'awaiting', label: 'Awaiting', count: awaiting, color: 'var(--sf-signal)' },
    { key: 'cancelled', label: 'Cancelled', count: cancelled, color: 'var(--sf-cancelled)' },
  ]

  return {
    total: jobs.length,
    segments,
  }
}

export function computeWorkFunnel(
  requests: RequestRow[],
  quotationsByRequest: Map<number, QuotationRow[]>,
  jobs: JobRow[],
): {
  steps: FunnelStep[]
  hasData: boolean
} {
  const requestsReceived = requests.length
  const jobRequestIds = new Set(jobs.map(j => j.request_id))

  const sentRequestIds = new Set<number>()
  const approvedRequestIds = new Set<number>()

  for (const req of requests) {
    const quotes = quotationsByRequest.get(req.id) ?? []
    if (quotes.some(q => q.status !== 'DRAFT') || req.status === 'QUOTATION_SENT' || jobRequestIds.has(req.id)) {
      sentRequestIds.add(req.id)
    }
    if (quotes.some(q => q.status === 'APPROVED') || jobRequestIds.has(req.id)) {
      approvedRequestIds.add(req.id)
    }
  }

  // Ensure any loaded job whose request wasn't in the first page still counts toward approved/sent
  for (const reqId of jobRequestIds) {
    sentRequestIds.add(reqId)
    approvedRequestIds.add(reqId)
  }

  const quotationsSent = sentRequestIds.size
  const quotationsApproved = approvedRequestIds.size
  const jobsCompleted = jobs.filter(j => j.status === 'COMPLETED').length

  const pct = (count: number) =>
    requestsReceived > 0 ? Math.min(100, Math.round((count / requestsReceived) * 100)) : null

  const steps: FunnelStep[] = [
    { key: 'requests', label: 'Requests received', count: requestsReceived, shareOfReceived: pct(requestsReceived) },
    { key: 'sent', label: 'Quotations sent', count: quotationsSent, shareOfReceived: pct(quotationsSent) },
    { key: 'approved', label: 'Quotations approved', count: quotationsApproved, shareOfReceived: pct(quotationsApproved) },
    { key: 'completed', label: 'Jobs completed', count: jobsCompleted, shareOfReceived: pct(jobsCompleted) },
  ]

  return {
    steps,
    hasData: requestsReceived > 0 || jobs.length > 0,
  }
}

export function computeRatingsBreakdown(ratings: number[]): RatingsBreakdown {
  const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
  let sum = 0
  let total = 0

  for (const raw of ratings) {
    const rounded = Math.round(raw)
    if (rounded >= 1 && rounded <= 5) {
      const star = rounded as 1 | 2 | 3 | 4 | 5
      counts[star] += 1
      sum += raw
      total += 1
    }
  }

  const stars: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1]
  return {
    total,
    average: total > 0 ? sum / total : null,
    buckets: stars.map(star => ({
      stars: star,
      count: counts[star],
      percent: total > 0 ? Math.round((counts[star] / total) * 100) : 0,
    })),
  }
}

function resolveJobWeekday(job: JobRow): string | null {
  if (job.schedule_date) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(job.schedule_date)
    if (match) {
      const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
      const idx = (date.getUTCDay() + 6) % 7
      return WEEKDAYS[idx] ?? null
    }
  }
  const created = new Date(job.created_at)
  if (Number.isNaN(created.getTime())) return null
  const label = weekdayFormatter.format(created)
  return WEEKDAYS.includes(label as (typeof WEEKDAYS)[number]) ? label : null
}

export function computeBusiestDays(jobs: JobRow[]): {
  buckets: BarDatum[]
  hasData: boolean
} {
  const counts = new Map<string, number>(WEEKDAYS.map(day => [day, 0]))
  for (const job of jobs) {
    const day = resolveJobWeekday(job)
    if (day) counts.set(day, (counts.get(day) ?? 0) + 1)
  }
  return {
    buckets: WEEKDAYS.map(day => ({ key: day, label: day, value: counts.get(day) ?? 0 })),
    hasData: jobs.length > 0,
  }
}

export function computeTopServices(
  requests: RequestRow[],
  serviceNames: Map<number, string>,
  limit = 6,
): ServiceCount[] {
  const counts = new Map<number, number>()
  for (const req of requests) {
    counts.set(req.service_id, (counts.get(req.service_id) ?? 0) + 1)
  }

  return Array.from(counts.entries())
    .map(([serviceId, count]) => ({
      serviceId,
      name: serviceNames.get(serviceId) ?? `Service #${serviceId}`,
      count,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit)
}

export function computeAdminStats({
  providers,
  providerTotal,
  jobs,
  jobsTotal,
  publicCompanies,
  now = new Date(),
}: {
  providers: AdminProviderRow[]
  providerTotal: number
  jobs: JobRow[] | null
  jobsTotal: number | null
  publicCompanies: Company[]
  now?: Date
}): {
  totalProviders: number
  pendingProviders: number
  totalJobs: number | null
  statusSegments: DonutSegment[]
  newProvidersByMonth: { buckets: BarDatum[]; hasData: boolean }
  topProviders: { items: TopProviderEntry[]; rankBy: 'jobs' | 'reviews' | 'none' }
} {
  let approved = 0
  let pending = 0
  let suspended = 0
  let rejected = 0

  for (const p of providers) {
    if (p.verification_status === 'APPROVED') approved += 1
    else if (p.verification_status === 'PENDING') pending += 1
    else if (p.verification_status === 'SUSPENDED') suspended += 1
    else if (p.verification_status === 'REJECTED') rejected += 1
  }

  const statusSegments: DonutSegment[] = [
    { key: 'approved', label: 'Approved', count: approved, color: 'var(--sf-success)' },
    { key: 'pending', label: 'Pending', count: pending, color: 'var(--sf-signal)' },
    { key: 'suspended', label: 'Suspended', count: suspended, color: 'var(--sf-cancelled)' },
  ]
  if (rejected > 0) {
    statusSegments.push({ key: 'rejected', label: 'Rejected', count: rejected, color: 'var(--sf-error)' })
  }

  // New providers by month from created_at
  const validDates = providers
    .map(p => ({ key: toColomboMonthKey(p.created_at), ts: new Date(p.created_at).getTime() }))
    .filter((entry): entry is { key: string; ts: number } => Boolean(entry.key) && Number.isFinite(entry.ts))

  const currentWindow = buildMonthWindow(now, 6)
  const currentWindowKeys = new Set(currentWindow.map(m => m.key))
  const hasInCurrentWindow = validDates.some(d => currentWindowKeys.has(d.key))
  const anchor = hasInCurrentWindow || validDates.length === 0
    ? now
    : new Date(Math.max(...validDates.map(d => d.ts)))

  const monthWindow = buildMonthWindow(anchor, 6)
  const monthCounts = new Map<string, number>(monthWindow.map(m => [m.key, 0]))
  for (const entry of validDates) {
    if (monthCounts.has(entry.key)) {
      monthCounts.set(entry.key, (monthCounts.get(entry.key) ?? 0) + 1)
    }
  }
  const monthBuckets = monthWindow.map(m => ({
    key: m.key,
    label: m.label,
    value: monthCounts.get(m.key) ?? 0,
  }))

  // Top providers ranking
  const publicById = new Map<number, Company>()
  for (const company of publicCompanies) {
    const id = Number(company.id)
    if (Number.isFinite(id)) publicById.set(id, company)
  }

  const completedJobsByProvider = new Map<number, number>()
  if (jobs) {
    for (const job of jobs) {
      if (job.status === 'COMPLETED') {
        completedJobsByProvider.set(job.provider_id, (completedJobsByProvider.get(job.provider_id) ?? 0) + 1)
      }
    }
  }

  const candidates: TopProviderEntry[] = providers.map(p => {
    const pub = publicById.get(p.id)
    const completedJobs =
      pub?.completed_jobs != null
        ? pub.completed_jobs
        : (completedJobsByProvider.get(p.id) ?? 0)
    return {
      id: p.id,
      name: p.name,
      type: p.type,
      verificationStatus: p.verification_status,
      completedJobs,
      rating: pub?.rating ?? null,
      reviewCount: pub?.review_count ?? 0,
    }
  })

  // Also include public companies not in admin list page if any
  const seenIds = new Set(candidates.map(c => c.id))
  for (const pub of publicCompanies) {
    const id = Number(pub.id)
    if (!Number.isFinite(id) || seenIds.has(id)) continue
    candidates.push({
      id,
      name: pub.name,
      type: 'COMPANY',
      verificationStatus: 'APPROVED',
      completedJobs: pub.completed_jobs ?? (completedJobsByProvider.get(id) ?? 0),
      rating: pub.rating ?? null,
      reviewCount: pub.review_count ?? 0,
    })
  }

  const hasCompletedJobs = candidates.some(c => c.completedJobs > 0)
  const hasReviewData = candidates.some(c => c.reviewCount > 0 || c.rating != null)

  let rankBy: 'jobs' | 'reviews' | 'none' = 'none'
  let ranked: TopProviderEntry[] = []

  if (hasCompletedJobs) {
    rankBy = 'jobs'
    ranked = [...candidates]
      .filter(c => c.completedJobs > 0 || c.verificationStatus === 'APPROVED')
      .sort((a, b) =>
        b.completedJobs - a.completedJobs ||
        (b.rating ?? -1) - (a.rating ?? -1) ||
        b.reviewCount - a.reviewCount ||
        a.name.localeCompare(b.name),
      )
      .slice(0, 6)
  } else if (hasReviewData) {
    rankBy = 'reviews'
    ranked = [...candidates]
      .filter(c => c.reviewCount > 0 || c.rating != null || c.verificationStatus === 'APPROVED')
      .sort((a, b) =>
        b.reviewCount - a.reviewCount ||
        (b.rating ?? -1) - (a.rating ?? -1) ||
        a.name.localeCompare(b.name),
      )
      .slice(0, 6)
  }

  return {
    totalProviders: providerTotal,
    pendingProviders: pending,
    totalJobs: jobsTotal,
    statusSegments,
    newProvidersByMonth: {
      buckets: monthBuckets,
      hasData: monthBuckets.some(b => b.value > 0),
    },
    topProviders: {
      items: ranked,
      rankBy,
    },
  }
}

export function formatCompactCurrency(amount: number): string {
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}M`
  if (amount >= 1_000) return `${(amount / 1_000).toFixed(amount >= 10_000 ? 0 : 1)}k`
  return String(Math.round(amount))
}

export function formatMemberSince(value?: string | null): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: COLOMBO_TZ })
}
