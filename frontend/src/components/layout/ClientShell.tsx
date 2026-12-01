import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  ArrowUpRight, Bell, BriefcaseBusiness, Check, ChevronRight,
  ClipboardList, FileText, LayoutDashboard, LogOut, Menu, Receipt, Search,
  Settings, ShieldAlert, X,
} from 'lucide-react'
import { useSession } from '../../app/session'
import { AccountIdentity } from './AccountIdentity'
import { ThemeToggle } from '../ThemeToggle'
import { NotificationBell } from '../NotificationBell'
import { FlowAIBubble } from '../FlowAIBubble'
import { Footer } from './Footer'

const clientLinks = [
  { label: 'Dashboard', href: '/client', icon: LayoutDashboard },
  { label: 'Requests', href: '/client/requests', icon: ClipboardList },
  { label: 'Quotations', href: '/client/quotations', icon: FileText },
  { label: 'Jobs', href: '/client/jobs', icon: BriefcaseBusiness },
  { label: 'Invoices', href: '/client/invoices', icon: Receipt },
  { label: 'Disputes', href: '/client/disputes', icon: ShieldAlert },
  { label: 'Notifications', href: '/client/notifications', icon: Bell },
  { label: 'Profile', href: '/client/profile', icon: Settings },
]

export function Brand() {
  return (
    <Link to="/" className="sf-brand shrink-0 whitespace-nowrap" aria-label="ServiceFlow home">
      <img src="/sf-logo.png" alt="" className="sf-brand-mark" />
      <span>
        ServiceFlow<span className="sf-brand-dot">.</span>
      </span>
    </Link>
  )
}

