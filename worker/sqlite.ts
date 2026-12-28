/*
 * node:sqlite stand-in for Cloudflare: the same few calls, on the database
 * that lives inside the Durable Object.
 */
type Value = string | number | null | ArrayBuffer
const norm = (args: unknown[]) => args.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : (v as Value)))

let storage: DurableObjectStorage | undefined
/** Call once, before openDb(). */
export const useStorage = (s: DurableObjectStorage) => void (storage = s)

class Statement {
  private query: string
  constructor(query: string) {
    this.query = query
  }
  private exec(args: unknown[]) {
    return storage!.sql.exec(this.query, ...norm(args))
  }
  get(...args: unknown[]) {
    return this.exec(args).toArray()[0]
  }
  all(...args: unknown[]) {
    return this.exec(args).toArray()
  }
  run(...args: unknown[]) {
    this.exec(args).toArray()
    const r = storage!.sql.exec('SELECT changes() AS n, last_insert_rowid() AS id').one()
    return { changes: Number(r.n), lastInsertRowid: Number(r.id) }
  }
}

export class DatabaseSync {
  exec(sql: string) {
    // Journalling and foreign keys are already taken care of here.
    storage!.sql.exec(sql.replace(/^\s*PRAGMA .*$/gm, ''))
  }
  prepare(sql: string) {
    return new Statement(sql)
  }
  transaction<T>(fn: () => T): T {
    return storage!.transactionSync(fn)
  }
}
