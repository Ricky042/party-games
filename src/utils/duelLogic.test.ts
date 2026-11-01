import { describe, it, expect } from 'vitest'
import {
  buildDuelPlayer, buildInitialDuelState, shortName, startDuel, pickWonder, constructCard, discardCard, buildWonder,
  chooseProgress, chooseStarter, destroyCard, buildFromDiscard, cardPrice, wonderPrice, costViewOf, isAccessible,
  scoreFor, slotViews, citySummary, discardValue, wonderOpen, normalizeDuel, duelPatch, playAgain, CAPITAL,
} from './duelLogic'
import { CARDS, AGE1, AGE2, AGE3, GUILDS, WONDERS, PROGRESS } from '../data/duelCards'
import type { DuelState } from '../types/duel'

function rng(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 } }

function lobby(): DuelState {
  const st = buildInitialDuelState('ABCDEF', 'eric', 'Eric')
  st.players.ana = buildDuelPlayer('ana', 'Ana', false)
  ;(st.seatOrder as string[]).push('ana')
  return st
}

/** A game through the draft into Age I (Eric first). */
function playing(seed = 1): DuelState {
  let st = startDuel({ ...lobby(), draftStarts: 'host' }, rng(seed))!
  const r = rng(seed + 1)
  while (st.phase === 'draft') st = pickWonder(st, st.draft!.picker, st.draft!.offer[0], r)!
  return st
}

/** Put a card face up and uncovered at slot 0's place, for a move on it. */
function offer(st: DuelState, cardId: string): { st: DuelState; slot: number } {
  const s: DuelState = JSON.parse(JSON.stringify(st))
  const slot = s.structure.findIndex((_, i) => isAccessible(s, i))
  s.structure[slot] = { ...s.structure[slot], cardId, faceUp: true }
  return { st: s, slot }
}

describe('the data', () => {
  it('has the base game: 23 + 23 + 20 cards, 7 guilds, 12 Wonders, 10 progress tokens', () => {
    expect([AGE1.length, AGE2.length, AGE3.length, GUILDS.length]).toEqual([23, 23, 20, 7])
    expect(Object.keys(WONDERS)).toHaveLength(12)
    expect(Object.keys(PROGRESS)).toHaveLength(10)
  })
  it('chains every card that needs one to a card that gives it, in an earlier Age', () => {
    for (const c of Object.values(CARDS)) {
      if (!c.chainFrom) continue
      const giver = Object.values(CARDS).find(g => g.chainTo === c.chainFrom)
      expect(giver, c.id).toBeDefined()
      expect(giver!.age).toBeLessThan(c.age)
    }
  })
})

describe('saving', () => {
  it('writes what changed, never a player’s presence', () => {
    const before = lobby()
    before.players.ana.connected = false
    const after = startDuel(before, rng(2))!
    const patch = duelPatch(before, after)
    expect(patch.phase).toBe('draft')
    expect(patch['players/eric/coins']).toBe(7)
    expect(Object.keys(patch).some(k => k.endsWith('/connected'))).toBe(false)
    expect(Object.values(patch)).not.toContain(undefined)
  })
})

describe('the draft', () => {
  it('goes A, B, B, A then B, A, A, B, gives each four, and deals Age I for the first player', () => {
    let st = startDuel({ ...lobby(), draftStarts: 'host' }, rng(3))!
    expect(st.phase).toBe('draft')
    expect(st.seatOrder).toEqual(['eric', 'ana'])
    const pickers: string[] = []
    while (st.phase === 'draft') { pickers.push(st.draft!.picker); st = pickWonder(st, st.draft!.picker, st.draft!.offer[0], rng(4))! }
    expect(pickers).toEqual(['eric', 'ana', 'ana', 'eric', 'ana', 'eric', 'eric', 'ana'])
    expect(st.players.eric.wonders).toHaveLength(4)
    expect(st.players.ana.wonders).toHaveLength(4)
    expect(st.phase).toBe('playing')
    expect(st.turn).toBe('eric')
    expect(st.structure).toHaveLength(20)
    expect(st.players.eric.coins).toBe(7)
    expect(st.progressOnBoard).toHaveLength(5)
  })
  it('the last Wonder of a round still has to be picked', () => {
    let st = startDuel({ ...lobby(), draftStarts: 'host' }, rng(3))!
    for (let i = 0; i < 3; i++) st = pickWonder(st, st.draft!.picker, st.draft!.offer[0], rng(4))!
    expect([st.draft!.round, st.draft!.offer.length, st.draft!.picker, st.players.eric.wonders.length]).toEqual([1, 1, 'eric', 1])
    const last = st.draft!.offer[0]
    expect(pickWonder(st, 'ana', last, rng(4))).toBeNull()
    st = pickWonder(st, 'eric', last, rng(4))!
    expect(st.players.eric.wonders.map(w => w.wonderId)).toContain(last)
    expect([st.draft!.round, st.draft!.offer.length, st.draft!.picker]).toEqual([2, 4, 'ana'])
  })
  it('shortens a long name for the screens', () => {
    expect(shortName('Maximiliana Fontaine')).toBe('Maximiliana')
    expect(shortName('Wolfeschlegelstein')).toBe('Wolfeschleg…')
    expect(shortName('  Sam ')).toBe('Sam')
  })
  it('refuses a pick out of turn', () => {
    const st = startDuel({ ...lobby(), draftStarts: 'guest' }, rng(3))!
    expect(pickWonder(st, 'eric', st.draft!.offer[0], rng(1))).toBeNull()
  })
})

