import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, FilterToolbar, SurfaceCard } from '../../components'
import { PageHeader, RecordStatus, Resource, money, useResource } from '../../components/client-shared'
import { providerService } from '../../lib/provider-service'
import type { QuotationRow, RequestRow } from '../../types/provider'

type QuotationListRow = { request: RequestRow; quotation: QuotationRow | null }

export default function ManagerQuotations() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const quotations = useResource(async (): Promise<QuotationListRow[]> => {
    const res = await providerService.listIncomingRequests('QUOTATION_SENT')
    return Promise.all(
      res.items.map(async request => {
        const list = await providerService
          .listQuotations(request.id)
          .catch(() => [] as QuotationRow[])
        const quotation =
          list
            .filter(q => q.status !== 'DRAFT')
            .sort((a, b) => b.id - a.id)[0] ?? null
        return { request, quotation }
      }),
    )
  }, [])

  const rows = quotations.data ?? []
  const query = search.trim().toLowerCase()
  const filtered = rows.filter(({ request, quotation }) => {
    const rowStatus = quotation?.status ?? request.status
    if (statusFilter && rowStatus !== statusFilter) return false
    if (!query) return true
    return `#${request.id} ${request.description} ${request.address}`.toLowerCase().includes(query)
  })

  return (
    <>
      <PageHeader
        eyebrow="PROVIDER OPERATIONS"
        title="Quotations"
        description="Quotations sent to customers and their approval status."
      />
      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchLabel="Search quotations"
        searchPlaceholder="Search by request ID, description, or address…"
        hasActiveFilters={Boolean(search || statusFilter)}
        onClear={() => {
          setSearch('')
          setStatusFilter('')
        }}
        resultSummary={
          rows.length > 0 ? (
            <span>
              Showing <strong className="sf-tabular text-foreground">{filtered.length}</strong> of{' '}
              <strong className="sf-tabular text-foreground">{rows.length}</strong> quotations
            </span>
          ) : undefined
        }
      >
        <select
          aria-label="Filter quotation status"
          className="sf-input min-h-10 w-full sm:w-48"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="SENT">Sent</option>
          <option value="APPROVED">Approved</option>
          <option value="DECLINED">Declined</option>
          <option value="EXPIRED">Expired</option>
        </select>
      </FilterToolbar>

      <Resource {...quotations} retry={quotations.reload}>
        {filtered.length === 0 ? (
          <EmptyState
            title="No quotations found"
            description={search || statusFilter ? 'No quotations match your filters.' : 'Sent quotations will appear here.'}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map(({ request, quotation }) => (
              <SurfaceCard key={request.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <span className="sf-mono text-xs text-text-secondary">Request #{request.id}</span>
                    <RecordStatus status={quotation?.status ?? request.status} />
                  </div>
                  <p className="line-clamp-2 font-medium">{request.description}</p>
                  <p className="mt-1 text-xs text-text-secondary">
                    {request.preferred_date} · {request.address}
                    {quotation && (
                      <> · <strong className="sf-tabular text-foreground">{money(Number(quotation.total_amount))}</strong></>
                    )}
                  </p>
                </div>
                <Link
                  to={`/manager/quotations/${request.id}`}
                  className="sf-action sf-stamp inline-flex min-h-9 shrink-0 items-center justify-center rounded-docket px-3.5 text-[13px] font-semibold whitespace-nowrap"
                >
                  View quotation
                </Link>
              </SurfaceCard>
            ))}
          </div>
        )}
      </Resource>
    </>
  )
}
