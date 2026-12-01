import { useState, type FormEvent } from 'react'
import {
  ActionButton, EmptyState, FilterToolbar, SlideOverDrawer,
  SurfaceCard, TextAreaField, TextField,
} from '../../components'
import { Notice, PageHeader, RecordStatus, Resource, useResource } from '../../components/client-shared'
import { providerService } from '../../lib/provider-service'
import type { CatalogService } from '../../types/provider'

export default function AdminCatalog() {
  const services = useResource(() => providerService.adminListServices())
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<CatalogService | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const list = services.data ?? []
  const activeCount = list.filter(s => s.is_active).length
  const inactiveCount = list.filter(s => !s.is_active).length

  const query = search.trim().toLowerCase()
  const filtered = list.filter(s => {
    if (statusFilter === 'ACTIVE' && !s.is_active) return false
    if (statusFilter === 'INACTIVE' && s.is_active) return false
    if (!query) return true
    return `${s.name} ${s.category ?? ''} ${s.description ?? ''}`.toLowerCase().includes(query)
  })

  async function deactivate(id: number) {
    setBusy(id); setError(''); setSuccess('')
    try {
      await providerService.adminDeactivateService(id)
      setSuccess(`Service #${id} deactivated.`)
      services.reload()
    } catch (c) { setError((c as Error).message) } finally { setBusy(null) }
  }

  async function reactivate(id: number) {
    setBusy(id); setError(''); setSuccess('')
    try {
      await providerService.adminUpdateService(id, { is_active: true })
      setSuccess(`Service #${id} reactivated.`)
      services.reload()
    } catch (c) { setError((c as Error).message) } finally { setBusy(null) }
  }

  return (
    <>
      <PageHeader
        eyebrow="PLATFORM GOVERNANCE"
        title="Service catalog"
        description="Master service taxonomy that providers select from when publishing offerings."
      >
        <ActionButton variant="stamp" onClick={() => setAdding(true)}>+ Add service</ActionButton>
      </PageHeader>

      <div className="mb-5 grid grid-cols-2 gap-3">
        <SurfaceCard className="p-4">
          <p className="sf-mono text-xs text-text-secondary">ACTIVE</p>
          <p className="sf-display sf-tabular mt-1 text-2xl font-bold">{activeCount}</p>
        </SurfaceCard>
        <SurfaceCard className="p-4">
          <p className="sf-mono text-xs text-text-secondary">INACTIVE</p>
          <p className="sf-display sf-tabular mt-1 text-2xl font-bold">{inactiveCount}</p>
        </SurfaceCard>
      </div>

      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchLabel="Search catalog"
        searchPlaceholder="Search by service name, category, or description…"
        hasActiveFilters={Boolean(query || statusFilter)}
        onClear={() => {
          setSearch('')
          setStatusFilter('')
        }}
        resultSummary={
          list.length > 0 ? (
            <span>
              Showing <strong className="sf-tabular text-foreground">{filtered.length}</strong> of{' '}
              <strong className="sf-tabular text-foreground">{list.length}</strong> services
            </span>
          ) : undefined
        }
      >
        <select
          aria-label="Filter service status"
          className="sf-input min-h-10 w-full sm:w-44"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">All services</option>
          <option value="ACTIVE">Active only</option>
          <option value="INACTIVE">Inactive only</option>
        </select>
      </FilterToolbar>

      {error && <div className="mb-3"><Notice error>{error}</Notice></div>}
      {success && <div className="mb-3"><Notice>{success}</Notice></div>}

      <Resource {...services} retry={services.reload}>
        {filtered.length === 0 ? (
          <EmptyState
            title={list.length === 0 ? 'No services yet' : 'No matching services'}
            description={list.length === 0 ? 'Add the first service to the catalog.' : 'Try adjusting your search or filter.'}
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map(s => (
              <SurfaceCard key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="sf-display font-semibold">{s.name}</h3>
                    <RecordStatus status={s.is_active ? 'ACTIVE' : 'INACTIVE'} />
                    {s.category && (
                      <span className="sf-mono text-xs text-text-secondary">· {s.category}</span>
                    )}
                  </div>
                  {s.description && <p className="mt-1 text-sm text-text-secondary">{s.description}</p>}
                </div>
                <div className="flex gap-2">
                  <ActionButton variant="stub" size="small" onClick={() => setEditing(s)}>Edit</ActionButton>
                  {s.is_active ? (
                    <ActionButton variant="void" size="small" onClick={() => deactivate(s.id)} disabled={busy === s.id}>
                      {busy === s.id ? '…' : 'Deactivate'}
                    </ActionButton>
                  ) : (
                    <ActionButton variant="stub" size="small" onClick={() => reactivate(s.id)} disabled={busy === s.id}>
                      {busy === s.id ? '…' : 'Reactivate'}
                    </ActionButton>
                  )}
                </div>
              </SurfaceCard>
            ))}
          </div>
        )}
      </Resource>

      <SlideOverDrawer open={adding} size="sm" subtitle="CATALOG" title="Add service" onClose={() => setAdding(false)}>
        {adding && (
          <ServiceForm
            onDone={() => { setAdding(false); services.reload() }}
            onCancel={() => setAdding(false)}
          />
        )}
      </SlideOverDrawer>

      <SlideOverDrawer
        open={!!editing}
        size="sm"
        subtitle="CATALOG"
        title={`Edit ${editing?.name ?? ''}`}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <ServiceForm
            existing={editing}
            onDone={() => { setEditing(null); services.reload() }}
            onCancel={() => setEditing(null)}
          />
        )}
      </SlideOverDrawer>
    </>
  )
}

function ServiceForm({ existing, onDone, onCancel }: {
  existing?: CatalogService
  onDone: () => void
  onCancel: () => void
}) {
  const [name, setName] = useState(existing?.name ?? '')
  const [category, setCategory] = useState(existing?.category ?? '')
  const [description, setDescription] = useState(existing?.description ?? '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault(); if (pending) return
    setPending(true); setError('')
    try {
      if (existing) {
        await providerService.adminUpdateService(existing.id, {
          name: name.trim(),
          description: description.trim() || undefined,
          category: category.trim(),
        })
      } else {
        await providerService.adminCreateService({
          name: name.trim(),
          description: description.trim() || undefined,
          category: category.trim(),
        })
      }
      onDone()
    } catch (c) { setError((c as Error).message) } finally { setPending(false) }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField label="Service name" value={name} onChange={e => setName(e.target.value)} required maxLength={150} />
      <TextField label="Category" value={category} onChange={e => setCategory(e.target.value)} required maxLength={100} placeholder="e.g. Electrical, Plumbing" />
      <TextAreaField label="Description (optional)" value={description} onChange={e => setDescription(e.target.value)} />
      {error && <Notice error>{error}</Notice>}
      <div className="flex justify-end gap-2">
        <ActionButton type="button" onClick={onCancel}>Cancel</ActionButton>
        <ActionButton type="submit" variant="stamp" disabled={pending || !name.trim() || !category.trim()}>
          {pending ? 'Saving…' : existing ? 'Save changes' : 'Add service'}
        </ActionButton>
      </div>
    </form>
  )
}