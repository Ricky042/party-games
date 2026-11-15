// Tend "Valley Road" (decision 377): the valley's geometry as pure data. Six stops on the road, how far each of the
// panorama's four layers slides to show a stop, where the sun sits in a round and which season a round is in.
// Drawing lives in src/components/tend/valley/; this file has no React and no DOM. stopBadges reads the sheet and the
// hand with the engine to mark the road.
import type { TendSheet, TendWork } from '../../types/tend'
import type { TendCostArea } from '../../types/tendData'
import { CARGO_AREAS, FARM_AREAS } from '../../data/tend/sheets'
import { TEND_ITEM_BY_ID } from '../../data/tend/items'
import { areaMarks, spendOn } from './tendAreas'
import { payment } from './tendCross'
import { legalPlacements } from './tendShapes'
import { decodeManifest } from './tendSheet'
import type { TendPlay } from './tendTask'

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

// ---------------------------------------------------------------- road badges

export interface StopBadge {
  /**
   * How many things a good in hand (not a coin) can do here now: lines it can pay at the Shop; goods that fit the
   * manifest and order lines it can pay at the Depot. Coins pay a box on nearly every line, so counting them made a
   * constant "9+"; lines only coins can pay show as `coinOnly` (a plain dot) instead.
   */
  count: number
  /** Some line here can be paid with a coin in hand, and no other good counts. */
  coinOnly: boolean
  /** The running task is done at this stop. */
  task: boolean
}

/** The road badge's text: the count (9 at most, then "9+"), a dot ('') for coin-only, null for nothing. */
export function badgeText(b: Pick<StopBadge, 'count' | 'coinOnly'>): string | null {
  if (b.count > 0) return b.count > 9 ? '9+' : String(b.count)
  return b.coinOnly ? '' : null
}

/**
 * Lines of these areas that a good in hand can pay a box of right now (the same test as crossing a box: the good, a
 * wild, or a cross token), split into lines a non-coin good can pay and lines only a coin can.
 */
function payableLines(sheet: TendSheet, tray: string[], areas: readonly TendCostArea[]): { goods: number; coins: number } {
  let goods = 0, coins = 0
  for (const area of areas) {
    const marks = areaMarks(sheet, area)
    let start = 0
    area.lines.forEach((line, li) => {
      let byGood = false, byCoin = false
      line.slots.forEach((good, i) => {
        if (marks[start + i] !== '0' || (byGood && byCoin)) return
        const pay = payment(tray, area, good)
        if (!pay) return
        if (!(spendOn(sheet, area.id, li, good) ?? (pay.kind === 'wild' ? spendOn(sheet, area.id, li, 'wild') : null))) return
        if (good === 'coin' && pay.kind === 'good') byCoin = true
        else byGood = true
      })
      if (byGood) goods++
      else if (byCoin) coins++
      start += line.slots.length
    })
  }
  return { goods, coins }
}

/** Goods in hand that fit somewhere on the cargo manifest now (wood has no shape). */
function placeableGoods(sheet: TendSheet, tray: string[]): number {
  const manifest = decodeManifest(sheet.manifest)
  const fits = new Map<string, boolean>()
  let n = 0
  for (const g of tray) {
    if (!fits.has(g)) {
      const item = TEND_ITEM_BY_ID[g]
      fits.set(g, !!item?.shape && item.family !== 'wood' && legalPlacements(manifest, item.shape, item.family).length > 0)
    }
    if (fits.get(g)) n++
  }
  return n
}

/** What the road marks on each stop: a red count where something can be paid or placed, and where the running task is. */
export function stopBadges(play: Pick<TendPlay, 'sheet' | 'tray' | 'work'>): Record<StopId, StopBadge> {
  const { sheet, tray, work } = play
  const out = Object.fromEntries(STOPS.map((s) => [s.id, { count: 0, coinOnly: false, task: false }])) as Record<StopId, StopBadge>
  const shop = payableLines(sheet, tray, FARM_AREAS)
  out.shop.count = shop.goods
  out.shop.coinOnly = shop.goods === 0 && shop.coins > 0
  const orders = payableLines(sheet, tray, CARGO_AREAS)
  out.depot.count = placeableGoods(sheet, tray) + orders.goods
  out.depot.coinOnly = out.depot.count === 0 && orders.coins > 0
  if (work) out[stopForWork(work)].task = true
  return out
}

// ---------------------------------------------------------------- golden hour (the ambient loops)

/** The ambient loops' timings (motion.html, approved): clouds drift 44 and 58 s linear, crops sway ±2.5° on a 3.6 s sine, the windmill turns once in 14 s. */
export const AMBIENT = { cloudA: 44_000, cloudB: 58_000, sway: 3_600, swayDeg: 2.5, mill: 14_000 } as const

/**
 * Whether the ambient loops (clouds, sway, the windmill) run: off under reduced motion (no loops at all), paused while
 * the tab is hidden (no work for a phone in a pocket), running otherwise. Nothing in the valley pulses forever.
 */
export function ambientState(reducedMotion: boolean, hidden: boolean): 'off' | 'paused' | 'running' {
  return reducedMotion ? 'off' : hidden ? 'paused' : 'running'
}

/** A crop icon's sway delay (s, negative so it starts mid-swing): neighbours differ, so the field ripples rather than ticks together. */
export function swayDelay(r: number, c: number): number {
  const k = (((r * 7 + c * 3) % 12) + 12) % 12
  return k === 0 ? 0 : -k * (AMBIENT.sway / 12000)
}

/** The panorama's title pill: when the next scoring is (seasons score at the start of rounds 6 and 10, the game after 12). */
export function nextScoring(round: number): string {
  return round < 6 ? 'scores at 6' : round < 10 ? 'scores at 10' : 'scores after 12'
}
