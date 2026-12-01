import { useState, type FormEvent } from 'react'
import {
  ActionButton, EmptyState, FilterToolbar, SelectField, SlideOverDrawer,
  SurfaceCard, TextAreaField,
} from '../../components'
import { Notice, PageHeader, RecordStatus, Resource, dateTime, useResource } from '../../components/client-shared'
import { providerService } from '../../lib/provider-service'
import type { DisputeRow } from '../../types/provider'

const STATUS_FILTERS = [
  { value: '', label: 'All disputes' },
  { value: 'OPEN', label: 'Open' },
  { value: 'UNDER_REVIEW', label: 'Under review' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' },
]

export default function AdminDisputes() {
  const disputes = useResource(() => providerService.adminListDisputes())
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<DisputeRow | null>(null)

  const rows = disputes.data ?? []
  const query = search.trim().toLowerCase()
  const list = rows.filter(d => {
    if (filter && d.status !== filter) return false
    if (!query) return true
    return `dispute #${d.id} job #${d.job_id} ${d.reason} ${d.description} ${d.opened_by_name ?? ''}`
      .toLowerCase()
      .includes(query)
  })

  return (
    <>
      <PageHeader
        eyebrow="PLATFORM GOVERNANCE"
        title="Disputes"
        description="Review and resolve disputes escalated between clients and service providers."
      />

      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchLabel="Search disputes"
        searchPlaceholder="Search by dispute #, job #, reason, or submitter…"
        hasActiveFilters={Boolean(query || filter)}
        onClear={() => {
          setSearch('')
          setFilter('')
        }}
        resultSummary={
          rows.length > 0 ? (
            <span>
              Showing <strong className="sf-tabular text-foreground">{list.length}</strong> of{' '}
              <strong className="sf-tabular text-foreground">{rows.length}</strong> disputes
            </span>
          ) : undefined
        }
      >
        <select
          aria-label="Filter disputes by status"
          className="sf-input min-h-10 w-full sm:w-44"
          value={filter}
          onChange={e => setFilter(e.target.value)}
        >
          {STATUS_FILTERS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </FilterToolbar>

      <Resource {...disputes} retry={disputes.reload}>
        {list.length === 0 ? (
          <EmptyState
            title="No disputes"
            description={filter || query ? 'No disputes match these filters.' : 'No disputes have been raised.'}
          />
        ) : (
          <div className="space-y-3">
            {list.map(d => (
              <SurfaceCard key={d.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="sf-mono text-xs text-text-secondary">Dispute #{d.id} · Job #{d.job_id}</span>
                    <RecordStatus status={d.status} />
                  </div>
                  {!['RESOLVED', 'CLOSED'].includes(d.status) && (
                    <ActionButton variant="stub" size="small" onClick={() => setEditing(d)}>Manage</ActionButton>
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold">{d.reason}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{d.description}</p>
                </div>
                <div className="grid grid-cols-1 gap-2 text-xs text-text-secondary sm:grid-cols-3">
                  <div>
                    Opened by {d.opened_by_name ?? `user #${d.opened_by}`}
                    {d.opened_by_email ? ` · ${d.opened_by_email}` : ''}
                  </div>
                  <div className="sf-tabular">Created {dateTime(d.created_at)}</div>
                  {d.closed_at && <div className="sf-tabular">Closed {dateTime(d.closed_at)}</div>}
                </div>
                {d.admin_note && (
                  <div className="rounded-docket border border-line bg-paper p-3 text-sm">
                    <p className="text-xs text-text-secondary">Admin note</p>
                    <p className="mt-1 whitespace-pre-wrap">{d.admin_note}</p>
                  </div>
                )}
              </SurfaceCard>
            ))}
          </div>
        )}
      </Resource>

      <SlideOverDrawer
        open={!!editing}
        size="md"
        subtitle="DISPUTE RESOLUTION"
        title={`Dispute #${editing?.id ?? ''}`}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <UpdateDispute
            dispute={editing}
            onDone={() => { setEditing(null); disputes.reload() }}
            onCancel={() => setEditing(null)}
          />
        )}
      </SlideOverDrawer>
    </>
  )
}

function UpdateDispute({ dispute, onDone, onCancel }: {
  dispute: DisputeRow
  onDone: () => void
  onCancel: () => void
}) {
  const [status, setStatus] = useState<DisputeRow['status']>(dispute.status)
  const [adminNote, setAdminNote] = useState(dispute.admin_note ?? '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault(); if (pending) return
    setPending(true); setError('')
    try {
      await providerService.adminUpdateDispute(dispute.id, {
        status,
        admin_note: adminNote.trim() || null,
      })
      onDone()
    } catch (c) { setError((c as Error).message) } finally { setPending(false) }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-docket border border-line bg-paper p-4 text-sm">
        <p className="font-semibold">{dispute.reason}</p>
        <p className="mt-1 whitespace-pre-wrap">{dispute.description}</p>
      </div>
      <SelectField label="New status" value={status} onChange={e => setStatus(e.target.value as DisputeRow['status'])} required>
        <option value="OPEN">Open</option>
        <option value="UNDER_REVIEW">Under review</option>
        <option value="RESOLVED">Resolved</option>
        <option value="CLOSED">Closed</option>
      </SelectField>
      <TextAreaField label="Admin note (optional)" value={adminNote} onChange={e => setAdminNote(e.target.value)} />
      {error && <Notice error>{error}</Notice>}
      <div className="flex justify-end gap-2">
        <ActionButton type="button" onClick={onCancel}>Cancel</ActionButton>
        <ActionButton type="submit" variant="stamp" disabled={pending}>
          {pending ? 'Saving…' : 'Update dispute'}
        </ActionButton>
      </div>
    </form>
  )
}