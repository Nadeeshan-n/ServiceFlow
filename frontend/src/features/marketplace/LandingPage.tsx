import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import {
  ArrowRight,
  Car,
  CheckCircle2,
  Droplets,
  FileText,
  Hammer,
  Lock,
  MessageSquareText,
  PaintRoller,
  Plug,
  ShieldCheck,
  Sparkles,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { StarRating } from '../../components'
import { useResource } from '../../components/client-shared'
import { clientService } from '../../lib/client-service'
import {
  countProvidersForService,
  DEMO_REVIEWS,
  getVisibleReviewWindow,
  HOW_IT_WORKS_STEPS,
  LANDING_CATEGORIES,
  type AudiencePath,
  type CategoryId,
} from './landing/catalog'

const CATEGORY_ICONS: Record<CategoryId, LucideIcon> = {
  plumbing: Droplets,
  electrical: Zap,
  'ac-cooling': Wind,
  'appliance-repair': Plug,
  cleaning: Sparkles,
  'painting-renovation': PaintRoller,
  'carpentry-handyman': Hammer,
  'vehicle-services': Car,
}

const HERO_CARDS = [
  {
    code: 'SF-1042',
    category: 'Plumbing',
    title: 'Leak Repair',
    status: 'Quotation approved',
    detail: 'Upfront price confirmed',
  },
  {
    code: 'SF-1048',
    category: 'Electrical',
    title: 'Switchboard Upgrades',
    status: 'Technician scheduled',
    detail: 'Tomorrow, 10:00 AM',
  },
  {
    code: 'SF-1051',
    category: 'AC & Cooling',
    title: 'AC Service & Gas Refill',
    status: 'Job completed',
    detail: 'Invoice issued & paid',
  },
] as const

const AI_POINTS = [
  'Answers client questions directly from each provider’s uploaded public policy documents.',
  'Providers can ask about their jobs, quotations, and unpaid invoices in plain language.',
  'Read-only and strictly provider-scoped — private policies are never searched.',
] as const

export function LandingPage() {
  const companiesResource = useResource(() => clientService.companies())
  const companies = companiesResource.data ?? []

  const [selectedCategoryId, setSelectedCategoryId] = useState<CategoryId>('plumbing')
  const [audience, setAudience] = useState<AudiencePath>('client')
  const [reviewIndex, setReviewIndex] = useState(0)

  const categoryTabId = useId()
  const audienceTabId = useId()

  useEffect(() => {
    if (DEMO_REVIEWS.length <= 1) return
    const timer = window.setInterval(() => {
      setReviewIndex(current => (current + 1) % DEMO_REVIEWS.length)
    }, 4000)
    return () => window.clearInterval(timer)
  }, [])

  const activeCategory =
    LANDING_CATEGORIES.find(category => category.id === selectedCategoryId) ?? LANDING_CATEGORIES[0]

  const visibleReviews = getVisibleReviewWindow(DEMO_REVIEWS, reviewIndex, 3)
  const steps = HOW_IT_WORKS_STEPS[audience]

  function onCategoryKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offsets: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      Home: -index,
      End: LANDING_CATEGORIES.length - 1 - index,
    }
    if (!(event.key in offsets)) return
    event.preventDefault()
    const nextIndex =
      (index + offsets[event.key] + LANDING_CATEGORIES.length) % LANDING_CATEGORIES.length
    const nextCategory = LANDING_CATEGORIES[nextIndex]
    setSelectedCategoryId(nextCategory.id)
    const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    buttons?.[nextIndex]?.focus()
  }

  function onAudienceKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys: AudiencePath[] = ['client', 'provider']
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : (index + 1) % 2
    setAudience(keys[nextIndex])
    const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    buttons?.[nextIndex]?.focus()
  }

  return (
    <div className="sf-lp">
      {/* 1. HERO — CSS-animated, zero user interaction */}
      <section className="sf-lp-hero" aria-labelledby="lp-hero-heading">
        <div className="sf-lp-hero-copy">
          <p className="sf-eyebrow">Verified local services</p>
          <h1 id="lp-hero-heading" className="sf-display sf-headline-balance sf-lp-hero-title">
            Trusted service work, from <span className="sf-marker">request</span> to invoice.
          </h1>
          <p className="sf-lp-hero-sub">
            Compare verified local companies, approve upfront quotations, and track every job in one clear workflow.
          </p>
        </div>

        <div className="sf-lp-visual" aria-hidden="true">
          <div className="sf-lp-pipeline">
            <div className="sf-lp-pipeline-track">
              <span className="sf-lp-pipeline-pulse" />
            </div>
            <div className="sf-lp-pipeline-nodes">
              <span>Request</span>
              <span>Quotation</span>
              <span>Scheduled</span>
              <span>Invoice</span>
            </div>
          </div>

          <div className="sf-lp-float-stack">
            {HERO_CARDS.map((card, idx) => (
              <div
                key={card.code}
                className={`sf-lp-float-card sf-lp-float-card-${idx + 1}`}
              >
                <div className="sf-lp-float-head">
                  <span className="sf-mono">{card.code}</span>
                  <span>{card.category}</span>
                </div>
                <strong className="sf-display">{card.title}</strong>
                <div className="sf-lp-float-meta">
                  <CheckCircle2 size={14} className="text-[var(--sf-success)]" />
                  <span>{card.status}</span>
                  <span>·</span>
                  <span>{card.detail}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. CATEGORIES + SERVICES — Interactive category tabs, display-only service cards */}
      <section className="sf-lp-section" aria-labelledby="lp-categories-heading">
        <div className="sf-lp-section-head">
          <p className="sf-eyebrow">Service categories</p>
          <h2 id="lp-categories-heading" className="sf-display sf-headline-balance">
            Browse services by trade
          </h2>
        </div>

        <div
          className="sf-lp-cat-strip"
          role="tablist"
          aria-label="Service categories"
        >
          {LANDING_CATEGORIES.map((category, index) => {
            const Icon = CATEGORY_ICONS[category.id]
            const selected = category.id === activeCategory.id
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                id={`${categoryTabId}-${category.id}`}
                aria-selected={selected}
                aria-controls={`${categoryTabId}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setSelectedCategoryId(category.id)}
                onKeyDown={event => onCategoryKeyDown(event, index)}
                className={`sf-lp-cat-tab ${selected ? 'is-selected' : ''}`}
              >
                <span className="sf-lp-cat-icon">
                  <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="sf-lp-cat-label">{category.label}</span>
              </button>
            )
          })}
        </div>

        <div
          role="tabpanel"
          id={`${categoryTabId}-panel`}
          aria-labelledby={`${categoryTabId}-${activeCategory.id}`}
          className="sf-lp-services-grid"
        >
          {activeCategory.services.map(serviceName => {
            const count = countProvidersForService(companies, serviceName)
            return (
              <div key={serviceName} className="sf-lp-service-card">
                <h3 className="sf-display">{serviceName}</h3>
                {count > 0 && (
                  <p className="sf-tabular">
                    {count} {count === 1 ? 'provider' : 'providers'}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* 3. ABOUT THE AI — Static informational section, zero chat/inputs */}
      <section className="sf-lp-section sf-lp-ai-section" aria-labelledby="lp-ai-heading">
        <div className="sf-lp-ai-layout">
          <div className="sf-lp-ai-copy">
            <p className="sf-eyebrow">Flow AI</p>
            <h2 id="lp-ai-heading" className="sf-display sf-headline-balance">
              Built-in policy and business clarity, without guesswork.
            </h2>
            <ul className="sf-lp-ai-points">
              {AI_POINTS.map(point => (
                <li key={point}>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="sf-lp-ai-diagram" aria-hidden="true">
            <div className="sf-lp-ai-node">
              <span className="sf-lp-ai-badge">
                <FileText size={18} />
              </span>
              <div>
                <strong className="sf-display">Uploaded Policy PDF</strong>
                <p>Public documents &amp; terms</p>
              </div>
            </div>

            <div className="sf-lp-ai-arrow">
              <ArrowRight size={16} />
            </div>

            <div className="sf-lp-ai-node sf-lp-ai-node-mid">
              <span className="sf-lp-ai-badge">
                <Lock size={18} />
              </span>
              <div>
                <strong className="sf-display">Scoped Read-Only Check</strong>
                <p>Single-provider boundary</p>
              </div>
            </div>

            <div className="sf-lp-ai-arrow">
              <ArrowRight size={16} />
            </div>

            <div className="sf-lp-ai-node">
              <span className="sf-lp-ai-badge is-signal">
                <MessageSquareText size={18} />
              </span>
              <div>
                <strong className="sf-display">Grounded Answer</strong>
                <p>Plain language + page citation</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. HOW IT WORKS — Clients / Providers chooser + 4 display-only numbered steps */}
      <section className="sf-lp-section" id="how-it-works" aria-labelledby="lp-how-heading">
        <div className="sf-lp-how-head">
          <div>
            <p className="sf-eyebrow">How it works</p>
            <h2 id="lp-how-heading" className="sf-display sf-headline-balance">
              Four clear steps from start to finish
            </h2>
          </div>

          <div className="sf-lp-chooser" role="tablist" aria-label="Choose workflow view">
            <button
              type="button"
              role="tab"
              id={`${audienceTabId}-client`}
              aria-selected={audience === 'client'}
              aria-controls={`${audienceTabId}-panel`}
              tabIndex={audience === 'client' ? 0 : -1}
              onClick={() => setAudience('client')}
              onKeyDown={event => onAudienceKeyDown(event, 0)}
              className={`sf-lp-chooser-btn ${audience === 'client' ? 'is-active' : ''}`}
            >
              For Clients
            </button>
            <button
              type="button"
              role="tab"
              id={`${audienceTabId}-provider`}
              aria-selected={audience === 'provider'}
              aria-controls={`${audienceTabId}-panel`}
              tabIndex={audience === 'provider' ? 0 : -1}
              onClick={() => setAudience('provider')}
              onKeyDown={event => onAudienceKeyDown(event, 1)}
              className={`sf-lp-chooser-btn ${audience === 'provider' ? 'is-active' : ''}`}
            >
              For Providers
            </button>
          </div>
        </div>

        <ol
          role="tabpanel"
          id={`${audienceTabId}-panel`}
          aria-labelledby={`${audienceTabId}-${audience}`}
          className="sf-lp-steps-grid"
        >
          {steps.map((step, index) => (
            <li key={step.title} className="sf-lp-step-card">
              <span className="sf-mono sf-lp-step-num">0{index + 1}</span>
              <h3 className="sf-display">{step.title}</h3>
              <p>{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 5. CLIENT REVIEWS — Auto-playing non-clickable slider, no arrows, no dots, no controls */}
      <section className="sf-lp-section" aria-labelledby="lp-reviews-heading">
        <div className="sf-lp-reviews-head">
          <div>
            <p className="sf-eyebrow">Client reviews</p>
            <h2 id="lp-reviews-heading" className="sf-display sf-headline-balance">
              Feedback from completed jobs
            </h2>
          </div>
          <p className="sf-lp-reviews-note">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Sample client reviews</span>
          </p>
        </div>

        <div className="sf-lp-reviews-viewport" aria-live="off">
          <div key={reviewIndex} className="sf-lp-reviews-track">
            {visibleReviews.map(review => (
              <article key={`${review.id}-${reviewIndex}`} className="sf-lp-review-card">
                <div className="sf-lp-review-top">
                  <div>
                    <strong className="sf-display">{review.name}</strong>
                    <p className="sf-lp-review-service">{review.service}</p>
                  </div>
                  <StarRating rating={review.rating} size={14} />
                </div>
                <p className="sf-lp-review-quote">“{review.quote}”</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
