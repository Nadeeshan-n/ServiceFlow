import { useState, type FormEvent } from 'react'
import {
  ActionButton, EmptyState, FilterToolbar, ResponsiveTable, SelectField,
  SlideOverDrawer, StatusBadge, TextField,
} from '../../components'
import { Notice, PageHeader, Resource, money, useResource } from '../../components/client-shared'
import { providerService } from '../../lib/provider-service'
import { calculateInvoiceSummary } from '../../lib/workflow-ui'
import type { InvoiceRow, PaymentRow } from '../../types/provider'

type TableInvoice = Omit<InvoiceRow, 'id'> & { id: string }
type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CARD_EXTERNAL' | 'OTHER'

const methodLabels: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  CARD_EXTERNAL: 'Card (external)',
  OTHER: 'Other',
}

const formatDateTime = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : ''

function invoiceStatusOf(i: InvoiceRow): 'PAID' | 'PARTIAL' | 'UNPAID' {
  const row = i as any
  if (typeof row.status === 'string') return row.status
  if (typeof row.payment_status === 'string') return row.payment_status
  const total = Number(row.total_amount || 0)
  const paid = Number(row.paid_amount || 0)
  if (total > 0 && paid >= total) return 'PAID'
  if (paid > 0) return 'PARTIAL'
  return 'UNPAID'
}

const toBadge = (s: 'PAID' | 'PARTIAL' | 'UNPAID'): 'paid' | 'awaiting' | 'unpaid' =>
  s === 'PAID' ? 'paid' : s === 'PARTIAL' ? 'awaiting' : 'unpaid'

const getTotal = (i: InvoiceRow): number => Number((i as any).total_amount || 0)
const getPaid = (i: InvoiceRow): number => Number((i as any).paid_amount || 0)

