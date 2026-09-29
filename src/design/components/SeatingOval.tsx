import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useGameTheme } from '../theme'
import { CLOCKTOWER, NIGHT_POOL_RIM, POOL_RIM } from '../tokens'
import { ovalGeometry, ovalSeatPositions } from '../utils'

/** What a seat's render function receives, so it can draw its Token at the size the table needs. */
export interface SeatRender {
  /** 44 up to 12 players, 36 for 13–15 (or the `tokenSize` prop). The seat's tap area stays 44. */
  tokenSize: number
  labelWidth: number
  labelGap: number
  index: number
}

/** The night pool around your seat (cv3-screens-1: centred on (cx, cy + ry + 2), 140 × 104). */
const SEAT_POOL = { w: 140, h: 104, dy: 2 }

/**
 * The town circle (final rules, cv3-screens-2.md "Circle geometry"). The container is the free zone
 * between the header and the tray; `ovalGeometry` keeps 8 px clear of both.
 *
 * - Seats at equal arc length, the viewer (seats[0]) at bottom centre, then clockwise up the left side.
 *   Pass `seats` already rotated so the viewer is first.
 * - Token size is 44 up to 12 players and 36 for 13–15 (`seatTokenSize`). A seat's `node` may be a
 *   function of `SeatRender` so it can size its Token; the seat is centred on its token either way.
 * - The old inner table (lamp.raised at 55 %) is now the LAMP POOL: one flat ellipse centred on the
 *   circle, radii (rx − 30, ry − 50).
 *   Clocktower (flavor 'botc'): CLOCKTOWER.pool #1C1238, rim 1px brass .35; lights down → poolNight #140C2A, rim brass .25.
 *   Every other lamp: lamp.pool + POOL_RIM (chalk .09); lights down → lamp.nightPool + NIGHT_POOL_RIM (chalk .07).
 *   With the lights down the pool closes round your seat (140 × 104 at the bottom seat).
 * - Motion: the pool carries --pg-from-x/y/w/h (centre box) and --pg-to-x/y/w/h (your-seat box) plus
 *   --pg-pool / --pg-pool-night, so `poolClassName="pg-pool-to-seat"` (nightfall, #2), "pg-dawn-pool" (#6)
 *   or "pg-pool-dim" (#24) run from motion.css without more wiring.
 */
