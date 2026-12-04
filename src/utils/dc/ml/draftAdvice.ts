// Champion hints in the hero draft (docs/ml.md, "Champion hints"): War of Light's commanders and the base set's heroes.
// The nets never drafted (they learned with heroes dealt), so the advice is measured instead: how often the set's champion
// wins with each hero at each table size, every seat that champion (src/data/ml/wolDraft.json and baseDraft.json, made by
// tools/ml/draft-table.mjs).
import wolTable from '../../../data/ml/wolDraft.json'
import baseTable from '../../../data/ml/baseDraft.json'

export interface DraftAdvice {
  /** how often the champion wins with each commander still on the rack */
  odds: Record<string, number>
  /** the one of them it wins most with */
  best: string
  /** an even share of this table */
  even: number
}

const RATES: Record<'wol' | 'base', Record<string, Record<string, number>>> = { wol: wolTable.rates, base: baseTable.rates }

/** The `set` champion's advice for a table of `players` choosing among `free`; null where nothing was measured (a hero
 *  it never played, such as Blackest Night's, is left off). */
export function draftAdvice(players: number, free: readonly string[], set: 'wol' | 'base' = 'wol'): DraftAdvice | null {
  const rates = RATES[set][String(players)]
  if (!rates) return null
  const rows = free.filter(id => id in rates).sort((a, b) => rates[b] - rates[a])
  if (!rows.length) return null
  return { odds: Object.fromEntries(rows.map(id => [id, rates[id]])), best: rows[0], even: 1 / players }
}
