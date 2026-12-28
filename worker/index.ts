/*
 * Cheers & Cheer on Cloudflare (free plan).
 *
 * The app's files are served as static assets. Everything under /api goes to
 * one Durable Object, which runs the same API code as the Node server on its
 * own SQLite database, and wakes itself up to refresh fixtures.
 */
import { DurableObject } from 'cloudflare:workers'
import type { ShimReq } from '../browser/express'
import { createApp } from '../server/app'
import { openDb } from '../server/db'
import { catalog, feedStatus, openReal, refreshStep } from '../server/real/index'
import { useStorage } from './sqlite'

export interface Env {
  APP: DurableObjectNamespace<CheersApp>
  ASSETS: Fetcher
  /** Opens /team. Set it in the Cloudflare dashboard as a secret. */
  TEAM_KEY?: string
}

type Handler = (req: ShimReq, res: unknown, done: (err?: unknown) => void) => void
const MAX_BODY = 32 * 1024

const json = (data: unknown, status = 200, headers?: Headers) => {
  const h = headers ?? new Headers()
  h.set('content-type', 'application/json; charset=utf-8')
  h.set('cache-control', 'no-store')
  return new Response(JSON.stringify(data ?? null), { status, headers: h })
}

export class CheersApp extends DurableObject<Env> {
  private app: Handler
  private db: ReturnType<typeof openDb>

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    useStorage(ctx.storage)
    this.db = openDb(':memory:')
    openReal(this.db)
    this.app = createApp(this.db, { secureCookies: true, catalog, feedStatus: () => feedStatus(this.db), teamKey: env.TEAM_KEY, timeZone: 'Asia/Jerusalem' }) as unknown as Handler
    void ctx.blockConcurrencyWhile(async () => {
      if ((await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(Date.now() + 1000)
    })
  }

  async alarm() {
    let wait = 5 * 60_000
    try {
      wait = await refreshStep(this.db)
    } finally {
      // Whatever happened, make sure there is a next time.
      await this.ctx.storage.setAlarm(Date.now() + Math.max(500, Math.min(wait, 3_600_000)))
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const text = request.method === 'GET' ? '' : await request.text()
    if (text.length > MAX_BODY) return json({ error: 'That’s too much text.' }, 413)
    const type = request.headers.get('content-type') ?? ''
    let body: unknown = {}
    if (text && type.includes('application/json')) {
      try {
        body = JSON.parse(text) ?? {}
      } catch {
        return json({ error: 'Malformed JSON.' }, 400)
      }
    }
    return new Promise((resolve) => {
      const headers = new Headers()
      const cookie = (name: string, value: string, o: { maxAge?: number; secure?: boolean }) =>
        headers.append('set-cookie', `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax${o.secure ? '; Secure' : ''}; Max-Age=${Math.floor((o.maxAge ?? 0) / 1000)}`)
      const req: ShimReq = {
        method: request.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        params: {},
        headers: { ...Object.fromEntries(request.headers), 'content-length': String(text.length) },
        body,
        ip: request.headers.get('cf-connecting-ip') ?? 'unknown',
        is: (t) => type.includes(t),
      }
      const res = {
        statusCode: 200,
        status(n: number) {
          this.statusCode = n
          return this
        },
        json(data: unknown) {
          resolve(json(data, this.statusCode, headers))
        },
        cookie,
        clearCookie: (name: string) => cookie(name, '', { maxAge: 0, secure: true }),
      }
      this.app(req, res, () => resolve(json({ error: 'Not found.' }, 404)))
    })
  }
}

export default {
  fetch(request, env) {
    // The demo is its own page: any address in it that isn't a file opens the demo, not the real app.
    const url = new URL(request.url)
    if (/^\/demo(\/|$)/.test(url.pathname)) return env.ASSETS.fetch(/\.\w+$/.test(url.pathname) ? request : new Request(new URL('/demo/', url), request))
    // One city, one room: every phone talks to the same object, so everyone sees the same thing.
    return env.APP.get(env.APP.idFromName('tel-aviv'), { locationHint: 'me' }).fetch(request)
  },
} satisfies ExportedHandler<Env>
