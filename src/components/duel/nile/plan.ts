// The Nile table's geometry and its pure choices (no React): where each region sits for a W × H screen, how big the
// tree's tiles are, and which tab shows. `TablePlan` keeps the old field names, so the motion (duelSequence, TreeRead,
// the lifted card) reads the same rects whichever table is drawn.
import type { Age } from '../../../types/duel'
import type { Inset, TablePlan } from '../Play'
import { AGE_SHAPES, AGE_SPAN, structureLayout } from '../shapes'
import { FRONT_RATIO } from '../Faces'

export type NileTab = 'table' | 'war' | 'science' | 'cities'
export const NILE_TABS: NileTab[] = ['table', 'war', 'science', 'cities']

const NO_INSET: Inset = { top: 0, bottom: 0 }
/** The tab bar's own height (the home indicator's inset is added under it). */
export const TABS_H = 56
export const TABS_H_SHORT = 52

/** The tiles of an Age's tree in a W × H place: as wide as fits (54 at most), a tile 1.2 times its width tall, rows a
 *  `band` apart so each tile shows a strip with its effect. The mockup's `tableL`. */
export function miniDims(age: Age, W: number, H: number, gap = 2) {
  const { cols, rows } = AGE_SPAN[age]
  const mhMax = H / ((rows - 1) / 3.8 + 1)
  const w = Math.max(16, Math.floor(Math.min(54, (W - (cols - 1) * gap) / cols, mhMax / 1.2)))
  const h = Math.round(w * 1.2)
  const band = Math.max(8, Math.min(20, Math.floor((H - h) / (rows - 1))))
  return { w, h, band, width: cols * (w + gap) - gap, height: (rows - 1) * band + h }
}

/** The table's regions: the header, their plate, the tabs' place, your plate, the tab bar. The Table tab's content
 *  (tree, prompt, the front row of large cards) fills the place between the plates. */
/** How many of an Age's rows the tree still needs: the lowest row holding a card still on the table, plus one (at least 1).
 *  `untaken` is the slot indexes still there. Tiles keep their size and place; only the box under the last row goes. */
export function treeRowsLeft(age: Age, untaken: number[]): number {
  let r = 0
  for (const i of untaken) r = Math.max(r, (AGE_SHAPES[age][i]?.row ?? 0) + 1)
  return Math.max(1, r)
}

export function planNileTable(W: number, H: number, inset: Inset = NO_INSET, age: Age = 1, treeRows?: number): TablePlan {
  const t = inset.top
  const short = H - inset.top - inset.bottom < 680
  const g = 16, pg = 8, iw = W - 2 * g
  const ph = short ? 76 : 80
  const tabsH = short ? TABS_H_SHORT : TABS_H
  const bar = { x: 0, y: t, w: W, h: short ? 40 : 44 }
  const theirStatus = { x: pg, y: bar.y + bar.h + (short ? 0 : 2), w: W - 2 * pg, h: ph }
  const tabs = { x: 0, y: H - inset.bottom - tabsH, w: W, h: tabsH }
  const yourStatus = { x: pg, y: tabs.y - 4 - ph, w: W - 2 * pg, h: ph }
  const horizon = theirStatus.y + theirStatus.h + 4
  const content = { x: g, y: horizon, w: iw, h: yourStatus.y - (short ? 8 : 10) - horizon }
  // The prompt row is gone (the header says whose move it is): its rect stays, empty, for the motion and tests that read it.
  const promptH = 0
  // Ages I and II can have six cards open (two rows of three). Age III never has more than four (two of two), so its
  // front row can be smaller and the tall tree (seven rows) gets the room: tiles of 40 px, not 26, on a 375 x 667 phone.
  const front = age === 3 ? (short ? 70 : 84) : (short ? 82 : 90)
  const sixCards = 2 * Math.ceil(front * FRONT_RATIO) + 16 + Math.ceil(front * 0.2)
  const mapCap = age === 3 ? (short ? 150 : Math.round(H * 0.25)) : short ? 90 : Math.round(H * 0.17)
  const capH = Math.max(short ? 78 : 84, Math.min(mapCap, content.h - 8 - sixCards))
  const full = miniDims(age, iw, capH)
  // As the Age goes the tree's lowest rows are taken: the place shrinks to the rows left (the tiles stay as they are) and
  // the whole freed height goes to the front row, which grows to fill it. `treeRows` is the caller's, so it can hold the
  // old plan while a take plays and change it as the settle starts.
  const rowsLeft = Math.max(1, Math.min(AGE_SPAN[age].rows, treeRows ?? AGE_SPAN[age].rows))
  const mapH = (rowsLeft - 1) * full.band + full.h
  const mini = { ...full, height: mapH }
  const map = { x: g, y: content.y, w: iw, h: mapH }
  const prompt = { x: g, y: map.y + mapH, w: iw, h: promptH }
  const rowY = prompt.y + prompt.h + (short ? 6 : 8)
  const row = { x: g, y: rowY, w: iw, h: content.y + content.h - rowY }
  const frontLine = { x: g, y: content.y, w: iw, h: 0 }
  return { W, H, short, inset, bar, theirStatus, theirSkyline: { ...theirStatus }, horizon, front: frontLine, map, prompt, row, yourSkyline: { ...yourStatus }, yourStatus, tabs, content, mini }
}

