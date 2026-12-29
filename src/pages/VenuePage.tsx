import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { FanStack, PartnerBadge, PartyBadge, BarLogo, ScreensBadge, SoundBadge, VerifiedBadge } from '../components/Badges'
import { StatusPill } from '../components/Countdown'
import { Crest, Monogram } from '../components/Crest'
import { NotListed } from '../components/NotListed'
import { CheckSheet, ProofPanel } from '../components/Proof'
import { Disclosure } from '../components/Disclosure'
import { IconArrowLeft, IconBeer, IconClock, IconPin, IconStar, IconTv, IconUsers, SportIcon } from '../components/Icons'
import { MapView } from '../components/MapView'
import { VenueArt } from '../components/VenueArt'
import { REAL, getCity, getLeague, getMatch, getTeam, getVenue } from '../data/demo'
import { ATMOSPHERES } from '../data/venues'
import { liveState, matchTitle, statusOf } from '../lib/match'
import { useOrigin } from '../lib/origin'
import { dayKey } from '../lib/filters'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import { availability, directionsTo, distanceKm, fmtKm, venueSchedule } from '../lib/venues'
import type { Match, Venue } from '../types'
import { useEffect, useState } from 'react'
import { DEMO, api } from '../api/client'
import { BookingSheet } from '../components/BookingSheet'
import { FavVenueButton, GoingButton, useAuthed } from '../components/Social'
import { DealStrip, GuessButton, WhatsAppButton } from '../components/Night'
import { isPartner, useProfiled, useBroadcasts, useLive, type LiveBroadcast } from '../state/live'
import { usePrefs } from '../state/prefs'
import { t } from '../lib/i18n'
import { NotFound } from './NotFound'


export function VenuePage() {
  const { id } = useParams()
  const v = id ? getVenue(id) : undefined
  return v ? <VenueView listed={v} /> : <NotFound what={t`venue`} />
}

