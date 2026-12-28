import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import { AskBar } from '../components/AskBar'
import { Bubbles } from '../components/Bubbles'
import { Crest, Monogram } from '../components/Crest'
import { IconArrowLeft, IconPin, IconSpark, IconUsers, SportIcon } from '../components/Icons'
import { ProofPint, proofLine } from '../components/Proof'
import { TheyPutItOn } from '../components/PutItOn'
import { errText, shareLink, toast, useAuthed } from '../components/Social'
import { BIG_GAMES, MATCHES, getCity, getMatch, getTeam, getVenue } from '../data/demo'
import { ask, judge, type Pick } from '../lib/ask'
import { areasOf } from '../lib/crew'
import { matchTitle, statusOf } from '../lib/match'
import { siteUrl, useOrigin } from '../lib/origin'
import { trending } from '../lib/recommend'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import { fmtKm } from '../lib/venues'
import { refreshLive, useBroadcasts, useLive, withLeads } from '../state/live'
import { usePrefs } from '../state/prefs'
import { useSession } from '../state/session'
import type { Match, Team } from '../types'

/*
 * The front door: four quick questions, one per screen, then one bar.
 * Answers live in the address, so the phone's back button undoes one answer:
 *   t = team (or "any"), q = typed or spoken, g = game, n = people, from = area
 */

const GROUPS = [
  { n: 1, label: 'Just me' },
  { n: 2, label: 'Two' },
  { n: 4, label: 'Three or four' },
  { n: 6, label: 'Five or more' },
]
const SOON = 21 * 86_400_000

/** A club's football and basketball sides are one answer: "Maccabi Tel Aviv". */
const clubOf = (t: Team) => t.name.replace(/ BC$/, '')

export function FindPage() {
  const [params, setParams] = useSearchParams()
  const prefs = usePrefs()
  const now = useMinute()
  const origin = useOrigin()
  const listed = useBroadcasts()
  const list = useMemo(() => withLeads(listed), [listed])
  const t = params.get('t')
  const q = params.get('q')
  const m = getMatch(params.get('g') ?? '')
  const n = Number(params.get('n')) || 0
  const from = params.get('from')

  const set = (next: Record<string, string>) => setParams({ ...Object.fromEntries(params), ...next })

  const coming = useMemo(() => MATCHES.filter((x) => statusOf(x, now) !== 'finished' && x.start.getTime() - now < SOON), [now])
  const clubs = useMemo(() => {
    const seen = new Map<string, { club: string; team: Team; score: number }>()
    for (const x of coming)
      for (const team of [getTeam(x.home), getTeam(x.away)]) {
        if (!team) continue
        const club = clubOf(team)
        const score = (BIG_GAMES[team.id] ?? 0.7) + (prefs.favTeams.includes(team.id) ? 10 : 0)
        const old = seen.get(club)
        if (!old || score > old.score) seen.set(club, { club, team, score })
      }
    return [...seen.values()].sort((a, b) => b.score - a.score).slice(0, 5)
  }, [coming, prefs.favTeams])

  const gamesOf = (club: string) => coming.filter((x) => [x.home, x.away].some((id) => id && clubOf(getTeam(id)!) === club))
  const heard = useMemo(() => (q ? ask(q, { city: prefs.city, origin, list, now, favTeams: prefs.favTeams }) : null), [q, prefs.city, prefs.favTeams, list, now]) // eslint-disable-line react-hooks/exhaustive-deps

  const pickClub = (club: string) => {
    const g = gamesOf(club)
    // Only one game coming up: no point asking which.
    set({ t: club, ...(g.length === 1 ? { g: g[0].id } : {}) })
  }
  // "Maccabi tonight, 4 of us, near Florentin" already answers most of the questions.
  const say = (text: string) => {
    const a = ask(text, { city: prefs.city, origin, list, now, favTeams: prefs.favTeams })
    const area = areasOf(prefs.city).find((x) => x.name === a.wish.area)
    set({ q: text, ...(a.wish.party ? { n: String(a.wish.party) } : {}), ...(area ? { from: area.id } : a.wish.near && origin.gps ? { from: 'me' } : {}) })
  }

  if (m && n && from) return <Result m={m} n={n} from={from} onChange={() => setParams({ g: m.id, n: String(n) })} />
  if (m && n) return <Where m={m} n={n} onPick={(id) => set({ from: id })} />
  if (m)
    return (
      <Question step={3} title="How many of you?" back sub={<GameLine m={m} />}>
        <div className="picks picks-2">
          {GROUPS.map((g) => (
            <button key={g.n} className="pickbtn pickbtn-tall" onClick={() => set({ n: String(g.n) })}>
              <Glasses n={g.n} />
              <b>{g.label}</b>
            </button>
          ))}
        </div>
      </Question>
    )
  if (t || q) {
    const games = q ? (heard?.match ? [heard.match, ...heard.others] : []) : t === 'any' ? trending(prefs.city, now, 4) : gamesOf(t!)
    return (
      <Question step={2} title={games.length ? 'Which game?' : 'No game found'} back sub={games.length === 0 ? `Nothing coming up for “${q ?? t}”. Try another team.` : undefined}>
        <div className="picks picks-1">
          {games.slice(0, 4).map((g) => (
            <button key={g.id} className="pickbtn pickbtn-row" onClick={() => set({ g: g.id })}>
              <Sides m={g} size={30} />
              <span>
                <b>{matchTitle(g)}</b>
                <small>
                  <When m={g} />
                </small>
              </span>
            </button>
          ))}
        </div>
        {games.length === 0 && <AskBar value={q ?? ''} onAsk={say} />}
      </Question>
    )
  }
  return (
    <Question step={1} title="Who are you watching?">
      <TheyPutItOn />
      <div className="picks picks-2">
        {clubs.map(({ club, team }) => (
          <button key={club} className="pickbtn" onClick={() => pickClub(club)}>
            <Crest team={team} size={34} />
            <b>{club}</b>
          </button>
        ))}
        <button className="pickbtn pickbtn-any" onClick={() => set({ t: 'any' })}>
          <IconSpark size={30} />
          <b>Any good game</b>
        </button>
      </div>
      <AskBar onAsk={say} placeholder="Another team" />
    </Question>
  )
}