export function ClientShell() {
  const { user, requestLogout: logout } = useSession()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const clientArea = location.pathname.startsWith('/client') && user?.role === 'client'
  const authArea = [
    '/login',
    '/get-started',
    '/register',
    '/change-password',
    '/verify-email',
    '/password-reset',
    '/pending-verification',
    '/provider-onboarding',
  ].includes(location.pathname)

  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo(0, 0)
    const section = clientLinks.find(
      link =>
        link.href !== '/client' &&
        (location.pathname.startsWith(link.href) || location.search.includes(`tab=${link.href.split('/').pop()}`)),
    )?.label
    document.title = `ServiceFlow · ${clientArea ? section || 'Dashboard' : authArea ? 'Your account' : 'Find your service'}`
  }, [location.pathname, location.search, clientArea, authArea])

  useEffect(() => {
    document.getElementById('main-content')?.focus({ preventScroll: true })
    if (location.hash) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView())
  }, [location.pathname, location.hash])

  const initials =
    user?.name
      .split(' ')
      .map(part => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'SF'

  const section =
    clientLinks.find(
      link =>
        link.href !== '/client' &&
        (location.pathname.startsWith(link.href) || location.search.includes(`tab=${link.href.split('/').pop()}`)),
    )?.label || 'Overview'

  const navigation = (
    <nav aria-label="App navigation" className="sf-workspace-nav">
      <p className="sf-nav-label">Workspace</p>
      {clientLinks.map(({ label, href, icon: Icon }) => {
        const active =
          href === '/client' ? !location.search.includes('tab=') : location.search.includes(`tab=${href.split('/').pop()}`)
        return (
          <NavLink
            key={href}
            to={href === '/client' ? href : `/client?tab=${href.split('/').pop()}`}
            className={`sf-nav-item ${active ? 'is-active' : ''}`}
          >
            <Icon size={18} aria-hidden="true" />
            <span className="truncate">{label}</span>
            <ChevronRight size={14} className="sf-nav-arrow" aria-hidden="true" />
          </NavLink>
        )
      })}
      <p className="sf-nav-label mt-6">Discover</p>
      <Link to="/companies" className="sf-nav-item">
        <Search size={18} aria-hidden="true" />
        <span>Find a service</span>
        <ArrowUpRight size={15} className="ml-auto" aria-hidden="true" />
      </Link>
    </nav>
  )

  return (
    <div className={clientArea ? 'sf-workspace' : 'sf-site'}>
      <a className="sf-skip" href="#main-content">
        Skip to content
      </a>

      {clientArea ? (
        <>
          <aside className="sf-workspace-sidebar">
            <div className="sf-sidebar-brand">
              <Brand />
            </div>
            {navigation}
            <div className="sf-sidebar-tip">
              <div className="sf-sidebar-tip-icon">
                <Check size={16} aria-hidden="true" />
              </div>
              <strong>Every step, in one place.</strong>
              <p>From your first request to your final invoice.</p>
              <Link to="/companies">
                Find your next service <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <div className="sf-sidebar-user">
              <span className="sf-avatar">{initials}</span>
              <div>
                <strong>{user.name}</strong>
                <span>Client account</span>
              </div>
              <button type="button" aria-label="Log out" onClick={logout}>
                <LogOut size={17} />
              </button>
            </div>
          </aside>

          <div className="sf-workspace-body">
            <header className="sf-workspace-topbar">
              <div className="sf-breadcrumb">
                <span>Client</span>
                <ChevronRight size={14} aria-hidden="true" />
                <strong>{section}</strong>
              </div>
              <div className="sf-client-top-actions ml-auto flex items-center gap-3">
                <Link to="/companies" className="sf-topbar-action sf-topbar-discover whitespace-nowrap">
                  <Search size={15} aria-hidden="true" />
                  <span>Find a service</span>
                </Link>
                <NotificationBell />
                <AccountIdentity />
                <ThemeToggle />
                <button type="button" onClick={logout} className="sf-small-button whitespace-nowrap" aria-label="Log out">
                  <LogOut size={15} aria-hidden="true" />
                  <span className="hidden sm:inline">Log out</span>
                </button>
              </div>
              <button
                className="sf-mobile-menu"
                type="button"
                aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
                aria-expanded={menuOpen}
                aria-controls="mobile-client-navigation"
                onClick={() => setMenuOpen(value => !value)}
              >
                {menuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </header>

            {menuOpen && (
              <div id="mobile-client-navigation" className="sf-mobile-drawer">
                <Brand />
                {navigation}
                <button type="button" onClick={logout} className="sf-mobile-signout">
                  <LogOut size={18} aria-hidden="true" />
                  Log out
                </button>
              </div>
            )}

            <main id="main-content" tabIndex={-1} className="sf-client-main">
              <Outlet />
            </main>
            <Footer />
          </div>

          <nav className="sf-bottom-nav" aria-label="Quick navigation">
            {clientLinks
              .filter(link => ['Dashboard', 'Requests', 'Jobs', 'Invoices'].includes(link.label))
              .map(({ href, label, icon: Icon }) => {
                const active =
                  href === '/client'
                    ? !location.search.includes('tab=')
                    : location.search.includes(`tab=${href.split('/').pop()}`)
                return (
                  <NavLink
                    key={href}
                    to={href === '/client' ? href : `/client?tab=${href.split('/').pop()}`}
                    className={active ? 'is-active' : ''}
                  >
                    <Icon size={19} aria-hidden="true" />
                    <span>{label === 'Dashboard' ? 'Overview' : label}</span>
                  </NavLink>
                )
              })}
          </nav>
        </>
      ) : (
        <>
          <header className="sf-public-header">
            <div className="sf-public-header-inner">
              <Brand />
              <nav aria-label="Main navigation" className="hidden md:flex items-center gap-7 text-sm font-medium">
                <NavLink className="sf-public-nav-link whitespace-nowrap shrink-0" to="/companies">
                  Find a service
                </NavLink>
                {!authArea && (
                  <Link className="sf-public-nav-link sf-how-link whitespace-nowrap shrink-0" to="/#how-it-works">
                    How it works
                  </Link>
                )}
                {!user && (
                  <Link className="sf-public-nav-link whitespace-nowrap shrink-0" to="/get-started">
                    Become a provider
                  </Link>
                )}
              </nav>
              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                <ThemeToggle />
                {user ? (
                  <>
                    <AccountIdentity />
                    <button
                      type="button"
                      onClick={logout}
                      className="sf-small-button whitespace-nowrap shrink-0"
                      aria-label="Log out"
                    >
                      <LogOut size={15} aria-hidden="true" />
                      <span>Log out</span>
                    </button>
                  </>
                ) : (
                  <>
                    <Link className="sf-public-nav-link whitespace-nowrap shrink-0 hidden sm:inline-block" to="/login">
                      Sign in
                    </Link>
                    <Link className="sf-small-button sf-small-button-dark whitespace-nowrap shrink-0" to="/get-started">
                      Get started
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  </>
                )}
              </div>
            </div>
          </header>

          <main id="main-content" tabIndex={-1} className={`sf-public-main ${authArea ? 'sf-account-main' : ''}`}>
            <Outlet />
          </main>

          <Footer />
        </>
      )}

      <FlowAIBubble />
    </div>
  )
}