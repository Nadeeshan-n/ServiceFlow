import { useState, type FormEvent } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { ActionButton, SelectField, SurfaceCard, TextAreaField } from '../../components'
import { Notice, Resource, useResource } from '../../components/client-shared'
import { clientFeedback } from '../../lib/client-feedback'
import { demoMode } from '../../lib/api'

export function ReviewForm({ jobId }: { jobId: string }) {
  const resource = useResource(() => clientFeedback.reviewForJob(jobId), [jobId])
  const [rating, setRating] = useState('5')
  const [comment, setComment] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError('')
    try {
      await clientFeedback.review(jobId, Number(rating), comment)
      resource.reload()
    } catch (cause) {
      setError((cause as Error).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <SurfaceCard className="space-y-4 p-6">
      <h2 className="sf-display text-lg font-semibold">Review your completed service</h2>
      <Resource {...resource} retry={resource.reload}>
        {resource.data ? (
          <Notice>
            {demoMode ? 'Your sample review was saved.' : 'Your review was saved.'}{' '}
            {resource.data.rating} / 5 — {resource.data.comment}
          </Notice>
        ) : (
          <form className="space-y-4" onSubmit={submit}>
            {demoMode && <Notice>Sample reviews appear on the company profile during this demo session.</Notice>}
            <SelectField label="Rating" value={rating} onChange={event => setRating(event.target.value)}>
              {[5, 4, 3, 2, 1].map(value => (
                <option key={value} value={value}>{value} out of 5</option>
              ))}
            </SelectField>
            <TextAreaField
              label="Your review"
              required
              minLength={10}
              maxLength={1000}
              value={comment}
              onChange={event => setComment(event.target.value)}
            />
            {error && <Notice error>{error}</Notice>}
            <ActionButton variant="stamp" type="submit" disabled={pending || comment.trim().length < 10}>
              {pending ? 'Saving…' : 'Submit review'}
            </ActionButton>
          </form>
        )}
      </Resource>
    </SurfaceCard>
  )
}

export function DisputeForm({ kind, recordId }: { kind: 'request' | 'job'; recordId: string }) {
  const resource = useResource(() => clientFeedback.disputes(kind, recordId), [kind, recordId])
  const [expanded, setExpanded] = useState(false)
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError('')
    try {
      await clientFeedback.dispute(kind, recordId, reason)
      setExpanded(false)
      resource.reload()
    } catch (cause) {
      setError((cause as Error).message)
    } finally {
      setPending(false)
    }
  }

  const hasExisting = (resource.data?.length ?? 0) > 0

  return (
    <SurfaceCard className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="sf-display text-lg font-semibold">Report an issue with this {kind}</h2>
          <p className="mt-0.5 text-xs text-text-secondary">
            Need support or dispute resolution? Submit details for admin review.
          </p>
        </div>
        {!hasExisting && (
          <ActionButton
            variant="stub"
            size="small"
            icon={expanded ? ChevronUp : ChevronDown}
            onClick={() => setExpanded(prev => !prev)}
            aria-expanded={expanded}
          >
            {expanded ? 'Hide form' : 'Report issue'}
          </ActionButton>
        )}
      </div>

      {hasExisting && (
        <div className="space-y-3">
          {resource.data!.map(dispute => (
            <Notice key={dispute.id}>
              {demoMode ? 'Sample dispute open' : `Dispute ${dispute.status.toLowerCase().replaceAll('_', ' ')}`} · {dispute.reason}
            </Notice>
          ))}
        </div>
      )}

      {(expanded || hasExisting) && !hasExisting && (
        <div className="border-t border-line pt-4">
          {kind === 'request' && !demoMode ? (
            <Notice>Disputes can only be opened on a completed job.</Notice>
          ) : (
            <Resource {...resource} retry={resource.reload}>
              <form className="space-y-4" onSubmit={submit}>
                {demoMode && (
                  <Notice>This sample submission does not notify the company or an administrator.</Notice>
                )}
                <TextAreaField
                  label="Describe the issue"
                  required
                  minLength={10}
                  maxLength={2000}
                  value={reason}
                  onChange={event => setReason(event.target.value)}
                />
                {error && <Notice error>{error}</Notice>}
                <ActionButton variant="stamp" type="submit" disabled={pending || reason.trim().length < 10}>
                  {pending ? 'Submitting…' : 'Submit dispute'}
                </ActionButton>
              </form>
            </Resource>
          )}
        </div>
      )}
    </SurfaceCard>
  )
}
