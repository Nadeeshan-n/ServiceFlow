import { useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import { Notice, dateTime } from './client-shared'
import { providerService } from '../lib/provider-service'
import type { NotificationRow } from '../types/provider'

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [items, setItems] = useState<NotificationRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    async function tick() {
      try {
        const r = await providerService.unreadNotificationCount()
        if (alive) setUnread(r.unread_count)
      } catch {
        /* silent */
      }
    }
    tick()
    const id = window.setInterval(tick, 30000)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, unreadOnly])

  useEffect(() => {
    if (!open) return
    function onClick(e: MouseEvent) {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  async function load() {
    setLoading(true)
    setError('')
    try {
      const r = await providerService.listNotifications({ unread_only: unreadOnly, limit: 100 })
      setItems(r.items)
    } catch (c) {
      setError((c as Error).message)
    } finally {
      setLoading(false)
    }
  }

  async function markRead(id: number) {
    try {
      await providerService.markNotificationRead(id)
      setItems(prev => prev.map(n => (n.id === id ? { ...n, is_read: true } : n)))
      setUnread(u => Math.max(0, u - 1))
    } catch (c) {
      setError((c as Error).message)
    }
  }

  async function markAll() {
    try {
      await providerService.markAllNotificationsRead()
      setItems(prev => prev.map(n => ({ ...n, is_read: true })))
      setUnread(0)
    } catch (c) {
      setError((c as Error).message)
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
        className="relative grid h-[38px] w-[38px] place-items-center rounded-docket border border-border bg-surface text-foreground transition-colors hover:border-[var(--sf-border-strong)] hover:bg-wash"
      >
        <Bell size={17} aria-hidden="true" />
        {unread > 0 && (
          <span className="sf-tabular absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full border border-[var(--sf-error)] bg-[var(--sf-error-bg)] px-1 text-[11px] font-semibold text-[var(--sf-error)]">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-12 z-50 w-[360px] max-w-[90vw] overflow-hidden rounded-docket border border-border bg-surface-popover text-foreground shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <strong className="sf-display text-sm font-semibold">Notifications</strong>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setUnreadOnly(v => !v)}
                className={`rounded-docket border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  unreadOnly
                    ? 'border-signal-hover bg-signal text-ink'
                    : 'border-border bg-surface text-text-secondary hover:text-foreground'
                }`}
              >
                {unreadOnly ? 'Unread only' : 'All'}
              </button>
              <button
                type="button"
                onClick={markAll}
                disabled={unread === 0}
                className="rounded-docket border border-border bg-surface px-2.5 py-1 text-xs font-medium whitespace-nowrap text-foreground hover:bg-wash disabled:opacity-50"
              >
                Mark all read
              </button>
            </div>
          </div>

          <div className="max-h-[400px] overflow-y-auto divide-y divide-line">
            {error && (
              <div className="p-3">
                <Notice error>{error}</Notice>
              </div>
            )}
            {loading && <p className="p-4 text-sm text-text-secondary">Loading…</p>}
            {!loading && !error && items.length === 0 && (
              <p className="p-5 text-center text-sm text-text-secondary">
                {unreadOnly ? 'No unread notifications.' : 'No notifications yet.'}
              </p>
            )}
            {!loading &&
              items.map(n => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.is_read) void markRead(n.id)
                  }}
                  className={`block w-full px-4 py-3 text-left transition-colors ${
                    n.is_read
                      ? 'bg-surface hover:bg-wash/50'
                      : 'bg-[var(--sf-info-bg)]/50 hover:bg-[var(--sf-info-bg)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <strong className="text-[13px] font-semibold text-foreground">{n.title}</strong>
                    {!n.is_read && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--sf-info)]" aria-hidden="true" />
                    )}
                  </div>
                  <p className="mt-1 text-[13px] text-text-secondary">{n.message}</p>
                  <p className="mt-1.5 text-xs text-text-secondary">
                    {n.type} · {dateTime(n.created_at)}
                  </p>
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}