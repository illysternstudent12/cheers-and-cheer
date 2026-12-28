import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { DEMO, api, type Booking, type Coupon, type Override } from '../api/client'
import { Crest } from '../components/Crest'
import { IconCalendar, IconChevron, IconGift, IconTicket, IconUsers, SportIcon } from '../components/Icons'
import { errText, toast } from '../components/Social'
import { BROADCASTS, REAL, getLeague, getMatch, getTeam, getVenue } from '../data/demo'
import { LOCALE, t, tServer } from '../lib/i18n'
import { slotLabel } from '../lib/booking'
import { dayKey } from '../lib/filters'
import { matchTitle, statusOf } from '../lib/match'
import { fmtDate, fmtTime, relativeDay, useMinute } from '../lib/time'
import { refreshLive, useLive } from '../state/live'
import { useSession } from '../state/session'
import { Offers } from './owner/Offers'
import { Week } from './owner/Week'
import type { Match, Venue } from '../types'

type Tab = 'games' | 'offers' | 'door' | 'more' | 'bookings' | 'analytics' | 'settings'
const TABS: { id: Tab; label: string; icon: typeof IconGift }[] = [
  { id: 'games', label: t`Games`, icon: IconCalendar },
  { id: 'offers', label: t`Offers`, icon: IconGift },
  { id: 'door', label: t`Scan`, icon: IconTicket },
  { id: 'more', label: t`More`, icon: IconUsers },
]
/** These live behind "More". */
const EXTRA: { id: Tab; label: string; hint: string }[] = [
  { id: 'settings', label: t`Tables`, hint: t`How many fans can book for each game` },
  { id: 'bookings', label: t`Bookings`, hint: t`Everyone who saved a table` },
  { id: 'analytics', label: t`Numbers`, hint: t`Guests, regulars and your best games` },
]

/** This week's result, on the first screen, leading to the full numbers. */
function BroughtLine() {
  const [fans, setFans] = useState(0)
  useEffect(() => {
    api<AnalyticsData>('GET', '/owner/analytics').then((a) => setFans(a.week.fans), () => undefined)
  }, [])
  if (!fans) return null
  return (
    <Link className="brought-line" to="/owner?tab=analytics">
      {t`The app brought ${fans} fans this week`}
      <IconChevron size={18} />
    </Link>
  )
}

