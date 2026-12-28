import type { CSSProperties } from 'react'

const BUBBLES = [4, 11, 17, 26, 33, 41, 48, 55, 63, 70, 78, 84, 91, 96]
export function Bubbles() {
  return (
    <span className="bubbles" aria-hidden="true">
      {BUBBLES.map((x, i) => (
        <i key={x} style={{ left: `${x}%`, '--s': `${5 + ((i * 7) % 9)}px`, '--t': `${5 + ((i * 5) % 6)}s`, '--d': `${-((i * 1.7) % 8)}s` } as CSSProperties} />
      ))}
    </span>
  )
}