/** What forces the Table tab: a lifted card, a card read from the tree, a sequence or moment playing, an Age changing. */
export function mustShowTable(f: { lifted?: number; treeOut?: number; playing?: boolean; overlay?: boolean }): boolean {
  return f.lifted !== undefined || f.treeOut !== undefined || !!f.playing || !!f.overlay
}

/** The tab to draw: the table when something forces it, else the one the player chose. */
export function tabToShow(chosen: NileTab, force: boolean): NileTab {
  return force ? 'table' : chosen
}

/** The header's right words: whose move it is. */
export function moveLabel(yourTurn: boolean, custom?: string): string {
  return custom ?? (yourTurn ? 'Your move' : 'Their move')
}

/** The war tab's words: who leads and how far from a capital (the pawn is positive towards their capital). */
export function warWords(pawn: number, theirName: string): { lead: string; sub: string; danger: boolean } {
  const n = Math.abs(pawn)
  if (n >= 9) return { lead: pawn > 0 ? 'Conquered' : 'Lost', sub: pawn > 0 ? `${theirName}’s capital has fallen` : 'Your capital has fallen', danger: pawn < 0 }
  if (pawn === 0) return { lead: 'Even', sub: '9 shields from either capital', danger: false }
  if (pawn > 0) return { lead: `You +${pawn}`, sub: `${9 - pawn} shield${9 - pawn === 1 ? '' : 's'} from ${theirName}’s capital`, danger: false }
  return { lead: `${theirName} +${n}`, sub: `${9 - n} shield${9 - n === 1 ? '' : 's'} from your capital`, danger: 9 - n <= 3 }
}

/** The pawn's place along the road, 0 at their capital and 1 at yours, for a step -9…9 (positive towards theirs). */
export const roadT = (d: number) => (9 - Math.max(-9, Math.min(9, d))) / 18

/** How far to move the tree sideways (px) so the cards still on the table sit centred in their place: the box is
 *  centred by its flex parent, but once the edge cards are taken what is left is lopsided. `taken` is by slot index. */
export function treeShift(age: Age, w: number, h: number, gap: number, band: number, taken: boolean[]): number {
  const L = structureLayout(age, w, h, gap, band)
  let lo = Infinity, hi = -Infinity
  L.slots.forEach((at, i) => { if (!taken[i]) { lo = Math.min(lo, at.left); hi = Math.max(hi, at.left + w) } })
  return hi < lo ? 0 : Math.round(L.width / 2 - (lo + hi) / 2)
}

/** The open (front row) cards purely left to right by x position in the tree, ties top row first. Display only. */
export function frontOrder<T extends { index: number }>(age: Age, open: T[]): T[] {
  const at = (i: number) => AGE_SHAPES[age][i]
  return [...open].sort((a, b) => at(a.index).x - at(b.index).x || at(a.index).row - at(b.index).row)
}

/** The same slot indexes in the order the front row draws them (see `frontOrder`). Anything that works out where a front
 *  card stands from a list of open slots (`rowRect`, `reflowAt`, `reflowStyle`: the held and sliding cards of a take)
 *  must pass its list through this first, since `frontRowRects(n).rects[k]` is the k-th card in this order, not slot order. */
export function frontSlotOrder(age: Age, open: number[]): number[] {
  return frontOrder(age, open.map(index => ({ index }))).map(o => o.index)
}
