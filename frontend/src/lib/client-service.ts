import { demoAccount, requireDemo } from './demo-account'
import { api, apiBlob, ApiError, demoMode, getAccessToken, liveApiMode, setAccessToken, uploadFile } from './api'
import type { Company, Invoice, Job, PolicyAnswer, Quote, RequestInput, RequestMessage, RequestRecord, Session, User, Role } from '../types/client'

type BackendUser = Omit<User, 'id' | 'role'> & { id: string | number; role: string }
type ApiProviderSummary = { id: number; name: string; description?: string | null; accepting_requests?: boolean; rating?: number | null; completed_jobs?: number | null; review_count?: number; starting_price?: number | string | null; services?: { id: number; service_id: number; service_name: string; description?: string | null; starting_price: number | string }[] }
type ApiProviderDetail = ApiProviderSummary & { type?: string; email?: string | null; phone?: string | null; address?: string | null; areas?: unknown[]; review_count?: number; created_at?: string | null; quotation_approval_rate?: number | null; policies?: { id: number; title: string; policy_type: string }[]; services?: { id: number; service_id: number; service_name: string; description?: string | null; starting_price: number }[] }
type ApiService = { id: number; name: string; category?: string | null }
type ApiRequest = { id: number; client_id: number; provider_id: number; service_id: number; description: string; preferred_date: string; preferred_time?: string | null; address: string; latitude?: number | null; longitude?: number | null; status: string; attachments?: { id: number; request_id: number; file_name: string; content_type: string; created_at: string }[] }
type ApiRequestList = { items: ApiRequest[]; total: number; limit: number; offset: number }
type ApiQuotationItem = { description: string; quantity: number | string; unit_price: number | string }
type ApiQuotation = { id: number; request_id: number; status: string; total_amount: number | string; items: ApiQuotationItem[] }
type ApiJob = { id: number; request_id: number; quotation_id: number; provider_id: number; schedule_date?: string | null; schedule_time?: string | null; schedule_status: string; status: string }
type ApiJobList = { items: ApiJob[]; total: number; limit: number; offset: number }
type ApiInvoice = { id: number; job_id: number; invoice_number: string; total_amount: number | string; downpayment_amount: number | string; paid_amount: number | string; payment_status: string }
type ApiInvoiceList = { items: ApiInvoice[]; total: number; limit: number; offset: number }
type ApiMessage = { id: number; request_id: number; sender_user_id: number; message_text: string; created_at: string }
type ApiMessageList = { items: ApiMessage[]; total: number; limit: number; offset: number }
type ApiNotification = { id: number; user_id: number; title: string; message: string; type: string; is_read: boolean; created_at: string }
type ApiNotificationList = { items: ApiNotification[]; page: number; limit: number; total: number; total_pages: number }
export type ClientNotification = { id: string; title: string; message: string; type: string; is_read: boolean; created_at: string }
function normalizeUser(value: BackendUser): User {
  const roles: Record<string, Role> = { CLIENT: 'client', COMPANY_MANAGER: 'manager', INDIVIDUAL_PROVIDER: 'manager', EMPLOYEE: 'employee', SYSTEM_ADMIN: 'admin', client: 'client', manager: 'manager', employee: 'employee', admin: 'admin' }
  const role = roles[value.role]
  if (!role) throw new ApiError('This account role is not supported by the current release.', 403)
  return { ...value, id: String(value.id), role, provider_kind: value.role === 'INDIVIDUAL_PROVIDER' ? 'individual' : value.role === 'COMPANY_MANAGER' ? 'company' : value.provider_kind }
}

function providerSummary(value: ApiProviderSummary): Company {
  return {
    id: String(value.id), name: value.name, category: 'Service provider', location: 'Service area available on profile',
    description: value.description || 'This provider has not added a public description yet.', phone: '', email: '',
    offerings: (value.services || []).map(service => ({
      id: String(service.service_id), name: service.service_name, starting_price: Number(service.starting_price), active: true,
    })), completed_jobs: value.completed_jobs ?? undefined, rating: value.rating ?? null, review_count: value.review_count ?? 0,
    starting_price: value.starting_price != null ? Number(value.starting_price) : null,
  }
}

