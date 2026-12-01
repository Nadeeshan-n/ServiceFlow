import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Building2, MapPin, Search, ShieldCheck, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { ActionButton, EmptyState, SelectField, StarRating, TextField } from '../../components'
import { money, PageHeader, Resource, useResource } from '../../components/client-shared'
import { clientService } from '../../lib/client-service'
import { demoMode } from '../../lib/api'
import { getCompanyStartingPrice } from '../../lib/workflow-ui'

export function DirectoryPage() {
  const resource = useResource(() => clientService.companies())
  const [search, setSearch] = useState(new URLSearchParams(window.location.search).get('search') || '')
  const [service, setService] = useState('')
  const [sort, setSort] = useState('name')
  const location = useLocation()

  useEffect(() => {
    if (location.hash) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView())
  }, [location.hash])

  const companies = resource.data ?? []
  const services = [
    ...new Set(companies.flatMap(company => company.offerings.filter(offer => offer.active).map(offer => offer.name))),
  ]
  const minimum = (company: typeof companies[number]) => getCompanyStartingPrice(company) ?? Number.POSITIVE_INFINITY

  const filtered = companies
    .filter(
      company =>
        `${company.name} ${company.location} ${company.category} ${company.offerings.map(offer => offer.name).join(' ')}`
          .toLowerCase()
          .includes(search.toLowerCase().trim()) &&
        (!service || company.offerings.some(offer => offer.active && offer.name === service)),
    )
    .sort((a, b) => (sort === 'price' ? minimum(a) - minimum(b) : a.name.localeCompare(b.name)))

  function clear() {
    setSearch('')
    setService('')
    setSort('name')
  }

  return (
    <>
      <PageHeader
        eyebrow="Verified service marketplace"
        title="Find a trusted service company"
        description="Browse local teams by trade, location, and starting price. Approve your quotation before any work begins."
      >
        <span className="text-xs text-text-secondary">
          {demoMode ? 'Sample listings' : 'Live listings'} · Starting prices shown
        </span>
      </PageHeader>

      <section id="directory" aria-label="Company directory">
        <div className="sf-directory-controls">
          <div className="sf-search-field">
            <Search size={18} aria-hidden="true" />
            <TextField
              label="Search companies or locations"
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Company, service, or location…"
            />
          </div>
          <SelectField label="Service" value={service} onChange={event => setService(event.target.value)}>
            <option value="">All services</option>
            {services.map(value => (
              <option key={value}>{value}</option>
            ))}
          </SelectField>
          <SelectField label="Sort by" value={sort} onChange={event => setSort(event.target.value)}>
            <option value="name">Company name</option>
            <option value="price">Starting price: low to high</option>
          </SelectField>
        </div>

        <div className="sf-service-filters" aria-label="Quick service filters">
          <SlidersHorizontal size={16} aria-hidden="true" />
          <button type="button" aria-pressed={!service} onClick={() => setService('')}>
            All services
          </button>
          {services.map(value => (
            <button key={value} type="button" aria-pressed={service === value} onClick={() => setService(value)}>
              {value}
            </button>
          ))}
        </div>

        <Resource {...resource} retry={resource.reload}>
          <div className="sf-directory-count">
            <p>
              <strong className="sf-tabular">{filtered.length}</strong> {filtered.length === 1 ? 'company' : 'companies'}
              {demoMode ? ' · Sample listings' : ''}
            </p>
            {(search || service) && (
              <button type="button" onClick={clear}>
                Clear filters <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          {filtered.length ? (
            <div className="sf-company-grid">
              {filtered.map((company, index) => (
                <article key={company.id} className="sf-company-card">
                  <div className={`sf-company-card-top sf-company-tone-${index % 3}`}>
                    <span className="sf-company-symbol">
                      <Building2 size={22} strokeWidth={1.7} aria-hidden="true" />
                    </span>
                    <span className="sf-mono">{company.category}</span>
                    <ArrowUpRight size={18} className="ml-auto text-text-secondary" aria-hidden="true" />
                  </div>
                  <div className="sf-company-card-body">
                    <div className="sf-company-location">
                      <MapPin size={14} aria-hidden="true" />
                      <span>{company.location}</span>
                    </div>
                    <h3 className="flex items-center gap-2">
                      <Link to={`/companies/${company.id}`}>{company.name}</Link>
                      <span
                        className="rounded-docket bg-graphite p-1 text-white"
                        role="img"
                        aria-label="Verified provider"
                        title="Verified provider"
                      >
                        <ShieldCheck size={14} aria-hidden="true" />
                      </span>
                    </h3>
                    <p>{company.description}</p>
                    <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-secondary">
                      <StarRating rating={company.rating ?? 0} />
                      <span className="sf-tabular">{company.rating != null ? company.rating.toFixed(1) : 'New'}</span>
                      {company.rating != null && (
                        <span>
                          · {company.review_count ?? 0} review{(company.review_count ?? 0) === 1 ? '' : 's'}
                        </span>
                      )}
                      {company.completed_jobs != null && (
                        <span className="sf-tabular">
                          · {company.completed_jobs} job{company.completed_jobs === 1 ? '' : 's'} completed
                        </span>
                      )}
                    </p>
                    <div className="sf-offering-tags">
                      {company.offerings
                        .filter(offer => offer.active)
                        .slice(0, 3)
                        .map(offer => (
                          <span key={offer.id}>{offer.name}</span>
                        ))}
                    </div>
                    <div className="sf-company-card-bottom">
                      <div>
                        <small>Starting from</small>
                        <strong>{Number.isFinite(minimum(company)) ? money(minimum(company)) : 'Contact company'}</strong>
                      </div>
                      <Link className="sf-company-open" to={`/companies/${company.id}`} aria-label={`View company ${company.name}`}>
                        <ArrowRight size={18} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No matching companies"
              description="Try another service or location. You can also clear your filters to browse every company."
            >
              <ActionButton onClick={clear}>Clear filters</ActionButton>
            </EmptyState>
          )}
        </Resource>
      </section>

      <section className="sf-directory-cta mt-12">
        <div>
          <Sparkles size={22} aria-hidden="true" />
          <h2>Want to list your services on ServiceFlow?</h2>
          <p>Create a company or individual provider account to receive client requests.</p>
        </div>
        <Link className="sf-primary-link" to="/get-started">
          Create your account <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </section>
    </>
  )
}
