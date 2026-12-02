import { useState, type FormEvent } from 'react'
import { CalendarDays, List } from 'lucide-react'
import {
  ActionButton, EmptyState, FilterToolbar, SelectField, SlideOverDrawer,
  SurfaceCard, Tabs, TextField, WorkflowStepper,
} from '../../components'
import { Notice, PageHeader, RecordStatus, Resource, useResource } from '../../components/client-shared'
import { providerService } from '../../lib/provider-service'
import { clientService } from '../../lib/client-service'
import type { EmployeeRow, JobRow } from '../../types/provider'

type ViewMode = 'list' | 'schedule'

const jobTabs = [
  { key: 'all', label: 'All jobs' },
  { key: 'active', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
] as const
type JobTab = typeof jobTabs[number]['key']

const jobStatusFilter: Record<JobTab, string | undefined> = {
  all: undefined,
  active: 'IN_PROGRESS',
  completed: 'COMPLETED',
  cancelled: 'CANCELLED',
}

const scheduleTabs = [
  { key: 'needs', label: 'Needs scheduling' },
  { key: 'pending', label: 'Awaiting client' },
  { key: 'confirmed', label: 'Confirmed' },
] as const
type ScheduleTab = typeof scheduleTabs[number]['key']

const scheduleStatusMap: Record<ScheduleTab, string> = {
  needs: 'NOT_PROPOSED',
  pending: 'PENDING',
  confirmed: 'CONFIRMED',
}

export function JobsWorkspace({ defaultMode = 'list' }: { defaultMode?: ViewMode }) {
  const [mode, setMode] = useState<ViewMode>(defaultMode)
  const [jobTab, setJobTab] = useState<JobTab>('all')
  const [scheduleTab, setScheduleTab] = useState<ScheduleTab>('needs')
  const [search, setSearch] = useState('')
  const [openJobId, setOpenJobId] = useState<number | null>(null)

  const jobs = useResource(
    () =>
      mode === 'list'
        ? providerService.listJobs(jobStatusFilter[jobTab] ? { status: jobStatusFilter[jobTab] } : undefined)
        : providerService.listJobs({ schedule_status: scheduleStatusMap[scheduleTab] }),
    [mode, jobTab, scheduleTab],
  )
  const employees = useResource((): Promise<EmployeeRow[]> =>
    providerService.listEmployees().catch(() => [] as EmployeeRow[]),
  )

  const rows = jobs.data?.items ?? []
  const query = search.trim().toLowerCase()
  const filtered = query
    ? rows.filter(j => {
        const assignee = j.assigned_user_id
          ? employees.data?.find(e => e.id === j.assigned_user_id)?.name ?? ''
          : ''
        return `job #${j.id} request #${j.request_id} ${j.schedule_date ?? ''} ${assignee}`
          .toLowerCase()
          .includes(query)
      })
    : rows

  return (
    <>
      <PageHeader
        eyebrow="PROVIDER OPERATIONS"
        title={mode === 'list' ? 'Jobs' : 'Schedule'}
        description={
          mode === 'list'
            ? 'Manage jobs created from approved quotations, assign technicians, and track progress.'
            : 'Propose appointment windows and assign staff for confirmed fieldwork.'
        }
      >
        <div
          role="group"
          aria-label="Workspace view"
          className="inline-flex rounded-docket border border-border bg-surface p-1"
        >
          <button
            type="button"
            onClick={() => setMode('list')}
            aria-pressed={mode === 'list'}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-docket px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
              mode === 'list' ? 'bg-signal text-ink' : 'text-text-secondary hover:text-foreground'
            }`}
          >
            <List size={14} aria-hidden="true" />
            All Jobs
          </button>
          <button
            type="button"
            onClick={() => setMode('schedule')}
            aria-pressed={mode === 'schedule'}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-docket px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
              mode === 'schedule' ? 'bg-signal text-ink' : 'text-text-secondary hover:text-foreground'
            }`}
          >
            <CalendarDays size={14} aria-hidden="true" />
            Schedule
          </button>
        </div>
      </PageHeader>

      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchLabel="Search jobs"
        searchPlaceholder="Search by job #, request #, date, or assignee…"
        hasActiveFilters={Boolean(query)}
        onClear={() => setSearch('')}
        resultSummary={
          rows.length > 0 ? (
            <span>
              Showing <strong className="sf-tabular text-foreground">{filtered.length}</strong> of{' '}
              <strong className="sf-tabular text-foreground">{rows.length}</strong> jobs
            </span>
          ) : undefined
        }
      />

      {mode === 'list' ? (
        <Tabs label="Job views" items={jobTabs} value={jobTab} onChange={setJobTab}>
          <JobsList
            jobs={jobs}
            filtered={filtered}
            employees={employees.data ?? []}
            emptyTitle={query ? 'No matching jobs' : 'No jobs here'}
            emptyDescription={
              query
                ? 'Try a different search term.'
                : jobTab === 'all'
                  ? 'Approved quotations become jobs automatically.'
                  : jobTab === 'active'
                    ? 'No jobs currently in progress.'
                    : jobTab === 'completed'
                      ? 'No completed jobs yet.'
                      : 'No cancelled jobs.'
            }
            onManage={setOpenJobId}
          />
        </Tabs>
      ) : (
        <Tabs label="Schedule views" items={scheduleTabs} value={scheduleTab} onChange={setScheduleTab}>
          <JobsList
            jobs={jobs}
            filtered={filtered}
            employees={employees.data ?? []}
            emptyTitle={query ? 'No matching jobs' : 'Nothing here'}
            emptyDescription={
              query
                ? 'Try a different search term.'
                : scheduleTab === 'needs'
                  ? 'All jobs have proposed schedules.'
                  : scheduleTab === 'pending'
                    ? 'No schedules awaiting client confirmation.'
                    : 'No confirmed appointments yet.'
            }
            onManage={setOpenJobId}
          />
        </Tabs>
      )}

      <SlideOverDrawer
        open={openJobId !== null}
        size="md"
        subtitle="JOB OPERATIONS"
        title={`Job #${openJobId ?? ''}`}
        onClose={() => setOpenJobId(null)}
      >
        {openJobId !== null && (
          <JobDrawerContent
            jobId={openJobId}
            employees={employees.data ?? []}
            onChanged={() => {
              jobs.reload()
              employees.reload()
            }}
            onClose={() => setOpenJobId(null)}
          />
        )}
      </SlideOverDrawer>
    </>
  )
}