function providerDetail(value: ApiProviderDetail): Company {
  const areas = (value.areas || []).map(area => typeof area === 'string' ? area : '').filter(Boolean)
  return {
    ...providerSummary(value), location: value.address || areas.join(', ') || 'Service area available on request',
    phone: value.phone || '', email: value.email || '', rating: value.rating ?? null, review_count: value.review_count ?? 0,
    created_at: value.created_at ?? undefined,
    quotation_approval_rate: value.quotation_approval_rate ?? undefined,
    policies: (value.policies || []).map(policy => ({ id: policy.id, title: policy.title, policy_type: policy.policy_type })),
    focus_areas: areas,
    offerings: (value.services || []).map(service => ({
      id: String(service.service_id), name: service.service_name, starting_price: Number(service.starting_price), active: true,
    })),
  }
}

function requestRecord(value: ApiRequest, providers: Map<number, ApiProviderSummary>, services: Map<number, ApiService>): RequestRecord {
  const provider = providers.get(value.provider_id)
  const service = services.get(value.service_id)
  return {
    id: String(value.id), client_id: String(value.client_id), company_id: String(value.provider_id),
    company_name: provider?.name || 'Service provider', service: service?.name || 'Requested service',
    description: value.description, address: value.address, preferred_date: value.preferred_date,
    preferred_time: value.preferred_time || undefined, latitude: value.latitude ?? undefined, longitude: value.longitude ?? undefined,
    status: value.status as RequestRecord['status'],
    attachments: (value.attachments || []).map(attachment => ({ id: String(attachment.id), file_name: attachment.file_name, content_type: attachment.content_type, created_at: attachment.created_at })),
  }
}

function normalizeJob(value: ApiJob, record?: RequestRecord): Job {
  const status = value.schedule_status === 'PENDING' && value.status === 'JOB_CREATED' ? 'SCHEDULE_PROPOSED' : value.schedule_status === 'CONFIRMED' && value.status === 'JOB_CREATED' ? 'SCHEDULE_CONFIRMED' : value.status as Job['status']
  return {
    id: String(value.id), request_id: String(value.request_id), quotation_id: String(value.quotation_id),
    company_name: record?.company_name || 'Service provider', service: record?.service || 'Requested service',
    status, appointment: value.schedule_date && value.schedule_time ? `${value.schedule_date}T${value.schedule_time}+05:30` : undefined,
    address: record?.address || '',
  }
}

function normalizeInvoice(value: ApiInvoice, job?: Job, items: Invoice['items'] = []): Invoice {
  return {
    id: String(value.id), job_id: String(value.job_id),
    company_name: job?.company_name || 'Service provider', service: job?.service || 'Requested service',
    total: Number(value.total_amount), status: value.payment_status as Invoice['status'], items,
    invoice_number: value.invoice_number, downpayment_amount: Number(value.downpayment_amount), paid_amount: Number(value.paid_amount),
  }
}

function normalizeMessage(value: ApiMessage): RequestMessage {
  return { id: String(value.id), request_id: String(value.request_id), sender_user_id: String(value.sender_user_id), message_text: value.message_text, created_at: value.created_at }
}

async function dataUrlToFile(photo: { name: string; type: string; data_url: string }): Promise<File> {
  const blob = await fetch(photo.data_url).then(response => response.blob())
  return new File([blob], photo.name, { type: photo.type || blob.type })
}

const demoMessages: Record<string, RequestMessage[]> = {}

function normalizeQuote(value: ApiQuotation, record?: RequestRecord): Quote {
  return {
    id: String(value.id), request_id: String(value.request_id),
    company_name: record?.company_name || 'Service provider', service: record?.service || 'Requested service',
    status: value.status as Quote['status'],
    items: (value.items || []).map(item => ({ description: item.description, quantity: Number(item.quantity), unit_price: Number(item.unit_price) })),
    total: Number(value.total_amount),
  }
}

// Defensive: backend sometimes returns {items: [...]}, sometimes [...]
function toArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  if (value && typeof value === 'object' && Array.isArray((value as any).items)) {
    return (value as any).items as T[]
  }
  return []
}

