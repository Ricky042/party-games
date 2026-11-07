import { describe, expect, it } from 'vitest'
import type { DcAnswer, DcState } from '../../types/dc'
import {
  activateDcAbility, answerDc, buildDcPlayer, buildInitialDcState, dcAbilities, dcToLobby, endTurn, normalizeDc, playCard, priceOf,
  setDcBaseOptions, setDcOptions, startDc,
} from '../dcLogic'
import { MAIN_DECK, SUPER_VILLAINS, dcCard, dcHero, heroesIn } from '../../data/dcCards'
import { BN_REVISED, revisedCard } from '../../data/dcBnRevised'

function lobby(n: number, bn: boolean): DcState {
  const st = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat'][i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  return setDcBaseOptions(st, bn ? { bn: true, draft: false } : {}) as DcState
}

/** A two-player game with the turn on p0, these hands, empty discard piles, heroes whose abilities add nothing here. */
function table(hands: Record<string, string[]>, bn = true): DcState {
  const st = startDc(lobby(2, bn), 7) as DcState
  st.turn!.pid = 'p0'
  for (const pid of st.seatOrder) {
    st.players[pid].discard = []
    st.players[pid].hand = hands[pid] ?? []
    st.players[pid].hero = 'wonderWoman'
    st.players[pid].deck = Array.from({ length: 10 }, (_, i) => `punch#${pid}${i}`)
  }
  return st
}

const answer = (st: DcState, pid: string, a: Partial<DcAnswer>) => answerDc(st, pid, { cards: [], ...a }) as DcState
const play = (st: DcState, ...cards: string[]) => cards.reduce((s, c) => playCard(s, 'p0', c)!, st)

describe('The base set, revised: the cards', () => {
  it('28 of the 52 main-deck cards and 3 Super-Villains, each a real base card; Rise matches the text', () => {
    const main = new Set(MAIN_DECK.map(c => c.id))
    const sv = new Set(SUPER_VILLAINS.map(c => c.id))
    const ids = Object.keys(BN_REVISED)
    // #279: every base card in one of the set's decks; 45 of the 52 revised
    expect(ids.filter(id => main.has(id))).toHaveLength(45)
    expect(ids.filter(id => sv.has(id))).toEqual(['darkseid', 'sinestro', 'blackManta'])
    for (const id of ids) {
      expect(main.has(id) || sv.has(id)).toBe(true)
      const c = revisedCard(dcCard(id))
      expect(!!c.rise).toBe(/(^|\n|\. )Rise\./.test(c.text))
      if (BN_REVISED[id].firstAppearance) expect(sv.has(id)).toBe(true)
    }
    // Batmobile stays as printed (the user's call, #270); Nth Metal gained "or discard it" in #279
    expect(BN_REVISED.batmobile).toBeUndefined()
  })
})

describe('The base set, revised: only in Blackest Night games', () => {
  it('the base game plays the cards as printed', () => {
    expect(play(table({ p0: ['catwoman#0', 'catwoman#1'] }, false), 'catwoman#0', 'catwoman#1').turn!.power).toBe(4)
    expect(play(table({ p0: ['superStrength#0'] }, false), 'superStrength#0').turn!.power).toBe(5)
    expect(play(table({ p0: ['doomsday#0'] }, false), 'doomsday#0').turn!.power).toBe(4)
  })
})

describe('The base set, revised: REVISED | PRINTED in the lobby (#270)', () => {
  it('Blackest Night with the base set as printed: printed rules, Doomsday has no Rise, Bane asks', () => {
    const printed = (hands: Record<string, string[]>) => {
      const lob = setDcBaseOptions(lobby(2, true), { printed: true }) as DcState
      const st = startDc(lob, 7) as DcState
      st.turn!.pid = 'p0'
      for (const pid of st.seatOrder) { st.players[pid].discard = []; st.players[pid].hand = hands[pid] ?? []; st.players[pid].hero = 'wonderWoman' }
      return st
    }
    expect(play(printed({ p0: ['catwoman#0', 'catwoman#1'] }), 'catwoman#0', 'catwoman#1').turn!.power).toBe(4)
    const rise = printed({ p0: ['punch#x'] })
    rise.players.p0.discard = ['doomsday#0']
    expect(dcAbilities(rise, 'p0').map(a => a.key)).not.toContain('rise:doomsday#0')
    const bane = play(printed({ p0: ['bane#0'], p1: ['punch#1', 'kick#2'] }), 'bane#0')
    expect(bane.bg?.pending?.prompts.p1 ?? bane.pending?.prompts.p1).toBeTruthy()
  })
  it('the option is kept through a save, Play again, and taking the expansion out and back; another set drops it', () => {
    let st = setDcBaseOptions(lobby(2, true), { printed: true }) as DcState
    expect(st.bnPrinted).toBe(true)
    expect(normalizeDc(JSON.parse(JSON.stringify(st))).bnPrinted).toBe(true)
    expect(dcToLobby(startDc(st, 3) as DcState).bnPrinted).toBe(true)
    st = setDcBaseOptions(setDcBaseOptions(st, { bn: false }) as DcState, { bn: true }) as DcState
    expect(st.bnPrinted).toBe(true)
    expect(setDcOptions(st, 'jld')!.bnPrinted).toBeUndefined()
    expect(setDcBaseOptions(st, { printed: false })!.bnPrinted).toBeUndefined()
  })
})

