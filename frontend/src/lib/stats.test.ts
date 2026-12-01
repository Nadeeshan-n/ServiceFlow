import test from 'node:test'
import assert from 'node:assert/strict'
import {
  computeAdminStats,
  computeBusiestDays,
  computeJobsByStatus,
  computeMonthlyRevenue,
  computeRatingsBreakdown,
  computeTopServices,
  computeWorkFunnel,
} from './stats'
import type { AdminProviderRow, InvoiceRow, JobRow, PaymentRow, QuotationRow, RequestRow } from '../types/provider'
import type { Company } from '../types/client'

const makeReq = (overrides: Partial<RequestRow>): RequestRow => ({
  id: 1,
  client_id: 10,
  provider_id: 2,
  service_id: 5,
  description: 'Service request',
  preferred_date: '2026-11-10',
  address: 'Colombo',
  latitude: 6.9,
  longitude: 79.8,
  status: 'NEW',
  created_at: '2026-11-01T10:00:00Z',
  updated_at: '2026-11-01T10:00:00Z',
  ...overrides,
})

const makeJob = (overrides: Partial<JobRow>): JobRow => ({
  id: 1,
  request_id: 1,
  quotation_id: 1,
  provider_id: 2,
  assigned_user_id: null,
  schedule_date: null,
  schedule_time: null,
  schedule_status: 'NOT_PROPOSED',
  status: 'JOB_CREATED',
  created_at: '2026-11-02T10:00:00Z',
  updated_at: '2026-11-02T10:00:00Z',
  ...overrides,
})

test('computeMonthlyRevenue sums real payments across the last 6 months and handles empty states', () => {
  const now = new Date('2026-11-20T12:00:00Z')
  const invoices: InvoiceRow[] = [
    {
      id: 10, job_id: 1, invoice_number: 'INV-1',
      total_amount: '15000.00', downpayment_amount: '0.00', paid_amount: '15000.00',
      payment_status: 'PAID', issued_at: '2026-10-05T10:00:00Z', paid_at: '2026-10-10T10:00:00Z',
    },
    {
      id: 11, job_id: 2, invoice_number: 'INV-2',
      total_amount: '8000.00', downpayment_amount: '0.00', paid_amount: '0.00',
      payment_status: 'UNPAID', issued_at: '2026-11-05T10:00:00Z', paid_at: null,
    },
  ]
  const payments: PaymentRow[] = [
    { id: 1, invoice_id: 10, received_by: 2, amount: '5000.00', method: 'CASH', reference: null, note: null, received_at: '2026-10-06T09:00:00Z' },
    { id: 2, invoice_id: 10, received_by: 2, amount: '10000.00', method: 'BANK_TRANSFER', reference: null, note: null, received_at: '2026-11-04T09:00:00Z' },
  ]

  const res = computeMonthlyRevenue(invoices, payments, now)
  assert.equal(res.buckets.length, 6)
  assert.equal(res.buckets[4].key, '2026-10')
  assert.equal(res.buckets[4].value, 5000)
  assert.equal(res.buckets[5].key, '2026-11')
  assert.equal(res.buckets[5].value, 10000)
  assert.equal(res.totalCollected, 15000)
  assert.equal(res.hasData, true)

  const empty = computeMonthlyRevenue([], [], now)
  assert.equal(empty.hasData, false)
  assert.equal(empty.totalCollected, 0)
})

test('computeJobsByStatus groups statuses into completed, in progress, awaiting, cancelled', () => {
  const jobs = [
    makeJob({ id: 1, status: 'COMPLETED' }),
    makeJob({ id: 2, status: 'IN_PROGRESS' }),
    makeJob({ id: 3, status: 'JOB_CREATED' }),
    makeJob({ id: 4, status: 'SCHEDULE_PROPOSED' }),
    makeJob({ id: 5, status: 'SCHEDULE_CONFIRMED' }),
    makeJob({ id: 6, status: 'CANCELLED' }),
  ]
  const res = computeJobsByStatus(jobs)
  assert.equal(res.total, 6)
  assert.deepEqual(res.segments.map(s => [s.key, s.count]), [
    ['completed', 1],
    ['in_progress', 1],
    ['awaiting', 3],
    ['cancelled', 1],
  ])
})