async function requestReferences() {
  const [providers, services] = await Promise.all([
    api<ApiProviderSummary[]>('/providers?limit=100'),
    api<ApiService[]>('/services'),
  ])
  return { providers: new Map(providers.map(provider => [provider.id, provider])), services: new Map(services.map(service => [service.id, service])) }
}

const companies: Company[] = [
  { id: 'brightfix', name: 'BrightFix', category: 'Electrical & maintenance', location: 'Colombo', description: 'Practical help for the spaces you depend on. Book electrical inspections and everyday maintenance with our company team.', phone: '+94 11 234 5678', email: 'hello@example.com', offerings: [{ id: 'inspection', name: 'Basic inspection', starting_price: 3000, active: true }, { id: 'electrical', name: 'Electrical maintenance', starting_price: 4500, active: true }] },
  { id: 'clearwater', name: 'ClearWater Services', category: 'Plumbing', location: 'Nugegoda', description: 'Plumbing inspections, leak assessment and household maintenance.', phone: '+94 11 234 5679', email: 'water@example.com', offerings: [{ id: 'plumbing', name: 'Plumbing inspection', starting_price: 2500, active: true }] },
  { id: 'coolworks', name: 'CoolWorks', category: 'Air conditioning', location: 'Dehiwala', description: 'Air conditioning servicing and cooling system inspections for your home.', phone: '+94 11 234 5680', email: 'cool@example.com', offerings: [{ id: 'ac', name: 'AC servicing', starting_price: 5000, active: true }] }
]
const nextSlot = () => {
  const date = new Date(); date.setUTCDate(date.getUTCDate() + 2)
  while ([0, 6].includes(date.getUTCDay())) date.setUTCDate(date.getUTCDate() + 1)
  return `${date.toISOString().slice(0, 10)}T10:00:00+05:30`
}
const sampleItems = [{ description: 'Inspection service', quantity: 1, unit_price: 2500 }, { description: 'Call-out', quantity: 1, unit_price: 500 }]
const requests: RequestRecord[] = [
  { id: 'SF-REQ-1001', client_id: 'demo-client', company_id: 'brightfix', company_name: 'BrightFix', service: 'Basic inspection', description: 'Please inspect an intermittent power issue in the kitchen.', address: '24 Lake Road, Colombo', preferred_date: nextSlot().slice(0, 10), status: 'QUOTED', quotation_id: 'SF-QUO-1001' },
  { id: 'SF-REQ-1002', client_id: 'demo-client', company_id: 'brightfix', company_name: 'BrightFix', service: 'Basic inspection', description: 'Check the living room electrical outlets.', address: '24 Lake Road, Colombo', preferred_date: nextSlot().slice(0, 10), status: 'CONVERTED', quotation_id: 'SF-QUO-1002' },
  { id: 'SF-REQ-1003', client_id: 'demo-client', company_id: 'brightfix', company_name: 'BrightFix', service: 'Basic inspection', description: 'Completed sample inspection.', address: '24 Lake Road, Colombo', preferred_date: '2026-10-20', status: 'CONVERTED', quotation_id: 'SF-QUO-1003' }
]
const quotes: Quote[] = requests.map((r, i) => ({ id: r.quotation_id!, request_id: r.id, company_name: r.company_name, service: r.service, status: i ? 'APPROVED' : 'SENT', items: sampleItems.map(item => ({ ...item })), total: 3000 }))
const jobs: Job[] = [
  { id: 'SF-JOB-1002', request_id: requests[1].id, company_name: 'BrightFix', service: 'Basic inspection', status: 'SCHEDULE_PROPOSED', appointment: nextSlot(), address: requests[1].address },
  { id: 'SF-JOB-1003', request_id: requests[2].id, company_name: 'BrightFix', service: 'Basic inspection', status: 'COMPLETED', appointment: '2026-10-20T10:00:00+05:30', address: requests[2].address }
]
const invoices: Invoice[] = [{ id: 'SF-INV-1003', job_id: 'SF-JOB-1003', company_name: 'BrightFix', service: 'Basic inspection', total: 3000, status: 'PAID', items: sampleItems }]
const wait = () => new Promise(resolve => setTimeout(resolve, 250))

