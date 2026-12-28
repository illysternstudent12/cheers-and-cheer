import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { Crest } from '../components/Crest'
import { IconChevron, IconGift } from '../components/Icons'
import { GameDay, Sides } from '../components/Sides'
import { errText, toast } from '../components/Social'
import { MATCHES, getMatch, getTeam, getVenue, popularity } from '../data/demo'
import { t } from '../lib/i18n'
import { liveState, scoreText, statusOf } from '../lib/match'
import { useMinute } from '../lib/time'
import { refreshLive, useLive } from '../state/live'
import { usePrefs } from '../state/prefs'
import { useSession } from '../state/session'
import { NotFound } from './NotFound'

const FACES = [
  { score: 3, label: t`Great`, mouth: 'M8 14c1.2 2.6 6.8 2.6 8 0' },
  { score: 2, label: t`Fine`, mouth: 'M8.5 15.5h7' },
  { score: 1, label: t`Not good`, mouth: 'M8 16.5c1.2-2.4 6.8-2.4 8 0' },
]

/** The morning-after screen: one tap on how it was, what you won, and your team's next game. */
export function AfterPage() {
  const { venueId = '', matchId = '' } = useParams()
  const live = useLive()
  const now = useMinute()
  const { user, ready } = useSession()
  const { favTeams } = usePrefs()
  const [busy, setBusy] = useState(false)
  const v = getVenue(venueId)
  const m = getMatch(matchId)
  if (!v || !m) return <NotFound what={t`game`} />
  if (!ready || (user && !live.mine)) return <div className="page-loading" />
  const here = (r: { venueId: string; matchId: string }) => r.venueId === v.id && r.matchId === m.id
  const rated = live.mine?.ratings.find(here)?.score
  const guess = live.mine?.guesses.find(here)
  const prize = live.mine?.coupons.find((c) => here(c) && c.kind === 'prize')
  const score = liveState(m, now).score

  // Their team tonight: the side they cheered for, or one they follow.
  const side = live.mine?.sides.find((s) => s.matchId === m.id)?.side
  const mine = [side && m[side], ...favTeams, m.home, m.away].filter((x): x is string => !!x)
  const coming = MATCHES.filter((x) => x.id !== m.id && statusOf(x, now) === 'upcoming')
  const next =
    mine.map((id) => ({ team: getTeam(id), game: coming.find((x) => x.home === id || x.away === id) })).find((x) => x.game) ??
    { team: undefined, game: [...coming].sort((a, b) => popularity(b) - popularity(a))[0] }

  const rate = async (n: number) => {
    setBusy(true)
    try {
      await api('POST', '/ratings', { venueId: v.id, matchId: m.id, score: n })
      await refreshLive()
    } catch (e) {
      toast(errText(e), 'err')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="found after">
      <div className="wrap found-in">
        <div className="after-score">
          {[m.home, m.away].map((id, i) => {
            const team = getTeam(id)
            return (
              <span key={i}>
                {team && <Crest team={team} size={44} />}
                {score && <b>{score[i]}</b>}
              </span>
            )
          })}
        </div>
        <h1>{rated ? t`Thanks. ${v.name} will be glad to know.` : t`How was it at ${v.name}?`}</h1>
        <div className="after-faces">
          {FACES.map((f) => (
            <button key={f.score} aria-pressed={rated === f.score} disabled={busy} onClick={() => void rate(f.score)}>
              <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d={`M8.5 9.2v.1M15.5 9.2v.1${f.mouth}`} />
              </svg>
              {f.label}
            </button>
          ))}
        </div>
        {prize ? (
          <Link className="deal is-mine" to={`/coupon/${prize.code}`}>
            <IconGift size={24} />
            <span>
              <b>{t`Your guess was the best: ${t(prize.text)}`}</b>
              <small>{prize.usedAt ? t`Used. Enjoy the game.` : t`Good for two weeks. Tap to show it.`}</small>
            </span>
            <IconChevron />
          </Link>
        ) : (
          guess && score && <p className="found-why">{t`You guessed ${scoreText(guess.home, guess.away)}, it ended ${scoreText(score[0], score[1])}.`}</p>
        )}
        {next.game && (
          <div className="after-next">
            <p>{next.team ? t`Next for ${next.team.name}` : t`The next big game`}</p>
            <div className="start-game">
              <Sides m={next.game} />
              <GameDay m={next.game} />
            </div>
            <Link className="btn btn-beer btn-block" to={`/?g=${next.game.id}`}>{t`Find a bar for it`}</Link>
          </div>
        )}
      </div>
    </section>
  )
}

/** Shown on the first screen after a night out, until they answer. */
export function HowWasIt() {
  const live = useLive()
  const now = useMinute()
  const night = [...(live.mine?.bookings.filter((b) => b.status === 'checked_in') ?? []), ...(live.mine?.coupons.filter((c) => c.usedAt) ?? [])].find((n) => {
    const m = getMatch(n.matchId)
    return m && statusOf(m, now) === 'finished' && now - m.start.getTime() < 3 * 86_400_000 && !live.mine!.ratings.some((r) => r.venueId === n.venueId && r.matchId === n.matchId)
  })
  const v = night && getVenue(night.venueId)
  if (!night || !v) return null
  return (
    <Link className="saidyes" to={`/after/${v.id}/${night.matchId}`}>
      <b>{t`How was it at ${v.name}?`}</b>
    </Link>
  )
}
