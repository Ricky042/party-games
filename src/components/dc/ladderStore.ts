// The solo challenges kept on this phone (docs/games/dc.md "Solo challenges"): the ladders' rungs tried and cleared
// (`pg-dc-ladder`) and the day's deal (`pg-dc-daily`). Nothing about the ladders goes to Firebase (the user's choice).
// Plain JSON; every read and write is guarded, so blocked or corrupt storage reads as a fresh ladder.
import type { Res } from '../../utils/board/elo'
import { rungsOf, type ChallengeSet } from '../../utils/dc/challenge'

const LADDER_KEY = 'pg-dc-ladder'
const DAILY_KEY = 'pg-dc-daily'

export interface RungRecord { tries: number; /** when it was first cleared */ won?: number; vp?: number; opp?: number }
export interface LadderV1 { v: 1; rungs: Record<string, RungRecord>; /** the games already counted (one result each) */ seen: string[] }
export interface DailyV1 { v: 1; key: string; set: ChallengeSet; room: string; ranked: boolean; res?: Res; vp?: number; opp?: number
  /** the server counted this ranked result (so it stops being reported) */
  counted?: true }

const SEEN_KEPT = 50

// The DC motion lab (/#/dc-lab, and inside the changes lab) keeps its own pretend ladder in memory, so a situation never
// touches this phone's badges
const labMemory = new Map<string, string>()
const LAB_HASH = /^#\/(dc-lab|changes)/
const inLab = () => { try { return typeof window !== 'undefined' && LAB_HASH.test(window.location?.hash ?? '') } catch { return false } }

function readJson(key: string): unknown {
  try { const raw = inLab() ? labMemory.get(key) : localStorage.getItem(key); return raw ? JSON.parse(raw) : null } catch { return null }
}
function writeJson(key: string, v: unknown) {
  try {
    if (inLab()) labMemory.set(key, JSON.stringify(v))
    else localStorage.setItem(key, JSON.stringify(v))
  } catch { /* private window: this phone just doesn't remember */ }
}

/** The lab's situations: start from this ladder and day's deal (in the lab's memory only). */
export function seedLabChallenges(ladder: LadderV1, daily: DailyV1 | null): void {
  labMemory.set(LADDER_KEY, JSON.stringify(ladder))
  if (daily) labMemory.set(DAILY_KEY, JSON.stringify(daily))
  else labMemory.delete(DAILY_KEY)
}

export function readLadder(): LadderV1 {
  const raw = readJson(LADDER_KEY) as Partial<LadderV1> | null
  if (!raw || raw.v !== 1 || !raw.rungs || typeof raw.rungs !== 'object' || Array.isArray(raw.rungs)) return { v: 1, rungs: {}, seen: [] }
  const rungs: Record<string, RungRecord> = {}
  for (const [id, r] of Object.entries(raw.rungs)) {
    if (!r || typeof r !== 'object') continue
    const x = r as RungRecord
    rungs[id] = { tries: typeof x.tries === 'number' ? x.tries : 0, ...(typeof x.won === 'number' ? { won: x.won, vp: x.vp ?? 0, opp: x.opp ?? 0 } : {}) }
  }
  return { v: 1, rungs, seen: Array.isArray(raw.seen) ? raw.seen.filter((s): s is string => typeof s === 'string') : [] }
}
export const writeLadder = (l: LadderV1) => writeJson(LADDER_KEY, l)

/** A try at a rung began. */
export function noteTry(rungId: string): void {
  const l = readLadder()
  const r = l.rungs[rungId] ?? { tries: 0 }
  l.rungs[rungId] = { ...r, tries: r.tries + 1 }
  writeLadder(l)
}

/** A rung's game ended: counted once per game (`gameKey`). A win clears the rung (the first win is kept). Returns
 *  whether it was counted now. */
export function noteResult(gameKey: string, rungId: string, won: boolean, vp: number, opp: number, now = Date.now()): boolean {
  const l = readLadder()
  if (l.seen.includes(gameKey)) return false
  l.seen = [...l.seen, gameKey].slice(-SEEN_KEPT)
  const r = l.rungs[rungId] ?? { tries: 1 }
  if (won && r.won === undefined) l.rungs[rungId] = { ...r, won: now, vp, opp }
  else l.rungs[rungId] = r
  writeLadder(l)
  return true
}

export const isCleared = (l: LadderV1, rungId: string) => typeof l.rungs[rungId]?.won === 'number'

/** The rungs you can play: the first always, and each after a cleared one. */
export function openRungs(set: ChallengeSet, l: LadderV1 = readLadder()): Set<string> {
  const out = new Set<string>()
  rungsOf(set).forEach((r, i, all) => { if (i === 0 || isCleared(l, all[i - 1].id)) out.add(r.id) })
  return out
}

/** The rungs cleared in a set. */
export function badgesOf(set: ChallengeSet, l: LadderV1 = readLadder()): string[] {
  return rungsOf(set).filter(r => isCleared(l, r.id)).map(r => r.id)
}

/** Every rung of a set cleared: the set's ladder badge. */
export const ladderDone = (set: ChallengeSet, l: LadderV1 = readLadder()) => badgesOf(set, l).length === rungsOf(set).length

/** The day's deal as this phone last played or started it. */
export function readDaily(): DailyV1 | null {
  const raw = readJson(DAILY_KEY) as Partial<DailyV1> | null
  if (!raw || raw.v !== 1 || typeof raw.key !== 'string' || typeof raw.room !== 'string') return null
  return {
    v: 1, key: raw.key, set: raw.set === 'wol' ? 'wol' : 'base', room: raw.room, ranked: !!raw.ranked,
    ...(raw.res === 'w' || raw.res === 'd' || raw.res === 'l' ? { res: raw.res, vp: Number(raw.vp) || 0, opp: Number(raw.opp) || 0 } : {}),
    ...(raw.counted === true ? { counted: true as const } : {}),
  }
}
export const writeDaily = (d: DailyV1) => writeJson(DAILY_KEY, d)

/** The same game, once: its room, its deal, how many turns it ran and where its random numbers ended up (a replay of the
 *  same fixed deal ends somewhere else). */
export const gameKeyOf = (gs: { roomCode: string; seed: number; turnCount?: number; logCount?: number; challenge?: { seed: number } }) =>
  `${gs.roomCode}:${gs.challenge?.seed ?? 0}:${gs.seed}:${gs.turnCount ?? 0}:${gs.logCount ?? 0}`

// The end screen's LADDER › goes back to the lobby with the challenges sheet open: the lobby reads it as it mounts and
// clears it once mounted (read and cleared apart, so a render done twice still sees it).
let openOnLobby = false
export function openChallengesOnLobby(): void { openOnLobby = true }
export const wantsChallengesOpen = (): boolean => openOnLobby
export function clearChallengesOpen(): void { openOnLobby = false }
