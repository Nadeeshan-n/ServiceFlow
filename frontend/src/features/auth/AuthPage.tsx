import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { ActionButton, TextField } from '../../components'
import { Notice } from '../../components/client-shared'
import { destination, safeReturnPath, useSession } from '../../app/session'
import { ApiError } from '../../lib/api'
import { clientService } from '../../lib/client-service'
import { getSignupPath, resolveSignupKind } from './signup-paths'

export function AuthPage({ register = false }: { register?: boolean }) {
  const [name, setName] = useState('')
  const [company, setCompany] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const { signIn, user } = useSession()
  const navigate = useNavigate()
  const location = useLocation()

  const selectedKind = register ? resolveSignupKind(location.search, location.state) : null

  useEffect(() => {
    setError('')
    setFields({})
    setSuccess('')
    if (selectedKind === 'client') setCompany('')
  }, [selectedKind])

  if (user) return <Navigate to={safeReturnPath(user, location.state?.from) ?? destination(user)} replace />
  if (register && !selectedKind) {
    return <Navigate to="/get-started" state={location.state} replace />
  }

  const kind = selectedKind ?? 'client'
  const chosenPath = getSignupPath(kind)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError('')
    setFields({})
    try {
      const session = register
        ? await clientService.register(kind, {
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
            ...(kind !== 'client' ? { company_name: company.trim() } : {}),
          })
        : await clientService.login(email.trim(), password)
      if (session) {
        signIn(session)
        navigate(safeReturnPath(session.user, location.state?.from) ?? destination(session.user), { replace: true })
      } else {
        setSuccess('Registration submitted. Your account may need activation before you can sign in.')
      }
    } catch (cause) {
      setError((cause as Error).message)
      if (cause instanceof ApiError) setFields(cause.fieldErrors)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="sf-auth-layout">
      <aside className="sf-auth-story">
        <div>
          <p className="sf-eyebrow">ServiceFlow platform</p>
          <h2>
            A clearer way to get things done.
          </h2>
          <p>Your home and commercial services, organized from first request to final invoice.</p>
          <ul>
            {[
              'Find a verified provider that fits your needs',
              'Approve the quotation before any work begins',
              'Keep every appointment, log, and invoice together',
            ].map(text => (
              <li key={text}>
                <Check size={17} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <div className="sf-auth-story-footnote">
          <ShieldCheck size={18} aria-hidden="true" />
          <span>Your decisions. Your details. Your workspace.</span>
        </div>
      </aside>

      <section className="sf-auth-form">
        <p className="sf-eyebrow">Your ServiceFlow account</p>
        <h1>{register ? chosenPath.formTitle : 'Welcome back'}</h1>
        <p className="sf-auth-description">
          {register
            ? chosenPath.formDescription
            : 'Sign in to manage your requests and see what’s next.'}
        </p>

        {register && (
          <div className="sf-chosen-path">
            <span>{chosenPath.chosenLabel}</span>
            <Link className="sf-link shrink-0" to="/get-started" state={location.state}>
              Change
            </Link>
          </div>
        )}

        <form onSubmit={submit}>
          {register && (
            <>
              <TextField
                label={kind === 'company' ? 'Manager name' : 'Full name'}
                required
                autoComplete="name"
                value={name}
                onChange={event => setName(event.target.value)}
                error={fields.name}
              />
              {kind !== 'client' && (
                <TextField
                  label={kind === 'individual' ? 'Provider name' : 'Company name'}
                  required
                  value={company}
                  onChange={event => setCompany(event.target.value)}
                  error={fields.company_name}
                />
              )}
              <TextField
                label="Phone number"
                type="tel"
                required
                autoComplete="tel"
                minLength={7}
                maxLength={30}
                value={phone}
                onChange={event => setPhone(event.target.value)}
                error={fields.phone}
                placeholder="e.g. 077 123 4567"
              />
            </>
          )}

          <TextField
            label="Email address"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={event => setEmail(event.target.value)}
            error={fields.email}
            placeholder="you@example.com"
          />

          <div className="sf-password-field">
            <TextField
              label="Password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={register ? 8 : 1}
              maxLength={128}
              autoComplete={register ? 'new-password' : 'current-password'}
              value={password}
              onChange={event => setPassword(event.target.value)}
              error={fields.password}
              hint={register ? 'Use at least 8 characters.' : undefined}
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword(value => !value)}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          {error && <Notice error>{error}</Notice>}
          {success && (
            <Notice>
              {success}{' '}
              <Link className="sf-link" to="/login">
                Sign in
              </Link>
            </Notice>
          )}

          <ActionButton className="w-full" type="submit" variant="stamp" disabled={pending || !!success}>
            {pending ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
            <ArrowRight size={16} aria-hidden="true" />
          </ActionButton>
        </form>

        {!register && (
          <Link className="sf-link mt-5 inline-block text-sm" to="/password-reset">
            Forgot your password?
          </Link>
        )}

        <p className="sf-auth-toggle">
          {register ? 'Already have an account?' : 'New to ServiceFlow?'}{' '}
          <Link to={register ? '/login' : '/get-started'} state={location.state}>
            {register ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </section>
    </div>
  )
}
