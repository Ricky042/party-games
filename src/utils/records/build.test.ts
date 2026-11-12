import { describe, it, expect } from 'vitest'
import { buildRecord, compact } from './build'
import { RESULT_ADAPTERS, recId, recStamp, SPY_WINS } from './adapters'
import { REC_ID_PATTERN } from './legacy'
import type { GameKey } from '../../hooks/gameDefs'
import type { GameRecordV1 } from './types'
import type { GameState, Player } from '../../types/game'
import type { SpyfallGameState } from '../../types/spyfall'
import type { DcState } from '../../types/dc'
import { buildFAPlayer } from '../faGameLogic'
import { buildInitialSkullState, buildSkullPlayer } from '../skullLogic'
import { buildInitialWOEState, buildWOEPlayer } from '../woeGameLogic'
import {
  buildInitialSpyfallState, buildSpyfallPlayer, beginSpyfallSetup, guessSpyfallLocation, resolveSpyfallRoundTimeout,
  castSpyfallVote, resolveSpyfallVoteTimeout,
} from '../spyfallLogic'
import { buildInitialTRBState, buildTRBPlayer } from '../twoRoomsLogic'
import { buildInitialHarmoniesState, buildHarmoniesPlayer, buildHarmoniesBot, startHarmonies } from '../harmoniesLogic'
import { buildDuelPlayer, buildInitialDuelState } from '../duelLogic'
import { buildDcPlayer, buildInitialDcState, buildInitialReworkState, buildInitialOriginsState } from '../dcLogic'
import { buildInitialLotrState, buildLotrPlayer } from '../lotrLogic'
import { GAME_DEFS } from '../../hooks/gameDefs'

const ROOM = 'ABCDEF'
const NOW = 1_763_000_000_000

/** Holds to everything the rules ask of a record, and Firebase gives it back unchanged. */
function checkRecord(rec: GameRecordV1 | null, me: string): GameRecordV1 {
  expect(rec).not.toBeNull()
  const r = rec!
  expect(JSON.parse(JSON.stringify(r))).toEqual(r)
  expect(compact(r)).toEqual(r)
  const walk = (v: unknown) => {
    expect(v).not.toBe(undefined)
    expect(v).not.toBe(null)
    expect(v).not.toBe('')
    if (v && typeof v === 'object') {
      expect(Object.keys(v).length).toBeGreaterThan(0)
      Object.values(v).forEach(walk)
    }
  }
  walk(r)
  expect(r.v).toBe(1)
  expect(r.me).toBe(me)
  expect(r.players[me]).toBeDefined()
  expect(r.n).toBe(Object.keys(r.players).length)
  expect(r.n).toBeGreaterThanOrEqual(1)
  expect(r.n).toBeLessThanOrEqual(20)
  expect(r.room).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
  for (const s of Object.values(r.players)) {
    expect(s.name.length).toBeGreaterThanOrEqual(1)
    expect(s.name.length).toBeLessThanOrEqual(20)
    expect(Object.keys(s).every(k => ['name', 'won', 'score', 'role', 'side', 'uid', 'bot'].includes(k))).toBe(true)
  }
  const allowed = ['v', 'game', 'variant', 'at', 'room', 'n', 'me', 'result', 'by', 'score', 'rank', 'role', 'side', 'len', 'src', 'players']
  expect(Object.keys(r).every(k => allowed.includes(k))).toBe(true)
  return r
}

// ── fixtures, from each game's own builders ───────────────────────────────────────────────────────────────────────

const bp = (id: string, role: string, alive = true) => ({ id, name: id.toUpperCase(), role, displayRole: role, alive } as unknown as Player)
function botc(winner: 'good' | 'evil' | null, phase = 'ended'): GameState {
  return {
    phase, script: 'badMoonRising', winner, dayNumber: 3, goonIsEvil: true,
    players: { a: bp('a', 'chef'), b: bp('b', 'zombuul'), c: bp('c', 'goon', false) },
  } as unknown as GameState
}

