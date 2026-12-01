import { useNavigate } from 'react-router-dom'
import { useSession } from '../../app/session'
import { ActionButton, StarRating, SurfaceCard } from '../../components'
import {
  ChartCard,
  DonutChart,
  HorizontalBarRow,
  RatingsBreakdownView,
  VerticalBarChart,
} from '../../components/StatsCharts'
import { PageHeader, RecordStatus, Resource, money, useResource } from '../../components/client-shared'
import { providerService } from '../../lib/provider-service'
import {
  computeBusiestDays,
  computeJobsByStatus,
  computeMonthlyRevenue,
  computeRatingsBreakdown,
  computeTopServices,
  computeWorkFunnel,
  formatCompactCurrency,
} from '../../lib/stats'
import { calculateInvoiceSummary } from '../../lib/workflow-ui'
import type {
  CatalogService,
  InvoiceRow,
  JobRow,
  PaymentRow,
  ProviderOffering,
  ProviderReviewRow,
  QuotationRow,
  RequestRow,
} from '../../types/provider'

export default function ManagerDashboard() {
  const navigate = useNavigate()
  const data = useResource(async () => {
    const [requests, jobs, invoices, profile, catalog, offerings] = await Promise.all([
      providerService.listIncomingRequests(undefined, { limit: 100 }),
      providerService.listJobs({ limit: 100 }),
      providerService.listInvoices({ limit: 100 }),
      providerService.getProfile(),
      providerService.listCatalogServices().catch(() => [] as CatalogService[]),
      providerService.listMyOfferings().catch(() => [] as ProviderOffering[]),
    ])

    const paidInvoices = invoices.items.filter(inv => Number(inv.paid_amount || 0) > 0)
    const quoteCandidates = requests.items.filter(req => req.status !== 'NEW')

    const [reviews, paymentGroups, quotationGroups] = await Promise.all([
      providerService.listReviews(profile.id).catch(() => [] as ProviderReviewRow[]),
      Promise.all(paidInvoices.map(inv => providerService.listPayments(inv.id).catch(() => [] as PaymentRow[]))),
      Promise.all(
        quoteCandidates.map(async req => {
          const list = await providerService.listQuotations(req.id).catch(() => [] as QuotationRow[])
          return [req.id, list] as const
        }),
      ),
    ])

    const serviceNames = new Map<number, string>()
    for (const s of catalog) serviceNames.set(s.id, s.name)
    for (const o of offerings) serviceNames.set(o.service_id, o.service_name)

    return {
      requests: requests.items,
      jobs: jobs.items,
      invoices: invoices.items,
      payments: paymentGroups.flat(),
      quotationsByRequest: new Map<number, QuotationRow[]>(quotationGroups),
      serviceNames,
      reviews,
    }
  })

  return (
    <>
      <PageHeader
        eyebrow="PROVIDER OPERATIONS"
        title="Dashboard"
        description="Your incoming requests, active jobs, and billing overview."
      />

      <Resource {...data} retry={data.reload}>
        {data.data && (
          <DashboardContent
            requests={data.data.requests}
            jobs={data.data.jobs}
            invoices={data.data.invoices}
            payments={data.data.payments}
            quotationsByRequest={data.data.quotationsByRequest}
            serviceNames={data.data.serviceNames}
            reviews={data.data.reviews}
            onNavigate={navigate}
          />
        )}
      </Resource>
    </>
  )
}

