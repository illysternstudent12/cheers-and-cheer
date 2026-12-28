import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { Crest } from '../components/Crest'
import { IconX } from '../components/Icons'
import { addBasemap } from '../components/MapView'
import { DealStrip, JoinSides, WhatsAppButton, type Side } from '../components/Night'
import { errText, toast, useAuthed } from '../components/Social'
import { VENUES, getCity, getMatch, getTeam, getVenue } from '../data/demo'
import { plural, t } from '../lib/i18n'
import { matchTitle, statusOf } from '../lib/match'
import { fmtTime, relativeDay, startOfDay, useMinute } from '../lib/time'
import { refreshLive, useLive } from '../state/live'
import { usePrefs } from '../state/prefs'
import type { LiveFeed } from '../api/client'
import type { Match, Venue } from '../types'

const DAY = 86_400_000
const NEUTRAL = '#fff4df'

interface Glow {
  v: Venue
  m: Match
  c: LiveFeed['crowds'][number]
  /** Everyone at this bar, all games */
  n: number
  /** Share of each colour, biggest first */
  parts: { color: string; n: number }[]
}

/** Dark kits would vanish on a dark map, so they borrow the club's second colour, or get lifted. */
function glowColor(teamId?: string) {
  const [a, b] = getTeam(teamId)?.colors ?? [NEUTRAL, NEUTRAL]
  const light = (hex: string) => {
    const n = parseInt(hex.slice(1), 16)
    return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)
  }
  return light(a) > 45 ? a : light(b) > 45 ? b : `color-mix(in srgb, ${a} 55%, white)`
}

function glowHtml(g: Glow, index: number) {
  const size = Math.round(Math.min(210, 78 + 30 * Math.sqrt(g.n)))
  let at = 0
  const total = g.parts.reduce((n, p) => n + p.n, 0)
  // Each team's colour takes its share of the light.
  const stops = g.parts
    .map((p) => {
      const from = at
      at += (p.n / total) * 360
      return `${p.color} ${from}deg ${at}deg`
    })
    .join(', ')
  const style = `--s:${size}px;--c:conic-gradient(from -90deg, ${stops});--d:${-(index % 7) * 0.4}s`
  // Two layers, so one bar's light never covers another bar's number.
  return { light: `<div class="glow" style="${style}"></div>`, count: `<div class="glow-n" style="${style}"><i></i><b>${g.n}</b></div>` }
}

