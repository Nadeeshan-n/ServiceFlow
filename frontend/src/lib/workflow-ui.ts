import type { WorkflowStatus } from '../components'
import type { Company } from '../types/client'

export const WORKFLOW_STATUS_MAP: Record<string, WorkflowStatus> = {
  // Requests
  NEW: 'awaiting',
  UNDER_REVIEW: 'scheduled',
  NEED_INFORMATION: 'awaiting',
  QUOTATION_SENT: 'scheduled',
  QUOTED: 'awaiting',
  CONVERTED: 'approved',
  // Quotations
  DRAFT: 'awaiting',
  SENT: 'scheduled',
  APPROVED: 'approved',
  DECLINED: 'declined',
  EXPIRED: 'cancelled',
  // Jobs
  JOB_CREATED: 'awaiting',
  SCHEDULE_PROPOSED: 'awaiting',
  SCHEDULE_CONFIRMED: 'scheduled',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  // Schedule
  NOT_PROPOSED: 'awaiting',
  PENDING: 'awaiting',
  CONFIRMED: 'approved',
  // Invoices
  UNPAID: 'unpaid',
  PARTIALLY_PAID: 'awaiting',
  PARTIAL: 'awaiting',
  PAID: 'paid',
  // Organizations, Policies & Team
  ACTIVE: 'approved',
  INACTIVE: 'cancelled',
  SUSPENDED: 'declined',
  // Disputes
  OPEN: 'awaiting',
  RESOLVED: 'completed',
  CLOSED: 'cancelled',
  // Shared
  REJECTED: 'declined',
  CANCELLED: 'cancelled',
}

export const WORKFLOW_STATUS_LABELS: Record<string, string> = {
  NEW: 'New',
  UNDER_REVIEW: 'Under review',
  NEED_INFORMATION: 'Needs information',
  QUOTATION_SENT: 'Quotation sent',
  QUOTED: 'Quotation ready',
  CONVERTED: 'Job created',
  DRAFT: 'Draft',
  SENT: 'Sent',
  APPROVED: 'Approved',
  DECLINED: 'Declined',
  EXPIRED: 'Expired',
  JOB_CREATED: 'Job created',
  SCHEDULE_PROPOSED: 'Appointment proposed',
  SCHEDULE_CONFIRMED: 'Appointment confirmed',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  NOT_PROPOSED: 'Not scheduled',
  PENDING: 'Pending approval',
  CONFIRMED: 'Confirmed',
  UNPAID: 'Unpaid',
  PARTIALLY_PAID: 'Partially paid',
  PARTIAL: 'Partially paid',
  PAID: 'Paid',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  SUSPENDED: 'Suspended',
  OPEN: 'Open',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
}

export function normalizeWorkflowStatus(raw: string): { status: WorkflowStatus; label: string } {
  const key = raw.trim().toUpperCase()
  const status = WORKFLOW_STATUS_MAP[key] ?? 'awaiting'
  const label = WORKFLOW_STATUS_LABELS[key] ?? raw.toLowerCase().replaceAll('_', ' ').replace(/^\w/, c => c.toUpperCase())
  return { status, label }
}

export const JOB_STAGE_SEQUENCE = [
  { key: 'JOB_CREATED', label: 'Job created' },
  { key: 'SCHEDULE_PROPOSED', label: 'Time proposed' },
  { key: 'SCHEDULE_CONFIRMED', label: 'Confirmed' },
  { key: 'IN_PROGRESS', label: 'In progress' },
  { key: 'COMPLETED', label: 'Completed' },
] as const

export type StepState = 'done' | 'current' | 'upcoming' | 'cancelled'

export function getJobProgressSteps(status: string): Array<{ key: string; label: string; state: StepState }> {
  if (status === 'CANCELLED') {
    return JOB_STAGE_SEQUENCE.map((step, index) => ({
      ...step,
      state: index === 0 ? 'cancelled' : 'upcoming',
    }))
  }
  const activeIdx = JOB_STAGE_SEQUENCE.findIndex(s => s.key === status)
  const resolvedIdx = activeIdx === -1 ? 0 : activeIdx
  return JOB_STAGE_SEQUENCE.map((step, index) => ({
    ...step,
    state:
      index < resolvedIdx
        ? 'done'
        : index === resolvedIdx
        ? status === 'COMPLETED'
          ? 'done'
          : 'current'
        : 'upcoming',
  }))
}

export type InvoiceSummaryInput = { total_amount: number | string; paid_amount: number | string; payment_status?: string }

export function calculateInvoiceSummary(rows: InvoiceSummaryInput[]) {
  let totalBilled = 0
  let totalPaid = 0
  let unpaidCount = 0
  let paidCount = 0

  for (const row of rows) {
    const total = Number(row.total_amount || 0)
    const paid = Number(row.paid_amount || 0)
    totalBilled += total
    totalPaid += paid
    const isPaid = row.payment_status === 'PAID' || (total > 0 && paid >= total)
    if (isPaid) paidCount += 1
    else unpaidCount += 1
  }

  return {
    totalBilled,
    totalPaid,
    totalOutstanding: Math.max(0, totalBilled - totalPaid),
    unpaidCount,
    paidCount,
  }
}

export function resolveActiveNavHref(items: { href: string }[], pathname: string, search = ''): string {
  const full = `${pathname}${search}`
  // Exact match including query string first (for client tab URLs like /client?tab=requests)
  const exactFull = items.find(item => item.href === full)
  if (exactFull) return exactFull.href

  return items.reduce<string>((current, item) => {
    const baseHref = item.href.split('?')[0]
    const isExact = pathname === item.href || (item.href.includes('?') ? full === item.href : pathname === baseHref && !search.includes('tab='))
    const isNested = baseHref !== '/' && baseHref !== '/client' && pathname.startsWith(`${baseHref}/`)
    if (isExact || isNested) {
      return item.href.length > current.length ? item.href : current
    }
    return current
  }, items[0]?.href ?? '/')
}

export type SortKey = 'recommended' | 'jobs' | 'price-low' | 'price-high' | 'name'

export function getCompanyStartingPrice(company: Company): number | null {
  const prices = company.offerings.filter(offer => offer.active).map(offer => offer.starting_price)
  return prices.length ? Math.min(...prices) : (company.starting_price ?? null)
}

export function filterAndSortProviders(
  companies: Company[],
  query: string,
  category: string,
  sort: SortKey,
): Company[] {
  const q = query.trim().toLowerCase()
  const filtered = companies.filter(company => {
    if (category && category !== 'All' && company.category !== category) return false
    if (!q) return true
    return `${company.name} ${company.category} ${company.location} ${company.offerings.map(o => o.name).join(' ')}`
      .toLowerCase()
      .includes(q)
  })
  const priceOrInf = (c: Company) => getCompanyStartingPrice(c) ?? Number.POSITIVE_INFINITY
  return [...filtered].sort((a, b) => {
    switch (sort) {
      case 'jobs':
        return (b.completed_jobs ?? 0) - (a.completed_jobs ?? 0)
      case 'price-low':
        return priceOrInf(a) - priceOrInf(b)
      case 'price-high':
        return (getCompanyStartingPrice(b) ?? -1) - (getCompanyStartingPrice(a) ?? -1)
      case 'name':
        return a.name.localeCompare(b.name)
      default:
        return (b.rating ?? 0) - (a.rating ?? 0) || (b.completed_jobs ?? 0) - (a.completed_jobs ?? 0)
    }
  })
}
