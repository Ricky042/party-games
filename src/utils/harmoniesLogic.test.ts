import { describe, it, expect } from 'vitest'
import {
  buildInitialHarmoniesState, buildHarmoniesPlayer, startHarmonies, canPlace, legalSpaces, takeDish, placeToken, discardToken,
  takeCard, placeCube, habitatMatches, undo, canEndTurn, endTurn, emptyBoard, harmoniesPatch, normalizeHarmonies, turnsLeft, skipTurn,
  pickSpirit, stackMatches,
} from './harmoniesLogic'
import { scoreBoard, scorePlayer, riverPoints, harmoniesWinners } from './harmoniesScore'
import { ANIMAL_CARDS, CARD_BY_ID, SPIRIT_BY_ID } from '../data/harmoniesCards'
import { indexAt, rotateAxial } from '../components/harmonies/hexGrid'
import type { BoardSide, HarmoniesState, Space, TokenColour } from '../types/harmonies'

/** A repeatable random source, so a whole game can be replayed in a test. */
function rng(seed: number) {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
}

function room(players = 2, side: BoardSide = 'A'): HarmoniesState {
  const st = buildInitialHarmoniesState('ABCDEF', 'p0', 'P0')
  for (let i = 1; i < players; i++) { st.players[`p${i}`] = buildHarmoniesPlayer(`p${i}`, `P${i}`, false, i); st.seatOrder.push(`p${i}`) }
  st.side = side
  return startHarmonies(st, rng(7))!
}

const sp = (...stack: TokenColour[]): Space => ({ stack })
const boardWith = (side: BoardSide, fill: Record<number, TokenColour[]>): Space[] => emptyBoard(side).map((s, i) => (fill[i] ? { stack: fill[i] } : s))

describe('Harmonies: setting up', () => {
  it('deals five dishes of three from 120 tokens, and a row of five cards', () => {
    const st = room(3)
    expect(st.phase).toBe('playing')
    expect(st.supply).toHaveLength(5)
    expect(st.supply.every(d => d.length === 3)).toBe(true)
    expect(st.bag).toHaveLength(105)
    expect(st.bagCount).toBe(105)
    expect(st.row.filter(Boolean)).toHaveLength(5)
    expect(new Set([...st.row, ...st.deck]).size).toBe(ANIMAL_CARDS.length)
    expect(st.players.p0.board).toHaveLength(23)
    expect(room(2, 'B').players.p0.board).toHaveLength(25)
    expect(st.turn).toBe('p0')
  })
})

describe('Harmonies: stacking', () => {
  it('follows the stacking rules', () => {
    const all: TokenColour[] = ['water', 'mountain', 'trunk', 'foliage', 'field', 'building']
    for (const c of all) expect(canPlace(sp(), c)).toBe(true)
    // nothing on water, fields or foliage
    for (const c of all) {
      expect(canPlace(sp('water'), c)).toBe(false)
      expect(canPlace(sp('field'), c)).toBe(false)
      expect(canPlace(sp('foliage'), c)).toBe(false)
      expect(canPlace(sp('trunk', 'foliage'), c)).toBe(false)
    }
    // mountains up to three
    expect(canPlace(sp('mountain'), 'mountain')).toBe(true)
    expect(canPlace(sp('mountain', 'mountain'), 'mountain')).toBe(true)
    expect(canPlace(sp('mountain', 'mountain', 'mountain'), 'mountain')).toBe(false)
    // trunks up to two, foliage on one or two trunks
    expect(canPlace(sp('trunk'), 'trunk')).toBe(true)
    expect(canPlace(sp('trunk', 'trunk'), 'trunk')).toBe(false)
    expect(canPlace(sp('trunk'), 'foliage')).toBe(true)
    expect(canPlace(sp('trunk', 'trunk'), 'foliage')).toBe(true)
    expect(canPlace(sp('mountain'), 'foliage')).toBe(false)
    // a building goes on one mountain, trunk or building
    expect(canPlace(sp('mountain'), 'building')).toBe(true)
    expect(canPlace(sp('trunk'), 'building')).toBe(true)
    expect(canPlace(sp('building'), 'building')).toBe(true)
    expect(canPlace(sp('mountain', 'mountain'), 'building')).toBe(false)
    expect(canPlace(sp('building', 'building'), 'building')).toBe(false)
    // nothing on an animal
    expect(canPlace({ stack: ['mountain'], cube: 'goat' }, 'mountain')).toBe(false)
  })
})

