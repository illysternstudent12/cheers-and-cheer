import { useId } from 'react'

/** A nonic pint glass, filled to `pct`. The app's one gauge: certainty, and noise. */
export function Pint({ pct, size = 56, tone = 'beer', live = false }: { pct: number; size?: number; tone?: 'beer' | 'off' | string; live?: boolean }) {
  const id = useId()
  const p = Math.max(0, Math.min(100, pct))
  // The liquid travels between the glass floor (y=92) and the rim (y=12).
  const top = 92 - p * 0.8
  const beer = tone === 'beer' ? 'url(#' + id + 'g)' : tone === 'off' ? '#6d4a48' : tone
  const glass = 'M12 6 H68 L65 34 Q70 42 64 52 L58 94 Q57 98 53 98 H27 Q23 98 22 94 L16 52 Q10 42 15 34 Z'
  return (
    <svg className={`pint${live ? ' is-live' : ''}`} width={size * 0.8} height={size} viewBox="0 0 80 102" aria-hidden="true">
      <defs>
        <linearGradient id={id + 'g'} x1="0" x2="1">
          <stop offset="0" stopColor="#e08e12" />
          <stop offset=".45" stopColor="#ffc53d" />
          <stop offset="1" stopColor="#ee9f1c" />
        </linearGradient>
        <clipPath id={id + 'c'}>
          <path d={glass} />
        </clipPath>
      </defs>
      <path d={glass} fill="rgba(255,244,223,.1)" />
      <g clipPath={`url(#${id}c)`}>
        <g className="pint-liquid" style={{ transform: `translateY(${top}px)` }}>
          <rect x="0" y="0" width="80" height="102" fill={beer} />
          {p > 4 && (
            <path d="M0 3 V-4 Q6 -11 13 -7 Q20 -13 28 -8 Q36 -13 44 -8 Q52 -13 60 -7 Q68 -11 80 -4 V3 Q60 8 40 5 Q20 8 0 3Z" fill="#fff4df" />
          )}
          <g className="pint-bubbles" fill="#fff4df" opacity=".55">
            <circle cx="30" cy="40" r="1.8" />
            <circle cx="44" cy="54" r="1.4" />
            <circle cx="52" cy="32" r="1.9" />
            <circle cx="36" cy="66" r="1.5" />
          </g>
        </g>
      </g>
      <path d={glass} fill="none" stroke="#fff4df" strokeOpacity=".75" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M20 14 L22 32 M23 54 L28 86" stroke="#fff" strokeOpacity=".45" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  )
}
