export type SignupKind = 'client' | 'individual' | 'company'

export type SignupRoleParam = 'client' | 'provider' | 'company'

export type SignupPathOption = {
  id: SignupRoleParam
  kind: SignupKind
  apiRole: 'CLIENT' | 'INDIVIDUAL_PROVIDER' | 'COMPANY_MANAGER'
  cardTitle: string
  description: string
  formTitle: string
  formDescription: string
  chosenLabel: string
}

export const SIGNUP_PATHS: readonly SignupPathOption[] = [
  {
    id: 'client',
    kind: 'client',
    apiRole: 'CLIENT',
    cardTitle: "I'm a client",
    description: 'Book services, approve quotations and track your jobs',
    formTitle: 'Create your account',
    formDescription: 'Enter your details to request services and approve upfront quotations.',
    chosenLabel: 'Creating a client account',
  },
  {
    id: 'provider',
    kind: 'individual',
    apiRole: 'INDIVIDUAL_PROVIDER',
    cardTitle: "I'm a provider",
    description: 'Offer your services as an individual and get paid',
    formTitle: 'Create your account',
    formDescription: 'Register as an individual service provider to accept client bookings.',
    chosenLabel: 'Creating a provider account',
  },
  {
    id: 'company',
    kind: 'company',
    apiRole: 'COMPANY_MANAGER',
    cardTitle: "We're a company",
    description: 'Register your service company and manage your team',
    formTitle: 'Create your account',
    formDescription: 'Register your service company and manager account to get started.',
    chosenLabel: 'Creating a company account',
  },
] as const

const PARAM_TO_KIND: Record<string, SignupKind> = {
  client: 'client',
  provider: 'individual',
  individual: 'individual',
  individual_provider: 'individual',
  company: 'company',
  company_manager: 'company',
}

export function resolveSignupKind(
  search: string,
  state?: unknown,
): SignupKind | null {
  const params = new URLSearchParams(search)
  const rawRole = params.get('role')?.trim().toLowerCase()
  if (rawRole && rawRole in PARAM_TO_KIND) {
    return PARAM_TO_KIND[rawRole]
  }
  if (state && typeof state === 'object' && 'signupKind' in state) {
    const rawState = String((state as { signupKind?: unknown }).signupKind ?? '').trim().toLowerCase()
    if (rawState in PARAM_TO_KIND) {
      return PARAM_TO_KIND[rawState]
    }
  }
  return null
}

export function getSignupPath(kind: SignupKind): SignupPathOption {
  return SIGNUP_PATHS.find(path => path.kind === kind) ?? SIGNUP_PATHS[0]
}
