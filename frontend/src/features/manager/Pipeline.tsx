import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ActionButton, EmptyState, SlideOverDrawer, SurfaceCard, WorkflowStepper } from '../../components'
import { PageHeader, RecordStatus, Resource, dateTime, useResource } from '../../components/client-shared'
import { LocationMap } from '../../components/LocationMap'
import { providerService } from '../../lib/provider-service'
import type { JobRow, RequestRow } from '../../types/provider'

type Column = {
  key: string
  label: string
  cards: Card[]
}

type Card =
  | { kind: 'request'; id: number; label: string; status: string; sub: string; raw: RequestRow }
  | { kind: 'job'; id: number; label: string; status: string; sub: string; raw: JobRow }

export default function Pipeline() {
  const navigate = useNavigate()
  const [selected, setSelected] = useState<Card | null>(null)
  const data = useResource(async () => {
    const [requests, jobs] = await Promise.all([
      providerService.listIncomingRequests(),
      providerService.listJobs(),
    ])
    return { requests: requests.items, jobs: jobs.items }
  })

  return (
    <>
      <PageHeader
        eyebrow="PROVIDER OPERATIONS"
        title="Pipeline"
        description="Track every service request and active job across each operational stage."
      />
      <Resource {...data} retry={data.reload}>
        {data.data && (
          <Board
            requests={data.data.requests}
            jobs={data.data.jobs}
            onSelect={setSelected}
          />
        )}
      </Resource>

      <SlideOverDrawer
        open={selected !== null}
        size="md"
        subtitle={selected?.kind === 'request' ? 'SERVICE REQUEST' : 'ACTIVE JOB'}
        title={selected?.label ?? ''}
        onClose={() => setSelected(null)}
        footer={
          selected && (
            <>
              <ActionButton variant="stub" onClick={() => setSelected(null)}>
                Close
              </ActionButton>
              {selected.kind === 'request' ? (
                <>
                  <Link
                    to={`/manager/quotations/${selected.id}`}
                    className="sf-action sf-stamp inline-flex min-h-10 items-center justify-center rounded-docket px-4 text-sm font-semibold whitespace-nowrap"
                  >
                    Build / view quotation
                  </Link>
                  <ActionButton variant="secondary" onClick={() => navigate('/manager/requests')}>
                    Open in Requests
                  </ActionButton>
                </>
              ) : (
                <ActionButton variant="stamp" onClick={() => navigate('/manager/jobs')}>
                  Manage in Jobs
                </ActionButton>
              )}
            </>
          )
        }
      >
        {selected?.kind === 'request' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <RecordStatus status={selected.raw.status} />
              <span className="sf-mono text-xs text-text-secondary">
                Preferred {selected.raw.preferred_date}
                {selected.raw.preferred_time ? ` · ${selected.raw.preferred_time.slice(0, 5)}` : ''}
              </span>
            </div>
            <SurfaceCard className="space-y-2 p-4">
              <h3 className="sf-mono text-xs text-text-secondary">DESCRIPTION</h3>
              <p className="whitespace-pre-wrap text-sm">{selected.raw.description}</p>
            </SurfaceCard>
            <SurfaceCard className="space-y-2 p-4">
              <h3 className="sf-mono text-xs text-text-secondary">SERVICE LOCATION</h3>
              <p className="text-sm">{selected.raw.address}</p>
              <LocationMap latitude={selected.raw.latitude} longitude={selected.raw.longitude} />
            </SurfaceCard>
            <p className="text-xs text-text-secondary">Created {dateTime(selected.raw.created_at)}</p>
          </div>
        )}

        {selected?.kind === 'job' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <RecordStatus status={selected.raw.status} />
              <span className="sf-mono text-xs text-text-secondary">Request #{selected.raw.request_id}</span>
            </div>
            <WorkflowStepper status={selected.raw.status} />
            <SurfaceCard className="space-y-2 p-4 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-text-secondary">Appointment</span>
                <strong className="sf-tabular">
                  {selected.raw.schedule_date
                    ? `${selected.raw.schedule_date}${selected.raw.schedule_time ? ` · ${selected.raw.schedule_time.slice(0, 5)}` : ''}`
                    : 'Not scheduled'}
                </strong>
              </div>
              <div className="flex justify-between gap-3 border-t border-line pt-2">
                <span className="text-text-secondary">Schedule status</span>
                <span>{selected.raw.schedule_status.replaceAll('_', ' ').toLowerCase()}</span>
              </div>
              <div className="flex justify-between gap-3 border-t border-line pt-2">
                <span className="text-text-secondary">Assignee</span>
                <span>{selected.raw.assigned_user_id ? `Employee #${selected.raw.assigned_user_id}` : 'Unassigned'}</span>
              </div>
            </SurfaceCard>
          </div>
        )}
      </SlideOverDrawer>
    </>
  )
}

