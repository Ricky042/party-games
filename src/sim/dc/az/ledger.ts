// War of Light "az" (docs/az.md, S10): the benchmark panel's ledger, a line a reading. Panels may finish at the same
// moment, so it is only ever appended to (an append of one line is whole), never rewritten: the latest line of a model
// under one key is its reading. Sim and training only: the app never loads az.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'

export interface LedgerRow {
  at: string
  model: string
  /** the side's id, and what two readings must share to be set side by side */
  id: string
  key: string
  rules: string
  engine: string
  opponents: Record<string, { elo: number; lo: number; hi: number; counts: Record<number, number> }>
}

const textOf = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : '')

/** The readings, one a model and key (its latest), oldest first. A line cut short is skipped. */
export function ledgerRead(file: string): LedgerRow[] {
  const rows = new Map<string, LedgerRow>()
  for (const line of textOf(file).split('\n')) {
    let row: LedgerRow
    try { row = JSON.parse(line) as LedgerRow } catch { continue }
    const k = JSON.stringify([row.id, row.key])
    rows.delete(k)
    rows.set(k, row)
  }
  return [...rows.values()]
}

/** Add a reading, unless the model's latest under this key already says the same. */
export function ledgerAdd(file: string, row: LedgerRow): void {
  const was = ledgerRead(file).find(r => r.id === row.id && r.key === row.key)
  if (was && JSON.stringify(was.opponents) === JSON.stringify(row.opponents)) return
  mkdirSync(dirname(file), { recursive: true })
  const text = textOf(file)
  appendFileSync(file, `${text && !text.endsWith('\n') ? '\n' : ''}${JSON.stringify(row)}\n`)
}
