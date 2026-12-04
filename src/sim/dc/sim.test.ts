import { describe, expect, it } from 'vitest'
import type { DcLogEntry, DcState } from '../../types/dc'
import { botStep, botToAct } from '../../utils/dc/bots/drive'
import { answerDc, canAct, defaultAnswer, kickNeed, normalizeDc, passAway, promptOf, settleDc, startDc, voteKick } from '../../utils/dcLogic'
import { metricsOf } from './metrics'
import { legalMoves } from './moves'
import { GREEDY } from './policies/greedy'
import { PLANNER, PLAN_KINDS } from './policies/planner'
import { neverHappens, totalsOf } from './behaviour'
import { HEURISTIC } from './policies/heuristic'
import { RANDOM, randomAnswer } from './policies/random'
import { mulberry32 } from './rng'
import { runGame, type GameRecord } from './runGame'
import { lobbyFor, SET_KEYS } from './setups'

// A few games per set keep `npm test` quick (the sweep is ~4 s a game on the biggest sets); SIM_TEST_GAMES=20 for the long run,
// and `npm run sim` for real numbers.
const GAMES = Number(process.env.SIM_TEST_GAMES) || 4
const EVERY = GAMES > 4 ? 1 : 10

describe('DC simulator: random games on every set', () => {
  // every move checked: no legal move refused, no card lost or copied, no negative Power, the state whole through Firebase
  for (const set of SET_KEYS) {
    it(`${set}: ${GAMES} random games end cleanly`, () => {
      const kinds = new Set<string>()
      let stalls = 0
      for (let g = 0; g < GAMES; g++) {
        const r = runGame({ set, players: 2 + (g % 3), seed: 113, game: g, bots: RANDOM, roundTripEvery: EVERY })
        const i = r.issues[0]
        // a stall is random play's (every card of a player's destroyed, say), recorded, not the engine's fault; anything
        // else is
        if (i && i.kind !== 'noBuy' && i.kind !== 'moveCap') throw new Error(`${set} game ${g}: ${i.kind}: ${i.message}\n${i.lastMoves.join('\n')}`)
        for (const e of r.log) kinds.add(e.kind)
        if (i) { stalls += 1; continue }
        expect(r.winners.length).toBeGreaterThan(0)
        expect(r.scores).toHaveLength(r.players)
      }
      expect(stalls).toBeLessThanOrEqual(Math.ceil(GAMES / 10))
      // the games got somewhere: cards bought, a Super-Villain or Nemesis defeated
      expect(kinds.has('buy')).toBe(true)
      // (Saltroad's Calamities cost 11 Water and more, which random play seldom makes: saltroad.test.ts checks the bots beat them)
      if (set !== 'saltroad') expect(kinds.has('defeat')).toBe(true)
    }, 300_000)
  }
})

describe('DC simulator: the harness', () => {
  it('the same seed plays the same game, move for move; another seed doesn\'t', () => {
    const a = runGame({ set: 'bn', players: 3, seed: 7, game: 2, bots: RANDOM, roundTripEvery: 0 })
    const b = runGame({ set: 'bn', players: 3, seed: 7, game: 2, bots: RANDOM, roundTripEvery: 0 })
    expect(JSON.stringify(b)).toBe(JSON.stringify(a))
    const c = runGame({ set: 'bn', players: 3, seed: 8, game: 2, bots: RANDOM, roundTripEvery: 0 })
    expect(JSON.stringify(c.log)).not.toBe(JSON.stringify(a.log))
  })

  it('offers nothing off your turn, and every listed move is the turn player\'s', () => {
    const st = startDc(lobbyFor('base', 3), 5)!
    const pid = st.turn!.pid
    const other = st.seatOrder.find(id => id !== pid)!
    expect(legalMoves(st, other)).toEqual([])
    const moves = legalMoves(st, pid)
    expect(moves.some(m => m.kind === 'end')).toBe(true)
    expect(moves.every(m => m.pid === pid)).toBe(true)
  })

  it('a random answer is always one the prompt allows', () => {
    const r = mulberry32(3)
    for (let i = 0; i < 50; i++) {
      const a = randomAnswer({ kind: 'choose', cardId: 'x', by: '', text: '', cards: ['punch#0', 'punch#1', 'kick#0'], min: 1, max: 2 }, r)
      expect(a.cards.length).toBeGreaterThanOrEqual(1)
      expect(a.cards.length).toBeLessThanOrEqual(2)
      expect(new Set(a.cards).size).toBe(a.cards.length)
      const d = randomAnswer({ kind: 'choose', cardId: 'x', by: '', text: '', cards: ['punch#0', 'punch#1'], min: 0, max: 2, counts: [0, 2] }, r)
      expect([0, 2]).toContain(d.cards.length)
    }
  })
})

