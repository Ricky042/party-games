// Heat: the geometry of a car driving along the road. Pure: given the track's centreline (`at`) it returns the keyframes of a
// car's travel (position, heading, speed easing: accelerate, cruise, brake) and of the camera that follows it, to be played
// as one Web Animation each (transform only, no React renders per frame). A spin out is the same path with a skid in the middle.
// docs/games/heat.md ("Animations")

import { createContext } from 'react'

export interface PathPoint { x: number; y: number; a: number }
export type PathAt = (frac: number) => PathPoint

export interface DriveJob {
  key: number
  pid: string
  kind: 'move' | 'spin'
  /** where the car starts and ends (spaces from the line and lane); a spin starts and skids at the corner line, then slides to `to` */
  from: number
  fromLane: number
  to: number
  toLane: number
  ms: number
  slip: boolean
  /** a car in a hurry does not take the camera along: short hops and reduced motion */
  cam: boolean
}

export interface Frames { car: Keyframe[]; cam: Keyframe[] }

/** Time (0..1) to progress (0..1) for a leg: 'trap' accelerates, cruises and brakes; 'out' brakes hard from speed; 'inout' is a gentle there-and-back. */
export function ease(shape: 'trap' | 'out' | 'inout', tau: number): number {
  const t = Math.min(1, Math.max(0, tau))
  if (shape === 'out') return 1 - (1 - t) * (1 - t)
  if (shape === 'inout') return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)
  const ta = 0.25, td = 0.3
  const v = 1 / (1 - (ta + td) / 2)
  if (t < ta) return (v * t * t) / (2 * ta)
  if (t < 1 - td) return (v * ta) / 2 + v * (t - ta)
  const rem = 1 - t
  return 1 - (v * rem * rem) / (2 * td)
}

/** Milliseconds for a drive of `spaces` spaces: longer for longer moves, never tedious. */
export const driveMs = (spaces: number) => Math.round(Math.min(3400, Math.max(900, 650 + 380 * Math.abs(spaces))))
export const SPIN_MS = 2600

const laneOff = (l: number) => 0.18 - 0.3 * l
const laneX = (l: number) => -2.3 + 4.6 * l
const sOf = (dist: number, n: number) => (((dist - 1) % n) + n) % n + 1

interface Env { at: PathAt; n: number; ox: number; oy: number; sx: number; sy: number; w: number; h: number }

/** The car's pose at `s` spaces (continuous) in `lane` (continuous 0..1): where it is in map pixels and its heading in degrees (before unwrapping). */
function pose(env: Env, s: number, lane: number) {
  const q = env.at((s - 0.5 + laneOff(lane)) / env.n)
  const lx = laneX(lane)
  const x = q.x - Math.sin(q.a) * lx, y = q.y + Math.cos(q.a) * lx
  return { x, y, deg: (q.a * 180) / Math.PI + 90 }
}

interface Leg { s0: number; s1: number; l0: number; l1: number; shape: 'trap' | 'out' | 'inout'; weight: number; d0: number; d1: number; k0: number; k1: number }

/**
 * Keyframes for a drive. `view` is the map's viewBox origin, `scale` the pixels per map unit, `box` the map size in pixels.
 * Camera: eases in to `zoom`, keeps the car in the middle (clamped so the map always fills its frame) and eases back out.
 */
