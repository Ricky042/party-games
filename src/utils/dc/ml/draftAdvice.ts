// War of Light's Champion hints in the commander draft (docs/ml.md, "Champion hints"). The net never drafted (it learned
// with commanders dealt), so the advice is measured instead: how often the app's champion wins with each commander at
// each table size, every seat that champion (src/data/ml/wolDraft.json, made by tools/ml/draft-table.mjs).
import table from '../../../data/ml/wolDraft.json'

export interface DraftAdvice {
  /** how often the champion wins with each commander still on the rack */
  odds: Record<string, number>
  /** the one of them it wins most with */
  best: string
  /** an even share of this table */
  even: number
}

const RATES: Record<string, Record<string, number>> = table.rates

/** The champion's advice for a table of `players` choosing among `free`; null where nothing was measured. */
export function draftAdvice(players: number, free: readonly string[]): DraftAdvice | null {
  const rates = RATES[String(players)]
  if (!rates) return null
  const rows = free.filter(id => id in rates).sort((a, b) => rates[b] - rates[a])
  if (!rows.length) return null
  return { odds: Object.fromEntries(rows.map(id => [id, rates[id]])), best: rows[0], even: 1 / players }
}
