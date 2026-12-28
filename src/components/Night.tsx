import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { DEMO, api, type Coupon, type GuessBoard, type Party } from '../api/client'
import { getTeam } from '../data/demo'
import { t } from '../lib/i18n'
import { matchTitle, statusOf, scoreText } from '../lib/match'
import { siteUrl } from '../lib/origin'
import { MAX_SCORE, canGuess, usualScore } from '../lib/predict'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import { dealAt, refreshLive, useLive } from '../state/live'
import { useSession } from '../state/session'
import type { Match, Venue } from '../types'
import { Crest } from './Crest'
import { IconChevron, IconGift } from './Icons'
import { Sheet } from './Sheet'
import { errText, toast, useAuthed } from './Social'

/* What a fan does around one game at one bar: send it to friends, get the coupon, pick a side, guess the score. */

/* ------------------------------ WhatsApp ------------------------------ */

const IconWhatsApp = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.2a9.8 9.8 0 0 0-8.4 14.8L2.2 21.8l4.9-1.3A9.8 9.8 0 1 0 12 2.200Zm0 17.900a8 8 0 0 1-4.2-1.200l-.3-.2-2.9.8.8-2.8-.2-.3A8.1 8.1 0 1 1 12 20.100Zm4.5-6.100c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.7 1c-.2.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.900c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.200c0 1.3 1 2.6 1.1 2.7.1.2 1.9 2.9 4.6 4 1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
  </svg>
)

const inviteText = (m: Match, v: Venue) => t`${matchTitle(m)}, ${relativeDay(m.start)} ${fmtTime(m.start)}, at ${v.name}. Who’s in?`
/** The demo's plans live in this browser only, so there it opens the page friends would see. */
const openWhatsApp = (text: string, url: string) => void (window.location.href = DEMO ? url : `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`)

/** One tap: makes the plan, then opens WhatsApp with a link friends tap to join. */
export function WhatsAppButton({ m, v, slug, className = 'btn btn-wa', intent }: { m: Match; v: Venue; slug?: string; className?: string; intent?: string }) {
  const authed = useAuthed()
  const [busy, setBusy] = useState(false)
  const send = async () => {
    if (slug) return openWhatsApp(inviteText(m, v), siteUrl(`/party/${slug}`))
    setBusy(true)
    try {
      const r = await api<{ party: Party }>('POST', '/parties', { matchId: m.id, venueId: v.id, title: matchTitle(m).slice(0, 80) })
      void refreshLive()
      openWhatsApp(inviteText(m, v), siteUrl(`/party/${r.party.slug}`))
    } catch (e) {
      toast(errText(e), 'err')
    } finally {
      setBusy(false)
    }
  }
  return (
    <button className={className} disabled={busy} onClick={() => authed(send, t`Your friends will see your name`, intent)}>
      <IconWhatsApp /> {t`Ask friends`}
    </button>
  )
}

/* ------------------------------- coupon ------------------------------- */

/** What the bar gives tonight, and the way to get it. Nothing when the bar gives nothing. */
export function DealStrip({ m, v, intent }: { m: Match; v: Venue; intent?: string }) {
  const live = useLive()
  const now = useMinute()
  const authed = useAuthed()
  const nav = useNavigate()
  const [busy, setBusy] = useState(false)
  const mine = live.mine?.coupons.find((c) => c.venueId === v.id && c.matchId === m.id && c.kind === 'visit')
  const deal = dealAt(live, v.id, m.id)
  if (mine)
    return (
      <Link className="deal is-mine" to={`/coupon/${mine.code}`}>
        <IconGift size={24} />
        <span>
          <b>{t(mine.text)}</b>
          <small>{mine.usedAt ? t`Used. Enjoy the game.` : t`Your coupon. Tap to show it.`}</small>
        </span>
        <IconChevron />
      </Link>
    )
  if (!deal || statusOf(m, now) === 'finished') return null
  const get = async () => {
    setBusy(true)
    try {
      const r = await api<{ coupon: Coupon }>('POST', '/coupons', { venueId: v.id, matchId: m.id })
      await refreshLive()
      nav(`/coupon/${r.coupon.code}`)
    } catch (e) {
      toast(errText(e), 'err')
    } finally {
      setBusy(false)
    }
  }
  return (
    <button className="deal" disabled={busy} onClick={() => authed(get, t`Your name goes on the coupon`, intent)}>
      <IconGift size={24} />
      <span>
        <b>{t(deal.text)}</b>
        <small>{deal.left !== undefined ? t`${deal.left} left for this game. Get yours.` : t`For coming with the app. Get yours.`}</small>
      </span>
      <IconChevron />
    </button>
  )
}

/* -------------------------------- sides -------------------------------- */

export type Side = 'home' | 'away' | null

/** "I'm in", and who you're cheering for, in the same tap. */
export function JoinSides({ m, busy, onJoin }: { m: Match; busy?: boolean; onJoin: (side: Side) => void }) {
  const h = getTeam(m.home)
  const a = getTeam(m.away)
  if (!h || !a)
    return (
      <button className="btn btn-beer btn-block" disabled={busy} onClick={() => onJoin(null)}>
        {t`I’m in`}
      </button>
    )
  return (
    <div className="joinsides">
      <p>{t`I’m in, cheering for`}</p>
      <div>
        {([
          ['home', h],
          ['away', a],
        ] as const).map(([side, team]) => (
          <button key={side} disabled={busy} onClick={() => onJoin(side)}>
            <Crest team={team} size={44} />
            <b>{team.name.replace(/ BC$/, '')}</b>
          </button>
        ))}
      </div>
      <button className="found-link" disabled={busy} onClick={() => onJoin(null)}>
        {t`Neither, I’m here for the game`}
      </button>
    </div>
  )
}