function find<T extends { id: string }>(rows: T[], id: string): T {
  const row = rows.find(value => value.id === id)
  if (!row) throw new ApiError('This record is unavailable or you do not have access to it.', 404)
  return row
}
const copy = <T,>(value: T): T => structuredClone(value)

function publicCompany(company: Company): Company {
  const companyRequests = requests.filter(request => request.company_id === company.id)
  return {
    ...company,
    focus_areas: company.offerings.filter(offering => offering.active).map(offering => offering.name),
    completed_jobs: jobs.filter(job => job.status === 'COMPLETED' && companyRequests.some(request => request.id === job.request_id)).length,
  }
}

export const clientService = {
  async companies(): Promise<Company[]> {
    if (liveApiMode) {
      const records = await api<ApiProviderSummary[]>('/providers?limit=100')
      return records.map(providerSummary)
    }
    if (demoMode) { await wait(); return copy(companies.map(publicCompany)) }
    throw new ApiError('The company directory needs the live API or demo mode. Turn on live mode or demo mode and try again.', 503)
  },
  async company(id: string): Promise<Company> {
    if (liveApiMode) return providerDetail(await api<ApiProviderDetail>(`/providers/${encodeURIComponent(id)}`))
    if (demoMode) { await wait(); return copy(publicCompany(find(companies, id))) }
    throw new ApiError('The company directory needs the live API or demo mode. Turn on live mode or demo mode and try again.', 503)
  },
  async login(email: string, password: string): Promise<Session> {
    if (liveApiMode || !demoMode) {
      const result = await api<{ access_token: string; user?: BackendUser }>('/auth/login', 'POST', { email, password })
      setAccessToken(result.access_token)
      try { return { access_token: result.access_token, user: result.user ? normalizeUser(result.user) : await clientService.me() } }
      catch (cause) { setAccessToken(null); throw cause }
    }
    await wait()
    return demoAccount.login(email, password)
  },
  async register(kind: string, body: Record<string, string>): Promise<Session | null> {
    if (liveApiMode) {
      const payload = kind === 'client' ? body : {
        provider_name: body.company_name, provider_email: body.email, provider_phone: body.phone,
        name: body.name, email: body.email, phone: body.phone, password: body.password,
      }
      await api(kind === 'client' ? '/auth/register' : kind === 'individual' ? '/auth/register/provider' : '/auth/register/company', 'POST', payload)
      return null
    }
    if (!demoMode) { if (kind !== 'client') requireDemo(kind === 'individual' ? 'Individual provider registration' : 'Company registration'); await api(kind === 'client' ? '/auth/register' : kind === 'individual' ? '/auth/register/provider' : '/auth/register/company', 'POST', body); return null }
    await wait()
    return demoAccount.register(kind, body)
  },
  async changePassword(password: string, currentPassword?: string) {
    if (liveApiMode) {
      if (!currentPassword) throw new ApiError('Enter your current password before choosing a new password.', 422)
      return api('/auth/change-password', 'POST', { current_password: currentPassword, new_password: password })
    }
    if (!demoMode) return api('/auth/change-password', 'POST', { new_password: password }); await wait(); demoAccount.changePassword(password)
  },
  async forgotPassword(email: string) {
    if (liveApiMode || !demoMode) return api('/auth/forgot-password', 'POST', { email })
    await wait()
  },
  async resetPassword(token: string, newPassword: string) {
    if (liveApiMode || !demoMode) return api('/auth/reset-password', 'POST', { token, new_password: newPassword })
    await wait()
  },
  async verifyEmail(token: string) {
    if (liveApiMode || !demoMode) return api('/auth/verify-email', 'POST', { token })
    await wait()
  },
  async resendVerification(email: string) {
    if (liveApiMode || !demoMode) return api('/auth/resend-verification', 'POST', { email })
    await wait()
  },
  async me(): Promise<User> { return liveApiMode || !demoMode ? normalizeUser(await api<BackendUser>('/auth/me')) : demoAccount.me() },
  async updateProfile(name: string, phone: string): Promise<Session> {
    const user = normalizeUser(await api<BackendUser>('/auth/me', 'PATCH', { name, phone }))
    return { access_token: getAccessToken() || '', user }
  },
  async notifications(): Promise<ClientNotification[]> {
    if (liveApiMode || !demoMode) { const list = await api<ApiNotificationList>('/notifications?limit=100'); return list.items.map(item => ({ id: String(item.id), title: item.title, message: item.message, type: item.type, is_read: item.is_read, created_at: item.created_at })) }
    return []
  },
  async unreadNotificationCount(): Promise<number> {
    if (liveApiMode || !demoMode) { const result = await api<{ unread_count: number }>('/notifications/unread-count'); return result.unread_count }
    return 0
  },
  async markNotificationRead(id: string) {
    if (liveApiMode || !demoMode) return api(`/notifications/${encodeURIComponent(id)}/read`, 'PATCH')
  },
  async markAllNotificationsRead(): Promise<number> {
    if (liveApiMode || !demoMode) { const result = await api<{ updated_count: number; message: string }>('/notifications/read-all', 'PATCH'); return result.updated_count }
    return 0
  },
  async requests(): Promise<RequestRecord[]> {
    if (liveApiMode) {
      const [records, references] = await Promise.all([api<ApiRequestList>('/requests?limit=100'), requestReferences()])
      return toArray<ApiRequest>(records).map(record => requestRecord(record, references.providers, references.services))
    }
    if (!demoMode) return api('/requests'); await wait(); return copy(requests.filter(row => row.client_id === demoAccount.id()))
  },
  async request(id: string): Promise<RequestRecord> {
    if (liveApiMode) {
      const [record, references] = await Promise.all([api<ApiRequest>(`/requests/${encodeURIComponent(id)}`), requestReferences()])
      const row = requestRecord(record, references.providers, references.services)
      const quotations = await api<ApiQuotation[]>(`/requests/${encodeURIComponent(id)}/quotations`)
      const open = quotations.find(quotation => quotation.status === 'SENT') || quotations[0]
      if (open) row.quotation_id = String(open.id)
      return row
    }
    if (!demoMode) return api(`/requests/${encodeURIComponent(id)}`); await wait(); return copy(find(requests.filter(row => row.client_id === demoAccount.id()), id))
  },
  async createRequest(input: RequestInput): Promise<RequestRecord> {
    if (liveApiMode) {
      if (!Number.isFinite(input.latitude) || !Number.isFinite(input.longitude)) throw new ApiError('Choose or enter the service location before sending this request.', 422)
      const saved = await api<ApiRequest>('/requests', 'POST', {
        provider_id: Number(input.company_id), service_id: Number(input.company_service_id), description: input.description,
        preferred_date: input.preferred_date, preferred_time: input.preferred_time || null, address: input.address,
        latitude: input.latitude, longitude: input.longitude,
      })
      const references = await requestReferences()
      const row = requestRecord(saved, references.providers, references.services)
      const photos = input.photos || []
      let failed = 0
      for (const photo of photos) {
        try { await uploadFile(`/requests/${encodeURIComponent(row.id)}/attachments`, await dataUrlToFile(photo)) }
        catch { failed += 1 }
      }
      if (failed) throw new ApiError(`Your request ${row.id} was created, but ${failed} photo${failed > 1 ? 's' : ''} could not be uploaded. Open the request and try again from the request page.`, 502)
      return row
    }
    if (!demoMode) return api('/requests', 'POST', input)
    await wait(); const company = find(companies, input.company_id); const offer = find(company.offerings, input.company_service_id)
    const row: RequestRecord = { id: `SF-REQ-${Date.now()}`, client_id: demoAccount.me().id, company_id: company.id, company_name: company.name, service: offer.name, description: input.description, address: input.address, preferred_date: input.preferred_date, preferred_time: input.preferred_time, latitude: input.latitude, longitude: input.longitude, photos: input.photos, status: 'NEW' }
    requests.unshift(row); return copy(row)
  },
  async cancelRequest(id: string, reason: string) {
    if (liveApiMode || !demoMode) return api(`/requests/${encodeURIComponent(id)}/cancel`, 'POST', { reason })
    await wait(); const row = find(requests.filter(row => row.client_id === demoAccount.id()), id)
    if (!['NEW', 'QUOTED'].includes(row.status)) throw new ApiError('This request can no longer be cancelled. Refresh to see its current state.', 409)
    row.status = 'CANCELLED'; if (row.quotation_id) find(quotes, row.quotation_id).status = 'CANCELLED'
  },
  async quotes(): Promise<Quote[]> {
    if (liveApiMode || !demoMode) {
      const records = await clientService.requests()
      const lists = await Promise.all(records.map(record => api<ApiQuotation[]>(`/requests/${encodeURIComponent(record.id)}/quotations`)))
      return lists.flatMap((values, index) => values.map(value => normalizeQuote(value, records[index])))
    }
    await wait(); return copy(quotes.filter(row => requests.some(request => request.id === row.request_id && request.client_id === demoAccount.id())))
  },
  async quote(id: string): Promise<Quote> {
    if (liveApiMode || !demoMode) {
      const value = await api<ApiQuotation>(`/quotations/${encodeURIComponent(id)}`)
      const record = await clientService.request(String(value.request_id)).catch(() => undefined)
      return normalizeQuote(value, record)
    }
    await wait(); return copy(find(await clientService.quotes(), id))
  },
  async decideQuote(id: string, decision: 'approve' | 'decline') {
    if (liveApiMode || !demoMode) return api(`/quotations/${encodeURIComponent(id)}/${decision}`, 'POST')
    await wait(); const row = find(quotes, (await clientService.quote(id)).id)
    if (row.status !== 'SENT') throw new ApiError('This quotation is no longer awaiting a decision.', 409)
    const request = find(requests, row.request_id)
    if (decision === 'approve') {
      row.status = 'APPROVED'; request.status = 'CONVERTED'
      jobs.unshift({ id: `SF-JOB-${Date.now()}`, request_id: request.id, company_name: row.company_name, service: row.service, status: 'JOB_CREATED', address: request.address })
    } else { row.status = 'DECLINED'; request.status = 'DECLINED' }
  },
  async jobs(): Promise<Job[]> {
    if (liveApiMode || !demoMode) {
      const [list, records] = await Promise.all([api<ApiJobList>('/jobs?limit=100'), clientService.requests()])
      const byRequest = new Map(records.map(record => [record.id, record]))
      return list.items.map(value => normalizeJob(value, byRequest.get(String(value.request_id))))
    }
    await wait(); return copy(jobs.filter(row => requests.some(request => request.id === row.request_id && request.client_id === demoAccount.id())))
  },
  async job(id: string): Promise<Job> {
    if (liveApiMode || !demoMode) {
      const value = await api<ApiJob>(`/jobs/${encodeURIComponent(id)}`)
      const record = await clientService.request(String(value.request_id)).catch(() => undefined)
      return normalizeJob(value, record)
    }
    await wait(); return copy(find(await clientService.jobs(), id))
  },
  async decideSchedule(id: string) {
    if (liveApiMode || !demoMode) return api(`/jobs/${encodeURIComponent(id)}/schedule/approve`, 'POST')
    await wait(); const row = find(jobs, (await clientService.job(id)).id)
    if (row.status !== 'SCHEDULE_PROPOSED') throw new ApiError('The appointment has changed. Refresh before deciding.', 409)
    row.status = 'SCHEDULE_CONFIRMED'
  },
  async declineSchedule(id: string) {
    if (liveApiMode || !demoMode) return api(`/jobs/${encodeURIComponent(id)}/schedule/decline`, 'POST')
    await wait(); const row = find(jobs, (await clientService.job(id)).id)
    if (row.status !== 'SCHEDULE_PROPOSED') throw new ApiError('The appointment has changed. Refresh before deciding.', 409)
    row.status = 'JOB_CREATED'; delete row.appointment
  },
  async cancelJob(id: string, reason: string) {
    if (liveApiMode || !demoMode) return api(`/jobs/${encodeURIComponent(id)}/cancel`, 'POST', { reason })
    await wait(); const row = find(jobs, (await clientService.job(id)).id)
    if (!['JOB_CREATED', 'SCHEDULE_PROPOSED', 'SCHEDULE_CONFIRMED'].includes(row.status)) throw new ApiError('Cancellation is only available before work starts.', 409)
    row.status = 'CANCELLED'; delete row.appointment
  },
  async invoices(): Promise<Invoice[]> {
    if (liveApiMode || !demoMode) {
      const [list, ownedJobs] = await Promise.all([api<ApiInvoiceList>('/invoices?limit=100'), clientService.jobs()])
      const byJob = new Map(ownedJobs.map(job => [job.id, job]))
      return list.items.map(value => normalizeInvoice(value, byJob.get(String(value.job_id))))
    }
    await wait(); const ownedJobs = await clientService.jobs(); return copy(invoices.filter(row => ownedJobs.some(job => job.id === row.job_id)))
  },
  async invoice(id: string): Promise<Invoice> {
    if (liveApiMode || !demoMode) {
      const value = await api<ApiInvoice>(`/invoices/${encodeURIComponent(id)}`)
      const job = await clientService.job(String(value.job_id)).catch(() => undefined)
      const quote = job?.quotation_id ? await clientService.quote(job.quotation_id).catch(() => undefined) : undefined
      return normalizeInvoice(value, job, quote?.items ?? [])
    }
    await wait(); return copy(find(await clientService.invoices(), id))
  },
  async downloadInvoicePdf(id: string) {
    const blob = await apiBlob(`/invoices/${encodeURIComponent(id)}/pdf`)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `invoice-${id}.pdf`
    document.body.appendChild(a); a.click(); document.body.removeChild(a)
    URL.revokeObjectURL(url)
  },
  async messages(id: string): Promise<RequestMessage[]> {
    if (liveApiMode || !demoMode) {
      const list = await api<ApiMessageList>(`/requests/${encodeURIComponent(id)}/messages?limit=100`)
      return list.items.map(normalizeMessage)
    }
    await wait(); return copy(demoMessages[id] || [])
  },
  async sendMessage(id: string, text: string) {
    const message = text.trim()
    if (!message) throw new ApiError('Write a message before sending it.', 422)
    if (liveApiMode || !demoMode) return normalizeMessage(await api<ApiMessage>(`/requests/${encodeURIComponent(id)}/messages`, 'POST', { message_text: message }))
    await wait()
    const row: RequestMessage = { id: `SF-MSG-${Date.now()}`, request_id: id, sender_user_id: demoAccount.me().id, message_text: message, created_at: new Date().toISOString() }
    demoMessages[id] = [...(demoMessages[id] || []), row]
    return copy(row)
  },
  async policy(companyId: string): Promise<{ title: string; url: string } | null> {
    if (liveApiMode || !demoMode) return api(`/companies/${encodeURIComponent(companyId)}/policy`)
    await wait()
    return null
  },
  async ask(companyId: string, question: string): Promise<PolicyAnswer> {
    if (liveApiMode || !demoMode) {
      const data = await api<{ status: string; answer: string; citations?: { policy_id: number; document_name?: string; page_number?: number }[] }>(`/providers/${encodeURIComponent(companyId)}/ask-policy`, 'POST', { question }, { timeout: 60000 })
      return {
        status: data.status === 'answered' ? 'ANSWERED' : data.status === 'insufficient_evidence' ? 'INSUFFICIENT_EVIDENCE' : 'NO_POLICY',
        answer: data.answer,
        citations: (data.citations || []).map(citation => ({ policy_id: citation.policy_id, title: citation.document_name || 'Policy', page: citation.page_number || 1 })),
      }
    }
    await wait(); return { status: 'NO_POLICY', answer: 'No public policy is available for this sample company. Answers will appear when a company policy is connected.', citations: [] }
  },
  async downloadPolicy(companyId: string, policyId: number, title: string) {
    const blob = await apiBlob(`/providers/${encodeURIComponent(companyId)}/policies/${policyId}/download`)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title.replace(/[^\w\s-]/g, '')}.pdf`
    document.body.appendChild(a); a.click(); document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }
}