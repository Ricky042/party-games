import type { ReactNode } from 'react'
import { WOE_TRACK_LENGTH } from '../../types/whatOnEarth'
import type { WOEGameState, WOETeamId } from '../../types/whatOnEarth'
import { C, chalkA } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'

export const TEAM_COLOR: Record<WOETeamId, string> = { A: C.teamGreen, B: C.teamBlue }

/** Team flag: a circle for Green (A), a square for Blue (B) — never colour alone. */
export function TeamFlag({ team, size = 14 }: { team: WOETeamId; size?: number }) {
  return <span aria-hidden style={{ display: 'inline-block', width: size, height: size, flex: 'none', borderRadius: team === 'A' ? '50%' : 2, background: TEAM_COLOR[team] }} />
}

/**
 * The orbit score track: 16 spaces round a ring (a bigger marker starts each quadrant), with
 * each team's marker on its space — Green a circle, Blue a square. Positions past the finish
 * sit back on the start space. `positions` overrides the teams' positions (the recap animates
 * one team's marker); `center` goes in the middle.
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
    const a = (-90 + (i % WOE_TRACK_LENGTH) * (360 / WOE_TRACK_LENGTH)) * Math.PI / 180
    return { x: c + R * Math.cos(a), y: c + R * Math.sin(a) }
  }
  const spaceOf = (t: WOETeamId) => Math.min(positions?.[t] ?? teams[t].position, WOE_TRACK_LENGTH) % WOE_TRACK_LENGTH
  const a = at(spaceOf('A'))
  const b = at(spaceOf('B'))
  const markA = big ? 9.5 : 4
  const markB = big ? 18 : 8
  // When both teams share a space, nudge the markers apart so both stay visible.
  const same = spaceOf('A') === spaceOf('B')
  const nudge = same ? (big ? 7 : 3) : 0

  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}
      role="img" aria-label={`Green team on ${teams.A.position} of ${WOE_TRACK_LENGTH}, Blue team on ${teams.B.position} of ${WOE_TRACK_LENGTH}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={c} cy={c} r={R} fill="none" stroke={chalkA(0.12)} strokeWidth={2} />
        {Array.from({ length: WOE_TRACK_LENGTH }, (_, i) => {
          const p = at(i)
          const quad = i % 4 === 0
          return <circle key={i} cx={p.x} cy={p.y} r={quad ? quadR : dotR} fill={lamp.raised} stroke={chalkA(quad ? 0.45 : 0.25)} strokeWidth={big ? 1.5 : 1} />
        })}
        <rect className="pg-orbit-marker" x={b.x - markB / 2 + nudge} y={b.y - markB / 2} width={markB} height={markB} rx={2} fill={C.teamBlue} stroke={table} strokeWidth={big ? 2.5 : 1.5} />
        <circle className="pg-orbit-marker" cx={a.x - nudge} cy={a.y} r={markA} fill={C.teamGreen} stroke={table} strokeWidth={big ? 2.5 : 1.5} />
      </svg>
      {center && <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>{center}</div>}
    </div>
  )
}
