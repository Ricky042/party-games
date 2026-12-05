// Which cards to try this round: the drivers of the early lead. From the baseline's games: per card the early-buy excess
// (objective.ts excessTable: seats that bought it in the first E turns, above same-cost peers, shrunk), plus the saved-data seed's
// score, which counts half as much each round. Dead cards (almost never bought when offered) are the buff candidates. Pure.
import type { Cell } from './objective'
import { excessTable } from './objective'
import type { Seed } from './seed'

export interface Driver { id: string; score: number; excess: number; seed: number; n: number; z: number }
/** The seed's score is in rank-normal units (about ±1.5); this brings it to the excess's scale (lift, about ±0.3). */
export const SEED_SCALE = 0.1

export function driversOf(cell: Cell, seed: Seed | null, round: number, top: number, buffs: boolean, ownIds?: ReadonlySet<string>) {
  const ex = excessTable(cell.cards)
  const seedScore = new Map((seed?.cards ?? []).map(c => [c.id, c.score * SEED_SCALE]))
  const w = 0.5 ** Math.max(0, round - 1)
  const ids = new Set([...Object.keys(ex), ...seedScore.keys()].filter(id => !ownIds || ownIds.has(id)))
  const rows: Driver[] = [...ids].map(id => {
    const e = ex[id], s = seedScore.get(id) ?? 0
    return { id, excess: e?.excess ?? 0, seed: s, n: e?.n ?? 0, z: e?.z ?? 0, score: (e?.excess ?? 0) + w * s }
  })
  const nerf = rows.filter(r => r.score > 0).sort((a, b) => b.score - a.score).slice(0, top)
  const dead = buffs
    ? Object.entries(cell.cards).filter(([id, t]) => t[0] >= 200 && t[1] / t[0] < 0.05 && (!ownIds || ownIds.has(id)))
      .sort((a, b) => a[1][1] / a[1][0] - b[1][1] / b[1][0]).slice(0, 2)
      .map(([id, t]): Driver => ({ id, excess: ex[id]?.excess ?? 0, seed: 0, n: t[2], z: ex[id]?.z ?? 0, score: -(t[1] / t[0]) }))
    : []
  // a card is in one direction only: the stronger one (the nerf side wins a tie)
  const nerfScore = new Map(nerf.map(r => [r.id, r.score]))
  const buff = dead.filter(b => !(nerfScore.has(b.id) && nerfScore.get(b.id)! >= Math.abs(b.score)))
  const buffIds = new Set(buff.map(b => b.id))
  return { nerf: nerf.filter(r => !(buffIds.has(r.id))), buff }
}
