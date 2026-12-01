import { useNavigate } from 'react-router-dom'
import { ActionButton, StarRating, SurfaceCard } from '../../components'
import { ChartCard, ChartEmptyState, DonutChart, VerticalBarChart } from '../../components/StatsCharts'
import { PageHeader, Resource, useResource } from '../../components/client-shared'
import { clientService } from '../../lib/client-service'
import { providerService } from '../../lib/provider-service'
import { computeAdminStats } from '../../lib/stats'
import type { Company } from '../../types/client'
import type { AdminProviderRow, JobRow } from '../../types/provider'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const data = useResource(async () => {
    const [providers, services, disputes, jobs, publicCompanies] = await Promise.all([
      providerService.adminListProviders({ limit: 100 }).catch(() => ({ items: [] as AdminProviderRow[], total: 0, limit: 0, offset: 0 })),
      providerService.adminListServices().catch(() => []),
      providerService.adminListDisputes().catch(() => []),
      providerService.adminListJobs({ limit: 100 }).catch(() => null),
      clientService.companies().catch(() => [] as Company[]),
    ])
    return { providers, services, disputes, jobs, publicCompanies }
  })

  return (
    <>
      <PageHeader
        eyebrow="PLATFORM GOVERNANCE"
        title="Admin dashboard"
        description="Monitor verification queues, catalog health, and platform disputes."
      />

      <Resource {...data} retry={data.reload}>
        {data.data && (
          <AdminContent
            providers={data.data.providers.items}
            providerTotal={data.data.providers.total}
            jobs={data.data.jobs?.items ?? null}
            jobsTotal={data.data.jobs?.total ?? null}
            publicCompanies={data.data.publicCompanies}
            services={data.data.services}
            disputes={data.data.disputes}
            onNavigate={navigate}
          />
        )}
      </Resource>
    </>
  )
}

