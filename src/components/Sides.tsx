import { getTeam } from '../data/demo'
import { t } from '../lib/i18n'
import { matchTitle, statusOf } from '../lib/match'
import { fmtTime, relativeDay, useMinute } from '../lib/time'
import type { Match } from '../types'
import { Crest, Monogram } from './Crest'
import { SportIcon } from './Icons'

/** Both teams, one above the other, each with its logo. */
export function Sides({ m, size = 28 }: { m: Match; size?: number }) {
  const teams = [getTeam(m.home), getTeam(m.away)]
  return (
    <span className="sides">
      {teams[0] || m.participants ? (
        [0, 1].map((i) => {
          const team = teams[i]
          const name = team?.name ?? m.participants?.[i] ?? ''
          return (
            <span key={i}>
              {team ? <Crest team={team} size={size} /> : <Monogram label={name} size={size} />}
              <b>{name.replace(/ BC$/, '')}</b>
            </span>
          )
        })
      ) : (
        <span>
          <SportIcon sport={m.sport} size={size} />
          <b>{matchTitle(m)}</b>
        </span>
      )}
    </span>
  )
}

export function GameDay({ m }: { m: Match }) {
  const now = useMinute()
  if (statusOf(m, now) === 'live') return <span className="gameday is-live">{t`On now`}</span>
  return (
    <span className="gameday">
      {relativeDay(m.start, now)}
      <b>{fmtTime(m.start)}</b>
    </span>
  )
}