test('computeWorkFunnel computes requests, quotations sent, approved, and completed accurately', () => {
  const requests = [
    makeReq({ id: 1, status: 'NEW' }),
    makeReq({ id: 2, status: 'QUOTATION_SENT' }),
    makeReq({ id: 3, status: 'QUOTATION_SENT' }),
    makeReq({ id: 4, status: 'QUOTATION_SENT' }),
  ]
  const quotes = new Map<number, QuotationRow[]>([
    [2, [{ id: 20, request_id: 2, status: 'SENT', subtotal: '100', total_amount: '100', valid_until: '2026-12-01T00:00:00Z', created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', items: [] }]],
    [3, [{ id: 30, request_id: 3, status: 'APPROVED', subtotal: '100', total_amount: '100', valid_until: '2026-12-01T00:00:00Z', created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', items: [], job_id: 100 }]],
    [4, [{ id: 40, request_id: 4, status: 'APPROVED', subtotal: '100', total_amount: '100', valid_until: '2026-12-01T00:00:00Z', created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', items: [], job_id: 101 }]],
  ])
  const jobs = [
    makeJob({ id: 100, request_id: 3, status: 'IN_PROGRESS' }),
    makeJob({ id: 101, request_id: 4, status: 'COMPLETED' }),
  ]

  const funnel = computeWorkFunnel(requests, quotes, jobs)
  assert.equal(funnel.hasData, true)
  assert.deepEqual(funnel.steps.map(s => s.count), [4, 3, 2, 1])
  assert.deepEqual(funnel.steps.map(s => s.shareOfReceived), [100, 75, 50, 25])
})

test('computeRatingsBreakdown, computeBusiestDays, and computeTopServices calculate exact values', () => {
  const ratings = computeRatingsBreakdown([5, 5, 4, 2])
  assert.equal(ratings.total, 4)
  assert.equal(ratings.average, 4)
  assert.deepEqual(ratings.buckets.map(b => [b.stars, b.count]), [
    [5, 2],
    [4, 1],
    [3, 0],
    [2, 1],
    [1, 0],
  ])

  const busiest = computeBusiestDays([
    makeJob({ id: 1, schedule_date: '2026-11-30' }), // Monday
    makeJob({ id: 2, schedule_date: '2026-11-30' }), // Monday
    makeJob({ id: 3, schedule_date: '2026-12-05' }), // Saturday
  ])
  assert.equal(busiest.buckets.find(b => b.label === 'Mon')?.value, 2)
  assert.equal(busiest.buckets.find(b => b.label === 'Sat')?.value, 1)

  const topServices = computeTopServices(
    [makeReq({ id: 1, service_id: 7 }), makeReq({ id: 2, service_id: 7 }), makeReq({ id: 3, service_id: 9 })],
    new Map([[7, 'Leak Repair'], [9, 'Drain Unblocking']]),
  )
  assert.deepEqual(topServices, [
    { serviceId: 7, name: 'Leak Repair', count: 2 },
    { serviceId: 9, name: 'Drain Unblocking', count: 1 },
  ])
})

test('computeAdminStats computes status donut, monthly signups, and ranks providers by jobs or reviews', () => {
  const providers: AdminProviderRow[] = [
    { id: 1, type: 'COMPANY', name: 'Alpha', description: null, email: 'a@x.com', phone: '1', address: null, verification_status: 'APPROVED', accepting_requests: true, created_at: '2026-10-10T00:00:00Z', updated_at: '2026-10-10T00:00:00Z' },
    { id: 2, type: 'INDIVIDUAL', name: 'Beta', description: null, email: 'b@x.com', phone: '2', address: null, verification_status: 'PENDING', accepting_requests: false, created_at: '2026-11-05T00:00:00Z', updated_at: '2026-11-05T00:00:00Z' },
    { id: 3, type: 'COMPANY', name: 'Gamma', description: null, email: 'c@x.com', phone: '3', address: null, verification_status: 'SUSPENDED', accepting_requests: false, created_at: '2026-11-08T00:00:00Z', updated_at: '2026-11-08T00:00:00Z' },
  ]
  const publicCompanies: Company[] = [
    { id: '1', name: 'Alpha', category: 'Service', location: 'Colombo', description: '', phone: '', email: '', offerings: [], completed_jobs: 6, rating: 4.8, review_count: 5 },
  ]

  const stats = computeAdminStats({
    providers,
    providerTotal: 3,
    jobs: [makeJob({ id: 1, provider_id: 1, status: 'COMPLETED' })],
    jobsTotal: 12,
    publicCompanies,
    now: new Date('2026-11-20T00:00:00Z'),
  })

  assert.equal(stats.totalProviders, 3)
  assert.equal(stats.pendingProviders, 1)
  assert.equal(stats.totalJobs, 12)
  assert.deepEqual(stats.statusSegments.map(s => [s.key, s.count]), [
    ['approved', 1],
    ['pending', 1],
    ['suspended', 1],
  ])
  assert.equal(stats.newProvidersByMonth.buckets.find(b => b.key === '2026-11')?.value, 2)
  assert.equal(stats.topProviders.rankBy, 'jobs')
  assert.equal(stats.topProviders.items[0].name, 'Alpha')
  assert.equal(stats.topProviders.items[0].completedJobs, 6)

  // Falls back cleanly to reviews when no completed jobs exist
  const reviewFallback = computeAdminStats({
    providers: [providers[0]],
    providerTotal: 1,
    jobs: [],
    jobsTotal: 0,
    publicCompanies: [{ ...publicCompanies[0], completed_jobs: 0 }],
    now: new Date('2026-11-20T00:00:00Z'),
  })
  assert.equal(reviewFallback.topProviders.rankBy, 'reviews')
  assert.equal(reviewFallback.topProviders.items[0].reviewCount, 5)
})