function DashboardContent({
  requests,
  jobs,
  invoices,
  payments,
  quotationsByRequest,
  serviceNames,
  reviews,
  onNavigate,
}: {
  requests: RequestRow[]
  jobs: JobRow[]
  invoices: InvoiceRow[]
  payments: PaymentRow[]
  quotationsByRequest: Map<number, QuotationRow[]>
  serviceNames: Map<number, string>
  reviews: ProviderReviewRow[]
  onNavigate: (path: string) => void
}) {
  const { user } = useSession()
  const newRequests = requests.filter(r => r.status === 'NEW').length
  const underReview = requests.filter(r => r.status === 'UNDER_REVIEW').length
  const needInfo = requests.filter(r => r.status === 'NEED_INFORMATION').length
  const quotationSent = requests.filter(r => r.status === 'QUOTATION_SENT').length

  const jobsAwaitingSchedule = jobs.filter(j => j.status === 'JOB_CREATED').length
  const jobsInProgress = jobs.filter(j => j.status === 'IN_PROGRESS').length
  const jobsScheduled = jobs.filter(j => j.status === 'SCHEDULE_CONFIRMED' || j.status === 'SCHEDULE_PROPOSED').length
  const jobsCompleted = jobs.filter(j => j.status === 'COMPLETED').length

  const invoiceSummary = calculateInvoiceSummary(
    invoices.map(i => ({
      total_amount: i.total_amount,
      paid_amount: i.paid_amount,
      payment_status: i.payment_status,
    })),
  )

  const monthlyRevenue = computeMonthlyRevenue(invoices, payments)
  const jobsByStatus = computeJobsByStatus(jobs)
  const workFunnel = computeWorkFunnel(requests, quotationsByRequest, jobs)
  const ratingsBreakdown = computeRatingsBreakdown(reviews.map(r => r.rating))
  const busiestDays = computeBusiestDays(jobs)
  const topServices = computeTopServices(requests, serviceNames)
  const maxServiceCount = Math.max(...topServices.map(s => s.count), 1)
  const maxFunnelCount = Math.max(...workFunnel.steps.map(s => s.count), 1)

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="NEW REQUESTS"
          value={String(newRequests)}
          detail={`${underReview} under review · ${needInfo} need info`}
          onClick={() => onNavigate('/manager/requests')}
        />
        <MetricCard
          label="AWAITING CLIENT"
          value={String(quotationSent)}
          detail="Quotations sent"
          onClick={() => onNavigate('/manager/quotations')}
        />
        <MetricCard
          label="JOBS IN PROGRESS"
          value={String(jobsInProgress)}
          detail={`${jobsScheduled} scheduled · ${jobsAwaitingSchedule} unscheduled`}
          onClick={() => onNavigate('/manager/jobs')}
        />
        <MetricCard
          label="COMPLETED JOBS"
          value={String(jobsCompleted)}
          detail="All time"
          onClick={() => onNavigate('/manager/jobs')}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <MetricCard
          label="OUTSTANDING"
          value={money(invoiceSummary.totalOutstanding)}
          detail={`${invoiceSummary.unpaidCount} invoice${invoiceSummary.unpaidCount === 1 ? '' : 's'} unpaid`}
          onClick={() => onNavigate('/manager/invoices')}
          warning={invoiceSummary.totalOutstanding > 0}
        />
        <MetricCard
          label="COLLECTED"
          value={money(invoiceSummary.totalPaid)}
          detail="All recorded payments"
          onClick={() => onNavigate('/manager/invoices')}
        />
      </div>

      <SurfaceCard className="mt-6 p-5">
        <h2 className="mb-3 sf-display text-base font-semibold">Quick actions</h2>
        <div className="flex flex-wrap gap-2.5">
          <ActionButton variant="stamp" onClick={() => onNavigate('/manager/requests')}>Review requests</ActionButton>
          <ActionButton variant="stub" onClick={() => onNavigate('/manager/schedule')}>Schedule a job</ActionButton>
          <ActionButton variant="stub" onClick={() => onNavigate('/manager/invoices')}>Record payment</ActionButton>
          {user?.provider_kind !== 'individual' && (
            <ActionButton variant="stub" onClick={() => onNavigate('/manager/team')}>Manage team</ActionButton>
          )}
          <ActionButton variant="stub" onClick={() => onNavigate('/manager/business')}>My business</ActionButton>
        </div>
      </SurfaceCard>

      <section aria-labelledby="manager-stats-heading" className="mt-8">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="sf-mono text-xs font-medium text-text-secondary">ANALYTICS</p>
            <h2 id="manager-stats-heading" className="sf-display mt-1 text-xl font-bold text-foreground">
              Performance &amp; statistics
            </h2>
          </div>
          <span className="text-xs text-text-secondary">Computed from recorded requests, jobs, payments, and reviews</span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard
            title="Revenue by month"
            subtitle="Collected payments over the last 6 months"
            rightMeta={
              monthlyRevenue.hasData ? (
                <span className="sf-tabular text-xs font-semibold text-foreground">
                  {money(monthlyRevenue.totalCollected)}
                </span>
              ) : undefined
            }
            isEmpty={!monthlyRevenue.hasData}
            emptyMessage="No payments recorded in the last 6 months."
          >
            <VerticalBarChart
              data={monthlyRevenue.buckets}
              formatValue={formatCompactCurrency}
              ariaLabel="Collected payments by month over the last 6 months"
            />
          </ChartCard>

          <ChartCard
            title="Jobs by status"
            subtitle="Breakdown across all loaded jobs"
            isEmpty={jobsByStatus.total === 0}
            emptyMessage="No jobs recorded yet."
          >
            <DonutChart
              segments={jobsByStatus.segments}
              total={jobsByStatus.total}
              totalLabel="Jobs"
              ariaLabel="Jobs grouped by status"
            />
          </ChartCard>

          <ChartCard
            title="Work funnel"
            subtitle="Conversion from incoming requests to completed jobs"
            isEmpty={!workFunnel.hasData}
            emptyMessage="No requests or jobs recorded yet."
          >
            <div className="space-y-3.5">
              {workFunnel.steps.map((step, index) => (
                <HorizontalBarRow
                  key={step.key}
                  prefix={`0${index + 1}`}
                  label={step.label}
                  valueText={
                    step.shareOfReceived != null
                      ? `${step.count} (${step.shareOfReceived}%)`
                      : String(step.count)
                  }
                  percent={(step.count / maxFunnelCount) * 100}
                  accent={step.key === 'completed'}
                />
              ))}
            </div>
          </ChartCard>

          <ChartCard
            title="Ratings breakdown"
            subtitle="Distribution of verified client reviews"
            isEmpty={ratingsBreakdown.total === 0}
            emptyMessage="No customer ratings received yet."
          >
            <RatingsBreakdownView breakdown={ratingsBreakdown} />
          </ChartCard>

          <ChartCard
            title="Busiest days"
            subtitle="Jobs by scheduled weekday (or created date)"
            isEmpty={!busiestDays.hasData}
            emptyMessage="No jobs recorded yet."
          >
            <VerticalBarChart
              data={busiestDays.buckets}
              ariaLabel="Jobs per weekday from Monday to Sunday"
              height={164}
            />
          </ChartCard>

          <ChartCard
            title="Top services"
            subtitle="Most requested offerings"
            isEmpty={topServices.length === 0}
            emptyMessage="No service requests received yet."
          >
            <div className="space-y-3.5">
              {topServices.map((service, idx) => (
                <HorizontalBarRow
                  key={service.serviceId}
                  prefix={`0${idx + 1}`}
                  label={service.name}
                  valueText={`${service.count} request${service.count === 1 ? '' : 's'}`}
                  percent={(service.count / maxServiceCount) * 100}
                  accent={idx === 0}
                />
              ))}
            </div>
          </ChartCard>
        </div>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <SurfaceCard className="p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="sf-display text-base font-semibold">Recent requests</h2>
            <ActionButton variant="stub" size="small" onClick={() => onNavigate('/manager/requests')}>
              View all
            </ActionButton>
          </div>
          {requests.length === 0 ? (
            <p className="text-sm text-text-secondary">No requests yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {requests.slice(0, 5).map(r => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="sf-mono text-xs text-text-secondary">#{r.id}</span>
                      <RecordStatus status={r.status} />
                    </div>
                    <p className="line-clamp-1 text-sm font-medium">{r.description}</p>
                    <p className="mt-0.5 text-xs text-text-secondary">{r.address}</p>
                  </div>
                  <span className="sf-tabular text-xs text-text-secondary">{r.preferred_date}</span>
                </li>
              ))}
            </ul>
          )}
        </SurfaceCard>

        <SurfaceCard className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="sf-display text-base font-semibold">Customer reviews</h2>
            {reviews.length > 0 && (
              <span className="flex items-center gap-2 text-sm text-text-secondary">
                <StarRating rating={reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length} />
                <span className="sf-tabular text-xs font-medium">
                  {(reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)} / 5 · {reviews.length} review{reviews.length === 1 ? '' : 's'}
                </span>
              </span>
            )}
          </div>
          {reviews.length === 0 ? (
            <p className="text-sm text-text-secondary">
              No reviews yet. When a client rates a completed job, it will appear here and on your public profile.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {reviews.slice(0, 5).map(r => (
                <li key={r.job_id} className="py-3">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {r.client_name} <StarRating rating={r.rating} />
                  </p>
                  {r.review_text && <p className="mt-1 whitespace-pre-wrap text-sm">{r.review_text}</p>}
                  <p className="sf-mono mt-1 text-xs text-text-secondary">
                    {r.service_name} ·{' '}
                    {new Date(r.reviewed_at).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </SurfaceCard>
      </div>
    </>
  )
}

function MetricCard({
  label,
  value,
  detail,
  onClick,
  warning = false,
}: {
  label: string
  value: string
  detail?: string
  onClick?: () => void
  warning?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="sf-card w-full p-5 text-left transition-colors hover:border-border-strong"
    >
      <p className="sf-mono text-xs font-medium text-text-secondary">{label}</p>
      <p
        className={`sf-display sf-tabular mt-2 text-2xl font-bold ${
          warning ? 'text-[var(--sf-warning)]' : 'text-foreground'
        }`}
      >
        {value}
      </p>
      {detail && <p className="mt-1 text-xs text-text-secondary">{detail}</p>}
    </button>
  )
}