/* ------------------------------- guesses ------------------------------- */

export function GuessButton({ m, v }: { m: Match; v: Venue }) {
  const live = useLive()
  const now = useMinute()
  const [params] = useSearchParams()
  const [open, setOpen] = useState(params.has('guess'))
  const mine = live.mine?.guesses.find((g) => g.matchId === m.id && g.venueId === v.id)
  const treat = live.deals.find((d) => d.venueId === v.id)?.treat
  if (!canGuess(m)) return null
  const before = statusOf(m, now) === 'upcoming'
  return (
    <>
      <button className="deal deal-guess" onClick={() => setOpen(true)}>
        <span className="guess-n" aria-hidden="true">
          {mine ? scoreText(mine.home, mine.away) : '?:?'}
        </span>
        <span>
          <b>{before ? (mine ? t`Your guess is in` : t`Guess the score`) : t`Who guessed it?`}</b>
          <small>{treat ? t`Best guess: ${t(treat)}` : t`Against everyone at ${v.name}`}</small>
        </span>
        <IconChevron />
      </button>
      {open && <GuessSheet m={m} v={v} mine={mine} onClose={() => setOpen(false)} />}
    </>
  )
}

function useBoard(m: Match, v: Venue) {
  const [board, setBoard] = useState<GuessBoard | null>(null)
  useEffect(() => {
    let gone = false
    setBoard(null)
    api<GuessBoard>('GET', `/guesses/${v.id}/${m.id}`).then((b) => gone || setBoard(b), () => undefined)
    return () => void (gone = true)
  }, [v.id, m.id])
  return board
}

function GuessSheet({ m, v, mine, onClose }: { m: Match; v: Venue; mine?: { home: number; away: number }; onClose: () => void }) {
  const now = useMinute()
  const board = useBoard(m, v)
  const before = statusOf(m, now) === 'upcoming'
  return (
    <Sheet open onClose={onClose} title={before ? t`Guess the score` : board?.score ? t`Final score ${scoreText(board.score[0], board.score[1])}` : t`The guesses`}>
      {before ? (
        <GuessForm m={m} v={v} mine={mine} board={board} onDone={onClose} />
      ) : board?.guesses.length ? (
        <ul className="guesslist">
          {board.guesses.map((g, i) => (
            <li key={i} className={g.won ? 'won' : ''}>
              <span>
                {g.me ? t`You` : g.name}
                {g.won && <small>{t`Best guess`}</small>}
              </span>
              <b>{scoreText(g.home ?? '?', g.away ?? '?')}</b>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t`Nobody guessed here this time.`}</p>
      )}
    </Sheet>
  )
}

/** The same form with nothing around it, for the page that starts from a game. */
export function GuessHere({ m, v, onDone }: { m: Match; v: Venue; onDone: () => void }) {
  const mine = useLive().mine?.guesses.find((g) => g.matchId === m.id)
  return <GuessForm m={m} v={v} mine={mine} board={useBoard(m, v)} onDone={onDone} />
}

function GuessForm({ m, v, mine, board, onDone }: { m: Match; v: Venue; mine?: { home: number; away: number }; board: GuessBoard | null; onDone: () => void }) {
  const authed = useAuthed()
  const { user } = useSession()
  const [params, setParams] = useSearchParams()
  // Back from "what do we call you?": the guess they had already tapped is in the address.
  const tapped = /^(\d+)-(\d+)$/.exec(params.get('guess') ?? '')
  const [score, setScore] = useState<[number, number]>(tapped ? [Number(tapped[1]), Number(tapped[2])] : mine ? [mine.home, mine.away] : usualScore(m))
  const [busy, setBusy] = useState(false)
  const set = (i: number, n: number) => setScore(score.map((x, k) => (k === i ? Math.max(0, Math.min(MAX_SCORE, n)) : x)) as [number, number])
  const save = async () => {
    setBusy(true)
    try {
      await api('POST', '/guesses', { venueId: v.id, matchId: m.id, home: score[0], away: score[1] })
      await refreshLive()
      toast(t`Your guess is in. You can change it until kick-off.`)
      onDone()
    } catch (e) {
      toast(errText(e), 'err')
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (!tapped || !user) return
    const rest = Object.fromEntries(params)
    delete rest.guess
    setParams(rest, { replace: true })
    void save()
  }, [user]) // eslint-disable-line react-hooks/exhaustive-deps
  const teams = [getTeam(m.home)!, getTeam(m.away)!]
  const others = board?.guesses.filter((g) => !g.me).map((g) => g.name) ?? []
  return (
    <>
      <div className="guess">
        {teams.map((team, i) => (
          <div key={team.id}>
            <Crest team={team} size={40} />
            <b>{team.name.replace(/ BC$/, '')}</b>
            <button onClick={() => set(i, score[i] - 1)} aria-label={t`One less for ${team.name}`}>
              −
            </button>
            <input inputMode="numeric" value={score[i]} aria-label={team.name} onFocus={(e) => e.target.select()} onChange={(e) => set(i, Number(e.target.value.replace(/\D/g, '')) || 0)} />
            <button onClick={() => set(i, score[i] + 1)} aria-label={t`One more for ${team.name}`}>
              +
            </button>
          </div>
        ))}
      </div>
      <button className="btn btn-beer btn-block" disabled={busy} onClick={() => authed(save, t`Your name goes next to your guess`, `guess=${score.join('-')}&bar=${v.id}`)}>
        {mine ? t`Change my guess` : t`That’s my guess`}
      </button>
      <p className="muted guess-note">
        {others.length ? t`Already in: ${others.slice(0, 6).join(', ')}. Guesses open at kick-off.` : t`Closest guess wins. Everyone’s guesses open at kick-off.`}
      </p>
    </>
  )
}
