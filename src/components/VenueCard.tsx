import { Link } from 'react-router-dom'
import type { CSSProperties } from 'react'
import { REAL, getLeague, getTeam } from '../data/demo'
import { ATMOSPHERES } from '../data/venues'
import { matchTitle, statusOf } from '../lib/match'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import { availability, fmtKm, type VenueRow } from '../lib/venues'
import { BarLogo, FanStack, PartnerBadge, PartyBadge, ScreensBadge, SoundBadge, VerifiedBadge } from './Badges'
import { ProofPint } from './Proof'
import { IconChevronDown, IconPin } from './Icons'
import { t } from '../lib/i18n'
import { VenueArt } from './VenueArt'

interface Props {
  row: VenueRow
  selected?: boolean
  expanded?: boolean
  /** Show which game the broadcast is for (when no match is pinned) */
  showMatch?: boolean
  originLabel?: string
  index?: number
  onSelect?: () => void
  onHover?: (on: boolean) => void
  onToggle?: () => void
}

export function VenueCard({ row, selected, expanded, showMatch, originLabel, index = 0, onSelect, onHover, onToggle }: Props) {
  const now = useMinute()
  const { venue: v, broadcast: b, match: m } = row
  const av = b?.bookable ? availability(b) : null
  const vibe = ATMOSPHERES.find((a) => a.id === v.atmosphere)
  const live = m && statusOf(m, now) === 'live'
  const href = `/venue/${v.id}${m ? `?match=${m.id}` : ''}`
  const party = b?.watchParty
  const partyTeam = getTeam(party?.team)

  return (
    <article
      id={`venue-${v.id}`}
      className={`vcard${selected ? ' is-selected' : ''}${expanded ? ' is-open' : ''}${party ? ' has-party' : ''}`}
      style={{ '--i': index } as CSSProperties}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
    >
      <div className="vcard-main" onClick={onSelect}>
        <div className="vcard-art">
          {v.logo ? <BarLogo venue={v} size={92} /> : <VenueArt venue={v} sport={m?.sport} animated={false} />}
          {live && (
            <span className="vcard-live">
              <span className="live-dot" />{' '}{t`Live`}</span>
          )}
        </div>
        <div className="vcard-body">
          <p className="vcard-meta">
            <span>{t(v.area)}</span>
            <span aria-hidden="true">·</span>
            <span>
              <IconPin size={12} /> {fmtKm(row.distance)}
              {originLabel ? <span className="sr-only">{' '}{t`from ${originLabel}`}</span> : null}
            </span>
            {vibe && (
              <>
                <span aria-hidden="true">·</span>
                <span className={`vibe vibe-${v.atmosphere}`}>{t(vibe.label)}</span>
              </>
            )}
          </p>
          <h3 className="vcard-name">
            <Link to={href} onClick={(e) => e.stopPropagation()}>
              {v.name}
            </Link>
          </h3>
          <PartnerBadge venueId={v.id} />
          {showMatch && m && (
            <p className="vcard-game">
              {live ? t`Now` : `${relativeDay(m.start, now)} ${fmtTime(m.start)}`} · <b>{matchTitle(m)}</b>
            </p>
          )}
          {b ? (
            <div className="vcard-badges">
              {!(REAL && b.listing === 'venue') && <VerifiedBadge b={b} />}
              <SoundBadge b={b} />
              <ScreensBadge b={b} />
              <PartyBadge b={b} />
            </div>
          ) : (
            <p className="vcard-game muted">{REAL ? t(v.tagline) : t`No games in the next 36 hours`}</p>
          )}
        </div>
        {b && <ProofPint b={b} size={52} />}
      </div>

      {b && (
        <footer className="vcard-foot">
          <FanStack fans={b.fans} confirmed={b.confirmed} compact />
          {av && <span className={`avail avail-${av.key}`}>{av.label}</span>}
          {onToggle && (
            <button
              className="vcard-toggle"
              onClick={onToggle}
              aria-expanded={!!expanded}
              aria-controls={`vpanel-${v.id}`}
              aria-label={expanded ? t`Hide details` : t`Show details`}
            >
              <IconChevronDown size={18} />
            </button>
          )}
        </footer>
      )}

      {onToggle && (
        <div className={`collapse${expanded ? ' open' : ''}`} id={`vpanel-${v.id}`} inert={!expanded}>
          <div>
          <div className="vcard-panel-in">
            {party && (
              <p className="vcard-party">
                <b>{party.name}</b>{' '}{t`hosted by ${party.host}${partyTeam ? t` · ${partyTeam.name} fans` : ''}`}</p>
            )}
            <dl className="vcard-facts">
              {v.address && (
                <div>
                  <dt>{t`Address`}</dt>
                  <dd>{v.address}</dd>
                </div>
              )}
              {v.screens && <div>
                <dt>{t`Screens`}</dt>
                <dd>{t`${v.screens} in the room${v.bigScreen ? ` · ${t(v.bigScreen)}` : ''}${b && !REAL ? t` · this game on ${b.screens}${b.mainScreen ? t`, main screen` : ''}` : ''}`}</dd>
              </div>}
              {v.kitchen && <div>
                <dt>{t`Food & drink`}</dt>
                <dd>
                  {v.kitchen} · {v.drinks}
                </dd>
              </div>}
              {v.hours && <div>
                <dt>{t`Open`}</dt>
                <dd>{v.hours}</dd>
              </div>}
              {m && (
                <div>
                  <dt>{t`Game`}</dt>
                  <dd>
                    {getLeague(m.league).short} · {relativeDay(m.start, now)} {fmtTime(m.start)}
                  </dd>
                </div>
              )}
            </dl>
            <div className="vcard-actions">
              {m && b && b.tablesLeft > 0 && statusOf(m, now) !== 'finished' ? (
                <Link to={`/venue/${v.id}?match=${m.id}&book=1`} className="btn btn-book">{t`Reserve a table`}</Link>
              ) : null}
              <Link to={href} className="btn btn-ghost">{t`View venue`}</Link>
            </div>
          </div>
          </div>
        </div>
      )}
    </article>
  )
}
