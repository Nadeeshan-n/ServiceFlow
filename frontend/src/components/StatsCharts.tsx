import type { ReactNode } from 'react'
import { BarChart3, Star } from 'lucide-react'
import { StarRating, SurfaceCard } from './index'
import type { BarDatum, DonutSegment, RatingsBreakdown } from '../lib/stats'

export function ChartEmptyState({ message }: { message: string }) {
  return (
    <div className="flex min-h-[140px] flex-col items-center justify-center rounded-docket border border-dashed border-border bg-paper px-4 py-6 text-center">
      <BarChart3 size={20} className="mb-2 text-text-secondary" aria-hidden="true" />
      <p className="text-sm text-text-secondary">{message}</p>
    </div>
  )
}

export function ChartCard({
  title,
  subtitle,
  rightMeta,
  emptyMessage,
  isEmpty = false,
  children,
}: {
  title: string
  subtitle?: string
  rightMeta?: ReactNode
  emptyMessage?: string
  isEmpty?: boolean
  children: ReactNode
}) {
  return (
    <SurfaceCard className="flex flex-col p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="sf-display text-base font-semibold text-foreground">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-text-secondary">{subtitle}</p>}
        </div>
        {rightMeta && <div className="shrink-0 text-right">{rightMeta}</div>}
      </div>
      <div className="flex-1">
        {isEmpty && emptyMessage ? <ChartEmptyState message={emptyMessage} /> : children}
      </div>
    </SurfaceCard>
  )
}

