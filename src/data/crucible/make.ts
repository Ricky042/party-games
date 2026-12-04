// Small constructors for the card lists, so each card is one line. A Commission's VP comes from the curve (crVpFor), so
// no order can be priced off it by hand; `bonus` is for an order with a condition (it is harder to deliver).
import type { CrApparatus, CrCommission, CrCond, CrOp, CrRecipe, Ess, Pips, Shell } from './types'

/** VP for an order by its size (the essence it needs): rises slower than the size, and stops at 10. */
export const CR_CURVE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 3, 5: 4, 6: 4, 7: 5, 8: 6, 9: 7, 10: 8, 11: 9, 12: 10 }
export const pipCount = (p: Pips) => Object.values(p).reduce((n, v) => n + (v ?? 0), 0)
export function crVpFor(need: Pips, scope: 'public' | 'private'): number {
  const size = pipCount(need)
  const base = CR_CURVE[Math.min(12, size)] ?? 10
  const four = (['ember', 'tide', 'bloom', 'gold'] as Ess[]).every(e => (need[e] ?? 0) > 0) ? 1 : 0
  return base + (scope === 'private' ? 1 : 0) + four
}

type Age = 0 | 1 | 2 | 3
export const R = (age: Age, id: string, name: string, shells: Shell[], cost: Pips, fx: CrOp[], flavor?: string): CrRecipe =>
  ({ kind: 'recipe', age, id: `cr${age}-${id}`, name, shells, cost, fx, ...(flavor ? { flavor } : {}) })
export const A = (age: Age, id: string, name: string, shells: Shell[], cost: Pips, parts: Omit<CrApparatus, 'kind' | 'age' | 'id' | 'name' | 'shells' | 'cost'>): CrApparatus =>
  ({ kind: 'apparatus', age, id: `cr${age}-${id}`, name, shells, cost, ...parts })
export const C = (age: Age, id: string, name: string, shells: Shell[], scope: 'public' | 'private', need: Pips, extra: { cond?: CrCond; bonus?: number; flavor?: string } = {}): CrCommission =>
  ({ kind: 'commission', age, id: `cr${age}-${id}`, name, shells, scope, need, vp: crVpFor(need, scope) + (extra.bonus ?? 0),
    ...(extra.cond ? { cond: extra.cond } : {}), ...(extra.flavor ? { flavor: extra.flavor } : {}) })
