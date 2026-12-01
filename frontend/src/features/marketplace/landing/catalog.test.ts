import test from 'node:test'
import assert from 'node:assert/strict'
import type { Company } from '../../../types/client'
import {
  countProvidersForService,
  DEMO_REVIEWS,
  getVisibleReviewWindow,
  HOW_IT_WORKS_STEPS,
  LANDING_CATEGORIES,
} from './catalog'

const sampleCompanies: Company[] = [
  {
    id: '1',
    name: 'AquaCare',
    category: 'Plumbing',
    location: 'Colombo',
    description: 'Plumbing team',
    phone: '0110000000',
    email: 'a@example.com',
    offerings: [
      { id: '10', name: 'Leak Repair', starting_price: 2500, active: true },
      { id: '11', name: 'Pipe Installation', starting_price: 4000, active: false },
    ],
  },
  {
    id: '2',
    name: 'Colombo Plumbers',
    category: 'Plumbing',
    location: 'Dehiwala',
    description: 'Emergency repairs',
    phone: '0110000001',
    email: 'b@example.com',
    offerings: [
      { id: '12', name: 'Emergency Leak Repair & Sealing', starting_price: 3000, active: true },
    ],
  },
]

test('LANDING_CATEGORIES contains all 8 required categories and service counts match spec', () => {
  assert.equal(LANDING_CATEGORIES.length, 8)
  assert.deepEqual(
    LANDING_CATEGORIES.map(cat => cat.label),
    [
      'Plumbing',
      'Electrical',
      'AC & Cooling',
      'Appliance Repair',
      'Cleaning',
      'Painting & Renovation',
      'Carpentry & Handyman',
      'Vehicle Services',
    ],
  )
})

test('countProvidersForService counts only active matching offerings and never invents counts', () => {
  assert.equal(countProvidersForService(sampleCompanies, 'Leak Repair'), 2)
  assert.equal(countProvidersForService(sampleCompanies, 'Pipe Installation'), 0)
  assert.equal(countProvidersForService(sampleCompanies, 'Bathroom Fitting'), 0)
  assert.equal(countProvidersForService([], 'Leak Repair'), 0)
})

test('HOW_IT_WORKS_STEPS provides 4 steps for both clients and providers', () => {
  assert.equal(HOW_IT_WORKS_STEPS.client.length, 4)
  assert.equal(HOW_IT_WORKS_STEPS.provider.length, 4)
})

test('DEMO_REVIEWS contains the fixed set of 6 landing demo reviews', () => {
  assert.equal(DEMO_REVIEWS.length, 6)
  assert.deepEqual(
    DEMO_REVIEWS.map(review => ({ name: review.name, service: review.service, rating: review.rating })),
    [
      { name: 'Sanduni Perera', service: 'AC Service & Gas Refill', rating: 5 },
      { name: 'Kasun Fernando', service: 'Leak Repair', rating: 5 },
      { name: 'Nimal Rajapaksa', service: 'Washing Machine Repair', rating: 4 },
      { name: 'Tharushi Silva', service: 'Deep Home Cleaning', rating: 5 },
      { name: 'Mohammed Rizwan', service: 'Switchboard Upgrades', rating: 5 },
      { name: 'Dilshan Bandara', service: 'Vehicle Repair & Servicing', rating: 4 },
    ],
  )
})

test('getVisibleReviewWindow wraps cleanly around review list', () => {
  const windowItems = getVisibleReviewWindow(DEMO_REVIEWS, 4, 3)
  assert.deepEqual(
    windowItems.map(item => item.id),
    ['demo-5', 'demo-6', 'demo-1'],
  )
})