describe('Harmonies: a turn', () => {
  it('takes a dish, places three, undoes exactly, and passes the turn', () => {
    let st = room(2)
    expect(takeDish(st, 'p1', 0)).toBe(null) // not their turn
    const dish = [...st.supply[2]]
    st = takeDish(st, 'p0', 2)!
    expect(st.hand).toMatchObject({ spot: 2, tokens: dish })
    expect(st.supply[2]).toEqual([])
    expect(takeDish(st, 'p0', 1)).toBe(null) // one dish a turn
    expect(canEndTurn(st, 'p0')).toBe(false)

    st = placeToken(st, 'p0', 0, 0)!
    st = placeToken(st, 'p0', 1, 1)!
    expect(placeToken(st, 'p0', 1, 2)).toBe(null) // that token is already down
    const before = st
    st = placeToken(st, 'p0', 2, 2)!
    expect(canEndTurn(st, 'p0')).toBe(true)
    st = undo(st, 'p0')!
    expect(st).toEqual(before)
    st = placeToken(st, 'p0', 2, 2)!

    const bag = st.bag.length
    st = endTurn(st, 'p0')!
    expect(st.turn).toBe('p1')
    expect(st.hand).toBeUndefined()
    expect(st.supply[2]).toHaveLength(3)
    expect(st.bag).toHaveLength(bag - 3)
    expect(st.lastMove).toMatchObject({ by: 'p0', spot: 2, spaces: [0, 1, 2] })
    expect(st.players.p0.board.filter(s => s.stack.length).length).toBe(3)
  })

  it('undoes all the way back to the dish', () => {
    const start = room(2)
    let st = takeDish(start, 'p0', 0)!
    st = placeToken(st, 'p0', 0, 5)!
    st = undo(st, 'p0')!
    st = undo(st, 'p0')!
    expect(st).toEqual(start)
    expect(undo(st, 'p0')).toBe(null)
  })

  it('lets a token with no space go back in the box', () => {
    let st = room(1)
    st.players.p0.board = emptyBoard('A').map(() => ({ stack: ['water'] }))
    st.supply[0] = ['field', 'field', 'field']
    st = takeDish(st, 'p0', 0)!
    expect(legalSpaces(st.players.p0.board, 'field')).toEqual([])
    st = discardToken(st, 'p0', 0)!
    st = discardToken(st, 'p0', 1)!
    st = discardToken(st, 'p0', 2)!
    expect(canEndTurn(st, 'p0')).toBe(true)
    expect(endTurn(st, 'p0')!.lastMove!.spaces).toEqual([])
  })
})

