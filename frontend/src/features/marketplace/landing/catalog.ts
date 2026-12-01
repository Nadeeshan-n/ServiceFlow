import type { Company } from '../../../types/client'

export type CategoryId =
  | 'plumbing'
  | 'electrical'
  | 'ac-cooling'
  | 'appliance-repair'
  | 'cleaning'
  | 'painting-renovation'
  | 'carpentry-handyman'
  | 'vehicle-services'

export type LandingCategory = {
  id: CategoryId
  label: string
  services: readonly string[]
}

export const LANDING_CATEGORIES: readonly LandingCategory[] = [
  {
    id: 'plumbing',
    label: 'Plumbing',
    services: [
      'Leak Repair',
      'Pipe Installation',
      'Water Heater Service',
      'Bathroom Fitting',
      'Drain Unblocking',
    ],
  },
  {
    id: 'electrical',
    label: 'Electrical',
    services: [
      'Wiring & Rewiring',
      'Lighting & Fan Installation',
      'Fault Finding',
      'Switchboard Upgrades',
      'Generator & UPS Service',
    ],
  },
  {
    id: 'ac-cooling',
    label: 'AC & Cooling',
    services: [
      'AC Service & Gas Refill',
      'AC Installation',
      'AC Repair',
      'Refrigerator Repair',
    ],
  },
  {
    id: 'appliance-repair',
    label: 'Appliance Repair',
    services: [
      'Washing Machine Repair',
      'Oven & Cooker Repair',
      'TV & Electronics Repair',
      'Water Pump Repair',
    ],
  },
  {
    id: 'cleaning',
    label: 'Cleaning',
    services: [
      'Deep Home Cleaning',
      'Office Cleaning',
      'Sofa & Carpet Cleaning',
      'Post-Construction Cleaning',
    ],
  },
  {
    id: 'painting-renovation',
    label: 'Painting & Renovation',
    services: [
      'Interior Painting',
      'Exterior Painting',
      'Waterproofing',
      'Tiling',
      'Minor Renovations',
    ],
  },
  {
    id: 'carpentry-handyman',
    label: 'Carpentry & Handyman',
    services: [
      'Furniture Repair',
      'Door & Lock Fitting',
      'Shelving & Mounting',
      'General Handyman',
    ],
  },
  {
    id: 'vehicle-services',
    label: 'Vehicle Services',
    services: [
      'Vehicle Repair & Servicing',
      'Inspection & Diagnostics',
      'Battery Replacement',
      'Detailing & Wash',
    ],
  },
] as const

export type AudiencePath = 'client' | 'provider'

export const HOW_IT_WORKS_STEPS: Record<AudiencePath, readonly { title: string; detail: string }[]> = {
  client: [
    {
      title: 'Browse & compare verified providers',
      detail: 'Explore approved companies and individual pros by trade, rating, and starting price.',
    },
    {
      title: 'Send a service request',
      detail: 'Describe the work, share your preferred date and location, and attach photos if helpful.',
    },
    {
      title: 'Approve the quotation',
      detail: 'Review itemized pricing and proposed timing upfront before any work begins.',
    },
    {
      title: 'Job completed, pay the invoice and rate the service',
      detail: 'Follow completion updates, settle the final invoice, and leave a verified rating.',
    },
  ],
  provider: [
    {
      title: 'Register and get approved',
      detail: 'Create your company or individual provider profile and complete platform verification.',
    },
    {
      title: 'Add your services, working hours and policy documents',
      detail: 'Publish active offerings, define weekly availability, and upload public policy PDFs.',
    },
    {
      title: 'Receive requests and send quotations',
      detail: 'Review incoming client requests and respond with clear itemized quotations.',
    },
    {
      title: 'Complete jobs, invoice and get paid — with Flow AI answering from your policies',
      detail: 'Manage scheduled jobs and billing while Flow AI answers client policy questions automatically.',
    },
  ],
}

export type LandingReview = {
  id: string
  name: string
  service: string
  rating: number
  quote: string
  isDemo: boolean
}

export const DEMO_REVIEWS: readonly LandingReview[] = [
  {
    id: 'demo-1',
    name: 'Sanduni Perera',
    service: 'AC Service & Gas Refill',
    rating: 5,
    quote: 'Booked in the morning and the technician arrived in the afternoon slot. The price was confirmed before any work started.',
    isDemo: true,
  },
  {
    id: 'demo-2',
    name: 'Kasun Fernando',
    service: 'Leak Repair',
    rating: 5,
    quote: 'The quotation came before the visit, and the final invoice matched it exactly. No surprises.',
    isDemo: true,
  },
  {
    id: 'demo-3',
    name: 'Nimal Rajapaksa',
    service: 'Washing Machine Repair',
    rating: 4,
    quote: 'Easy to track the whole job from request to payment. The repair was done the same day.',
    isDemo: true,
  },
  {
    id: 'demo-4',
    name: 'Tharushi Silva',
    service: 'Deep Home Cleaning',
    rating: 5,
    quote: 'Professional team, clear pricing, and I could see every step in one place.',
    isDemo: true,
  },
  {
    id: 'demo-5',
    name: 'Mohammed Rizwan',
    service: 'Switchboard Upgrades',
    rating: 5,
    quote: 'They explained the work, sent a proper quotation, and finished on schedule.',
    isDemo: true,
  },
  {
    id: 'demo-6',
    name: 'Dilshan Bandara',
    service: 'Vehicle Repair & Servicing',
    rating: 4,
    quote: 'Good communication throughout. I approved the cost first and paid only after the job was done.',
    isDemo: true,
  },
]

function normalizeServiceLabel(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function countProvidersForService(companies: readonly Company[], serviceName: string): number {
  if (!companies.length) return 0
  const target = normalizeServiceLabel(serviceName)
  if (!target) return 0

  let count = 0
  for (const company of companies) {
    const matched = (company.offerings || []).some(offering => {
      if (!offering.active) return false
      const offeringNorm = normalizeServiceLabel(offering.name)
      if (!offeringNorm) return false
      return offeringNorm === target || offeringNorm.includes(target)
    })
    if (matched) count += 1
  }
  return count
}

export function getVisibleReviewWindow(
  reviews: readonly LandingReview[],
  startIndex: number,
  visibleCount: number,
): LandingReview[] {
  if (reviews.length === 0 || visibleCount <= 0) return []
  const count = Math.min(visibleCount, reviews.length)
  const result: LandingReview[] = []
  for (let i = 0; i < count; i += 1) {
    result.push(reviews[(startIndex + i) % reviews.length])
  }
  return result
}
