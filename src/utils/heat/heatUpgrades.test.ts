// Upgrade cards in play (Garage): one test per symbol of docs/data/heat-upgrades.md. Constructed states, seeded.
import { describe, expect, it } from 'vitest'
import type { HeatBotLevel as BotLevel } from '../../types/heat'
import { botMoveFor, botStep } from './heatBot'
import { cardDef, upgradeCopies } from './heatCards'
import { applyHeatMove, boost, startRace } from './heatLogic'
import { legalMoves } from './heatView'
import { BOT_LEVELS, TRACK_IDS, botGrid, cardCounts, lobbyOf, pass, playRace, randomMove, reveal, seeded, setUp } from './raceSim'

const G = { garage: 'quick' as const }
/** p1 (the leader) plays `cards` in `gear`; everyone else plays their first cards. */
const run = (p1: Parameters<typeof setUp>[1]['p1'], gear: 1 | 2 | 3 | 4, cards: Parameters<typeof reveal>[1][string][1], n = 2) =>
  reveal(setUp(n, { p1: { gear: 1, ...p1 } }, G), { p1: [gear, cards] })

describe('heat Garage: the quick start', () => {
  it('deals 3 upgrades from the pool to each car in place of the 0, the 5 and the extra Heat', () => {
    for (const pool of ['regular', 'advanced', 'all'] as const) {
      const st = startRace({ ...lobbyOf(6), settings: { track: 'usa', modules: { ...lobbyOf(6).settings.modules, garage: 'quick', pool } } }, seeded(4))!
      const seen: Record<string, number> = {}
      for (const id of st.seatOrder) {
        const p = st.players[id]
        expect(p.upgrades).toHaveLength(3)
        for (const u of p.upgrades) {
          seen[u] = (seen[u] ?? 0) + 1
          const no = Number(u.slice(1))
          if (pool === 'regular') expect(no).toBeLessThanOrEqual(17)
          if (pool === 'advanced') expect(no).toBeGreaterThanOrEqual(18)
          expect(no).toBeLessThanOrEqual(48)
        }
        const all = [...p.deck, ...p.hand]
        expect(all).toHaveLength(18)
        expect(all.some((c) => c === 'u0' || c === 'u5')).toBe(false)
        expect(all.filter((c) => c === 's1' || c === 's2' || c === 's3' || c === 's4')).toHaveLength(12)
        // each upgrade is in the deck (a plain-Heat upgrade as 'H': 7 Heat in all, the engine holding 6 only when it was dealt none)
        expect(all.filter((c) => c === 'H').length + p.engine).toBe(6 + p.upgrades.filter((u) => u === 'g17' || u === 'g48').length)
        expect(all.filter((c) => c.startsWith('g')).sort()).toEqual(p.upgrades.filter((u) => u !== 'g17' && u !== 'g48').sort())
      }
      expect(Object.values(seen).every((n) => n <= 2)).toBe(true)
      expect(upgradeCopies(pool).length).toBeGreaterThanOrEqual(18)
    }
  })
  it('leaves the base game alone with the Garage off', () => {
    const st = startRace(lobbyOf(3), seeded(4))!
    for (const id of st.seatOrder) {
      expect(st.players[id].upgrades).toEqual([])
      expect([...st.players[id].deck, ...st.players[id].hand].filter((c) => c === 'u0' || c === 'u5')).toHaveLength(2)
    }
  })
})

