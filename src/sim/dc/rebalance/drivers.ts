// Which cards to try this round, from the baseline's games: the strongest cards to bring down and the weakest to bring up, so
// that the aim is "every card viable" and not only the early snowball. A card's strength is its early-buy lift shrunk toward 1
// (objective.ts statsOf); its buy rate is how often it was bought when it was a legal, affordable buy. The saved-data seed's score
// still nudges the nerf side, half as much each round. Pure.
import type { Cell } from './objective'
import { statsOf } from './objective'
import type { Seed } from './seed'

export interface Driver { id: string; score: number; str: number; rate: number; off: number; seed: number }
/** The seed's score is in rank-normal units (about ±1.5); this brings it near the size of a driver's score. */
export const SEED_SCALE = 0.1
export const STRONG = 1.15
export const WEAK = 0.9
export const BOUGHT_HIGH = 0.8
export const BOUGHT_LOW = 0.15
/** Offers and early buyers a card needs before its rate or strength is believed. */
export const MIN_OFFERS = 100
export const MIN_EARLY = 30

export function driversOf(cell: Cell, seed: Seed | null, round: number, nerfs: number, buffs: number, ownIds?: ReadonlySet<string>) {
  const st = statsOf(cell.deals)
  const seedScore = new Map((seed?.cards ?? []).map(c => [c.id, c.score * SEED_SCALE]))
  const w = 0.5 ** Math.max(0, round - 1)
  const mine = (id: string) => !ownIds || ownIds.has(id)
  const rows = Object.entries(st).filter(([id]) => mine(id)).map(([id, c]): Driver => ({ id, str: c.str, rate: c.rate, off: c.off, seed: seedScore.get(id) ?? 0, score: 0 }))
  const nerf = rows
    .filter(r => (r.off >= MIN_OFFERS && r.rate > BOUGHT_HIGH) || (st[r.id].eb >= MIN_EARLY && r.str > STRONG))
    .map(r => ({ ...r, score: Math.max(0, r.str - STRONG) / 0.15 + Math.max(0, r.rate - BOUGHT_HIGH) / 0.2 + w * r.seed }))
    .sort((a, b) => b.score - a.score).slice(0, nerfs)
  const nerfIds = new Set(nerf.map(r => r.id))
  const buff = rows
    .filter(r => !nerfIds.has(r.id) && ((r.off >= MIN_OFFERS && r.rate < BOUGHT_LOW) || (st[r.id].eb >= MIN_EARLY && r.str < WEAK)))
    .map(r => ({ ...r, score: Math.max(0, BOUGHT_LOW - r.rate) / BOUGHT_LOW + Math.max(0, WEAK - r.str) / 0.2 }))
    .sort((a, b) => b.score - a.score).slice(0, buffs)
  return { nerf, buff }
}
