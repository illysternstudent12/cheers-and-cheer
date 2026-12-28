import { useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ProofPint, proofLine } from '../components/Proof'
import { shareLink } from '../components/Social'
import { REAL, getCity, getMatch } from '../data/demo'
import { MAX_CREW, areasOf, decodeCrew, encodeCrew, fairest, type Area, type Mate, type Meet } from '../lib/crew'
import { matchTitle, statusOf } from '../lib/match'
import { siteUrl } from '../lib/origin'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import { fmtKm, gamesInCity } from '../lib/venues'
import { useBroadcasts, withLeads } from '../state/live'
import { usePrefs } from '../state/prefs'
import type { CityId } from '../types'

const COLORS = ['#ffc53d', '#ff7a59', '#7fd1ae', '#8fb8ff', '#f49ac1', '#d8c3ff', '#ffe08a', '#9fe0e8', '#ffb199', '#b8e986', '#e6cfc0', '#ff9fb0']
const DEMO: Mate[] = [
  { name: 'Dana', area: 'florentin' },
  { name: 'Omer', area: REAL ? 'old-north' : 'tel-aviv-port' },
  { name: 'Noa', area: REAL ? 'rothschild' : 'yad-eliyahu' },
]

export function CrewPage() {
  const [params, setParams] = useSearchParams()
  const prefs = usePrefs()
  const now = useMinute()
  const listed = useBroadcasts()
  const list = useMemo(() => withLeads(listed), [listed])
  // A shared link carries its own city, so friends see the same plan.
  const city = (['tel-aviv', 'jerusalem', 'haifa', 'london', 'barcelona', 'new-york'] as CityId[]).find((c) => c === params.get('c')) ?? prefs.city
  const areas = useMemo(() => areasOf(city), [city])
  const games = useMemo(() => gamesInCity(list, city, now), [list, city, now])
  const m = getMatch(params.get('m') ?? '') ?? games.find((g) => statusOf(g, now) === 'upcoming') ?? games[0]
  const raw = params.get('p')
  const example = raw === null && city === 'tel-aviv'
  const crew = useMemo(() => (example ? DEMO : decodeCrew(raw, areas)), [raw, areas, example])
  const meets = useMemo(() => (m ? fairest(crew, list, city, m.id) : []), [crew, list, city, m])
  const [picked, setPicked] = useState('')
  const [name, setName] = useState('')
  const [area, setArea] = useState('')
  const sel = meets.find((x) => x.venue.id === picked) ?? meets[0]

  const save = (next: Mate[], matchId = m?.id) => setParams({ c: city, m: matchId ?? '', p: encodeCrew(next) }, { replace: true })
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !area) return
    save([...(example ? [] : crew), { name: name.trim().slice(0, 20), area }])
    setName('')
  }
  const share = () => shareLink(siteUrl(`/crew?${new URLSearchParams({ c: city, m: m!.id, p: encodeCrew(crew) })}`), `Where are we watching ${matchTitle(m!)}? Add yourself.`)

  if (!m) return <p className="wrap nothing">No games listed in {getCity(city).name} right now.</p>
  return (
    <div className="crewpage">
      <header className="wrap crew-head">
        <h1>One bar. Fair for everyone.</h1>
        <p>Add your crew and where they’re coming from. We find the bar that keeps the longest trip short.</p>
        <label className="crew-game">
          Watching
          <select value={m.id} onChange={(e) => (setPicked(''), save(crew, e.target.value))}>
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {matchTitle(g)}, {statusOf(g, now) === 'live' ? 'on now' : `${relativeDay(g.start, now)} ${fmtTime(g.start)}`}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className="wrap crew-grid">
        <section className="crew-people">
          <ul>
            {crew.map((c, i) => {
              const trip = sel?.trips[i]
              return (
                <li key={i}>
                  <i style={{ background: COLORS[i] }}>{c.name[0]?.toUpperCase()}</i>
                  <span>
                    <b>{c.name}</b>
                    <small>from {areas.find((a) => a.id === c.area)?.name}</small>
                  </span>
                  {trip && <span className="crew-km">{fmtKm(trip.km)}</span>}
                  <button onClick={() => save(crew.filter((_, k) => k !== i))} aria-label={`Remove ${c.name}`}>
                    ×
                  </button>
                </li>
              )
            })}
          </ul>
          {example && <p className="fine">An example crew. Add yourself and it becomes yours.</p>}
          {(example || crew.length < MAX_CREW) && (
            <form onSubmit={add} className="crew-add">
              <input id="crew-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" aria-label="Name" maxLength={20} />
              <select id="crew-area" value={area} onChange={(e) => setArea(e.target.value)} aria-label="Coming from">
                <option value="">Coming from…</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <button className="btn btn-beer" disabled={!name.trim() || !area}>
                Add
              </button>
            </form>
          )}
        </section>

        {sel && crew.length > 0 ? (
          <section className="crew-result" aria-live="polite">
            <Trips meet={sel} meets={meets} areas={areas} onPick={setPicked} />
            <div className="crew-pick">
              <ProofPint b={sel.b} size={92} />
              <div>
                <h2>{sel.venue.name}</h2>
                <p>
                  {sel.venue.area}. Longest trip {fmtKm(sel.longest)}. {proofLine(sel.b)}.
                </p>
                {sel.b.bookable && !sel.fits && <p className="warn">Not enough free tables for {crew.length}.</p>}
              </div>
            </div>
            <div className="answer-actions">
              <button className="btn btn-beer" onClick={share}>
                Send to the group
              </button>
              <Link className="btn btn-ghost" to={`/venue/${sel.venue.id}?match=${m.id}${sel.fits ? '&book=1' : ''}`}>
                {sel.fits ? `Book for ${crew.length}` : 'See the bar'}
              </Link>
            </div>
            <p className="fine">Everyone who opens the link can add themselves and send it on. Distances are straight lines between areas.</p>
          </section>
        ) : (
          <p className="nothing">{crew.length ? 'No bar here is showing it yet.' : 'Add the first person to see the fairest bar.'}</p>
        )}
      </div>
    </div>
  )
}

