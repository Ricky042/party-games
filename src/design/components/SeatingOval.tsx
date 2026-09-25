import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useGameTheme } from '../theme'
import { hexA, ovalGeometry, ovalSeatPositions } from '../utils'

/**
 * Seats at equal arc length around an ellipse, the viewer at bottom centre, clockwise in
 * seat order. rx = (w − 32)/2 − 32, ry = h/2 − 34 (min 120). The inner table ellipse is
 * lamp.raised at 55%, inset 34 × 40 from the seat path. `center` goes in the middle.
 * Pass `seats` already rotated so the viewer is first.
 */
export function SeatingOval({
  seats, center, tokenSize = 44,
}: {
  seats: { id: string; node: ReactNode }[]
  center?: ReactNode
  tokenSize?: number
}) {
  const { lamp } = useGameTheme()
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const g = ovalGeometry(size.w, size.h, seats.length)
  const pos = size.w > 0 ? ovalSeatPositions(seats.length, g) : []
  const innerRx = Math.max(0, g.rx - 34), innerRy = Math.max(0, g.ry - 40)

  return (
    <div ref={ref} style={{ position: 'relative', flex: 1, minHeight: 280, width: '100%' }}>
      {size.w > 0 && (
        <>
          <div aria-hidden style={{
            position: 'absolute', left: g.cx - innerRx, top: g.cy - innerRy, width: innerRx * 2, height: innerRy * 2,
            borderRadius: '50%', background: hexA(lamp.raised, 0.55),
          }} />
          {center && (
            <div style={{ position: 'absolute', left: g.cx, top: g.cy, transform: 'translate(-50%, -50%)' }}>{center}</div>
          )}
          {seats.map((s, i) => (
            <div key={s.id} style={{ position: 'absolute', left: pos[i].x, top: pos[i].y, transform: `translate(-50%, -${tokenSize / 2}px)` }}>
              {s.node}
            </div>
          ))}
        </>
      )}
    </div>
  )
}
