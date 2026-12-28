/*
 * The demo at /demo tells the story of one night, so its clock can jump ahead:
 * an hour before the game, then after it. Everything there reads Date.now(),
 * including the API inside the browser, so shifting it moves the whole app.
 * Anywhere else this file does nothing.
 */
const web = globalThis as { location?: { pathname: string }; localStorage?: Storage; sessionStorage?: Storage }
const IN_DEMO = /^\/demo(\/|$)/.test(web.location?.pathname ?? '')
const KEY = 'cc-demo-clock'
/** A demo left alone this long starts from the beginning, with games tonight again. */
const STALE = 3 * 3_600_000

const realNow = Date.now.bind(Date)
let clock = { start: realNow(), skew: 0 }

const save = () => {
  try {
    web.localStorage?.setItem(KEY, JSON.stringify(clock))
  } catch {
    /* private mode: the demo lasts until the page closes */
  }
}

export function clearDemo() {
  try {
    for (const k of [KEY, 'cc-browser-db-v3', 'cc-browser-sid', 'cc.demo.prefs', 'cc-demo-seen']) web.localStorage?.removeItem(k)
    web.sessionStorage?.removeItem('cc-demo-answers')
  } catch {
    /* nothing was stored */
  }
}

if (IN_DEMO) {
  try {
    const saved = JSON.parse(web.localStorage?.getItem(KEY) ?? 'null') as typeof clock | null
    if (saved && realNow() - saved.start < STALE) clock = saved
    else clearDemo()
  } catch {
    /* start fresh */
  }
  save()
  Date.now = () => realNow() + clock.skew
}

/** The moment the schedule is built around: now, or in the demo when it was started. */
export const scheduleStart = () => new Date(IN_DEMO ? clock.start : realNow())
export const inDemo = IN_DEMO

/** Moves the demo's clock forward, never back. */
export function jumpTo(at: number) {
  clock = { ...clock, skew: Math.max(clock.skew, at - realNow()) }
  save()
}