function VenueView({ listed }: { listed: Venue }) {
  const v = useProfiled(listed)
  const [params] = useSearchParams()
  const nav = useNavigate()
  const now = useMinute()
  const origin = useOrigin()
  const prefs = usePrefs()
  const list = useBroadcasts()
  const authed = useAuthed()
  const [sheet, setSheet] = useState<'book' | 'check' | null>(null)
  // Deep link: ?book=1 opens the reservation.
  const wants = params.get('book') === '1' ? 'book' : null
  useEffect(() => {
    if (wants) authed(() => setSheet(wants), t`Sign in to reserve a table`)
  }, [wants]) // eslint-disable-line react-hooks/exhaustive-deps
  const city = getCity(v.city)
  const vibe = ATMOSPHERES.find((a) => a.id === v.atmosphere)
  const schedule = venueSchedule(list, v.id, now)
  const focusId = params.get('match') ?? schedule[0]?.m.id
  const focus = schedule.find((s) => s.m.id === focusId)
  // Asked about a game this bar hasn't listed: say so, and offer to change it.
  const wanted = focus ? undefined : getMatch(focusId ?? '')
  const dist = v.city === prefs.city ? distanceKm(origin, v) : undefined

  const byDay = new Map<string, { b: LiveBroadcast; m: Match }[]>()
  for (const s of schedule) {
    const k = statusOf(s.m, now) === 'live' ? 'live' : dayKey(s.m.start)
    byDay.set(k, [...(byDay.get(k) ?? []), s])
  }

  return (
    <div className="venuepage">
      <section className="vh">
        <div className="wrap">
          <button className="back" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/map'))}>
            <IconArrowLeft size={18} />{' '}{t`Back`}</button>
          <div className="vh-grid">
            <div className="vh-art">
              <VenueArt venue={v} sport={focus?.m.sport} />
              <div className="vh-roundel">
                <BarLogo venue={v} size={84} />
              </div>
            </div>
            <div className="vh-info">
              <p className="eyebrow">
                {t(v.area)} · {city.name}
              </p>
              <div className="vh-title">
                <h1 className="display display-sm vh-name">{v.name}</h1>
                <FavVenueButton venueId={v.id} name={v.name} />
              </div>
              <p className="vh-partner">
                <PartnerBadge venueId={v.id} />
                {REAL && !isPartner(v.id) && <Link to={`/partners?bar=${v.id}`}>{t`Is it yours? Join`}</Link>}
              </p>
              {DEMO && <p className="demo-note">{t`Example: ${v.name} hasn’t joined yet. Offers and numbers are made up.`}</p>}
              <p className="vh-tagline">{t(v.tagline)}</p>
              <ul className="vh-facts">
                {v.rating && <li>
                  <IconStar size={15} filled /> <b>{v.rating.toFixed(1)}</b> <span>({v.reviews})</span>
                </li>}
                {vibe && <li>
                  <span className={`vibe vibe-${v.atmosphere}`}>{t(vibe.label)}</span>
                </li>}
                {v.priceLevel && <li className="vh-price" aria-label={t`Price level ${v.priceLevel} of 3`}>
                  <span className="price-dots" aria-hidden="true">
                    {[1, 2, 3].map((n) => (
                      <i key={n} className={n <= v.priceLevel! ? 'on' : ''} />
                    ))}
                  </span>
                  <span>{['', t`Budget prices`, t`Mid-range prices`, t`Premium prices`][v.priceLevel]}</span>
                </li>}
                {dist !== undefined && (
                  <li>
                    <IconPin size={15} /> {fmtKm(dist)} <span>{t`from ${origin.gps ? t`you` : t`centre`}`}</span>
                  </li>
                )}
                {v.screens && (
                  <li>
                    <IconTv size={15} />{' '}{t`${v.screens} screens`}</li>
                )}
                {v.hours && (
                  <li>
                    <IconClock size={15} /> {v.hours}
                  </li>
                )}
                {v.showsSport && (
                  <li>
                    <IconTv size={15} />{' '}{t`Shows sport`}</li>
                )}
              </ul>
              {(v.address || v.phone || v.link) && (
                <div className="vh-contact">
                  {v.address && (
                    <a className="btn btn-ghost btn-sm" href={directionsTo(v)} target="_blank" rel="noreferrer">{t`Directions to ${v.address}`}</a>
                  )}
                  {v.phone && (
                    <a className="btn btn-ghost btn-sm" href={`tel:${v.phone.replace(/[^+\d]/g, '')}`}>{t`Call ${v.phone}`}</a>
                  )}
                  {v.link && (
                    <a className="btn btn-ghost btn-sm" href={v.link} target="_blank" rel="noreferrer">
                      {t(v.linkLabel ?? '')}
                    </a>
                  )}
                </div>
              )}
              {v.homeOf && (
                <p className="vh-home">
                  {v.homeOf
                    .map((t) => getTeam(t))
                    .filter((t, i, arr) => t && arr.findIndex((o) => o?.short === t.short) === i)
                    .slice(0, 2)
                    .map((team) => (
                    <span key={team!.id} className="vh-home-team">
                      <Crest team={team!} size={20} />{' '}{t`Home of ${team!.name} fans`}</span>
                  ))}
                </p>
              )}

              {wanted && statusOf(wanted, now) !== 'finished' ? (
                <NotListed m={wanted} venue={v} onCheck={() => setSheet('check')} />
              ) : focus ? (
                <FocusCard b={focus.b} m={focus.m} venue={v} onBook={() => setSheet('book')} />
              ) : (
                <NoGames venue={v} />
              )}
            </div>
          </div>
        </div>
      </section>

      {focus && (
        <div className="wrap">
          <ProofPanel b={focus.b} m={focus.m} venue={v} />
        </div>
      )}

      <section className="band">
        <div className="wrap vp-grid">
          <div>
            <p className="eyebrow">{t`On screens this week`}</p>
            <h2 className="h2">{t`What’s`}{' '}<em>{t`on.`}</em>
            </h2>
            {byDay.size === 0 && <p className="muted">{t`Nothing confirmed here yet.`}</p>}
            <div className="vsched">
              {[...byDay.entries()].map(([k, list]) => (
                <div key={k} className="vsched-day">
                  <h3 className="vsched-head">{k === 'live' ? t`Live now` : relativeDay(list[0].m.start, now)}</h3>
                  <ul>
                    {list.map(({ b, m }) => (
                      <li key={m.id} className={`vsched-row${m.id === focus?.m.id ? ' on' : ''}`}>
                        <Link to={`/venue/${v.id}?match=${m.id}`} replace className="vsched-link">
                          <span className="vsched-time">{statusOf(m, now) === 'live' ? liveState(m, now).clock || t`Live` : fmtTime(m.start)}</span>
                          <SportIcon sport={m.sport} size={16} className="vsched-icon" />
                          <span className="vsched-title">
                            {matchTitle(m)}
                            <small>{getLeague(m.league).short}</small>
                          </span>
                          <span className="vsched-flags">
                            {b.sound && <span className="flag">{t`Sound`}</span>}
                            {b.watchParty && <span className="flag flag-party">{t`Party`}</span>}
                            {REAL ? <b>{b.proof.pct}%</b> : <span className="vsched-fans">{b.fans}</span>}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="vp-side">
            {v.description && <><Disclosure title={t`The room`} icon={<IconTv size={18} />} defaultOpen>
              <p>{v.description}</p>
              <p>{t`${v.screens} screens${v.bigScreen ? t`, plus a ${v.bigScreen}` : ''}. Seats around ${v.capacity}, ${v.tables} bookable tables.`}</p>
            </Disclosure>
            <Disclosure title={t`Food & drink`} icon={<IconBeer size={18} />}>
              <p>
                {v.kitchen}. {v.drinks}.
              </p>
            </Disclosure>
            <Disclosure title={t`Hours & access`} icon={<IconClock size={18} />}>
              <p>{t`Open ${v.hours}.`}</p>
              <p>
                {v.accessible ? t`Step-free access and accessible toilet.` : t`Steps at the entrance — call ahead if you need help.`}{' '}
                {v.terrace ? t`Outdoor terrace with a screen.` : t`Indoor only.`}
              </p>
            </Disclosure></>}
            {v.homeOf && (
              <Disclosure title={t`Supporters`} icon={<IconUsers size={18} />}>
                <p>{t`Regular home of ${[...new Set(v.homeOf.map((t) => getTeam(t)?.name.replace(/ BC$/, '')))].join(' and ')} supporters. Expect colours, songs and a full room on their match days.`}</p>
              </Disclosure>
            )}
            <div className="vp-minimap">
              <MapView
                rows={[{ venue: v, distance: 0, broadcast: focus?.b }]}
                center={v}
                zoom={15}
                interactive={false}
                selected={v.id}
              />
              <Link to={`/map?v=${v.id}&view=map${focus ? `&match=${focus.m.id}` : ''}`} className="vp-minimap-link">
                <IconPin size={15} />{' '}{t`Open on the map`}</Link>
            </div>
            <p className="fine">
              {REAL ? (
                <>{t`The picture is an illustration. Location from OpenStreetMap contributors.`}</>
              ) : (
                t`Demo venue. Name, details and picture are illustrative.`
              )}
            </p>
          </div>
        </div>
      </section>
      {wanted && sheet === 'check' && <CheckSheet onClose={() => setSheet(null)} m={wanted} venue={v} />}
      {focus && (
        <>
          {sheet === 'book' && <BookingSheet people={Math.min(12, Number(params.get('n')) || 0) || undefined} open onClose={() => setSheet(null)} venue={v} match={focus.m} />}
        </>
      )}
    </div>
  )
}

function NoGames({ venue }: { venue: Venue }) {
  return (
    <div className="focus">
      <p>{t`${venue.showsSport ? isPartner(venue.id) ? t`This partner hasn’t put a game on this week yet.` : t`This bar shows sport, but nobody has confirmed a game yet.` : t`No games listed here yet.`} Pick a game to ask about.`}</p>
      <Link to="/games" className="btn btn-ghost btn-block">{t`Choose a game`}</Link>
    </div>
  )
}

function FocusCard({
  b,
  m,
  venue,
  onBook,
}: {
  b: LiveBroadcast
  m: Match
  venue: Venue
  onBook: () => void
}) {
  const now = useMinute()
  const live = useLive()
  const authed = useAuthed()
  const capacity = venue.capacity
  const mine = live.mine?.bookings.find((x) => x.matchId === m.id && x.venueId === venue.id && x.status === 'confirmed')
  const finished = statusOf(m, now) === 'finished'
  const [fans, setFans] = useState<string[]>([])
  useEffect(() => {
    api<{ fans: { name: string; venueId: string | null }[] }>('GET', `/going/${m.id}`)
      .then((r) => setFans(r.fans.filter((f) => f.venueId === venue.id).map((f) => f.name)))
      .catch(() => setFans([]))
  }, [m.id, venue.id, live.at])
  const h = getTeam(m.home)
  const a = getTeam(m.away)
  const av = availability(b)
  const party = b.watchParty
  return (
    <div className="focus">
      <div className="focus-top">
        <span className="focus-crests">
          {h ? <Crest team={h} size={30} /> : <Monogram label={m.participants?.[0] ?? m.title ?? ''} size={30} />}
          {a ? <Crest team={a} size={30} /> : m.participants ? <Monogram label={m.participants[1]} size={30} /> : null}
        </span>
        <span className="focus-title">
          <Link to={`/match/${m.id}`}>{matchTitle(m)}</Link>
          <small>
            {getLeague(m.league).short} · {relativeDay(m.start, now)} {fmtTime(m.start)}
          </small>
        </span>
        <StatusPill match={m} />
      </div>
      <div className="focus-badges">
        <VerifiedBadge b={b} long />
        <SoundBadge b={b} />
        <ScreensBadge b={b} />
        <PartyBadge b={b} />
      </div>
      {party && (
        <p className="focus-party">
          <b>{party.name}</b>{' '}{t`· hosted by ${party.host}`}</p>
      )}
      <div className="focus-foot">
        <FanStack fans={b.fans} confirmed={b.confirmed} capacity={capacity} />
        {b.bookable && <span className={`avail avail-${av.key}`}>{av.label}</span>}
      </div>
      {mine ? (
        <Link to={`/ticket/${mine.code}`} className="btn btn-book btn-book-held btn-block">{t`Your table is booked · ${mine.code}`}</Link>
      ) : !b.bookable ? (
        venue.phone ? (
          <a className="btn btn-book btn-block" href={`tel:${venue.phone.replace(/[^+\d]/g, '')}`}>{t`Call to save a table`}</a>
        ) : (
          <p className="fine">{t`No bookings here for this game yet. Walk in early.`}</p>
        )
      ) : (
        <button
          className="btn btn-book btn-block"
          disabled={finished || b.tablesLeft === 0}
          onClick={() => authed(onBook, t`Sign in to reserve a table`, 'book=1')}
        >
          {finished ? t`Game finished` : b.tablesLeft === 0 ? t`Fully booked — walk-ins only` : t`Reserve a table`}
        </button>
      )}
      <DealStrip m={m} v={venue} />
      <GuessButton m={m} v={venue} />
      <div className="focus-social">
        <GoingButton matchId={m.id} venueId={venue.id} venueName={venue.name} />
        {!finished && <WhatsAppButton m={m} v={venue} className="btn btn-wa btn-sm" />}
      </div>
      {fans.length > 0 && (
        <p className="focus-fans">
          <b>{fans.slice(0, 3).join(', ')}</b>{t`${fans.length > 3 ? t` and ${fans.length - 3} more` : ''} ${fans.length === 1 ? t`is` : t`are`} going here`}</p>
      )}
    </div>
  )
}