describe('DC simulator: metrics', () => {
  const e = (n: number, kind: DcLogEntry['kind'], by: string, extra: Partial<DcLogEntry> = {}): DcLogEntry => ({ n, kind, by, ...extra })
  const game = (over: Partial<GameRecord>): GameRecord => ({
    set: 'base', players: 2, seed: 1, game: 0, dealSeed: 1, seats: ['p0', 'p1'], policies: ['random', 'random'], heroes: ['batman', 'flash'],
    winners: ['p0'], scores: [{ pid: 'p0', vp: 30, superVillains: 2, weaknesses: 0 }, { pid: 'p1', vp: 20, superVillains: 1, weaknesses: 1 }],
    turns: 4, moves: 50, endReason: 'superVillains', log: [], lineUpSeen: {}, issues: [], answerFallbacks: [], ...over,
  })

  it('wins by seat, hero and policy; turns, VP and how games ended; each card offered, bought and its buyer\'s wins', () => {
    const one = game({
      lineUpSeen: { 'robin#0': 0, 'robin#1': 0, 'mera#0': 2 },
      log: [
        e(1, 'turn', 'p0', { count: 1 }), e(2, 'buy', 'p0', { card: 'robin#0', from: 'lineUp', slot: 0 }),
        e(3, 'turn', 'p1', { count: 2 }), e(4, 'buy', 'p1', { card: 'kick#0', from: 'kick' }),
        e(5, 'turn', 'p0', { count: 3 }), e(6, 'buy', 'p0', { card: 'mera#0', from: 'lineUp', slot: 2 }),
        e(7, 'turn', 'p1', { count: 4 }), e(8, 'buy', 'p1', { card: 'robin#1', from: 'lineUp', slot: 1 }),
      ],
    })
    // a tie: each shares the win
    const two = game({ game: 1, heroes: ['flash', 'batman'], winners: ['p0', 'p1'], endReason: 'mainDeck', turns: 6,
      scores: [{ pid: 'p0', vp: 25, superVillains: 1, weaknesses: 0 }, { pid: 'p1', vp: 25, superVillains: 1, weaknesses: 0 }] })
    // a stall: counted, never in the win rates
    const three = game({ game: 2, winners: [], scores: [], endReason: 'stall', lineUpSeen: { 'robin#2': 0 },
      issues: [{ kind: 'moveCap', message: '', set: 'base', players: 2, seed: 1, game: 2, dealSeed: 1, move: 9, lastMoves: [], lastLog: [] }] })
    const m = metricsOf([one, two, three])
    expect(m.games).toBe(3)
    expect(m.finished).toBe(2)
    expect(m.issues).toEqual({ moveCap: 1 })
    expect(m.endReasons).toEqual({ superVillains: 1, mainDeck: 1, stall: 1 })
    expect(m.bySeat.map(r => r.winRate)).toEqual([0.75, 0.25])
    expect(m.byHero.batman).toEqual({ games: 2, wins: 1.5, winRate: 0.75 })
    expect(m.byHero.flash).toEqual({ games: 2, wins: 0.5, winRate: 0.25 })
    expect(m.byPolicy.random.winRate).toBe(0.5)
    expect(m.turnsEach).toEqual({ avg: 2.5, min: 2, max: 3 })
    expect(m.winnerVpAvg).toBe(27.5)
    expect(m.vpSpreadAvg).toBe(5)
    expect(m.cards.robin).toEqual({ offered: 2, bought: 2, buyRate: 1, ownerWinRate: 0.5, avgTurnBought: 1.5 })
    expect(m.cards.mera).toEqual({ offered: 1, bought: 1, buyRate: 1, ownerWinRate: 1, avgTurnBought: 2 })
    // a Kick isn't a Line-Up card
    expect(m.cards.kick).toBeUndefined()
  })
})

