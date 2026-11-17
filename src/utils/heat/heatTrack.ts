// Heat: where a car is on the track. `dist` counts spaces from the start line (the grid is dist <= 0, on the last spaces of the
// lap), so lapped cars still occupy spaces. A corner `at` is crossed when from < k*N + at <= to.
import type { HeatCorner, HeatTrack } from '../../types/heatData'

/** Heat a corner costs at this Speed (Overheat adds 1 once the limit is exceeded). */
export const cornerHeat = (c: Pick<HeatCorner, 'limit' | 'overheat'>, speed: number, adj = 0) => (speed > c.limit + adj ? speed - c.limit - adj + (c.overheat ? 1 : 0) : 0)

export const mod = (a: number, n: number) => ((a % n) + n) % n
/** Space 1..N on the lap (space N is the last before the finish line; the grid is the spaces before it). */
export const spaceOf = (t: HeatTrack, dist: number) => mod(dist - 1, t.spaces) + 1
/** Lap 1.. once past the line; 0 on the grid. */
export const lapOf = (t: HeatTrack, dist: number) => Math.floor((dist - 1) / t.spaces) + 1
/** A car has finished once its dist is past this (it has crossed the line after the last lap). */
export const finishDist = (t: HeatTrack) => t.laps * t.spaces + 1

/** Corners whose line is crossed moving from `from` to `to`, in the order crossed. */
export function cornersCrossed(t: HeatTrack, from: number, to: number): { corner: HeatCorner; index: number }[] {
  const out: { corner: HeatCorner; index: number }[] = []
  if (to <= from) return out
  const first = Math.floor(from / t.spaces)
  const last = Math.floor(to / t.spaces)
  for (let lap = first; lap <= last; lap++) {
    t.corners.forEach((corner, index) => {
      const pos = lap * t.spaces + corner.at
      if (pos > from && pos <= to) out.push({ corner, index })
    })
  }
  return out
}

/** The next corner ahead of `dist` and how many spaces away its line is. */
export function nextCorner(t: HeatTrack, dist: number): { corner: HeatCorner; index: number; away: number } {
  const here = mod(dist, t.spaces)
  const lapBase = dist - here
  for (let i = 0; i < t.corners.length; i++) {
    const pos = lapBase + t.corners[i].at
    if (pos > dist) return { corner: t.corners[i], index: i, away: pos - dist }
  }
  return { corner: t.corners[0], index: 0, away: lapBase + t.spaces + t.corners[0].at - dist }
}

/** Data sanity: ascending corners inside the lap, positive limits. Used by the data test. */
export function trackProblems(t: HeatTrack): string[] {
  const bad: string[] = []
  if (t.corners.length === 0) bad.push('no corners')
  t.corners.forEach((c, i) => {
    if (c.at <= 0 || c.at >= t.spaces) bad.push(`corner ${i} outside the lap`)
    if (i > 0 && c.at <= t.corners[i - 1].at) bad.push(`corner ${i} not ascending`)
    if (c.limit < 1) bad.push(`corner ${i} limit`)
  })
  if (t.path.length < 3) bad.push('path too short')
  return bad
}
