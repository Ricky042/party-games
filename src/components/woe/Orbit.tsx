import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { WOE_TRACK_LENGTH } from '../../types/whatOnEarth'
import type { WOEGameState, WOETeamId } from '../../types/whatOnEarth'
import { C, chalkA } from '../../design/tokens'
import { hexA } from '../../design/utils'
import { useGameTheme } from '../../design/theme'


export const TEAM_COLOR: Record<WOETeamId, string> = { A: C.teamGreen, B: C.teamBlue }

/** Team flag: a circle for Green (A), a square for Blue (B) — never colour alone. */
export function TeamFlag({ team, size = 14 }: { team: WOETeamId; size?: number }) {
  return <span aria-hidden style={{ display: 'inline-block', width: size, height: size, flex: 'none', borderRadius: team === 'A' ? '50%' : 2, background: TEAM_COLOR[team] }} />
}

const STEP_MS = 500 // #16: a step along the orbit (--pg-dur-orbit-step)

function prefersReducedMotion(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

/**
 * #16: a team's position, animated along the ring. When the target changes, the value travels from
 * the old space to the new one over 500 ms (ease-out), so the marker follows the arc rather than
 * cutting across it. Reduced motion jumps straight there.
 */
function useTrackPosition(target: number): number {
  const [value, setValue] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    const a = from.current
    if (a === target || prefersReducedMotion()) { from.current = target; setValue(target); return }
    const start = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / STEP_MS)
      const eased = 1 - Math.pow(1 - k, 3)
      setValue(a + (target - a) * eased)
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); from.current = target }
  }, [target])
  return value
}

/** An arc on the ring from the start (12 o'clock) to `spaces` along it. */
function arcPath(c: number, r: number, spaces: number): string {
  const f = Math.max(0, Math.min(1, spaces / WOE_TRACK_LENGTH))
  if (f <= 0) return ''
  const a0 = -Math.PI / 2
  const a1 = a0 + f * 2 * Math.PI
  const x0 = c + r * Math.cos(a0), y0 = c + r * Math.sin(a0)
  const x1 = c + r * Math.cos(a1), y1 = c + r * Math.sin(a1)
  return `M${x0} ${y0} A${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${x1} ${y1}`
}

/**
 * The orbit score track: 16 spaces round a ring (a bigger marker starts each quadrant), with
 * each team's marker on its space — Green a circle, Blue a square. Each team's progress is a thin
 * line in its colour behind its marker (Green just outside the ring, Blue just inside). A marker
 * travels along the ring when its team scores (#16), and when a team goes all the way round its
 * line closes the circle and a planet in its colour fills the centre.
 * `positions` overrides the teams' positions (the recap animates one team's marker); `center` goes
 * in the middle.
 */
export function Orbit({ gs, size = 250, positions, center }: {
  gs: WOEGameState
  size?: number
  positions?: Partial<Record<WOETeamId, number>>
  center?: ReactNode
}) {
  const { lamp, lightsDown } = useGameTheme()
  const teams = gs.teams!
  const big = size >= 120
  const c = size / 2
  const R = c - (big ? 22 : 9)
  const dotR = big ? 5 : 1.8
  const quadR = big ? 7 : 2.8
  const table = lightsDown ? lamp.night : lamp.table
  const at = (i: number) => {
    const a = (-90 + i * (360 / WOE_TRACK_LENGTH)) * Math.PI / 180
    return { x: c + R * Math.cos(a), y: c + R * Math.sin(a) }
  }
  const targetOf = (t: WOETeamId) => Math.min(positions?.[t] ?? teams[t].position, WOE_TRACK_LENGTH)
  const posA = useTrackPosition(targetOf('A'))
  const posB = useTrackPosition(targetOf('B'))
  const a = at(posA)
  const b = at(posB)
  const markA = big ? 9.5 : 4
  const markB = big ? 18 : 8
  // When both teams share a space, nudge the markers apart so both stay visible.
  const same = Math.round(posA) % WOE_TRACK_LENGTH === Math.round(posB) % WOE_TRACK_LENGTH
  const nudge = same ? (big ? 7 : 3) : 0
  // Progress lines: Green just outside the ring, Blue just inside, so they never overlap
  const lineW = big ? 3 : 1.5
  const off = big ? 6 : 3
  const doneA = targetOf('A') >= WOE_TRACK_LENGTH
  const doneB = targetOf('B') >= WOE_TRACK_LENGTH
  const winner: WOETeamId | null = doneA ? 'A' : doneB ? 'B' : null

  return (
    <div data-woe="orbit" style={{ position: 'relative', width: size, height: size, flex: 'none' }}
      role="img" aria-label={`Green team on ${teams.A.position} of ${WOE_TRACK_LENGTH}, Blue team on ${teams.B.position} of ${WOE_TRACK_LENGTH}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        {/* the planet: fills in the winning team's colour once they've gone all the way round */}
        {winner && (
          <circle className="pg-orbit-planet" cx={c} cy={c} r={R * 0.42} fill={hexA(TEAM_COLOR[winner], 0.28)}
            stroke={TEAM_COLOR[winner]} strokeWidth={big ? 1.5 : 1} />
        )}
        <circle cx={c} cy={c} r={R} fill="none" stroke={chalkA(0.12)} strokeWidth={2} />
        {/* progress: a line grows behind each marker; a finished team's line closes the circle */}
        {doneA
          ? <circle className="pg-orbit-close" pathLength={100} cx={c} cy={c} r={R + off} fill="none" stroke={TEAM_COLOR.A} strokeWidth={lineW} transform={`rotate(-90 ${c} ${c})`} />
          : posA > 0 && <path d={arcPath(c, R + off, posA)} fill="none" stroke={hexA(TEAM_COLOR.A, 0.7)} strokeWidth={lineW} strokeLinecap="round" />}
        {doneB
          ? <circle className="pg-orbit-close" pathLength={100} cx={c} cy={c} r={R - off} fill="none" stroke={TEAM_COLOR.B} strokeWidth={lineW} transform={`rotate(-90 ${c} ${c})`} />
          : posB > 0 && <path d={arcPath(c, R - off, posB)} fill="none" stroke={hexA(TEAM_COLOR.B, 0.7)} strokeWidth={lineW} strokeLinecap="round" />}
        {Array.from({ length: WOE_TRACK_LENGTH }, (_, i) => {
          const p = at(i)
          const quad = i % 4 === 0
          return <circle key={i} cx={p.x} cy={p.y} r={quad ? quadR : dotR} fill={lamp.raised} stroke={chalkA(quad ? 0.45 : 0.25)} strokeWidth={big ? 1.5 : 1} />
        })}
        <rect x={b.x - markB / 2 + nudge} y={b.y - markB / 2} width={markB} height={markB} rx={2} fill={C.teamBlue} stroke={table} strokeWidth={big ? 2.5 : 1.5} />
        <circle cx={a.x - nudge} cy={a.y} r={markA} fill={C.teamGreen} stroke={table} strokeWidth={big ? 2.5 : 1.5} />
      </svg>
      {center && <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>{center}</div>}
    </div>
  )
}
