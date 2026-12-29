import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { DEMO, api } from '../api/client'
import { DemoAnswer } from '../components/Demo'
import { AskBar } from '../components/AskBar'
import { Bubbles } from '../components/Bubbles'
import { IconArrowLeft, IconPin, IconSpark, IconUsers, SportIcon } from '../components/Icons'
import { ProofPint, proofLine } from '../components/Proof'
import { TheyPutItOn } from '../components/PutItOn'
import { GameDay, Sides } from '../components/Sides'
import { DealStrip, WhatsAppButton } from '../components/Night'
import { errText, toast, useAuthed } from '../components/Social'
import { CITIES, MATCHES, SPORTS, VENUES, getCity, getMatch, getVenue, popularity } from '../data/demo'
import { ask, judge, type Pick } from '../lib/ask'
import { lastAnswers, rememberAnswers } from '../lib/answers'
import { areasOf } from '../lib/crew'
import { matchTitle, statusOf } from '../lib/match'
import { useOrigin } from '../lib/origin'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import { directionsTo, distanceKm, fmtKm, type LatLng } from '../lib/venues'
import { refreshLive, useBroadcasts, useLive, withLeads, rank } from '../state/live'
import { usePrefs } from '../state/prefs'
import { useSession } from '../state/session'
import { BarLogo, PartnerBadge } from '../components/Badges'
import { t } from '../lib/i18n'
import { HowWasIt } from './AfterPage'
import type { CityId, Match } from '../types'

/*
 * The front door: four quick questions, one per screen, then one bar.
 * Answers live in the address, so the phone's back button undoes one answer:
 *   s = sport (or "any"), q = typed or spoken, g = game, n = people,
 *   c = city, from = area, "me" or "any"
 */

const GROUPS = [
  { n: 1, label: t`Just me` },
  { n: 2, label: t`Two` },
  { n: 4, label: t`Three or four` },
  { n: 6, label: t`Five or more` },
]
const DAY = 86_400_000
/** Still worth the ride, when the bar they asked can't promise the game. */
const NEARBY_KM = 30
/** Cities with this many areas get asked which one; elsewhere every bar is close enough. */
const MANY_AREAS = 5
/** As many as fit one screen, the ones with most bars; "Anywhere" covers the rest. */
const mainAreas = (c: CityId) => {
  const all = areasOf(c)
  const bars = (name: string) => VENUES.filter((v) => v.city === c && v.area === name).length
  const kept = new Set([...all].sort((a, b) => bars(b.name) - bars(a.name)).slice(0, 9))
  return all.filter((a) => kept.has(a))
}
const bigCity = (c: CityId) => areasOf(c).length >= MANY_AREAS

