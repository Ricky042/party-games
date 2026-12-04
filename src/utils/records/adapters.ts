// How each game's state says who won (docs/phase1-plan.md, "The game record"). Pure. Checked against the engines
// on 2026-11-12; where the plan's table was off, the note is beside the adapter.
import type { GameKey, GameStates } from '../../hooks/gameDefs'
import type { ResultAdapter, SeatResult } from './types'
import { buildGameRecord } from '../stats'
import { harmoniesWinners } from '../harmoniesScore'
import { wingspanWinners } from '../wingspan/wingspanScore'
import { scoreFor } from '../duelLogic'
import { finalScores } from '../tend/tendRound'
import { winners as crWinners } from '../crucible/crucibleLogic'
import type { DcState } from '../../types/dc'
import type { SpyfallRoundResult } from '../../types/spyfall'
import type { WOETeamId } from '../../types/whatOnEarth'

type Adapters = { [K in GameKey]: ResultAdapter<NonNullable<GameStates[K]>> }

/** `players/<id>/uid`, once joins write it (plan step 5); absent until then. */
function uidOf(p: unknown): string | undefined {
  const uid = (p as { uid?: unknown } | null)?.uid
  return typeof uid === 'string' && uid ? uid : undefined
}

/** The seats in table order: `seatOrder` first, then anyone in `players` it misses. */
function seatIds(st: { seatOrder?: string[]; players?: Record<string, unknown> }): string[] {
  const players = st.players ?? {}
  const order = (st.seatOrder ?? []).filter(id => players[id])
  return [...order, ...Object.keys(players).filter(id => !order.includes(id))]
}

/** Spyfall: the kinds the Spy wins (spyfallLogic.ts calls awardSpyWin for these, awardNonSpyWin for the rest). */
export const SPY_WINS: ReadonlySet<SpyfallRoundResult['kind']> = new Set(['spyEscapedVote', 'spyGuessedRight', 'timeExpired'])

function dcAdapter(): ResultAdapter<DcState> {
  return {
    isOver: st => st.phase === 'ended',
    seats: st => {
      const winners = st.winners ?? []
      const vp = new Map((st.scores ?? []).map(s => [s.pid, s.vp]))
      const out: Record<string, SeatResult> = {}
      for (const id of seatIds(st)) {
        const p = st.players[id]
        out[id] = { name: p.name, won: winners.includes(id), score: vp.get(id), role: p.hero || undefined, bot: p.bot ? true : undefined, uid: uidOf(p) }
      }
      return out
    },
    ranked: st => !!st.scores?.length,
    // the set: Justice League Dark; the base set with War of Light or Blackest Night; or the base set
    variant: st => st.set ?? (st.wol ? 'wol' : st.bn ? 'bn' : 'base'),
    len: st => st.turnCount,
  }
}