describe('The base set, revised: the lanes', () => {
  it('Catwoman: +2, +1 more after another Hero', () => {
    expect(play(table({ p0: ['catwoman#0', 'catwoman#1'] }), 'catwoman#0', 'catwoman#1').turn!.power).toBe(2 + 3)
  })
  it('Super Strength: +3, +6 after another Super Power (a Kick counts)', () => {
    expect(play(table({ p0: ['superStrength#0'] }), 'superStrength#0').turn!.power).toBe(3)
    expect(play(table({ p0: ['kick#0', 'superStrength#0'] }), 'kick#0', 'superStrength#0').turn!.power).toBe(2 + 6)
  })
  it('Gorilla Grodd: +2, and +1 for each other Villain already played', () => {
    const st = play(table({ p0: ['bnBlackMask#0', 'bnCountVertigo#0', 'gorillaGrodd#0'] }), 'bnBlackMask#0', 'bnCountVertigo#0', 'gorillaGrodd#0')
    expect(st.turn!.power).toBe(1 + 2 + 4)
  })
  it('J\'onn J\'onnz: +1 alone; after two other Heroes he plays the top Super-Villain too', () => {
    expect(play(table({ p0: ['jonnJonnz#0'] }), 'jonnJonnz#0').turn!.power).toBe(1)
    const st = play(table({ p0: ['catwoman#0', 'catwoman#1', 'jonnJonnz#0'] }), 'catwoman#0', 'catwoman#1', 'jonnJonnz#0')
    // Ra's al Ghul, on top, is +3
    expect(st.turn!.power).toBe(2 + 3 + 1 + 3)
  })
  it('Power Ring: +4 after two other cards with different names costing 1 or more', () => {
    expect(play(table({ p0: ['powerRing#0'] }), 'powerRing#0').turn!.power).toBe(2)
    expect(play(table({ p0: ['catwoman#0', 'kick#0', 'powerRing#0'] }), 'catwoman#0', 'kick#0', 'powerRing#0').turn!.power).toBe(2 + 2 + 4)
  })
  it('The Fastest Man Alive draws a third card after three other cards', () => {
    const st = play(table({ p0: ['punch#a', 'punch#b', 'kick#0', 'fastestManAlive#0'] }), 'punch#a', 'punch#b', 'kick#0', 'fastestManAlive#0')
    expect(st.players.p0.hand).toHaveLength(3)
  })
  it('The Watchtower: the first Hero draws, the third is +2 Power', () => {
    let st = table({ p0: ['catwoman#0', 'catwoman#1', 'catwoman#2'] })
    st.players.p0.locations = ['watchtower#0']
    st = play(st, 'catwoman#0', 'catwoman#1', 'catwoman#2')
    expect(st.turn!.power).toBe(2 + 3 + 3 + 2)
    expect(st.players.p0.hand).toHaveLength(1)
  })
  it('Lasso of Truth: Villains in the Line-Up cost 1 less this turn, other cards as printed', () => {
    let st = table({ p0: ['lassoOfTruth#0'] })
    st.lineUp = ['doomsday#0', 'kidFlash#0', ...st.lineUp.slice(2)]
    st = play(st, 'lassoOfTruth#0')
    expect(priceOf(st, { from: 'lineUp', inst: 'doomsday#0' })).toBe(5)
    expect(priceOf(st, { from: 'lineUp', inst: 'kidFlash#0' })).toBe(2)
  })
  it('Cheetah gains a Villain costing 5, but not a Hero costing 4', () => {
    let st = table({ p0: ['cheetah#0'] })
    st.lineUp = ['gorillaGrodd#0', 'supergirl#0', ...st.lineUp.slice(2)]
    st = play(st, 'cheetah#0')
    const cards = st.pending!.prompts.p0.cards
    expect(cards).toContain('gorillaGrodd#0')
    expect(cards).not.toContain('supergirl#0')
  })
})

