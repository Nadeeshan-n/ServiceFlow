import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ActionButton, FilterToolbar, Modal, SurfaceCard, TextAreaField, WorkflowStepper } from '../../components'
import { LocationMap } from '../../components/LocationMap'
import { dateTime, EmptyRecords, money, Notice, PageHeader, RecordStatus, Resource, statusLabel, useResource } from '../../components/client-shared'
import { useSession } from '../../app/session'
import { clientService } from '../../lib/client-service'
import { demoMode, downloadFile } from '../../lib/api'
import { DisputeForm, ReviewForm } from './FeedbackForms'
import { RequestTimeline } from './RequestTimeline'
import type { Invoice, Job, Quote, RequestRecord } from '../../types/client'

type Kind = 'requests' | 'quotations' | 'jobs' | 'invoices'
type Row = RequestRecord | Quote | Job | Invoice

export function RecordsPage({ kind }: { kind: Kind }) {
  const loader = async (): Promise<Row[]> =>
    kind === 'requests'
      ? clientService.requests()
      : kind === 'quotations'
        ? clientService.quotes()
        : kind === 'jobs'
          ? clientService.jobs()
          : clientService.invoices()

  const resource = useResource(loader, [kind])
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const rows = resource.data ?? []
  const query = search.trim().toLowerCase()
  const filtered = rows.filter(row => {
    if (filter && row.status !== filter) return false
    if (!query) return true
    return `${row.id} ${row.service} ${row.company_name}`.toLowerCase().includes(query)
  })

  return (
    <>
      <PageHeader
        eyebrow="CLIENT WORKSPACE"
        title={`Your ${kind}`}
        description="Search or filter records below, then open one to review details and take action."
      />
      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchLabel={`Search ${kind}`}
        searchPlaceholder={`Search ${kind} by service, company, or ID…`}
        hasActiveFilters={Boolean(filter || query)}
        onClear={() => {
          setFilter('')
          setSearch('')
        }}
        resultSummary={
          rows.length > 0 ? (
            <span>
              Showing <strong className="sf-tabular text-foreground">{filtered.length}</strong> of{' '}
              <strong className="sf-tabular text-foreground">{rows.length}</strong> {kind}
            </span>
          ) : undefined
        }
      >
        <select
          id="record-filter"
          aria-label="Filter by status"
          className="sf-input min-h-10 w-full sm:w-48"
          value={filter}
          onChange={e => setFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          {[...new Set(rows.map(r => r.status))].map(s => (
            <option key={s} value={s}>{statusLabel(s)}</option>
          ))}
        </select>
      </FilterToolbar>

      <Resource {...resource} retry={resource.reload}>
        {filtered.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {filtered.map(row => (
              <SurfaceCard className="flex flex-col justify-between p-5" key={row.id}>
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <span className="sf-mono text-xs text-text-secondary">#{row.id}</span>
                    <RecordStatus status={row.status} />
                  </div>
                  <h2 className="sf-display text-lg font-semibold text-foreground">{row.service}</h2>
                  <p className="mt-1 text-sm text-text-secondary">{row.company_name}</p>
                  {'total' in row && (
                    <p className="sf-tabular mt-4 text-base font-semibold text-foreground">{money(row.total)}</p>
                  )}
                  {'appointment' in row && row.appointment && (
                    <p className="mt-3 text-sm text-text-secondary">{dateTime(row.appointment)} · Asia/Colombo</p>
                  )}
                </div>
                <div className="sf-separator mt-5 pt-4">
                  <Link className="sf-link" to={`/client/${kind}/${row.id}`}>View details →</Link>
                </div>
              </SurfaceCard>
            ))}
          </div>
        ) : (
          <EmptyRecords title={filter || query ? 'No matching records found' : `No ${kind} yet`} />
        )}
      </Resource>
    </>
  )
}

type Confirmation = { title: string; description: string; reason?: boolean; run: (reason: string) => Promise<unknown> }