export const RESULT_ADAPTERS: Adapters = {
  // Clocktower: the seats as stats.ts has always recorded them (true character, side at the end).
  botc: {
    isOver: st => st.phase === 'ended' && !!st.winner,
    seats: st => {
      const rec = buildGameRecord(st, 0)
      if (!rec) return null
      const out: Record<string, SeatResult> = {}
      for (const [id, p] of Object.entries(rec.players)) {
        out[id] = { name: p.name, won: p.won, role: p.role, side: p.evil ? 'evil' : 'good', uid: uidOf(st.players[id]) }
      }
      return out
    },
    variant: st => st.script,
    len: st => st.dayNumber,
  },

  fakeArtist: {
    isOver: st => st.phase === 'ended' && !!st.winner,
    seats: st => {
      const out: Record<string, SeatResult> = {}
      for (const id of seatIds(st)) {
        const p = st.players[id]
        const fake = id === st.fakeArtistId
        out[id] = { name: p.name, won: st.winner === 'fakeArtist' ? fake : !fake, side: fake ? 'fakeArtist' : 'artist', score: p.points, uid: uidOf(p) }
      }
      return out
    },
  },

  // Skull: the screen writes `winner` (SkullGameScreen.tsx) and the phase never changes to 'ended'.
  skull: {
    isOver: st => !!st.winner,
    seats: st => {
      const out: Record<string, SeatResult> = {}
      for (const id of seatIds(st)) {
        const p = st.players[id]
        out[id] = { name: p.name, won: id === st.winner, score: p.tokens, uid: uidOf(p) }
      }
      return out
    },
    len: st => st.round,
  },

  // What On Earth: `winnerIds` is every member of the winning team in Teams mode, the leader(s) in free-for-all. Side
  // is the team (A/B) from `teams`; the score is the team's position in Teams mode, the player's own otherwise.
  whatOnEarth: {
    isOver: st => st.phase === 'ended',
    seats: st => {
      const teamOf = (id: string): WOETeamId | undefined =>
        st.teams ? (Object.keys(st.teams) as WOETeamId[]).find(t => st.teams![t].memberIds.includes(id)) : undefined
      const out: Record<string, SeatResult> = {}
      for (const id of seatIds(st)) {
        const p = st.players[id]
        const team = st.mode === 'teams' ? teamOf(id) : undefined
        const score = team ? st.teams![team].position : p.score
        out[id] = { name: p.name, won: st.winnerIds.includes(id), side: team, score, uid: uidOf(p) }
      }
      return out
    },
    ranked: st => st.mode === 'ffa',
    variant: st => st.mode,
  },

  // Spyfall: never reaches 'ended'; one round is one record. Players' `score` runs across the session, so it isn't
  // recorded as this round's score. The Spy has no role; everyone else's is in `roleAssignments`.
  spyfall: {
    isOver: st => !!st.roundResult,
    seats: st => {
      const r = st.roundResult
      if (!r) return null
      const spyWon = SPY_WINS.has(r.kind)
      const out: Record<string, SeatResult> = {}
      for (const id of seatIds(st)) {
        const p = st.players[id]
        const spy = id === r.spyId
        out[id] = {
          name: p.name, won: spy === spyWon, side: spy ? 'spy' : 'nonSpy',
          role: spy ? undefined : st.currentRound?.roleAssignments?.[id], uid: uidOf(p),
        }
      }
      return out
    },
    variant: st => st.locationMode,
    by: st => st.roundResult?.kind,
  },

  // Two Rooms: the bomb's result is decided at the table, not in the state.
  twoRooms: {
    isOver: st => st.phase === 'ended',
    noResult: true,
    seats: st => {
      const out: Record<string, SeatResult> = {}
      for (const id of seatIds(st)) {
        const p = st.players[id]
        out[id] = { name: p.name, won: false, role: p.role ?? undefined, side: p.team ?? undefined, uid: uidOf(p) }
      }
      return out
    },
  },

  // Harmonies: winners and totals from the boards (harmoniesScore.ts); a tie for the most is a shared win.
  harmonies: {
    isOver: st => st.phase === 'ended',
    seats: st => {
      const { totals, winners } = harmoniesWinners(st)
      const out: Record<string, SeatResult> = {}
      for (const id of seatIds(st)) {
        const p = st.players[id]
        out[id] = { name: p.name, won: winners.includes(id), score: totals[id], bot: p.bot ? true : undefined, uid: uidOf(p) }
      }
      return out
    },
    ranked: () => true,
    variant: st => st.side,
    by: st => st.endTrigger?.why,
    len: st => st.round,
  },

  // 7 Wonders Duel: `winner.id` null is a draw (a civilian tie on blue cards too). Points only mean something on a
  // civilian victory, so the score is kept only then.
  duel: {
    isOver: st => st.phase === 'ended' && !!st.winner,
    seats: st => {
      const civilian = st.winner?.by === 'civilian'
      const out: Record<string, SeatResult> = {}
      for (const id of seatIds(st)) {
        const p = st.players[id]
        out[id] = { name: p.name, won: !!st.winner?.id && st.winner.id === id, score: civilian ? scoreFor(st, id).total : undefined, uid: uidOf(p) }
      }
      return out
    },
    draw: st => !!st.winner && st.winner.id === null,
    variant: st => [st.expansions?.pantheon ? 'pantheon' : '', st.expansions?.agora ? 'agora' : ''].filter(Boolean).join('+') || undefined,
    by: st => st.winner?.by,
  },

  dc: dcAdapter(),

  // Lord of the Rings Duel: `winner.id` null is a draw (regions tied at the end); side is Fellowship or Sauron.
  lotr: {
    isOver: st => st.phase === 'ended' && !!st.winner,
    seats: st => {
      const out: Record<string, SeatResult> = {}
      for (const id of seatIds(st)) {
        const p = st.players[id]
        out[id] = { name: p.name, won: !!st.winner?.id && st.winner.id === id, side: p.side, uid: uidOf(p) }
      }
      return out
    },
    draw: st => !!st.winner && st.winner.id === null,
    by: st => st.winner?.by,
    len: st => st.chapter,
  },

  // Wingspan Pocket: totals and winners from wingspanScore.ts (a tie on points goes to the most cards in the Bag;
  // a tie after that is shared).
  wingspan: {
    isOver: st => st.phase === 'ended',
    seats: st => {
      const { totals, winners } = wingspanWinners(st)
      const out: Record<string, SeatResult> = {}
      for (const id of seatIds(st)) {
        const p = st.players[id]
        out[id] = { name: p.name, won: winners.includes(id), score: totals[id], uid: uidOf(p) }
      }
      return out
    },
    ranked: () => true,
    variant: st => (st.settings.goals ? 'goals' : 'basic'),
    by: st => st.finalRound?.why,
    len: st => st.round,
  },

  // Tend: total points from finalScores (objectives, stalls, badges, neighbor); a tie on points is shared.
  tend: {
    isOver: st => st.phase === 'ended',
    seats: st => {
      const ids = seatIds(st)
      const totals = finalScores(ids.map(id => st.players[id].sheet), ids.map(id => st.players[id].seasonPoints)).map(s => s.total)
      const best = Math.max(...totals)
      const out: Record<string, SeatResult> = {}
      ids.forEach((id, i) => { out[id] = { name: st.players[id].name, won: totals[i] === best, score: totals[i], uid: uidOf(st.players[id]) } })
      return out
    },
    ranked: () => true,
    variant: st => (st.settings.advanced ? 'advanced' : 'basic'),
    len: st => st.table?.round ?? 0,
  },

  // Heat: the winner is first on the podium; score is seats beaten (so a higher score ranks higher, as the stamp reads it).
  heat: {
    isOver: st => st.phase === 'ended',
    seats: st => {
      const ids = seatIds(st)
      const out: Record<string, SeatResult> = {}
      for (const id of ids) {
        const p = st.players[id]
        const place = p.rank > 0 ? p.rank : ids.length
        out[id] = { name: p.name, won: place === 1, score: ids.length - place, bot: p.bot ? true : undefined, uid: uidOf(p) }
      }
      return out
    },
    ranked: () => true,
    variant: st => st.settings.track,
    len: st => st.round,
  },
  // Last Light: co-op, everyone wins or loses together; a prototype, so no board (unrated, like Two Rooms)
  lastLight: {
    isOver: st => st.phase === 'won' || st.phase === 'lost',
    noResult: true,
    seats: st => {
      const out: Record<string, SeatResult> = {}
      for (const id of seatIds(st)) { const p = st.players[id]; out[id] = { name: p.name, won: st.phase === 'won', role: p.commander || undefined, uid: uidOf(p) } }
      return out
    },
    len: st => st.at + 1,
  },
  // Crucible: ranked by VP (the engine's ranking); a prototype, so no board yet (unrated, like Last Light)
  crucible: {
    isOver: st => st.phase === 'over',
    noResult: true,
    seats: st => {
      const won = crWinners(st)
      const out: Record<string, SeatResult> = {}
      for (const id of seatIds(st)) {
        const p = st.players[id]
        out[id] = { name: p.name, won: won.includes(id), score: p.delivered.reduce((n, d) => n + d.vp, 0), bot: p.bot ? true : undefined, uid: uidOf(p) }
      }
      return out
    },
    len: st => st.age,
  },
}

