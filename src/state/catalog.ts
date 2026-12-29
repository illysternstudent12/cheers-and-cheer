import { api, DEMO, STATIC_SITE } from '../api/client'
import { CITIES, installCatalog, LEAGUES, MATCHES, SPORTS, TEAMS, VENUES, type Catalog } from '../data/demo'
import { LANG, t } from '../lib/i18n'

/*
 * With a real server behind it, the app shows real fixtures and bars. The last
 * copy is kept on the phone, so the app still opens without signal.
 */
const KEY = 'cc.catalog.v1'

export async function loadCatalog(): Promise<void> {
  await installSchedule()
  if (LANG !== 'he') return
  if (DEMO) await demoInHebrew()
  hebrewNames()
}

/** Bars keep the name on their sign; teams, leagues, sports and cities are known in Hebrew. */
function hebrewNames() {
  for (const x of TEAMS) if (t(x.name) !== x.name) Object.assign(x, { aliases: [x.name, ...(x.aliases ?? [])], name: t(x.name) })
  for (const c of CITIES) Object.assign(c, { en: c.name, name: t(c.name), country: t(c.country) })
  for (const l of LEAGUES) Object.assign(l, { name: t(l.name), short: t(l.short) })
  for (const v of VENUES) if (v.address) v.address = v.address.replace(/^[^\d,]+[a-z]/i, (street) => t(street))
  for (const s of SPORTS) s.name = t(s.name)
}

/** The demo's own schedule, in Hebrew. */
async function demoInHebrew() {
  const { GAMES_HE } = await import('../data/demo.he')
  const say = (s: string) => GAMES_HE.reduce((x, [en, he]) => x.replace(en, he), s)
  for (const m of MATCHES) Object.assign(m, { stage: say(m.stage), ...(m.title && { title: say(m.title) }) })
}

async function installSchedule(): Promise<void> {
  if (STATIC_SITE) return
  try {
    const c = await api<Catalog | { real: false }>('GET', '/catalog')
    if (!c.real) return
    installCatalog(c)
    try {
      localStorage.setItem(KEY, JSON.stringify(c))
    } catch {
      /* storage full or blocked: only offline start is lost */
    }
  } catch (e) {
    const saved = localStorage.getItem(KEY)
    if (!saved) throw e
    installCatalog(JSON.parse(saved) as Catalog)
  }
}
