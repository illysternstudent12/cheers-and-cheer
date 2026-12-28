import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Pint } from '../components/Pint'
import { MATCHES, getMatch, getTeam } from '../data/demo'
import { matchTitle, statusOf } from '../lib/match'
import { saveRoar } from '../lib/roars'

/*
 * Roar: two sides, five seconds each, one pint glass. The microphone level
 * is read live and thrown away; nothing is recorded or sent.
 */

const SECONDS = 5
type Phase = 'ready' | 'count' | 'roar' | 'between' | 'done'

/** Loudness in dBFS mapped to 0–100: normal talk lands near 35, a shouting room near 90. */
export function loudness(samples: Float32Array): number {
  let sum = 0
  for (const x of samples) sum += x * x
  const db = 20 * Math.log10(Math.sqrt(sum / samples.length) + 1e-6)
  return Math.max(0, Math.min(100, ((db + 52) / 46) * 100))
}

export function RoarPage() {
  const { id } = useParams()
  const m = (id && getMatch(id)) || MATCHES.find((x) => x.home && statusOf(x, Date.now()) === 'live') || MATCHES.find((x) => x.home)!
  const home = getTeam(m.home)
  const away = getTeam(m.away)
  const sides = [
    { name: home?.name ?? m.participants?.[0] ?? 'Home', color: home?.colors[0] ?? '#ffc53d' },
    { name: away?.name ?? m.participants?.[1] ?? 'Away', color: away?.colors[0] ?? '#ff7a59' },
  ]
  const [phase, setPhase] = useState<Phase>('ready')
  const [turn, setTurn] = useState(0)
  const [count, setCount] = useState(3)
  const [level, setLevel] = useState(0)
  const [left, setLeft] = useState(SECONDS)
  const [scores, setScores] = useState<number[]>([])
  const [tapMode, setTapMode] = useState(false)
  const mic = useRef<{ stream: MediaStream; ctx: AudioContext; an: AnalyserNode } | null>(null)
  const taps = useRef(0)
  const raf = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const closeMic = useCallback(() => {
    mic.current?.stream.getTracks().forEach((t) => t.stop())
    void mic.current?.ctx.close()
    mic.current = null
  }, [])
  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current)
      clearTimeout(timer.current)
      closeMic()
    },
    [closeMic],
  )

  const openMic = async () => {
    if (mic.current || tapMode) return
    try {
      // The browser's voice processing would flatten the crowd, so ask for the raw signal.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
      const ctx = new AudioContext()
      await ctx.resume()
      const an = ctx.createAnalyser()
      an.fftSize = 2048
      ctx.createMediaStreamSource(stream).connect(an)
      mic.current = { stream, ctx, an }
    } catch {
      setTapMode(true)
    }
  }

  const roar = (side: number) => {
    const buf = new Float32Array(2048)
    const t0 = performance.now()
    let shown = 0
    const seen: number[] = []
    taps.current = 0
    setPhase('roar')
    const frame = (t: number) => {
      let now: number
      if (mic.current) {
        mic.current.an.getFloatTimeDomainData(buf)
        now = loudness(buf)
      } else {
        now = Math.min(100, taps.current)
        taps.current = Math.max(0, taps.current - 0.55)
      }
      shown += (now - shown) * (now > shown ? 0.35 : 0.06)
      seen.push(shown)
      setLevel(shown)
      setLeft(Math.max(0, Math.ceil(SECONDS - (t - t0) / 1000)))
      if (t - t0 < SECONDS * 1000) {
        raf.current = requestAnimationFrame(frame)
        return
      }
      // Score the loudest second, so one clap doesn't beat a real roar.
      const top = seen.sort((a, b) => b - a).slice(0, Math.max(1, Math.round(seen.length / SECONDS)))
      const score = Math.round(top.reduce((n, x) => n + x, 0) / top.length)
      setScores((s) => [...s.slice(0, side), score])
      setLevel(score)
      saveRoar(score)
      navigator.vibrate?.([60, 40, 120])
      if (side === 1) closeMic()
      setPhase(side === 0 ? 'between' : 'done')
    }
    raf.current = requestAnimationFrame(frame)
  }

  const start = async (side: number) => {
    if (side === 0) setScores([])
    setTurn(side)
    setLevel(0)
    setLeft(SECONDS)
    await openMic()
    setPhase('count')
    const tick = (n: number) => {
      setCount(n)
      timer.current = setTimeout(() => (n > 1 ? tick(n - 1) : roar(side)), 800)
    }
    tick(3)
  }

  const winner = scores.length === 2 ? (scores[0] === scores[1] ? -1 : scores[0] > scores[1] ? 0 : 1) : null
  const s = sides[turn]

  return (
    <div className={`roar phase-${phase}`} style={{ '--side': s.color } as React.CSSProperties}>
      <Link to={`/match/${m.id}`} className="roar-x" aria-label="Leave Roar">
        ×
      </Link>
      <header>
        <h1>
          {phase === 'ready' && 'Which side is louder?'}
          {phase === 'count' && `${s.name} fans, get ready`}
          {phase === 'roar' && (tapMode ? 'Tap! Tap! Tap!' : `Roar, ${s.name}!`)}
          {phase === 'between' && `${sides[1].name}, beat that.`}
          {phase === 'done' && (winner === -1 ? 'Dead heat. Go again.' : `${sides[winner!].name} take it.`)}
        </h1>
        {phase === 'ready' && <p>{matchTitle(m)}. Five seconds each. Loudest side fills the glass.</p>}
      </header>

      <button className="roar-glass" onClick={() => (taps.current += 9)} disabled={!(tapMode && phase === 'roar')} aria-label={tapMode ? 'Tap to fill the glass' : `Noise level ${Math.round(level)}`}>
        {phase === 'count' ? <strong key={count}>{count}</strong> : null}
        <Pint pct={phase === 'ready' ? 62 : phase === 'done' && winner! >= 0 ? scores[winner!] : level} size={360} live={phase === 'roar'} />
      </button>
      {phase === 'roar' && <p className="roar-left">{left}</p>}

      <div className="roar-scores">
        {sides.map((x, i) => (
          <div key={x.name} className={winner === i ? 'win' : ''}>
            <i style={{ background: x.color }} />
            <span>{x.name}</span>
            <b>{scores[i] ?? '–'}</b>
          </div>
        ))}
      </div>

      <footer>
        {phase === 'ready' && (
          <button className="btn btn-beer btn-big" onClick={() => start(0)}>
            Start with {sides[0].name}
          </button>
        )}
        {phase === 'between' && (
          <button className="btn btn-beer btn-big" onClick={() => start(1)}>
            {sides[1].name} are ready
          </button>
        )}
        {phase === 'done' && (
          <button className="btn btn-beer btn-big" onClick={() => start(0)}>
            Rematch
          </button>
        )}
        <p>{tapMode ? 'No microphone here, so it’s a tapping race.' : 'Uses the microphone for loudness only. Nothing is recorded.'}</p>
      </footer>
    </div>
  )
}