function useDecision(reload: () => void) {
  const [confirmation, setConfirmation] = useState<Confirmation>()
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const open = (value: Confirmation) => {
    setReason('')
    setError('')
    setSuccess('')
    setConfirmation(value)
  }

  async function perform() {
    if (!confirmation || pending) return
    setPending(true)
    setError('')
    try {
      await confirmation.run(reason.trim())
      setConfirmation(undefined)
      setSuccess('Your decision was saved.')
      reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setPending(false)
    }
  }

  return {
    open,
    feedback: success ? <Notice>{success}</Notice> : null,
    dialog: (
      <Modal
        open={!!confirmation}
        title={confirmation?.title || ''}
        description={confirmation?.description}
        onClose={() => { if (!pending) setConfirmation(undefined) }}
      >
        <form onSubmit={event => { event.preventDefault(); void perform() }} className="space-y-5">
          {confirmation?.reason && (
            <TextAreaField
              label="Reason"
              required
              maxLength={1000}
              value={reason}
              onChange={e => setReason(e.target.value)}
            />
          )}
          {error && <Notice error>{error}</Notice>}
          <div className="flex flex-wrap gap-3">
            <ActionButton
              type="submit"
              variant="stamp"
              disabled={pending || (!!confirmation?.reason && !reason.trim())}
            >
              {pending ? 'Saving…' : 'Confirm decision'}
            </ActionButton>
            <ActionButton disabled={pending} onClick={() => setConfirmation(undefined)}>Go back</ActionButton>
          </div>
        </form>
      </Modal>
    ),
  }
}

function DetailShell({
  kind,
  id,
  title,
  company,
  status,
  children,
}: {
  kind: Kind
  id: string
  title: string
  company: string
  status: string
  children: ReactNode
}) {
  return (
    <>
      <Link className="sf-link mb-5 inline-block" to={`/client/${kind}`}>← Your {kind}</Link>
      <PageHeader eyebrow={`#${id}`} title={title} description={company}>
        <RecordStatus status={status} />
      </PageHeader>
      <div className="space-y-5">{children}</div>
    </>
  )
}

export function RequestDetailPage({ recordId }: { recordId?: string } = {}) {
  const params = useParams()
  const id = recordId ?? params.id ?? ''
  const resource = useResource(() => clientService.request(id), [id])
  const row = resource.data
  const decision = useDecision(resource.reload)

  return (
    <Resource {...resource} retry={resource.reload}>
      {row && (
        <DetailShell kind="requests" id={id} title={row.service} company={row.company_name} status={row.status}>
          {decision.feedback}
          <div className="grid items-start gap-5 lg:grid-cols-[1.25fr_1fr]">
            <div className="space-y-5">
              <SurfaceCard className="space-y-5 p-6">
                <div>
                  <h2 className="sf-mono text-xs text-text-secondary">DESCRIPTION</h2>
                  <p className="mt-2 whitespace-pre-wrap text-sm">{row.description}</p>
                </div>
                <div>
                  <h2 className="sf-mono text-xs text-text-secondary">SERVICE ADDRESS</h2>
                  <p className="mt-2 text-sm">{row.address}</p>
                </div>
                <div>
                  <h2 className="sf-mono text-xs text-text-secondary">PREFERRED DATE</h2>
                  <p className="mt-2 text-sm">{row.preferred_date} · Not a confirmed appointment</p>
                </div>
                <div className="sf-separator flex flex-wrap items-center gap-4 pt-5">
                  {row.quotation_id && (
                    <Link className="sf-link" to={`/client/quotations/${row.quotation_id}`}>View quotation →</Link>
                  )}
                  {['NEW', 'QUOTED'].includes(row.status) && (
                    <ActionButton
                      variant="void"
                      onClick={() =>
                        decision.open({
                          title: 'Cancel this request?',
                          description: 'Any outstanding quotation will also be cancelled.',
                          reason: true,
                          run: reason => clientService.cancelRequest(id, reason),
                        })
                      }
                    >
                      Cancel request
                    </ActionButton>
                  )}
                  {row.status === 'CONVERTED' && (
                    <Link className="sf-link" to="/client/jobs">Track your jobs →</Link>
                  )}
                </div>
              </SurfaceCard>
              <RequestMessages requestId={id} />
              <RequestAttachments request={row} />
            </div>

            <div className="space-y-5">
              <RequestTimeline request={row} />
              <DisputeForm kind="request" recordId={id} />
            </div>
          </div>
          {decision.dialog}
        </DetailShell>
      )}
    </Resource>
  )
}

