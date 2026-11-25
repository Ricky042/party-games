// What the bots actually do (the user, 2026-11-13: "are bots actually using each of the keywords? undying from the
// graveyard? discarding Madness cards? evolving? buying their hero? using Locations' abilities? Star Sapphire's? blocking?").
// Counted without touching the engine, from three places: the moves a bot was offered against the one it took, the
// prompts it answered (by verb), and the log (by who did it). A key is `offered` (the chances it had, where that is
// known) and `used`; `games` is the games where it was used at least once.
import type { DcLogEntry, DcPrompt, DcState } from '../../types/dc'
import { baseId, cardOf } from '../../utils/dc/core'
import type { Move } from './types'

export interface BehaviourRow { offered: number; used: number }
/** by bot name, then key */
export type Behaviour = Record<string, Record<string, BehaviourRow>>

const LOG_KINDS = new Set(['madness', 'madnessBack', 'replay', 'rebirth', 'ongoing', 'delirium', 'take', 'surveil', 'cycle', 'salvage', 'flashback', 'morbid', 'offering'])

/** What a move counts as, or null for the everyday ones (play, a Line-Up buy, end). */
export function trackKey(m: Move, set: string): string | null {
  if (m.kind === 'ability') {
    const key = m.key.split('|')[0]
    return key.startsWith('undying:') ? 'undyingPlay' : key.startsWith('call:') ? 'commanderCall' : key.startsWith('use:') ? `use:${baseId(key.slice(4))}`
      : key.startsWith('rise:') ? 'rise' : key
  }
  if (m.kind === 'play') {
    const w = cardOf(m.inst).wl
    return w && JSON.stringify(w.fx ?? []).includes('"tide"') ? 'tidePlay' : null
  }
  if (m.kind === 'cycle') return 'cycle'
  if (m.kind === 'riddler') return 'riddler'
  if (m.kind === 'buy' && m.buy.from === 'kick' && set === 'wol') return 'victoryPoint'
  if (m.kind === 'buy' && m.buy.from === 'superVillain') return 'superVillain'
  return null
}

const hasOp = (x: unknown, k: string) => JSON.stringify(x ?? []).includes(`"k":"${k}"`)
const isJunk = (c: string) => { const t = cardOf(c).type; return t === 'starter' || t === 'weakness' }

export function newTracker() {
  const b: Behaviour = {}
  /** the same, by seat (pid) */
  const bySeat: Record<string, Record<string, BehaviourRow>> = {}
  /** a seat that played a Resurrect card and has not been asked yet */
  const pending = new Set<string>()
  const count = (bot: string, key: string, offered: number, used: number, seat?: string) => {
    const r = ((b[bot] ??= {})[key] ??= { offered: 0, used: 0 }); r.offered += offered; r.used += used
    if (seat) { const q = ((bySeat[seat] ??= {})[key] ??= { offered: 0, used: 0 }); q.offered += offered; q.used += used }
  }
  const settle = (bot: string, seat?: string) => { if (seat && pending.delete(seat)) count(bot, 'resurrectWhiff', 0, 1, seat) }
  return {
    behaviour: b,
    bySeat,
    /** a count made outside the three hooks below (the game's end) */
    add: count,
    /** a turn decision: what was legal, what was taken */
    decided(bot: string, set: string, legal: readonly Move[], took: Move, seat?: string) {
      settle(bot, seat)
      const seen = new Set<string>()
      for (const m of legal) {
        const k = trackKey(m, set)
        if (!k || seen.has(k)) continue
        seen.add(k)
        count(bot, k, 1, trackKey(took, set) === k ? 1 : 0, seat)
      }
      // a Resurrect card played: did a question about it follow (a Crypt with nothing to take back asks nothing)?
      if (took.kind === 'play' && seat && hasOp(cardOf(took.inst).wl?.fx, 'resurrect')) { count(bot, 'resurrectWhiff', 1, 0, seat); pending.add(seat) }
    },
    /** a prompt answered */
    answered(bot: string, pr: DcPrompt, cards: readonly string[], seat?: string) {
      if (pr.kind === 'defend') { count(bot, 'defend', 1, cards.length ? 1 : 0, seat); return }
      if (pr.kind !== 'choose') return
      const verb = (pr.verb ?? 'CHOOSE').toLowerCase()
      count(bot, `ask:${verb}`, 1, cards.length ? 1 : 0, seat)
      if (verb === 'resurrect' && seat) pending.delete(seat)
      if (verb === 'discard' && pr.cards.some(c => cardOf(c).wl?.madness)) count(bot, 'discardedMadness', 1, cards.some(c => cardOf(c).wl?.madness) ? 1 : 0, seat)
      if (verb === 'devour' && pr.cards.length) {
        // answered with a card that cost enough for the payoff (the prompt says how much), and with junk
        const need = Number(/costs (\d+) or more/.exec(pr.text)?.[1] ?? 99)
        count(bot, 'devourMet', 1, cards.some(c => cardOf(c).cost >= need) ? 1 : 0, seat)
        count(bot, 'devourJunk', 1, cards.some(isJunk) ? 1 : 0, seat)
      }
      if (/surveil/i.test(pr.text) && pr.cards.length) count(bot, 'surveilBinned', pr.cards.length, cards.length, seat)
    },
    /** Evolve counters gained by one move, and the log entries it made */
    moved(bot: string, before: DcState, after: DcState, seat?: string) {
      const sum = (s: DcState) => Object.values(s.wlEvolve ?? {}).reduce((t, n) => t + n, 0)
      const gained = sum(after) - sum(before)
      if (gained > 0) count(bot, 'evolve', 0, gained, seat)
    },
    /** whole game's log, by who did each thing: `botOf` maps a seat to its bot's name */
    fromLog(log: readonly DcLogEntry[], botOf: (pid: string) => string) {
      for (const e of log) if (LOG_KINDS.has(e.kind) && e.by) count(botOf(e.by), `log:${e.kind}`, 0, 1, e.by)
    },
  }
}

/** Sum of games into one table: key rows with their offered / used totals over `games` games per bot. */
export interface BehaviourTotals { games: number; rows: Record<string, BehaviourRow & { gamesUsed: number }> }
export function totalsOf(records: { behaviour?: Behaviour; policies: string[] }[]): Record<string, BehaviourTotals> {
  const out: Record<string, BehaviourTotals> = {}
  for (const r of records) {
    for (const bot of new Set(r.policies)) {
      const t = (out[bot] ??= { games: 0, rows: {} })
      t.games += 1
      for (const [k, row] of Object.entries(r.behaviour?.[bot] ?? {})) {
        const x = (t.rows[k] ??= { offered: 0, used: 0, gamesUsed: 0 })
        x.offered += row.offered; x.used += row.used; if (row.used) x.gamesUsed += 1
      }
    }
  }
  return out
}

/** Things bots were offered often and never took (offered >= minOffered, used 0), and the rare ones (< 2%). */
export function neverHappens(t: Record<string, BehaviourTotals>, minOffered = 50) {
  const never: string[] = []
  const rare: string[] = []
  for (const [bot, tot] of Object.entries(t)) {
    for (const [k, r] of Object.entries(tot.rows)) {
      if (r.offered < minOffered) continue
      if (r.used === 0) never.push(`${bot}: ${k} (offered ${r.offered}, used 0)`)
      else if (r.used / r.offered < 0.02) rare.push(`${bot}: ${k} (${r.used}/${r.offered})`)
    }
  }
  return { never, rare }
}