function Board({
  requests,
  jobs,
  onSelect,
}: {
  requests: RequestRow[]
  jobs: JobRow[]
  onSelect: (card: Card) => void
}) {
  const reqCard = (r: RequestRow): Card => ({
    kind: 'request',
    id: r.id,
    status: r.status,
    label: `Request #${r.id}`,
    sub: r.description.slice(0, 72) + (r.description.length > 72 ? '…' : ''),
    raw: r,
  })
  const jobCard = (j: JobRow): Card => ({
    kind: 'job',
    id: j.id,
    status: j.status,
    label: `Job #${j.id}`,
    sub: j.schedule_date
      ? `${j.schedule_date}${j.schedule_time ? ` · ${j.schedule_time.slice(0, 5)}` : ''}`
      : 'Not scheduled yet',
    raw: j,
  })

  const columns: Column[] = [
    { key: 'NEW', label: 'New', cards: requests.filter(r => r.status === 'NEW').map(reqCard) },
    { key: 'UNDER_REVIEW', label: 'Under review', cards: requests.filter(r => r.status === 'UNDER_REVIEW').map(reqCard) },
    { key: 'NEED_INFO', label: 'Needs info', cards: requests.filter(r => r.status === 'NEED_INFORMATION').map(reqCard) },
    { key: 'QUOTED', label: 'Quotation sent', cards: requests.filter(r => r.status === 'QUOTATION_SENT').map(reqCard) },
    { key: 'JOB_CREATED', label: 'Accepted', cards: jobs.filter(j => j.status === 'JOB_CREATED').map(jobCard) },
    { key: 'SCHEDULED', label: 'Scheduled', cards: jobs.filter(j => ['SCHEDULE_PROPOSED', 'SCHEDULE_CONFIRMED'].includes(j.status)).map(jobCard) },
    { key: 'IN_PROGRESS', label: 'In progress', cards: jobs.filter(j => j.status === 'IN_PROGRESS').map(jobCard) },
    { key: 'COMPLETED', label: 'Completed', cards: jobs.filter(j => j.status === 'COMPLETED').map(jobCard) },
  ]

  const totalCards = columns.reduce((s, c) => s + c.cards.length, 0)
  if (totalCards === 0) {
    return (
      <EmptyState
        title="Pipeline is empty"
        description="Requests and jobs will appear here as they move through the workflow."
      />
    )
  }

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex min-w-max gap-3">
        {columns.map(col => (
          <SurfaceCard key={col.key} className="w-72 shrink-0 space-y-2.5 bg-paper p-3">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <h2 className="sf-mono text-xs font-semibold text-foreground">{col.label}</h2>
              <span className="sf-mono sf-tabular text-xs text-text-secondary">{col.cards.length}</span>
            </div>
            {col.cards.length === 0 ? (
              <p className="py-5 text-center text-xs text-text-secondary">Empty</p>
            ) : (
              <div className="space-y-2">
                {col.cards.map(c => (
                  <button
                    key={`${c.kind}-${c.id}`}
                    type="button"
                    onClick={() => onSelect(c)}
                    className="w-full rounded-docket border border-border bg-surface p-3 text-left transition-colors hover:border-border-strong"
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="sf-mono text-xs text-text-secondary">{c.label}</span>
                    </div>
                    <p className="line-clamp-2 text-sm font-medium text-foreground">{c.sub}</p>
                    <div className="mt-2.5">
                      <RecordStatus status={c.status} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </SurfaceCard>
        ))}
      </div>
    </div>
  )
}