export function OwnerPage() {
  const { user, ready, logout } = useSession()
  const [params, setParams] = useSearchParams()
  const asked = params.get('tab') as Tab | null
  const tab: Tab = [...TABS, ...EXTRA].find((x) => x.id === asked)?.id ?? 'games'

  if (ready && !user) return <Navigate to="/signin?venue=1&next=/owner" replace />
  if (ready && user && user.role !== 'venue')
    return (
      <section className="wrap empty empty-page">
        <p className="empty-title">{t`This page is for bars`}</p>
        <p className="muted">{t`You’re signed in as a fan. Bars sign in with their own account.`}</p>
        <Link to="/partners" className="btn btn-primary">
          {t`I have a bar`}
        </Link>
      </section>
    )
  if (!user?.venueId) return <div className="page-loading" />
  const v = getVenue(user.venueId)!
  const extra = EXTRA.find((x) => x.id === tab)

  return (
    <div className="owner">
      <header className="ow-head">
        <h1>{v.name}</h1>
        <nav className="ow-tabs" role="tablist" aria-label={t`Your bar`}>
          {TABS.map((x) => (
            <button key={x.id} role="tab" aria-selected={tab === x.id || (x.id === 'more' && !!extra)} onClick={() => setParams(x.id === 'games' ? {} : { tab: x.id }, { replace: true })}>
              <x.icon size={20} />
              {x.label}
            </button>
          ))}
        </nav>
      </header>
      <div className={`ow-body${extra ? ' wrap' : ''}`} key={tab}>
        {tab === 'games' && (
          <>
            <BroughtLine />
            <Week venue={v} />
          </>
        )}
        {tab === 'offers' && <Offers venue={v} />}
        {tab === 'door' && <Tonight venue={v} />}
        {tab === 'more' && (
          <section className="gifts gifts-more">
            {EXTRA.map((x) => (
              <Link key={x.id} className="gift" to={`/owner?tab=${x.id}`}>
                <span>
                  <b>{x.label}</b>
                  <small>{x.hint}</small>
                </span>
              </Link>
            ))}
            <Link className="gift" to={`/venue/${v.id}`}>
              <span>
                <b>{t`Your page`}</b>
                <small>{t`What fans see`}</small>
              </span>
            </Link>
            <Link className="gift" to="/">
              <span>
                <b>{t`The fans’ app`}</b>
                <small>{t`Find a game like they do`}</small>
              </span>
            </Link>
            <button className="btn btn-ghost btn-block" onClick={() => logout()}>
              {t`Sign out`}
            </button>
          </section>
        )}
        {tab === 'bookings' && <Reservations venue={v} />}
        {tab === 'analytics' && <Analytics />}
        {tab === 'settings' && <Settings venue={v} />}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Shared: the venue's games (demo listing + owner changes)           */
/* ------------------------------------------------------------------ */

interface Row {
  m: Match
  listed: boolean // in the generated demo listing
  ov?: Override
}

function useVenueGames(venue: Venue) {
  const [ovs, setOvs] = useState<Override[] | null>(null)
  const reload = useCallback(() => {
    api<{ overrides: Override[] }>('GET', '/owner/broadcasts').then((r) => setOvs(r.overrides)).catch(() => setOvs([]))
  }, [])
  useEffect(reload, [reload])
  const now = useMinute()
  const rows = useMemo<Row[]>(() => {
    if (!ovs) return []
    const map = new Map(ovs.map((o) => [o.matchId, o]))
    const ids = new Set([...BROADCASTS.filter((b) => b.venueId === venue.id).map((b) => b.matchId), ...ovs.map((o) => o.matchId)])
    return [...ids]
      .map((id) => ({ m: getMatch(id)!, listed: BROADCASTS.some((b) => b.venueId === venue.id && b.matchId === id), ov: map.get(id) }))
      .filter((r) => r.m && statusOf(r.m, now) !== 'finished' && r.m.start.getTime() - now < 8 * 86_400_000)
      .sort((a, b) => a.m.start.getTime() - b.m.start.getTime())
  }, [ovs, venue.id, now])
  return { rows, reload, loading: !ovs }
}

function MatchLine({ m }: { m: Match }) {
  const h = getTeam(m.home)
  const a = getTeam(m.away)
  return (
    <span className="ow-match">
      <span className="ow-crests">
        {h ? <Crest team={h} size={22} /> : <SportIcon sport={m.sport} size={18} />}
        {a && <Crest team={a} size={22} />}
      </span>
      <span>
        <b>{matchTitle(m)}</b>
        <small>
          {getLeague(m.league).short} · {relativeDay(m.start)} {fmtTime(m.start)}
        </small>
      </span>
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Tonight: capacity + check-in                                       */
/* ------------------------------------------------------------------ */

interface Avail {
  plan: { offset: number; capacity: number; left: number }[]
  total: number
  baseline: number
  realTables: number
}

function Tonight({ venue }: { venue: Venue }) {
  const { rows, loading } = useVenueGames(venue)
  const now = useMinute()
  const upcoming = rows.filter((r) => r.ov?.status !== 'hidden' && r.m.start.getTime() - now < 30 * 3_600_000)
  const [sel, setSel] = useState<string>()
  // Default to the room's main event: the next game with the sound on, else the soonest.
  const current =
    upcoming.find((r) => r.m.id === sel) ??
    upcoming.find((r) => statusOf(r.m, now) === 'upcoming' && (r.ov ? !!r.ov.sound : BROADCASTS.some((b) => b.venueId === venue.id && b.matchId === r.m.id && b.sound))) ??
    upcoming[0]
  const [bookings, setBookings] = useState<Booking[]>([])
  const [avail, setAvail] = useState<Avail | null>(null)
  const tables = useLive().settings.find((s) => s.venueId === venue.id)?.tables ?? venue.tables

  const load = useCallback(() => {
    if (!current) return
    api<{ bookings: Booking[] }>('GET', `/owner/bookings?matchId=${current.m.id}`).then((r) => setBookings(r.bookings))
    api<Avail>('GET', `/owner/availability/${current.m.id}`).then(setAvail)
  }, [current?.m.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load])

  if (loading) return <div className="page-loading" />

  const active = bookings.filter((b) => b.status !== 'cancelled')
  const guests = active.reduce((n, b) => n + b.partySize, 0)
  const inside = active.filter((b) => b.status === 'checked_in').reduce((n, b) => n + b.partySize, 0)
  const left = avail ? avail.plan.reduce((n, s) => n + s.left, 0) : 0

  return (
    <div className="ow-tonight">
      <CheckIn onDone={load} />

      {!tables && !bookings.length ? null : upcoming.length === 0 ? (
        <p className="muted">{t`No games on your screens in the next 30 hours. Add one under Games.`}</p>
      ) : (
        <>
          <div className="chips chips-scroll ow-gamechips" role="tablist" aria-label={t`Game`}>
            {upcoming.map((r) => (
              <button key={r.m.id} className={`chip${current?.m.id === r.m.id ? ' on' : ''}`} onClick={() => setSel(r.m.id)} role="tab" aria-selected={current?.m.id === r.m.id}>
                {fmtTime(r.m.start)} · {matchTitle(r.m)}
              </button>
            ))}
          </div>

          {current && (
            <section className="ow-panel">
              <header className="ow-panel-head">
                <MatchLine m={current.m} />
                <span className={`ow-status ${current.ov ? 'ok' : 'demo'}`}>{current.ov ? t`Verified by you` : t`Demo listing — not verified`}</span>
              </header>
              <div className="kpis">
                <Kpi label={t`Booked guests`} value={guests} sub={t`${active.length} reservations`} />
                <Kpi label={t`Checked in`} value={inside} sub={guests ? t`${Math.round((inside / guests) * 100)}% arrived` : '—'} />
                <Kpi label={t`Tables free`} value={left} sub={avail ? t`of ${avail.total} bookable` : ''} />
              </div>
              {avail && avail.total > 0 && (
                <div className="cap">
                  <p className="cap-title">{t`Arrival slots`}</p>
                  {avail.plan.map((s) => {
                    const used = s.capacity - s.left
                    return (
                      <div key={s.offset} className="cap-row">
                        <span className="cap-k">
                          {fmtTime(new Date(current.m.start.getTime() + s.offset * 60_000))}
                          <small>{slotLabel(s.offset)}</small>
                        </span>
                        <span className="cap-bar" title={t`${used} of ${s.capacity} tables taken`}>
                          <span style={{ width: `${s.capacity ? (used / s.capacity) * 100 : 0}%` }} />
                        </span>
                        <span className="cap-v">{t`${s.left}/${s.capacity} free`}</span>
                      </div>
                    )
                  })}
                  {!DEMO && avail.baseline > 0 && (
                    <p className="fine">{t`Includes ${avail.baseline} tables of simulated demo occupancy, shown so the pilot venue isn’t empty.`}</p>
                  )}
                </div>
              )}
              <BookingTable bookings={bookings} onChange={load} />
            </section>
          )}
        </>
      )}
    </div>
  )
}

function Kpi({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="kpi">
      <span className="kpi-label">{label}</span>
      <span className="kpi-value" key={String(value)}>
        {value}
      </span>
      {sub && <span className="kpi-sub">{sub}</span>}
    </div>
  )
}

/** Code entry + camera scan (where the browser supports BarcodeDetector). */
export interface Scanned {
  venueId: string
  matchId: string
  code: string
}

export function CheckIn({ onDone, initial, onScan }: { onDone?: () => void; initial?: string; onScan?: (s: Scanned) => void }) {
  const [code, setCode] = useState(initial ?? '')
  const [result, setResult] = useState<{ ok: boolean; text: string; b?: Booking; give?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [scanning, setScanning] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const canScan = typeof window !== 'undefined' && 'BarcodeDetector' in window

  const submit = useCallback(
    async (raw: string) => {
      const c = raw.trim().split('/').pop()!.toUpperCase()
      if (!c) return
      setBusy(true)
      try {
        const r = await api<{ booking?: Booking; coupon?: Coupon; extra?: Coupon | null; already: boolean }>('POST', '/owner/checkin', { code: c })
        const got = r.coupon ?? r.booking
        if (got) onScan?.({ venueId: got.venueId, matchId: got.matchId, code: got.code })
        if (r.coupon) {
          const who = r.coupon.guestName?.split(' ')[0] ?? ''
          setResult(
            r.already
              ? { ok: false, text: t`Already used at ${fmtTime(new Date(r.coupon.usedAt!))}. Don’t give it again.` }
              : { ok: true, text: r.coupon.kind === 'prize' ? t`${who} had the best guess.` : t`Welcome ${who}.`, give: t(r.coupon.text) },
          )
          setCode('')
          return
        }
        if (!r.booking) return
        setResult({
          ok: true,
          b: r.booking,
          text: r.already ? t`${r.booking.code} was already checked in.` : t`Welcome ${r.booking.guestName?.split(' ')[0] ?? ''}, table for ${r.booking.partySize}.`,
          give: r.extra ? t`They also have a coupon: ${t(r.extra.text)}. Scan it when they use it.` : undefined,
        })
        setCode('')
        onDone?.()
        void refreshLive()
      } catch (e) {
        setResult({ ok: false, text: errText(e) })
      } finally {
        setBusy(false)
      }
    },
    [onDone, onScan],
  )

  // Arriving from a scanned QR link: check the guest in straight away, and only once.
  const sent = useRef(false)
  useEffect(() => {
    if (!initial || sent.current) return
    sent.current = true
    // eslint-disable-next-line react/set-state-in-effect
    void submit(initial)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!scanning) return
    let stream: MediaStream | undefined
    let raf = 0
    let stop = false
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (!video.current) return
        video.current.srcObject = stream
        await video.current.play()
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const det = new (window as any).BarcodeDetector({ formats: ['qr_code'] })
        const tick = async () => {
          if (stop || !video.current) return
          const codes = await det.detect(video.current).catch(() => [])
          if (codes[0]?.rawValue) {
            setScanning(false)
            void submit(codes[0].rawValue)
            return
          }
          raf = requestAnimationFrame(tick)
        }
        tick()
      } catch {
        setScanning(false)
        setResult({ ok: false, text: t('Couldn’t open the camera. Type the code instead.') })
      }
    })()
    return () => {
      stop = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [scanning, submit])

  return (
    <section className="checkin">
      <div>
        <header className="week-head">
          <h2>{t`Scan a table or a coupon`}</h2>
          <p>{canScan ? t`Or type the code under it.` : t`Point your phone’s camera at the guest’s code, or type it here.`}</p>
        </header>
        <form
          className="checkin-form"
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            void submit(code)
          }}
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder={t`6-letter code`}
            aria-label={t`6-letter code`}
            maxLength={40}
            autoCapitalize="characters"
            spellCheck={false}
          />
          <button className="btn btn-primary" disabled={busy || !code.trim()}>
            {t`OK`}
          </button>
          {canScan && (
            <button type="button" className="btn btn-ghost" onClick={() => setScanning((s) => !s)}>
              {scanning ? t`Stop camera` : t`Open camera`}
            </button>
          )}
        </form>
      </div>
      {scanning && <video ref={video} className="checkin-video" muted playsInline />}
      {result && (
        <div className={`checkin-result ${result.ok ? 'ok' : 'err'}`} role="status" key={result.text}>
          <span className="checkin-icon" aria-hidden="true">
            {result.ok ? '✓' : '!'}
          </span>
          <div>
            <b>{result.text}</b>
            {result.give && <p className="checkin-give">{result.b ? result.give : t`Give them: ${result.give}`}</p>}
            {result.b && (
              <small>{t`${tServer(result.b.matchTitle)} · arrive ${fmtTime(new Date(result.b.arriveAt))} · ${result.b.tables} ${result.b.tables === 1 ? t`table` : t`tables`}${result.b.note ? ` · “${result.b.note}”` : ''}`}</small>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

const STATUS: Record<Booking['status'], string> = { confirmed: t`Confirmed`, cancelled: t`Cancelled`, checked_in: t`Checked in`, no_show: t`No-show` }

function BookingTable({ bookings, onChange, showGame = false }: { bookings: Booking[]; onChange: () => void; showGame?: boolean }) {
  const now = useMinute()
  const act = async (b: Booking, kind: 'checkin' | 'noshow') => {
    try {
      if (kind === 'checkin') await api('POST', '/owner/checkin', { code: b.code })
      else await api('POST', `/owner/bookings/${b.code}/no-show`)
      toast(kind === 'checkin' ? t`${b.code} checked in` : t`${b.code} marked as no-show`)
      onChange()
    } catch (e) {
      toast(errText(e), 'err')
    }
  }
  if (!bookings.length) return <p className="muted">{t`No reservations yet.`}</p>
  return (
    <div className="ow-table-wrap">
      <table className="ow-table">
        <thead>
          <tr>
            <th>{t`Code`}</th>
            <th>{t`Guest`}</th>
            {showGame && <th>{t`Game`}</th>}
            <th>{t`Arrive`}</th>
            <th>{t`Party`}</th>
            <th>{t`Status`}</th>
            <th>
              <span className="sr-only">{t`Actions`}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((b) => (
            <tr key={b.code} className={`is-${b.status}`}>
              <td className="mono">{b.code}</td>
              <td>
                {b.guestName}
                {!DEMO && b.seeded && <span className="demo-pill">{t`Demo`}</span>}
                {b.note && <small className="ow-note">“{b.note}”</small>}
              </td>
              {showGame && (
                <td>
                  {tServer(b.matchTitle)}
                  <small className="ow-note">{fmtDate(new Date(b.matchStart))}</small>
                </td>
              )}
              <td>{fmtTime(new Date(b.arriveAt))}</td>
              <td>
                {b.partySize} · {b.tables}t
              </td>
              <td>
                <span className={`st st-${b.status}`}>{STATUS[b.status]}</span>
              </td>
              <td className="ow-actions">
                {b.status === 'confirmed' && (
                  <>
                    <button className="btn btn-primary btn-xs" onClick={() => act(b, 'checkin')}>{t`Check in`}</button>
                    {Date.parse(b.matchStart) < now && (
                      <button className="btn btn-ghost btn-xs" onClick={() => act(b, 'noshow')}>{t`No-show`}</button>
                    )}
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* All reservations                                                   */
/* ------------------------------------------------------------------ */

function Reservations({ venue }: { venue: Venue }) {
  const [all, setAll] = useState<Booking[] | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'all' | Booking['status']>('all')
  const [hideDemo, setHideDemo] = useState(false)
  const load = useCallback(() => {
    api<{ bookings: Booking[] }>('GET', '/owner/bookings').then((r) => setAll(r.bookings))
  }, [])
  useEffect(load, [load])
  if (!all) return <div className="page-loading" />
  const list = all.filter(
    (b) =>
      (status === 'all' || b.status === status) &&
      (!hideDemo || !b.seeded) &&
      (!q || b.code.includes(q.toUpperCase()) || b.guestName?.toLowerCase().includes(q.toLowerCase()) || tServer(b.matchTitle).toLowerCase().includes(q.toLowerCase())),
  )
  return (
    <div>
      <div className="ow-filters">
        <input className="ow-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t`Search code, guest or game`} aria-label={t`Search reservations`} />
        <div className="chips chips-wrap">
          {(['all', 'confirmed', 'checked_in', 'no_show', 'cancelled'] as const).map((s) => (
            <button key={s} className={`chip${status === s ? ' on' : ''}`} onClick={() => setStatus(s)}>
              {s === 'all' ? t`All` : STATUS[s]}
            </button>
          ))}
          {!REAL && !DEMO && <button className={`chip${hideDemo ? ' on' : ''}`} onClick={() => setHideDemo((h) => !h)} aria-pressed={hideDemo}>{t`Real only`}</button>}
        </div>
      </div>
      <p className="muted">
        {t`${list.length} of ${all.length} reservations at ${venue.name}.`}
        {!REAL && !DEMO && (
          <>
            {' '}{t`Rows marked`}{' '}<span className="demo-pill">{t`Demo`}</span>{' '}{t`are seeded history.`}
          </>
        )}
      </p>
      <BookingTable bookings={list} onChange={load} showGame />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Analytics                                                          */
/* ------------------------------------------------------------------ */

interface AnalyticsData {
  totals: {
    bookings: number
    covers: number
    cancelled: number
    attended: number
    attendanceRate: number | null
    guests: number
    repeatGuests: number
    repeatRate: number | null
  }
  week: { fans: number; before: number; tables: number; coupons: number; ratings: { n: number; great: number } }
  seededCount: number
  days: { day: string; bookings: number; covers: number; attended: number }[]
  topGames: { title: string; covers: number; bookings: number }[]
}

/** The one number a bar would pay for: people the app walked through its door. */
function Brought({ w }: { w: AnalyticsData['week'] }) {
  const [spend, setSpend] = useState(90)
  return (
    <section className="brought">
      <p>{t`This week the app brought you`}</p>
      <h2>
        <b>{w.fans}</b> {t`fans`}
      </h2>
      <ul>
        <li>{w.coupons ? t`${w.tables} tables and ${w.coupons} coupons, all scanned at your door` : t`${w.tables} tables, all scanned at your door`}</li>
        {w.before > 0 && <li>{w.fans >= w.before ? t`${w.fans - w.before} more than last week` : t`${w.before - w.fans} fewer than last week`}</li>}
        {w.ratings.n > 0 && <li>{t`${Math.round((w.ratings.great / w.ratings.n) * 100)}% said the night was great`}</li>}
      </ul>
      {w.fans > 0 && (
        <label>
          {t`If each spends about ₪`}
          <input type="number" inputMode="numeric" min={0} max={999} value={spend} onChange={(e) => setSpend(Math.max(0, Math.min(999, Number(e.target.value) || 0)))} />
          <span>
            {t`that’s`} <b>₪{(w.fans * spend).toLocaleString('en-US')}</b>
          </span>
        </label>
      )}
    </section>
  )
}

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`)

function Analytics() {
  const [a, setA] = useState<AnalyticsData | null>(null)
  useEffect(() => {
    api<AnalyticsData>('GET', '/owner/analytics').then(setA)
  }, [])
  if (!a) return <div className="page-loading" />
  const sum = a.totals
  return (
    <div className="ow-analytics">
      <Brought w={a.week} />
      {!DEMO && a.seededCount > 0 && (
        <p className="ow-intro">{t`Includes`}{' '}<b>{a.seededCount}</b>{' '}{t`seeded demo reservations so the pilot dashboard has history. Real bookings are added on top.`}</p>
      )}
      <div className="kpis kpis-4">
        <Kpi label={t`Bookings`} value={sum.bookings} sub={t`${sum.covers} people, ${sum.cancelled} cancelled`} />
        <Kpi label={t`Attendance`} value={pct(sum.attendanceRate)} sub={t`${sum.attended} checked in`} />
        <Kpi label={t`Guests`} value={sum.guests} sub={t`different fans who came`} />
        <Kpi label={t`Repeat visits`} value={pct(sum.repeatRate)} sub={t`${sum.repeatGuests} fans came back`} />
      </div>
      <CoversChart days={a.days} />
      <section className="ow-panel">
        <p className="cap-title">{t`Top games by covers`}</p>
        <ol className="topgames">
          {a.topGames.map((g, i) => (
            <li key={g.title + i}>
              <span className="topgames-n">{i + 1}</span>
              <span className="topgames-t">{tServer(g.title)}</span>
              <span className="topgames-v">
                <b>{g.covers}</b>{' '}{t`covers · ${g.bookings} bookings`}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

/** Single-series bar chart: covers per match day, past 2 weeks + next week. */
function CoversChart({ days }: { days: AnalyticsData['days'] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(4, ...days.map((d) => d.covers))
  const nice = Math.ceil(max / 10) * 10
  const W = 720
  const H = 220
  const pad = { l: 34, r: 8, t: 12, b: 26 }
  const bw = (W - pad.l - pad.r) / days.length
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / nice)
  const now = useMinute()
  const todayKey = dayKey(new Date(now))
  const todayIdx = days.findIndex((d) => d.day === todayKey)
  const ticks = [0, nice / 2, nice]
  const h = hover !== null ? days[hover] : null

  return (
    <section className="ow-panel chart">
      <p className="cap-title">{t`Covers per match day`}</p>
      <div className="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t`Covers booked per day, last 14 days and next 7`} onMouseLeave={() => setHover(null)}>
          {ticks.map((tk) => (
            <g key={tk}>
              <line x1={pad.l} x2={W - pad.r} y1={y(tk)} y2={y(tk)} className="chart-grid" />
              <text x={pad.l - 6} y={y(tk) + 4} className="chart-axis" textAnchor="end">
                {tk}
              </text>
            </g>
          ))}
          {days.map((d, i) => {
            const x = pad.l + i * bw
            const isToday = d.day === todayKey
            const future = d.day > todayKey
            const top = y(d.covers)
            return (
              <g key={d.day} onMouseEnter={() => setHover(i)}>
                <rect x={x} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
                {d.covers > 0 && (
                  <path
                    className={`chart-bar${future ? ' future' : ''}${hover === i ? ' hot' : ''}`}
                    d={`M${x + 2} ${H - pad.b}V${top + 4}a4 4 0 0 1 4 -4h${bw - 12}a4 4 0 0 1 4 4V${H - pad.b}z`}
                    style={{ animationDelay: `${i * 25}ms`, transformOrigin: `0 ${H - pad.b}px` }}
                  />
                )}
                {(isToday || (i % 3 === 0 && Math.abs(i - todayIdx) > 1)) && (
                  <text x={x + bw / 2} y={H - 8} className={`chart-axis${isToday ? ' today' : ''}`} textAnchor="middle">
                    {isToday ? t`Today` : new Date(d.day + 'T12:00').toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })}
                  </text>
                )}
                {isToday && <line x1={x + bw / 2} x2={x + bw / 2} y1={pad.t} y2={H - pad.b} className="chart-today" />}
              </g>
            )
          })}
        </svg>
        {h && (
          <div className="chart-tip" style={{ left: `${((pad.l + (hover! + 0.5) * bw) / W) * 100}%` }}>
            <b>{new Date(h.day + 'T12:00').toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })}</b>
            <span>{t`${h.covers} covers`}</span>
            <span>{t`${h.bookings} bookings`}</span>
            {h.day <= todayKey && <span>{t`${h.attended} checked in`}</span>}
          </div>
        )}
      </div>
      <p className="fine">{t`Lighter bars are upcoming days (bookings so far).`}</p>
      <table className="sr-only">
        <caption>{t`Covers per day`}</caption>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}>
              <th>{d.day}</th>
              <td>{t`${d.covers} covers`}</td>
              <td>{t`${d.bookings} bookings`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Settings                                                           */
/* ------------------------------------------------------------------ */

function Settings({ venue }: { venue: Venue }) {
  const [tables, setTables] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api<{ tables: number }>('GET', '/owner/venue').then((r) => setTables(r.tables))
  }, [])
  if (tables === null) return <div className="page-loading" />
  return (
    <form
      className="ow-panel ow-settings"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          await api('PUT', '/owner/settings', { tables })
          toast(t`Capacity saved — availability updates right away`)
          void refreshLive()
        } catch (e2) {
          toast(errText(e2), 'err')
        } finally {
          setBusy(false)
        }
      }}
    >
      <label className="field">
        <span>{t`Bookable tables per game`}</span>
        <input type="number" min={0} max={200} value={tables} onChange={(e) => setTables(Number(e.target.value))} />
        <small>{t`Tables seat 4 and are split across four arrival slots. Set 0 to pause online bookings.`}{' '}{venue.capacity && t`Room capacity: about ${venue.capacity}.`}
        </small>
      </label>
      <button className="btn btn-primary" disabled={busy}>{t`Save capacity`}</button>
    </form>
  )
}