/* ------------------------------ questions ------------------------------ */

function Question({ step, title, sub, back, children }: { step: number; title: string; sub?: ReactNode; back?: boolean; children: ReactNode }) {
  const nav = useNavigate()
  const h = useRef<HTMLHeadingElement>(null)
  // Screen readers hear each new question; the first one is just the page.
  useEffect(() => {
    if (step > 1) h.current?.focus({ preventScroll: true })
  }, [step])
  return (
    <section className="beer find">
      <Bubbles />
      <div className="wrap find-in" key={step}>
        <div className="find-top">
          {back && (
            <button className="find-back" onClick={() => (window.history.state?.idx > 0 ? nav(-1) : nav('/'))} aria-label="Back to the last question">
              <IconArrowLeft size={22} />
            </button>
          )}
          <ol className="find-steps" aria-label={`Question ${step} of 4`}>
            {[1, 2, 3, 4].map((s) => (
              <li key={s} className={s <= step ? 'on' : ''} />
            ))}
          </ol>
        </div>
        <h1 ref={h} tabIndex={-1}>
          {title}
        </h1>
        {sub && <p className="find-sub">{sub}</p>}
        {children}
      </div>
    </section>
  )
}

/** The last question. */
function Where({ m, n, onPick }: { m: Match; n: number; onPick: (id: string) => void }) {
  const prefs = usePrefs()
  const areas = areasOf(prefs.city)
  const [finding, setFinding] = useState(false)
  const near = () => {
    if (prefs.here) return onPick('me')
    if (!('geolocation' in navigator)) return toast('This phone can’t share its location. Pick an area.', 'err')
    setFinding(true)
    navigator.geolocation.getCurrentPosition(
      (p) => {
        prefs.setHere({ lat: p.coords.latitude, lng: p.coords.longitude })
        onPick('me')
      },
      () => {
        setFinding(false)
        toast('We couldn’t find you. Pick an area.', 'err')
      },
      { enableHighAccuracy: false, timeout: 8000 },
    )
  }
  return (
    <Question step={4} title="Coming from where?" back>
      <button className="pickbtn pickbtn-near" onClick={near} disabled={finding}>
        <IconPin size={22} />
        <b>{finding ? 'Finding you…' : 'Where I am now'}</b>
      </button>
      <div className="picks picks-area">
        {areas.map((a) => (
          <button key={a.id} className="pickbtn pickbtn-small" onClick={() => onPick(a.id)}>
            {a.name}
          </button>
        ))}
      </div>
      {n > 1 && (
        <Link to={`/crew?m=${m.id}&c=${prefs.city}`} className="find-alt">
          <IconUsers size={18} /> We’re coming from different places
        </Link>
      )}
    </Question>
  )
}