describe('prices', () => {
  it('needs nothing for what you make, and buys the rest at 2 plus what they make', () => {
    let st = playing()
    st.players.eric.city = ['lumberYard']
    st.players.ana.city = ['clayPool', 'clayPit']
    // Horse Breeders: clay + wood. Wood is Eric's; clay costs 2 + Ana's 2 clay = 4.
    const p = cardPrice(st, 'eric', CARDS.horseBreeders)
    expect(p.own).toEqual(['wood'])
    expect(p.trade).toEqual([{ resource: 'clay', n: 1, each: 4 }])
    expect(p.coins).toBe(4)
    expect(costViewOf(st, 'eric', p).kind).toBe('trade')
    // with the Clay Reserve, clay is 1
    st = { ...st, players: { ...st.players, eric: { ...st.players.eric, city: ['lumberYard', 'clayReserve'] } } }
    expect(cardPrice(st, 'eric', CARDS.horseBreeders).coins).toBe(1)
  })
  it('makes a card free through its chain', () => {
    const st = playing()
    st.players.eric.city = ['baths']
    const p = cardPrice(st, 'eric', CARDS.aqueduct)
    expect(p.chain).toBe('drop')
    expect(p.coins).toBe(0)
    expect(costViewOf(st, 'eric', p).kind).toBe('chain')
  })
  it('uses a one-of choice where it saves most, and Masonry takes two resources off a blue card', () => {
    const st = playing()
    st.players.eric.city = ['caravansery']                    // wood, clay or stone
    st.players.ana.city = ['quarry', 'stonePit']              // stone costs Eric 4, wood 2
    const p = cardPrice(st, 'eric', CARDS.rostrum)            // stone + wood
    expect(p.coins).toBe(2)                                   // the choice takes stone, wood is bought
    st.players.eric.progress = ['masonry']
    expect(cardPrice(st, 'eric', CARDS.rostrum).coins).toBe(0)
  })
  it('says when you can’t afford it', () => {
    const st = playing()
    st.players.eric.coins = 1
    expect(costViewOf(st, 'eric', cardPrice(st, 'eric', CARDS.palisade)).kind).toBe('short')
  })
})

describe('a turn', () => {
  it('builds a card, pays for it, turns uncovered cards over and passes the turn', () => {
    const { st, slot } = offer(playing(), 'lumberYard')
    const next = constructCard(st, 'eric', slot)!
    expect(next.players.eric.city).toContain('lumberYard')
    expect(next.structure[slot].taken).toBe(true)
    expect(next.turn).toBe('ana')
    next.structure.forEach((s, i) => { if (!s.taken && s.coveredBy.every(j => next.structure[j].taken)) expect(s.faceUp, `slot ${i}`).toBe(true) })
  })
  it('discards for 2 coins plus 1 per yellow card', () => {
    const { st, slot } = offer(playing(), 'lumberYard')
    st.players.eric.city = ['tavern', 'stoneReserve']
    expect(discardValue(st, 'eric')).toBe(4)
    expect(discardCard(st, 'eric', slot)!.players.eric.coins).toBe(7 + 4)
  })
  it('refuses a covered card and a move out of turn', () => {
    const st = playing()
    const covered = st.structure.findIndex((_, i) => !isAccessible(st, i))
    expect(constructCard(st, 'eric', covered)).toBeNull()
    const open = st.structure.findIndex((s, i) => isAccessible(st, i) && s.faceUp)
    expect(constructCard(st, 'ana', open)).toBeNull()
  })
})