export function FindPage() {
  const [params, setParams] = useSearchParams()
  const prefs = usePrefs()
  const now = useMinute()
  const origin = useOrigin()
  const listed = useBroadcasts()
  const list = useMemo(() => withLeads(listed), [listed])
  const sport = params.get('s')
  const q = params.get('q')
  const m = getMatch(params.get('g') ?? '')
  const n = Number(params.get('n')) || 0
  const city = CITIES.find((c) => c.id === params.get('c'))?.id
  const from = params.get('from')

  const set = (next: Record<string, string>) => setParams({ ...Object.fromEntries(params), ...next })
  useEffect(() => rememberAnswers(params), [params])
  const before = lastAnswers()
  const coming = useMemo(() => MATCHES.filter((x) => statusOf(x, now) !== 'finished' && x.start.getTime() - now < 21 * DAY), [now])
  const heard = useMemo(() => (q ? ask(q, { city: prefs.city, origin, list, now, favTeams: prefs.favTeams }) : null), [q, prefs.city, prefs.favTeams, list, now]) // eslint-disable-line react-hooks/exhaustive-deps

  // "Maccabi tomorrow in Haifa, 4 of us" already answers most of the questions.
  const say = (text: string) => {
    const w = ask(text, { city: prefs.city, origin, list, now, favTeams: prefs.favTeams }).wish
    const area = areasOf(prefs.city).find((x) => x.name === w.area)
    if (w.city) prefs.setCity(w.city)
    setParams({
      q: text,
      ...(w.party ? { n: String(w.party) } : {}),
      ...(w.city ? { c: w.city, ...(bigCity(w.city) ? {} : { from: 'any' }) } : area ? { c: prefs.city, from: area.id } : w.near && origin.gps ? { c: prefs.city, from: 'me' } : {}),
    })
  }

  if (m && n && city && from) return <Result m={m} n={n} city={city} from={from} />
  if (m && n) return <Where m={m} n={n} city={city} onPick={set} />
  if (m)
    return (
      <Question step={3} title={t`How many of you?`} back sub={<GameLine m={m} />}>
        <div className="picks picks-2">
          {GROUPS.map((g) => (
            <button key={g.n} className="pickbtn pickbtn-tall" aria-current={before.n === String(g.n) || undefined} onClick={() => set({ n: String(g.n) })}>
              <Glasses n={g.n} />
              <b>{g.label}</b>
            </button>
          ))}
        </div>
      </Question>
    )
  if (sport || q) {
    const fav = (x: Match) => [x.home, x.away].some((id) => id && prefs.favTeams.includes(id))
    // Your teams, then the biggest games, with sooner ones ahead of later ones.
    const rank = (x: Match) => (fav(x) ? 10 : popularity(x)) / (1 + Math.max(0, x.start.getTime() - now) / (4 * DAY)) + (statusOf(x, now) === 'live' ? 1 : 0)
    const games = q
      ? heard?.match
        ? [heard.match, ...heard.others]
        : []
      : coming.filter((x) => sport === 'any' || x.sport === sport).sort((a, b) => rank(b) - rank(a))
    return <Games key={`${sport}${q}`} games={games} q={q} onPick={(id) => set({ g: id })} onAsk={say} />
  }
  return (
    <Question step={1} title={t`What sport do you want to watch?`}>
      <TheyPutItOn />
      <HowWasIt />
      <div className="picks picks-2">
        {SPORTS.map((s) => (
          <button key={s.id} className="pickbtn pickbtn-tall pickbtn-sport" aria-current={before.s === s.id || undefined} onClick={() => set({ s: s.id })}>
            <SportIcon sport={s.id} size={44} />
            <b>{s.name}</b>
          </button>
        ))}
        <button className="pickbtn pickbtn-tall pickbtn-any" aria-current={before.s === 'any' || undefined} onClick={() => set({ s: 'any' })}>
          <IconSpark size={44} />
          <b>{t`Any big game`}</b>
        </button>
      </div>
      <AskBar onAsk={say} placeholder={t`Or name a team`} />
    </Question>
  )
}

/** As many games as fit on this phone, and a button for the next few. */
function Games({ games, q, onPick, onAsk }: { games: Match[]; q: string | null; onPick: (id: string) => void; onAsk: (q: string) => void }) {
  const [size] = useState(() => (window.innerHeight < 660 ? 3 : window.innerHeight < 780 ? 4 : 5))
  const { g: picked } = lastAnswers()
  // Coming back opens on the page that holds the game they picked.
  const [page, setPage] = useState(() => Math.max(0, Math.floor(games.findIndex((g) => g.id === picked) / size)))
  const [typing, setTyping] = useState(false)
  const pages = Math.ceil(games.length / size)
  const shown = games.slice(page * size, page * size + size)
  return (
    <Question step={2} title={games.length ? t`Which game?` : t`No game found`} back sub={games.length ? undefined : q ? t`Nothing coming up for “${q}”. Try another team.` : t`Nothing coming up. Try another sport.`}>
      {games.length > 0 && (
        <div className="picks picks-1" key={page}>
          {shown.map((g) => (
            <button key={g.id} className="pickbtn pickbtn-row" aria-current={g.id === picked || undefined} onClick={() => onPick(g.id)}>
              <Sides m={g} />
              <GameDay m={g} />
            </button>
          ))}
        </div>
      )}
      {typing || !games.length ? (
        <AskBar onAsk={onAsk} placeholder={t`Team name`} autoFocus={typing} />
      ) : (
        <div className="find-more">
          {pages > 1 && <button onClick={() => setPage((page + 1) % pages)}>{page + 1 < pages ? t`More games` : t`Back to the first`}</button>}
          <button onClick={() => setTyping(true)}>{t`Name a team`}</button>
        </div>
      )}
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
            <button className="find-back" onClick={() => (window.history.state?.idx > 0 ? nav(-1) : nav('/'))} aria-label={t`Back to the last question`}>
              <IconArrowLeft size={22} />
            </button>
          )}
          <ol className="find-steps" aria-label={t`Question ${step} of 4`}>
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

