// Tend "Valley Road" (decision 377): the valley's geometry as pure data. Six stops on the road, how far each of the
// panorama's four layers slides to show a stop, where the sun sits in a round and which season a round is in.
// Drawing lives in src/components/tend/valley/; this file has no React and no DOM.
import type { TendWork } from '../../types/tend'

export type StopId = 'woods' | 'farm' | 'pond' | 'mines' | 'shop' | 'depot'

export interface Stop {
  id: StopId
  /** The road label under the disc. */
  label: string
  /** The panorama's title chip. */
  title: string
  /** The disc colour on the road. */
  color: string
  /** The disc's icon name. */
  icon: 'tree' | 'barn' | 'drop' | 'pick' | 'awning' | 'crate'
}

/** The road, left to right (SPEC.md section 3). */
export const STOPS: readonly Stop[] = [
  { id: 'woods', label: 'Woods', title: 'The Woods', color: '#B98AAE', icon: 'tree' },
  { id: 'farm', label: 'Farm', title: 'Homestead', color: '#6BBF4A', icon: 'barn' },
  { id: 'pond', label: 'Pond', title: 'The Pond', color: '#5EB5DC', icon: 'drop' },
  { id: 'mines', label: 'Mines', title: 'The Mines', color: '#F2B84B', icon: 'pick' },
  { id: 'shop', label: 'Shop', title: 'Commissary', color: '#E5524E', icon: 'awning' },
  { id: 'depot', label: 'Depot', title: 'Zenith Depot', color: '#B58BE8', icon: 'crate' },
]

export const stopIndex = (id: StopId): number => Math.max(0, STOPS.findIndex((s) => s.id === id))

/** Where a running task is done: Tend at the farm, Chop in the woods, Mine in the mines, Fish at the pond. No task: the farm. */
export function stopForWork(work: Pick<TendWork, 'task'> | null | undefined): StopId {
  switch (work?.task) {
    case 'chop': return 'woods'
    case 'mine': return 'mines'
    case 'fish': return 'pond'
    default: return 'farm'
  }
}

/** The four layers' parallax factors, far to front: a layer moves this share of a stop's width per stop. */
export const LAYER_FACTORS = [0.15, 0.4, 1, 1.3] as const
/** A stop's width on the near layer, in design px (390-wide phone). */
export const STOP_STEP = 150

/** How far (px, negative is left) a layer slides to show a stop: stop index × factor × step. */
export function layerOffset(stop: StopId | number, factor: number, step: number = STOP_STEP): number {
  const i = typeof stop === 'number' ? stop : stopIndex(stop)
  const v = Math.round(-i * factor * step * 100) / 100
  return v === 0 ? 0 : v // no -0
}

export type Season = 1 | 2 | 3

/** Seasons: rounds 1-5, 6-9, 10-12 (season scoring is at the start of rounds 6 and 10). */
export function seasonFor(round: number): Season {
  return round < 6 ? 1 : round < 10 ? 2 : 3
}

export interface Sun {
  /** How far through the game, 0 at round 1 and 1 at round 12. */
  p: number
  /** The sun's centre in the panorama's 390 × 156 design box. */
  cx: number
  cy: number
  /** Landmark shadows: how far (design px) they lean along the ground, away from the sun. Negative leans left. */
  shadowDx: number
  /** How long they reach (design px): long at sunrise and sunset, short at noon. */
  shadowLen: number
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** The sun crosses the sky over the twelve rounds (motion.html `setSky`): low on the left, high mid-game, low on the right. */
export function sunFor(round: number): Sun {
  const p = Math.max(0, Math.min(1, (round - 1) / 11))
  const lift = Math.sin(Math.PI * p)
  const cx = 50 + 300 * p
  const cy = 118 - 95 * lift
  const shadowLen = 6 + 16 * (1 - lift)
  const shadowDx = ((195 - cx) / 150) * shadowLen
  return { p: r1(p * 1000) / 1000, cx: r1(cx), cy: r1(cy), shadowDx: r1(shadowDx) || 0, shadowLen: r1(shadowLen) }
}

/** The panorama's height: 150 / 132 / 96 at 430 / 390 / 375 wide, a 56 px strip on short phones (under 700 tall). */
export function panoHeight(w: number, h: number): number {
  if (h < 700) return 56
  return w >= 420 ? 150 : w >= 385 ? 132 : 96
}
