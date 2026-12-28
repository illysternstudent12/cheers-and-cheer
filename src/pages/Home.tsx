import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AskBar } from '../components/AskBar'
import { Crest } from '../components/Crest'
import { IconChevron, IconStar, SportIcon } from '../components/Icons'
import { InstallCard } from '../components/Install'
import { MatchCard } from '../components/MatchCard'
import { Pint } from '../components/Pint'
import { ProofPint, proofLine } from '../components/Proof'
import { TheyPutItOn } from '../components/PutItOn'
import { Sheet } from '../components/Sheet'
import { TeamPicker } from '../components/TeamPicker'
import { Crowd, TvWall } from '../components/TvWall'
import { VenueCard } from '../components/VenueCard'
import { MATCHES, SPORTS, getCity, getMatch, getTeam, getVenue, popularity } from '../data/demo'
import { liveState, matchTitle, statusOf } from '../lib/match'
import { useOrigin } from '../lib/origin'
import { recommend, trending } from '../lib/recommend'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import { distanceKm, type VenueRow } from '../lib/venues'
import { useBroadcasts, useLive } from '../state/live'
import { usePrefs } from '../state/prefs'
import type { Match } from '../types'
import { EXAMPLES } from './AskPage'

export function Home() {
  const now = useMinute()
  const prefs = usePrefs()
  const nav = useNavigate()
  const [picking, setPicking] = useState(false)
  const [cheer, setCheer] = useState(false)
  const city = getCity(prefs.city)
  const origin = useOrigin()
  const list = useBroadcasts()

  const recs = useMemo(() => recommend(prefs, now, 6), [prefs, now])
  const hot = useMemo(() => trending(prefs.city, now, 6), [prefs.city, now])
  const hasFavs = prefs.favTeams.length + prefs.favLeagues.length > 0
  const tonight = useMemo(
    () =>
      MATCHES.filter((m) => statusOf(m, now) !== 'finished' && m.start.getTime() - now < 36 * 3_600_000)
        .sort((a, b) => popularity(b) - popularity(a))
        .slice(0, 5)
        .sort((a, b) => a.start.getTime() - b.start.getTime()),
    [now],
  )
  const parties = useMemo(
    () =>
      list.filter((b) => b.watchParty)
        .map((b) => ({ b, m: getMatch(b.matchId)!, v: getVenue(b.venueId)! }))
        .filter(({ m, v }) => v.city === prefs.city && statusOf(m, now) !== 'finished' && m.start.getTime() - now < 48 * 3_600_000)
        .sort((x, y) => x.m.start.getTime() - y.m.start.getTime())
        .slice(0, 8)
        .map(({ b, m, v }): VenueRow => ({ venue: v, broadcast: b, match: m, distance: distanceKm(origin, v) })),
    [list, prefs.city, now, origin.lat, origin.lng], // eslint-disable-line
  )
  // The game most people are asking one bar for.
  const { requests } = useLive()
  const wanted = Math.max(0, ...requests.filter((r) => getMatch(r.matchId)).map((r) => r.guests))
  const go = (q: string) => nav(`/ask?q=${encodeURIComponent(q)}`)

  return (
    <>
      {/* A pint, seen up close: lager below, foam on top. */}
      <section className="beer">
        <Bubbles />
        <div className="wrap">
          <h1>What are you watching tonight?</h1>
          <p className="beer-sub">Name a game. We’ll tell you which bar in {city.name} is really showing it.</p>
          <AskBar onAsk={go} />
          <ul className="examples">
            {EXAMPLES.slice(0, 3).map((e) => (
              <li key={e}>
                <button onClick={() => go(e)} dir="auto">
                  {e}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="wrap">
        <TheyPutItOn />
      </div>

      {tonight.length > 0 && (
        <section className="tonight">
          <div className="wrap">
            <SectionHead title="Coming up, and the surest bar for it" to="/games" toLabel="All games" />
            <ul>
              {tonight.map((m) => (
                <TonightRow key={m.id} m={m} />
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* The wall of screens */}
      <section className={`tavern${cheer ? ' is-cheering' : ''}`}>
        <div className="tavern-brick" aria-hidden="true" />
        <div className="wrap tavern-in">
          <TvWall onCheer={setCheer} />
        </div>
        <Crowd />
      </section>

      <section className="tools">
        <div className="wrap">
          <Link to="/crew" className="tool tool-crew">
            <CrewArt />
            <h2>One bar. Fair for everyone.</h2>
            <p>Your friends live all over town. Find the bar nobody has to cross the city for.</p>
          </Link>
          <Link to="/roar" className="tool tool-roar">
            <Pint pct={78} size={128} />
            <h2>Roar</h2>
            <p>Two sides, five seconds each. The loudest one fills the glass.</p>
          </Link>
          <Link to="/games" className="tool tool-puton">
            <h2>Not showing your game?</h2>
            <p>Pick it, say how many you are, and make the bar an offer it can’t refuse.</p>
            {wanted > 1 && (
              <span className="tool-count">
                <b>{wanted}</b> would come
              </span>
            )}
          </Link>
        </div>
      </section>

      {/* ---------------- For you ---------------- */}
      <section className="band">
        <div className="wrap">
          <SectionHead
            title={hasFavs ? 'Your games' : 'Big games coming up'}
            to={hasFavs ? '/teams' : '/games'}
            toLabel={hasFavs ? 'Edit teams' : 'All games'}
          />
          {hasFavs ? (
            <FavStrip />
          ) : (
            <button className="onboard-card" onClick={() => setPicking(true)}>
              <span className="onboard-icon">
                <IconStar size={22} />
              </span>
              <span className="onboard-text">
                <strong>Pick your teams</strong>
                <span>Follow clubs and leagues to get a personal schedule and recommendations.</span>
              </span>
              <IconChevron className="onboard-go" />
            </button>
          )}
        </div>
        <div className="rail" key={hasFavs ? 'for-you' : 'trending'}>
          {(hasFavs && recs.length ? recs : hot.map((m) => ({ match: m, reason: '' }))).map((r, i) => (
            <MatchCard key={r.match.id} match={r.match} variant="tile" reason={r.reason || undefined} index={i} />
          ))}
        </div>
        {hasFavs && recs.length === 0 && (
          <div className="wrap">
            <p className="muted">None of your teams play in the next few days. Here’s what’s trending instead.</p>
          </div>
        )}
      </section>

      {/* ---------------- Watch parties ---------------- */}
      {parties.length > 0 && (
        <section className="band">
          <div className="wrap">
            <SectionHead
              title="Watch parties"
              to="/map"
              toLabel="All bars"
            />
          </div>
          <div className="rail">
            {parties.map((r, i) => (
              <div className="rail-venue" key={r.venue.id + r.match!.id}>
                <VenueCard row={r} showMatch index={i} originLabel={origin.label} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ---------------- Browse by sport ---------------- */}
      <section className="band">
        <div className="wrap">
          <SectionHead
            title="Pick a sport" />
          <SportArches now={now} />
        </div>
      </section>

      <InstallCard />

      <Sheet
        open={picking}
        onClose={() => {
          setPicking(false)
          prefs.finishOnboarding()
        }}
        title="Who do you cheer for?"
        footer={
          <button
            className="btn btn-primary btn-block"
            onClick={() => {
              setPicking(false)
              prefs.finishOnboarding()
            }}
          >
            {prefs.favTeams.length ? `Done · ${prefs.favTeams.length} followed` : 'Skip for now'}
          </button>
        }
      >
        <TeamPicker compact />
      </Sheet>
    </>
  )
}

function FavStrip() {
  const { favTeams } = usePrefs()
  if (!favTeams.length) return null
  return (
    <div className="favstrip">
      {favTeams.slice(0, 8).map((id) => {
        const t = getTeam(id)
        if (!t) return null
        return (
          <Link key={id} to={`/games?team=${id}`} className="favstrip-item" title={t.name}>
            <Crest team={t} size={26} />
            <span>{t.short}</span>
          </Link>
        )
      })}
    </div>
  )
}

function SportArches({ now }: { now: number }) {
  return (
    <div className="arches">
      {SPORTS.map((s, i) => {
        const n = MATCHES.filter(
          (m) => m.sport === s.id && statusOf(m, now) !== 'finished' && m.start.getTime() - now < 7 * 86_400_000,
        ).length
        return (
          <Link
            key={s.id}
            to={`/games?sport=${s.id}`}
            className="arch-tile"
            style={{ '--i': i } as CSSProperties}
          >
            <SportIcon sport={s.id} size={26} className="arch-tile-icon" />
            <span className="arch-tile-name">{s.name}</span>
            <span className="arch-tile-count">{n} this week</span>
          </Link>
        )
      })}
    </div>
  )
}

/** One game and the bar we're most sure about. */
function TonightRow({ m }: { m: Match }) {
  const now = useMinute()
  const { city } = usePrefs()
  const list = useBroadcasts()
  const bars = list.filter((b) => b.matchId === m.id && getVenue(b.venueId)!.city === city).sort((a, b) => b.proof.pct - a.proof.pct)
  const best = bars[0]
  const v = best && getVenue(best.venueId)
  const live = statusOf(m, now) === 'live'
  const score = liveState(m, now).score
  const h = getTeam(m.home)
  const a = getTeam(m.away)
  return (
    <li>
      <Link to={`/match/${m.id}`}>
        <span className="tonight-when">
          {live ? <b className="on">On now</b> : <b>{fmtTime(m.start)}</b>}
          {!live && <small>{relativeDay(m.start, now)}</small>}
          {live && score && (
            <small>
              {score[0]}–{score[1]}
            </small>
          )}
        </span>
        <span className="tonight-crests" aria-hidden="true">
          {h ? <Crest team={h} size={30} /> : <SportIcon sport={m.sport} size={24} />}
          {a && <Crest team={a} size={30} />}
        </span>
        <span className="tonight-game">
          <b>{matchTitle(m)}</b>
          <small>{v ? `${v.name}, ${v.area}. ${proofLine(best)}.` : 'No bar has confirmed it yet. Ask one.'}</small>
        </span>
        {best ? <ProofPint b={best} size={56} /> : <Pint pct={0} size={46} />}
      </Link>
    </li>
  )
}

const BUBBLES = [4, 11, 17, 26, 33, 41, 48, 55, 63, 70, 78, 84, 91, 96]
function Bubbles() {
  return (
    <span className="bubbles" aria-hidden="true">
      {BUBBLES.map((x, i) => (
        <i key={x} style={{ left: `${x}%`, '--s': `${5 + ((i * 7) % 9)}px`, '--t': `${5 + ((i * 5) % 6)}s`, '--d': `${-((i * 1.7) % 8)}s` } as CSSProperties} />
      ))}
    </span>
  )
}

/** Three trips meeting at one pint. */
function CrewArt() {
  return (
    <svg viewBox="0 0 240 130" className="crewart" aria-hidden="true">
      <path d="M26 30 L130 72 M214 24 L130 72 M58 114 L130 72" />
      <circle cx="26" cy="30" r="14" fill="#ff7a59" />
      <circle cx="214" cy="24" r="14" fill="#7fd1ae" />
      <circle cx="58" cy="114" r="14" fill="#8fb8ff" />
      <circle cx="130" cy="72" r="24" fill="#fff4df" />
      <path d="M121 61h18l-3 23h-12z" className="glass" />
    </svg>
  )
}

export function SectionHead({
  eyebrow,
  title,
  to,
  toLabel = 'See all',
}: {
  eyebrow?: string
  title: ReactNode
  to?: string
  toLabel?: string
}) {
  return (
    <header className="sect-head">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="h2">{title}</h2>
      </div>
      {to && (
        <Link to={to} className="see-all">
          {toLabel}
          <IconChevron size={16} />
        </Link>
      )}
    </header>
  )
}