function fakeArtist(winner: 'artists' | 'fakeArtist') {
  const st = GAME_DEFS.fakeArtist.initial(ROOM, 'h', 'Hana') as NonNullable<ReturnType<typeof GAME_DEFS.fakeArtist.normalize>>
  st.players.b = buildFAPlayer('b', 'Bo', false, 1)
  st.players.c = buildFAPlayer('c', 'Cy', false, 2)
  st.seatOrder = ['h', 'b', 'c']
  return { ...st, phase: 'ended' as const, fakeArtistId: 'b', winner }
}

function skull(winner: string | null) {
  const st = buildInitialSkullState(ROOM, 'h', 'Hana')
  st.players.b = buildSkullPlayer('b', 'Bo', false, 1)
  st.seatOrder = ['h', 'b']
  st.players.b.tokens = 2
  st.players.h.tokens = 1
  return { ...st, round: 4, winner }
}

function woe(mode: 'ffa' | 'teams') {
  const st = buildInitialWOEState(ROOM, 'h', 'Hana')
  for (const [i, [id, name]] of [['b', 'Bo'], ['c', 'Cy'], ['d', 'Di']].entries()) {
    st.players[id] = buildWOEPlayer(id, name, false, i + 1)
    st.seatOrder.push(id)
  }
  if (mode === 'ffa') {
    st.players.h.score = 10; st.players.b.score = 12; st.players.c.score = 7; st.players.d.score = 12
    return { ...st, mode, phase: 'ended' as const, winnerIds: ['b', 'd'] }
  }
  const team = (memberIds: string[], position: number) => ({ memberIds, alienIndex: 0, position, skipsUsedThisTurn: 0 })
  return { ...st, mode, phase: 'ended' as const, teams: { A: team(['h', 'c'], 16), B: team(['b', 'd'], 11) }, winnerIds: ['h', 'c'] }
}

function spyfallRound(): SpyfallGameState {
  let gs = buildInitialSpyfallState(ROOM, 'h', 'Hana')
  gs.players.b = buildSpyfallPlayer('b', 'Bo', false, 1)
  gs.players.c = buildSpyfallPlayer('c', 'Cy', false, 2)
  gs.seatOrder = ['h', 'b', 'c']
  gs = { ...gs, locationMode: 'preset' }
  gs = { ...gs, ...beginSpyfallSetup(gs) } as SpyfallGameState
  expect(gs.currentRound?.location).toBeTruthy()
  // the Spy is b, for a test that reads the same every run
  const roles = { h: 'Pilot', c: 'Steward' }
  return { ...gs, currentRound: { ...gs.currentRound!, spyId: 'b', roleAssignments: roles } }
}

function trb() {
  const st = buildInitialTRBState(ROOM, 'h', 'Hana')
  st.players.b = buildTRBPlayer('b', 'Bo', false, 1)
  st.seatOrder = ['h', 'b']
  st.players.h = { ...st.players.h, team: 'blue', role: 'president' }
  st.players.b = { ...st.players.b, team: 'red', role: 'bomber' }
  return { ...st, phase: 'ended' as const }
}

function harmonies(withLead: boolean) {
  const st = buildInitialHarmoniesState(ROOM, 'h', 'Hana')
  st.players.bot1 = buildHarmoniesBot('bot1', 'Bot', 'easy', 1)
  st.seatOrder.push('bot1')
  const started = startHarmonies(st, () => 0.42, 0)!
  if (withLead) started.players.h.board[0] = { stack: ['foliage'] } // a lone tree: a point
  return { ...started, phase: 'ended' as const }
}

function duel(winner: { id: string | null; by: 'military' | 'science' | 'politics' | 'civilian'; tieBreak?: boolean }) {
  const st = buildInitialDuelState(ROOM, 'h', 'Hana')
  st.players.b = buildDuelPlayer('b', 'Bo', false)
  st.seatOrder = ['h', 'b']
  return { ...st, phase: 'ended' as const, winner }
}