describe('Harmonies: animal cards', () => {
  it('takes one card a turn, holds at most four, and puts it back on undo', () => {
    let st = room(2)
    const [a, b] = st.row
    st = takeCard(st, 'p0', a)!
    expect(st.row[0]).toBe('')
    expect(st.players.p0.cards).toEqual([{ cardId: a, cubesLeft: CARD_BY_ID[a].scores.length }])
    expect(takeCard(st, 'p0', b)).toBe(null) // one a turn
    expect(undo(st, 'p0')!.row[0]).toBe(a)

    const full = room(2)
    full.players.p0.cards = ['fox', 'owl', 'bee', 'hare'].map(cardId => ({ cardId, cubesLeft: 2 }))
    expect(takeCard(full, 'p0', full.row[0])).toBe(null)
  })

  it('finds a habitat in each of its six turns, and never the same animal space twice', () => {
    const fox = CARD_BY_ID.fox // field (the animal), next to a tree
    const centre = indexAt('A', 2, 1)
    for (let t = 0; t < 6; t++) {
      const [dq, dr] = rotateAxial(1, 0, t)
      const tree = indexAt('A', 2 + dq, 1 + dr)
      const board = boardWith('A', { [centre]: ['field'], [tree]: ['trunk', 'foliage'] })
      const m = habitatMatches('A', board, fox)
      expect(m).toHaveLength(1)
      expect(m[0].animal).toBe(centre)
    }
    // a cube on the animal's space uses that place up
    const tree = indexAt('A', 3, 1)
    const used = boardWith('A', { [centre]: ['field'], [tree]: ['trunk', 'foliage'] })
    used[centre].cube = 'fox'
    expect(habitatMatches('A', used, fox)).toEqual([])
  })

  it('places a cube, uncovers the score, and finishes the card at the end of the turn', () => {
    let st = room(1)
    const centre = indexAt('A', 2, 1), tree = indexAt('A', 3, 1)
    st.players.p0.board = boardWith('A', { [centre]: ['field'], [tree]: ['trunk', 'foliage'] })
    st.players.p0.cards = [{ cardId: 'fox', cubesLeft: 1 }]
    expect(placeCube(st, 'p0', 'fox', tree)).toBe(null) // the animal goes on the field
    st = placeCube(st, 'p0', 'fox', centre)!
    expect(st.players.p0.board[centre].cube).toBe('fox')
    expect(st.players.p0.cards[0].cubesLeft).toBe(0)
    expect(scorePlayer(st, 'p0').scores.animals).toBe(14) // the fox's top value
    expect(placeCube(st, 'p0', 'fox', centre)).toBe(null)
    // undo gives the cube back
    expect(undo(st, 'p0')!.players.p0.cards[0].cubesLeft).toBe(1)

    st = takeDish(st, 'p0', 0)!
    for (let slot = 0; slot < 3; slot++) {
      const colour = st.hand!.tokens[slot]
      const free = legalSpaces(st.players.p0.board, colour)
      st = free.length ? placeToken(st, 'p0', slot, free[0])! : discardToken(st, 'p0', slot)!
    }
    st = endTurn(st, 'p0')!
    expect(st.players.p0.cards).toEqual([])
    expect(st.players.p0.finished).toEqual(['fox'])
    expect(scorePlayer(st, 'p0').scores.animals).toBe(14)
  })
})

describe('Harmonies: buildings in a habitat', () => {
  it('accepts a building on any base, whichever one the card draws', () => {
    expect(stackMatches(['trunk', 'building'], ['mountain', 'building'])).toBe(true)
    expect(stackMatches(['building', 'building'], ['mountain', 'building'])).toBe(true)
    expect(stackMatches(['mountain', 'building'], ['trunk', 'building'])).toBe(true)
    expect(stackMatches(['building'], ['mountain', 'building'])).toBe(false)        // a base alone isn't a building
    expect(stackMatches(['mountain', 'mountain'], ['mountain', 'building'])).toBe(false)
    expect(stackMatches(['trunk', 'foliage'], ['trunk', 'trunk', 'foliage'])).toBe(false) // everything else is exact

    // the bat: a building next to a tall tree. Built on a trunk, it still counts.
    const here = indexAt('A', 2, 1), tree = indexAt('A', 3, 1)
    const board = boardWith('A', { [here]: ['trunk', 'building'], [tree]: ['trunk', 'trunk', 'foliage'] })
    expect(habitatMatches('A', board, CARD_BY_ID.bat).map(m => m.animal)).toEqual([here])
  })
})

