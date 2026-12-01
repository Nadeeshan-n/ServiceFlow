import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Building2, Download, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react'
import { EmptyState, Skeleton, StarRating, SurfaceCard, Tabs } from '../../components'
import { RatingsBreakdownView } from '../../components/StatsCharts'
import { money, PageHeader, Resource, useResource } from '../../components/client-shared'
import { clientFeedback, type Review } from '../../lib/client-feedback'
import { clientService } from '../../lib/client-service'
import { demoMode } from '../../lib/api'
import { computeRatingsBreakdown, formatMemberSince } from '../../lib/stats'
import { PublicFeedback } from './PublicFeedback'
export { NewRequestPage } from './RequestForm'

export function CompanyPage() {
  const { id = '' } = useParams()
  const resource = useResource(() => clientService.company(id), [id])
  const reviewsResource = useResource(
    () => clientFeedback.publicReviews(id).catch(() => [] as Review[]),
    [id],
  )
  const company = resource.data
  const [tab, setTab] = useState<'services' | 'reviews' | 'about'>('services')

  const reviews = reviewsResource.data ?? []
  const ratingsBreakdown = computeRatingsBreakdown(reviews.map(r => r.rating))
  const memberSince = formatMemberSince(company?.created_at)
  const approvalRate =
    company?.quotation_approval_rate != null && Number.isFinite(company.quotation_approval_rate)
      ? Math.round(company.quotation_approval_rate * 100)
      : null

  return (
    <Resource {...resource} retry={resource.reload}>
      {company && (
        <>
          <Link to="/companies" className="sf-link mb-5 inline-block text-sm">
            ← All companies
          </Link>
          <PageHeader eyebrow={company.category} title={company.name} description={company.description}>
            <span className="inline-flex items-center gap-1.5 rounded-docket border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary">
              <ShieldCheck size={15} className="text-[var(--sf-success)]" aria-hidden="true" />
              Verified provider
            </span>
          </PageHeader>

          <SurfaceCard className="mb-7 p-5" aria-label="Provider statistics">
            <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-center">
              <div className="grid grid-cols-2 gap-4 sm:flex sm:flex-wrap sm:gap-8">
                <div>
                  <p className="sf-mono text-xs text-text-secondary">RATING</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="sf-display sf-tabular text-2xl font-bold text-foreground">
                      {company.rating != null ? company.rating.toFixed(1) : 'New'}
                    </span>
                    {company.rating != null && <StarRating rating={company.rating} size={14} />}
                  </div>
                  <p className="sf-tabular mt-0.5 text-xs text-text-secondary">
                    {company.review_count ?? 0} review{(company.review_count ?? 0) === 1 ? '' : 's'}
                  </p>
                </div>

                {company.completed_jobs != null && (
                  <div>
                    <p className="sf-mono text-xs text-text-secondary">JOBS COMPLETED</p>
                    <p className="sf-display sf-tabular mt-1.5 text-2xl font-bold text-foreground">
                      {company.completed_jobs}
                    </p>
                    <p className="mt-0.5 text-xs text-text-secondary">Verified completions</p>
                  </div>
                )}

                {approvalRate != null && (
                  <div>
                    <p className="sf-mono text-xs text-text-secondary">QUOTATION APPROVAL</p>
                    <p className="sf-display sf-tabular mt-1.5 text-2xl font-bold text-foreground">
                      {approvalRate}%
                    </p>
                    <p className="mt-0.5 text-xs text-text-secondary">Client acceptance rate</p>
                  </div>
                )}

                {memberSince && (
                  <div>
                    <p className="sf-mono text-xs text-text-secondary">MEMBER SINCE</p>
                    <p className="sf-display sf-tabular mt-1.5 text-2xl font-bold text-foreground">
                      {memberSince}
                    </p>
                    <p className="mt-0.5 text-xs text-text-secondary">On ServiceFlow</p>
                  </div>
                )}
              </div>

              <div className="border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0">
                <p className="sf-mono mb-2.5 text-xs text-text-secondary">RATINGS BREAKDOWN</p>
                {reviewsResource.loading ? (
                  <Skeleton rows={2} />
                ) : (
                  <RatingsBreakdownView breakdown={ratingsBreakdown} compact />
                )}
              </div>
            </div>
          </SurfaceCard>

          <div className="grid items-start gap-7 lg:grid-cols-[1.5fr_1fr]">
            <div>
              <Tabs
                label="Company profile sections"
                items={[
                  { key: 'services', label: 'Services' },
                  { key: 'reviews', label: `Reviews (${company.review_count ?? 0})` },
                  { key: 'about', label: 'Details & Coverage' },
                ]}
                value={tab}
                onChange={setTab}
              >
                {tab === 'services' && (
                  <SurfaceCard className="p-6">
                    <h2 className="sf-display mb-4 text-xl font-semibold">Available services</h2>
                    {company.offerings
                      .filter(offering => offering.active)
                      .map(offering => (
                        <div
                          key={offering.id}
                          className="flex flex-wrap items-center justify-between gap-4 border-t border-line py-4 first:border-0 first:pt-0"
                        >
                          <div>
                            <h3 className="font-semibold text-foreground">{offering.name}</h3>
                            <p className="sf-tabular mt-1 text-sm text-text-secondary">
                              Starting from {money(offering.starting_price)}
                            </p>
                          </div>
                          <Link
                            className="sf-primary-link"
                            to={`/companies/${encodeURIComponent(id)}/request?service=${encodeURIComponent(offering.id)}`}
                          >
                            Request service →
                          </Link>
                        </div>
                      ))}
                    {!company.offerings.some(offering => offering.active) && (
                      <EmptyState
                        title="No active services yet"
                        description="This provider has not published any services. Ask the provider manager to add an active offering before sending a request."
                      />
                    )}
                  </SurfaceCard>
                )}

                {tab === 'reviews' && <PublicFeedback companyId={id} />}

                {tab === 'about' && (
                  <SurfaceCard className="space-y-4 p-6">
                    <h2 className="sf-display text-xl font-semibold">Coverage & experience</h2>
                    <div className="space-y-2 text-sm text-text-secondary">
                      <p className="flex items-center gap-2 text-foreground">
                        <MapPin size={15} aria-hidden="true" /> {company.location}
                      </p>
                      {company.completed_jobs !== undefined && (
                        <p className="sf-tabular font-semibold text-foreground">
                          {company.completed_jobs} completed {demoMode ? 'sample ' : ''}job(s)
                        </p>
                      )}
                    </div>
                    <div>
                      <h3 className="mb-2 text-sm font-semibold text-foreground">Focus areas</h3>
                      <ul className="list-inside list-disc space-y-1 text-sm text-text-secondary">
                        {(company.focus_areas || [company.category]).map(area => (
                          <li key={area}>{area}</li>
                        ))}
                      </ul>
                    </div>
                  </SurfaceCard>
                )}
              </Tabs>
            </div>

            <aside className="space-y-5 lg:sticky lg:top-24">
              <SurfaceCard className="space-y-4 p-6">
                <div className="flex items-center gap-3 border-b border-line pb-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-docket bg-graphite text-white">
                    <Building2 size={20} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="sf-display truncate text-base font-semibold">{company.name}</h2>
                    {company.rating !== null && company.rating !== undefined && (
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-text-secondary">
                        <StarRating rating={company.rating} size={13} />
                        <span className="sf-tabular font-semibold text-foreground">{company.rating.toFixed(1)}</span>
                        <span>({company.review_count || 0})</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5 text-sm">
                  <p className="flex items-center gap-2 text-text-secondary">
                    <MapPin size={15} aria-hidden="true" /> {company.location}
                  </p>
                  <a className="sf-link flex items-center gap-2" href={`tel:${company.phone.replace(/[^+\d]/g, '')}`}>
                    <Phone size={14} aria-hidden="true" /> {company.phone}
                  </a>
                  <a className="sf-link flex items-center gap-2 break-all" href={`mailto:${company.email}`}>
                    <Mail size={14} aria-hidden="true" /> {company.email}
                  </a>
                </div>

                {company.offerings.some(o => o.active) && (
                  <Link className="sf-primary-link w-full" to={`/companies/${encodeURIComponent(id)}/request`}>
                    Send service request →
                  </Link>
                )}
              </SurfaceCard>

              <SurfaceCard className="p-6">
                <h2 className="sf-display mb-3 text-base font-semibold">Public policies</h2>
                {(company.policies || []).length ? (
                  <ul className="space-y-3">
                    {company.policies!.map(policy => (
                      <li key={policy.id} className="flex items-start justify-between gap-2 border-t border-line pt-3 text-sm first:border-0 first:pt-0">
                        <div>
                          <p className="font-medium text-foreground">{policy.title}</p>
                          <p className="text-xs text-text-secondary">{policy.policy_type}</p>
                        </div>
                        {!demoMode && (
                          <button
                            type="button"
                            className="sf-link inline-flex shrink-0 items-center gap-1 text-xs"
                            onClick={() => void clientService.downloadPolicy(id, policy.id, policy.title)}
                          >
                            <Download size={13} aria-hidden="true" /> PDF
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-text-secondary">This company has not published a public policy yet.</p>
                )}
              </SurfaceCard>
            </aside>
          </div>
        </>
      )}
    </Resource>
  )
}
