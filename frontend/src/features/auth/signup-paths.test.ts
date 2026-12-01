import test from 'node:test'
import assert from 'node:assert/strict'
import { getSignupPath, resolveSignupKind, SIGNUP_PATHS } from './signup-paths.ts'

test('SIGNUP_PATHS covers client, individual provider, and company manager options', () => {
  assert.equal(SIGNUP_PATHS.length, 3)
  assert.deepEqual(
    SIGNUP_PATHS.map(p => ({ id: p.id, kind: p.kind, apiRole: p.apiRole })),
    [
      { id: 'client', kind: 'client', apiRole: 'CLIENT' },
      { id: 'provider', kind: 'individual', apiRole: 'INDIVIDUAL_PROVIDER' },
      { id: 'company', kind: 'company', apiRole: 'COMPANY_MANAGER' },
    ],
  )
})

test('resolveSignupKind resolves URL query params and state cleanly, or returns null when missing', () => {
  assert.equal(resolveSignupKind(''), null)
  assert.equal(resolveSignupKind('?role=unknown'), null)
  assert.equal(resolveSignupKind('?role=client'), 'client')
  assert.equal(resolveSignupKind('?role=provider'), 'individual')
  assert.equal(resolveSignupKind('?role=INDIVIDUAL_PROVIDER'), 'individual')
  assert.equal(resolveSignupKind('?role=company'), 'company')
  assert.equal(resolveSignupKind('?role=COMPANY_MANAGER'), 'company')
  assert.equal(resolveSignupKind('', { signupKind: 'company' }), 'company')
})

test('getSignupPath returns matching chosen path copy', () => {
  assert.equal(getSignupPath('client').chosenLabel, 'Creating a client account')
  assert.equal(getSignupPath('individual').chosenLabel, 'Creating a provider account')
  assert.equal(getSignupPath('company').chosenLabel, 'Creating a company account')
})
