// Heat: the card registry. Basic cards are strings ('s1'-'s4', 'u0', 'u5', 'H', 'X'); an upgrade is `g${no}` and its
// printed symbols are in src/data/heat/upgrades.ts. Everything that asks "what does this card do" goes through here.
import type { HeatCard } from '../../types/heat'
import type { HeatCardDef } from '../../types/heatData'
import { HEAT_UPGRADES } from '../../data/heat/upgrades'

const BASE: string[] = ['s1', 's2', 's3', 's4', 'u0', 'u5', 'H', 'X']
const DEFS = new Map<string, HeatCardDef>(HEAT_UPGRADES.map((d) => [d.id, d]))

export type HeatPool = 'regular' | 'advanced' | 'all'

/** The upgrade's printed symbols, or null for a basic card (and for an id that isn't a card). */
export const cardDef = (c: string): HeatCardDef | null => DEFS.get(c) ?? null
/** Whether a value read from Firebase is a card: a basic kind or an upgrade in the table. */
export const isHeatCard = (v: unknown): v is HeatCard => typeof v === 'string' && (BASE.includes(v) || DEFS.has(v))
export const isUpgrade = (c: string) => DEFS.has(c)

/** The Speed values a card may take when played: one for a fixed card, several for "1 or 3". */
export function speedChoices(c: HeatCard): number[] {
  switch (c) {
    case 's1': return [1]
    case 's2': return [2]
    case 's3': return [3]
    case 's4': return [4]
    case 'u5': return [5]
    case 'u0': case 'H': case 'X': return [0]
    default: return cardDef(c)?.speed ?? [0]
  }
}
/** The value a card adds when played from the hand: its one printed Speed (0 for a card with a choice, which is picked at
 *  the reveal, and for a Stress card, which adds what its flip finds). */
export const speedOf = (c: HeatCard): number => { const s = speedChoices(c); return s.length !== 1 ? 0 : s[0] }
/** "+" symbols on a card: a Stress card is one, an upgrade has its own. */
export const plusOf = (c: HeatCard): number => (c === 'X' ? 1 : cardDef(c)?.plus ?? 0)
/** Any card but Heat can be played (Stress too: playing it is the only way to be rid of it). */
export const isPlayable = (c: HeatCard) => c !== 'H'
/** Only the basic 1-4 cards carry a speedometer icon: a Stress or Boost flip stops on one of these. */
export const hasSpeedIcon = (c: HeatCard) => c === 's1' || c === 's2' || c === 's3' || c === 's4'

/** Every copy of every upgrade in a pool, in card order. */
export function upgradeCopies(pool: HeatPool): HeatCard[] {
  const out: HeatCard[] = []
  for (const d of HEAT_UPGRADES) {
    const inPool = pool === 'all' ? d.set === 'regular' || d.set === 'advanced' : d.set === pool
    if (inPool) for (let i = 0; i < d.copies; i++) out.push(d.id)
  }
  return out
}
