import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { CITIES, NOTICE, MATCHES, REAL, getCity } from '../data/demo'
import { matchTitle, showingIn, statusOf } from '../lib/match'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import { useShowing } from '../state/live'
import { usePrefs } from '../state/prefs'
import { IconCalendar, IconChevronDown, IconFlame, IconPin, IconSearch, IconTicket } from './Icons'
import { Toasts } from './Social'
import { useSession } from '../state/session'
import { LANG, t } from '../lib/i18n'
import { setLang } from '../lib/lang'
import { STATIC_SITE } from '../api/client'

export function Wordmark({ small = false }: { small?: boolean }) {
  return (
    <span className={`wordmark${small ? ' small' : ''}`}>{t`Cheers & Cheer`}</span>
  )
}

/** A label that rolls up to a copy of itself on hover, like a flip sign. */
function Roll({ children }: { children: string }) {
  return (
    <span className="roll" data-t={children}>
      <span>{children}</span>
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Promo strip: tonight's headline game, straight from the schedule    */
/* ------------------------------------------------------------------ */
function PromoStrip() {
  const now = useMinute()
  const { city } = usePrefs()
  const m = useMemo(
    () =>
      MATCHES.filter((x) => x.home && statusOf(x, now) !== 'finished' && x.start.getTime() - now < 24 * 3_600_000)
        .map((x) => ({ x, fans: showingIn(x, city)?.fans ?? 0 }))
        .filter((r) => r.fans > 0)
        .sort((a, b) => b.fans - a.fans)[0]?.x,
    [now, city],
  )
  const local = useShowing(m?.id ?? '', city)
  if (!m || !local) return null
  const live = statusOf(m, now) === 'live'
  return (
    <div className="promo">
      <p className="promo-in">
        <span className={`promo-tag${live ? ' is-live' : ''}`}>{live ? t`Live now` : relativeDay(m.start, now)}</span>
        <b>{matchTitle(m)}</b>
        {!live && <span className="promo-dim">{fmtTime(m.start)}</span>}
        <span className="promo-sep" aria-hidden="true">·</span>
        <span className="promo-dim">{t`${local.venues} bars listed in ${getCity(city).name}`}</span>
        <Link to={`/map?match=${m.id}`} className="promo-link">{t`Find a seat`}</Link>
      </p>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Centre navigation with a highlight that glides between links        */
/* ------------------------------------------------------------------ */
const NAV = [
  { to: '/', label: t`Find`, icon: IconSearch, end: true },
  { to: '/games', label: t`Games`, icon: IconCalendar, end: false },
  { to: '/fans', label: t`Fan map`, icon: IconFlame, end: false },
  { to: '/map', label: t`Bars`, icon: IconPin, end: false },
  { to: '/me', label: t`My nights`, icon: IconTicket, end: false },
]

function TopNav() {
  const ref = useRef<HTMLElement>(null)
  const loc = useLocation()

  const place = (el: HTMLElement | null | undefined, hovering = false) => {
    const n = ref.current
    if (!n) return
    if (!el) {
      n.style.setProperty('--ind-o', '0')
      return
    }
    n.style.setProperty('--ind-x', `${el.offsetLeft}px`)
    n.style.setProperty('--ind-w', `${el.offsetWidth}px`)
    n.style.setProperty('--ind-o', '1')
    n.classList.toggle('is-hovering', hovering)
  }
  const toActive = () => place(ref.current?.querySelector<HTMLElement>('a.active'))

  useLayoutEffect(toActive, [loc.pathname])
  useEffect(() => {
    document.fonts?.ready.then(toActive)
    window.addEventListener('resize', toActive)
    return () => window.removeEventListener('resize', toActive)
  }, [])

  return (
    <nav className="topnav" aria-label={t`Main`} ref={ref} onMouseLeave={toActive}>
      <span className="topnav-ind" aria-hidden="true" />
      {NAV.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.end}
          className="topnav-link"
          onMouseEnter={(e) => place(e.currentTarget, true)}
          onFocus={(e) => place(e.currentTarget, true)}
          onBlur={toActive}
        >
          <Roll>{n.label}</Roll>
        </NavLink>
      ))}
    </nav>
  )
}

function CityPicker() {
  const { city, setCity } = usePrefs()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <div className="citypick" ref={ref}>
      <button className="citypick-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="listbox">
        <IconPin size={15} />
        <span>{getCity(city).name}</span>
        <IconChevronDown size={13} />
      </button>
      {open && (
        <ul className="citypick-menu" role="listbox" aria-label={t`Your city`}>
          {CITIES.map((c) => (
            <li key={c.id}>
              <button
                role="option"
                aria-selected={c.id === city}
                className={c.id === city ? 'on' : ''}
                onClick={() => {
                  setCity(c.id)
                  setOpen(false)
                }}
              >
                <span>{c.name}</span>
                <small>{c.pilot ? t`Pilot city` : c.country}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** How many games are on screens right now. */
function OnAir() {
  const now = useMinute()
  const n = MATCHES.filter((m) => statusOf(m, now) === 'live').length
  if (!n) return null
  return (
    <Link to="/games?date=live" className={`onair${n ? ' is-on' : ''}`} aria-label={t`${n} games live now`} title={t`Live now`}>
      <span className="onair-lamp" aria-hidden="true" />
      <b>{n}</b>
      <span className="onair-txt">{t`live`}</span>
    </Link>
  )
}

const IconUser = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.2-4 4.3-6 8-6s6.8 2 8 6" />
  </svg>
)

function AccountButton() {
  const { user, ready } = useSession()
  if (!ready) return <span className="acct-ph" />
  if (!user)
    return (
      <Link to="/signin" className="acct" aria-label={t`Sign in`} title={t`Sign in`}>
        <IconUser />
      </Link>
    )
  const initials = user.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  const owner = user.role === 'venue'
  return (
    <Link to={owner ? '/owner' : '/me'} className="acct is-in" aria-label={owner ? t`Venue dashboard` : t`My nights`} title={owner ? t`Venue dashboard` : t`My nights`}>
      {initials}
    </Link>
  )
}

function NavCta({ children }: { children: ReactNode }) {
  return (
    <Link to="/" className="nav-cta">
      {children}
      <span className="nav-cta-ico" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </Link>
  )
}

/** Scroll state for the header: flush at the top, a floating capsule once you move. */
function useScrolled(threshold = 16) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > threshold)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [threshold])
  return scrolled
}

export function Layout() {
  const loc = useLocation()
  const scrolled = useScrolled()
  // The questions fill one screen exactly, so nothing sits above or below them.
  const { user } = useSession()
  const owner = loc.pathname === '/owner' || (user?.role === 'venue' && loc.pathname.startsWith('/checkin/'))
  const asking = owner || ['/', '/fans', '/partners'].includes(loc.pathname) || /^\/(coupon|party|checkin)\//.test(loc.pathname)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [loc.pathname])

  return (
    <div className={`app${owner ? ' is-owner' : ''}`}>
      <a href="#main" className="skip">{t`Skip to content`}</a>
      {!REAL && !asking && <PromoStrip />}
      <header className={`topbar${scrolled ? ' is-scrolled' : ''}`}>
        <div className="topbar-in">
          <Link to="/" className="brand" aria-label={t`Cheers & Cheer home`}>
            <Wordmark />
            {!REAL && (
              <span className="demo-tag" title={t(NOTICE)}>{t`Demo`}</span>
            )}
          </Link>
          <TopNav />
          <div className="topbar-end">
            <button className="lang" lang={LANG === 'he' ? 'en' : 'he'} onClick={() => setLang(LANG === 'he' ? 'en' : 'he')}>
              {LANG === 'he' ? 'EN' : 'עב'}
            </button>
            <OnAir />
            {CITIES.length > 1 && <CityPicker />}
            <AccountButton />
            <NavCta>
              <Roll>{t`Find a bar`}</Roll>
            </NavCta>
          </div>
        </div>
      </header>

      <main id="main" className="page" key={loc.pathname}>
        <Outlet />
      </main>

      {!asking && <footer className="sitefoot">
        <div className="wrap sitefoot-in">
          <div>
            <Wordmark small />
            <p className="sitefoot-tag">{t`Cheer together. Cheers together.`}</p>
          </div>
          <p className="sitefoot-more">
            <Link to="/explore">{t`More to do`}</Link> <Link to="/crew">{t`Meet in the middle`}</Link> <Link to="/roar">{t`Roar`}</Link> <Link to="/teams">{t`My teams`}</Link> <Link to="/partners">{t`For bars`}</Link>
          </p>
          <p className="sitefoot-note">
            {t(NOTICE)}{!REAL && ' ' + t`Team crests are generic placeholders, not official marks. Venue names are illustrative, not real partners.`}{' '}
            {STATIC_SITE
              ? t`This online preview runs entirely in your browser: accounts, bookings and RSVPs you make are saved only on this device and are not shared with anyone else.`
              : REAL
                ? t`Only bars with the partner badge work with us.`
                : t`Bookings, RSVPs and venue confirmations you make are real and stored in this app’s database.`}
          </p>
        </div>
      </footer>}

      <Toasts />
      {!owner && <nav className="tabbar" aria-label={t`Main`}>
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className="tab">
            <n.icon size={22} />
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>}
    </div>
  )
}