describe('The base set, revised: the graveyard', () => {
  it('Doomsday is +3 and Rises: discard a card to play him from the pile, then he goes to the Crypt', () => {
    let st = table({ p0: ['punch#x'] })
    st.players.p0.discard = ['doomsday#0']
    expect(dcAbilities(st, 'p0').map(a => a.key)).toContain('rise:doomsday#0')
    st = activateDcAbility(st, 'p0', 'rise:doomsday#0|punch#x')!
    expect(st.turn!.power).toBe(3)
    expect(st.players.p0.crypt).toContain('doomsday#0')
  })
  it('#279: Harley Quinn\'s Madness gains a Villain; The Penguin pays for each Madness card he discards', () => {
    let st = table({ p0: ['penguin#0', 'harleyQuinn#0', 'bnBlackMask#0'] })
    st.lineUp[0] = 'cheetah#0'
    st = play(st, 'penguin#0')
    st = answer(st, 'p0', { cards: ['harleyQuinn#0', 'bnBlackMask#0'] })
    // Penguin +1 +1; Black Mask's Madness +3; Harley's asks for the Line-Up's Villain
    st = answer(st, 'p0', { cards: ['cheetah#0'] })
    expect(st.turn!.power).toBe(2 + 3)
    expect(st.players.p0.discard).toContain('cheetah#0')
  })
  it('#279: Two-Face draws the top card after a surveil; Nth Metal can discard the top card; Utility Belt stays', () => {
    let st = table({ p0: ['bnSoulSight#0', 'twoFace#0'] })
    st = play(st, 'bnSoulSight#0')
    st = answer(st, 'p0', { cards: [] })
    if (st.pending) st = answer(st, 'p0', { cards: st.pending.prompts.p0?.cards ?? [] })
    const top = st.players.p0.deck[0]
    st = play(st, 'twoFace#0')
    expect(st.players.p0.hand).toContain(top)
    let n = play(table({ p0: ['nthMetal#0'] }), 'nthMetal#0')
    const t2 = n.players.p0.deck[0]
    n = answer(n, 'p0', { option: 'discard' })
    expect(n.players.p0.discard).toEqual([t2])
    const belt = play(table({ p0: ['utilityBelt#0'] }), 'utilityBelt#0')
    expect(belt.players.p0.locations).toEqual(['utilityBelt#0'])
  })
  it('Mera: +4 with an empty pile, +3 at Threshold, +2 otherwise', () => {
    expect(play(table({ p0: ['mera#0'] }), 'mera#0').turn!.power).toBe(4)
    const th = table({ p0: ['mera#0'] })
    th.players.p0.discard = Array.from({ length: 7 }, (_, i) => `vulnerability#d${i}`)
    expect(play(th, 'mera#0').turn!.power).toBe(3)
    const one = table({ p0: ['mera#0'] })
    one.players.p0.discard = ['vulnerability#d0']
    expect(play(one, 'mera#0').turn!.power).toBe(2)
  })
  it('Zatanna: +2, and the cards picked go on top of the deck, the first picked on top', () => {
    let st = table({ p0: ['zatannaZatara#0'] })
    st.players.p0.discard = ['kick#1', 'kick#2', 'punch#z']
    st = play(st, 'zatannaZatara#0')
    expect(st.turn!.power).toBe(2)
    st = answer(st, 'p0', { cards: ['kick#2', 'kick#1'] })
    expect(st.players.p0.deck.slice(0, 2)).toEqual(['kick#2', 'kick#1'])
    expect(st.players.p0.discard).toEqual(['punch#z'])
  })
  it('X-Ray Vision (#279): surveil 2; after another Super Power, you may play the top card of your deck', () => {
    const alone = play(table({ p0: ['xRayVision#0'] }), 'xRayVision#0')
    expect(alone.pending!.prompts.p0.verb).toBe('DISCARD')
    let st = play(table({ p0: ['kick#0', 'xRayVision#0'] }), 'kick#0', 'xRayVision#0')
    st = answer(st, 'p0', { cards: [] })
    const top = st.players.p0.deck[0]
    expect(st.pending!.prompts.p0.options!.map(o => o.id)).toEqual(['play', 'leave'])
    st = answer(st, 'p0', { option: 'play' })
    // the Kick +2, and the top card (a Punch) +1
    expect(st.turn!.played).toContain(top)
    expect(st.turn!.power).toBe(2 + 1)
  })
})

