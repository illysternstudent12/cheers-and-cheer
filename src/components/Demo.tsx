import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { DEMO } from '../api/client'
import { Sheet } from './Sheet'
import { getMatch, getVenue } from '../data/demo'
import { DEMO_BAR, DEMO_FAN, DEMO_PASSWORD, demoOwner } from '../lib/demo'
import { clearDemo, jumpTo } from '../lib/demoClock'
import { t } from '../lib/i18n'
import { matchTitle, statusOf } from '../lib/match'
import { fmtTime, useMinute } from '../lib/time'
import { refreshLive, useBroadcasts, useLive } from '../state/live'
import { useSession } from '../state/session'
import type { Match } from '../types'

const MIN = 60_000

/** Pages the bar uses. Anywhere else in the demo you are the fan. */
const BAR_PAGES = /^\/(owner|checkin|partners|signin|join|team)(\/|$)/
let entering = false
/** On the way to a bar page: signed in as the bar, but the page hasn't opened yet. */
let toBar = false
/** Opening the demo straight on a bar page, from a link, starts as the bar. */
let arriving = true

/** In the demo everyone is already someone: a fan, or with one tap, a bar. */
export function useDemoSides() {
  const { login } = useSession()
  const nav = useNavigate()
  return {
    asFan: async (to = '/') => {
      await login(DEMO_FAN.email, DEMO_FAN.password)
      nav(to)
    },
    asBar: async (venueId = DEMO_BAR, to = '/owner') => {
      toBar = true
      try {
        await login(demoOwner(venueId), DEMO_PASSWORD)
        nav(to)
      } catch {
        toBar = false
      }
    },
  }
}

/** The bar the fan is dealing with right now, so switching sides lands on its counter. */
function useMyBar() {
  const mine = useLive().mine
  const { pathname } = useLocation()
  const seen = getVenue(/^\/venue\/([^/]+)/.exec(pathname)?.[1] ?? '')?.id
  return seen ?? mine?.requests.at(-1)?.venueId ?? mine?.bookings.at(-1)?.venueId ?? mine?.coupons[0]?.venueId ?? DEMO_BAR
}

export function DemoSwitch() {
  const { user, ready, login } = useSession()
  const { asFan, asBar } = useDemoSides()
  const { pathname } = useLocation()
  const bar = useMyBar()
  const [busy, setBusy] = useState(false)
  const fanSide = !BAR_PAGES.test(pathname)
  useEffect(() => {
    if (!fanSide) toBar = false
    if (!ready) return
    const bar = arriving && /^\/owner/.test(pathname) && user?.role !== 'venue'
    arriving = false
    if (bar) {
      entering = true
      void login(demoOwner(DEMO_BAR), DEMO_PASSWORD).finally(() => (entering = false))
      return
    }
    if (entering || toBar || (user && !(user.role === 'venue' && fanSide))) return
    entering = true
    void login(DEMO_FAN.email, DEMO_FAN.password).finally(() => (entering = false))
  }, [ready, user, login, fanSide, pathname])
  const owner = user?.role === 'venue'
  const go = async () => {
    setBusy(true)
    await (owner ? asFan() : asBar(bar)).finally(() => setBusy(false))
  }
  return (
    <button className="demo-switch" onClick={go} disabled={busy || !user}>
      {owner ? t`Be a fan` : t`Be the bar`}
    </button>
  )
}

/** After asking a bar: see the request from the bar's side, on the day of that game. */
export function DemoAnswer({ venueId, matchId }: { venueId: string; matchId: string }) {
  const { asBar } = useDemoSides()
  return (
    <button className="demo-next" onClick={() => void asBar(venueId, `/owner?tab=games&g=${matchId}`)}>
      <span>{t`Demo`}</span>
      <b>{t`See it as the bar`}</b>
    </button>
  )
}

const endOf = (m: Match) => m.start.getTime() + (m.durationMin + 10) * MIN

/**
 * One button that moves the story of the night on: an hour before the game,
 * the scan at the door, then after the final whistle.
 */
export function DemoNext({ venueId, matchId, code, inside }: { venueId: string; matchId: string; code: string; inside: boolean }) {
  const now = useMinute()
  const nav = useNavigate()
  const { asFan, asBar } = useDemoSides()
  const { user } = useSession()
  const m = getMatch(matchId)
  if (!DEMO || !m) return null
  const over = statusOf(m, now) === 'finished'
  if (over && !inside) return null
  const after = `/after/${venueId}/${matchId}`
  const jump = async (at: number) => {
    jumpTo(at)
    await refreshLive()
  }
  const [label, go] = over
    ? [t`After the game: how was it?`, () => asFan(after)]
    : inside
      ? [t`Skip to after the game`, async () => (await jump(endOf(m)), user?.role === 'venue' ? asFan() : nav('/'))]
      : m.start.getTime() - now > 65 * MIN
        ? [t`Skip to an hour before the game`, () => jump(m.start.getTime() - 60 * MIN)]
        : [t`Scan it as the bar`, () => asBar(venueId, `/checkin/${code}`)]
  return (
    <button className="demo-next" onClick={() => void go()}>
      <span>{t`Demo`}</span>
      <b>{label}</b>
    </button>
  )
}

