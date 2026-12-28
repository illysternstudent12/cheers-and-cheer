import type { CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BigCountdown, StatusPill } from '../components/Countdown'
import { Crest, Monogram } from '../components/Crest'
import { IconArrowLeft, IconPin, IconStar, IconTv, IconUsers, SportIcon } from '../components/Icons'
import { PutItOn } from '../components/PutItOn'
import { VenueCard } from '../components/VenueCard'
import { useOrigin } from '../lib/origin'
import { DEFAULT_VENUE_FILTERS, filterRows, venueRows } from '../lib/venues'
import { MatchCard } from '../components/MatchCard'
import { MATCHES, REAL, getCity, getLeague, getTeam } from '../data/demo'
import { liveState, matchTitle, statusOf } from '../lib/match'
import { fmtTime, relativeDay, useNow } from '../lib/time'
import { showingsOf, useBroadcasts, useGoingCount } from '../state/live'
import { GoingButton } from '../components/Social'
import { usePrefs } from '../state/prefs'
import type { Team } from '../types'
import { LANG, LOCALE, t, tServer } from '../lib/i18n'
import { NotFound } from './NotFound'

export function MatchPage() {
  const { id } = useParams()
  const match = MATCHES.find((m) => m.id === id)
  const now = useNow()
  const prefs = usePrefs()
  const nav = useNavigate()
  const origin = useOrigin()
  const list = useBroadcasts()
  const going = useGoingCount(match?.id ?? '')

  if (!match) return <NotFound what={t`game`} />

  const league = getLeague(match.league)
  const home = getTeam(match.home)
  const away = getTeam(match.away)
  const status = statusOf(match, now)
  const live = liveState(match, now)

  const showings = showingsOf(list, match.id).sort((a, b) =>
    a.city === prefs.city ? -1 : b.city === prefs.city ? 1 : b.fans - a.fans,
  )
  const maxFans = Math.max(...showings.map((s) => s.fans))
  const more = MATCHES.filter(
    (m) => m.league === match.league && m.id !== match.id && statusOf(m, now) !== 'finished',
  ).slice(0, 3)

  const hasSides = (home && away) || match.participants
  const local = filterRows(venueRows(list, prefs.city, origin, now, match.id), { ...DEFAULT_VENUE_FILTERS, sort: 'proof' })

  return (
    <div className="matchpage">
      <section className="mh">
        <div className="wrap">
          <button className="back" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/games'))}>
            <IconArrowLeft size={18} />{' '}{t`Back`}</button>

          <div className="mh-arch">
            <p className="eyebrow mh-eyebrow">
              <SportIcon sport={match.sport} size={15} /> {league.name} · {tServer(match.stage)}
            </p>

            {hasSides ? (
              <div className="mh-versus">
                <Side team={home} label={match.participants?.[0] ?? ''} />
                <div className="mh-mid">
                  {live.score ? (
                    <p className={`mh-score${status === 'live' ? ' is-live' : ''}`}>
                      {live.score[0]}
                      <span>–</span>
                      {live.score[1]}
                    </p>
                  ) : (
                    <p className="mh-vs">{t`vs`}</p>
                  )}
                  <StatusPill match={match} />
                </div>
                <Side team={away} label={match.participants?.[1] ?? ''} />
              </div>
            ) : (
              <div className="mh-event">
                <h1 className="display display-sm">{match.title}</h1>
                <StatusPill match={match} />
              </div>
            )}

            {hasSides && <h1 className="sr-only">{matchTitle(match)}</h1>}

            {status !== 'finished' && (
              <Link to={`/?g=${match.id}`} className="btn btn-beer btn-block mh-find">{t`Find me a bar`}</Link>
            )}

            {status === 'upcoming' && <BigCountdown match={match} />}

            {status !== 'finished' && (
              <div className="mh-going">
                <GoingButton matchId={match.id} />
                <span className="muted">
                  {going > 0 ? (
                    <>
                      <b>{going}</b>{' '}{t`${going === 1 ? t`fan has` : t`fans have`} said they’re going`}</>
                  ) : (
                    t`Be the first to say you’re going`
                  )}
                </span>
              </div>
            )}

            <ul className="mh-facts">
              <li>
                <span className="fact-k">{t`Starts`}</span>
                <span className="fact-v">
                  {relativeDay(match.start, now)} · {fmtTime(match.start)}
                </span>
              </li>
              {match.broadcast && (
                <li>
                  <span className="fact-k">
                    <IconTv size={14} />{' '}{t`On TV`}</span>
                  <span className="fact-v">{match.broadcast}</span>
                </li>
              )}
              {!REAL && <li>
                <span className="fact-k">
                  <IconUsers size={14} />{' '}{t`Expected`}</span>
                <span className="fact-v" title={t`Demo estimate across all listed bars`}>
                  ~{showings.reduce((n, s) => n + s.fans, 0).toLocaleString(LOCALE)}
                </span>
              </li>}
            </ul>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <header className="sect-head">
            <div>
              <p className="eyebrow">{t`Where to watch · ${getCity(prefs.city).name}`}</p>
              <h2 className="h2">
                {local.length ? `${LANG === 'he' && local.length === 1 ? '' : `${local.length} `}${local.length === 1 ? t`bar` : t`bars`} ${local.some((r) => r.broadcast!.proof.pct >= 60) || !REAL ? t`showing it` : t`might show it`}` : t`No bar has confirmed it yet`}
              </h2>
            </div>
            {local.length > 0 && (
              <Link to={`/map?match=${match.id}&view=map`} className="btn btn-primary btn-sm">
                <IconPin size={16} />{' '}{t`Open the map`}</Link>
            )}
          </header>
          {local.length ? (
            <>
              <div className="grid-cards">
                {local.slice(0, 3).map((r, i) => (
                  <VenueCard key={r.venue.id} row={r} index={i} originLabel={origin.label} />
                ))}
              </div>
              {local.length > 3 && (
                <p>
                  <Link to={`/map?match=${match.id}`} className="see-all">{t`See all ${local.length} bars in ${getCity(prefs.city).name} →`}</Link>
                </p>
              )}
            </>
          ) : (
            <p className="muted">{t`Be the one who finds it. Ask a bar below, or call them.`}</p>
          )}
          <div className="match-extras">
            <Link to={`/crew?m=${match.id}&c=${prefs.city}`} className="btn btn-ghost">{t`Meet in the middle`}</Link>
            <Link to={`/roar/${match.id}`} className="btn btn-ghost">{t`Start a Roar`}</Link>
          </div>
        </div>
      </section>

      <PutItOn match={match} />

      {!REAL && showings.length > 0 && <section className="band">
        <div className="wrap where">
          <div>
            <p className="eyebrow">{t`Around the world`}</p>
            <h2 className="h2">{t`${showings.reduce((n, s) => n + s.venues, 0)} bars,`}{' '}<em>{t`${showings.length} cities.`}</em>
            </h2>
            <p className="muted">{t`Travelling? Pick a city to see its bars on the map.`}</p>
          </div>
          <ul className="cities">
            {showings.map((s, i) => {
              const c = getCity(s.city)
              const mine = s.city === prefs.city
              return (
                <li key={s.city} className={`city-row${mine ? ' mine' : ''}`} style={{ '--i': i } as CSSProperties}>
                  <Link
                    to={`/map?match=${match.id}`}
                    onClick={() => prefs.setCity(s.city)}
                    className="city-row-link"
                  >
                    <div className="city-row-top">
                      <span className="city-name">
                        <IconPin size={15} /> {c.name}
                        {mine && <span className="badge">{t`Your city`}</span>}
                      </span>
                      <span className="city-stat">
                        <b>{s.venues}</b>{' '}{t`bars · ~`}<b>{s.fans}</b>{' '}{t`expected${s.confirmed ? t` · ${s.confirmed} confirmed` : ''}`}</span>
                    </div>
                    <div className="meter" aria-hidden="true">
                      <span style={{ width: `${Math.max(6, (s.fans / maxFans) * 100)}%` }} />
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </section>}

      {more.length > 0 && (
        <section className="band">
          <div className="wrap">
            <p className="eyebrow">{t`More from ${league.name}`}</p>
            <div className="grid-cards">
              {more.map((m, i) => (
                <MatchCard key={m.id} match={m} index={i} />
              ))}
            </div>
            <p>
              <Link to={`/games?league=${league.id}`} className="see-all">{t`Full ${league.name} schedule →`}</Link>
            </p>
          </div>
        </section>
      )}
    </div>
  )
}

function Side({ team, label }: { team?: Team; label: string }) {
  const prefs = usePrefs()
  const fav = prefs.isFavTeam(team?.id)
  return (
    <div className="mh-side">
      {team ? <Crest team={team} size={76} /> : <Monogram label={label} size={68} />}
      <p className="mh-name">{team?.name ?? (label === 'TBD' ? t`To be decided` : label)}</p>
      {team && (
        <button className={`follow${fav ? ' on' : ''}`} onClick={() => prefs.toggleTeam(team.id)} aria-pressed={fav}>
          <IconStar size={14} filled={fav} />
          {fav ? t`Following` : t`Follow`}
        </button>
      )}
    </div>
  )
}