function dc(build: typeof buildInitialDcState, winners: string[], extra: Partial<DcState> = {}): DcState {
  const st = build(ROOM, 'h', 'Hana')
  for (const [i, [id, name]] of [['b', 'Bo'], ['c', 'Cy']].entries()) {
    st.players[id] = buildDcPlayer(id, name, false, i + 1)
    st.seatOrder.push(id)
  }
  st.players.h.hero = 'superman'; st.players.b.hero = 'batman'; st.players.c.hero = ''
  return {
    ...st, ...extra, phase: 'ended', turnCount: 31, winners,
    scores: [{ pid: 'h', vp: 40, superVillains: 3, weaknesses: 0 }, { pid: 'b', vp: 40, superVillains: 2, weaknesses: 1 }, { pid: 'c', vp: 25, superVillains: 1, weaknesses: 2 }],
  }
}

function lotr(winner: { id: string | null; by: 'quest' | 'races' | 'conquest' | 'regions' }) {
  const st = buildInitialLotrState(ROOM, 'h', 'Hana')
  st.players.b = buildLotrPlayer('b', 'Bo', false)
  st.seatOrder = ['h', 'b']
  st.players.h.side = 'fellowship'
  st.players.b.side = 'sauron'
  return { ...st, phase: 'ended' as const, chapter: 3 as const, winner }
}

// ── the games ─────────────────────────────────────────────────────────────────────────────────────────────────────

describe('records: every game has an adapter', () => {
  it('covers all 12 game keys', () => {
    expect(Object.keys(RESULT_ADAPTERS).sort()).toEqual((Object.keys(GAME_DEFS) as GameKey[]).sort())
  })
  it('is null for every game while it is still in its lobby', () => {
    for (const key of Object.keys(GAME_DEFS) as GameKey[]) {
      const st = GAME_DEFS[key].initial(ROOM, 'h', 'Hana')
      expect(buildRecord(key, st as never, ROOM, 'h', NOW)).toBeNull()
    }
  })
})

describe('records: Clocktower', () => {
  it('reads sides, true characters and the script, like the old stats', () => {
    const b = checkRecord(buildRecord('botc', botc('evil'), ROOM, 'b', NOW), 'b')
    expect(b).toMatchObject({ game: 'botc', variant: 'badMoonRising', result: 'win', role: 'zombuul', side: 'evil', len: 3, n: 3, at: NOW, room: ROOM })
    expect(checkRecord(buildRecord('botc', botc('evil'), ROOM, 'a', NOW), 'a')).toMatchObject({ result: 'loss', side: 'good' })
    // the Goon counts for the side it ended on
    expect(b.players.c).toEqual({ name: 'C', won: true, role: 'goon', side: 'evil' })
  })
  it('is null before the end, with no winner, or for a seat not at the table', () => {
    expect(buildRecord('botc', botc('good', 'day'), ROOM, 'a', NOW)).toBeNull()
    expect(buildRecord('botc', botc(null), ROOM, 'a', NOW)).toBeNull()
    expect(buildRecord('botc', botc('good'), ROOM, 'zz', NOW)).toBeNull()
  })
  it('is null in a solo test room', () => {
    expect(buildRecord('botc', botc('good'), ROOM, 'a', NOW, { solo: true })).toBeNull()
    expect(buildRecord('botc', { ...botc('good'), solo: true } as GameState, ROOM, 'a', NOW)).toBeNull()
  })
  it('carries a seat uid once joins write one', () => {
    const gs = botc('good')
    ;(gs.players.a as unknown as { uid: string }).uid = 'uid-a'
    expect(buildRecord('botc', gs, ROOM, 'b', NOW)!.players.a.uid).toBe('uid-a')
  })
})

describe('records: Fake Artist', () => {
  it('the fake artist wins alone, or loses to everyone else', () => {
    expect(checkRecord(buildRecord('fakeArtist', fakeArtist('fakeArtist'), ROOM, 'b', NOW), 'b')).toMatchObject({ result: 'win', side: 'fakeArtist' })
    expect(checkRecord(buildRecord('fakeArtist', fakeArtist('fakeArtist'), ROOM, 'h', NOW), 'h')).toMatchObject({ result: 'loss', side: 'artist' })
    expect(checkRecord(buildRecord('fakeArtist', fakeArtist('artists'), ROOM, 'c', NOW), 'c')).toMatchObject({ result: 'win', n: 3 })
  })
})