function RequestMessages({ requestId }: { requestId: string }) {
  const { user } = useSession()
  const resource = useResource(() => clientService.messages(requestId), [requestId])
  const [text, setText] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending || !text.trim()) return
    setPending(true)
    setError('')
    try {
      await clientService.sendMessage(requestId, text)
      setText('')
      resource.reload()
    } catch (cause) {
      setError((cause as Error).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <SurfaceCard className="space-y-5 p-6">
      <h2 className="sf-display text-lg font-semibold">Messages with your company</h2>
      <Resource {...resource} retry={resource.reload}>
        {(resource.data || []).length ? (
          <ol className="space-y-3">
            {resource.data!.map(message => (
              <li
                key={message.id}
                className={`max-w-xl rounded-docket border border-border p-4 text-sm ${
                  message.sender_user_id === user?.id ? 'ml-auto bg-paper' : 'mr-auto bg-surface'
                }`}
              >
                <p className="sf-mono text-xs text-text-secondary">
                  {message.sender_user_id === user?.id ? 'You' : 'Company'} · {dateTime(message.created_at)}
                </p>
                <p className="mt-2 whitespace-pre-wrap">{message.message_text}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-text-secondary">No messages yet. Write to your company here and they can reply.</p>
        )}
        <form className="space-y-4" onSubmit={submit}>
          <TextAreaField
            label="Your message"
            required
            maxLength={4000}
            value={text}
            onChange={event => setText(event.target.value)}
          />
          {error && <Notice error>{error}</Notice>}
          <ActionButton type="submit" variant="stamp" disabled={pending || !text.trim()}>
            {pending ? 'Sending…' : 'Send message'}
          </ActionButton>
        </form>
      </Resource>
    </SurfaceCard>
  )
}

function LineItems({ items, total }: { items: Quote['items']; total: number }) {
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Price breakdown in LKR</caption>
          <thead>
            <tr className="sf-mono border-b border-border text-xs text-text-secondary">
              <th className="py-3">Description</th>
              <th className="px-3 py-3 text-right">Qty</th>
              <th className="py-3 text-right">Unit price</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={i} className="border-b border-line">
                <td className="py-3.5">{item.description}</td>
                <td className="sf-tabular px-3 text-right">{item.quantity}</td>
                <td className="sf-tabular text-right">{money(item.unit_price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-3">
        <span className="sf-mono text-xs text-text-secondary">TOTAL</span>
        <strong className="sf-display sf-tabular text-2xl font-bold">{money(total)}</strong>
      </div>
    </div>
  )
}

export function QuoteDetailPage({ recordId }: { recordId?: string } = {}) {
  const params = useParams()
  const id = recordId ?? params.id ?? ''
  const resource = useResource(() => clientService.quote(id), [id])
  const row = resource.data
  const decision = useDecision(resource.reload)

  return (
    <Resource {...resource} retry={resource.reload}>
      {row && (
        <DetailShell kind="quotations" id={id} title={row.service} company={row.company_name} status={row.status}>
          {decision.feedback}
          <SurfaceCard className="max-w-3xl p-6">
            <h2 className="sf-display mb-4 text-lg font-semibold">Your quotation</h2>
            <LineItems items={row.items} total={row.total} />
            {row.status === 'SENT' && (
              <div className="sf-separator mt-6 space-y-4 pt-5">
                <p className="text-sm text-text-secondary">
                  Approval creates a job. Your company will then propose an appointment. Declining does not close this request; the company can send a revised quote on it.
                </p>
                <div className="flex flex-wrap gap-3">
                  <ActionButton
                    variant="stamp"
                    onClick={() =>
                      decision.open({
                        title: 'Approve this quotation?',
                        description: `You are agreeing to ${money(row.total)}. An appointment will be arranged separately.`,
                        run: () => clientService.decideQuote(id, 'approve'),
                      })
                    }
                  >
                    Approve quotation
                  </ActionButton>
                  <ActionButton
                    variant="void"
                    onClick={() =>
                      decision.open({
                        title: 'Decline this quotation?',
                        description: 'The company can then send a revised quote on this request.',
                        run: () => clientService.decideQuote(id, 'decline'),
                      })
                    }
                  >
                    Decline
                  </ActionButton>
                </div>
              </div>
            )}
            {row.status === 'APPROVED' && (
              <Link className="sf-link mt-6 inline-block" to="/client/jobs">View your jobs →</Link>
            )}
          </SurfaceCard>
          <Link className="sf-link inline-block" to={`/client/requests/${row.request_id}`}>View original request →</Link>
          {decision.dialog}
        </DetailShell>
      )}
    </Resource>
  )
}

export function JobDetailPage({ recordId }: { recordId?: string } = {}) {
  const params = useParams()
  const id = recordId ?? params.id ?? ''
  const resource = useResource(() => clientService.job(id), [id])
  const row = resource.data
  const decision = useDecision(resource.reload)

  return (
    <Resource {...resource} retry={resource.reload}>
      {row && (
        <DetailShell kind="jobs" id={id} title={row.service} company={row.company_name} status={row.status}>
          {decision.feedback}
          <SurfaceCard className="p-5">
            <h2 className="sf-mono mb-3 text-xs font-semibold text-text-secondary">JOB WORKFLOW PROGRESS</h2>
            <WorkflowStepper status={row.status} />
          </SurfaceCard>

          <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
            <SurfaceCard className="space-y-5 p-6">
              <h2 className="sf-display text-lg font-semibold">Appointment &amp; location</h2>
              {row.appointment ? (
                <div className="rounded-docket border border-border bg-paper p-4">
                  <p className="sf-tabular font-semibold">{dateTime(row.appointment)}</p>
                  <p className="mt-1 text-sm text-text-secondary">
                    One hour · Asia/Colombo{row.status === 'SCHEDULE_PROPOSED' ? ' · Awaiting your approval' : ''}
                  </p>
                </div>
              ) : (
                <Notice>
                  {row.status === 'CANCELLED' ? 'This job was cancelled.' : 'Your company will propose an appointment.'}
                </Notice>
              )}
              <p className="text-sm text-text-secondary">{row.address}</p>

              {row.status === 'SCHEDULE_PROPOSED' && (
                <div className="flex flex-wrap gap-3">
                  <ActionButton
                    variant="stamp"
                    onClick={() =>
                      decision.open({
                        title: 'Approve this appointment?',
                        description: `Confirm ${row.appointment ? dateTime(row.appointment) : ''} for one hour, Asia/Colombo.`,
                        run: () => clientService.decideSchedule(id),
                      })
                    }
                  >
                    Approve appointment
                  </ActionButton>
                  <ActionButton
                    variant="stub"
                    onClick={() =>
                      decision.open({
                        title: 'Decline this appointment?',
                        description: 'The proposed time will be released and the company will be asked to propose a new time. The job itself is not cancelled.',
                        run: () => clientService.declineSchedule(id),
                      })
                    }
                  >
                    Decline
                  </ActionButton>
                </div>
              )}

              {['JOB_CREATED', 'SCHEDULE_PROPOSED', 'SCHEDULE_CONFIRMED'].includes(row.status) && (
                <div className="sf-separator pt-5">
                  <ActionButton
                    variant="void"
                    onClick={() =>
                      decision.open({
                        title: 'Cancel this job?',
                        description: 'Cancellation releases the appointment. No invoice is created.',
                        reason: true,
                        run: reason => clientService.cancelJob(id, reason),
                      })
                    }
                  >
                    Cancel job
                  </ActionButton>
                </div>
              )}

              {row.status === 'COMPLETED' && (
                <Link className="sf-link inline-block" to="/client/invoices">View your invoices →</Link>
              )}
            </SurfaceCard>

            <div className="space-y-5">
              {row.status === 'COMPLETED' && <ReviewForm key={`rev-${id}`} jobId={id} />}
              <DisputeForm key={`disp-${id}`} kind="job" recordId={id} />
            </div>
          </div>
          {decision.dialog}
        </DetailShell>
      )}
    </Resource>
  )
}

export function InvoiceDetailPage({ recordId }: { recordId?: string } = {}) {
  const params = useParams()
  const id = recordId ?? params.id ?? ''
  const resource = useResource(() => clientService.invoice(id), [id])
  const row = resource.data

  return (
    <Resource {...resource} retry={resource.reload}>
      {row && (
        <DetailShell kind="invoices" id={id} title="Your service invoice" company={row.company_name} status={row.status}>
          <SurfaceCard className="max-w-3xl p-6 md:p-8">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="sf-mono text-xs text-text-secondary">INVOICE</p>
                <h2 className="sf-display mt-1 text-xl font-bold">{row.invoice_number || id}</h2>
                <p className="mt-1 text-sm text-text-secondary">{row.service}</p>
              </div>
              <RecordStatus status={row.status} />
            </div>
            <LineItems items={row.items} total={row.total} />
            {row.downpayment_amount !== undefined && (
              <div className="mt-5 grid grid-cols-3 gap-3 rounded-docket border border-line bg-paper p-3 text-sm">
                <div>
                  <span className="block text-xs text-text-secondary">Downpayment</span>
                  <strong className="sf-tabular">{money(row.downpayment_amount)}</strong>
                </div>
                <div>
                  <span className="block text-xs text-text-secondary">Paid</span>
                  <strong className="sf-tabular">{money(row.paid_amount || 0)}</strong>
                </div>
                <div>
                  <span className="block text-xs text-text-secondary">Balance due</span>
                  <strong className="sf-tabular">{money(Math.max(0, row.total - (row.paid_amount || 0)))}</strong>
                </div>
              </div>
            )}
            {!demoMode && (
              <div className="mt-5">
                <ActionButton variant="stub" onClick={() => void clientService.downloadInvoicePdf(row.id)}>
                  Download PDF
                </ActionButton>
              </div>
            )}
            <div className="sf-separator mt-6 pt-5">
              <Notice>
                {row.status === 'PAID'
                  ? 'Your company manager has recorded full offline payment.'
                  : 'Payment is arranged offline with your service company. Its manager will update the payment record.'}
              </Notice>
            </div>
          </SurfaceCard>
          <Link className="sf-link inline-block" to={`/client/jobs/${row.job_id}`}>View completed job →</Link>
        </DetailShell>
      )}
    </Resource>
  )
}

function RequestAttachments({ request }: { request: RequestRecord }) {
  if (!request.photos?.length && !request.attachments?.length && request.latitude === undefined && !request.preferred_time) {
    return null
  }
  return (
    <SurfaceCard className="space-y-4 p-6">
      <h2 className="sf-display text-lg font-semibold">Request location &amp; attachments</h2>
      {request.preferred_time && <p className="text-sm">Preferred time {request.preferred_time} · Asia/Colombo</p>}
      {request.latitude !== undefined && request.longitude !== undefined && (
        <LocationMap latitude={request.latitude} longitude={request.longitude} />
      )}
      {(request.attachments || []).length > 0 && (
        <ul className="space-y-2">
          {request.attachments!.map(attachment => (
            <li key={attachment.id}>
              <button
                type="button"
                className="sf-link"
                onClick={() => downloadFile(`/requests/${request.id}/attachments/${attachment.id}`, attachment.file_name)}
              >
                {attachment.file_name}
              </button>{' '}
              <span className="text-sm text-text-secondary">
                · {attachment.content_type} · {attachment.created_at.slice(0, 10)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-4">
        {request.photos?.map((photo, index) => (
          <figure key={index}>
            <img className="w-full rounded-docket border border-line" src={photo.data_url} alt={`Request attachment ${index + 1}`} />
            <figcaption className="mt-1 break-all text-xs text-text-secondary">{photo.name}</figcaption>
          </figure>
        ))}
      </div>
    </SurfaceCard>
  )
}