describe('The base set, revised: no choosing what you lose', () => {
  it('Bane: each foe discards a random card, with nothing to choose', () => {
    const st = play(table({ p0: ['bane#0'], p1: ['punch#1', 'punch#2', 'punch#3'] }), 'bane#0')
    expect(st.pending).toBeFalsy()
    expect(st.players.p1.hand).toHaveLength(2)
    expect(st.players.p1.discard).toHaveLength(1)
  })
  it('Darkseid appears: two random cards from each hand without a Villain; a Villain shown saves them', () => {
    let st = table({ p0: [], p1: ['punch#1', 'punch#2', 'punch#3', 'bnBlackMask#0'] })
    st.superVillains = ['darkseid#0']
    st.svFaceUp = false
    st = endTurn(st, 'p0')!
    expect(st.pending).toBeFalsy()
    expect(st.players.p1.hand).toHaveLength(4)
    // p0's new hand of five, all Punches: two gone
    expect(st.players.p0.hand).toHaveLength(3)
  })
  it('Black Manta appears: the top card, if it costs 1 or more, is destroyed: to its owner\'s Crypt', () => {
    let st = table({ p0: [] })
    st.players.p1.deck = ['kick#9', ...st.players.p1.deck]
    st.superVillains = ['blackManta#0']
    st.svFaceUp = false
    st = endTurn(st, 'p0')!
    expect(st.pending).toBeFalsy()
    expect(st.players.p1.crypt).toEqual(['kick#9'])
  })
  it('Black Lantern Max Lord appears: two random cards from each hand', () => {
    let st = table({ p0: [], p1: ['punch#1', 'punch#2', 'punch#3'] })
    st.superVillains = ['bnBlMaxLord#0']
    st.svFaceUp = false
    st = endTurn(st, 'p0')!
    expect(st.pending).toBeFalsy()
    expect(st.players.p1.hand).toHaveLength(1)
  })
})

describe('The base set, revised: Nightwing and Black Canary (#272)', () => {
  it('join the heroes only when the base set is played revised', () => {
    const ids = (st: DcState) => heroesIn(st).map(h => h.id)
    expect(ids(lobby(2, true))).toEqual(expect.arrayContaining(['bnNightwing', 'bnBlackCanary']))
    expect(ids(setDcBaseOptions(lobby(2, true), { printed: true })!)).not.toContain('bnNightwing')
    expect(ids(lobby(2, false))).not.toContain('bnBlackCanary')
    expect(dcHero('bnBlackCanary').name).toBe('Black Canary')
  })
  it('Nightwing: +1 Power for each Hero played', () => {
    const st = table({ p0: ['catwoman#0', 'catwoman#1', 'punch#0'] })
    st.players.p0.hero = 'bnNightwing'
    // Catwoman 2, then 2 + 1 (another Hero), Punch 1; and Nightwing's +1 for each Catwoman
    expect(play(st, 'catwoman#0', 'catwoman#1', 'punch#0').turn!.power).toBe(2 + 3 + 1 + 2)
  })
  it('Black Canary: +2 Power for each Attack played, and the first draws a card', () => {
    const st = table({ p0: ['scarecrow#0', 'scarecrow#1', 'punch#0'] })
    st.players.p0.hero = 'bnBlackCanary'
    const after = play(st, 'scarecrow#0', 'scarecrow#1', 'punch#0')
    expect(after.turn!.power).toBe(2 + 2 + 2 + 2 + 1)
    expect(after.players.p0.hand).toHaveLength(1)
    expect(after.players.p1.discard.filter(c => c.startsWith('weakness'))).toHaveLength(2)
  })
  it('do nothing on a foe\'s turn', () => {
    const st = table({ p0: ['catwoman#0'] })
    st.players.p1.hero = 'bnNightwing'
    expect(play(st, 'catwoman#0').turn!.power).toBe(2)
  })
})