/** Where tonight's fans are heading, lit in their team's colours. Only people who said so in the app. */
export function FanMapPage() {
  const live = useLive()
  const now = useMinute()
  const prefs = usePrefs()
  const authed = useAuthed()
  const [week, setWeek] = useState(false)
  const [sel, setSel] = useState<string>()
  const [busy, setBusy] = useState(false)
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const city = getCity(prefs.city)

  // The room may be looking at this together: keep it moving.
  useEffect(() => {
    const id = setInterval(() => document.visibilityState === 'visible' && void refreshLive(), 5000)
    return () => clearInterval(id)
  }, [])

  const all = useMemo<Glow[]>(() => {
    const tomorrow = startOfDay(now).getTime() + DAY + 5 * 3_600_000
    const byBar = new Map<string, Glow>()
    for (const c of live.crowds) {
      const m = getMatch(c.matchId)
      const v = getVenue(c.venueId)
      const n = c.home + c.away + c.both
      if (!m || !v || !n || statusOf(m, now) === 'finished' || m.start.getTime() > (week ? now + 7 * DAY : tomorrow)) continue
      const parts = [
        { color: glowColor(m.home), n: c.home },
        { color: glowColor(m.away), n: c.away },
        { color: NEUTRAL, n: c.both },
      ].filter((p) => p.n)
      const g = byBar.get(v.id)
      // Two games at one bar share the light; the card shows the bigger one.
      if (!g) byBar.set(v.id, { v, m, c, n, parts })
      else byBar.set(v.id, { ...(n > g.c.home + g.c.away + g.c.both ? { v, m, c } : { v, m: g.m, c: g.c }), n: g.n + n, parts: [...g.parts, ...parts] })
    }
    return [...byBar.values()].sort((a, b) => b.n - a.n)
  }, [live.crowds, now, week])
  const here = all.filter((g) => g.v.city === prefs.city)
  const total = all.reduce((n, g) => n + g.n, 0)
  const open = all.find((g) => g.v.id === sel)

  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { center: [city.lat, city.lng], zoom: city.zoom, zoomControl: false })
    addBasemap(m, el.current)
    layer.current = L.layerGroup().addTo(m)
    map.current = m
    const ro = new ResizeObserver(() => m.invalidateSize())
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      m.remove()
      map.current = null
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Redraw only when something on the map changed, so the lights don't blink on every refresh.
  const drawn = all.map((g) => `${g.v.id}:${g.n}:${g.parts.map((p) => p.color + p.n)}`).join('|')
  useEffect(() => {
    const lg = layer.current
    if (!lg) return
    lg.clearLayers()
    const lit = new Set(all.map((g) => g.v.id))
    for (const v of VENUES)
      if (!lit.has(v.id)) L.marker([v.lat, v.lng], { icon: L.divIcon({ className: 'vm-wrap', html: '<div class="glow-off"></div>', iconSize: [0, 0] }), interactive: false, keyboard: false }).addTo(lg)
    all.forEach((g, i) => {
      const { light, count } = glowHtml(g, i)
      const icon = (html: string) => L.divIcon({ className: 'vm-wrap', html, iconSize: [0, 0] })
      L.marker([g.v.lat, g.v.lng], { icon: icon(light), interactive: false, keyboard: false }).addTo(lg)
      const mk = L.marker([g.v.lat, g.v.lng], { icon: icon(count), title: g.v.name, zIndexOffset: 5000 + g.n })
      mk.on('click', () => setSel(g.v.id))
      mk.addTo(lg)
    })
  }, [drawn]) // eslint-disable-line react-hooks/exhaustive-deps

  // Your city if it's lit, otherwise wherever the fans are.
  const frame = `${prefs.city}:${week}:${here.length > 0}:${all.length > 0}`
  useEffect(() => {
    const m = map.current
    if (!m) return
    const show = here.length ? here : all
    if (!show.length) return void m.setView([city.lat, city.lng], city.zoom)
    m.fitBounds(L.latLngBounds(show.map((g) => [g.v.lat, g.v.lng] as [number, number])), { padding: [70, 90], maxZoom: 14 })
  }, [frame]) // eslint-disable-line react-hooks/exhaustive-deps

  const join = async (g: Glow, side: Side) => {
    setBusy(true)
    try {
      await api('POST', '/going', { matchId: g.m.id, venueId: g.v.id, side })
      await refreshLive()
      toast(t`You’re on the map.`)
    } catch (e) {
      toast(errText(e), 'err')
    } finally {
      setBusy(false)
    }
  }
  const going = open && live.mine?.going.some((x) => x.matchId === open.m.id && x.venueId === open.v.id)

  return (
    <section className="fanmap">
      <div ref={el} className="mapview" role="region" aria-label={t`Fan map`} />
      <header className="fanmap-top">
        <h1>{t`Fan map`}</h1>
        <div className="fanmap-when" role="tablist" aria-label={t`Day`}>
          <button role="tab" aria-selected={!week} onClick={() => setWeek(false)}>
            {t`Tonight`}
          </button>
          <button role="tab" aria-selected={week} onClick={() => setWeek(true)}>
            {t`This week`}
          </button>
        </div>
      </header>
      <div className="fanmap-card" key={open ? open.v.id : 'all'}>
        {open ? (
          <>
            <button className="icon-btn" onClick={() => setSel(undefined)} aria-label={t`Close`}>
              <IconX size={18} />
            </button>
            <h2>
              <Link to={`/venue/${open.v.id}?match=${open.m.id}`}>{open.v.name}</Link>
            </h2>
            <p>
              {matchTitle(open.m)}, {relativeDay(open.m.start, now)} {fmtTime(open.m.start)}
            </p>
            <SideBar g={open} />
            {going ? (
              <>
                <DealStrip m={open.m} v={open.v} />
                <WhatsAppButton m={open.m} v={open.v} className="btn btn-wa btn-block" />
              </>
            ) : (
              <JoinSides m={open.m} busy={busy} onJoin={(side) => authed(() => join(open, side), t`So friends can spot you at the bar`)} />
            )}
          </>
        ) : total ? (
          <>
            <h2>{plural(total, t`1 fan is heading out`, t`${total} fans are heading out`)}</h2>
            <p>{t`Tap a light to see who’s there, and join them.`}</p>
          </>
        ) : (
          <>
            <h2>{week ? t`No lights this week yet` : t`No lights tonight yet`}</h2>
            <p>{t`Pick a game and a bar, and yours is the first one on the map.`}</p>
            <Link to="/" className="btn btn-beer btn-block">
              {t`Light it up`}
            </Link>
          </>
        )}
      </div>
    </section>
  )
}

function SideBar({ g }: { g: Glow }) {
  const [h, a] = [getTeam(g.m.home), getTeam(g.m.away)]
  if (!h || !a) return <p>{plural(g.n, t`1 fan`, t`${g.n} fans`)}</p>
  return (
    <div className="sidebar">
      <div>
        <Crest team={h} size={26} />
        <b>{g.c.home}</b>
        <span>{g.c.both > 0 && t`${g.c.both} for the game`}</span>
        <b>{g.c.away}</b>
        <Crest team={a} size={26} />
      </div>
      <p aria-hidden="true">
        <i style={{ flex: g.c.home, background: glowColor(h.id) }} />
        <i style={{ flex: g.c.both, background: NEUTRAL }} />
        <i style={{ flex: g.c.away, background: glowColor(a.id) }} />
      </p>
    </div>
  )
}
