import { Link } from 'react-router-dom'
import { Mail, MapPin, Phone } from 'lucide-react'
import { ThemeToggle } from '../ThemeToggle'

export function Footer() {
  return (
    <footer className="mt-auto border-t border-line bg-surface text-foreground">
      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span className="rounded-docket bg-signal px-2 py-1 text-xs font-bold text-ink">SF</span>
              <span className="sf-display text-base font-bold">ServiceFlow</span>
            </div>
            <p className="text-xs leading-relaxed text-text-secondary">
              Clear steps. Better service. Connecting people with trusted local service providers across Sri Lanka.
            </p>
          </div>

          <div>
            <h4 className="mb-3 text-xs font-semibold text-foreground">Quick Links</h4>
            <ul className="space-y-2 text-xs text-text-secondary">
              <li><Link to="/companies" className="transition hover:text-foreground">Find a service</Link></li>
              <li><Link to="/client" className="transition hover:text-foreground">My Dashboard</Link></li>
              <li><Link to="/client/requests" className="transition hover:text-foreground">My Requests</Link></li>
              <li><Link to="/client/invoices" className="transition hover:text-foreground">My Invoices</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-xs font-semibold text-foreground">For Providers</h4>
            <ul className="space-y-2 text-xs text-text-secondary">
              <li><Link to="/get-started" className="transition hover:text-foreground">Become a Provider</Link></li>
              <li><Link to="/login" className="transition hover:text-foreground">Provider Sign In</Link></li>
              <li><Link to="/#how-it-works" className="transition hover:text-foreground">How it works</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="mb-3 text-xs font-semibold text-foreground">Contact</h4>
            <ul className="space-y-2 text-xs text-text-secondary">
              <li className="flex items-center gap-2"><Mail size={14} aria-hidden="true" /> serviceflow@gmail.com</li>
              <li className="flex items-center gap-2"><Phone size={14} aria-hidden="true" /> +94 11 234 5678</li>
              <li className="flex items-center gap-2"><MapPin size={14} aria-hidden="true" /> Colombo, Sri Lanka</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-3 text-xs text-text-secondary">
          <p>© {new Date().getFullYear()} ServiceFlow. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <ThemeToggle />
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer