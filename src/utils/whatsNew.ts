// Pure logic for the app-wide What's new: when Home pops it, what the dot means, and the infographic's numbers.
// No DOM, no storage: src/hooks/useWhatsNew.ts reads and writes localStorage and calls these.
import { GAMES } from '../design/games'
import type { Release, ReleaseGame, ReleaseKind, ReleaseStat } from '../data/whatsNew'

export interface WhatsNewStored {
  /** the newest release id this phone has been shown (the pop-up's key, `pg-whatsnew-seen`) */
  seen: number | null
  /** the newest release id this phone has acknowledged (the dot's key, `pg-whatsnew-read`) */
  read: number | null
  /** false when localStorage can't be read: nothing pops, nothing is written */
  available: boolean
}

export interface WhatsNewDecision {
  popup: boolean
  unread: boolean
  write: { seen?: number; read?: number }
}

/** Anything that isn't a positive whole number is no id. */
export function parseId(raw: string | null): number | null {
  if (raw == null || !/^\d+$/.test(raw.trim())) return null
  const n = Number(raw)
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

const NONE: WhatsNewDecision = { popup: false, unread: false, write: {} }

export function whatsNewOnHome(s: WhatsNewStored, newest: number | null): WhatsNewDecision {
  if (!s.available || newest == null) return NONE
  // A first-time phone: nothing to catch up on. Record where the changelog stands.
  if (s.seen == null) return { popup: false, unread: false, write: { seen: newest, read: newest } }
  // Phones from before the dot existed: what they have seen they have read.
  const read = s.read ?? s.seen
  const write: WhatsNewDecision['write'] = {}
  if (s.read == null) write.read = Math.min(s.seen, newest)
  if (s.seen < newest) {
    write.seen = newest // recorded as it shows, so it shows once even if the app is killed
    return { popup: true, unread: newest > read, write }
  }
  // seen >= newest (a rolled-back deploy): no pop-up, and nothing is ever written lower.
  return { popup: false, unread: newest > read, write }
}

/** Releases newer than `seen`, newest first. */
export function releasesSince(rs: Release[], seen: number): Release[] {
  return rs.filter(r => r.id > seen).sort((a, b) => b.id - a.id)
}

export interface GameSummary {
  game: ReleaseGame
  counts: Partial<Record<ReleaseKind, number>>
  weight: number
  items: Release['items']
}

const gameOrder = (g: ReleaseGame) => g === 'app' ? GAMES.length + 1 : (i => i < 0 ? GAMES.length : i)(GAMES.findIndex(x => x.id === g))

/** One row per game in a release, heaviest first, then in GAMES order, with 'app' last. */
export function summarize(r: Release): GameSummary[] {
  const by = new Map<ReleaseGame, GameSummary>()
  for (const it of r.items) {
    const s = by.get(it.game) ?? { game: it.game, counts: {}, weight: 0, items: [] }
    const n = it.count ?? 1
    s.counts[it.kind] = (s.counts[it.kind] ?? 0) + n
    s.weight += n
    s.items.push(it)
    by.set(it.game, s)
  }
  return [...by.values()].sort((a, b) => {
    if (a.game === 'app' || b.game === 'app') return a.game === 'app' ? (b.game === 'app' ? 0 : 1) : -1
    return b.weight - a.weight || gameOrder(a.game) - gameOrder(b.game)
  })
}

const KIND_LABEL: Record<ReleaseKind, [string, string]> = {
  game: ['new game', 'new games'], cards: ['new card', 'new cards'], buff: ['buff', 'buffs'], nerf: ['nerf', 'nerfs'],
  gone: ['removed', 'removed'], feature: ['new thing', 'new things'], look: ['new look', 'new looks'],
  sound: ['sound', 'sounds'], fix: ['fix', 'fixes'],
}
export const kindLabel = (k: ReleaseKind, n: number) => KIND_LABEL[k][n === 1 ? 0 : 1]

/** The tiles at the top of a release: the hand-picked `stats`, or the three biggest counts. */
export function headlineStats(r: Release): ReleaseStat[] {
  if (r.stats && r.stats.length) return r.stats.slice(0, 3)
  const all: ReleaseStat[] = []
  for (const s of summarize(r)) for (const [k, n] of Object.entries(s.counts) as [ReleaseKind, number][]) {
    if (k !== 'fix') all.push({ game: s.game, n: String(n), label: kindLabel(k, n) })
  }
  return all.sort((a, b) => Number(b.n) - Number(a.n)).slice(0, 3)
}

/** Every game named in any release, in GAMES order, 'app' last. */
export function gamesIn(rs: Release[]): ReleaseGame[] {
  const set = new Set<ReleaseGame>()
  for (const r of rs) for (const it of r.items) set.add(it.game)
  return [...set].sort((a, b) => gameOrder(a) - gameOrder(b))
}

/** Releases that mention `g`, each cut down to that game's items. 'all' returns them untouched. */
export function forGame(rs: Release[], g: ReleaseGame | 'all'): Release[] {
  if (g === 'all') return rs
  return rs
    .map(r => ({ ...r, items: r.items.filter(i => i.game === g), stats: r.stats?.filter(s => s.game === g) }))
    .filter(r => r.items.length > 0)
}