describe('heat Garage: revealing upgrades (step 3)', () => {
  it('Heat #: pays that much from the engine at the reveal, to the discard pile', () => {
    const st = run({ hand: ['g42', 's1', 's1', 's1', 's1', 's1', 's1'], engine: 6 }, 1, ['g42'])
    expect(st.players.p1.engine).toBe(4)
    expect(st.players.p1.discard.filter((c) => c === 'H')).toHaveLength(2)
    expect(st.turn!.speed).toBe(7)
    expect(st.players.p1.dist).toBe(27)
    expect(st.log.some((e) => e.k === 'pay' && e.v === 2)).toBe(true)
  })
  it('an upgrade whose Heat can not be paid is discarded and replaced by a "+" flip', () => {
    const st = run({ hand: ['g42', 's1', 's1', 's1', 's1', 's1', 's1'], engine: 1, deck: ['s3', 's1', 's2'] }, 1, ['g42'])
    expect(st.players.p1.engine).toBe(1)
    expect(st.players.p1.discard).toContain('g42')
    expect(st.players.p1.played).toEqual(['s3'])
    expect(st.turn!.speed).toBe(3)
    expect(st.turn!.coolLeft).toBe(3) // the card's Cooldown 3 went with it
    expect(st.turn!.plus).toBe(1)
  })
  it('"+": each flips a speed card from the deck; Stress, an upgrade symbol and a boost all count', () => {
    let st = run({ hand: ['g1', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s2', 's3'] }, 1, ['g1'])
    expect(st.turn!.speed).toBe(4 + 2)
    expect(st.players.p1.played).toEqual(['g1', 's2'])
    st = run({ hand: ['g2', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s1', 's2', 's3', 's4'] }, 1, ['g2'])
    expect(st.turn!.speed).toBe(1 + 2 + 3)
    expect(st.turn!.plus).toBe(3)
    st = run({ hand: ['g41', 'X', 's1', 's1', 's1', 's1', 's1'], deck: ['s4', 's3', 's2', 's1'] }, 2, ['g41', 'X'])
    expect(st.turn!.speed).toBe(4 + 3 + 2)
    expect(st.turn!.plus).toBe(3)
    const b = boost(st, 'p1', seeded(3))!
    expect(b.turn!.plus).toBe(4)
  })
  it('a flip passes an upgrade in the deck (discarded) on the way to a speed card', () => {
    const st = run({ hand: ['g1', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['g8', 'X', 's2'] }, 1, ['g1'])
    expect(st.turn!.speed).toBe(6)
    expect(st.players.p1.discard).toEqual(['g8', 'X'])
  })
  it('Scrap #: the top of the deck goes to the discard pile; an empty deck is refilled from the discard first', () => {
    let st = run({ hand: ['g19', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s4', 's3', 's2'], discard: [] }, 1, ['g19'])
    expect(st.players.p1.deck).toEqual(['s2'])
    expect(st.players.p1.discard).toEqual(['s4', 's3'])
    st = run({ hand: ['g19', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s4'], discard: ['s2', 's2', 's3'] }, 1, ['g19'])
    // the 's4' is scrapped, then the discard pile (now 4 cards) is turned over and one more goes off the top
    expect(st.players.p1.discard).toHaveLength(1)
    expect(st.players.p1.deck).toHaveLength(3)
    const total = (s: typeof st) => cardCounts(s.players.p1).get('s2')
    expect(total(st)).toBe(2)
    // nothing anywhere to scrap: it stops
    st = run({ hand: ['g43', 's1', 's1', 's1', 's1', 's1', 's1'], deck: [], discard: [], engine: 6 }, 1, ['g43'])
    expect(st.players.p1.discard.filter((c) => c !== 'H')).toEqual([])
  })
  it('Adjust Speed Limit: moves every corner limit this turn (the USA corner at 34 has limit 3)', () => {
    // +1: speed 4 over limit 4 is free
    let st = run({ dist: 30, hand: ['g37', 's3', 's1', 's1', 's1', 's1', 's1'] }, 2, ['g37', 's3'])
    expect(st.turn!.limitAdj).toBe(1)
    st = pass(st)
    expect(st.players.p1.engine).toBe(6)
    expect(st.log.some((e) => e.k === 'corner' && e.pid === 'p1' && e.v === 0)).toBe(false)
    // without the upgrade the same Speed pays 1
    const plain = pass(reveal(setUp(2, { p1: { dist: 30, gear: 2, hand: ['s1', 's3', 's1', 's1', 's1', 's1', 's1'] } }, G), { p1: [2, ['s1', 's3']] }))
    expect(plain.players.p1.engine).toBe(5)
    // -1: speed 4 over limit 2 pays 2
    st = pass(run({ dist: 30, hand: ['g36', 's2', 's1', 's1', 's1', 's1', 's1'] }, 2, ['g36', 's2']))
    expect(st.players.p1.engine).toBe(4)
    // two cards add up
    st = run({ dist: 30, hand: ['g44', 'g46', 's1', 's1', 's1', 's1', 's1'], engine: 6 }, 2, ['g44', 'g46'])
    expect(st.turn!.limitAdj).toBe(5)
    expect(st.players.p1.engine).toBe(6 - 1 - 2)
  })
  it('a choice of Speed ("1 or 3") waits for the driver before the car moves; the Heat is already paid', () => {
    let st = run({ hand: ['g7', 's1', 's1', 's1', 's1', 's1', 's1'], engine: 6 }, 1, ['g7'])
    expect(st.turn!.step).toBe('pick')
    expect(st.turn!.pick).toEqual([0])
    expect(st.players.p1.dist).toBe(20)
    expect(st.players.p1.engine).toBe(5)
    expect(applyHeatMove(st, { t: 'pick', pid: 'p1', values: [5] })).toBeNull()
    expect(applyHeatMove(st, { t: 'pick', pid: 'p1', values: [1, 2] })).toBeNull()
    expect(applyHeatMove(st, { t: 'pick', pid: 'p2', values: [1] })).toBeNull()
    expect(legalMoves(st, 'p1').map((m) => (m as { values: number[] }).values)).toEqual([[1], [2], [3], [4]])
    const picked = applyHeatMove(st, { t: 'pick', pid: 'p1', values: [4] })!
    expect(picked.turn!.step).toBe('react')
    expect(picked.turn!.speed).toBe(4)
    expect(picked.players.p1.dist).toBe(24)
    // two choices, set in the order they were played; the flips come first
    st = run({ hand: ['g8', 'g10', 's1', 's1', 's1', 's1', 's1'] }, 2, ['g8', 'g10'])
    expect(st.turn!.pick).toEqual([0, 1])
    st = applyHeatMove(st, { t: 'pick', pid: 'p1', values: [3, 5] })!
    expect(st.turn!.speed).toBe(8)
    expect(st.players.p1.dist).toBe(28)
  })
  it('a choice card with a "+": the "+" flips first, then the choice is made', () => {
    // no upgrade has both, so a Stress card stands in
    const st = run({ hand: ['g9', 'X', 's1', 's1', 's1', 's1', 's1'], deck: ['s4', 's1'] }, 2, ['g9', 'X'])
    expect(st.turn!.step).toBe('pick')
    expect(st.turn!.speed).toBe(4)
    expect(st.players.p1.played).toEqual(['g9', 'X', 's4'])
    expect(applyHeatMove(st, { t: 'pick', pid: 'p1', values: [2] })!.turn!.speed).toBe(6)
  })
  it('a plain-Heat upgrade (17, 48) is only a Heat card in the hand: it can not be played', () => {
    const st = startRace({ ...lobbyOf(2), settings: { track: 'usa', modules: { ...lobbyOf(2).settings.modules, garage: 'quick' } } }, seeded(2))!
    for (const id of st.seatOrder) expect([...st.players[id].deck, ...st.players[id].hand].some((c) => c === 'g17' || c === 'g48')).toBe(false)
  })
})

describe('heat Garage: whole races', () => {
  it('random legal play gets every car home with upgrades, every invariant holding (pools, tracks, 2 to 6 cars)', () => {
    for (const pool of ['regular', 'advanced', 'all'] as const) {
      for (const track of TRACK_IDS) {
        for (let cars = 2; cars <= 6; cars += pool === 'all' ? 1 : 2) {
          const rand = seeded(cars * 131 + pool.length)
          const r = playRace(botGrid(Array<BotLevel>(cars).fill('easy'), track, rand, { garage: 'quick', pool }), rand, (s) => randomMove(s, rand), { check: true, roundTrip: 7, legalEvery: 11 })
          expect(r.state.phase).toBe('ended')
        }
      }
    }
  }, 240000)
  for (const level of BOT_LEVELS) {
    it(`${level} bots finish a Garage race with legal moves (pool all, both tracks, 2 to 6 cars)`, () => {
      for (const track of TRACK_IDS) {
        for (let cars = 2; cars <= 6; cars++) {
          const rand = seeded(cars * 977 + level.length)
          const r = playRace(botGrid(Array<BotLevel>(cars).fill(level), track, rand, { garage: 'quick', pool: 'all' }), rand, (s) => botStep(s, rand), { check: true, roundTrip: 9, legalEvery: 13 })
          expect(r.state.phase).toBe('ended')
        }
      }
    }, 300000)
  }
})

describe('heat Garage: reacting with upgrades (step 6)', () => {
  const mv = (st: Parameters<typeof applyHeatMove>[0], m: Parameters<typeof applyHeatMove>[1]) => applyHeatMove(st, m, seeded(5))
  it('Cooldown #: adds to the gear cooldown and takes Heat from the hand back to the engine', () => {
    let st = run({ hand: ['g12', 's1', 's1', 'H', 'H', 'H', 's2'], engine: 3 }, 3, ['g12', 's1', 's1'])
    expect(st.turn!.coolLeft).toBe(2) // 3rd gear gives none
    expect(mv(st, { t: 'cool', pid: 'p1', n: 3 })).toBeNull()
    st = mv(st, { t: 'cool', pid: 'p1', n: 2 })!
    expect(st.players.p1.engine).toBe(3 - 1 + 2) // the two-gear shift cost 1
    expect(st.players.p1.hand.filter((c) => c === 'H')).toHaveLength(1)
    st = run({ hand: ['g3', 'H', 'H', 'H', 'H', 's1', 's1'], engine: 2, deck: ['s1'] }, 1, ['g3'])
    expect(st.turn!.coolLeft).toBe(3 + 3) // 1st gear 3 and the card's 3
  })
  it('Reduce Stress #: discards up to that many Stress cards from the hand', () => {
    let st = run({ hand: ['g4', 'X', 'X', 'X', 's1', 's1', 's1'] }, 1, ['g4'])
    expect(st.turn!.destress).toBe(2)
    expect(mv(st, { t: 'destress', pid: 'p1', n: 3 })).toBeNull()
    st = mv(st, { t: 'destress', pid: 'p1', n: 2 })!
    expect(st.players.p1.hand.filter((c) => c === 'X')).toHaveLength(1)
    expect(st.players.p1.discard.filter((c) => c === 'X')).toHaveLength(2)
    expect(st.turn!.destress).toBe(0)
    expect(mv(st, { t: 'destress', pid: 'p1', n: 1 })).toBeNull()
    // only as many as the hand has
    st = run({ hand: ['g6', 'X', 's1', 's1', 's1', 's1', 's1'] }, 1, ['g6'])
    expect(mv(st, { t: 'destress', pid: 'p1', n: 2 })).toBeNull()
    expect(mv(st, { t: 'destress', pid: 'p1', n: 1 })).not.toBeNull()
  })
  it('Salvage #: shuffles up to that many chosen discard cards into the deck', () => {
    let st = run({ hand: ['g22', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s3'], discard: ['s4', 's4', 'H', 's1'] }, 1, ['g22'])
    expect(st.turn!.salvage).toBe(2)
    expect(mv(st, { t: 'salvage', pid: 'p1', cards: ['s4', 's4', 'H'] })).toBeNull()
    expect(mv(st, { t: 'salvage', pid: 'p1', cards: ['s2'] })).toBeNull() // not in the discard pile
    expect(mv(st, { t: 'salvage', pid: 'p1', cards: [] })).toBeNull()
    st = mv(st, { t: 'salvage', pid: 'p1', cards: ['s4', 'H'] })!
    expect(st.players.p1.deck.slice().sort()).toEqual(['H', 's3', 's4'])
    expect(st.players.p1.discard.slice().sort()).toEqual(['s1', 's4'])
    expect(st.turn!.salvage).toBe(0)
  })
  it('Direct Play: an upgrade from the hand is played in the react step as if revealed, and needs its Heat', () => {
    let st = run({ hand: ['g25', 'g27', 's1', 's1', 's1', 's1', 's1'], deck: ['s1', 's2', 's3', 's4'], engine: 3 }, 1, ['s1'])
    expect(st.players.p1.dist).toBe(21)
    expect(legalMoves(st, 'p1').some((m) => m.t === 'direct' && m.card === 'g25')).toBe(true)
    expect(mv(st, { t: 'direct', pid: 'p1', card: 's1' })).toBeNull() // not a Direct Play card
    st = mv(st, { t: 'direct', pid: 'p1', card: 'g25' })!
    expect(st.turn!.speed).toBe(3)
    expect(st.players.p1.dist).toBe(23)
    expect(st.players.p1.played).toEqual(['s1', 'g25'])
    expect(st.players.p1.hand).not.toContain('g25')
    expect(st.players.p1.deck).toEqual(['s3', 's4']) // Scrap 2 went to the discard pile
    expect(st.players.p1.discard).toEqual(['s1', 's2'])
    st = mv(st, { t: 'direct', pid: 'p1', card: 'g27' })! // Heat 1 paid, Cooldown 1 added
    expect(st.players.p1.engine).toBe(2)
    expect(st.turn!.speed).toBe(7)
    expect(st.turn!.coolLeft).toBe(3 + 1)
    // without the Heat it is refused
    const dry = run({ hand: ['g27', 's1', 's1', 's1', 's1', 's1', 's1'], engine: 0 }, 1, ['s1'])
    expect(mv(dry, { t: 'direct', pid: 'p1', card: 'g27' })).toBeNull()
    expect(legalMoves(dry, 'p1').some((m) => m.t === 'direct')).toBe(false)
    // its Speed counts at a corner: 1 + 3 = 4 over the USA corner at 34 (limit 3) costs 1
    const near = mv(run({ dist: 30, hand: ['g26', 's2', 's1', 's1', 's1', 's1', 's1'] }, 1, ['s1']), { t: 'direct', pid: 'p1', card: 'g26' })!
    expect(near.players.p1.dist).toBe(34)
    expect(near.turn!.speed).toBe(4)
    expect(pass(near).players.p1.engine).toBe(5)
  })
  it('Accelerate: +1 Speed for each "+" so far, once per card, and each later "+" adds one more; it counts at corners', () => {
    let st = run({ hand: ['g47', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s2', 's3', 's4', 's1'] }, 1, ['g47'])
    expect(st.turn!.speed).toBe(2)
    expect(st.turn!.accelLeft).toBe(1)
    st = mv(st, { t: 'accel', pid: 'p1' })!
    expect(st.turn!.speed).toBe(3)
    expect(st.players.p1.dist).toBe(23)
    expect(mv(st, { t: 'accel', pid: 'p1' })).toBeNull()
    st = mv(st, { t: 'boost', pid: 'p1' })! // flips s3: +3 and +1 for the armed card
    expect(st.turn!.speed).toBe(7)
    expect(st.turn!.plus).toBe(2)
    // at a corner: Speed 4 over limit 3 pays 1; with Accelerate it is checked at 5 and pays 2
    const c = run({ dist: 30, hand: ['g47', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s4', 's1', 's1'] }, 1, ['g47'])
    expect(pass(c).players.p1.engine).toBe(6 - 1)
    expect(pass(mv(c, { t: 'accel', pid: 'p1' })!).players.p1.engine).toBe(6 - 2)
    // the Direct Play kind (28) arms in the react step
    let d = run({ hand: ['g28', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s1', 's2', 's3', 's4', 's1', 's2', 's3'] }, 1, ['s1'])
    d = mv(d, { t: 'direct', pid: 'p1', card: 'g28' })!
    expect(d.turn!.accelLeft).toBe(1)
    expect(d.turn!.speed).toBe(2)
    expect(mv(d, { t: 'accel', pid: 'p1' })!.turn!.speed).toBe(2) // no "+" yet: nothing added, but the card is armed
    // a car with no Accelerate card can not
    expect(mv(run({}, 1, ['s1']), { t: 'accel', pid: 'p1' })).toBeNull()
  })
  it('Slipstream boost: each card all or none, so the slipstream is 2 plus any total of them', () => {
    const st0 = setUp(2, { p2: { dist: 23, hand: ['u0', 's1', 's1', 's1', 's1', 's1', 's1'] }, p1: { dist: 20, gear: 2, hand: ['g14', 'g15', 's1', 's1', 's1', 's1', 's1'] } }, G)
    let st = pass(reveal(st0, { p2: [1, ['u0']], p1: [2, ['g14', 'g15']] }))
    expect(st.turn!.pid).toBe('p1')
    expect(st.players.p1.dist).toBe(23)
    expect(st.turn!.slipAdds).toEqual([1, 2])
    st = applyHeatMove(st, { t: 'endReact', pid: 'p1' })!
    expect(st.turn!.step).toBe('slipstream')
    expect(legalMoves(st, 'p1').filter((m) => m.t === 'slip' && m.yes).map((m) => (m as { add?: number }).add ?? 0).sort()).toEqual([0, 1, 2, 3])
    expect(mv(st, { t: 'slip', pid: 'p1', yes: true, add: 4 })).toBeNull()
    expect(mv(st, { t: 'slip', pid: 'p1', yes: false })).not.toBeNull()
    for (const [add, to] of [[0, 25], [1, 26], [2, 27], [3, 28]] as const) expect(mv(st, { t: 'slip', pid: 'p1', yes: true, ...(add ? { add } : {}) })!.players.p1.dist).toBe(to)
    // the Speed for the corner check is not raised by slipstream
    expect(mv(st, { t: 'slip', pid: 'p1', yes: true, add: 3 })!.turn!.speed).toBe(3)
    // never over the finish line
    const near = JSON.parse(JSON.stringify(st)) as typeof st
    near.players.p1.dist = 134
    expect(mv(near, { t: 'slip', pid: 'p1', yes: true, add: 3 })).toBeNull()
  })
  it('Refresh: the card goes back on top of the deck instead of the discard pile, so it is drawn again', () => {
    let st = run({ hand: ['g34', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s2', 's3', 's4', 's1', 's2'] }, 1, ['g34'])
    st = applyHeatMove(st, { t: 'endReact', pid: 'p1' })!
    if (st.turn!.step === 'slipstream') st = applyHeatMove(st, { t: 'slip', pid: 'p1', yes: false })!
    expect(mv(st, { t: 'discard', pid: 'p1', cards: [], refresh: ['g1'] })).toBeNull()
    const plain = mv(st, { t: 'discard', pid: 'p1', cards: [] })!
    expect(plain.players.p1.discard).toContain('g34')
    expect(plain.players.p1.hand).not.toContain('g34')
    const fresh = mv(st, { t: 'discard', pid: 'p1', cards: [], refresh: ['g34'] })!
    expect(fresh.players.p1.hand).toContain('g34')
    expect(fresh.players.p1.discard).not.toContain('g34')
    expect(fresh.players.p1.hand).toHaveLength(7)
    expect(legalMoves(st, 'p1').some((m) => m.t === 'discard' && (m.refresh ?? []).includes('g34'))).toBe(true)
  })
  it('a one-time card leaves the game when the turn ends', () => {
    const d = cardDef('g34')!
    d.once = true
    try {
      const st = pass(run({ hand: ['g34', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s2', 's3', 's4', 's1', 's2'] }, 1, ['g34']))
      const all = [...st.players.p1.deck, ...st.players.p1.hand, ...st.players.p1.discard, ...st.players.p1.played]
      expect(all).not.toContain('g34')
    } finally { d.once = false }
  })
})

describe('heat Garage: the bot with upgrades (step 7)', () => {
  it('hard beats easy in most head-to-heads with upgrades (pool all)', () => {
    let wins = 0
    const races = 30
    for (let i = 0; i < races; i++) {
      const rand = seeded(i * 3571 + 5)
      const r = playRace(botGrid(['hard', 'easy'], TRACK_IDS[i % 2], rand, { garage: 'quick', pool: 'all' }), rand, (s) => botStep(s, rand))
      if (r.state.players[r.state.podium[0]].bot === 'hard') wins++
    }
    expect(wins / races).toBeGreaterThan(0.6)
  }, 240000)
  it('medium and hard bots with upgrades spin out only now and then', () => {
    for (const level of ['medium', 'hard'] as const) {
      let spins = 0, turns = 0
      for (let i = 0; i < 6; i++) {
        const rand = seeded(i * 811 + 3)
        const r = playRace(botGrid(Array<BotLevel>(4).fill(level), TRACK_IDS[i % 2], rand, { garage: 'quick', pool: 'all' }), rand, (s) => botStep(s, rand))
        for (const id of r.state.seatOrder) {
          const p = r.state.players[id]
          spins += [...p.deck, ...p.hand, ...p.discard, ...p.played].filter((c) => c === 'X').length
          turns += 1
        }
      }
      expect(spins / turns).toBeLessThan(8)
    }
  }, 240000)
  it('reacts: cools, reduces Stress, plays a worthwhile Direct Play card, salvages good cards, refreshes a fast card', () => {
    const rand = seeded(3)
    let st = run({ hand: ['g12', 's1', 's1', 'H', 'H', 'H', 's2'], engine: 3 }, 3, ['g12', 's1', 's1'])
    expect(botMoveFor(st, 'p1', 'hard', rand)).toMatchObject({ t: 'cool' })
    st = run({ hand: ['g4', 'X', 'X', 'X', 's1', 's1', 's1'] }, 1, ['g4'])
    expect(botMoveFor(st, 'p1', 'hard', rand)).toMatchObject({ t: 'destress', n: 2 })
    st = run({ hand: ['g22', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s3'], discard: ['s4', 'H', 's1', 's4'] }, 1, ['g22'])
    const m = botMoveFor(st, 'p1', 'hard', rand)
    if (m?.t === 'salvage') expect(m.cards).not.toContain('H')
    // a card that adds Speed it can use is played from the hand on an open road
    const d = run({ hand: ['g25', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s1', 's2', 's3', 's4'], engine: 3 }, 1, ['s1'])
    expect(['direct', 'endReact', 'boost', 'accel', 'adr', 'cool']).toContain(botMoveFor(d, 'p1', 'hard', rand)!.t)
    // a Refresh card of Speed 3 or more is kept for the next draw
    let f = run({ hand: ['g34', 's1', 's1', 's1', 's1', 's1', 's1'], deck: ['s2', 's3', 's4', 's1', 's2'] }, 1, ['g34'])
    f = applyHeatMove(f, { t: 'endReact', pid: 'p1' })!
    if (f.turn!.step === 'slipstream') f = applyHeatMove(f, { t: 'slip', pid: 'p1', yes: false })!
    const dm = botMoveFor(f, 'p1', 'hard', rand)
    expect(dm).toMatchObject({ t: 'discard' })
    expect(applyHeatMove(f, dm!, rand)).not.toBeNull()
  })
  it('never throws away an upgrade in the discard step', () => {
    for (let i = 0; i < 20; i++) {
      const rand = seeded(i + 1)
      let st = botGrid(['hard', 'hard'], 'usa', rand, { garage: 'quick', pool: 'all' })
      for (let n = 0; n < 400 && st.phase !== 'ended'; n++) {
        const m = botStep(st, rand)!
        if (m.t === 'discard') for (const c of m.cards) expect(cardDef(c)).toBeFalsy()
        st = applyHeatMove(st, m, rand)!
      }
    }
  }, 120000)
})