export default function Invoices() {
  const invoices = useResource(() => providerService.listInvoices(), [])
  const [paying, setPaying] = useState<InvoiceRow | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  return (
    <>
      <PageHeader
        eyebrow="PROVIDER OPERATIONS"
        title="Invoices & Payments"
        description="View issued invoices and record offline payments."
      />
      <Resource {...invoices} retry={invoices.reload}>
        {invoices.data && (() => {
          const rows: InvoiceRow[] = Array.isArray(invoices.data)
            ? (invoices.data as InvoiceRow[])
            : (((invoices.data as any).items) as InvoiceRow[]) ?? []

          const summary = calculateInvoiceSummary(
            rows.map(r => ({
              total_amount: (r as any).total_amount,
              paid_amount: (r as any).paid_amount,
              payment_status: invoiceStatusOf(r),
            })),
          )

          const query = search.trim().toLowerCase()
          const filtered = rows.filter(r => {
            const st = invoiceStatusOf(r)
            if (statusFilter === 'PAID' && st !== 'PAID') return false
            if (statusFilter === 'UNPAID' && st === 'PAID') return false
            if (!query) return true
            return `${(r as any).invoice_number ?? ''} job #${(r as any).job_id ?? ''}`.toLowerCase().includes(query)
          })

          const tableRows: TableInvoice[] = filtered.map(i => ({
            ...(i as any),
            id: String((i as any).id),
          }))

          return (
            <>
              <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sf-card p-4">
                  <p className="sf-mono text-xs text-text-secondary">OUTSTANDING</p>
                  <p className="sf-display sf-tabular mt-1 text-xl font-bold">{money(summary.totalOutstanding)}</p>
                  <p className="mt-1 text-xs text-text-secondary">
                    {summary.unpaidCount} invoice{summary.unpaidCount === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="sf-card p-4">
                  <p className="sf-mono text-xs text-text-secondary">COLLECTED</p>
                  <p className="sf-display sf-tabular mt-1 text-xl font-bold">{money(summary.totalPaid)}</p>
                  <p className="mt-1 text-xs text-text-secondary">{summary.paidCount} paid</p>
                </div>
                <div className="sf-card p-4">
                  <p className="sf-mono text-xs text-text-secondary">TOTAL BILLED</p>
                  <p className="sf-display sf-tabular mt-1 text-xl font-bold">{money(summary.totalBilled)}</p>
                  <p className="mt-1 text-xs text-text-secondary">
                    {rows.length} invoice{rows.length === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="sf-card p-4">
                  <p className="sf-mono text-xs text-text-secondary">AWAITING PAYMENT</p>
                  <p className="sf-display sf-tabular mt-1 text-xl font-bold">{summary.unpaidCount}</p>
                  <p className="mt-1 text-xs text-text-secondary">Action needed</p>
                </div>
              </div>

              {rows.length > 0 && (
                <FilterToolbar
                  search={search}
                  onSearchChange={setSearch}
                  searchLabel="Search invoices"
                  searchPlaceholder="Search by invoice # or job #…"
                  hasActiveFilters={Boolean(query || statusFilter)}
                  onClear={() => {
                    setSearch('')
                    setStatusFilter('')
                  }}
                  resultSummary={
                    <span>
                      Showing <strong className="sf-tabular text-foreground">{filtered.length}</strong> of{' '}
                      <strong className="sf-tabular text-foreground">{rows.length}</strong> invoices
                    </span>
                  }
                >
                  <select
                    aria-label="Filter invoice status"
                    className="sf-input min-h-10 w-full sm:w-44"
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value)}
                  >
                    <option value="">All statuses</option>
                    <option value="UNPAID">Unpaid / partial</option>
                    <option value="PAID">Paid</option>
                  </select>
                </FilterToolbar>
              )}

              {filtered.length === 0 ? (
                <EmptyState
                  title={rows.length === 0 ? 'No invoices yet' : 'No matching invoices'}
                  description={
                    rows.length === 0
                      ? 'Completing a job creates an invoice automatically.'
                      : 'Try clearing your search or status filter.'
                  }
                />
              ) : (
                <ResponsiveTable
                  caption="Invoices"
                  rows={tableRows}
                  columns={[
                    {
                      key: 'number',
                      heading: 'Invoice #',
                      render: i => <span className="sf-mono text-xs">{(i as any).invoice_number}</span>,
                    },
                    {
                      key: 'job',
                      heading: 'Job',
                      render: i => <span className="sf-mono text-xs">#{(i as any).job_id}</span>,
                    },
                    {
                      key: 'total',
                      heading: 'Total',
                      render: i => (
                        <span className="sf-tabular font-semibold">
                          {money(Number((i as any).total_amount || 0))}
                        </span>
                      ),
                    },
                    {
                      key: 'paid',
                      heading: 'Paid',
                      render: i => (
                        <span className="sf-tabular">
                          {money(Number((i as any).paid_amount || 0))}
                        </span>
                      ),
                    },
                    {
                      key: 'balance',
                      heading: 'Balance',
                      render: i => {
                        const bal = Number((i as any).total_amount || 0) - Number((i as any).paid_amount || 0)
                        return (
                          <span className={`sf-tabular font-semibold ${bal > 0 ? 'text-[var(--sf-error)]' : ''}`}>
                            {money(bal)}
                          </span>
                        )
                      },
                    },
                    {
                      key: 'status',
                      heading: 'Status',
                      render: i => <StatusBadge status={toBadge(invoiceStatusOf(i as any))} />,
                    },
                    {
                      key: 'actions',
                      heading: '',
                      render: i => (
                        <div className="flex flex-wrap gap-2">
                          {invoiceStatusOf(i as any) !== 'PAID' && (
                            <ActionButton variant="stamp" size="small" onClick={() => setPaying(i as any)}>
                              Record payment
                            </ActionButton>
                          )}
                          <ActionButton
                            variant="stub"
                            size="small"
                            onClick={() => providerService.downloadInvoicePdf((i as any).id)}
                          >
                            PDF
                          </ActionButton>
                        </div>
                      ),
                    },
                  ]}
                />
              )}
            </>
          )
        })()}
      </Resource>

      <SlideOverDrawer
        open={!!paying}
        size="md"
        subtitle="BILLING & PAYMENTS"
        title="Record payment"
        onClose={() => setPaying(null)}
      >
        {paying && (
          <PaymentForm
            invoice={paying}
            onDone={() => {
              setPaying(null)
              invoices.reload()
            }}
            onCancel={() => setPaying(null)}
          />
        )}
      </SlideOverDrawer>
    </>
  )
}

