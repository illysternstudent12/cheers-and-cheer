import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Bubbles } from '../components/Bubbles'
import { IconArrowLeft } from '../components/Icons'
import { GuessHere, WhatsAppButton } from '../components/Night'
import { GameDay, Sides } from '../components/Sides'
import { CITIES, MATCHES, getCity, getMatch, getVenue, popularity } from '../data/demo'
import { t } from '../lib/i18n'
import { scoreText, statusOf } from '../lib/match'
import { useOrigin } from '../lib/origin'
import { canGuess } from '../lib/predict'
import { useMinute } from '../lib/time'
import { distanceKm } from '../lib/venues'
import { rank, useBroadcasts, useLive, withLeads } from '../state/live'
import { usePrefs } from '../state/prefs'
import type { Match } from '../types'

const DAY = 86_400_000

/** Guess the score, or invite friends, without finding a bar first: pick a game, and the bar is already filled in. */
export function StartWithGame({ what }: { what: 'guess' | 'invite' }) {
  const [params, setParams] = useSearchParams()
  const m = getMatch(params.get('m') ?? '')
  const nav = useNavigate()
  const back = () => (window.history.state?.idx > 0 ? nav(-1) : nav('/more'))
  const title = what === 'guess' ? t`Guess the score` : t`Invite friends`
  return m ? <AtBar what={what} m={m} title={title} back={back} /> : <PickGame what={what} title={title} back={back} onPick={(id) => setParams({ m: id })} />
}

function PickGame({ what, title, back, onPick }: { what: 'guess' | 'invite'; title: string; back: () => void; onPick: (id: string) => void }) {
  const now = useMinute()
  const guesses = useLive().mine?.guesses
  const [size] = useState(() => (window.innerHeight < 660 ? 3 : window.innerHeight < 780 ? 4 : 5))
  const [page, setPage] = useState(0)
  const games = useMemo(() => {
    const soon = (x: Match) => popularity(x) / (1 + Math.max(0, x.start.getTime() - now) / (4 * DAY))
    return MATCHES.filter((x) => (what === 'guess' ? statusOf(x, now) === 'upcoming' && canGuess(x) : statusOf(x, now) !== 'finished') && x.start.getTime() - now < 14 * DAY).sort((a, b) => soon(b) - soon(a))
  }, [now, what])
  const pages = Math.ceil(games.length / size)
  return (
    <section className="beer find">
      <Bubbles />
      <div className="wrap find-in">
        <div className="find-top">
          <button className="find-back" onClick={back} aria-label={t`Back`}>
            <IconArrowLeft size={22} />
          </button>
          <h1>{title}</h1>
        </div>
        <p className="find-sub">{games.length ? t`Which game?` : t`No game found`}</p>
        <div className="picks picks-1" key={page}>
          {games.slice(page * size, page * size + size).map((g) => {
            const mine = what === 'guess' && guesses?.find((x) => x.matchId === g.id)
            return (
              <button key={g.id} className="pickbtn pickbtn-row" aria-current={!!mine || undefined} onClick={() => onPick(g.id)}>
                <Sides m={g} />
                {mine ? <small>{t`You said ${scoreText(mine.home, mine.away)}`}</small> : <GameDay m={g} />}
              </button>
            )
          })}
        </div>
        {pages > 1 && (
          <div className="find-more">
            <button onClick={() => setPage((page + 1) % pages)}>{page + 1 < pages ? t`More games` : t`Back to the first`}</button>
          </div>
        )}
      </div>
    </section>
  )
}

function AtBar({ what, m, title, back }: { what: 'guess' | 'invite'; m: Match; title: string; back: () => void }) {
  const listed = useBroadcasts()
  const live = useLive()
  const prefs = usePrefs()
  const origin = useOrigin()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  // Surest bar first, in their own city, then the others.
  const bars = useMemo(
    () =>
      withLeads(listed)
        .filter((b) => b.matchId === m.id)
        .map((b) => ({ b, v: getVenue(b.venueId)! }))
        .sort((x, y) => Number(y.v.city === prefs.city) - Number(x.v.city === prefs.city) || rank(y.b) - rank(x.b) || distanceKm(origin, x.v) - distanceKm(origin, y.v)),
    [listed, m.id, prefs.city, origin.lat, origin.lng], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const before = live.mine?.guesses.find((g) => g.matchId === m.id)?.venueId
  const bar = (getVenue(params.get('bar') ?? '') ?? (what === 'guess' ? bars.find((x) => x.v.id === before)?.v : undefined)) ?? bars[0]?.v
  const treat = bar && live.deals.find((d) => d.venueId === bar.id)?.treat
  return (
    <section className="found partners">
      <div className="wrap found-in">
        <div className="partners-top">
          <button className="back" onClick={back} aria-label={t`Back`}>
            <IconArrowLeft size={22} />
          </button>
          <h1>{title}</h1>
        </div>
        {what === 'invite' && (
          <div className="start-game">
            <Sides m={m} />
            <GameDay m={m} />
          </div>
        )}
        {bar ? (
          <>
            <label className="field">
              <span>{t`Where are you watching?`}</span>
              <select value={bar.id} onChange={(e) => setParams({ m: m.id, bar: e.target.value }, { replace: true })}>
                {CITIES.filter((c) => bars.some((x) => x.v.city === c.id))
                  .sort((a, b) => Number(b.id === prefs.city) - Number(a.id === prefs.city))
                  .map((c) => (
                    <optgroup key={c.id} label={getCity(c.id).name}>
                      {bars
                        .filter((x) => x.v.city === c.id)
                        .map((x) => (
                          <option key={x.v.id} value={x.v.id}>
                            {x.v.name}
                          </option>
                        ))}
                    </optgroup>
                  ))}
              </select>
            </label>
            {what === 'guess' ? (
              <>
                {treat && <p className="partners-want">{t`Best guess: ${t(treat)}`}</p>}
                <GuessHere key={m.id} m={m} v={bar} onDone={() => nav(bars.find((x) => x.v.id === bar.id)?.b.lead ? '/guess' : `/venue/${bar.id}?match=${m.id}`)} />
              </>
            ) : (
              <>
                <WhatsAppButton m={m} v={bar} className="btn btn-wa btn-block" intent={`bar=${bar.id}`} />
                <p className="muted partners-note">{t`They tap the link and say they’re in. All they need is a name.`}</p>
              </>
            )}
          </>
        ) : (
          <>
            <p className="found-why">{t`No bar yet`}</p>
            <Link className="btn btn-beer btn-block" to={`/match/${m.id}#put-it-on`}>{t`Ask a bar`}</Link>
          </>
        )}
      </div>
    </section>
  )
}
