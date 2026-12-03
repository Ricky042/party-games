// Starting a solo challenge from the lobby or the end screen (docs/games/dc.md "Solo challenges"): the Champion's net
// loaded first (a challenge never starts against Master standing in for it), today's ranked try claimed from the
// server, then the deal written to the room. The screens show what comes back.
import type { DcState } from '../../types/dc'
import { dcPatch, dcToLobby } from '../../utils/dcLogic'
import { challengeLobby, dealDaily, dealRung, type Rung } from '../../utils/dc/challenge'
import { dailySet } from '../../utils/board/daily'
import { reportDaily, startDaily } from '../../utils/dailyStore'
import { noteTry, readDaily, writeDaily } from './ladderStore'

export type ChallengeStart = { kind: 'rung'; rung: Rung } | { kind: 'daily'; key: string; unranked?: boolean }

export type RunResult =
  | { ok: true }
  | { ok: false; reason: 'champion' | 'offline' | 'deal' | 'write' }
  | { ok: false; reason: 'taken'; room?: string; done?: boolean }

/** Load the set's Champion net (War of Light's or the base set's). */
async function loadChampionFor(set: 'base' | 'wol'): Promise<boolean> {
  try {
    const m = await import('../../utils/dc/ml/champion')
    await (set === 'wol' ? m.loadChampion() : m.loadBaseChampion())
    return true
  } catch {
    return false
  }
}

/** Deal a challenge in this room (a lobby, or an ended game: back to the lobby first) and write it. */
export async function runChallenge(o: {
  gs: DcState; me: string; start: ChallengeStart
  write: (paths: Record<string, unknown>) => Promise<void>
  clearChat?: () => void
  /** a hero rung's salt (a fresh one each try) */
  salt?: number
}): Promise<RunResult> {
  const { gs, me, start } = o
  let set = start.kind === 'rung' ? start.rung.set : dailySet(start.key)
  const level = start.kind === 'rung' ? start.rung.level : 'champion'
  if (level === 'champion' && !(await loadChampionFor(set))) return { ok: false, reason: 'champion' }
  let ranked = false
  // the day this deal is for: the phone's, unless the server (which counts a ranked try) says another day around midnight
  let key = start.kind === 'daily' ? start.key : ''
  if (start.kind === 'daily' && !start.unranked) {
    const claim = await startDaily(gs.roomCode)
    if (!claim.ok) {
      return claim.reason === 'taken'
        ? { ok: false, reason: 'taken', ...(claim.room ? { room: claim.room } : {}), ...(claim.done ? { done: true } : {}) }
        : { ok: false, reason: 'offline' }
    }
    ranked = true
    if (claim.key && claim.key !== key) {
      key = claim.key
      const serverSet = dailySet(key)
      if (serverSet !== set) {
        set = serverSet
        if (!(await loadChampionFor(set))) return { ok: false, reason: 'champion' }
      }
    }
  }
  const lobby = challengeLobby(gs.phase === 'lobby' ? gs : dcToLobby(gs), me, set, level)
  const next = !lobby ? null : start.kind === 'rung'
    ? dealRung(lobby, me, start.rung, o.salt ?? Math.floor(Math.random() * 2 ** 31))
    : dealDaily(lobby, key, ranked)
  if (!next) return { ok: false, reason: 'deal' }
  if (start.kind === 'rung') noteTry(start.rung.id)
  else writeDaily({ v: 1, key, set, room: gs.roomCode, ranked })
  o.clearChat?.()
  try {
    await o.write(dcPatch(gs, next))
    return { ok: true }
  } catch {
    return { ok: false, reason: 'write' }
  }
}

/** What a failed start says. */
export function runError(r: RunResult): string {
  if (r.ok) return ''
  switch (r.reason) {
    case 'champion': return 'The Champion couldn’t load. Check your connection and try again.'
    case 'offline': return 'Couldn’t reach the server to rank today’s deal. Try again, or play it unranked.'
    case 'taken': return r.done ? 'You’ve played today’s deal — compare in You → Leaderboards.' : r.room ? `You started today’s deal in room ${r.room}: finish it there.` : 'You’ve played today’s deal already.'
    case 'deal': return 'Couldn’t deal this challenge. Try again.'
    default: return 'Couldn’t start the game. Check your connection and try again.'
  }
}

// A finished ranked daily is reported until the server has counted it: on the end screen (with a few backoff tries
// after a failure), once more before leaving it for the lobby, and whenever the lobby opens. The server judges the ended
// room, so a report only helps while the room still shows that game; a refusal is final and stops the retries.
const RETRY_MS = [3_000, 10_000, 30_000]
let reporting: Promise<boolean> | null = null

async function reportOnce(): Promise<'counted' | 'refused' | 'failed' | 'none'> {
  const d = readDaily()
  if (!d || !d.ranked || !d.res) return 'none'
  if (d.counted) return 'counted'
  const r = await reportDaily(d.room)
  if (r === 'counted') {
    const now = readDaily()
    if (now && now.key === d.key && now.room === d.room) writeDaily({ ...now, counted: true })
  }
  return r
}

/** Report this phone's finished, ranked, not-yet-counted daily. Resolves true once it is counted (now or before).
 *  `retry: false` makes one try now, alongside any run already waiting. */
export function reportPendingDaily(o: { retry?: boolean; wait?: (ms: number) => Promise<void> } = {}): Promise<boolean> {
  if (o.retry === false) return reportOnce().then(r => r === 'counted')
  if (reporting) return reporting
  const wait = o.wait ?? (ms => new Promise<void>(r => setTimeout(r, ms)))
  const run = async (): Promise<boolean> => {
    for (let i = 0; ; i++) {
      const r = await reportOnce()
      if (r !== 'failed') return r === 'counted'
      if (i >= RETRY_MS.length) return false
      await wait(RETRY_MS[i])
    }
  }
  reporting = run().finally(() => { reporting = null })
  return reporting
}