function AdminContent({
  providers,
  providerTotal,
  jobs,
  jobsTotal,
  publicCompanies,
  services,
  disputes,
  onNavigate,
}: {
  providers: AdminProviderRow[]
  providerTotal: number
  jobs: JobRow[] | null
  jobsTotal: number | null
  publicCompanies: Company[]
  services: { is_active: boolean }[]
  disputes: { status: string }[]
  onNavigate: (path: string) => void
}) {
  const stats = computeAdminStats({
    providers,
    providerTotal,
    jobs,
    jobsTotal,
    publicCompanies,
  })

  const activeServices = services.filter(s => s.is_active).length
  const openDisputes = disputes.filter(d => d.status === 'OPEN' || d.status === 'UNDER_REVIEW').length
  const resolvedDisputes = disputes.filter(d => d.status === 'RESOLVED' || d.status === 'CLOSED').length

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile
          label="PROVIDERS"
          value={String(providerTotal)}
          detail={`${stats.pendingProviders} pending verification`}
          onClick={() => onNavigate('/admin/companies')}
          warning={stats.pendingProviders > 0}
        />
        <Tile
          label="ACTIVE SERVICES"
          value={String(activeServices)}
          detail={`${services.length} catalog total`}
          onClick={() => onNavigate('/admin/catalog')}
        />
        <Tile
          label="OPEN DISPUTES"
          value={String(openDisputes)}
          detail={`${resolvedDisputes} resolved`}
          onClick={() => onNavigate('/admin/disputes')}
          warning={openDisputes > 0}
        />
        <Tile
          label="TOTAL DISPUTES"
          value={String(disputes.length)}
          detail="All time"
          onClick={() => onNavigate('/admin/disputes')}
        />
      </div>

      <SurfaceCard className="mt-6 p-5">
        <h2 className="mb-3 sf-display text-base font-semibold">Quick actions</h2>
        <div className="flex flex-wrap gap-2.5">
          <ActionButton variant="stamp" onClick={() => onNavigate('/admin/companies')}>Review providers</ActionButton>
          <ActionButton variant="stub" onClick={() => onNavigate('/admin/disputes')}>Open disputes</ActionButton>
          <ActionButton variant="stub" onClick={() => onNavigate('/admin/catalog')}>Service catalog</ActionButton>
          <ActionButton variant="stub" onClick={() => onNavigate('/admin/requests')}>Requests &amp; Jobs</ActionButton>
        </div>
      </SurfaceCard>

      <section aria-labelledby="admin-stats-heading" className="mt-8">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="sf-mono text-xs font-medium text-text-secondary">PLATFORM ANALYTICS</p>
            <h2 id="admin-stats-heading" className="sf-display mt-1 text-xl font-bold text-foreground">
              Platform statistics
            </h2>
          </div>
          <span className="text-xs text-text-secondary">Derived from loaded provider, job, and review records</span>
        </div>

        <div className={`grid grid-cols-1 gap-4 ${stats.totalJobs !== null ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          <SurfaceCard className="p-5">
            <p className="sf-mono text-xs font-medium text-text-secondary">TOTAL PROVIDERS</p>
            <p className="sf-display sf-tabular mt-2 text-2xl font-bold text-foreground">
              {stats.totalProviders}
            </p>
            <p className="mt-1 text-xs text-text-secondary">Registered businesses &amp; individuals</p>
          </SurfaceCard>
          <SurfaceCard className="p-5">
            <p className="sf-mono text-xs font-medium text-text-secondary">PENDING APPROVAL</p>
            <p
              className={`sf-display sf-tabular mt-2 text-2xl font-bold ${
                stats.pendingProviders > 0 ? 'text-[var(--sf-warning)]' : 'text-foreground'
              }`}
            >
              {stats.pendingProviders}
            </p>
            <p className="mt-1 text-xs text-text-secondary">Awaiting verification review</p>
          </SurfaceCard>
          {stats.totalJobs !== null && (
            <SurfaceCard className="p-5">
              <p className="sf-mono text-xs font-medium text-text-secondary">TOTAL JOBS</p>
              <p className="sf-display sf-tabular mt-2 text-2xl font-bold text-foreground">
                {stats.totalJobs}
              </p>
              <p className="mt-1 text-xs text-text-secondary">Across all providers</p>
            </SurfaceCard>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard
            title="Providers by status"
            subtitle="Verification status across loaded providers"
            isEmpty={providers.length === 0}
            emptyMessage="No providers registered yet."
          >
            <DonutChart
              segments={stats.statusSegments}
              total={providers.length}
              totalLabel="Providers"
              ariaLabel="Providers grouped by verification status"
            />
          </ChartCard>

          <ChartCard
            title="New providers by month"
            subtitle="Monthly provider registrations from account creation dates"
            isEmpty={!stats.newProvidersByMonth.hasData}
            emptyMessage="No provider registration dates available."
          >
            <VerticalBarChart
              data={stats.newProvidersByMonth.buckets}
              ariaLabel="New provider registrations per month"
            />
          </ChartCard>
        </div>

        <SurfaceCard className="mt-4 p-5">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="sf-display text-base font-semibold text-foreground">Top providers</h3>
              <p className="mt-0.5 text-xs text-text-secondary">
                {stats.topProviders.rankBy === 'jobs'
                  ? 'Ranked by completed jobs'
                  : stats.topProviders.rankBy === 'reviews'
                    ? 'Ranked by customer review count and rating'
                    : 'No completed jobs or customer reviews recorded yet'}
              </p>
            </div>
          </div>

          {stats.topProviders.items.length === 0 ? (
            <ChartEmptyState message="No completed jobs or customer reviews recorded across providers yet." />
          ) : (
            <ol className="divide-y divide-line">
              {stats.topProviders.items.map((provider, idx) => (
                <li key={provider.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="sf-mono sf-tabular w-6 shrink-0 text-xs font-semibold text-text-secondary">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{provider.name}</p>
                      <p className="text-xs text-text-secondary">
                        {provider.type === 'COMPANY' ? 'Company' : 'Individual'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    {provider.rating !== null && (
                      <span className="inline-flex items-center gap-1.5 text-text-secondary">
                        <StarRating rating={provider.rating} size={12} />
                        <span className="sf-tabular font-semibold text-foreground">
                          {provider.rating.toFixed(1)}
                        </span>
                        <span className="sf-tabular">({provider.reviewCount})</span>
                      </span>
                    )}
                    {stats.topProviders.rankBy === 'jobs' ? (
                      <span className="sf-tabular font-semibold text-foreground">
                        {provider.completedJobs} job{provider.completedJobs === 1 ? '' : 's'}
                      </span>
                    ) : (
                      <span className="sf-tabular font-semibold text-foreground">
                        {provider.reviewCount} review{provider.reviewCount === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </SurfaceCard>
      </section>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <SurfaceCard className="p-5">
          <p className="sf-mono text-xs text-text-secondary">VERIFICATION POLICY</p>
          <p className="mt-2 text-sm font-medium text-foreground">Manual provider approval</p>
          <p className="mt-1 text-xs text-text-secondary">New provider accounts must be verified before accepting client bookings.</p>
        </SurfaceCard>
        <SurfaceCard className="p-5">
          <p className="sf-mono text-xs text-text-secondary">OPERATING REGION</p>
          <p className="mt-2 text-sm font-medium text-foreground">Asia/Colombo · LKR</p>
          <p className="mt-1 text-xs text-text-secondary">Standard timezone and currency across quotes, schedules, and invoices.</p>
        </SurfaceCard>
        <SurfaceCard className="p-5">
          <p className="sf-mono text-xs text-text-secondary">DISPUTE SLA</p>
          <p className="mt-2 text-sm font-medium text-foreground">Admin mediation</p>
          <p className="mt-1 text-xs text-text-secondary">Disputes opened on completed jobs route directly to administrator review.</p>
        </SurfaceCard>
      </div>
    </>
  )
}

function Tile({
  label,
  value,
  detail,
  onClick,
  warning = false,
}: {
  label: string
  value: string
  detail?: string
  onClick: () => void
  warning?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="sf-card w-full p-5 text-left transition-colors hover:border-border-strong"
    >
      <p className="sf-mono text-xs font-medium text-text-secondary">{label}</p>
      <p className={`sf-display sf-tabular mt-2 text-2xl font-bold ${warning ? 'text-[var(--sf-warning)]' : 'text-foreground'}`}>
        {value}
      </p>
      {detail && <p className="mt-1 text-xs text-text-secondary">{detail}</p>}
    </button>
  )
}