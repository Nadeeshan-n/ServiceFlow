import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, CalendarDays, Check, ClipboardList, FileText, Plus, Receipt } from 'lucide-react'
import { RecordStatus, Resource, dateTime, money, useResource } from '../../components/client-shared'
import { useSession } from '../../app/session'
import { clientService } from '../../lib/client-service'

function toArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  if (value && typeof value === 'object' && Array.isArray((value as any).items)) {
    return (value as any).items as T[]
  }
  return []
}

export function DashboardPage() {
  const { user } = useSession()
  const resource = useResource(async () => {
    const [requests, quotes, jobs, invoices] = await Promise.all([
      clientService.requests(),
      clientService.quotes(),
      clientService.jobs(),
      clientService.invoices(),
    ])
    return {
      requests: toArray<any>(requests),
      quotes: toArray<any>(quotes),
      jobs: toArray<any>(jobs),
      invoices: toArray<any>(invoices),
    }
  })
  const data = resource.data
  const pendingQuotes = data ? data.quotes.filter((quote: any) => quote.status === 'SENT') : []
  const pendingJobs = data ? data.jobs.filter((job: any) => job.status === 'SCHEDULE_PROPOSED') : []
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())

  return <>
    <div className="sf-dashboard-heading">
      <div>
        <p className="sf-eyebrow">YOUR DAY, A LITTLE MORE ORGANISED</p>
        <h1>Hello, {user?.name.split(' ')[0] || 'there'}.</h1>
        <p>Here's where things stand with your services.</p>
      </div>
      <div className="sf-dashboard-heading-actions">
        <span>{date}</span>
        <Link to="/companies" className="sf-primary-link"><Plus size={17} />New service request</Link>
      </div>
    </div>
    <Resource {...resource} retry={resource.reload}>
      {data && <>
        <div className="sf-metrics-grid">
          {[
            { label: 'Service requests', count: data.requests.length, path: 'requests', icon: ClipboardList, note: 'All your requests' },
            { label: 'Quotes to review', count: pendingQuotes.length, path: 'quotations', icon: FileText, note: pendingQuotes.length ? 'Your decision is needed' : "You're all caught up" },
            { label: 'Active jobs', count: data.jobs.filter((job: any) => !['COMPLETED', 'CANCELLED'].includes(job.status)).length, path: 'jobs', icon: CalendarDays, note: 'Work moving forward' },
            { label: 'Invoices', count: data.invoices.length, path: 'invoices', icon: Receipt, note: 'Everything on record' },
          ].map(({ label, count, path, icon: Icon, note }) => (
            <Link key={path} to={`/client/${path}`} className="sf-metric-card">
              <div>
                <span className="sf-metric-icon"><Icon size={19} /></span>
                <ArrowUpRight size={16} />
              </div>
              <p>{label}</p>
              <strong>{count.toString().padStart(2, '0')}</strong>
              <small>{note}</small>
            </Link>
          ))}
        </div>

        <div className="sf-dashboard-columns">
          <section className="sf-dashboard-panel">
            <div className="sf-panel-heading">
              <div>
                <span className="sf-eyebrow">LET'S KEEP THINGS MOVING</span>
                <h2>Your next steps</h2>
              </div>
              <span className="sf-count-badge">{pendingQuotes.length + pendingJobs.length}</span>
            </div>
            <div className="sf-task-list">
              {pendingQuotes.map((quote: any) => (
                <div key={quote.id} className="sf-task-row">
                  <span className="sf-task-icon"><FileText size={20} aria-hidden="true" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <RecordStatus status={quote.status} />
                      <span className="sf-mono text-xs text-text-secondary">#{quote.id}</span>
                    </div>
                    <h3>Review your {String(quote.service || '').toLowerCase()} quotation</h3>
                    <p>{quote.company_name} · {money(Number(quote.total || 0))}</p>
                    <Link to={`/client/quotations/${quote.id}`}>Review quotation →</Link>
                  </div>
                </div>
              ))}
              {pendingJobs.map((job: any) => (
                <div key={job.id} className="sf-task-row">
                  <span className="sf-task-icon sf-task-icon-blue"><CalendarDays size={20} aria-hidden="true" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <RecordStatus status={job.status} />
                      <span className="sf-mono text-xs text-text-secondary">#{job.id}</span>
                    </div>
                    <h3>Confirm a proposed appointment</h3>
                    <p>{job.company_name} · {job.appointment ? dateTime(job.appointment) : 'Awaiting slot'}</p>
                    <Link to={`/client/jobs/${job.id}`}>Review appointment →</Link>
                  </div>
                </div>
              ))}
              {!pendingQuotes.length && !pendingJobs.length && (
                <div className="sf-caught-up">
                  <Check size={28} />
                  <h3>You're all caught up.</h3>
                  <p>We'll show your next decision here when a quotation or appointment is ready.</p>
                </div>
              )}
            </div>
          </section>

          <aside className="sf-dashboard-aside">
            <div className="sf-service-prompt">
              <span className="sf-eyebrow">MAKE ROOM FOR WHAT MATTERS</span>
              <h2>One less thing<br />on your list.</h2>
              <p>Find a company to help with your next home service.</p>
              <Link to="/companies">Explore services<ArrowUpRight size={18} /></Link>
            </div>
            <div className="sf-help-note">
              <Receipt size={20} />
              <div>
                <strong>A quick note on payments</strong>
                <p>Pay your company offline. Your manager records the payment, and you'll see the updated invoice here.</p>
              </div>
            </div>
          </aside>
        </div>

        <section className="sf-dashboard-panel sf-recent-panel">
          <div className="sf-panel-heading">
            <div>
              <span className="sf-eyebrow">EVERYTHING IN VIEW</span>
              <h2>Recent requests</h2>
            </div>
            <Link to="/client/requests" className="sf-text-action">View all<ArrowRight size={16} /></Link>
          </div>
          {data.requests.length ? (
            <div className="sf-recent-list">
              {data.requests.slice(0, 4).map((request: any) => (
                <Link key={request.id} to={`/client/requests/${request.id}`} className="sf-recent-row">
                  <span className="sf-recent-icon"><ClipboardList size={19} /></span>
                  <div>
                    <strong>{request.service}</strong>
                    <p>{request.company_name} · {request.id}</p>
                  </div>
                  <RecordStatus status={request.status} />
                  <ArrowRight size={17} />
                </Link>
              ))}
            </div>
          ) : (
            <div className="sf-caught-up">
              <ClipboardList size={28} />
              <h3>Your first request starts here.</h3>
              <p>Browse companies to find the service you need.</p>
            </div>
          )}
        </section>
      </>}
    </Resource>
  </>
}