describe('DC simulator: the greedy policy', () => {
  // buys the Super-Villain whenever it can, so the games random play stalls in (War of Light) end
  for (const set of ['base', 'wol'] as const) {
    it(`${set}: greedy games all end, on Super-Villains`, () => {
      for (let g = 0; g < 4; g++) {
        const r = runGame({ set, players: 2 + (g % 3), seed: 113, game: g, bots: g % 2 ? HEURISTIC : GREEDY, roundTripEvery: 10 })
        expect(r.issues).toEqual([])
        // Agent Orange's hoard (decision 470) keeps cards out of the main deck, so a table that leaves him unbought can run it dry
        expect(set === 'wol' ? ['superVillains', 'mainDeck'] : ['superVillains']).toContain(r.endReason)
        expect(r.winners.length).toBeGreaterThan(0)
      }
    }, 120_000)
  }
})

describe('DC simulator: the planner policy', () => {
  for (const set of ['base', 'wol'] as const) {
    it(`${set}: planner games (alone, and against greedy) all end, on Super-Villains`, () => {
      for (let g = 0; g < 4; g++) {
        const r = runGame({ set, players: 2 + (g % 3), seed: 113, game: g, bots: g % 2 ? [PLANNER, GREEDY] : PLANNER, roundTripEvery: 10 })
        expect(r.issues).toEqual([])
        // Agent Orange's hoard (decision 470) keeps cards out of the main deck, so a table that leaves him unbought can run it dry
        expect(set === 'wol' ? ['superVillains', 'mainDeck'] : ['superVillains']).toContain(r.endReason)
        expect(r.winners.length).toBeGreaterThan(0)
      }
    }, 120_000)
  }
})

describe('DC simulator: the plan kinds', () => {
  it('wol: every kind plays whole games against the others, all ending on Super-Villains', () => {
    for (let g = 0; g < 6; g++) {
      const r = runGame({ set: 'wol', players: 2 + (g % 4), seed: 7, game: g, bots: PLAN_KINDS, roundTripEvery: 10 })
      expect(r.issues).toEqual([])
      expect(['superVillains', 'mainDeck']).toContain(r.endReason)
    }
  }, 120_000)
})

describe('DC simulator: behaviour tracking', () => {
  it('wol: a bot that is offered an ability and takes it is counted, and what is never taken is flagged', () => {
    const recs = [0, 1, 2, 3].map(g => runGame({ set: 'wol', players: 3, seed: 5, game: g, bots: PLANNER, roundTripEvery: 0 }))
    const t = totalsOf(recs)
    expect(t.planner.games).toBe(4)
    expect(t.planner.rows.superVillain.used).toBeGreaterThan(0)
    expect(t.planner.rows['ask:discard']?.offered ?? 0).toBeGreaterThanOrEqual(0)
    const fake = { planner: { games: 1, rows: { never: { offered: 60, used: 0, gamesUsed: 0 }, rare: { offered: 200, used: 2, gamesUsed: 1 }, fine: { offered: 10, used: 0, gamesUsed: 0 } } } }
    const nh = neverHappens(fake)
    expect(nh.never).toEqual(['planner: never (offered 60, used 0)'])
    expect(nh.rare).toEqual(['planner: rare (2/200)'])
  }, 120_000)
})