describe('science', () => {
  it('a pair of the same symbol earns a progress token from the board', () => {
    const { st, slot } = offer(playing(), 'school')          // a wheel
    st.players.eric.city = ['apothecary']                    // a wheel already
    st.players.eric.coins = 20
    const next = constructCard(st, 'eric', slot)!
    expect(next.pending?.kind).toBe('progress')
    expect(next.turn).toBe('eric')
    const token = next.progressOnBoard[0]
    const after = chooseProgress(next, 'eric', token)!
    expect(after.players.eric.progress).toEqual([token])
    expect(after.progressOnBoard).not.toContain(token)
    expect(after.turn).toBe('ana')
  })
  it('six different symbols win at once', () => {
    const { st, slot } = offer(playing(), 'academy')         // a sundial
    st.players.eric.city = ['apothecary', 'scriptorium', 'pharmacist', 'workshop', 'university']
    st.players.eric.coins = 30
    const next = constructCard(st, 'eric', slot)!
    expect(next.phase).toBe('ended')
    expect(next.winner).toEqual({ id: 'eric', by: 'science' })
  })
})

describe('military', () => {
  it('crossing a token costs the opponent its coins; reaching the capital wins', () => {
    let { st, slot } = offer(playing(), 'walls')             // 2 shields
    st.players.eric.coins = 20
    st.pawn = 1
    let next = constructCard(st, 'eric', slot)!
    expect(next.pawn).toBe(3)
    expect(next.players.ana.coins).toBe(5)                   // the 2-coin token
    expect(next.militaryTokens.some(t => t.at === 3)).toBe(false)
    ;({ st, slot } = offer(playing(), 'walls'))
    st.players.eric.coins = 20
    st.pawn = CAPITAL - 1
    next = constructCard(st, 'eric', slot)!
    expect(next.winner).toEqual({ id: 'eric', by: 'military' })
    expect(next.pawn).toBe(CAPITAL)
  })
  it('the second player pushes the other way', () => {
    const base = playing()
    base.turn = 'ana'
    const { st, slot } = offer(base, 'guardTower')
    expect(constructCard(st, 'ana', slot)!.pawn).toBe(-1)
  })
})

describe('Wonders', () => {
  it('builds one with a card under it, and Play again keeps the turn', () => {
    const { st, slot } = offer(playing(), 'lumberYard')
    st.players.eric.wonders = [{ wonderId: 'sphinx' }, { wonderId: 'pyramids' }, { wonderId: 'colossus' }, { wonderId: 'mausoleum' }]
    st.players.eric.coins = 30
    expect(wonderPrice(st, 'eric', 'sphinx').coins).toBeGreaterThan(0)
    const next = buildWonder(st, 'eric', slot, 'sphinx', rng(9))!
    expect(next.players.eric.wonders[0].builtWith).toBe('lumberYard')
    expect(next.turn).toBe('eric')
  })
  it('the Statue of Zeus discards one of their brown cards; the Mausoleum builds from the discard pile', () => {
    let { st, slot } = offer(playing(), 'lumberYard')
    st.players.eric.wonders = [{ wonderId: 'statueOfZeus' }, { wonderId: 'mausoleum' }]
    st.players.eric.coins = 40
    st.players.ana.city = ['quarry', 'glassworks']
    let next = buildWonder(st, 'eric', slot, 'statueOfZeus', rng(9))!
    expect(next.pending).toEqual({ kind: 'destroy', for: 'eric', options: ['quarry'] })
    next = destroyCard(next, 'eric', 'quarry')!
    expect(next.players.ana.city).toEqual(['glassworks'])
    expect(next.discard).toContain('quarry')
    expect(next.turn).toBe('ana')
    ;({ st, slot } = offer(next, 'clayPool'))
    st.turn = 'eric'
    next = buildWonder(st, 'eric', slot, 'mausoleum', rng(9))!
    expect(next.pending?.kind).toBe('fromDiscard')
    next = buildFromDiscard(next, 'eric', 'quarry')!
    expect(next.players.eric.city).toContain('quarry')
  })
  it('the seventh Wonder puts the last unbuilt one out of the game', () => {
    const { st, slot } = offer(playing(), 'lumberYard')
    st.players.eric.coins = 50
    st.players.eric.wonders = st.players.eric.wonders.map((w, i) => (i < 3 ? { ...w, builtWith: 'x' } : w))
    st.players.ana.wonders = st.players.ana.wonders.map((w, i) => (i < 3 ? { ...w, builtWith: 'x' } : w))
    const last = st.players.eric.wonders[3].wonderId
    const next = buildWonder(st, 'eric', slot, last, rng(9))!
    expect(next.players.ana.wonders[3].out).toBe(true)
    expect(wonderOpen(next, 'ana', next.players.ana.wonders[3].wonderId)).toBe(false)
  })
})