/** A record's id: the room and the time it ended, `ABCDEF-mhx2k9q0`. Matches the rules' regex. */
export function recId(room: string, now: number): string {
  return `${room}-${Math.max(0, Math.floor(now)).toString(36)}`
}

/** The game the host stamps on the room when it ends, so every phone files it under the same id. */
export interface RecStamp extends Partial<RecResults> { id: string; at: number }

/** What the leaderboards rate a game from (stampResults.ts), keyed by seat id. */
export interface RecResults {
  game: string
  variant?: string
  /** won, lost or drew, for each human seat */
  res: Record<string, 'w' | 'l' | 'd'>
  /** a losing seat's placement, in games that rank their seats */
  rk?: Record<string, number>
  /** each seat's side, in team games */
  sd?: Record<string, string>
}

/** The host's write for `rec` on the room: set it the first time the game is over, clear it once play resumes, otherwise
 *  nothing (null). Never in a solo test room. Pass the result to `update()` on the room. */
export function recStamp(
  room: { roomCode?: string; rec?: RecStamp | null; solo?: boolean } | null | undefined,
  isOver: boolean,
  now: number = Date.now(),
  results?: RecResults | null,
): { rec: RecStamp | null } | null {
  if (!room || !room.roomCode) return null
  if (isOver) {
    if (room.rec?.id || room.solo) return null
    return { rec: { id: recId(room.roomCode, now), at: now, ...(results ?? {}) } }
  }
  return room.rec ? { rec: null } : null
}
