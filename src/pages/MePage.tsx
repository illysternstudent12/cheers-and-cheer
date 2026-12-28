import { useCallback, useEffect, useState } from 'react'
import { siteUrl } from '../lib/origin'
import { Link, Navigate } from 'react-router-dom'
import { api, type Booking, type Invite, type Party } from '../api/client'
import { IconChevron, IconGift } from '../components/Icons'
import { Passport } from '../components/Passport'
import { VenueCard } from '../components/VenueCard'
import { errText, QR, toast } from '../components/Social'
import { getMatch, getVenue } from '../data/demo'
import { t, tServer } from '../lib/i18n'
import { matchTitle, statusOf } from '../lib/match'
import { useOrigin } from '../lib/origin'
import { fmtDate, fmtTime, relativeDay, useMinute } from '../lib/time'
import { distanceKm, nextBroadcast } from '../lib/venues'
import { refreshLive, useBroadcasts, useLive } from '../state/live'
import { useSession } from '../state/session'

interface Community {
  parties: Party[]
  invites: Invite[]
  going: { matchId: string; venueId: string | null }[]
  favorites: string[]
}

const STATUS: Record<Booking['status'], string> = { confirmed: t`Confirmed`, cancelled: t`Cancelled`, checked_in: t`Checked in`, no_show: t`No-show` }