/** To-scale plot of who travels where. Not a street map, and doesn't pretend to be. */
function Trips({ meet, meets, areas, onPick }: { meet: Meet; meets: Meet[]; areas: Area[]; onPick: (id: string) => void }) {
  const from = meet.trips.map((t) => areas.find((a) => a.id === t.mate.area)!)
  const shown = meets.slice(0, 6)
  const pts = [...from, ...shown.map((x) => x.venue), meet.venue]
  const kx = Math.cos((meet.venue.lat * Math.PI) / 180)
  const xs = pts.map((p) => p.lng * kx)
  const ys = pts.map((p) => -p.lat)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const W = 400
  const H = 340
  const pad = 46
  const k = Math.min((W - pad * 2) / Math.max(x1 - x0, 0.004), (H - pad * 2) / Math.max(y1 - y0, 0.004))
  const at = (p: { lat: number; lng: number }) => ({ x: W / 2 + (p.lng * kx - (x0 + x1) / 2) * k, y: H / 2 + (-p.lat - (y0 + y1) / 2) * k })
  const c = at(meet.venue)
  // Friends from the same area fan out around it instead of stacking.
  const spot = meet.trips.map((t, i) => {
    const same = meet.trips.map((x, j) => (x.mate.area === t.mate.area ? j : -1)).filter((j) => j >= 0)
    const a = at(from[i])
    const n = same.indexOf(i)
    return same.length > 1 ? { x: a.x + Math.cos((n / same.length) * 6.28) * 16, y: a.y + Math.sin((n / same.length) * 6.28) * 16 } : a
  })
  return (
    <svg className="trips" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Trips to ${meet.venue.name}`}>
      {[...Array(5)].map((_, i) => (
        <circle key={i} cx={c.x} cy={c.y} r={k * 0.009 * (i + 1)} className="ring" />
      ))}
      {shown
        .filter((x) => x.venue.id !== meet.venue.id)
        .map((x) => {
          const p = at(x.venue)
          return (
            <g key={x.venue.id} className="alt" role="button" tabIndex={0} aria-label={`Compare ${x.venue.name}`} onClick={() => onPick(x.venue.id)} onKeyDown={(e) => e.key === 'Enter' && onPick(x.venue.id)}>
              <circle cx={p.x} cy={p.y} r="22" fill="transparent" />
              <circle cx={p.x} cy={p.y} r="6" />
            </g>
          )
        })}
      {spot.map((p, i) => (
        <line key={i} x1={p.x} y1={p.y} x2={c.x} y2={c.y} stroke={COLORS[i]} pathLength={1} />
      ))}
      {spot.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="15" fill={COLORS[i]} />
          <text x={p.x} y={p.y + 5} textAnchor="middle" className="who">
            {meet.trips[i].mate.name[0]?.toUpperCase()}
          </text>
        </g>
      ))}
      <circle cx={c.x} cy={c.y} r="19" className="bar" />
      <path d={`M${c.x - 7} ${c.y - 8}h14l-2 17h-10z`} className="glass" />
    </svg>
  )
}
