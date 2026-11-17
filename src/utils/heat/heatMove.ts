// Heat: cars on the track. A space has two spots: 0 on the race line (ahead) and 1 beside it. Cars never block passing; a
// car that would end in a full space is put in the first space behind it with a free spot. A lapped car still fills its
// spot, so spaces are compared round the lap (spaceOf) while the race order uses `dist`. Pure. docs/games/heat-rules.md
import type { HeatTrack } from '../../types/heatData'
import { finishDist, spaceOf } from './heatTrack'

export interface CarPos { id: string; dist: number; lane: number }
export interface Spot { dist: number; lane: number }

/** The free spot in the space at `dist` for car `id` (the race line first), or null when both are taken by other cars. */
export function freeLane(t: HeatTrack, cars: CarPos[], id: string, dist: number): number | null {
  const space = spaceOf(t, dist)
  let zero = false, one = false
  for (const c of cars) {
    if (c.id === id || spaceOf(t, c.dist) !== space) continue
    if (c.lane === 0) zero = true
    else one = true
  }
  return !zero ? 0 : !one ? 1 : null
}

/** Where car `id` ends a move from `from` towards `target`: the target space, or the first space behind it with a free
 *  spot. A car that can't get anywhere stays in its own spot. */
export function landing(t: HeatTrack, cars: CarPos[], id: string, from: number, target: number): Spot {
  for (let d = target; d > from; d--) {
    const lane = freeLane(t, cars, id, d)
    if (lane !== null) return { dist: d, lane }
  }
  return { dist: from, lane: cars.find((c) => c.id === id)?.lane ?? freeLane(t, cars, id, from) ?? 0 }
}

/** A spin out: the first space with a free spot before the corner line at `cornerPos`. */
export function spinLanding(t: HeatTrack, cars: CarPos[], id: string, cornerPos: number): Spot {
  for (let d = cornerPos - 1; d > cornerPos - 1 - t.spaces; d--) {
    const lane = freeLane(t, cars, id, d)
    if (lane !== null) return { dist: d, lane }
  }
  return { dist: cornerPos - 1, lane: 0 }
}

/** Leader first: further round the race, then the race-line spot when side by side. */
export function raceOrder<T extends CarPos>(cars: T[]): T[] {
  return [...cars].sort((a, b) => b.dist - a.dist || a.lane - b.lane)
}

/** Slipstream (step 6): the car is beside another car or directly behind one, has not crossed the finish line and the
 *  two spaces would not take it over the line. */
export function canSlipstream(t: HeatTrack, cars: CarPos[], id: string): boolean {
  const me = cars.find((c) => c.id === id)
  if (!me || me.dist + 2 >= finishDist(t)) return false
  const here = spaceOf(t, me.dist), ahead = spaceOf(t, me.dist + 1)
  return cars.some((c) => c.id !== id && (spaceOf(t, c.dist) === here || spaceOf(t, c.dist) === ahead))
}

export interface CornerLine { index: number; pos: number; limit: number; overheat: boolean }

/** The corner lines crossed going from `from` to `to`, first crossed first. Corners past the finish line don't count. */
export function cornerLines(t: HeatTrack, from: number, to: number): CornerLine[] {
  const out: CornerLine[] = []
  if (to <= from) return out
  const end = finishDist(t)
  for (let lap = Math.max(0, Math.floor(from / t.spaces)); lap <= Math.floor(to / t.spaces); lap++) {
    for (let index = 0; index < t.corners.length; index++) {
      const pos = lap * t.spaces + t.corners[index].at
      if (pos > from && pos <= to && pos < end) out.push({ index, pos, limit: t.corners[index].limit, overheat: !!t.corners[index].overheat })
    }
  }
  return out
}

export interface CornerResult {
  /** Heat paid in all (when the car spins, everything it had) */
  paid: number
  /** Heat left in the engine */
  engine: number
  /** the corner the car could not pay for */
  spun: CornerLine | null
  /** each corner paid for, in order */
  hits: { index: number; paid: number }[]
}

/** Check Corner (step 7): for each line crossed, Heat equal to the Speed over its limit (`adj`: the played upgrades' change to every limit); a car that can't pay pays what it
 *  has and spins out at that corner (later corners are not checked: it never reached them). */
export function checkCorners(t: HeatTrack, from: number, to: number, speed: number, engine: number, adj = 0): CornerResult {
  let left = engine, paid = 0
  const hits: { index: number; paid: number }[] = []
  for (const line of cornerLines(t, from, to)) {
    const gap = speed - (line.limit + adj)
    if (gap <= 0) continue
    const over = gap + (line.overheat ? 1 : 0)
    if (over > left) return { paid: paid + left, engine: 0, spun: line, hits }
    left -= over
    paid += over
    hits.push({ index: line.index, paid: over })
  }
  return { paid, engine: left, spun: null, hits }
}