describe('records: Skull', () => {
  it('is over once winner is written, whatever the phase', () => {
    expect(buildRecord('skull', skull(null), ROOM, 'b', NOW)).toBeNull()
    expect(checkRecord(buildRecord('skull', skull('b'), ROOM, 'b', NOW), 'b')).toMatchObject({ result: 'win', score: 2, len: 4 })
    expect(checkRecord(buildRecord('skull', skull('b'), ROOM, 'h', NOW), 'h')).toMatchObject({ result: 'loss', score: 1 })
  })
})

describe('records: What On Earth', () => {
  it('free-for-all: a shared lead is a win, the rest are ranked by score', () => {
    const st = woe('ffa')
    expect(checkRecord(buildRecord('whatOnEarth', st, ROOM, 'd', NOW), 'd')).toMatchObject({ result: 'win', rank: 1, score: 12, variant: 'ffa' })
    expect(checkRecord(buildRecord('whatOnEarth', st, ROOM, 'h', NOW), 'h')).toMatchObject({ result: 'loss', rank: 3, score: 10 })
    expect(buildRecord('whatOnEarth', st, ROOM, 'c', NOW)!.rank).toBe(4)
  })
  it('teams: side is the team and the score its position; no rank', () => {
    const r = checkRecord(buildRecord('whatOnEarth', woe('teams'), ROOM, 'c', NOW), 'c')
    expect(r).toMatchObject({ result: 'win', side: 'A', score: 16, variant: 'teams' })
    expect(r.rank).toBeUndefined()
    expect(checkRecord(buildRecord('whatOnEarth', woe('teams'), ROOM, 'b', NOW), 'b')).toMatchObject({ result: 'loss', side: 'B', score: 11 })
  })
})

describe('records: Spyfall (one round is one record)', () => {
  const kinds = (gs: SpyfallGameState): Record<string, SpyfallGameState> => {
    const vote = (suspect: string) => {
      const withVote = { ...gs, activeVote: { callerPlayerId: 'h', deadline: 0, votes: {} } } as SpyfallGameState
      let s = withVote
      for (const voter of ['h', 'b', 'c'].filter(v => v !== suspect)) s = { ...s, ...castSpyfallVote(s, voter, suspect) } as SpyfallGameState
      return { ...s, ...resolveSpyfallVoteTimeout(s) } as SpyfallGameState
    }
    return {
      spyCaught: vote('b'),
      spyEscapedVote: vote('c'),
      spyGuessedRight: { ...gs, ...guessSpyfallLocation(gs, gs.currentRound!.location) } as SpyfallGameState,
      spyGuessedWrong: { ...gs, ...guessSpyfallLocation(gs, 'Nowhere at all') } as SpyfallGameState,
      timeExpired: { ...gs, ...resolveSpyfallRoundTimeout(gs) } as SpyfallGameState,
    }
  }

  it('is null while the round runs', () => {
    expect(buildRecord('spyfall', spyfallRound(), ROOM, 'h', NOW)).toBeNull()
  })

  it('every way a round ends goes to the side spyfallLogic scores it for', () => {
    const base = spyfallRound()
    for (const [kind, gs] of Object.entries(kinds(base))) {
      expect(gs.roundResult?.kind).toBe(kind)
      const spyWon = SPY_WINS.has(gs.roundResult!.kind)
      // the engine's own scoring agrees: the Spy scored exactly when the Spy won
      expect(gs.players.b.score > 0).toBe(spyWon)
      const spy = checkRecord(buildRecord('spyfall', gs, ROOM, 'b', NOW), 'b')
      const other = checkRecord(buildRecord('spyfall', gs, ROOM, 'h', NOW), 'h')
      expect(spy).toMatchObject({ result: spyWon ? 'win' : 'loss', side: 'spy', by: kind, variant: 'preset' })
      expect(spy.role).toBeUndefined()
      expect(other).toMatchObject({ result: spyWon ? 'loss' : 'win', side: 'nonSpy', role: 'Pilot' })
      expect(other.score).toBeUndefined()
    }
  })
})