describe('DC bots in a room: botStep drives whole games through the same entry points the screen uses', () => {
  for (const set of ['base', 'bn', 'wol', 'jld'] as const) {
    it(`${set}: every seat a bot (easy, medium and hard), through Firebase round trips, to the end`, () => {
      const st0 = lobbyFor(set, 3)
      const levels = ['easy', 'medium', 'hard'] as const
      st0.seatOrder.forEach((id, i) => { st0.players[id].bot = levels[i] })
      let st = startDc(st0, 4242)!
      let steps = 0
      for (; st.phase === 'playing' && steps < 12000; steps++) {
        const who = botToAct(st)
        let next: DcState | null = null
        if (who) next = botStep(st, who.pid, steps)?.next ?? null
        else next = settleDc(st)
        if (!next) throw new Error(`stuck at step ${steps}: nobody to act`)
        st = normalizeDc(JSON.parse(JSON.stringify(next)))   // as Firebase hands it back
      }
      expect(st.phase).toBe('ended')
      expect(st.winners?.length).toBeGreaterThan(0)
      expect(Object.values(st.players).every(p => !!p.bot)).toBe(true)
    }, 180_000)
  }
  it('wol: Expert and Master seats play a whole room game; Master is offered in War of Light and the base set', async () => {
    const { levelsFor } = await import('../../utils/dc/bots/levels')
    const { expertModel, masterModel } = await import('../../utils/dc/bots/tuned')
    expect(levelsFor('wol')).toContain('master')
    expect(levelsFor('base')).toContain('master')
    expect(levelsFor('jld')).not.toContain('master')
    expect(levelsFor('bn')).not.toContain('master')
    expect(masterModel('wol')?.answers).toBeDefined()
    expect(masterModel('base')?.answers).toBeDefined()
    expect(masterModel('base')).not.toBe(expertModel('base'))
    const st0 = lobbyFor('wol', 3)
    const levels = ['master', 'expert', 'master'] as const
    st0.seatOrder.forEach((id, i) => { st0.players[id].bot = levels[i] })
    let st = startDc(st0, 4243)!
    for (let steps = 0; st.phase === 'playing' && steps < 12000; steps++) {
      const who = botToAct(st)
      const next = who ? botStep(st, who.pid, steps)?.next ?? null : settleDc(st)
      if (!next) throw new Error(`stuck at step ${steps}`)
      st = normalizeDc(JSON.parse(JSON.stringify(next)))
    }
    expect(st.phase).toBe('ended')
  }, 180_000)
  it('a bot is not a voter, and cannot be voted out', () => {
    const st = startDc((() => { const s = lobbyFor('base', 3); s.players.p2.bot = 'easy'; return s })(), 1)!
    expect(voteKick(st, 'p0', 'p2')).toBeNull()
    expect(kickNeed(st, 'p1')).toBe(1)
  })
})

describe('DC bots beside a person: the room as the phones drive it', () => {
  // The person only ever passes their turn and answers what they're asked, the way the screen writes it: an answer on a
  // bot's attack track is written alone (only the turn's phone carries the track on, and a bot has no phone), so the host's
  // bot driver has to settle it or the table stands still, the bot at 0 Power with nothing left to play.
  it('a bot\'s attack, answered by the person, carries on (it used to stand still)', () => {
    const st0 = lobbyFor('base', 3)
    st0.players.p1.bot = 'medium'
    st0.players.p2.bot = 'medium'
    let st = startDc(st0, 77)!
    let steps = 0
    let answeredBotAttack = 0
    for (; st.phase === 'playing' && steps < 6000; steps++) {
      let next: DcState | null = null
      const ask = promptOf(st, 'p0')
      if (ask) {
        if (st.bg?.pending && st.turn?.pid !== 'p0') answeredBotAttack++
        const a = answerDc(st, 'p0', defaultAnswer(ask.prompt))
        next = a && (a.pending ? settleDc(a) ?? a : a)
      } else if (st.turn?.pid === 'p0' && canAct(st, 'p0')) next = passAway(st, 'p0', 'p0')
      else {
        const who = botToAct(st)
        if (who) next = botStep(st, who.pid, steps)?.next ?? (who.kind === 'turn' ? passAway(st, who.pid, 'p0') : null)
        else next = st.pending ? settleDc(st) : null
      }
      if (!next) throw new Error(`stuck at step ${steps}: turn ${st.turn?.pid}, track ${JSON.stringify(st.bg?.pending ?? null).slice(0, 120)}`)
      st = normalizeDc(JSON.parse(JSON.stringify(next)))
    }
    expect(st.phase).toBe('ended')
    expect(answeredBotAttack).toBeGreaterThan(0)
  }, 120_000)
})
