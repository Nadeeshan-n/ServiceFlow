import { Link, Navigate, useLocation } from 'react-router-dom'
import { Building2, User, Wrench, type LucideIcon } from 'lucide-react'
import { destination, safeReturnPath, useSession } from '../../app/session'
import { SIGNUP_PATHS, type SignupRoleParam } from './signup-paths'

const PATH_ICONS: Record<SignupRoleParam, LucideIcon> = {
  client: User,
  provider: Wrench,
  company: Building2,
}

export function GetStartedPage() {
  const { user } = useSession()
  const location = useLocation()

  if (user) {
    return <Navigate to={safeReturnPath(user, location.state?.from) ?? destination(user)} replace />
  }

  return (
    <section className="sf-get-started" aria-labelledby="get-started-heading">
      <div className="sf-get-started-head">
        <h1 id="get-started-heading" className="sf-display sf-headline-balance">
          Welcome to ServiceFlow
        </h1>
        <p>Which describes you best?</p>
      </div>

      <div className="sf-get-started-grid">
        {SIGNUP_PATHS.map(option => {
          const Icon = PATH_ICONS[option.id]
          return (
            <Link
              key={option.id}
              to={`/register?role=${option.id}`}
              state={location.state}
              className="sf-role-card"
            >
              <span className="sf-role-card-icon" aria-hidden="true">
                <Icon size={22} strokeWidth={1.75} />
              </span>
              <div className="sf-role-card-body">
                <h2 className="sf-role-card-title sf-display">
                  <span>{option.cardTitle}</span>
                  <span className="sf-role-card-arrow" aria-hidden="true">→</span>
                </h2>
                <p className="sf-role-card-desc">{option.description}</p>
              </div>
            </Link>
          )
        })}
      </div>

      <p className="sf-get-started-footer">
        Already have an account?{' '}
        <Link to="/login" state={location.state}>
          Sign in
        </Link>
      </p>
    </section>
  )
}
