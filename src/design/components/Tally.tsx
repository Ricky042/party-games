import { useEffect, useRef } from 'react'
import { C, T } from '../tokens'

const STEP = 7          // px between strokes
const GROUP = 38        // px from one group of five to the next
const H = 28

/**
 * Tally marks: 2.6 px Chalk strokes 7 px apart, every 5th a diagonal across the group,
 * then the count in T.tally. Strokes added since the last render draw in (.pg-tally-new),
 * so marks only animate when votes actually arrive.
 */
export function Tally({ count, color = C.chalk, label, of }: { count: number; color?: string; label?: string; of?: number }) {
  const prev = useRef(count)
  const from = Math.min(prev.current, count)
  useEffect(() => { prev.current = count }, [count])

  const groups = Math.ceil(count / 5)
  const width = Math.max(2, groups * GROUP - 8)
  const strokes: { d: string; len: number }[] = []
  for (let i = 0; i < count; i++) {
    const g = Math.floor(i / 5), k = i % 5, x0 = g * GROUP
    if (k < 4) {
      const x = x0 + 2 + k * STEP
      strokes.push({ d: `M${x} 3 L${x + 1} 25`, len: 23 })
    } else {
      strokes.push({ d: `M${x0} 21 L${x0 + 30} 6`, len: 34 })
    }
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }} aria-label={label ?? `${count} ${count === 1 ? 'vote' : 'votes'}`} role="img">
      {count > 0 && (
        <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" aria-hidden style={{ overflow: 'visible' }}>
          {strokes.map((s, i) => (
            <path
              key={i}
              d={s.d}
              className={i >= from ? 'pg-tally-new' : undefined}
              style={i >= from ? ({ '--len': s.len, animationDelay: `${(i - from) * 60}ms` } as React.CSSProperties) : undefined}
            />
          ))}
        </svg>
      )}
      <span style={{ ...T.tally, color }}>{of != null ? `${count} of ${of}` : count}</span>
    </div>
  )
}