export function SeatingOval({
  seats, center, tokenSize, poolAt, poolClassName, line,
}: {
  seats: { id: string; node: ReactNode | ((seat: SeatRender) => ReactNode) }[]
  center?: ReactNode
  /** Override the token size (default: seatTokenSize(seats.length)). */
  tokenSize?: number
  /** Where the pool sits. Default: 'seat' when the lights are down, else 'centre'. */
  poolAt?: 'centre' | 'seat'
  /** Motion class for the pool (see above). */
  poolClassName?: string
  /** #8: a dashed Chalk line from one seat to another (the nominator to the nominee), drawn in once per key.
   *  `fade`: the vote didn't get enough (#10), so the line fades out. */
  line?: { key: string; from: string; to: string; fade?: boolean }
}) {
  const { lamp, lightsDown } = useGameTheme()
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

  const g = ovalGeometry(size.w, size.h, seats.length, tokenSize != null ? { tokenSize } : {})
  const S = g.tokenSize
  const pos = size.w > 0 ? ovalSeatPositions(seats.length, g) : []

  // CV3 is on for the Clocktower lamp (display 'cinzel'; switched on with the Clocktower step)
  const clocktower = lamp.display === 'cinzel'
  const pool = clocktower ? CLOCKTOWER.pool : lamp.pool
  const poolNight = clocktower ? CLOCKTOWER.poolNight : lamp.nightPool
  const at = poolAt ?? (lightsDown ? 'seat' : 'centre')
  const centreBox = { x: g.cx - g.poolRx, y: g.cy - g.poolRy, w: g.poolRx * 2, h: g.poolRy * 2 }
  const seatBox = {
    x: g.cx - SEAT_POOL.w / 2, y: g.cy + g.ry + SEAT_POOL.dy - SEAT_POOL.h / 2, w: SEAT_POOL.w, h: SEAT_POOL.h,
  }
  const box = at === 'seat' ? seatBox : centreBox
  const rim = lightsDown
    ? (clocktower ? '0 0 0 1px rgba(194,163,94,.25)' : NIGHT_POOL_RIM)
    : (clocktower ? `0 0 0 1px ${CLOCKTOWER.brassA}` : POOL_RIM)
  const poolVars = {
    '--pg-from-x': `${centreBox.x}px`, '--pg-from-y': `${centreBox.y}px`,
    '--pg-from-w': `${centreBox.w}px`, '--pg-from-h': `${centreBox.h}px`,
    '--pg-to-x': `${seatBox.x}px`, '--pg-to-y': `${seatBox.y}px`,
    '--pg-to-w': `${seatBox.w}px`, '--pg-to-h': `${seatBox.h}px`,
    '--pg-pool': pool, '--pg-pool-night': poolNight,
    '--pg-sliver-y': `${seatBox.y + seatBox.h / 2 - 6}px`,
  } as CSSProperties
  // The nomination line: a quadratic from seat to seat, its control point 35% of the way from the chord's
  // midpoint to the centre (S11). The visible path is dashed; a solid twin in a mask draws it in.
  const fromI = line ? seats.findIndex(s => s.id === line.from) : -1
  const toI = line ? seats.findIndex(s => s.id === line.to) : -1
  let lineD: string | null = null
  if (line && fromI >= 0 && toI >= 0 && pos[fromI] && pos[toI]) {
    const a = pos[fromI], b = pos[toI]
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
    const qx = mx + (g.cx - mx) * 0.35, qy = my + (g.cy - my) * 0.35
    lineD = `M${a.x} ${a.y} Q${qx} ${qy} ${b.x} ${b.y}`
  }
  const maskId = `pg-nom-${line?.key ?? 'none'}`.replace(/[^a-zA-Z0-9_-]/g, '')

  return (
    <div ref={ref} style={{ position: 'relative', flex: 1, minHeight: 280, width: '100%' }}>
      {size.w > 0 && (
        <>
          <div aria-hidden className={poolClassName} style={{
            ...poolVars,
            position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h,
            borderRadius: '50%', background: lightsDown ? poolNight : pool, boxShadow: rim, pointerEvents: 'none',
          }} />
          {lineD && line && (
            <svg key={line.key} aria-hidden width={size.w} height={size.h} className={line.fade ? 'pg-resolve-fail' : undefined}
              style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', overflow: 'visible' }}>
              <defs>
                <mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={size.w} height={size.h}>
                  <path className="pg-nominate-line" pathLength={100} d={lineD} stroke="#fff" strokeWidth={6} fill="none" strokeLinecap="round" />
                </mask>
              </defs>
              <path d={lineD} mask={`url(#${maskId})`} stroke="rgba(243,240,231,.7)" strokeWidth={2} strokeDasharray="4 4" fill="none" strokeLinecap="round" />
            </svg>
          )}
          {center && (
            <div style={{ position: 'absolute', left: g.cx, top: g.cy, transform: 'translate(-50%, -50%)' }}>{center}</div>
          )}
          {seats.map((s, i) => (
            <div key={s.id} style={{
              position: 'absolute', left: pos[i].x, top: pos[i].y, minWidth: 44,
              display: 'flex', justifyContent: 'center',
              transform: `translate(-50%, -${S / 2}px)`,
            }}>
              {typeof s.node === 'function'
                ? s.node({ tokenSize: S, labelWidth: g.labelWidth, labelGap: g.labelGap, index: i })
                : s.node}
            </div>
          ))}
        </>
      )}
    </div>
  )
}