/* -------------------------------- answer ------------------------------- */

function Result({ m, n, from, onChange }: { m: Match; n: number; from: string; onChange: () => void }) {
  const prefs = usePrefs()
  const now = useMinute()
  const here = useOrigin()
  const listed = useBroadcasts()
  const { user } = useSession()
  const authed = useAuthed()
  const [params, setParams] = useSearchParams()
  const [called, setCalled] = useState('')
  const tipped = useLive().mine?.tips.some((x) => x.venueId === params.get('bar') && x.matchId === m.id)
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()

  const area = areasOf(prefs.city).find((a) => a.id === from)
  const picks = useMemo<Pick[]>(() => {
    const venues = withLeads(listed).filter((b) => b.matchId === m.id)
    const wish = { teams: [m.home, m.away].filter((x) => x !== undefined), leagues: [], matches: [], party: n, near: true }
    return venues
      .map((b) => ({ b, v: getVenue(b.venueId) }))
      .flatMap(({ b, v }) => (v?.city === prefs.city ? [judge(v, b, wish, area ?? here)] : []))
      .sort((x, y) => y.score - x.score)
  }, [listed, m, n, area, here.lat, here.lng, prefs.city]) // eslint-disable-line react-hooks/exhaustive-deps

  // The bar on screen is in the address, so "no" moves on and back returns to it.
  const at = Math.max(0, picks.findIndex((p) => p.venue.id === params.get('bar')))
  const best = picks[at]
  const next = picks[at + 1]
  const show = (id: string) => {
    setCalled('')
    if (id !== params.get('bar')) setParams({ ...Object.fromEntries(params), bar: id })
  }

  const post = async (path: string, body: object, done: string) => {
    setBusy(true)
    try {
      await api('POST', path, { venueId: best.venue.id, matchId: m.id, ...body })
      await refreshLive()
      toast(done)
    } catch (e) {
      toast(errText(e), 'err')
    } finally {
      setBusy(false)
    }
  }
  const saidYes = () => post('/tips', {}, 'Great. Other fans can see it now.')
  // Back from "what do we call you?": finish what they had already tapped.
  const pending = params.get('yes') === '1'
  useEffect(() => {
    if (!pending || !user || !best) return
    const rest = Object.fromEntries(params)
    delete rest.yes
    setParams(rest, { replace: true })
    void saidYes()
  }, [pending, user]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!best)
    return (
      <section className="found">
        <div className="wrap found-in">
          <h1>No bar yet</h1>
          <p className="found-why">Nobody in {getCity(prefs.city).name} has said they’ll show {matchTitle(m)}. Ask one to put it on.</p>
          <Link className="btn btn-beer btn-block" to={`/match/${m.id}#put-it-on`}>
            Ask a bar
          </Link>
          <button className="btn btn-ghost btn-block" onClick={() => nav('/')}>
            Pick another game
          </button>
        </div>
      </section>
    )

  const { venue: v, b, km } = best
  const tel = v.phone && `tel:${v.phone.replace(/[^+\d]/g, '')}`
  const asking = called === v.id && b.lead
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}`
  const room = b.bookable && b.tablesLeft > 0

  return (
    <section className="found">
      <div className="wrap found-in" key={v.id}>
        <button className="found-game" onClick={onChange}>
          <GameLine m={m} /> <span>Change</span>
        </button>
        <div className="found-bar">
          <ProofPint b={b} size={132} />
          <div>
            <p className="found-lead">{asking ? 'You’re calling' : b.lead ? 'Best bar to ask' : 'Go to'}</p>
            <h1>
              <Link to={`/venue/${v.id}?match=${m.id}`}>{v.name}</Link>
            </h1>
            <p className="found-where">
              {area?.name === v.area ? `Right in ${v.area}` : `${v.area}, ${fmtKm(km)} from ${area ? area.name : here.gps ? 'you' : 'the centre'}`}
            </p>
          </div>
        </div>
        {asking ? (
          <>
            <p className="found-why">Did they say they’ll show it?</p>
            <div className="found-two">
              <button className="btn btn-beer" disabled={busy} onClick={() => authed(saidYes, 'Tell us your name, so fans know who checked', `bar=${v.id}&yes=1`)}>
                Yes
              </button>
              <button className="btn btn-ghost" onClick={() => (next ? show(next.venue.id) : nav(`/match/${m.id}#put-it-on`))}>
                No, next bar
              </button>
            </div>
            <button className="found-link" onClick={() => setCalled('')}>
              Nobody answered
            </button>
          </>
        ) : (
          <>
            <p className="found-why">
              {b.lead ? (tel ? 'It shows sport, but nobody has checked this game yet. One call settles it.' : 'It shows sport, but nobody has checked this game yet.') : tipped && b.listing === 'tip' ? 'You checked, and they said yes. See you there.' : `${proofLine(b)}.`}
            </p>
            {room ? (
              <Link className="btn btn-beer btn-block" to={`/venue/${v.id}?match=${m.id}&book=1`}>
                Reserve a table for {n}
              </Link>
            ) : tel ? (
              <a className="btn btn-beer btn-block" href={tel} onClick={() => (show(v.id), setCalled(v.id))}>
                {b.lead ? 'Call and ask' : 'Call to save a table'}
              </a>
            ) : b.lead ? (
              <button className="btn btn-beer btn-block" disabled={busy} onClick={() => authed(() => post('/requests', { guests: n }, `${v.name} will see you asked`), 'Tell us your name to ask a bar', `bar=${v.id}`)}>
                Ask them to put it on
              </button>
            ) : (
              <a className="btn btn-beer btn-block" href={directions} target="_blank" rel="noreferrer">
                Get directions
              </a>
            )}
            <div className="found-two">
              {next ? (
                <button className="btn btn-ghost" onClick={() => show(next.venue.id)}>
                  Another bar
                </button>
              ) : (
                <Link className="btn btn-ghost" to={`/map?match=${m.id}`}>
                  All bars
                </Link>
              )}
              <button className="btn btn-ghost" onClick={() => shareLink(siteUrl(`/venue/${v.id}?match=${m.id}`), `${matchTitle(m)} at ${v.name}, ${relativeDay(m.start, now)} ${fmtTime(m.start)}. Coming?`)}>
                Tell friends
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

/* --------------------------------- bits -------------------------------- */

function When({ m }: { m: Match }) {
  const now = useMinute()
  return <>{statusOf(m, now) === 'live' ? 'On now' : `${relativeDay(m.start, now)} at ${fmtTime(m.start)}`}</>
}
function GameLine({ m }: { m: Match }) {
  return (
    <span className="gameline">
      <b>{matchTitle(m)}</b>, <When m={m} />
    </span>
  )
}
function Sides({ m, size }: { m: Match; size: number }) {
  const [h, a] = [getTeam(m.home), getTeam(m.away)]
  return (
    <span className="sides" aria-hidden="true">
      {h ? <Crest team={h} size={size} /> : m.participants ? <Monogram label={m.participants[0]} size={size} /> : <SportIcon sport={m.sport} size={size} />}
      {a ? <Crest team={a} size={size} /> : m.participants ? <Monogram label={m.participants[1]} size={size} /> : null}
    </span>
  )
}
/** One glass per person. */
function Glasses({ n }: { n: number }) {
  return (
    <svg className="glasses" viewBox={`0 0 ${n * 20} 30`} height="34" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${i * 20 + 2} 1)`}>
          <path d="M1 7h14l-2 20H3z" fill="#f0a51d" stroke="#1a0a0c" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M0 8c0-4 3-5 5-4 1-3 5-3 6 0 3-1 5 1 5 4z" fill="#fff" stroke="#1a0a0c" strokeWidth="1.8" strokeLinejoin="round" />
        </g>
      ))}
    </svg>
  )
}
