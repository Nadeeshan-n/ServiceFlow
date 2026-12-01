import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateInvoiceSummary,
  filterAndSortProviders,
  getJobProgressSteps,
  normalizeWorkflowStatus,
  resolveActiveNavHref,
} from './workflow-ui'
import type { Company } from '../types/client'

test('normalizeWorkflowStatus maps operational, policy, and dispute enums cleanly', () => {
  assert.deepEqual(normalizeWorkflowStatus('ACTIVE'), { status: 'approved', label: 'Active' })
  assert.deepEqual(normalizeWorkflowStatus('INACTIVE'), { status: 'cancelled', label: 'Inactive' })
  assert.deepEqual(normalizeWorkflowStatus('UNDER_REVIEW'), { status: 'scheduled', label: 'Under review' })
  assert.deepEqual(normalizeWorkflowStatus('OPEN'), { status: 'awaiting', label: 'Open' })
  assert.deepEqual(normalizeWorkflowStatus('PARTIALLY_PAID'), { status: 'awaiting', label: 'Partially paid' })
  assert.deepEqual(normalizeWorkflowStatus('CUSTOM_EVENT'), { status: 'awaiting', label: 'Custom event' })
})

test('getJobProgressSteps calculates step progression and cancellation state', () => {
  const inProgress = getJobProgressSteps('IN_PROGRESS')
  assert.equal(inProgress[0].state, 'done')
  assert.equal(inProgress[2].state, 'done')
  assert.equal(inProgress[3].state, 'current')
  assert.equal(inProgress[4].state, 'upcoming')

  const completed = getJobProgressSteps('COMPLETED')
  assert.ok(completed.every(step => step.state === 'done'))

  const cancelled = getJobProgressSteps('CANCELLED')
  assert.equal(cancelled[0].state, 'cancelled')
  assert.equal(cancelled[1].state, 'upcoming')
})

test('calculateInvoiceSummary aggregates billed, paid, and outstanding amounts accurately', () => {
  const summary = calculateInvoiceSummary([
    { total_amount: '15000.00', paid_amount: '5000.00', payment_status: 'PARTIALLY_PAID' },
    { total_amount: '8500.00', paid_amount: '8500.00', payment_status: 'PAID' },
    { total_amount: '4000.00', paid_amount: '0', payment_status: 'UNPAID' },
  ])
  assert.equal(summary.totalBilled, 27500)
  assert.equal(summary.totalPaid, 13500)
  assert.equal(summary.totalOutstanding, 14000)
  assert.equal(summary.unpaidCount, 2)
  assert.equal(summary.paidCount, 1)
})

test('resolveActiveNavHref picks exact client query tabs and longest nested operational match', () => {
  const managerItems = [
    { href: '/manager' },
    { href: '/manager/requests' },
    { href: '/manager/quotations' },
    { href: '/manager/pipeline' },
  ]
  assert.equal(resolveActiveNavHref(managerItems, '/manager/quotations/42'), '/manager/quotations')
  assert.equal(resolveActiveNavHref(managerItems, '/manager/pipeline'), '/manager/pipeline')

  const clientItems = [
    { href: '/client' },
    { href: '/client?tab=requests' },
    { href: '/client?tab=jobs' },
  ]
  assert.equal(resolveActiveNavHref(clientItems, '/client', '?tab=jobs'), '/client?tab=jobs')
  assert.equal(resolveActiveNavHref(clientItems, '/client', ''), '/client')
})

test('filterAndSortProviders filters by category and query and sorts deterministically', () => {
  const sample: Company[] = [
    {
      id: '1', name: 'Alpha Plumbing', category: 'Plumbing', location: 'Colombo 05',
      description: '', phone: '', email: '', rating: 4.5, completed_jobs: 12,
      offerings: [{ id: 'a', name: 'Pipe repair', starting_price: 4500, active: true }],
    },
    {
      id: '2', name: 'Bright Spark', category: 'Electrical', location: 'Nugegoda',
      description: '', phone: '', email: '', rating: 4.9, completed_jobs: 30,
      offerings: [{ id: 'b', name: 'Rewiring', starting_price: 2500, active: true }],
    },
  ]

  assert.equal(filterAndSortProviders(sample, 'nugegoda', 'All', 'recommended')[0].id, '2')
  assert.equal(filterAndSortProviders(sample, '', 'Plumbing', 'price-low').length, 1)
  assert.equal(filterAndSortProviders(sample, '', 'All', 'price-low')[0].id, '2')
  assert.equal(filterAndSortProviders(sample, '', 'All', 'name')[0].id, '1')
})