export function MePage() {
  const { user, ready, logout } = useSession()
  const now = useMinute()
  const origin = useOrigin()
  const list = useBroadcasts()
  const live = useLive()
  const [bookings, setBookings] = useState<Booking[] | null>(null)
  const [c, setC] = useState<Community | null>(null)

  const load = useCallback(() => {
    api<{ bookings: Booking[] }>('GET', '/me/bookings').then((r) => setBookings(r.bookings)).catch(() => setBookings([]))
    api<Community>('GET', '/me/community').then(setC).catch(() => undefined)
  }, [])
  useEffect(() => {
    if (user) load()
  }, [user, load])

  if (ready && !user) return <Navigate to="/signin?next=/me&why=Your%20tables%2C%20crews%20and%20beer%20mats%20live%20here" replace />
  if (!user || !bookings || !c) return <div className="page-loading" />

  const upcoming = bookings.filter((b) => b.status === 'confirmed' && Date.parse(b.matchStart) + 3 * 3_600_000 > now).sort((a, b) => a.arriveAt.localeCompare(b.arriveAt))
  const coupons = (live.mine?.coupons ?? []).filter((x) => !x.usedAt && Date.parse(x.endsAt) > now)
  const past = bookings.filter((b) => !upcoming.includes(b))
  const bookedMatches = new Set(upcoming.map((b) => b.matchId))
  const goingOnly = c.going.filter((g) => !bookedMatches.has(g.matchId)).map((g) => ({ ...g, m: getMatch(g.matchId) })).filter((g) => g.m && statusOf(g.m, now) !== 'finished')
  const parties = c.parties.filter((p) => Date.parse(p.matchStart) + 3 * 3_600_000 > now)

  const decline = async (id: number) => {
    try {
      await api('POST', `/invites/${id}/decline`)
      load()
    } catch (e) {
      toast(errText(e), 'err')
    }
  }

  return (
    <div className="me">
      <section className="games-hero">
        <div className="wrap me-head">
          <div>
            <p className="eyebrow">{t`My bookings`}</p>
            <h1 className="display display-sm">{t`Hey ${user.role === 'venue' ? user.name : user.name.split(' ')[0]}, game on.`}</h1>
          </div>
          <div className="me-account">
            <span className="muted">{user.guest ? t`Guest on this phone` : user.email}</span>
            {user.role === 'venue' && (
              <Link className="btn btn-ghost btn-sm" to="/owner">{t`Venue dashboard`}</Link>
            )}
            <button className="btn btn-ghost btn-sm" onClick={() => logout()}>{t`Sign out`}</button>
          </div>
        </div>
      </section>

      <div className="wrap">
        {c.invites.length > 0 && (
          <section className="band-tight">
            <p className="eyebrow">{t`Invitations`}</p>
            <ul className="invites">
              {c.invites.map((i) => (
                <li key={i.id} className="invite-card">
                  <div>
                    <b>{i.fromName}</b>{' '}{t`invited you to`}{' '}<b>{i.title}</b>
                    <span className="muted">
                      {tServer(i.matchTitle)} · {i.venueName} · {fmtDate(new Date(i.matchStart))} {fmtTime(new Date(i.matchStart))}
                    </span>
                  </div>
                  <div className="invite-actions">
                    <Link className="btn btn-primary btn-sm" to={`/party/${i.slug}`}>{t`View & join`}</Link>
                    <button className="btn btn-ghost btn-sm" onClick={() => decline(i.id)}>{t`Decline`}</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {coupons.length > 0 && (
          <section className="band-tight me-coupons">
            <p className="eyebrow">{t`Your coupons`}</p>
            {coupons.map((x) => (
              <Link key={x.code} className="deal is-mine" to={`/coupon/${x.code}`}>
                <IconGift size={24} />
                <span>
                  <b>{t(x.text)}</b>
                  <small>
                    {getVenue(x.venueId)?.name}, {x.kind === 'prize' ? t`best guess` : tServer(x.matchTitle)}
                  </small>
                </span>
                <IconChevron />
              </Link>
            ))}
          </section>
        )}

        <section className="band-tight">
          <p className="eyebrow">{t`Upcoming tables · ${upcoming.length}`}</p>
          {upcoming.length === 0 ? (
            <div className="me-empty">
              <p>{t`No tables booked yet.`}</p>
              <Link to="/games" className="btn btn-primary btn-sm">{t`Find a game`}</Link>
            </div>
          ) : (
            <div className="grid-cards">
              {upcoming.map((b) => (
                <Link key={b.code} to={`/ticket/${b.code}`} className="bk-card">
                  <QR value={siteUrl(`/checkin/${b.code}`)} size={84} />
                  <div className="bk-card-body">
                    <p className="bk-card-when">{t`${relativeDay(new Date(b.matchStart), now)} · arrive ${fmtTime(new Date(b.arriveAt))}`}</p>
                    <p className="bk-card-venue">{b.venueName}</p>
                    <p className="bk-card-game">{tServer(b.matchTitle)}</p>
                    <p className="bk-card-meta">{t`${b.partySize} guests ·`}{' '}<span className="mono">{b.code}</span>
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {parties.length > 0 && (
          <section className="band-tight">
            <p className="eyebrow">{t`Watch parties`}</p>
            <div className="grid-cards">
              {parties.map((p) => (
                <Link key={p.slug} to={`/party/${p.slug}`} className="party-card">
                  <span className="party-card-tag">{p.isHost ? t`Hosting` : t`Joined`}</span>
                  <b>{p.title}</b>
                  <span>
                    {tServer(p.matchTitle)} · {p.venueName}
                  </span>
                  <span className="muted">{t`${relativeDay(new Date(p.matchStart), now)} ${fmtTime(new Date(p.matchStart))} · ${p.members.length} in`}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {goingOnly.length > 0 && (
          <section className="band-tight">
            <p className="eyebrow">{t`Going, no table yet`}</p>
            <ul className="going-list">
              {goingOnly.map(({ m, venueId }) => {
                const v = venueId ? getVenue(venueId) : undefined
                return (
                  <li key={m!.id}>
                    <div>
                      <b>{matchTitle(m!)}</b>
                      <span className="muted">
                        {relativeDay(m!.start, now)} {fmtTime(m!.start)} · {v ? v.name : t`no bar picked`}
                      </span>
                    </div>
                    <Link className="btn btn-ghost btn-sm" to={v ? `/venue/${v.id}?match=${m!.id}&book=1` : `/map?match=${m!.id}`}>
                      {v ? t`Book a table` : t`Pick a bar`}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <Passport />

        <section className="band-tight">
          <p className="eyebrow">{t`Favourite bars · ${c.favorites.length}`}</p>
          {c.favorites.length === 0 ? (
            <p className="muted">{t`Tap the heart on any bar to keep it here.`}</p>
          ) : (
            <div className="grid-cards">
              {c.favorites
                .map((id) => getVenue(id))
                .filter((v) => !!v)
                .map((v, i) => {
                  const nb = nextBroadcast(list, v.id, now, 24 * 7)
                  return <VenueCard key={v.id} index={i} showMatch row={{ venue: v, broadcast: nb?.b, match: nb?.m, distance: distanceKm(origin, v) }} />
                })}
            </div>
          )}
        </section>

        {past.length > 0 && (
          <section className="band-tight">
            <p className="eyebrow">{t`History`}</p>
            <ul className="history">
              {past.map((b) => (
                <li key={b.code}>
                  <Link to={`/ticket/${b.code}`}>
                    <span>{fmtDate(new Date(b.matchStart))}</span>
                    <b>{tServer(b.matchTitle)}</b>
                    <span className="muted">{b.venueName}</span>
                    <span className={`st st-${b.status}`}>{STATUS[b.status]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <button className="linkish refresh" onClick={() => (load(), void refreshLive())}>{t`Refresh`}</button>
      </div>
    </div>
  )
}