describe('Harmonies: Nature\'s Spirits', () => {
  function spiritRoom() {
    const st = buildInitialHarmoniesState('ABCDEF', 'p0', 'P0')
    st.players.p1 = buildHarmoniesPlayer('p1', 'P1', false, 1); st.seatOrder.push('p1')
    st.spirits = true
    return startHarmonies(st, rng(9))!
  }

  it('deals two to each player, and starts once everyone has kept one', () => {
    let st = spiritRoom()
    expect(st.phase).toBe('spirits')
    const [a] = st.players.p0.spiritChoice!
    expect(new Set([...st.players.p0.spiritChoice!, ...st.players.p1.spiritChoice!]).size).toBe(4)
    expect(pickSpirit(st, 'p0', 'not-a-spirit')).toBe(null)
    st = pickSpirit(st, 'p0', a)!
    expect(st.phase).toBe('spirits')
    expect(st.players.p0.cards).toEqual([{ cardId: a, cubesLeft: 1 }])   // it counts as one of the four
    st = pickSpirit(st, 'p1', st.players.p1.spiritChoice![1])!
    expect(st.phase).toBe('playing')
    expect(st.players.p1.spiritChoice).toBeUndefined()
  })

  it('scores the bonus only once the spirit\'s cube is on the board', () => {
    let st = spiritRoom()
    st.players.p0.spiritChoice = ['tortoise', 'stag']
    st = pickSpirit(st, 'p0', 'tortoise')!
    st = pickSpirit(st, 'p1', st.players.p1.spiritChoice![0])!
    // the tortoise: water next to a field; 1 point for each water space
    const water = indexAt('A', 2, 1), field = indexAt('A', 3, 1)
    st.players.p0.board = boardWith('A', { [water]: ['water'], [field]: ['field'], 0: ['water'], 1: ['water'] })
    expect(scorePlayer(st, 'p0').scores.spirit).toBe(0)
    st = placeCube(st, 'p0', 'tortoise', water)!
    const score = scorePlayer(st, 'p0')
    expect(score.scores.spirit).toBe(3 * SPIRIT_BY_ID.tortoise.points)
    expect(score.scores.animals).toBe(0)   // the cube itself is worth nothing
    expect(score.total).toBe(score.scores.water + score.scores.spirit)
  })

  it('is off unless the host turns it on', () => {
    const st = room(2)
    expect(st.phase).toBe('playing')
    expect(st.players.p0.spiritChoice).toBeUndefined()
    expect(scorePlayer(st, 'p0').scores.spirit).toBe(0)
  })
})

describe('Harmonies: the end', () => {
  it('plays a whole game to its end, with everyone taking the same number of turns', () => {
    for (const n of [1, 2, 3, 4]) {
      let st = room(n)
      const turns: Record<string, number> = {}
      let guard = 0
      while (st.phase !== 'ended' && guard++ < 500) {
        const pid = st.turn
        const spot = st.supply.findIndex(d => d.length > 0)
        st = takeDish(st, pid, spot)!
        for (let slot = 0; slot < st.hand!.tokens.length; slot++) {
          const free = legalSpaces(st.players[pid].board, st.hand!.tokens[slot])
          st = free.length ? placeToken(st, pid, slot, free[0])! : discardToken(st, pid, slot)!
        }
        st = endTurn(st, pid)!
        turns[pid] = (turns[pid] ?? 0) + 1
      }
      expect(st.phase).toBe('ended')
      expect(st.endTrigger).toBeDefined()
      expect(new Set(Object.values(turns)).size).toBe(1)
      const { totals, winners } = harmoniesWinners(st)
      expect(Object.keys(totals)).toHaveLength(n)
      expect(winners.length).toBeGreaterThanOrEqual(1)
    }
  })

  it('lets the host skip an away player, taking back what they had started', () => {
    const start = room(3)
    const mid = placeToken(takeDish(takeCard(start, 'p0', start.row[0])!, 'p0', 1)!, 'p0', 0, 3)!
    const after = skipTurn(mid)!
    expect(after.turn).toBe('p1')
    expect(after.hand).toBeUndefined()
    expect(after.supply).toEqual(start.supply)
    expect(after.row).toEqual(start.row)
    expect(after.players.p0).toEqual(start.players.p0)
  })

  it('names who still plays in the last round', () => {
    const st = room(3)
    st.phase = 'lastRound'
    st.turn = 'p1'
    expect(turnsLeft(st)).toEqual(['p1', 'p2'])
  })
})

