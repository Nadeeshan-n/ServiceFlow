import { Check, Clock3 } from 'lucide-react'
import { StatusBadge, SurfaceCard } from '../../components'
import { Notice, Resource, statusLabel, useResource } from '../../components/client-shared'
import { clientService } from '../../lib/client-service'
import type { RequestRecord } from '../../types/client'

export function RequestTimeline({ request }: { request: RequestRecord }) {
  const resource = useResource(async () => {
    const jobs = await clientService.jobs()
    const job = jobs.find(value => value.request_id === request.id)
    const invoices = job?.status === 'COMPLETED' ? await clientService.invoices() : []
    return { job, invoice: invoices.find(value => value.job_id === job?.id) }
  }, [request.id, request.status])

  const job = resource.data?.job
  const invoice = resource.data?.invoice
  const closed = ['CANCELLED', 'DECLINED', 'REJECTED'].includes(request.status) || job?.status === 'CANCELLED'

  const stages = [
    { title: 'Request submitted', complete: true },
    { title: 'Quotation received', complete: !!request.quotation_id },
    { title: 'Quotation approved / job created', complete: request.status === 'CONVERTED' },
    { title: 'Appointment proposed', complete: !!job?.appointment },
    { title: 'Appointment approved', complete: !!job && ['SCHEDULE_CONFIRMED', 'IN_PROGRESS', 'COMPLETED'].includes(job.status) },
    { title: 'Work completed', complete: job?.status === 'COMPLETED' },
    { title: 'Invoice issued', complete: !!invoice },
    { title: 'Offline payment recorded', complete: invoice?.status === 'PAID' },
  ]

  return (
    <SurfaceCard className="space-y-4 p-6">
      <h2 className="sf-display text-lg font-semibold">Request tracking timeline</h2>
      <Resource {...resource} retry={resource.reload}>
        <Notice>
          Current status · {statusLabel(request.status)}{job ? ` · ${statusLabel(job.status)}` : ''}
        </Notice>
        <ol className="space-y-3">
          {stages.map(stage => (
            <li
              key={stage.title}
              className="flex items-center justify-between gap-3 border-b border-line pb-2.5 text-sm last:border-0 last:pb-0"
            >
              <span className="flex items-center gap-2.5">
                {stage.complete ? (
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--sf-success-bg)] text-[var(--sf-success)]">
                    <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                  </span>
                ) : (
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-border bg-paper text-text-secondary">
                    <Clock3 size={11} aria-hidden="true" />
                  </span>
                )}
                <span className={stage.complete ? 'font-medium text-foreground' : 'text-text-secondary'}>
                  {stage.title}
                </span>
              </span>
              {stage.complete ? (
                <StatusBadge status="completed" label="Done" />
              ) : closed ? (
                <StatusBadge status="cancelled" label="Closed" />
              ) : (
                <span className="sf-mono text-xs text-text-secondary">Pending</span>
              )}
            </li>
          ))}
        </ol>
      </Resource>
    </SurfaceCard>
  )
}
