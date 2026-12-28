/**
 * Rebuilds server/real/snapshot.json, the fixtures a brand-new server starts with.
 *   npm run snapshot      (about a minute: the feed allows 30 requests a minute)
 */
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const file = join(import.meta.dirname, '../server/real/snapshot.json')
if (!existsSync(file)) writeFileSync(file, '[]')
const { openDb } = await import('../server/db')
const { openReal, refreshStep } = await import('../server/real/index')

const db = openDb(process.env.DB_FILE ?? ':memory:')
openReal(db)
const end = Date.now() + Number(process.env.SECONDS ?? 110) * 1000
while (Date.now() < end) {
  const wait = await refreshStep(db)
  if (wait > 70_000) break
  await new Promise((r) => setTimeout(r, wait))
}
const rows = (db.prepare('SELECT data FROM fixtures ORDER BY start').all() as { data: string }[]).map((r) => JSON.parse(r.data))
writeFileSync(file, '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n')
console.log(`${rows.length} fixtures`, Object.entries(Object.groupBy(rows, (r) => r.league)).map(([k, v]) => `${k} ${v!.length}`).join(', '))
