import { api, STATIC_SITE } from '../api/client'
import { installCatalog, type Catalog } from '../data/demo'

/*
 * With a real server behind it, the app shows real fixtures and bars. The last
 * copy is kept on the phone, so the app still opens without signal.
 */
const KEY = 'cc.catalog.v1'

export async function loadCatalog(): Promise<void> {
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