describe('records: Two Rooms', () => {
  it('has no winner in its state: result none, with teams and roles', () => {
    const r = checkRecord(buildRecord('twoRooms', trb(), ROOM, 'b', NOW), 'b')
    expect(r).toMatchObject({ result: 'none', role: 'bomber', side: 'red' })
    expect(r.players.h).toEqual({ name: 'Hana', won: false, role: 'president', side: 'blue' })
  })
})

describe('records: Harmonies', () => {
  it('scores from the boards, and flags bots', () => {
    const r = checkRecord(buildRecord('harmonies', harmonies(true), ROOM, 'h', NOW), 'h')
    expect(r).toMatchObject({ result: 'win', rank: 1, variant: 'A' })
    expect(r.score).toBeGreaterThan(0)
    expect(r.players.bot1).toMatchObject({ bot: true, won: false })
    expect(r.players.h.bot).toBeUndefined()
  })
  it('everyone level is a draw', () => {
    const r = checkRecord(buildRecord('harmonies', harmonies(false), ROOM, 'h', NOW), 'h')
    expect(r).toMatchObject({ result: 'draw', score: 0 })
  })
  it('a seat taken over: a plain human seat reads the same', () => {
    const st = harmonies(true)
    st.players.x = buildHarmoniesPlayer('x', 'Xi', false, 2)
    expect(buildRecord('harmonies', st, ROOM, 'x', NOW)!.result).toBe('loss')
  })
})

describe('records: 7 Wonders Duel', () => {
  it('a supremacy win, with no score', () => {
    const r = checkRecord(buildRecord('duel', duel({ id: 'b', by: 'science' }), ROOM, 'h', NOW), 'h')
    expect(r).toMatchObject({ result: 'loss', by: 'science', n: 2 })
    expect(r.score).toBeUndefined()
  })
  it('a civilian win keeps the points; a null winner is a draw', () => {
    expect(checkRecord(buildRecord('duel', duel({ id: 'h', by: 'civilian' }), ROOM, 'h', NOW), 'h')).toMatchObject({ result: 'win', by: 'civilian', score: 0 })
    expect(checkRecord(buildRecord('duel', duel({ id: null, by: 'civilian', tieBreak: true }), ROOM, 'b', NOW), 'b').result).toBe('draw')
  })
  it('names the expansions played', () => {
    const st = { ...duel({ id: 'h', by: 'politics' }), expansions: { pantheon: true, agora: true } }
    expect(buildRecord('duel', st, ROOM, 'h', NOW)!.variant).toBe('pantheon+agora')
  })
})

describe('records: DC, the Rework and Origins', () => {
  it('reads winners, VP and the hero', () => {
    const r = checkRecord(buildRecord('dc', dc(buildInitialDcState, ['h']), ROOM, 'b', NOW), 'b')
    // b tied on VP but lost the Super-Villain tie-break: below the winner
    expect(r).toMatchObject({ result: 'loss', score: 40, rank: 2, role: 'batman', variant: 'base', len: 31 })
    expect(checkRecord(buildRecord('dc', dc(buildInitialDcState, ['h']), ROOM, 'h', NOW), 'h')).toMatchObject({ result: 'win', rank: 1, role: 'superman' })
    // no hero yet: no role
    expect(buildRecord('dc', dc(buildInitialDcState, ['h']), ROOM, 'c', NOW)!.role).toBeUndefined()
  })
  it('a shared win among some players is a win, among all a draw', () => {
    expect(buildRecord('dc', dc(buildInitialDcState, ['h', 'b']), ROOM, 'b', NOW)!.result).toBe('win')
    expect(buildRecord('dc', dc(buildInitialDcState, ['h', 'b', 'c']), ROOM, 'c', NOW)!.result).toBe('draw')
  })
  it('no winners written: a loss for all, still a record', () => {
    const st = dc(buildInitialDcState, [])
    delete st.winners
    expect(checkRecord(buildRecord('dc', st, ROOM, 'h', NOW), 'h').result).toBe('loss')
  })
  it('the variant is the set', () => {
    expect(buildRecord('dc', dc(buildInitialDcState, ['h'], { set: 'jld' }), ROOM, 'h', NOW)!.variant).toBe('jld')
    expect(buildRecord('dc', dc(buildInitialDcState, ['h'], { bn: true }), ROOM, 'h', NOW)!.variant).toBe('bn')
    expect(buildRecord('dc', dc(buildInitialDcState, ['h'], { wol: true }), ROOM, 'h', NOW)!.variant).toBe('wol')
    expect(checkRecord(buildRecord('dcRework', dc(buildInitialReworkState, ['h']), ROOM, 'h', NOW), 'h')).toMatchObject({ game: 'dcRework', variant: 'rework' })
    expect(checkRecord(buildRecord('dcOrigins', dc(buildInitialOriginsState, ['c']), ROOM, 'c', NOW), 'c')).toMatchObject({ game: 'dcOrigins', variant: 'origins', result: 'win' })
  })
})