function JobsList({
  jobs,
  filtered,
  employees,
  emptyTitle,
  emptyDescription,
  onManage,
}: {
  jobs: ReturnType<typeof useResource>
  filtered: JobRow[]
  employees: EmployeeRow[]
  emptyTitle: string
  emptyDescription: string
  onManage: (id: number) => void
}) {
  return (
    <Resource {...jobs} retry={jobs.reload}>
      {filtered.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="space-y-3">
          {filtered.map((j: JobRow) => (
            <SurfaceCard key={j.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="sf-mono text-xs text-text-secondary">Job #{j.id}</span>
                  <RecordStatus status={j.status} />
                </div>
                <p className="mt-1.5 text-sm font-medium text-foreground">
                  Request #{j.request_id}
                  {j.schedule_date && (
                    <span className="sf-tabular">
                      {' '}
                      · {j.schedule_date} {j.schedule_time?.slice(0, 5) ?? ''}
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {j.assigned_user_id
                    ? `Assigned to ${employees.find(e => e.id === j.assigned_user_id)?.name ?? `employee #${j.assigned_user_id}`}`
                    : 'Not assigned yet'}
                </p>
              </div>
              <ActionButton variant="stub" size="small" onClick={() => onManage(j.id)}>
                Manage
              </ActionButton>
            </SurfaceCard>
          ))}
        </div>
      )}
    </Resource>
  )
}

function JobDrawerContent({
  jobId,
  employees,
  onChanged,
  onClose,
}: {
  jobId: number
  employees: EmployeeRow[]
  onChanged: () => void
  onClose: () => void
}) {
  const job = useResource(() => providerService.getJob(jobId), [jobId])
  const me = useResource(() => clientService.me().catch(() => null))
  const [pending, setPending] = useState<'assign' | 'schedule' | 'cancel' | 'start' | 'complete' | null>(null)
  const [error, setError] = useState('')
  const [employeeId, setEmployeeId] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('09:00')
  const [cancelReason, setCancelReason] = useState('')
  const [confirmingComplete, setConfirmingComplete] = useState(false)

  async function assign() {
    if (!employeeId) return
    setPending('assign'); setError('')
    try {
      await providerService.assignEmployee(jobId, Number(employeeId))
      setEmployeeId(''); job.reload(); onChanged()
    } catch (c) { setError((c as Error).message) } finally { setPending(null) }
  }

  async function propose(e: FormEvent) {
    e.preventDefault()
    if (!date || !time) return
    setPending('schedule'); setError('')
    try {
      await providerService.proposeSchedule(jobId, date, `${time}:00`)
      job.reload(); onChanged()
    } catch (c) { setError((c as Error).message) } finally { setPending(null) }
  }

  async function cancel() {
    if (!cancelReason.trim()) return
    setPending('cancel'); setError('')
    try {
      await providerService.cancelJob(jobId, cancelReason.trim())
      job.reload(); onChanged()
    } catch (c) { setError((c as Error).message) } finally { setPending(null) }
  }

  async function start() {
    setPending('start'); setError('')
    try {
      await providerService.startJob(jobId)
      job.reload(); onChanged()
    } catch (c) { setError((c as Error).message) } finally { setPending(null) }
  }

  async function complete() {
    setPending('complete'); setError('')
    try {
      await providerService.completeJob(jobId)
      setConfirmingComplete(false)
      job.reload(); onChanged()
    } catch (c) { setError((c as Error).message) } finally { setPending(null) }
  }

  return (
    <Resource {...job} retry={job.reload}>
      {job.data && (() => {
        const isReassign = !!job.data.assigned_user_id
        const assignedUserId = job.data.assigned_user_id
        const isSelfAssigned = !!me.data && assignedUserId === Number(me.data.id)
        const assignedName = assignedUserId
          ? isSelfAssigned
            ? 'you'
            : employees.find(e => e.id === assignedUserId)?.name ?? `employee #${assignedUserId}`
          : null
        const canAssign = employees.length > 0 && ['JOB_CREATED', 'SCHEDULE_PROPOSED'].includes(job.data.status)
        const canSchedule = job.data.schedule_status === 'NOT_PROPOSED' && job.data.status === 'JOB_CREATED'
        const canCancel = ['JOB_CREATED', 'SCHEDULE_PROPOSED', 'SCHEDULE_CONFIRMED'].includes(job.data.status)

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <RecordStatus status={job.data.status} />
              <span className="sf-mono text-xs text-text-secondary">
                Schedule: {job.data.schedule_status.replaceAll('_', ' ').toLowerCase()}
              </span>
            </div>

            <WorkflowStepper status={job.data.status} />

            <SurfaceCard className="space-y-2 bg-paper p-4 text-sm">
              {job.data.schedule_date && (
                <p>
                  Appointment:{' '}
                  <strong className="sf-tabular">
                    {job.data.schedule_date} at {job.data.schedule_time?.slice(0, 5)}
                  </strong>
                </p>
              )}
              <p className="text-text-secondary">
                {assignedName ? `Assigned to ${assignedName}` : 'No employee assigned'}
              </p>
            </SurfaceCard>

            {error && <Notice error>{error}</Notice>}

            {job.data.schedule_status === 'PENDING' && (
              <Notice>Schedule proposed — waiting for the client to approve.</Notice>
            )}
            {job.data.schedule_status === 'CONFIRMED' && job.data.status === 'SCHEDULE_CONFIRMED' && (
              <Notice>
                {isSelfAssigned
                  ? 'Schedule confirmed. You can start the job on the scheduled date.'
                  : 'Schedule confirmed. The employee can start the job on the scheduled date.'}
              </Notice>
            )}
            {job.data.status === 'IN_PROGRESS' && (
              <Notice>Job in progress — {isSelfAssigned ? 'mark it complete when the work is done.' : 'the assigned worker completes it when the work is done.'}</Notice>
            )}

            {canAssign && (
              <SurfaceCard className="space-y-3 p-4">
                <h3 className="font-semibold">{isReassign ? 'Reassign employee' : 'Assign employee'}</h3>
                {isReassign && (
                  <Notice>Changing the employee may reset the proposed schedule. The backend will validate.</Notice>
                )}
                <SelectField label="Employee" value={employeeId} onChange={e => setEmployeeId(e.target.value)}>
                  <option value="">— {isReassign ? 'Pick a new employee' : 'Select'} —</option>
                  {employees.filter(e => e.status === 'ACTIVE').map(e => (
                    <option key={e.id} value={e.id}>{e.name}</option>
                  ))}
                </SelectField>
                <div className="flex justify-end">
                  <ActionButton variant="stamp" onClick={assign} disabled={!employeeId || pending === 'assign'}>
                    {pending === 'assign' ? 'Assigning…' : isReassign ? 'Reassign' : 'Assign'}
                  </ActionButton>
                </div>
              </SurfaceCard>
            )}

            {canSchedule && (
              <SurfaceCard className="space-y-3 p-4">
                <h3 className="font-semibold">Propose schedule</h3>
                <form onSubmit={propose} className="space-y-3">
                  <TextField label="Date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
                  <TextField label="Time" type="time" value={time} onChange={e => setTime(e.target.value)} required />
                  <div className="flex justify-end">
                    <ActionButton type="submit" variant="stamp" disabled={!date || !time || pending === 'schedule'}>
                      {pending === 'schedule' ? 'Proposing…' : 'Propose schedule'}
                    </ActionButton>
                  </div>
                </form>
              </SurfaceCard>
            )}

            {isSelfAssigned && job.data.status === 'SCHEDULE_CONFIRMED' && (
              <SurfaceCard className="space-y-3 p-4">
                <h3 className="font-semibold">Start this job</h3>
                <p className="text-sm text-text-secondary">
                  This job is assigned to you. Start it when the work begins — the client is notified.
                </p>
                <div className="flex justify-end">
                  <ActionButton variant="stamp" onClick={start} disabled={pending === 'start'}>
                    {pending === 'start' ? 'Starting…' : 'Start job'}
                  </ActionButton>
                </div>
              </SurfaceCard>
            )}

            {isSelfAssigned && job.data.status === 'IN_PROGRESS' && (
              <SurfaceCard className="space-y-3 p-4">
                <h3 className="font-semibold">Complete this job</h3>
                <p className="text-sm text-text-secondary">
                  Completing the job generates the client's invoice automatically.
                </p>
                {confirmingComplete ? (
                  <div className="flex flex-wrap justify-end gap-2">
                    <ActionButton onClick={() => setConfirmingComplete(false)} disabled={pending === 'complete'}>
                      Keep working
                    </ActionButton>
                    <ActionButton variant="stamp" onClick={complete} disabled={pending === 'complete'}>
                      {pending === 'complete' ? 'Completing…' : 'Confirm completion'}
                    </ActionButton>
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <ActionButton variant="stamp" onClick={() => setConfirmingComplete(true)}>
                      Complete job
                    </ActionButton>
                  </div>
                )}
              </SurfaceCard>
            )}

            {canCancel && (
              <SurfaceCard className="space-y-3 p-4">
                <h3 className="font-semibold">Cancel job</h3>
                <TextField label="Reason" value={cancelReason} onChange={e => setCancelReason(e.target.value)} required />
                <div className="flex justify-end">
                  <ActionButton variant="void" onClick={cancel} disabled={!cancelReason.trim() || pending === 'cancel'}>
                    {pending === 'cancel' ? 'Cancelling…' : 'Cancel job'}
                  </ActionButton>
                </div>
              </SurfaceCard>
            )}

            <div className="flex justify-end border-t border-line pt-4">
              <ActionButton onClick={onClose}>Close</ActionButton>
            </div>
          </div>
        )
      })()}
    </Resource>
  )
}