function PaymentForm({
  invoice,
  onDone,
  onCancel,
}: {
  invoice: InvoiceRow
  onDone: () => void
  onCancel: () => void
}) {
  const invoiceId = (invoice as any).id
  const payments = useResource(() => providerService.listPayments(invoiceId), [invoiceId])
  const total = getTotal(invoice)
  const paid = getPaid(invoice)
  const outstanding = Math.max(0, total - paid)
  const [amount, setAmount] = useState(String(outstanding.toFixed(2)))
  const [method, setMethod] = useState<PaymentMethod>('CASH')
  const [note, setNote] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setPending(true)
    setError('')
    try {
      await providerService.recordPayment(invoiceId, {
        amount: Number(amount),
        method,
        note: note.trim() || undefined,
      })
      onDone()
    } catch (c) {
      setError((c as Error).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1 rounded-docket border border-line bg-paper p-4 text-sm">
        <p className="text-xs text-text-secondary">Invoice</p>
        <p className="font-semibold">{(invoice as any).invoice_number}</p>
        <p className="mt-2 text-xs text-text-secondary">Outstanding balance</p>
        <p className="sf-display sf-tabular text-xl font-bold">{money(outstanding)}</p>
      </div>

      <Resource {...payments} retry={payments.reload}>
        {payments.data && (() => {
          const payRows: PaymentRow[] = Array.isArray(payments.data)
            ? (payments.data as PaymentRow[])
            : (((payments.data as any).items) as PaymentRow[]) ?? []
          if (payRows.length === 0) return null
          return (
            <div>
              <h3 className="mb-2 text-sm font-semibold">Payment history</h3>
              <div className="space-y-2">
                {payRows.map(p => {
                  const row = p as any
                  const label = methodLabels[row.method as PaymentMethod] ?? row.method ?? '—'
                  const when = row.paid_at ?? row.created_at ?? row.payment_date ?? ''
                  return (
                    <div
                      key={row.id}
                      className="flex justify-between gap-2 border-b border-line pb-2 text-sm"
                    >
                      <span>
                        {label}
                        {row.note && ` · ${row.note}`}
                      </span>
                      <span className="sf-tabular text-right">
                        {money(Number(row.amount || 0))} · {formatDateTime(when)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })()}
      </Resource>

      <form onSubmit={submit} className="space-y-4">
        <TextField
          label="Amount (LKR)"
          type="number"
          step="0.01"
          min="0.01"
          value={amount}
          onChange={e => setAmount(e.target.value)}
          required
          hint={`Maximum ${money(outstanding)} — partial payments leave a balance`}
        />
        <SelectField
          label="Payment method"
          value={method}
          onChange={e => setMethod(e.target.value as PaymentMethod)}
          required
        >
          <option value="CASH">Cash</option>
          <option value="BANK_TRANSFER">Bank Transfer</option>
          <option value="CARD_EXTERNAL">Card (external)</option>
          <option value="OTHER">Other</option>
        </SelectField>
        <TextField label="Note (optional)" value={note} onChange={e => setNote(e.target.value)} />
        {error && <Notice error>{error}</Notice>}
        <div className="flex justify-end gap-2 pt-2">
          <ActionButton variant="stub" onClick={onCancel} disabled={pending}>Cancel</ActionButton>
          <ActionButton
            type="submit"
            variant="stamp"
            disabled={pending || !amount || Number(amount) <= 0}
          >
            {pending ? 'Recording…' : 'Record payment'}
          </ActionButton>
        </div>
      </form>
    </div>
  )
}