export function driveFrames(at: PathAt, n: number, job: Pick<DriveJob, 'kind' | 'from' | 'fromLane' | 'to' | 'toLane' | 'cam'> & { corner?: number }, view: { x: number; y: number }, scale: number, box: { w: number; h: number }, zoom = 1.4, cover = 0): Frames {
  const env: Env = { at, n, ox: view.x, oy: view.y, sx: scale, sy: scale, w: box.w, h: box.h }
  const legs: Leg[] = []
  const sFrom = sOf(job.from, n)
  if (job.kind === 'move') {
    legs.push({ s0: sFrom, s1: sFrom + (job.to - job.from), l0: job.fromLane, l1: job.toLane, shape: 'trap', weight: 1, d0: 0, d1: 0, k0: 0, k1: 0 })
  } else {
    // a spin out: the car reaches the corner line, loses the road in a skid (it spins as it slides off to the side), sits there a beat, then slides back to the landing space
    const c = job.corner ?? job.from
    const sc = sOf(c, n)
    legs.push({ s0: sc, s1: sc + 0.45, l0: job.fromLane, l1: job.fromLane, shape: 'out', weight: 0.4, d0: 0, d1: 600, k0: 0, k1: 4.2 })
    legs.push({ s0: sc + 0.45, s1: sc + 0.45, l0: job.fromLane, l1: job.fromLane, shape: 'inout', weight: 0.1, d0: 600, d1: 600, k0: 4.2, k1: 4.2 })
    legs.push({ s0: sc + 0.45, s1: sc - (c - job.to), l0: job.fromLane, l1: job.toLane, shape: 'inout', weight: 0.5, d0: 600, d1: 720, k0: 4.2, k1: 0 })
  }
  const total = legs.reduce((a, l) => a + l.weight, 0)
  const car: Keyframe[] = [], cam: Keyframe[] = []
  let prevDeg: number | null = null
  let spent = 0
  const push = (offset: number, s: number, lane: number, extraDeg: number, side: number, ramp: number) => {
    const p = pose(env, s, lane)
    // keep the heading continuous (no 359 to 1 spin when the path turns through north)
    let deg = p.deg + extraDeg
    if (prevDeg !== null) while (Math.abs(deg - prevDeg) > 180) deg += deg < prevDeg ? 360 : -360
    prevDeg = deg
    // a skid slides the car sideways (along the road's normal) as it spins
    const nx = -Math.sin((p.deg - 90) * Math.PI / 180), ny = Math.cos((p.deg - 90) * Math.PI / 180)
    const x = p.x + nx * side, y = p.y + ny * side
    car.push({ offset, transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${deg.toFixed(1)}deg)` })
    // camera: the car's pixel in the map, centred, clamped; `ramp` blends from no camera (0) to the full follow (1)
    const z = 1 + (zoom - 1) * ramp
    const px = (x - env.ox) * env.sx, py = (y - env.oy) * env.sy
    const tx = Math.min(0, Math.max(env.w - z * env.w, env.w / 2 - z * px))
    // `cover`: pixels at the foot of the map that a note card hides; the car is kept above them and the map may slide up by that much
    const ty = Math.min(0, Math.max(env.h - z * env.h - cover * ramp, (env.h - cover * ramp) / 2 - z * py))
    cam.push({ offset, transform: `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${z.toFixed(3)})` })
  }
  const rampAt = (o: number) => (job.cam ? Math.min(1, o / 0.14, (1 - o) / 0.18) : 0)
  for (const leg of legs) {
    const span = Math.abs(leg.s1 - leg.s0)
    const k = leg.d1 !== leg.d0 ? 24 : Math.max(6, Math.min(70, Math.round(span * 6) + 6))
    for (let i = 0; i <= k; i++) {
      if (i === 0 && car.length) continue
      const tau = i / k
      const o = (spent + leg.weight * tau) / total
      const pr = ease(leg.shape, tau)
      const s = leg.s0 + (leg.s1 - leg.s0) * pr
      const lane = leg.l0 + (leg.l1 - leg.l0) * pr
      const spinDeg = leg.d0 + (leg.d1 - leg.d0) * pr
      const side = leg.k0 + (leg.k1 - leg.k0) * pr
      push(Math.min(1, o), s, lane, spinDeg, side, Math.max(0, rampAt(o)))
    }
    spent += leg.weight
  }
  car[0].offset = 0
  car[car.length - 1].offset = 1
  cam[0].offset = 0
  cam[cam.length - 1].offset = 1
  return { car, cam }
}

/** What the map should be showing right now (set by the director in HeatGameScreen; empty in the labs): the car that is driving and cars held where they were. */
export interface FxView { job: DriveJob | null; hold: Record<string, { dist: number; lane: number }>; spinAt?: number }
export const NO_FX: FxView = { job: null, hold: {} }
export const FxViewCtx = createContext<FxView>(NO_FX)

/** The motion lab's slow-motion factor (1 normally; the lab sets window.__heatSpeed and slows the CSS and Web Animations itself). */
export const fxSpeed = (): number => (typeof window !== 'undefined' && (window as unknown as { __heatSpeed?: number }).__heatSpeed) || 1