/** The last question: a city, and in a big city the part of town. */
function Where({ m, n, city, onPick }: { m: Match; n: number; city?: CityId; onPick: (next: Record<string, string>) => void }) {
  const prefs = usePrefs()
  const [finding, setFinding] = useState(false)
  const before = lastAnswers()
  const pickCity = (c: CityId) => {
    prefs.setCity(c)
    onPick({ c, ...(bigCity(c) ? {} : { from: 'any' }) })
  }
  const found = (here: LatLng) => {
    const near = CITIES.map((c) => ({ c, km: Math.min(...VENUES.filter((v) => v.city === c.id).map((v) => distanceKm(here, v))) })).sort((a, b) => a.km - b.km)[0]
    setFinding(false)
    if (!near || near.km > 25) return toast(t`We don’t know a bar near you yet. Pick a city.`, 'err')
    prefs.setHere(here)
    prefs.setCity(near.c.id)
    onPick({ c: near.c.id, from: 'me' })
  }
  const near = () => {
    if (prefs.here) return found(prefs.here)
    if (!('geolocation' in navigator)) return toast(t`This phone can’t share its location. Pick a city.`, 'err')
    setFinding(true)
    navigator.geolocation.getCurrentPosition(
      (p) => found({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => {
        setFinding(false)
        toast(t`We couldn’t find you. Pick a city.`, 'err')
      },
      { enableHighAccuracy: false, timeout: 8000 },
    )
  }
  if (city)
    return (
      <Question step={4} title={t`Where in ${getCity(city).name}?`} back>
        <button className="pickbtn pickbtn-near" onClick={() => onPick({ from: 'any' })}>
          <b>{t`Anywhere`}</b>
        </button>
        <div className="picks picks-area">
          {mainAreas(city).map((a) => (
            <button key={a.id} className="pickbtn pickbtn-small" aria-current={before.from === a.id || undefined} onClick={() => onPick({ from: a.id })}>
              {t(a.name)}
            </button>
          ))}
        </div>
        {n > 1 && (
          <Link to={`/crew?m=${m.id}&c=${city}`} className="find-alt">
            <IconUsers size={18} />{' '}{t`We’re coming from different places`}</Link>
        )}
      </Question>
    )
  return (
    <Question step={4} title={t`Where are you?`} back>
      <button className="pickbtn pickbtn-near" onClick={near} disabled={finding}>
        <IconPin size={22} />
        <b>{finding ? t`Finding you…` : t`Bars near me`}</b>
      </button>
      <div className="picks picks-area">
        {CITIES.map((c) => (
          <button key={c.id} className="pickbtn pickbtn-small" aria-current={before.c === c.id || undefined} onClick={() => pickCity(c.id)}>
            {c.name}
          </button>
        ))}
      </div>
    </Question>
  )
}

/* -------------------------------- answer ------------------------------- */

function Result({ m, n, city, from }: { m: Match; n: number; city: CityId; from: string }) {
  const { here } = usePrefs()
  // A shared or saved link may say "near me" on a phone that hasn't said where it is.
  const me = from === 'me' ? here : null
  const listed = useBroadcasts()
  const { user } = useSession()
  const authed = useAuthed()
  const [params, setParams] = useSearchParams()
  const [called, setCalled] = useState('')
  const live = useLive()
  const tipped = live.mine?.tips.some((x) => x.venueId === params.get('bar') && x.matchId === m.id)
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()

  const area = areasOf(city).find((a) => a.id === from)
  const picks = useMemo<Pick[]>(() => {
    const venues = withLeads(listed).filter((b) => b.matchId === m.id)
    const wish = { teams: [m.home, m.away].filter((x) => x !== undefined), leagues: [], matches: [], party: n, near: !!(area ?? me) }
    return venues
      .map((b) => ({ b, v: getVenue(b.venueId) }))
      .flatMap(({ b, v }) => (v?.city === city ? [judge(v, b, wish, area ?? me ?? getCity(city))] : []))
      .sort((x, y) => rank(y.b) - rank(x.b) || y.score - x.score)
  }, [listed, m, n, area, me, city]) // eslint-disable-line react-hooks/exhaustive-deps

  // The bar on screen is in the address, so "no" moves on and back returns to it.
  const at = Math.max(0, picks.findIndex((p) => p.venue.id === params.get('bar')))
  const best = picks[at]
  const next = picks[at + 1]
  const show = (id: string) => {
    setCalled('')
    if (id !== params.get('bar')) setParams({ ...Object.fromEntries(params), bar: id })
  }

  const post = async (path: string, body: object, done?: string) => {
    setBusy(true)
    try {
      await api('POST', path, { venueId: best.venue.id, matchId: m.id, ...body })
      await refreshLive()
      if (done) toast(done)
    } catch (e) {
      toast(errText(e), 'err')
    } finally {
      setBusy(false)
    }
  }
  const saidYes = () => post('/tips', {}, t`Great. Other fans can see it now.`)
  const askThem = () => post('/requests', { guests: n })
  // Back from "what do we call you?": finish what they had already tapped.
  const pending = params.get('yes') === '1' ? 'yes' : params.get('ask') === '1' ? 'ask' : ''
  useEffect(() => {
    if (!pending || !user || !best) return
    const rest = Object.fromEntries(params)
    delete rest.yes
    delete rest.ask
    setParams(rest, { replace: true })
    void (pending === 'yes' ? saidYes() : askThem())
  }, [pending, user]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!best)
    return (
      <section className="found">
        <div className="wrap found-in">
          <h1>{t`No bar yet`}</h1>
          <p className="found-why">{t`Nobody in ${getCity(city).name} has said they’ll show ${matchTitle(m)}. Ask one to put it on.`}</p>
          <Link className="btn btn-beer btn-block" to={`/match/${m.id}#put-it-on`}>{t`Ask a bar`}</Link>
          <button className="btn btn-ghost btn-block" onClick={() => nav('/')}>{t`Pick another game`}</button>
        </div>
      </section>
    )

  const { venue: v, b, km } = best
  const tel = v.phone && `tel:${v.phone.replace(/[^+\d]/g, '')}`
  const asking = called === v.id && b.lead
  const room = b.bookable && b.tablesLeft > 0
  const thisOne = (r: { venueId: string; matchId: string }) => r.venueId === v.id && r.matchId === m.id
  const mine = live.mine?.requests.find(thisOne)
  const waiting = b.lead && !!mine
  const others = (live.requests.find(thisOne)?.guests ?? 0) - (mine?.guests ?? 0)
  // While they wait: the closest bar that already said yes to this game.
  const sure = waiting
    ? listed
        .filter((x) => x.matchId === m.id && x.venueId !== v.id && (x.listing === 'venue' || x.listing === 'called') && x.proof.level !== 'off')
        .map((x) => ({ v: getVenue(x.venueId)!, partner: x.partner }))
        .filter((x) => distanceKm(v, x.v) <= NEARBY_KM)
        .sort((x, y) => Number(y.partner) - Number(x.partner) || distanceKm(v, x.v) - distanceKm(v, y.v))[0]?.v
    : undefined
  const call = () => (show(v.id), setCalled(v.id))

  return (
    <section className="found">
      <div className="wrap found-in" key={v.id}>
        <button className="found-game" onClick={() => nav('/')}>
          <GameLine m={m} /> <span>{t`Start over`}</span>
        </button>
        <div className="found-bar">
          <ProofPint b={b} size={132} />
          <div>
            {v.logo && !asking && !b.lead && <BarLogo venue={v} size={46} />}
            <p className="found-lead" hidden={!!v.logo && !asking && !b.lead}>{asking ? t`You’re calling` : b.lead ? t`Best bar to ask` : t`Go to`}</p>
            <h1>
              <Link to={`/venue/${v.id}?match=${m.id}`}>{v.name}</Link>
            </h1>
            <p className="found-where">
              {area?.name === v.area ? t`Right in ${t(v.area)}` : area || me ? t`${t(v.area)}, ${fmtKm(km)} from ${area ? t(area.name) : t`you`}` : `${t(v.area)}, ${getCity(city).name}`}
            </p>
            <PartnerBadge venueId={v.id} />
          </div>
        </div>
        {asking ? (
          <>
            <p className="found-why">{t`Did they say they’ll show it?`}</p>
            <div className="found-two">
              <button className="btn btn-beer" disabled={busy} onClick={() => authed(saidYes, t`Tell us your name, so fans know who checked`, `bar=${v.id}&yes=1`)}>{t`Yes`}</button>
              <button className="btn btn-ghost" onClick={() => (next ? show(next.venue.id) : nav(`/match/${m.id}#put-it-on`))}>{t`No, next bar`}</button>
            </div>
            <button className="found-link" onClick={() => setCalled('')}>{t`Nobody answered`}</button>
          </>
        ) : (
          <>
            {waiting && (
              <div className="found-next" role="status">
                <b>{t`Request saved ✓`}</b>
                <p>
                  {b.partner ? DEMO ? t`${v.name} sees it now. We’ll tell you the moment they say yes.` : t`${v.name} sees it next to this game. The answer will show here, so check back.` : t`${v.name} hasn’t joined us, so nobody there has seen it.`}{' '}
                  {sure
                    ? t`${sure.name} in ${getCity(sure.city).name} is showing this game.`
                    : b.partner
                      ? t`Meanwhile, get your friends in.`
                      : tel
                        ? t`To know now, call and ask.`
                        : t`Meanwhile, try another bar.`}
                  {others > 0 && !sure && ` ${t`${others} more people want it here.`}`}
                </p>
              </div>
            )}
            {!waiting && <p className="found-why">
              {b.lead ? (b.partner ? t`They haven’t put this game on yet. Ask, and they’ll see it.` : t`This bar shows sport, but it hasn’t joined us, so we can’t promise this game.`) : tipped && b.listing === 'tip' ? t`You checked, and they said yes. See you there.` : `${proofLine(b)}.`}
            </p>}
            {!b.lead && <DealStrip m={m} v={v} intent={`bar=${v.id}`} />}
            {room ? (
              <Link className="btn btn-beer btn-block" to={`/venue/${v.id}?match=${m.id}&book=1&n=${n}`}>{t`Reserve a table for ${n}`}</Link>
            ) : waiting ? (
              sure ? (
                <button className="btn btn-beer btn-block" onClick={() => setParams({ ...Object.fromEntries(params), c: sure.city, from: 'any', bar: sure.id })}>{t`See ${sure.name}`}</button>
              ) : b.partner ? (
                DEMO && <DemoAnswer venueId={v.id} matchId={m.id} />
              ) : tel ? (
                <a className="btn btn-beer btn-block" href={tel} onClick={call}>{t`Call ${v.name}`}</a>
              ) : next ? (
                <button className="btn btn-beer btn-block" onClick={() => show(next.venue.id)}>{t`Another bar`}</button>
              ) : (
                <Link className="btn btn-beer btn-block" to={`/map?match=${m.id}`}>{t`All bars`}</Link>
              )
            ) : b.lead ? (
              <button className="btn btn-beer btn-block" disabled={busy} onClick={() => authed(askThem, t`Tell us your name to ask a bar`, `bar=${v.id}&ask=1`)}>
                {t`Ask for this game here`}
              </button>
            ) : (
              <a className="btn btn-beer btn-block" href={directionsTo(v)} target="_blank" rel="noreferrer">{t`Get directions`}</a>
            )}
            <div className="found-two">
              {next ? (
                <button className="btn btn-ghost" onClick={() => show(next.venue.id)}>{t`Another bar`}</button>
              ) : (
                <Link className="btn btn-ghost" to={`/map?match=${m.id}`}>{t`All bars`}</Link>
              )}
              <WhatsAppButton m={m} v={v} intent={`bar=${v.id}`} />
            </div>
            {!b.partner && tel && !waiting && (
              <a className="found-link" href={tel} onClick={() => b.lead && call()}>{t`In a hurry? Call them`}</a>
            )}
          </>
        )}
      </div>
    </section>
  )
}

/* --------------------------------- bits -------------------------------- */

function When({ m }: { m: Match }) {
  const now = useMinute()
  return <>{statusOf(m, now) === 'live' ? t`On now` : t`${relativeDay(m.start, now)} at ${fmtTime(m.start)}`}</>
}
function GameLine({ m }: { m: Match }) {
  return (
    <span className="gameline">
      <b>{matchTitle(m)}</b>, <When m={m} />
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