export function VerticalBarChart({
  data,
  formatValue = value => String(value),
  highlightPeak = true,
  ariaLabel,
  height = 176,
}: {
  data: BarDatum[]
  formatValue?: (value: number) => string
  highlightPeak?: boolean
  ariaLabel: string
  height?: number
}) {
  const maxVal = Math.max(...data.map(d => d.value), 0)
  const safeMax = maxVal > 0 ? maxVal : 1
  const svgWidth = 420
  const svgHeight = height
  const topPad = 24
  const bottomPad = 28
  const plotHeight = svgHeight - topPad - bottomPad
  const step = svgWidth / Math.max(data.length, 1)
  const barWidth = Math.min(34, Math.max(16, step * 0.52))

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={ariaLabel}
      >
        {[0, 0.5, 1].map((ratio, idx) => {
          const y = topPad + plotHeight * (1 - ratio)
          return (
            <line
              key={idx}
              x1={0}
              x2={svgWidth}
              y1={y}
              y2={y}
              stroke="var(--sf-line)"
              strokeWidth={1}
              strokeDasharray={ratio === 0 ? undefined : '3 3'}
            />
          )
        })}

        {data.map((datum, idx) => {
          const cx = step * idx + step / 2
          const rawHeight = datum.value > 0 ? Math.max(4, (datum.value / safeMax) * plotHeight) : 0
          const x = cx - barWidth / 2
          const y = topPad + plotHeight - rawHeight
          const isPeak = highlightPeak && maxVal > 0 && datum.value === maxVal

          return (
            <g key={datum.key}>
              <rect
                x={x}
                y={topPad}
                width={barWidth}
                height={plotHeight}
                rx={3}
                fill="var(--sf-chart-track)"
                opacity={0.45}
              />
              {rawHeight > 0 && (
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={rawHeight}
                  rx={3}
                  fill={isPeak ? 'var(--sf-signal)' : 'var(--sf-chart-bar)'}
                >
                  <title>{`${datum.label}: ${formatValue(datum.value)}`}</title>
                </rect>
              )}
              {datum.value > 0 && (
                <text
                  x={cx}
                  y={y - 6}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={600}
                  fill="var(--sf-ink)"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatValue(datum.value)}
                </text>
              )}
              <text
                x={cx}
                y={svgHeight - 8}
                textAnchor="middle"
                fontSize={11}
                fill="var(--sf-text-2)"
              >
                {datum.label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function DonutChart({
  segments,
  total,
  totalLabel = 'Total',
  ariaLabel,
}: {
  segments: DonutSegment[]
  total: number
  totalLabel?: string
  ariaLabel: string
}) {
  const radius = 46
  const circumference = 2 * Math.PI * radius
  const safeTotal = total > 0 ? total : 1

  let cumulativeOffset = 0
  const arcs = segments
    .filter(seg => seg.count > 0)
    .map(seg => {
      const length = (seg.count / safeTotal) * circumference
      const offset = -cumulativeOffset
      cumulativeOffset += length
      return { ...seg, length, offset }
    })

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90" role="img" aria-label={ariaLabel}>
          <circle
            cx={66}
            cy={66}
            r={radius}
            fill="none"
            stroke="var(--sf-chart-track)"
            strokeWidth={16}
          />
          {arcs.map(arc => (
            <circle
              key={arc.key}
              cx={66}
              cy={66}
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={16}
              strokeDasharray={`${arc.length} ${circumference - arc.length}`}
              strokeDashoffset={arc.offset}
              strokeLinecap="butt"
            >
              <title>{`${arc.label}: ${arc.count}`}</title>
            </circle>
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="sf-display sf-tabular text-2xl font-bold leading-none text-foreground">{total}</span>
          <span className="mt-1 text-[11px] font-medium text-text-secondary">{totalLabel}</span>
        </div>
      </div>

      <ul className="w-full flex-1 space-y-2.5">
        {segments.map(seg => {
          const share = total > 0 ? Math.round((seg.count / total) * 100) : 0
          return (
            <li key={seg.key} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 text-foreground">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: seg.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{seg.label}</span>
              </span>
              <span className="sf-tabular shrink-0 text-xs font-semibold text-foreground">
                {seg.count}{' '}
                <span className="font-normal text-text-secondary">({share}%)</span>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function HorizontalBarRow({
  label,
  valueText,
  percent,
  accent = false,
  prefix,
}: {
  label: string
  valueText: string
  percent: number
  accent?: boolean
  prefix?: string
}) {
  const clamped = Math.max(0, Math.min(100, percent))
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-baseline gap-2 font-medium text-foreground">
          {prefix && <span className="sf-mono shrink-0 text-xs text-text-secondary">{prefix}</span>}
          <span className="truncate">{label}</span>
        </span>
        <span className="sf-tabular shrink-0 text-xs font-semibold text-foreground">{valueText}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-[3px] bg-[var(--sf-chart-track)]">
        <div
          className="h-full rounded-[3px] transition-all duration-200"
          style={{
            width: `${clamped}%`,
            backgroundColor: accent ? 'var(--sf-signal)' : 'var(--sf-chart-bar)',
          }}
        />
      </div>
    </div>
  )
}

export function RatingsBreakdownView({
  breakdown,
  compact = false,
}: {
  breakdown: RatingsBreakdown
  compact?: boolean
}) {
  if (breakdown.total === 0 || breakdown.average === null) {
    return compact ? (
      <p className="text-xs text-text-secondary">No ratings yet.</p>
    ) : (
      <ChartEmptyState message="No customer ratings recorded yet." />
    )
  }

  return (
    <div className={compact ? 'space-y-2' : 'space-y-4'}>
      {!compact && (
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
          <div className="flex items-baseline gap-2.5">
            <span className="sf-display sf-tabular text-3xl font-bold text-foreground">
              {breakdown.average.toFixed(1)}
            </span>
            <span className="text-xs text-text-secondary">/ 5</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <StarRating rating={breakdown.average} size={14} />
            <span className="sf-tabular">
              {breakdown.total} rating{breakdown.total === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      )}

      <div className={compact ? 'space-y-1.5' : 'space-y-2.5'}>
        {breakdown.buckets.map(bucket => (
          <div key={bucket.stars} className="flex items-center gap-2.5 text-xs">
            <span className="sf-tabular inline-flex w-8 shrink-0 items-center justify-end gap-0.5 font-medium text-text-secondary">
              {bucket.stars}
              <Star size={11} className="text-signal-text" fill="currentColor" aria-hidden="true" />
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded-[3px] bg-[var(--sf-chart-track)]">
              <div
                className="h-full rounded-[3px]"
                style={{
                  width: `${bucket.percent}%`,
                  backgroundColor: 'var(--sf-signal)',
                }}
              />
            </div>
            <span className="sf-tabular w-7 shrink-0 text-right font-semibold text-foreground">
              {bucket.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
