import { useState, type FormEvent } from 'react'
import { MATCHES, VENUES, getCity, getVenue } from '../data/demo'
import { matchTitle, statusOf } from '../lib/match'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import { errText, toast } from '../components/Social'
import { refreshLive, useLive } from '../state/live'
import { t } from '../lib/i18n'
import { siteUrl } from '../lib/origin'
import { ApiError } from '../api/client'

interface Code {
  venueId: string
  code: string
  used: number
  owner: string | null
}

interface Ask {
  id: number
  venueId: string | null
  bar: string
  name: string
  phone: string
}

/** For the people running the pilot: bring bars in as partners, and phone the ones that haven't joined. */
export function TeamPage() {
  const now = useMinute()
  const live = useLive()
  const [key, setKey] = useState('')
  const [codes, setCodes] = useState<Code[] | null>(null)
  const [asks, setAsks] = useState<Ask[]>([])
  const [err, setErr] = useState('')
  const games = MATCHES.filter((m) => statusOf(m, now) !== 'finished' && m.start.getTime() - now < 8 * 86_400_000)
  const [matchId, setMatchId] = useState('')
  const m = games.find((x) => x.id === matchId) ?? games[0]

  const call = async <T,>(method: string, path: string, body?: unknown): Promise<T> => {
    const r = await fetch(`/api/team${path}`, {
      method,
      headers: { 'x-team-key': key, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) throw new ApiError(r.status, d.error ?? 'Something went wrong.')
    return d as T
  }
  const enter = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    try {
      const r = await call<{ codes: Code[]; asks: Ask[] }>('GET', '/bars')
      setCodes(r.codes)
      setAsks(r.asks)
    } catch (e2) {
      setErr(errText(e2))
    }
  }
  const done = async (id: number) => {
    try {
      await call('POST', `/asks/${id}/done`)
      setAsks((x) => x.filter((a) => a.id !== id))
    } catch (e2) {
      toast(errText(e2), 'err')
    }
  }
  /** Opens WhatsApp with the code written out, ready to send. */
  const sendCode = (a: Ask) => {
    const code = codes?.find((c) => c.venueId === a.venueId && !c.used)?.code
    const text = code ? t`Hi ${a.name}, welcome to Cheers & Cheer! Your code for ${a.bar} is ${code}. Open your account here:` + ` ${siteUrl('/join?venue=1')}` : t`Hi ${a.name}, thanks for asking to join Cheers & Cheer with ${a.bar}.`
    return `https://wa.me/${a.phone.replace(/\D/g, '').replace(/^0/, '972')}?text=${encodeURIComponent(text)}`
  }
  const set = async (venueId: string, on: boolean, matchId = m.id) => {
    try {
      await call('PUT', '/listing', { venueId, matchId, on })
      await refreshLive()
      toast(on ? t`Listed. Fans can see it now.` : t`Taken down`)
    } catch (e2) {
      toast(errText(e2), 'err')
    }
  }

  // What fans asked for at bars that can't see it themselves, biggest groups first.
  const wanted = live.requests
    .filter((r) => !live.partners.includes(r.venueId))
    .flatMap((r) => {
      const game = games.find((g) => g.id === r.matchId)
      const v = getVenue(r.venueId)
      return game && v ? [{ ...r, game, v, on: live.called.some((c) => c.venueId === r.venueId && c.matchId === r.matchId) }] : []
    })
    .sort((a, b) => b.guests - a.guests)

  if (!codes)
    return (
      <section className="auth">
        <form className="auth-card form" onSubmit={enter}>
          <h1 className="display display-sm">{t`Team page`}</h1>
          <label className="field">
            <span>{t`Team password`}</span>
            <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" required />
          </label>
          {err && (
            <p className="form-err" role="alert">
              {err}
            </p>
          )}
          <button className="btn btn-beer btn-block">{t`Open`}</button>
        </form>
      </section>
    )
  return (
    <div className="wrap teampage">
      <h1>{t`Partners`}</h1>
      <h2>{t`Bars that asked to join`}</h2>
      {asks.length === 0 && <p>{t`Nobody is waiting. New requests show up here.`}</p>}
      <ul className="teamlist">
        {asks.map((a) => (
          <li key={a.id}>
            <span>
              <b>
                {a.bar}
                {a.venueId && `, ${getCity(getVenue(a.venueId)!.city).name}`}
              </b>
              <small>
                {a.name}, <bdi>{a.phone}</bdi>
                {!a.venueId && t`, not on our map yet`}
              </small>
            </span>
            <a className="btn btn-sm btn-wa" href={sendCode(a)} target="_blank" rel="noreferrer">{a.venueId ? t`Send the code` : t`Write to them`}</a>
            <button className="btn btn-sm btn-dark" onClick={() => done(a.id)}>{t`Done`}</button>
          </li>
        ))}
      </ul>
      <h2>{t`What fans asked for`}</h2>
      <p>{wanted.length ? t`These bars haven’t joined, so they don’t know. Call them, and tick the ones that say yes.` : t`Nobody is waiting. New requests show up here.`}</p>
      <ul className="teamlist">
        {wanted.map((r) => (
          <li key={`${r.venueId}:${r.matchId}`}>
            <span>
              <b>
                {r.v.name}, {getCity(r.v.city).name}
              </b>
              <small>
                {matchTitle(r.game)}, {relativeDay(r.game.start, now)} {fmtTime(r.game.start)}
                {t`, ${r.guests} people asked for it`}
              </small>
            </span>
            {r.v.phone && (
              <a className="btn btn-ghost btn-sm" href={`tel:${r.v.phone.replace(/[^+\d]/g, '')}`}>
                {r.v.phone}
              </a>
            )}
            <button className={`btn btn-sm ${r.on ? 'btn-beer' : 'btn-dark'}`} aria-pressed={r.on} onClick={() => set(r.venueId, !r.on, r.matchId)}>
              {r.on ? t`Showing it ✓` : t`They said yes`}
            </button>
          </li>
        ))}
      </ul>
      <h2>{t`Bars that haven’t joined`}</h2>
      <p>{t`Pick a game, phone each bar, and tick the ones that say yes. Fans see “We called and they said yes”.`}</p>
      {m && (
        <label className="crew-game">{t`Game`}<select value={m.id} onChange={(e) => setMatchId(e.target.value)}>
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {matchTitle(g)}, {relativeDay(g.start, now)} {fmtTime(g.start)}
              </option>
            ))}
          </select>
        </label>
      )}
      <ul className="teamlist">
        {VENUES.filter((v) => !live.partners.includes(v.id))
          .sort((a, b) => Number(!!b.showsSport) - Number(!!a.showsSport))
          .map((v) => {
            const on = !!m && live.called.some((c) => c.venueId === v.id && c.matchId === m.id)
            const want = live.requests.find((r) => r.venueId === v.id && r.matchId === m?.id)?.guests
            return (
              <li key={v.id}>
                <span>
                  <b>{v.name}</b>
                  <small>
                    {t(v.area)}, {getCity(v.city).name}
                    {want ? t`, ${want} people asked for it` : ''}
                  </small>
                </span>
                {v.phone && (
                  <a className="btn btn-ghost btn-sm" href={`tel:${v.phone.replace(/[^+\d]/g, '')}`}>
                    {v.phone}
                  </a>
                )}
                {m && (
                  <button className={`btn btn-sm ${on ? 'btn-beer' : 'btn-dark'}`} aria-pressed={on} onClick={() => set(v.id, !on)}>
                    {on ? t`Showing it ✓` : t`They said yes`}
                  </button>
                )}
              </li>
            )
          })}
      </ul>
      <h2>{t`Codes for bar owners`}</h2>
      <p>{t`Give a bar its code. The owner opens an account with it, once, and the partner badge goes on.`}</p>
      <ul className="teamlist">
        {codes.map((c) => (
          <li key={c.code}>
            <span>
              <b>
                {getVenue(c.venueId)?.name ?? c.venueId}
                {getVenue(c.venueId) && `, ${getCity(getVenue(c.venueId)!.city).name}`}
              </b>
              {c.used ? <small>{t`Joined: ${c.owner}`}</small> : null}
            </span>
            {!c.used && <code>{c.code}</code>}
          </li>
        ))}
      </ul>
    </div>
  )
}
