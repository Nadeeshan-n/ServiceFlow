import { Ban, Check } from 'lucide-react'
import { getJobProgressSteps } from '../lib/workflow-ui'

export function WorkflowStepper({ status }: { status: string }) {
  const steps = getJobProgressSteps(status)
  return (
    <nav aria-label="Job progress">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {steps.map((step, index) => {
          const isDone = step.state === 'done'
          const isCurrent = step.state === 'current'
          const isCancelled = step.state === 'cancelled'
          return (
            <li
              key={step.key}
              aria-current={isCurrent ? 'step' : undefined}
              className={`flex items-center gap-2 rounded-docket border px-3 py-2 text-xs font-medium ${
                isDone
                  ? 'border-[var(--sf-success)] bg-[var(--sf-success-bg)] text-[var(--sf-success)]'
                  : isCurrent
                    ? 'border-[var(--sf-signal-hover)] bg-[var(--sf-signal-bg)] text-foreground font-semibold'
                    : isCancelled
                      ? 'border-[var(--sf-error)] bg-[var(--sf-error-bg)] text-[var(--sf-error)]'
                      : 'border-line bg-paper text-text-secondary'
              }`}
            >
              <span
                className={`sf-tabular grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${
                  isDone
                    ? 'bg-[var(--sf-success)] text-white'
                    : isCurrent
                      ? 'bg-signal text-ink'
                      : isCancelled
                        ? 'bg-[var(--sf-error)] text-white'
                        : 'border border-border bg-surface text-text-secondary'
                }`}
                aria-hidden="true"
              >
                {isDone ? <Check size={12} strokeWidth={2.5} /> : isCancelled ? <Ban size={11} strokeWidth={2.5} /> : index + 1}
              </span>
              <span className="truncate">{step.label}</span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
