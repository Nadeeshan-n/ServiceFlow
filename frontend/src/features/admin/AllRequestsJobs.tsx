import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ActionButton, EmptyState, FilterToolbar, SlideOverDrawer, SurfaceCard, Tabs, WorkflowStepper,
} from '../../components'
import { PageHeader, RecordStatus, Resource, dateTime, useResource } from '../../components/client-shared'
import { providerService } from '../../lib/provider-service'
import type { JobRow, RequestRow } from '../../types/provider'

const tabs = [
  { key: 'requests', label: 'Requests' },
  { key: 'jobs', label: 'Jobs' },
] as const
type Tab = typeof tabs[number]['key']

const REQUEST_STATUS = [
  { value: '', label: 'All statuses' },
  { value: 'NEW', label: 'New' },
  { value: 'UNDER_REVIEW', label: 'Under review' },
  { value: 'NEED_INFORMATION', label: 'Needs information' },
  { value: 'QUOTATION_SENT', label: 'Quotation sent' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

const JOB_STATUS = [
  { value: '', label: 'All statuses' },
  { value: 'JOB_CREATED', label: 'Job created' },
  { value: 'SCHEDULE_PROPOSED', label: 'Schedule proposed' },
  { value: 'SCHEDULE_CONFIRMED', label: 'Schedule confirmed' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

export default function AllRequestsJobs() {
  const [tab, setTab] = useState<Tab>('requests')
  return (
    <>
      <PageHeader
        eyebrow="PLATFORM GOVERNANCE"
        title="All requests & jobs"
        description="Platform-wide view of every service request and scheduled job."
      >
        <Link to="/admin/disputes" className="sf-link">Review disputes →</Link>
      </PageHeader>
      <Tabs label="Platform data" items={tabs} value={tab} onChange={setTab}>
        {tab === 'requests' && <RequestsView />}
        {tab === 'jobs' && <JobsView />}
      </Tabs>
    </>
  )
}

function RequestsView() {
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<RequestRow | null>(null)
  const data = useResource(
    () => providerService.adminListRequests(status || undefined),
    [status],
  )

  const items = data.data?.items ?? []
  const query = search.trim().toLowerCase()
  const filtered = query
    ? items.filter(r => `#${r.id} provider #${r.provider_id} client #${r.client_id} ${r.description} ${r.address}`.toLowerCase().includes(query))
    : items

  return (
    <>
      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchLabel="Search platform requests"
        searchPlaceholder="Search by request ID, provider/client ID, description, or address…"
        hasActiveFilters={Boolean(query || status)}
        onClear={() => {
          setSearch('')
          setStatus('')
        }}
        resultSummary={
          items.length > 0 ? (
            <span>
              Showing <strong className="sf-tabular text-foreground">{filtered.length}</strong> of{' '}
              <strong className="sf-tabular text-foreground">{items.length}</strong> requests
            </span>
          ) : undefined
        }
      >
        <select
          aria-label="Filter request status"
          className="sf-input min-h-10 w-full sm:w-48"
          value={status}
          onChange={e => setStatus(e.target.value)}
        >
          {REQUEST_STATUS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </FilterToolbar>

      <Resource {...data} retry={data.reload}>
        {filtered.length === 0 ? (
          <EmptyState title="No requests" description="No requests match these filters." />
        ) : (
          <div className="space-y-2.5">
            {filtered.map(r => (
              <RequestCard key={r.id} r={r} onInspect={() => setSelected(r)} />
            ))}
          </div>
        )}
      </Resource>

      <SlideOverDrawer
        open={selected !== null}
        size="md"
        subtitle="PLATFORM AUDIT"
        title={selected ? `Request #${selected.id}` : ''}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <RecordStatus status={selected.status} />
              <span className="sf-mono text-xs text-text-secondary">
                Provider #{selected.provider_id} · Client #{selected.client_id}
              </span>
            </div>
            <SurfaceCard className="space-y-2 p-4">
              <h3 className="sf-mono text-xs text-text-secondary">DESCRIPTION</h3>
              <p className="whitespace-pre-wrap text-sm">{selected.description}</p>
            </SurfaceCard>
            <SurfaceCard className="space-y-2 p-4 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Address</span>
                <span className="text-right">{selected.address}</span>
              </div>
              <div className="flex justify-between gap-2 border-t border-line pt-2">
                <span className="text-text-secondary">Preferred date</span>
                <span className="sf-tabular">{selected.preferred_date}{selected.preferred_time ? ` · ${selected.preferred_time.slice(0, 5)}` : ''}</span>
              </div>
              <div className="flex justify-between gap-2 border-t border-line pt-2">
                <span className="text-text-secondary">Created</span>
                <span className="sf-tabular">{dateTime(selected.created_at)}</span>
              </div>
            </SurfaceCard>
          </div>
        )}
      </SlideOverDrawer>
    </>
  )
}

function JobsView() {
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<JobRow | null>(null)
  const data = useResource(
    () => providerService.adminListJobs({ status: status || undefined }),
    [status],
  )

  const items = data.data?.items ?? []
  const query = search.trim().toLowerCase()
  const filtered = query
    ? items.filter(j => `job #${j.id} request #${j.request_id} provider #${j.provider_id} ${j.schedule_date ?? ''}`.toLowerCase().includes(query))
    : items

  return (
    <>
      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchLabel="Search platform jobs"
        searchPlaceholder="Search by job #, request #, provider #, or date…"
        hasActiveFilters={Boolean(query || status)}
        onClear={() => {
          setSearch('')
          setStatus('')
        }}
        resultSummary={
          items.length > 0 ? (
            <span>
              Showing <strong className="sf-tabular text-foreground">{filtered.length}</strong> of{' '}
              <strong className="sf-tabular text-foreground">{items.length}</strong> jobs
            </span>
          ) : undefined
        }
      >
        <select
          aria-label="Filter job status"
          className="sf-input min-h-10 w-full sm:w-48"
          value={status}
          onChange={e => setStatus(e.target.value)}
        >
          {JOB_STATUS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </FilterToolbar>

      <Resource {...data} retry={data.reload}>
        {filtered.length === 0 ? (
          <EmptyState title="No jobs" description="No jobs match these filters." />
        ) : (
          <div className="space-y-2.5">
            {filtered.map(j => (
              <JobCard key={j.id} j={j} onInspect={() => setSelected(j)} />
            ))}
          </div>
        )}
      </Resource>

      <SlideOverDrawer
        open={selected !== null}
        size="md"
        subtitle="PLATFORM AUDIT"
        title={selected ? `Job #${selected.id}` : ''}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <RecordStatus status={selected.status} />
              <span className="sf-mono text-xs text-text-secondary">
                Request #{selected.request_id} · Provider #{selected.provider_id}
              </span>
            </div>
            <WorkflowStepper status={selected.status} />
            <SurfaceCard className="space-y-2 p-4 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Schedule</span>
                <span className="sf-tabular">
                  {selected.schedule_date
                    ? `${selected.schedule_date}${selected.schedule_time ? ` · ${selected.schedule_time.slice(0, 5)}` : ''}`
                    : 'Not scheduled'}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-t border-line pt-2">
                <span className="text-text-secondary">Assignee</span>
                <span>{selected.assigned_user_id ? `Employee #${selected.assigned_user_id}` : 'Unassigned'}</span>
              </div>
              <div className="flex justify-between gap-2 border-t border-line pt-2">
                <span className="text-text-secondary">Created</span>
                <span className="sf-tabular">{dateTime(selected.created_at)}</span>
              </div>
              {selected.completed_at && (
                <div className="flex justify-between gap-2 border-t border-line pt-2">
                  <span className="text-text-secondary">Completed</span>
                  <span className="sf-tabular">{dateTime(selected.completed_at)}</span>
                </div>
              )}
              {selected.cancellation_reason && (
                <div className="border-t border-line pt-2 text-[var(--sf-error)]">
                  Cancelled: {selected.cancellation_reason}
                </div>
              )}
            </SurfaceCard>
          </div>
        )}
      </SlideOverDrawer>
    </>
  )
}

function RequestCard({ r, onInspect }: { r: RequestRow; onInspect: () => void }) {
  return (
    <SurfaceCard className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="sf-mono text-xs text-text-secondary">Request #{r.id}</span>
          <RecordStatus status={r.status} />
        </div>
        <p className="line-clamp-1 text-sm font-medium">{r.description}</p>
        <p className="text-xs text-text-secondary">
          Provider #{r.provider_id} · Client #{r.client_id} · {r.address} · Preferred {r.preferred_date}
        </p>
      </div>
      <ActionButton variant="stub" size="small" onClick={onInspect}>Inspect</ActionButton>
    </SurfaceCard>
  )
}

function JobCard({ j, onInspect }: { j: JobRow; onInspect: () => void }) {
  return (
    <SurfaceCard className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="sf-mono text-xs text-text-secondary">Job #{j.id} · Request #{j.request_id}</span>
          <RecordStatus status={j.status} />
        </div>
        <p className="text-sm font-medium">
          {j.schedule_date
            ? `Scheduled ${j.schedule_date}${j.schedule_time ? ` · ${j.schedule_time.slice(0, 5)}` : ''}`
            : 'Not scheduled'}{' '}
          <span className="font-normal text-text-secondary">· {j.schedule_status.replaceAll('_', ' ').toLowerCase()}</span>
        </p>
        <p className="text-xs text-text-secondary">
          Provider #{j.provider_id}
          {j.assigned_user_id ? ` · Employee #${j.assigned_user_id}` : ' · Unassigned'}
          {' · Created '}{dateTime(j.created_at)}
        </p>
      </div>
      <ActionButton variant="stub" size="small" onClick={onInspect}>Inspect</ActionButton>
    </SurfaceCard>
  )
}