// 7 Wonders Duel: how large the lifted card may be, given what has to sit under it. Pure, so a test can check that the
// price box and all four controls (Build or Discard, Discard, A Wonder, Put it back) fit the screen at 375 x 667.
import type { CostView } from './view'

export interface LiftPlan {
  /** a short phone: tighter price lines and buttons */
  compact: boolean
  /** even tighter, when a tall price box still doesn't leave the card its smallest size */
  tight: boolean
  cardWidth: number
  /** the height the price box and buttons are expected to take (the box scrolls if the estimate was short) */
  underH: number
}

/** The number of lines the price box shows for this cost (see `priceLines`), and how many of them are tall (wrap). */
export function priceShape(cost: CostView, hint: boolean): { rows: number; wrapRows: number; strong: number; hint: boolean } {
  if (cost.kind === 'free') return { rows: 1, wrapRows: 0, strong: 1, hint }
  if (cost.kind === 'chain') return { rows: 1, wrapRows: 1, strong: 1, hint }
  const own = cost.own?.length ?? 0, trade = cost.trade ?? []
  return { rows: own + trade.length + (cost.printed ? 1 : 0) + 1, wrapRows: trade.filter(t => t.each > 2).length, strong: 1, hint }
}

const ROW = { normal: 34, compact: 28, tight: 24 }
const BTN = { normal: 52, compact: 46, tight: 42 }

/** Heights of the price box and the button stack under the card, for a mode. */
export function underHeight(shape: ReturnType<typeof priceShape>, short: boolean, mode: 'normal' | 'compact' | 'tight'): number {
  const row = ROW[mode], btn = BTN[mode], gap = mode === 'normal' ? 8 : 6
  const pad = mode === 'normal' ? 16 : 8
  const rows = shape.rows * (row + 2) + shape.wrapRows * Math.max(0, 42 - row) + 5 * Math.max(0, shape.rows > 1 ? 1 : 0) + (shape.hint ? 22 : 0)
  const price = pad + rows
  // a short price shows "Discard it" with a sub line (taller) and "A Wonder" may carry a sub line too
  const first = short ? btn + 20 : btn
  const buttons = first + gap + btn + (short ? 0 : 0) + gap + (mode === 'tight' ? 40 : 44)
  const sectionGap = mode === 'normal' ? 12 : mode === 'compact' ? 8 : 6
  return price + buttons + sectionGap * 2
}

/**
 * `room` is the screen height from the content's top to its bottom; the card takes what is left after its caption
 * (`caption`), the price box and the buttons, between `min` and 236 px wide (and `maxW`).
 */
export function planLift(room: number, maxW: number, cost: CostView, hint: boolean, caption: number, ratio: number): LiftPlan {
  const shape = priceShape(cost, hint), short = cost.kind === 'short'
  const modes = (room < 560 ? ['compact', 'tight'] : ['normal', 'compact', 'tight']) as ('normal' | 'compact' | 'tight')[]
  let last: LiftPlan | undefined
  for (const mode of modes) {
    const underH = underHeight(shape, short, mode)
    const min = mode === 'normal' ? 128 : mode === 'compact' ? 96 : 72
    const w = Math.floor((room - underH - caption - (mode === 'normal' ? 12 : 8)) / ratio)
    last = { compact: mode !== 'normal', tight: mode === 'tight', cardWidth: Math.max(min, Math.min(236, w, maxW)), underH }
    if (w >= min) return last
  }
  return last as LiftPlan
}

/** The full-screen card view (`nile/CardView.tsx`): the card takes the height the info panel leaves it. */
export interface CardViewPlan { cardW: number; panelMax: number; fits: boolean }

/**
 * `room` is the height from the top of the card area to the bottom of the screen (less its margin), `panelH` the
 * measured height of the info panel under the card. The card is as wide as the room above the panel allows, between
 * `minW` and `maxW`; `panelMax` is the tallest the panel may be (its text scrolls past that) so the card never drops
 * under `minW`. `fits` is false when even the smallest card doesn't fit above this panel.
 */
export function planCardView(room: number, panelH: number, maxW: number, ratio: number, minW = 96, gap = 12): CardViewPlan {
  const panelMax = Math.max(0, Math.floor(room - gap - minW * ratio))
  const panel = Math.min(panelH, panelMax)
  const w = Math.floor((room - panel - gap) / ratio)
  return { cardW: Math.max(minW, Math.min(maxW, w)), panelMax, fits: w >= minW && panelH <= panelMax }
}
