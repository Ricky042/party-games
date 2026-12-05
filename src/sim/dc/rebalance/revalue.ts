// Judge B: the Expert/Master model read the way a patch would change it. The learned value of a card (what choosing it adds to
// the chance of winning, by stage) knows the printed card; a patch that moves a card's numbers changes what it is worth. So with
// `rv=1` each card the patch touches has its learned value moved by κ·(what the planner's own read of the patched card is worth,
// less the printed card's), κ the slope of the learned values on that read across the main deck, by stage, never negative. A cost-only
// change adds nothing (the planner's read has no cost in it for these cards). A touched card with no learned value is pinned to the
// cost curve at its printed cost, so the patched cost doesn't move its fallback. Pure.
import type { ExpertModel } from '../../../utils/dc/bots/expert'

const PHASES = 3

/** Per-stage slope of values[id][stage] on raw[id] (least squares over the cards with both), clamped at 0. */
export function fitKappa(model: ExpertModel, raw: Record<string, number>): number[] {
  const out: number[] = []
  for (let ph = 0; ph < PHASES; ph++) {
    const xs: number[] = [], ys: number[] = []
    for (const [id, v] of Object.entries(model.values)) {
      const x = raw[id], y = v[ph]
      if (x !== undefined && Number.isFinite(y)) { xs.push(x); ys.push(y) }
    }
    const n = xs.length
    if (n < 3) { out.push(0); continue }
    const mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n
    let sxy = 0, sxx = 0
    for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2 }
    out.push(sxx > 1e-12 ? Math.max(0, sxy / sxx) : 0)
  }
  return out
}

/** The model with the touched cards' values moved. `deltas`: card id → raw(patched) − raw(printed); `printedCost`: the cost
 *  each had as printed. Cards not in `deltas` are the same objects. */
export function revalueModel(model: ExpertModel, deltas: Record<string, number>, kappa: readonly number[], printedCost: Record<string, number>): ExpertModel {
  const ids = Object.keys(deltas)
  if (!ids.length) return model
  const values: Record<string, number[]> = { ...model.values }
  for (const id of ids) {
    const cur = model.values[id]
    const base = cur ?? Array.from({ length: PHASES }, (_x, ph) => model.costCurve?.[ph]?.[Math.min(8, printedCost[id] ?? 0)] ?? 0)
    values[id] = base.map((v, ph) => v + (kappa[ph] ?? 0) * deltas[id])
  }
  return { ...model, values }
}
