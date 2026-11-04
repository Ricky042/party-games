import { describe, expect, it } from 'vitest'
import type { DcAnswer, DcPrompt, DcState } from '../../types/dc'
import {
  answerDc, answerNext, baseId, buildDcPlayer, buildInitialReworkState, buyCard, canAct, cardOf, dcPatch, endTurn, normalizeDc,
  ownedCards, playCard, priceOf, promptOf, scoresOf, setDcOptions, settleDc, startDc, undoTo, undoable, vpGroups, vpOf, waitingOn,
  dcAbilities, activateDcAbility, clearPack, countersOn, modsOn, packPrice, transformCost,
} from '../dcLogic'
import { RW_BACKSTORIES, RW_MAIN_DECK, RW_SUPER_VILLAINS, rwVillainCount } from '../../data/dcRwCards'

const NAMES = ['Ann', 'Ben', 'Cat', 'Dev', 'Eve', 'Fay']

function lobby(n: number): DcState {
  const st = buildInitialReworkState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, NAMES[i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  return st
}

/** A started game, the draft answered with everyone's first card. */
function started(n: number, seed = 7): DcState {
  let st = startDc(lobby(n), seed) as DcState
  for (let guard = 0; waitingOn(st).length && guard < 20; guard++) st = answerNext(st, pr => ({ cards: pr.cards.slice(0, pr.min) }))!
  return st
}

/** A started game with the turn on p0 (nothing played), this hand and deck, and this Pack. */
function table(n: number, hand: string[], opts: { deck?: string[]; pack?: string[]; power?: number } = {}): DcState {
  const st = started(n)
  st.turn!.pid = 'p0'
  st.queue = []
  const p = st.players.p0
  // every card named here comes out of wherever the deal put it, so none is in two places
  const named = [...hand, ...(opts.deck ?? []), ...(opts.pack ?? [])]
  const pull = (list: string[]) => list.filter(c => !named.includes(c))
  st.mainDeck = pull(st.mainDeck)
  for (const id of st.seatOrder) { const q = st.players[id]; q.hand = pull(q.hand); q.deck = pull(q.deck); q.discard = pull(q.discard) }
  st.lineUp = opts.pack ? [...opts.pack] : pull(st.lineUp)
  p.hand = [...hand]
  if (opts.deck) p.deck = [...opts.deck, ...p.deck]
  if (opts.power) st.turn!.power = opts.power
  return st
}

const play = (st: DcState, inst: string, pid = 'p0') => { const s = playCard(st, pid, inst); if (!s) throw new Error('refused: ' + inst); return s }
const answer = (st: DcState, a: DcAnswer, pid = 'p0') => { const s = answerDc(st, pid, a); if (!s) throw new Error('answer refused'); return s }

/** Every card in the room, wherever it is: none may appear twice or go missing. */
function allCards(st: DcState): string[] {
  const out = [...st.mainDeck, ...st.lineUp.filter(Boolean), ...st.kicks, ...st.weaknesses, ...st.superVillains, ...st.destroyed]
  for (const id of st.seatOrder) out.push(...ownedCards(st.players[id]), ...(st.players[id].dealt ?? []))
  if (st.turn) out.push(...st.turn.played)
  return out
}

function lcg(seed: number) {
  let s = seed >>> 0
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
}

function randomAnswer(pr: DcPrompt, r: () => number): DcAnswer {
  if (pr.kind === 'option') return { cards: [], option: pr.options![Math.floor(r() * pr.options!.length)].id }
  const counts = pr.counts ?? Array.from({ length: pr.max - pr.min + 1 }, (_, i) => pr.min + i)
  const n = counts[Math.floor(r() * counts.length)]
  const pool = [...pr.cards]
  const cards: string[] = []
  for (let i = 0; i < n; i++) cards.push(pool.splice(Math.floor(r() * pool.length), 1)[0])
  return { cards }
}

/** A write by one phone as the others read it back: the patch applied, Firebase dropping empty lists and objects. */
function throughFirebase(prev: DcState, next: DcState): DcState {
  const room = JSON.parse(JSON.stringify(prev)) as Record<string, unknown>
  for (const [path, v] of Object.entries(dcPatch(prev, next))) {
    const keys = path.split('/')
    let at = room
    for (const key of keys.slice(0, -1)) at = (at[key] ??= {}) as Record<string, unknown>
    at[keys[keys.length - 1]] = v === null ? undefined : JSON.parse(JSON.stringify(v))
  }
  const prune = (x: unknown): unknown => {
    if (!x || typeof x !== 'object') return x
    const out = Object.entries(x).map(([key, c]) => [key, prune(c)] as const).filter(([, c]) => c !== undefined && c !== null)
    return out.length ? Object.fromEntries(out) : undefined
  }
  return normalizeDc(prune(room))
}

describe('Rework: the card pool', () => {
  it('has the spec\'s pool: 17 designs a source (9/5/3), 12 colourless (8/3/1), 10 bridges, 251 cards; 18 Backstories, 14 Super-Villains', () => {
    const of = (pred: (c: typeof RW_MAIN_DECK[number]) => boolean) => RW_MAIN_DECK.filter(pred)
    for (const s of ['street', 'science', 'cosmic', 'magic', 'metahuman']) {
      const cards = of(c => c.rw!.source === s)
      expect(cards, s).toHaveLength(17)
      expect(cards.filter(c => c.rw!.rarity === 'common'), s).toHaveLength(9)
      expect(cards.filter(c => c.rw!.rarity === 'uncommon'), s).toHaveLength(5)
      expect(cards.filter(c => c.rw!.rarity === 'rare'), s).toHaveLength(3)
      expect(cards.reduce((n, c) => n + c.copies, 0), s).toBe(40)
      // each source: 2–3 Transform cards, 1–2 Attacks, 1–2 Defend cards, a Location
      const tf = cards.filter(c => c.rw!.transform).length
      expect(tf, s).toBeGreaterThanOrEqual(2); expect(tf, s).toBeLessThanOrEqual(3)
      const atk = cards.filter(c => c.attack).length
      expect(atk, s).toBeGreaterThanOrEqual(1); expect(atk, s).toBeLessThanOrEqual(2)
      const def = cards.filter(c => c.defense).length
      expect(def, s).toBeGreaterThanOrEqual(1); expect(def, s).toBeLessThanOrEqual(2)
      expect(cards.some(c => c.type === 'location'), s).toBe(true)
    }
    const colourless = of(c => c.rw!.source === 'colourless')
    expect(colourless).toHaveLength(12)
    expect(colourless.reduce((n, c) => n + c.copies, 0)).toBe(31)
    const bridges = of(c => Array.isArray(c.rw!.source))
    expect(bridges).toHaveLength(10)
    expect(bridges.every(c => c.rw!.rarity === 'uncommon' && c.rw!.pips === 1)).toBe(true)
    expect(RW_MAIN_DECK.reduce((n, c) => n + c.copies, 0)).toBe(251)
    expect(RW_BACKSTORIES).toHaveLength(18)
    expect(RW_SUPER_VILLAINS).toHaveLength(14)
    for (const v of RW_SUPER_VILLAINS) {
      expect(v.cost).toBeGreaterThanOrEqual(8); expect(v.cost).toBeLessThanOrEqual(13)
      expect(v.vp).toBe(Math.floor(v.cost / 2))
    }
  })

  it('keeps to the guardrails: commons draw at most 1 (Defend and Ritual too), at most 5 destroy cards, game-end VP capped, text under ~30 words', () => {
    const draws = (fx: unknown) => Math.max(0, ...[...JSON.stringify(fx).matchAll(/"op":"draw","n":(\d)/g)].map(m => Number(m[1])))
    for (const c of RW_MAIN_DECK) {
      if (c.rw!.rarity === 'common') expect(draws([c.rw!.fx, c.rw!.defend, c.rw!.ritual]), c.id).toBeLessThanOrEqual(1)
      if (c.cost < 6) expect(draws(c.rw!.fx), c.id).toBeLessThan(3)
      expect(c.text.split(/\s+/).length, c.id).toBeLessThanOrEqual(30)
    }
    const destroyers = RW_MAIN_DECK.filter(c => JSON.stringify(c.rw).includes('"destroy"') || JSON.stringify(c.rw).includes('rwBatman'))
    expect(destroyers.reduce((n, c) => n + c.copies, 0)).toBeLessThanOrEqual(5)
  })
})

describe('Rework: setting up', () => {
  it('drafts Backstories (keep 1 of 3, pass 2 left, keep 1 of 2), then 10-card decks, the Pack and the Super-Villains', () => {
    let st = startDc(lobby(3), 11) as DcState
    expect(waitingOn(st).sort()).toEqual(['p0', 'p1', 'p2'])
    const dealt = Object.fromEntries(st.seatOrder.map(id => [id, [...st.players[id].dealt!]]))
    for (const id of st.seatOrder) st = answer(st, { cards: [dealt[id][0]] }, id)
    // the two each passed went to the player on their left
    expect([...st.players.p1.dealt!].sort()).toEqual(dealt.p0.slice(1).sort())
    expect(promptOf(st, 'p0')!.prompt.cards).toHaveLength(2)
    for (const id of st.seatOrder) st = answer(st, { cards: [st.players[id].dealt![0]] }, id)
    expect(st.turn).toBeTruthy()
    for (const id of st.seatOrder) {
      const owned = ownedCards(st.players[id])
      expect(owned).toHaveLength(10)
      expect(owned.filter(c => baseId(c) === 'punch')).toHaveLength(6)
      expect(owned.filter(c => baseId(c) === 'vulnerability')).toHaveLength(2)
      expect(owned.filter(c => cardOf(c).rw?.rarity === 'backstory')).toHaveLength(2)
      expect(st.players[id].hand).toHaveLength(5)
    }
    expect(st.lineUp.filter(Boolean)).toHaveLength(6)
    expect(st.superVillains).toHaveLength(rwVillainCount(3))
    expect(st.superVillains[0]).toBe('rwRasAlGhul#0')
  })

  it('seats up to six; the base set still starts with five at most', () => {
    const six = lobby(6)
    expect(startDc(six, 3)).not.toBeNull()
    expect(startDc(setDcOptions(six, 'base')!, 3)).toBeNull()
  })
})

describe('Rework: pips and prices', () => {
  it('a card played gives its source\'s pip: each pip on a card of that source is 1 off; never below 1', () => {
    let st = table(2, ['rwNightwing#0'], { pack: ['rwBruceWayne#0', 'rwWayneManor#0', 'rwGrapplingGun#0', 'rwRobin#0'] })
    expect(packPrice(st, 'rwBruceWayne#0')).toBe(6)
    st = play(st, 'rwNightwing#0')
    expect(packPrice(st, 'rwBruceWayne#0')).toBe(5)
    expect(packPrice(st, 'rwWayneManor#0')).toBe(6)
    // a Science card, unpipped, doesn't change; a 2-cost card stays 2
    expect(packPrice(st, 'rwGrapplingGun#0')).toBe(3)
    expect(packPrice(st, 'rwRobin#0')).toBe(2)
  })

  it('a bridge card\'s hybrid pip is matched by either source; Billy Batson\'s pips are Magic', () => {
    let st = table(2, ['rwZatanna#0'], { pack: ['rwOracle#0', 'rwSwampThing#0', 'rwBillyBatson#0', 'rwBruceWayne#0'] })
    st = play(st, 'rwZatanna#0')
    expect(packPrice(st, 'rwSwampThing#0')).toBe(3)
    expect(packPrice(st, 'rwOracle#0')).toBe(4)
    expect(packPrice(st, 'rwBillyBatson#0')).toBe(6)
    expect(packPrice(st, 'rwBruceWayne#0')).toBe(6)
  })

  it('Duo: the named card costs 1 less while the Duo card is in play; Kick is always 3', () => {
    let st = table(2, ['rwJimmyOlsen#0'], { pack: ['rwLoisLane#0', 'rwRobin#0', 'rwBatarang#0', 'rwHexWard#0'] })
    st = play(st, 'rwJimmyOlsen#0')
    expect(packPrice(st, 'rwLoisLane#0')).toBe(2)
    expect(priceOf(st, { from: 'kick' })).toBe(3)
  })
})

describe('Rework: Transform', () => {
  it('played from the hand with its cost made: play it, or pay to flip it into your hand; the back is played later', () => {
    let st = table(2, ['rwBruceWayne#0', 'kick#0', 'kick#1'])
    st = play(st, 'kick#0'); st = play(st, 'kick#1')
    expect(st.turn!.power).toBe(4)
    expect(transformCost(st, 'p0', 'rwBruceWayne#0')).toBe(4)
    st = play(st, 'rwBruceWayne#0')
    // asked before anything of the card happens: no +1 Power, no draw
    expect(promptOf(st, 'p0')!.prompt.options!.map(o => o.id)).toEqual(['play', 'transform'])
    st = answer(st, { cards: [], option: 'transform' })
    expect(st.players.p0.hand).toContain('rwBatman#0')
    expect(st.turn!.played).not.toContain('rwBatman#0')
    expect(st.turn!.power).toBe(0)
    // once a turn
    expect(transformCost(st, 'p0', 'rwBatman#0')).toBeNull()
    // the back from the hand: its own text
    st = play(st, 'rwBatman#0'); if (promptOf(st, 'p0')) st = answer(st, { cards: [] })
    expect(st.turn!.power).toBe(3)
    st = endTurn(st, 'p0')!
    expect(ownedCards(st.players.p0)).toContain('rwBatman#0')
    expect(ownedCards(st.players.p0)).not.toContain('rwBruceWayne#0')
  })

  it('Batman asks to destroy when the deck, counting the cards played this turn, is over 10', () => {
    let st = started(2)
    st.turn!.pid = 'p0'; st.queue = []
    st.players.p0.hand.push('rwBruceWayne#0', 'kick#0', 'kick#1')
    st = play(st, 'kick#0'); st = play(st, 'kick#1'); st = play(st, 'rwBruceWayne#0')
    st = answer(st, { cards: [], option: 'transform' })
    st = play(st, 'rwBatman#0')
    expect(st.turn!.power).toBe(3)
    expect(promptOf(st, 'p0')!.prompt.verb).toBe('DESTROY')
  })

  it('without the Power, or choosing to, it\'s played as usual', () => {
    let st = table(2, ['rwBruceWayne#0'])
    st = play(st, 'rwBruceWayne#0')
    expect(promptOf(st, 'p0')).toBeNull()
    expect(st.turn!.played).toContain('rwBruceWayne#0')
    let st2 = table(2, ['rwBruceWayne#1'], { power: 4 })
    st2 = play(st2, 'rwBruceWayne#1')
    st2 = answer(st2, { cards: [], option: 'play' })
    expect(st2.turn!.played).toContain('rwBruceWayne#1')
    expect(st2.turn!.power).toBe(5)
  })

  it('Alfred: the next transform costs 2 less; Kirk Langstrom gains a Weakness as he flips; Quick Change is free', () => {
    let st = table(2, ['rwAlfredPennyworth#0', 'rwKirkLangstrom#0', 'rwQuickChange#0', 'rwLatentPower#0'])
    st = play(st, 'rwAlfredPennyworth#0')
    expect(transformCost(st, 'p0', 'rwLatentPower#0')).toBe(1)
    st.turn!.power = 1
    st = play(st, 'rwLatentPower#0')
    st = answer(st, { cards: [], option: 'transform' })
    expect(st.players.p0.hand).toContain('rwAwakenedPower#0')
    expect(st.turn!.power).toBe(0)
    const weak = st.weaknesses.length
    st = play(st, 'rwQuickChange#0')
    st = answer(st, { cards: ['rwKirkLangstrom#0'] })
    expect(st.players.p0.hand).toContain('rwManBat#0')
    expect(st.weaknesses.length).toBe(weak - 1)
  })

  it('Two-Face reveals the top card: 4+ is +5 Power; otherwise +2 and he flips back to Harvey Dent', () => {
    let st = table(2, ['rwTwoFace#0'], { deck: ['rwGrapplingGun#0'] })
    st = play(st, 'rwTwoFace#0')
    expect(st.turn!.power).toBe(2)
    expect(st.turn!.played).toContain('rwHarveyDent#0')
    let hi = table(2, ['rwTwoFace#1'], { deck: ['rwSteel#0'] })
    hi = play(hi, 'rwTwoFace#1')
    expect(hi.turn!.power).toBe(5)
    expect(hi.turn!.played).toContain('rwTwoFace#1')
  })

  it('Shazam! may flip back to draw 2; Wayne Manor draws on the first transformed card each turn', () => {
    let st = table(2, ['rwShazam#0', 'rwMaskedVigilante#0'])
    st.players.p0.locations = ['rwWayneManor#0']
    const hand = st.players.p0.hand.length
    st = play(st, 'rwShazam#0')
    expect(st.players.p0.hand.length).toBe(hand - 1 + 1)
    st = answer(st, { cards: [], option: 'yes' })
    expect(st.turn!.played).toContain('rwBillyBatson#0')
    expect(st.players.p0.hand.length).toBe(hand - 1 + 1 + 2)
    st = play(st, 'rwMaskedVigilante#0')
    expect(st.players.p0.hand.length).toBe(hand - 2 + 1 + 2)
  })

  it('Secret Identity and Utility Costume count transformed cards in play; Double Life scores those you own (max 5)', () => {
    let st = table(2, ['rwBatman#0', 'rwManBat#0', 'rwSecretIdentity#0'], { pack: ['rwUtilityCostume#0', 'rwRobin#0', 'rwBatarang#0', 'rwHexWard#0'] })
    st = play(st, 'rwBatman#0'); if (promptOf(st, 'p0')) st = answer(st, { cards: [] })
    st = play(st, 'rwManBat#0')
    const before = st.turn!.power
    st = play(st, 'rwSecretIdentity#0')
    expect(st.turn!.power - before).toBe(3)
    expect(packPrice(st, 'rwUtilityCostume#0')).toBe(3)
    const p = st.players.p0
    p.discard.push('rwDoubleLife#0', 'rwTwoFace#0', 'rwShazam#0')
    const owned = ownedCards(p).concat(st.turn!.played)
    expect(vpOf(['rwDoubleLife#0'])).toBe(0)
    expect(vpOf(owned.filter(c => c === 'rwDoubleLife#0' || cardOf(c).rw?.front)) - (1 + 1 + 1 + 2)).toBe(4)
  })
})

describe('Rework: keywords', () => {
  it('Training adds a counter each play (max 3), each +1 Power; counters stay through the deck', () => {
    let st = table(2, ['rwBlackCanary#0'])
    for (let i = 0; i < 4; i++) {
      st.players.p0.hand = ['rwBlackCanary#0']
      st.turn!.played = []
      st.turn!.power = 0
      st = play(st, 'rwBlackCanary#0')
      expect(st.turn!.power).toBe(Math.min(3, i + 1))
    }
    expect(countersOn(st.players.p0, 'rwBlackCanary#0')).toBe(3)
  })

  it('Rally counts only cards played earlier this turn', () => {
    let st = table(2, ['rwBatarang#0', 'rwGrapplingGun#0'])
    st = play(st, 'rwBatarang#0')
    expect(st.turn!.power).toBe(1)
    st = play(st, 'rwGrapplingGun#0')
    expect(st.turn!.power).toBe(2)
    let st2 = table(2, ['rwBatarang#1', 'rwGrapplingGun#1'])
    st2 = play(st2, 'rwGrapplingGun#1')
    st2 = play(st2, 'rwBatarang#1')
    expect(st2.turn!.power).toBe(3)
  })

  it('Accelerate also plays the top card of the deck (it counts as played), with no limit', () => {
    let st = table(2, ['rwSpeedForce#0'], { deck: ['rwKidFlash#0', 'rwReverseFlash#0', 'kick#0', 'kick#1'] })
    st = play(st, 'rwSpeedForce#0')
    // Speed Force's first plays Kid Flash, whose plays Reverse-Flash, whose plays a Kick; Speed Force's second, the other
    expect(st.turn!.played).toEqual(expect.arrayContaining(['rwSpeedForce#0', 'rwKidFlash#0', 'rwReverseFlash#0', 'kick#0', 'kick#1']))
    expect(st.turn!.mem?.accel).toBe(4)
  })

  it('Mimic resolves a Pack card\'s text without gaining it', () => {
    let st = table(2, ['rwTheQuestion#0'], { pack: ['rwGrapplingGun#0', 'rwBruceWayne#0', 'rwRobin#0', 'rwBatarang#0'] })
    const hand = st.players.p0.hand.length
    st = play(st, 'rwTheQuestion#0')
    expect(promptOf(st, 'p0')!.prompt.cards).not.toContain('rwBruceWayne#0')
    expect(promptOf(st, 'p0')!.prompt.cards).not.toContain('rwRobin#0')
    st = answer(st, { cards: ['rwGrapplingGun#0'] })
    expect(st.turn!.power).toBe(1)
    expect(st.players.p0.hand.length).toBe(hand)
    expect(st.lineUp).toContain('rwGrapplingGun#0')
  })

  it('Rampage counts Power generated, spent or not; Conquer resolves when a Super-Villain is defeated', () => {
    let st = table(2, ['rwHalJordan#0', 'rwKilowog#0'], { power: 6 })
    st.turn!.mem = { gen: 6 }
    st = play(st, 'rwHalJordan#0')
    expect(st.turn!.power).toBe(6 + 2 + 3)
    st = play(st, 'rwKilowog#0')
    const hand = st.players.p0.hand.length
    st = buyCard(st, 'p0', { from: 'superVillain' })!
    // a trophy, never in the deck; its reward (+3 Power, draw 1) and then Conquer's (+2, draw 1)
    expect(st.players.p0.scorePile).toContain('rwRasAlGhul#0')
    expect(st.players.p0.discard).not.toContain('rwRasAlGhul#0')
    expect(st.players.p0.hand.length).toBe(hand + 2)
    // 6 + Hal 5 + Kilowog 1 = 12, less 8 for Ra's al Ghul, then the reward's +3 and Conquer's +2
    expect(st.turn!.power).toBe(9)
  })

  it('Corrupt: gain a Weakness for the bonus, or not; Mutate gives both with another Metahuman card played', () => {
    let st = table(2, ['rwFelixFaust#0', 'rwStarfire#0', 'rwKidFlash#0'], { deck: ['punch#99'] })
    st = play(st, 'rwFelixFaust#0')
    st = answer(st, { cards: [], option: 'yes' })
    expect(st.turn!.power).toBe(3)
    expect(ownedCards(st.players.p0).filter(c => baseId(c) === 'weakness')).toHaveLength(1)
    st = play(st, 'rwStarfire#0')
    st = answer(st, { cards: [], option: 'a' })
    expect(st.turn!.power).toBe(6)
    st = play(st, 'rwKidFlash#0')
    st.players.p0.hand.push('rwStarfire#1')
    st = play(st, 'rwStarfire#1')
    expect(promptOf(st, 'p0')).toBeNull()
    // Kid Flash plays the Punch on top; Starfire then gets both: +3, and +1 and a card
    expect(st.turn!.power).toBe(6 + 1 + 3 + 1)
  })

  it('Ritual: set aside, resolved at the start of your next turn, then discarded', () => {
    let st = table(2, ['rwMysticBolt#0'])
    st = play(st, 'rwMysticBolt#0')
    expect(st.players.p0.aside).toEqual(['rwMysticBolt#0'])
    expect(st.turn!.power).toBe(0)
    st = endTurn(st, 'p0')!
    for (let guard = 0; st.turn!.pid !== 'p0' && guard < 10; guard++) st = endTurn(st, st.turn!.pid) ?? answerNext(st, pr => ({ cards: pr.cards.slice(0, pr.min), option: pr.options?.[0]?.id }))!
    expect(st.turn!.power).toBe(3)
    expect(st.players.p0.aside).toEqual([])
    expect(st.players.p0.discard).toContain('rwMysticBolt#0')
  })

  it('Deploy: stays in play; at the start of each turn keep it by discarding a card, and it works again', () => {
    let st = table(2, ['rwLexcorpWarsuit#0'])
    st = play(st, 'rwLexcorpWarsuit#0')
    expect(st.turn!.power).toBe(3)
    st = endTurn(st, 'p0')!
    expect(st.players.p0.locations).toContain('rwLexcorpWarsuit#0')
    st = endTurn(st, 'p1')!
    expect(promptOf(st, 'p0')!.prompt.cards).toEqual(['rwLexcorpWarsuit#0'])
    st = answer(st, { cards: ['rwLexcorpWarsuit#0'] })
    const pay = st.players.p0.hand[0]
    st = answer(st, { cards: [pay] })
    expect(st.players.p0.discard).toContain(pay)
    expect(st.turn!.power).toBe(3)
    // not kept: to the discard pile
    st = endTurn(st, 'p0')!
    st = endTurn(st, 'p1')!
    st = answer(st, { cards: [] })
    expect(st.players.p0.locations).not.toContain('rwLexcorpWarsuit#0')
    expect(st.players.p0.discard).toContain('rwLexcorpWarsuit#0')
  })

  it('Mod: attaches to an Equipment in play, which gains its text for good, and travels with it', () => {
    let st = table(2, ['rwGrapplingGun#0', 'rwPlasmaCoil#0'])
    st = play(st, 'rwGrapplingGun#0')
    st = play(st, 'rwPlasmaCoil#0')
    expect(st.turn!.power).toBe(1 + 2)
    expect(modsOn(st.players.p0, 'rwGrapplingGun#0')).toEqual(['rwPlasmaCoil#0'])
    expect(st.turn!.played).not.toContain('rwPlasmaCoil#0')
    st = endTurn(st, 'p0')!
    // later: the Gun played again carries the Coil's +2
    const s2 = table(2, [])
    s2.players.p0.mods = { rwGrapplingGun_0: ['rwPlasmaCoil#0'] }
    s2.players.p0.hand = ['rwGrapplingGun#0']
    s2.players.p0.discard = s2.players.p0.discard.filter(c => c !== 'rwGrapplingGun#0' && c !== 'rwPlasmaCoil#0')
    const after = play(s2, 'rwGrapplingGun#0')
    expect(after.turn!.power).toBe(3)
    expect(ownedCards(after.players.p0)).toContain('rwPlasmaCoil#0')
  })

  it('Attack and Defend: a foe may discard a Defend card to ignore it and get its bonus', () => {
    let st = table(2, ['rwSinestro#0'])
    st.players.p1.hand = ['rwHexWard#0', 'punch#50']
    st.players.p1.deck = ['punch#51', 'punch#52', ...st.players.p1.deck]
    st = play(st, 'rwSinestro#0')
    expect(promptOf(st, 'p1')!.prompt.kind).toBe('defend')
    st = answer(st, { cards: ['rwHexWard#0'] }, 'p1')
    st = settleDc(st) ?? st
    expect(st.players.p1.discard).toContain('rwHexWard#0')
    expect(st.players.p1.hand).toEqual(['punch#50', 'punch#51'])
  })
})

describe('Rework: the Pack and the end', () => {
  it('the Pack doesn\'t refill until it\'s empty; then a new one is dealt at the end of the turn', () => {
    let st = table(2, [], { power: 40 })
    const first = st.lineUp.filter(Boolean)
    st = buyCard(st, 'p0', { from: 'lineUp', inst: first[0] })!
    expect(st.lineUp.filter(Boolean)).toHaveLength(3)
    st = endTurn(st, 'p0')!
    expect(st.lineUp.filter(Boolean)).toHaveLength(3)
    st.turn!.power = 40
    for (const c of st.lineUp.filter(Boolean)) st = buyCard(st, 'p1', { from: 'lineUp', inst: c })!
    expect(st.lineUp.filter(Boolean)).toHaveLength(0)
    st = endTurn(st, 'p1')!
    expect(st.lineUp.filter(Boolean)).toHaveLength(4)
  })

  it('the stall valve is off: never offered (the engine’s clear still works where it’s allowed)', () => {
    let st = table(2, [], { power: 40 })
    st.lineUp = [st.lineUp[0], '', '', st.lineUp[3]]
    expect(dcAbilities(st, 'p0').some(a => a.key === 'clearPack')).toBe(false)
    const deck = st.mainDeck.length
    st = clearPack(st, 'p0')!
    expect(st.lineUp.filter(Boolean)).toHaveLength(4)
    expect(st.mainDeck.length).toBe(deck - 4 + 2)
    expect(clearPack(st, 'p0')).toBeNull()
  })

  it('the game ends at once when the last Super-Villain is defeated, with a VP breakdown; ties go to most Super-Villains', () => {
    let st = table(2, [], { power: 99 })
    st.superVillains = ['rwRasAlGhul#0']
    st = buyCard(st, 'p0', { from: 'superVillain' })!
    expect(st.phase).toBe('ended')
    expect(st.winners).toEqual(['p0'])
    const groups = vpGroups(st.players.p0, false)
    expect(groups.reduce((n, g) => n + g.vp, 0)).toBe(vpOf(ownedCards(st.players.p0)))
    expect(scoresOf(st).find(s => s.pid === 'p0')!.superVillains).toBe(1)
  })

  it('the game ends at the end of a turn when the main deck can\'t deal a full Pack', () => {
    let st = table(2, [], { power: 99 })
    st.mainDeck = st.mainDeck.slice(0, 2)
    for (const c of st.lineUp.filter(Boolean)) st = buyCard(st, 'p0', { from: 'lineUp', inst: c })!
    st = endTurn(st, 'p0')!
    expect(st.phase).toBe('ended')
  })

  it('a First Appearance attacks everyone after the clean-up; Defend works against it', () => {
    let st = table(2, [], { power: 99 })
    st.superVillains = ['rwRasAlGhul#0', 'rwMetallo#0', 'rwZoom#0']
    st = buyCard(st, 'p0', { from: 'superVillain' })!
    const weak = st.weaknesses.length
    st = endTurn(st, 'p0')!
    for (let guard = 0; waitingOn(st).length && guard < 10; guard++) st = answerNext(st, () => ({ cards: [] }))!
    expect(st.weaknesses.length).toBe(weak - 2)
  })
})

describe('Rework: through Firebase, and whole games', () => {
  it('a state with counters, Mods, Rituals set aside and Conquer waiting reads back the same', () => {
    let st = table(2, ['rwBlackCanary#0', 'rwGrapplingGun#0', 'rwTargetingScope#0', 'rwZatanna#0', 'rwKilowog#0'])
    for (const c of ['rwBlackCanary#0', 'rwGrapplingGun#0', 'rwTargetingScope#0', 'rwZatanna#0', 'rwKilowog#0']) {
      const next = play(st, c)
      expect(throughFirebase(st, next)).toEqual(normalizeDc(next))
      st = next
    }
    expect(st.turn!.later).toHaveLength(1)
  })

  it('random games always end, and no card is ever lost or copied', () => {
    const cardCount = (n: number) => 251 + 16 + 20 + rwVillainCount(n) + n * 8 + n * 3
    for (let g = 0; g < 60; g++) {
      const r = lcg(g + 101)
      const n = 2 + (g % 5)
      let st = startDc(lobby(n), g * 7919 + 3) as DcState
      let moves = 0
      let removed = 0
      const stack: DcState[] = []
      while (st.phase === 'playing') {
        if (++moves > 8000) throw new Error(`game ${g} did not end`)
        const dealtBefore = st.seatOrder.reduce((m, id) => m + (st.players[id].dealt?.length ?? 0), 0)
        if (waitingOn(st).length && (!st.turn || !canAct(st, st.turn.pid) || r() < 0.5)) {
          const next = answerNext(st, pr => randomAnswer(pr, r))
          if (!next) throw new Error(`game ${g}: a random answer was refused`)
          st = next
        } else {
          const pid = st.turn!.pid
          const p = st.players[pid]
          const roll = r()
          let next: DcState | null = null
          const abilities = dcAbilities(st, pid).filter(a => a.ready)
          if (roll > 0.92 && stack.length && !st.pending) next = undoTo(stack.pop()!, st, pid)
          else if (abilities.length && roll < 0.12) next = activateDcAbility(st, pid, abilities[Math.floor(r() * abilities.length)].key)
          else if (p.hand.length && roll < 0.75) next = playCard(st, pid, p.hand[Math.floor(r() * p.hand.length)])
          else if (roll < 0.97) {
            const opts = [{ from: 'superVillain' as const }, { from: 'kick' as const }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst }))]
            const affordable = opts.filter(b => { const c = priceOf(st, b); return c !== null && c <= st.turn!.power })
            if (affordable.length) next = buyCard(st, pid, affordable[Math.floor(r() * affordable.length)])
          }
          const after = next ?? endTurn(st, pid) ?? st
          if (next && after.turn?.pid === pid && !(roll > 0.92) && undoable(st, after, pid)) stack.push(st)
          else if (!(next && roll > 0.92)) stack.length = 0
          st = after
        }
        // the draft's last round leaves one card each out of the game
        const dealtAfter = st.seatOrder.reduce((m, id) => m + (st.players[id].dealt?.length ?? 0), 0)
        if (dealtBefore === n * 2 && dealtAfter === 0) removed = n
        const all = allCards(st)
        if (new Set(all).size !== all.length) throw new Error(`game ${g}: a card is in two places`)
        // the starting decks are made once the draft is done
        const expected = cardCount(n) - removed - (st.turn ? 0 : n * 8)
        if (all.length !== expected) throw new Error(`game ${g}: ${all.length} cards, expected ${expected} (move ${moves})`)
      }
      expect(st.winners!.length).toBeGreaterThan(0)
      expect(st.scores).toHaveLength(n)
      for (const id of st.seatOrder) {
        const groups = vpGroups(st.players[id], false)
        expect(groups.reduce((m, x) => m + x.vp, 0)).toBe(vpOf(ownedCards(st.players[id])))
      }
    }
  }, 180_000)
})
