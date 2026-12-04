// Crucible's game simulator: plays a table of bots to the end through crHostStep, checking at every step what must always
// hold. Used by the tests and the sim CLI (src/sim/crucible); not by the app.
import type { CrBotLevel, CrState } from '../../types/crucible'
import { addBot, crHostStep, normalizeCr, buildInitialCrState, startCr } from './crucibleLogic'
import { essTotal, seated } from './ops'

/** What Firebase does to a room: undefined and empty lists and objects vanish. */
export function throughFirebase<T>(v: T): T {
  const drop = (x: unknown): unknown => {
    if (Array.isArray(x)) { const a = x.map(drop); return a.length ? a : undefined }
    if (x && typeof x === 'object') {
      const o: Record<string, unknown> = {}
      for (const [k, val] of Object.entries(x)) { const d = drop(val); if (d !== undefined) o[k] = d }
      return Object.keys(o).length ? o : undefined
    }
    return x
  }
  return (drop(v) ?? {}) as T
}

/** A table of bots only, started. */
export function botTable(levels: CrBotLevel[], seed: number, turnsPerAge: 3 | 4 = 4): CrState {
  let st = buildInitialCrState('SIMSIM', 'h', 'Host', seed)
  st.settings.turnsPerAge = turnsPerAge
  for (const l of levels.slice(1)) st = addBot(st, l)!
  st.players.h.bot = levels[0]
  st.players.h.name = 'Alembic'
  return startCr(st, 0)!
}

/** Everything that must always hold. Returns the first thing wrong, or null. */
export function invariantError(st: CrState): string | null {
  const where = new Map<string, string>()
  const put = (id: string, at: string) => { if (where.has(id)) return `${id} is in ${where.get(id)} and ${at}`; where.set(id, at); return null }
  for (const k of ['draft1', 'draft2', 'draft3', 'pub1', 'pub2', 'pub3'] as const) for (const id of st.pools[k]) { const e = put(id, k); if (e) return e }
  for (const b of st.board) { const e = put(b.id, 'board'); if (e) return e }
  for (const [pid, pk] of Object.entries(st.packs)) for (const id of pk) { const e = put(id, `pack ${pid}`); if (e) return e }
  for (const p of seated(st)) {
    const own = [...p.deck, ...p.hand, ...p.discard, ...(st.turn?.pid === p.id ? st.turn.played : [])]
    if (own.filter(x => x.startsWith('cr0-')).length !== 10) return `${p.id} has ${own.filter(x => x.startsWith('cr0-')).length} starters`
    for (const id of [...own.filter(x => !x.startsWith('cr0-')), ...p.reserve, ...p.apparatus, ...p.delivered.map(d => d.id)]) { const e = put(id, `player ${p.id}`); if (e) return e }
    if (Object.values(p.pool).some(n => n < 0)) return `${p.id} has negative essence`
    if (p.apparatus.length > 5) return `${p.id} has ${p.apparatus.length} Apparatus`
    if (p.sour > 2) return `${p.id} has Sour ${p.sour}`
    if (st.phase !== 'brew' || st.turn?.pid !== p.id) { if (essTotal(p.pool) > 2 + 6 + 3) return `${p.id} kept ${essTotal(p.pool)}` }
  }
  const perAge = new Map<string, number>()
  for (const p of seated(st)) perAge.set(p.id, p.delivered.length)
  for (const [pid, n] of perAge) if (n > 3 * st.settings.turnsPerAge) return `${pid} delivered ${n} orders`
  return null
}

/** JSON with keys sorted, so two equal rooms compare equal whatever order their keys were built in. */
export function stable(v: unknown): string {
  return JSON.stringify(v, (_k, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map(k => [k, (x as Record<string, unknown>)[k]])) : x))
}

export interface SimResult { st: CrState; steps: number; error: string | null }

/** Play to the end. `check` runs the invariants and the Firebase round trip at every step (slower). */
export function playGame(levels: CrBotLevel[], seed: number, check = false, turnsPerAge: 3 | 4 = 4): SimResult {
  let st = botTable(levels, seed, turnsPerAge)
  let steps = 0
  while (st.phase !== 'over') {
    const next = crHostStep(st, new Set(), 0)
    if (!next) return { st, steps, error: `stuck in ${st.phase} at step ${steps}` }
    st = next
    steps++
    if (steps > 20000) return { st, steps, error: 'too many steps' }
    if (check) {
      const err = invariantError(st)
      if (err) return { st, steps, error: err }
      const back = normalizeCr(throughFirebase(JSON.parse(JSON.stringify(st))))
      const a = stable(back), b = stable(st)
      if (a !== b) {
        let i = 0
        while (a[i] === b[i]) i++
        return { st, steps, error: `Firebase round trip changed the room at step ${steps}: …${b.slice(Math.max(0, i - 80), i + 40)} became …${a.slice(Math.max(0, i - 80), i + 40)}` }
      }
    }
  }
  return { st, steps, error: null }
}
