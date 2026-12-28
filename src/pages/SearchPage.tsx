import { Link } from 'react-router-dom'
import { SportIcon } from '../components/Icons'
import { SearchBox } from '../components/SearchBox'
import { CITIES, LEAGUES, SPORTS } from '../data/demo'
import { t } from '../lib/i18n'
import { POPULAR_SEARCHES } from '../lib/search'

export function SearchPage() {
  return (
    <div className="searchpage">
      <section className="games-hero">
        <div className="wrap">
          <p className="eyebrow">{t`Search`}</p>
          <h1 className="display display-sm">{t`What are you`}{' '}<em>{t`watching?`}</em>
          </h1>
          <SearchBox autoFocus />
        </div>
      </section>
      <div className="wrap band-tight">
        <p className="eyebrow">{t`Popular`}</p>
        <div className="chips chips-wrap">
          {POPULAR_SEARCHES.map((s) => (
            <Link key={s} className="chip" to={`/games?q=${encodeURIComponent(s)}`}>
              {s}
            </Link>
          ))}
        </div>

        <p className="eyebrow">{t`Sports`}</p>
        <div className="chips chips-wrap">
          {SPORTS.map((s) => (
            <Link key={s.id} className="chip" to={`/games?sport=${s.id}`}>
              <SportIcon sport={s.id} size={15} /> {s.name}
            </Link>
          ))}
        </div>

        <p className="eyebrow">{t`Leagues`}</p>
        <div className="chips chips-wrap">
          {LEAGUES.map((l) => (
            <Link key={l.id} className="chip" to={`/games?league=${l.id}`}>
              {l.name}
            </Link>
          ))}
        </div>

        <p className="eyebrow">{t`Cities`}</p>
        <div className="chips chips-wrap">
          {CITIES.map((c) => (
            <Link key={c.id} className="chip" to={`/games?city=${c.id}`}>
              {c.name}
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