describe('the count', () => {
  it('scores each category, military by the pawn and a point per 3 coins', () => {
    const st = playing()
    st.players.eric.city = ['altar', 'apothecary', 'chamberOfCommerce', 'merchantsGuild', 'press']
    st.players.eric.coins = 10
    st.players.eric.progress = ['philosophy']
    st.players.ana.city = ['tavern', 'stoneReserve']
    st.pawn = 4
    const s = scoreFor(st, 'eric')
    expect(s.blue).toBe(3)
    expect(s.green).toBe(1)
    expect(s.yellow).toBe(3)
    expect(s.purple).toBe(2)          // Ana has the most yellow: 2
    expect(s.progress).toBe(7)
    expect(s.military).toBe(5)
    expect(s.coins).toBe(3)
    expect(scoreFor(st, 'ana').military).toBe(0)
  })
})

/** Play random legal moves to the end. */
function playOut(seed: number): DuelState {
  const r = rng(seed)
  let st = startDuel(lobby(), r)!
  for (let n = 0; n < 2000 && st.phase !== 'ended'; n++) {
    if (st.phase === 'draft') { st = pickWonder(st, st.draft!.picker, st.draft!.offer[Math.floor(r() * st.draft!.offer.length)], r)!; continue }
    const pend = st.pending
    if (pend) {
      const o = pend.options[Math.floor(r() * pend.options.length)]
      st = (pend.kind === 'chooseStarter' ? chooseStarter(st, pend.for, o, r)
        : pend.kind === 'destroy' ? destroyCard(st, pend.for, o)
        : pend.kind === 'fromDiscard' ? buildFromDiscard(st, pend.for, o)
        : chooseProgress(st, pend.for, o))!
      continue
    }
    const me = st.turn
    const open = st.structure.map((_, i) => i).filter(i => isAccessible(st, i) && st.structure[i].faceUp)
    const i = open[Math.floor(r() * open.length)]
    const wonder = st.players[me].wonders.find(w => wonderOpen(st, me, w.wonderId))
    st = (r() < 0.25 && wonder && buildWonder(st, me, i, wonder.wonderId, r))
      || (r() < 0.8 && constructCard(st, me, i))
      || discardCard(st, me, i)!
    // a round trip through Firebase's shape keeps working
    st = normalizeDuel(JSON.parse(JSON.stringify(st)))
  }
  return st
}

describe('whole games', () => {
  it('play to an end, every time, with nothing out of shape', () => {
    const ways = new Set<string>()
    for (let g = 0; g < 60; g++) {
      const st = playOut(100 + g)
      expect(st.phase, `game ${g}`).toBe('ended')
      expect(st.winner).toBeDefined()
      ways.add(st.winner!.by)
      for (const id of st.seatOrder) {
        expect(st.players[id].coins).toBeGreaterThanOrEqual(0)
        const views = slotViews(st, id)
        expect(views).toHaveLength(st.structure.length)
        expect(citySummary(st, id, id).points).toBe(scoreFor(st, id).total)
      }
      expect(JSON.stringify(st)).not.toContain('undefined')
    }
    expect(ways.has('civilian')).toBe(true)
  })
  it('play again: the same two seats, a fresh draft', () => {
    const ended = playOut(7)
    const again = playAgain(ended, rng(8))!
    expect(again.phase).toBe('draft')
    expect(again.winner).toBeUndefined()
    expect(Object.values(again.players).map(p => [p.coins, p.city.length, p.wonders.length])).toEqual([[7, 0, 0], [7, 0, 0]])
    expect(playAgain(again, rng(9))).toBeNull()
  })
})
