// The DC daily deal's rules (docs/games/dc.md "Solo challenges"): which day it is, which set and seed that day deals, how
// a result scores on the day's table, and the Elo rows against the Champion. Pure. api/_lib/daily.js is a 1:1 port the
// server uses: src/utils/board/daily.server.test.ts checks the two agree, so change both together.
import type { Res } from './elo'
import type { VerifiedRow } from './tally'

/** The day changes at midnight here (the user and friends are in Sydney). */
export const DAILY_TZ = 'Australia/Sydney'
/** The Champion's fixed rating on the Against the Champion board. */
export const CHAMPION_RATING = 1500
/** The board game key for the Elo against the Champion (boards/dcChampion, verified rows' `game`). */
export const CHAMPION_GAME = 'dcChampion'

const DAY_FMT = (() => {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: DAILY_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }) } catch { return null }
})()

/** The day's key, 'YYYY-MM-DD', in Sydney. */
export function dayKey(nowMs: number): string {
  const d = new Date(nowMs)
  if (DAY_FMT) {
    const parts = Object.fromEntries(DAY_FMT.formatToParts(d).map(p => [p.type, p.value]))
    return `${parts.year}-${parts.month}-${parts.day}`
  }
  // no time zone data: Sydney's summer offset, close enough
  return new Date(nowMs + 11 * 3_600_000).toISOString().slice(0, 10)
}

/** A key with no dashes ('20261203'), for Firebase paths. */
export const compactKey = (k: string) => k.replace(/-/g, '')

/** The day before a key. */
export function prevKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) - 86_400_000).toISOString().slice(0, 10)
}

const dayIndex = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}

/** The set the day deals: War of Light and the base set by turns. */
export function dailySet(key: string): 'base' | 'wol' {
  return dayIndex(key) % 2 === 0 ? 'wol' : 'base'
}

/** FNV-1a, 32 bits. */
function fnv1a32(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** The day's seed: everyone's deal is the same. */
export function dailySeed(key: string, set: 'base' | 'wol'): number {
  return fnv1a32(`dc-daily|${key}|${set}`) | 0
}

/** The day's table's sort key: the result first (win, draw, loss), then the VP margin, clamped. */
export function dailyScore(res: Res, vp: number, opp: number): number {
  const margin = Math.max(-499, Math.min(499, Math.round(vp - opp)))
  return (res === 'w' ? 2 : res === 'd' ? 1 : 0) * 1000 + margin + 500
}

/** Your finish and the Champion's, from the result. */
export function champRanks(res: Res): { rank: number; champ: number } {
  return res === 'w' ? { rank: 1, champ: 2 } : res === 'd' ? { rank: 1, champ: 1 } : { rank: 2, champ: 1 }
}

/** `verified/<uid>/dcd-YYYYMMDD`: a day's deal, from its start (the server writes the result onto it). */
export interface DailyRow {
  id: string
  game: typeof CHAMPION_GAME
  /** the day's key */
  date: string
  set: 'base' | 'wol'
  room: string
  /** when it was started */
  at: number
  res?: Res
  rank?: number
  others?: { rating: number; rank: number }[]
  vp?: number
  opp?: number
  verifiedAt?: number
}

/** The Elo rows against the Champion: finished days as they were; a day started and never finished counts as a loss
 *  once it is over (`today` and later are left out until they are finished). */
export function championRows(rows: DailyRow[], today: string): VerifiedRow[] {
  const out: VerifiedRow[] = []
  for (const r of rows) {
    if (r.game !== CHAMPION_GAME) continue
    if (r.res && typeof r.rank === 'number' && r.others) out.push({ id: r.id, at: r.at, res: r.res, rank: r.rank, others: r.others })
    else if (r.date < today) out.push({ id: r.id, at: r.at, res: 'l', rank: 2, others: [{ rating: CHAMPION_RATING, rank: 1 }] })
  }
  return out
}

/** `boards/dcDaily-YYYYMMDD/<uid>`: one player's day. `rating` is dailyScore (the board's index sorts by it). */
export interface DailyEntry {
  uid: string
  name: string
  rating: number
  res: Res
  vp: number
  opp: number
  set: 'base' | 'wol'
  at: number
}

/** "Won by 7", "Lost by 3", "Drew". */
export function marginLine(res: Res, vp: number, opp: number): string {
  if (res === 'd') return 'Drew'
  const by = Math.abs(vp - opp)
  return res === 'w' ? (by ? `Won by ${by}` : 'Won on the tie-break') : (by ? `Lost by ${by}` : 'Lost on the tie-break')
}

/** The day's table in order, best first; equal scores share a place. */
export function rankDaily(entries: DailyEntry[]): (DailyEntry & { place: number })[] {
  const list = [...entries].sort((a, b) => b.rating - a.rating || a.at - b.at || (a.uid < b.uid ? -1 : 1))
  let place = 0
  return list.map((e, i) => {
    if (!i || list[i - 1].rating !== e.rating) place = i + 1
    return { ...e, place }
  })
}
