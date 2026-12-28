import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, type Party } from '../api/client'
import { DealStrip, GuessButton, JoinSides, WhatsAppButton, type Side } from '../components/Night'
import { Sides, GameDay } from '../components/Sides'
import { errText, toast, useAuthed } from '../components/Social'
import { REAL, getMatch, getVenue } from '../data/demo'
import { plural, t, tServer } from '../lib/i18n'
import { statusOf } from '../lib/match'
import { useMinute } from '../lib/time'
import { directionsTo } from '../lib/venues'
import { isPartner, refreshLive, useBroadcasts, useLive } from '../state/live'
import { useSession } from '../state/session'
import { NotFound } from './NotFound'

/** What friends see when they tap the link: the game, the bar, who's in, and one question. */
export function PartyPage() {
  const { slug } = useParams()
  const { user, ready } = useSession()
  const authed = useAuthed()
  const nav = useNavigate()
  const live = useLive()
  const list = useBroadcasts()
  const now = useMinute()
  const [params, setParams] = useSearchParams()
  const [p, setP] = useState<Party | null>(null)
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!ready) return
    api<{ party: Party }>('GET', `/parties/${slug}`)
      .then((r) => setP(r.party))
      .catch(() => setMissing(true))
  }, [slug, ready, user?.id, live.at])

  const act = async (path: 'join' | 'leave', side?: Side) => {
    setBusy(true)
    try {
      const r = await api<{ party: Party }>('POST', `/parties/${slug}/${path}`, { side })
      setP(r.party)
      toast(path === 'join' ? t`You’re in. See you there.` : t`You’re out this time.`)
      void refreshLive()
    } catch (e) {
      toast(errText(e), 'err')
    } finally {
      setBusy(false)
    }
  }
  // Back from "what do we call you?": finish the answer they already gave.
  const answered = params.get('in')
  useEffect(() => {
    if (!answered || !user || !p) return
    setParams({}, { replace: true })
    if (!p.joined) void act('join', answered === 'home' || answered === 'away' ? answered : null)
  }, [answered, user, !!p]) // eslint-disable-line react-hooks/exhaustive-deps

  if (missing && !p) return <NotFound what={t`watch party`} />
  if (!p) return <div className="page-loading" />
  const v = getVenue(p.venueId)
  const m = getMatch(p.matchId)
  if (!v || !m || statusOf(m, now) === 'finished')
    return (
      <section className="found">
        <div className="wrap found-in">
          <h1>{t`This night is over`}</h1>
          <p className="found-why">
            {tServer(p.matchTitle)}, {p.venueName}
          </p>
          {v && m && <GuessButton m={m} v={v} />}
          <button className="btn btn-beer btn-block" onClick={() => nav('/')}>
            {t`Find the next game`}
          </button>
        </div>
      </section>
    )
  const sure = list.some((b) => b.venueId === v.id && b.matchId === m.id)
  const tel = v.phone && `tel:${v.phone.replace(/[^+\d]/g, '')}`
  const names = p.members.length > 4 ? t`${p.members.slice(0, 3).join(', ')} and ${p.members.length - 3} more` : p.members.join(', ')

  return (
    <section className="found night">
      <div className="wrap found-in">
        {!p.joined && <p className="found-lead">{t`${p.host} is asking who’s in`}</p>}
        <div className="night-game">
          <Sides m={m} />
          <GameDay m={m} />
        </div>
        <div>
          <h1>
            <Link to={`/venue/${v.id}?match=${m.id}`}>{v.name}</Link>
          </h1>
          <p className="found-where">
            <a href={directionsTo(v)} target="_blank" rel="noreferrer">
              {v.address ?? t(v.area)}
            </a>
          </p>
        </div>
        <p className="night-who">
          <span aria-hidden="true">
            {p.members.slice(0, 6).map((n, i) => (
              <i key={i}>{n[0]}</i>
            ))}
          </span>
          {plural(p.members.length, t`${names} is in`, t`${names} are in`)}
        </p>
        {REAL && !sure && (
          <p className="night-warn">
            {t`Nobody has checked yet that they’re showing it.`} {tel && !isPartner(v.id) && <a href={tel}>{t`Call them`}</a>}
          </p>
        )}
        {p.joined ? (
          <>
            <GuessButton m={m} v={v} />
            <DealStrip m={m} v={v} />
            <WhatsAppButton m={m} v={v} slug={p.slug} className="btn btn-wa btn-block" />
            {!p.isHost && (
              <button className="found-link" disabled={busy} onClick={() => act('leave')}>
                {t`I can’t make it`}
              </button>
            )}
          </>
        ) : (
          <JoinSides m={m} busy={busy} onJoin={(side) => authed(() => act('join', side), t`So ${p.host} knows who’s coming`, `in=${side ?? 'any'}`)} />
        )}
      </div>
    </section>
  )
}