describe('records: Lord of the Rings Duel', () => {
  it('a win, a loss and a draw on regions', () => {
    expect(checkRecord(buildRecord('lotr', lotr({ id: 'h', by: 'quest' }), ROOM, 'h', NOW), 'h')).toMatchObject({ result: 'win', side: 'fellowship', by: 'quest', len: 3 })
    expect(checkRecord(buildRecord('lotr', lotr({ id: 'h', by: 'quest' }), ROOM, 'b', NOW), 'b')).toMatchObject({ result: 'loss', side: 'sauron' })
    expect(checkRecord(buildRecord('lotr', lotr({ id: null, by: 'regions' }), ROOM, 'b', NOW), 'b').result).toBe('draw')
  })
})

describe('records: compact', () => {
  it('drops undefined, null, empty strings, NaN and empty objects, keeps false and 0', () => {
    expect(compact({ a: undefined, b: null, c: '', d: { e: {} }, f: [], g: false, h: 0, i: NaN, j: { k: 1 } })).toEqual({ g: false, h: 0, j: { k: 1 } })
  })
  it('cuts names and strings to the rules\' limits', () => {
    const st = skull('b')
    st.players.b.name = 'A very long name indeed, far too long'
    expect(buildRecord('skull', st, ROOM, 'b', NOW)!.players.b.name).toHaveLength(20)
  })
})

describe('records: ids and the host\'s stamp', () => {
  it('recId matches the rules\' pattern', () => {
    expect(recId(ROOM, NOW)).toMatch(REC_ID_PATTERN)
    expect(recId('Z9Z9Z9', 0)).toMatch(REC_ID_PATTERN)
    expect(recId(ROOM, 8.64e15)).toMatch(REC_ID_PATTERN) // the largest date there is
    expect(recId(ROOM, NOW)).toBe(`${ROOM}-${NOW.toString(36)}`)
  })
  it('stamps once when the game ends, clears it when play resumes', () => {
    expect(recStamp({ roomCode: ROOM }, true, NOW)).toEqual({ rec: { id: recId(ROOM, NOW), at: NOW } })
    expect(recStamp({ roomCode: ROOM, rec: { id: 'x', at: 1 } }, true, NOW)).toBeNull()
    expect(recStamp({ roomCode: ROOM, rec: { id: 'x', at: 1 } }, false, NOW)).toEqual({ rec: null })
    expect(recStamp({ roomCode: ROOM }, false, NOW)).toBeNull()
    expect(recStamp({ roomCode: ROOM, rec: null }, false, NOW)).toBeNull()
  })
  it('never stamps a solo room or one without a code', () => {
    expect(recStamp({ roomCode: ROOM, solo: true }, true, NOW)).toBeNull()
    expect(recStamp({}, true, NOW)).toBeNull()
    expect(recStamp(null, true, NOW)).toBeNull()
  })
})
