// Tend: which goods may cross out a box. A box takes the good printed on it (or `wild` on a badge) from the tray, or an
// `x:<scope>` token from a task card ("cross out a good in your projects / generalist / fishing-farming badge"), which
// crosses any one box of an area in that scope. Only the Edit toggle (a correction on the player's own sheet) may cross a box
// with nothing in hand. Pure.
import type { TendCostArea } from '../../types/tendData'

export type CrossScope = 'projects' | 'generalist' | 'fishing-farming'

/** The scopes an area belongs to: special projects, the generalist badge, the fishing/plants/animals badges. */
export function areaScopes(area: TendCostArea): CrossScope[] {
  if (area.sheet !== 'cargo') return []
  if (!area.badge) return area.id.startsWith('p-') ? ['projects'] : []
  if (area.badge.group === 'generalist') return ['generalist']
  return area.badge.group === 'fishing' || area.badge.group === 'plants' || area.badge.group === 'animals' ? ['fishing-farming'] : []
}

/** What pays for a box: the slot's own good, a wild (badge item slots), or a cross token of a matching scope. Null: nothing in hand fits. */
export function payment(tray: string[], area: TendCostArea, good: string): { index: number; kind: 'good' | 'wild' | 'token' } | null {
  const own = tray.indexOf(good)
  if (own >= 0) return { index: own, kind: 'good' }
  if (area.badge && good !== 'coin') {
    const w = tray.indexOf('wild')
    if (w >= 0) return { index: w, kind: 'wild' }
  }
  const scopes = areaScopes(area)
  const t = tray.findIndex((g) => g.startsWith('x:') && scopes.includes(g.slice(2) as CrossScope))
  return t >= 0 ? { index: t, kind: 'token' } : null
}