/* -------------------------------- alerts ------------------------------- */

interface Alert {
  key: string
  title: string
  text: string
  to: string
}
const SEEN = 'cc-demo-seen'
const seen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN) ?? '[]')
  } catch {
    return []
  }
}

/** How the app's alerts would look on a phone. Only in the demo: the real app doesn't send any yet. */
export function DemoAlerts() {
  const live = useLive()
  const list = useBroadcasts()
  const now = useMinute()
  const nav = useNavigate()
  const { user } = useSession()
  const [shown, setShown] = useState<Alert | null>(null)
  const mine = user?.role === 'fan' ? live.mine : null

  useEffect(() => {
    // An alert leaves with the side it was for.
    if (!mine) return setShown(null)
    const out: Alert[] = []
    for (const r of mine.requests) {
      const m = getMatch(r.matchId)
      if (m && statusOf(m, now) !== 'finished' && list.some((b) => b.venueId === r.venueId && b.matchId === r.matchId && b.listing === 'venue'))
        out.push({ key: `yes:${r.venueId}:${r.matchId}`, title: t`Your game is confirmed`, text: t`${getVenue(r.venueId)!.name} is showing ${matchTitle(m)}. Save a table.`, to: `/venue/${r.venueId}?match=${r.matchId}` })
    }
    const nights = [
      ...mine.bookings.map((b) => ({ ...b, to: `/ticket/${b.code}`, inside: b.status === 'checked_in', table: true })),
      ...mine.coupons.filter((c) => c.kind === 'visit').map((c) => ({ ...c, to: `/coupon/${c.code}`, inside: !!c.usedAt, table: false })),
    ]
    for (const n of nights) {
      const m = getMatch(n.matchId)
      const v = getVenue(n.venueId)
      if (!m || !v) continue
      const left = m.start.getTime() - now
      if (left > 0 && left <= 65 * MIN && !n.inside)
        out.push({ key: `soon:${m.id}`, title: t`Kick-off in an hour`, text: n.table ? t`${matchTitle(m)}, ${fmtTime(m.start)}. Your table at ${v.name} is waiting.` : t`${matchTitle(m)}, ${fmtTime(m.start)}. Your coupon at ${v.name} is ready.`, to: n.to })
      if (n.inside && statusOf(m, now) === 'finished' && !mine.ratings.some((r) => r.matchId === m.id && r.venueId === v.id))
        out.push({ key: `after:${m.id}`, title: t`What a night`, text: t`How was it at ${v.name}?`, to: `/after/${v.id}/${m.id}` })
    }
    // One that is no longer true, like a kick-off after the game, goes at once.
    if (shown) {
      if (!out.some((a) => a.key === shown.key)) setShown(null)
      return
    }
    const fresh = out.find((a) => !seen().includes(a.key))
    if (!fresh) return
    const id = setTimeout(() => setShown(fresh), 700)
    return () => clearTimeout(id)
  }, [mine, list, now, shown])

  useEffect(() => {
    if (!shown) return
    localStorage.setItem(SEEN, JSON.stringify([...seen(), shown.key]))
    const id = setTimeout(() => setShown(null), 12_000)
    return () => clearTimeout(id)
  }, [shown])

  if (!shown) return null
  return (
    <button
      className="alert"
      role="alert"
      onClick={() => {
        setShown(null)
        nav(shown.to)
      }}
    >
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="42" height="42" />
      <span>
        <small>Cheers &amp; Cheer, {t`now`}</small>
        <b>{shown.title}</b>
        {shown.text}
      </span>
    </button>
  )
}

/** Clears everything done in the demo, so it can be shown again. */
export function restartDemo() {
  clearDemo()
  location.assign(import.meta.env.BASE_URL)
}

/** Said once in each browser, before anything else: what is real here and what isn't. */
export function DemoWelcome() {
  const [open, setOpen] = useState(() => {
    try {
      return !localStorage.getItem('cc-demo-told')
    } catch {
      return true
    }
  })
  if (!open) return null
  const close = () => {
    try {
      localStorage.setItem('cc-demo-told', '1')
    } catch {
      /* private mode: it is said again next time */
    }
    setOpen(false)
  }
  return (
    <Sheet open onClose={close} title={t`Match night, once the bars join`}>
      <p className="demo-told">{t`This is a demo. The bars are real, but they haven’t joined yet. Games, offers, bookings and fan numbers are examples.`}</p>
      <button className="btn btn-beer btn-block" onClick={close}>{t`Let’s go`}</button>
    </Sheet>
  )
}