describe('The base set, revised: The Flash, Green Lantern and the speed lane (#273)', () => {
  it('Kid Flash draws a card, and +1 Power after two other cards', () => {
    const alone = play(table({ p0: ['kidFlash#0'] }), 'kidFlash#0')
    expect(alone.turn!.power).toBe(0)
    expect(alone.players.p0.hand).toHaveLength(1)
    expect(play(table({ p0: ['punch#0', 'punch#1', 'kidFlash#0'] }), 'punch#0', 'punch#1', 'kidFlash#0').turn!.power).toBe(1 + 1 + 1)
  })
  it('Super Speed draws a card and is +1 Power', () => {
    const st = play(table({ p0: ['superSpeed#0'] }), 'superSpeed#0')
    expect(st.turn!.power).toBe(1)
    expect(st.players.p0.hand).toHaveLength(1)
  })
  it('The Flash: +1 Power for each card that draws, and his extra card the first time', () => {
    const st = table({ p0: ['punch#0', 'kidFlash#0', 'superSpeed#0', 'kidFlash#1'] })
    st.players.p0.hero = 'flash'
    const after = play(st, 'punch#0', 'kidFlash#0', 'superSpeed#0', 'kidFlash#1')
    // Punch 1; Kid Flash 0 +1; Super Speed 1 +1; Kid Flash 1 (two other cards before it) +1
    expect(after.turn!.power).toBe(1 + 1 + 2 + 2)
    // four cards drawn by the cards, one more by The Flash
    expect(after.players.p0.hand).toHaveLength(4)
  })
  it('The Flash: a card that doesn\'t draw adds nothing; a Threshold draw counts only when it draws', () => {
    const st = table({ p0: ['bnSaintWalker#0', 'kick#0'] })
    st.players.p0.hero = 'flash'
    // Saint Walker below Threshold: +1, Surveil 1, no draw
    const a = answerDc(play(st, 'bnSaintWalker#0'), 'p0', { cards: [] }) as DcState
    expect(play(a, 'kick#0').turn!.power).toBe(1 + 2)
  })
  it('Green Lantern: +3 at the third name, +1 for each new name after it; a repeated name adds nothing', () => {
    const st = table({ p0: ['kidFlash#0', 'kick#0', 'superSpeed#0', 'catwoman#0', 'kick#1'] })
    st.players.p0.hero = 'greenLantern'
    // Kid Flash 0, Kick 2, Super Speed 1 (+3), Catwoman 3 (+1), Kick 2 (a name already played)
    expect(play(st, 'kidFlash#0', 'kick#0', 'superSpeed#0', 'catwoman#0', 'kick#1').turn!.power).toBe(0 + 2 + 1 + 3 + 3 + 1 + 2)
  })
  it('Cyborg (#276): an Equipment draws only once a Super Power is played too, in either order; as printed, alone', () => {
    // an Equipment alone: no card
    const eq = table({ p0: ['capeAndCowl#0'] })
    eq.players.p0.hero = 'cyborg'
    expect(play(eq, 'capeAndCowl#0').players.p0.hand).toHaveLength(0)
    // Equipment, then a Kick: +1, and the card comes with the Kick
    const both = table({ p0: ['capeAndCowl#0', 'kick#0'] })
    both.players.p0.hero = 'cyborg'
    const a = play(both, 'capeAndCowl#0', 'kick#0')
    expect(a.turn!.power).toBe(2 + 2 + 1)
    expect(a.players.p0.hand).toHaveLength(1)
    // Kick, then Equipment: the same
    const b = play({ ...both, players: { ...both.players } }, 'kick#0', 'capeAndCowl#0')
    expect(b.players.p0.hand).toHaveLength(1)
    // as printed, the Equipment alone draws
    for (const printed of [false, true]) {
      const st: DcState = printed ? { ...table({ p0: ['capeAndCowl#0'] }), bnPrinted: true } : table({ p0: ['capeAndCowl#0'] }, false)
      st.players.p0.hero = 'cyborg'
      expect(play(st, 'capeAndCowl#0').players.p0.hand).toHaveLength(1)
    }
  })
  it('as printed (the base game, or PRINTED): The Flash makes no Power, Green Lantern stops at +3', () => {
    for (const printed of [false, true]) {
      const flash: DcState = printed ? { ...table({ p0: ['kidFlash#0', 'kidFlash#1'] }), bnPrinted: true } : table({ p0: ['kidFlash#0', 'kidFlash#1'] }, false)
      flash.players.p0.hero = 'flash'
      expect(play(flash, 'kidFlash#0', 'kidFlash#1').turn!.power).toBe(0)
    }
    const gl = table({ p0: ['kidFlash#0', 'kick#0', 'superSpeed#0', 'catwoman#0'] }, false)
    gl.players.p0.hero = 'greenLantern'
    expect(play(gl, 'kidFlash#0', 'kick#0', 'superSpeed#0', 'catwoman#0').turn!.power).toBe(0 + 2 + 0 + 3 + 2)
  })
})
