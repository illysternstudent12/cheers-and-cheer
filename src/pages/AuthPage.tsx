import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Wordmark } from '../components/Layout'
import { errText } from '../components/Social'
import { t } from '../lib/i18n'
import { useSession } from '../state/session'

export function AuthPage({ mode }: { mode: 'signin' | 'join' }) {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { login, register, guest } = useSession()
  const venueMode = params.get('venue') === '1'
  const next = params.get('next') || (venueMode ? '/owner' : '/me')
  const why = params.get('why')

  // A name is enough for fans. Email and password are only for keeping it across phones.
  const [quick, setQuick] = useState(!venueMode && mode === 'signin')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [venueCode, setVenueCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const u = quick
        ? await guest(name)
        : mode === 'signin'
          ? await login(email, password)
          : await register({ name, email, password, venueCode: venueMode ? venueCode : undefined })
      nav(u.role === 'venue' && !params.get('next') ? '/owner' : next, { replace: true })
    } catch (e2) {
      setErr(errText(e2))
    } finally {
      setBusy(false)
    }
  }

  const q = (m: 'signin' | 'join') => `/${m}?${new URLSearchParams({ ...(params.get('next') ? { next } : {}), ...(venueMode ? { venue: '1' } : {}) })}`

  return (
    <section className="auth">
      <div className="auth-card">
        <div className="auth-arch" aria-hidden="true">
          <Wordmark />
        </div>
        <h1 className="display display-sm">{venueMode ? t`Run your room` : quick ? t`What do we call you?` : mode === 'signin' ? t`Sign in` : t`Create an account`}</h1>
        {why && <p className="auth-why">{why}</p>}

        {!quick && <div className="seg" role="tablist">
          <Link to={q('signin')} role="tab" aria-selected={mode === 'signin'} replace>{t`Sign in`}</Link>
          <Link to={q('join')} role="tab" aria-selected={mode === 'join'} replace>{t`Create account`}</Link>
        </div>}

        <form onSubmit={submit} className="form" noValidate>
          {(quick || mode === 'join') && (
            <label className="field">
              <span>{venueMode || quick ? t`Your name` : t`Name`}</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={60} />
            </label>
          )}
          {!quick && <><label className="field">
            <span>{t`Email`}</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </label>
          <label className="field">
            <span>{t`Password`}</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              minLength={8}
              required
            />
            {mode === 'join' && <small>{t`At least 8 characters.`}</small>}
          </label></>}
          {mode === 'join' && venueMode && (
            <label className="field">
              <span>{t`Venue code`}</span>
              <input value={venueCode} onChange={(e) => setVenueCode(e.target.value)} placeholder={t`From your Cheers & Cheer partner pack`} required />
              <small>
                {t`Works once.`} <Link to="/partners">{t`No code yet? Ask for one`}</Link>
              </small>
            </label>
          )}
          {err && (
            <p className="form-err" role="alert">
              {err}
            </p>
          )}
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? t`One moment…` : quick ? t`Let’s go` : mode === 'signin' ? t`Sign in` : venueMode ? t`Create venue account` : t`Create account`}
          </button>
        </form>

        {!venueMode && (
          <p className="auth-switch">
            <button className="linkish" onClick={() => setQuick(!quick)}>
              {quick ? t`I have an account` : t`Skip it, just use my name`}
            </button>
          </p>
        )}
        <p className="auth-switch">
          {venueMode ? (
            <Link to={`/${mode}`}>{t`I’m a fan, not a venue`}</Link>
          ) : (
            <Link to="/partners">{t`Own a bar? Become a partner`}</Link>
          )}
        </p>
      </div>
    </section>
  )
}