describe('Harmonies: scoring', () => {
  it('scores trees, mountains, fields and buildings', () => {
    const b = boardWith('A', {
      0: ['foliage'], 1: ['trunk', 'foliage'], 2: ['trunk', 'trunk', 'foliage'], 3: ['trunk'],   // 1 + 3 + 7, and a bare trunk
      9: ['mountain', 'mountain'], 10: ['mountain', 'mountain', 'mountain'],                       // 3 + 7 (they touch)
      22: ['mountain'],                                                                           // alone: 0
      18: ['field'], 19: ['field'],                                                               // one field: 5
      21: ['field'],                                                                              // a lone field: 0
    })
    const s = scoreBoard('A', b)
    expect(s.trees).toBe(11)
    expect(s.mountains).toBe(10)
    expect(s.fields).toBe(5)
    expect(s.fieldGroups).toHaveLength(1)
    expect(s.labels.trees).toEqual({ 0: '1', 1: '3', 2: '7' })

    // a building scores with three colours round it, and a red token alone is not a building
    const mid = indexAt('A', 2, 1)
    const around = [indexAt('A', 3, 1), indexAt('A', 3, 0), indexAt('A', 2, 0)]
    const built = boardWith('A', { [mid]: ['mountain', 'building'], [around[0]]: ['water'], [around[1]]: ['field'], [around[2]]: ['foliage'] })
    expect(scoreBoard('A', built).buildings).toBe(5)
    const twoColours = boardWith('A', { [mid]: ['mountain', 'building'], [around[0]]: ['water'], [around[1]]: ['field'], [around[2]]: ['field'] })
    expect(scoreBoard('A', twoColours).buildings).toBe(0)
    const base = boardWith('A', { [mid]: ['building'], [around[0]]: ['water'], [around[1]]: ['field'], [around[2]]: ['foliage'] })
    expect(scoreBoard('A', base).buildings).toBe(0)
  })

  it('scores the longest river on side A and islands on side B', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map(riverPoints)).toEqual([0, 0, 2, 5, 8, 11, 15, 19, 23])
    // a river of four down the first column, and a separate pair
    const a = boardWith('A', { 0: ['water'], 1: ['water'], 2: ['water'], 3: ['water'], 20: ['water'], 21: ['water'] })
    const sa = scoreBoard('A', a)
    expect(sa.river).toHaveLength(4)
    expect(sa.water).toBe(8)

    // side B: a column of water (column 3) cuts the board into two islands
    const fill: Record<number, TokenColour[]> = {}
    for (let i = 0; i < 25; i++) fill[i] = ['field']
    for (const i of [11, 12, 13]) fill[i] = ['water']
    // columns 2 and 4 still touch round the short column's ends, so close those gaps with water too
    for (const i of [7, 10, 14, 17]) fill[i] = ['water']
    const sb = scoreBoard('B', boardWith('B', fill))
    expect(sb.islands.length).toBeGreaterThanOrEqual(2)
    expect(sb.water).toBe(sb.islands.length * 5)
    // no water at all: no islands
    const dry: Record<number, TokenColour[]> = {}
    for (let i = 0; i < 25; i++) dry[i] = ['field']
    expect(scoreBoard('B', boardWith('B', dry)).water).toBe(0)
  })
})

describe('Harmonies: saving to Firebase', () => {
  it('sends only what changed, and never a player\'s connection', () => {
    const a = room(2)
    const b = placeToken(takeDish(a, 'p0', 1)!, 'p0', 0, 4)!
    b.players.p1.connected = false
    const patch = harmoniesPatch(a, b)
    expect(Object.keys(patch).sort()).toEqual(['hand', 'players/p0/board', 'supply'])
    expect(harmoniesPatch(b, endTurn(placeToken(placeToken(b, 'p0', 1, 5)!, 'p0', 2, 6)!, 'p0')!).hand).toBe(null)
    expect(JSON.stringify(patch)).not.toContain('undefined')
  })

  it('reads back a state Firebase has stripped of its empty lists', () => {
    const st = takeDish(room(2), 'p0', 0)!
    // what Firebase gives back: no empty arrays, no empty objects
    const strip = (v: unknown): unknown => {
      if (Array.isArray(v)) { const o = v.map(strip); return o.every(x => x === undefined) ? undefined : o }
      if (v && typeof v === 'object') {
        const o: Record<string, unknown> = {}
        for (const [k, x] of Object.entries(v)) { const y = strip(x); if (y !== undefined) o[k] = y }
        return Object.keys(o).length ? o : undefined
      }
      return v
    }
    const back = normalizeHarmonies(strip(st))
    expect(back.supply).toEqual(st.supply)
    expect(back.players.p0.board).toEqual(st.players.p0.board)
    expect(back.hand).toEqual(st.hand)
    expect(back.row).toEqual(st.row)
  })
})
