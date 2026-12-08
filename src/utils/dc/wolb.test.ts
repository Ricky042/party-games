// War of Light Balanced's keyword rework (docs/games/dc-war-of-light-rework.md): each rule of the engine, on small test cards
// laid over War of Light's (setBalancedOverride), and the same moves in a War of Light room doing what they always did.
import { afterEach, describe, expect, it } from 'vitest'
import type { DcAnswer, DcPrompt, DcState } from '../../types/dc'
import {
  activateDcAbility, answerDc, answerNext, buildDcPlayer, buildInitialDcState, cardOf, dcAbilities, endTurn, normalizeDc, playCard,
  promptOf, setDcBaseOptions, startDc, waitingOn,
} from '../dcLogic'
import { WL_COMMANDERS, WL_MAIN_DECK } from '../../data/dcWolCards'
import WOLB from '../../data/wolBalanced.json'
import { setBalancedOverride, setWlSimExtra, syncWlPool, type WlPatch } from './wolPatch'
import { wolDestroyed, wolEvolve, wolUndyingCards, wolUndyingLeft } from './wol'
import { wlbUnlock } from './wolb'
import { topOfDeck } from './core'

const RULES = WOLB.patch.rules
// every card's wl keys as printed, read before any patch: a test card clears them all but its colour
const KEYS = new Map([...WL_MAIN_DECK, ...WL_COMMANDERS].map(c => [c.id, Object.keys(c.wl ?? {})]))
const simple = WL_MAIN_DECK.filter(c => !c.ongoing && c.type !== 'location' && !c.blBack && !c.attack && !c.defense && c.cost >= 1).map(c => c.id)
const [A, B, C, D, E, F, G, H, K1, K2, K3, K4, L1] = simple
const FRONT = WL_MAIN_DECK.find(c => c.blBack)!
const CMD = WL_COMMANDERS[0].id

type CardPatch = NonNullable<WlPatch['cards']>[string]
/** A test card: its printed wl cleared (but its colour), these keys laid on, these top-level fields. */
const mk = (id: string, wl: Record<string, unknown> = {}, top: Partial<CardPatch> = {}): Record<string, CardPatch> =>
  ({ [id]: { attack: null, defense: null, ongoing: null, ...top, wl: { ...Object.fromEntries((KEYS.get(id) ?? []).filter(k => k !== 'colour').map(k => [k, null])), ...wl } } })
const P = (n: number) => ({ k: 'power', n })

afterEach(() => { setBalancedOverride(null); setWlSimExtra(null); syncWlPool(null) })

function lobby(balanced: boolean): DcState {
  const st = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < 3; i++) { st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat'][i], false, i); st.seatOrder.push(`p${i}`) }
  return setDcBaseOptions(st, balanced ? { balanced: true } : { wol: true, draft: false }) as DcState
}
/** Any prompt but the one named: the plainest answer. */
const plainest = (pr: DcPrompt): DcAnswer => ({ cards: pr.cards.slice(0, pr.min), ...(pr.options?.length ? { option: pr.options[0].id } : {}) })
function settle(st: DcState, stopAt?: string): DcState {
  for (let g = 0; g < 40; g++) {
    // the main track's prompts, or an Attack's on its own track
    const pid = waitingOn(st)[0]
    const found = pid ? promptOf(st, pid) : null
    if (!found || (stopAt && found.prompt.verb === stopAt)) return st
    st = answerNext(st, plainest) ?? st
  }
  return st
}

/** A game on p0's turn with these cards laid over (Balanced: the file's rules on, unless `wol`), hands as given, every
 *  deck ten Punches, the rest empty. */
function table(cards: Record<string, CardPatch>, hands: Record<string, string[]> = {}, o: { wol?: boolean; rules?: Record<string, number> } = {}): DcState {
  // War of Light: the test cards as a simulator patch (it lies on any pool; Balanced's rules never reach War of Light)
  if (o.wol) setWlSimExtra({ cards })
  else setBalancedOverride({ cards, rules: { ...RULES, ...o.rules } })
  let st = startDc(lobby(!o.wol), 7) as DcState
  st = settle(st)
  st.turn!.pid = 'p0'
  st.turn!.mem = {}
  st.turn!.power = 0
  for (const pid of st.seatOrder) {
    const p = st.players[pid]
    Object.assign(p, { discard: [], hand: hands[pid] ?? [], crypt: [], locations: [], hero: '' })
    delete p.wlbWill
    p.deck = Array.from({ length: 10 }, (_, i) => `punch#${pid}d${i}`)
  }
  return st
}
const must = (s: DcState | null): DcState => { if (!s) throw new Error('refused'); return s }
const play = (st: DcState, inst: string, pid = 'p0') => must(playCard(st, pid, inst))
const answer = (st: DcState, a: Partial<DcAnswer>, pid = 'p0') => must(answerDc(st, pid, { cards: [], ...a }))
const asked = (st: DcState, pid = 'p0') => promptOf(st, pid)?.prompt
const roundTrip = (st: DcState) => normalizeDc(JSON.parse(JSON.stringify(st)))

describe('War of Light Balanced: no reshuffle in the middle of a turn', () => {
  it('an empty deck draws nothing until the end-of-turn draw, which reshuffles', () => {
    const st = table(mk(A, { fx: [{ k: 'draw', n: 2 }] }), { p0: [`${A}#h`] })
    st.players.p0.deck = []
    st.players.p0.discard = Array.from({ length: 6 }, (_, i) => `punch#x${i}`)
    const s = play(st, `${A}#h`)
    expect(s.players.p0.hand).toEqual([])
    expect(s.players.p0.discard).toHaveLength(6)
    const e = settle(must(endTurn(s, 'p0')))
    expect(e.players.p0.hand).toHaveLength(5)
  })
  it('not while the turn ends either: a foe deck (a First Appearance) nor the turn player after the draw', () => {
    const st = table({})
    st.turn!.ending = true
    for (const pid of ['p0', 'p1']) { st.players[pid].deck = []; st.players[pid].discard = ['punch#z' + pid] }
    expect(topOfDeck(st, 'p1')).toBeNull()
    expect(topOfDeck(st, 'p0')).toBeNull()
    expect(st.players.p1.discard).toHaveLength(1)
  })
  it('War of Light still reshuffles', () => {
    const st = table(mk(A, { fx: [{ k: 'draw', n: 2 }] }), { p0: [`${A}#h`] }, { wol: true })
    st.players.p0.deck = []
    st.players.p0.discard = Array.from({ length: 6 }, (_, i) => `punch#x${i}`)
    expect(play(st, `${A}#h`).players.p0.hand).toHaveLength(2)
  })
})

describe('War of Light Balanced: Recall, and the Madness it sets off held', () => {
  it('discards the top N for the card; its Madness waits for the start of the next turn', () => {
    const st = table({ ...mk(A, { recall: 1 }), ...mk(B, { madness: [P(2)] }) })
    st.players.p0.discard = [`${A}#r`]
    st.players.p0.deck = [`${B}#m`, ...st.players.p0.deck.slice(1)]
    let s = must(endTurn(st, 'p0'))
    expect(asked(s)?.verb).toBe('RECALL')
    expect(asked(s)?.cards).toEqual([`${A}#r`])
    s = answer(s, { cards: [`${A}#r`] })
    const p = s.players.p0
    expect(p.hand).toContain(`${A}#r`)
    expect(p.hand).toHaveLength(5)
    expect(p.discard).toContain(`${B}#m`)
    expect(p.wlbMad).toEqual([`${B}#m`])
    expect(p.wlbRecalled).toBe(1)
    s = roundTrip(s)
    expect(s.players.p0.wlbMad).toEqual([`${B}#m`])
    s = settle(must(endTurn(settle(s), 'p1')))
    s = settle(must(endTurn(s, 'p2')))
    expect(s.turn!.pid).toBe('p0')
    expect(s.turn!.power).toBe(2)
    expect(s.players.p0.wlbMad).toBeUndefined()
  })
  it('is not offered when the deck is too short (it never reshuffles for it)', () => {
    const st = table(mk(A, { recall: 3 }))
    st.players.p0.discard = [`${A}#r`]
    st.players.p0.deck = ['punch#a', 'punch#b']
    const s = must(endTurn(st, 'p0'))
    expect(asked(s)?.verb).not.toBe('RECALL')
  })
})

describe('War of Light Balanced: Undying', () => {
  const cards = { ...mk(A, { undying: true, fx: [P(1)] }), ...mk(B, { undying: true, fx: [P(1)] }), ...mk(C, { fx: [{ k: 'discard', n: 2 }] }) }
  it('one more play for each card discarded on your turn; each card once a turn', () => {
    const st = table(cards, { p0: ['punch#a', 'punch#b', `${C}#h`] })
    st.players.p0.discard = [`${A}#u`, `${B}#u`]
    expect(wolUndyingLeft(st, 'p0')).toBe(1)
    // the two cards in hand are discarded without a question (the only answer)
    let s = play(st, `${C}#h`)
    expect(wolUndyingLeft(s, 'p0')).toBe(3)
    s = must(activateDcAbility(s, 'p0', `undying:${A}#u`))
    expect(wolUndyingLeft(s, 'p0')).toBe(2)
    expect(wolUndyingCards(s, 'p0')).not.toContain(`${A}#u`)
    expect(wolUndyingCards(s, 'p0')).toContain(`${B}#u`)
  })
  it('a Mill bonus in play (Aquaman) is not a discard', () => {
    const st = table({ ...cards, ...mk(D, { millPlus: 2 }, { type: 'location' }) })
    st.players.p0.discard = [`${A}#u`, `${B}#u`]
    st.players.p0.locations = [`${D}#l`]
    expect(wolUndyingLeft(st, 'p0')).toBe(1)
  })
  it('a Construct with Undying comes back from the pile into the Battery; a Location with it does not', () => {
    const more = { ...mk(D, { undying: true, on: [{ when: 'turnStart', ops: [P(1)] }] }, { ongoing: true }),
      ...mk(E, { undying: true, on: [{ when: 'turnStart', ops: [P(1)] }] }, { ongoing: true, type: 'location' }) }
    const st = table(more)
    st.players.p0.discard = [`${D}#u`, `${E}#u`]
    expect(wolUndyingCards(st, 'p0')).toEqual([`${D}#u`])
    const s = must(activateDcAbility(st, 'p0', `undying:${D}#u`))
    expect(s.players.p0.locations).toContain(`${D}#u`)
    expect(s.players.p0.discard).not.toContain(`${D}#u`)
  })
  it('War of Light: once a turn whatever is discarded', () => {
    const st = table(cards, { p0: ['punch#a', 'punch#b', `${C}#h`] }, { wol: true })
    st.players.p0.discard = [`${A}#u`]
    const s = play(st, `${C}#h`)
    expect(wolUndyingLeft(s, 'p0')).toBe(1)
  })
})

describe('War of Light Balanced: Will', () => {
  it('one Will for a batch of destroys, never past willMax', () => {
    const cards = mk(A, { fx: [{ k: 'destroy', from: 'hand', n: 2 }] })
    let s = play(table(cards, { p0: [`${A}#h`, 'punch#a', 'punch#b'] }), `${A}#h`)
    s = answer(s, { cards: ['punch#a', 'punch#b'] })
    expect(s.players.p0.wlbWill).toBe(1)
    const st = table(cards, { p0: [`${A}#h`, 'punch#a'] })
    st.players.p0.wlbWill = 10
    expect(answer(play(st, `${A}#h`), { cards: ['punch#a'] }).players.p0.wlbWill).toBe(10)
  })
  it("a foe's Attack destroying my card gives me Will, and my Ember's Power is lost on their turn", () => {
    const cards = { ...mk(D, { fx: [{ k: 'attack', foe: [{ k: 'destroyRandomHand' }] }] }), ...mk(F, { ember: [{ k: 'draw', n: 1 }, P(2)] }) }
    const s0 = play(table(cards, { p0: [`${D}#h`], p1: [`${F}#x`], p2: ["punch#q"] }), `${D}#h`)
    const s = settle(s0)
    expect(s.players.p1.wlbWill).toBe(1)
    expect(s.players.p2.wlbWill).toBe(1)
    expect(s.players.p1.crypt).toContain(`${F}#x`)
    // Ember: the draw happens, the Power is lost (it isn't p1's turn)
    expect(s.players.p1.hand).toHaveLength(1)
    expect(s.turn!.power).toBe(0)
    const r = roundTrip(s)
    expect(r.players.p1.wlbWill).toBe(1)
    expect('wlbWill' in r.players.p0).toBe(false)
  })
  it('a Will card asks PLAIN or SPEND only when the Will is there; spending runs the bigger effect', () => {
    const cards = mk(G, { fx: [P(1)], will: { n: 3, ops: [P(4)] } })
    const st = table(cards, { p0: [`${G}#h`] })
    st.players.p0.wlbWill = 3
    let s = play(st, `${G}#h`)
    expect(asked(s)?.options?.map(o => o.id)).toEqual(['plain', 'will'])
    s = answer(s, { option: 'will' })
    expect(s.turn!.power).toBe(4)
    expect(s.players.p0.wlbWill).toBeUndefined()
    const poor = table(cards, { p0: [`${G}#h`] })
    poor.players.p0.wlbWill = 2
    const q = play(poor, `${G}#h`)
    expect(q.pending).toBeFalsy()
    expect(q.turn!.power).toBe(1)
  })
  it('an ability costing Will is ready only with the Will to pay', () => {
    const cards = mk(K1, { use: { label: 'Spend 2 Will: +3 Power', cost: { k: 'will', n: 2 }, ops: [P(3)] } }, { ongoing: true })
    const st = table(cards)
    st.players.p0.locations = [`${K1}#a`]
    st.players.p0.wlbWill = 1
    expect(dcAbilities(st, 'p0').find(a => a.key === `use:${K1}#a`)?.ready).toBe(false)
    st.players.p0.wlbWill = 2
    const s = must(activateDcAbility(st, 'p0', `use:${K1}#a`))
    expect(s.turn!.power).toBe(3)
    expect(s.players.p0.wlbWill).toBeUndefined()
  })
})

describe('War of Light Balanced: Delve', () => {
  const cards = {
    ...mk(E, { fx: [P(1)], delve: { steps: [{ min: 3, ops: [P(3)] }, { min: 6, ops: [P(6)] }] } }),
    ...mk(B, {}, { cost: 2 }), ...mk(C, {}, { cost: 2 }), ...mk(D, {}, { cost: 3 }),
  }
  const delving = (pile: string[]) => {
    const st = table(cards, { p0: [`${E}#h`] })
    st.players.p0.discard = pile
    return play(st, `${E}#h`)
  }
  const pile = [`${B}#1`, `${C}#1`, `${D}#1`, 'punch#z']
  it('asks PLAIN or DELVE; starters are never offered; the top step met happens; one Will', () => {
    let s = delving(pile)
    expect(asked(s)?.options?.find(o => o.id === 'delve')?.label).toBe('DELVE 3+ / 6+')
    s = answer(s, { option: 'delve' })
    expect(asked(s)?.verb).toBe('DELVE')
    expect(asked(s)?.cards).toEqual([`${B}#1`, `${C}#1`, `${D}#1`])
    s = answer(s, { cards: [`${B}#1`, `${C}#1`] })
    expect(s.turn!.power).toBe(3)
    expect(s.players.p0.crypt).toEqual([`${B}#1`, `${C}#1`])
    expect(s.players.p0.wlbWill).toBe(1)
  })
  it('over the top step gives the top step; no step met destroys the cards all the same', () => {
    expect(answer(answer(delving(pile), { option: 'delve' }), { cards: [`${B}#1`, `${C}#1`, `${D}#1`] }).turn!.power).toBe(6)
    const s = answer(answer(delving(pile), { option: 'delve' }), { cards: [`${B}#1`] })
    expect(s.turn!.power).toBe(0)
    expect(s.players.p0.crypt).toEqual([`${B}#1`])
    expect(s.players.p0.wlbWill).toBe(1)
  })
  it('no fodder: no question, the plain effect', () => {
    const s = delving(['punch#z'])
    expect(s.pending).toBeFalsy()
    expect(s.turn!.power).toBe(1)
  })
})

describe('War of Light Balanced: Entomb and Ember', () => {
  it('a Line-Up card into my Crypt, destroyed: Will, and its Ember goes off at once', () => {
    const cards = { ...mk(A, { fx: [{ k: 'entomb', n: 20 }] }), ...mk(F, { ember: [P(2)] }) }
    const st = table(cards, { p0: [`${A}#h`] })
    st.lineUp[0] = `${F}#L`
    let s = play(st, `${A}#h`)
    expect(asked(s)?.verb).toBe('ENTOMB')
    s = settle(answer(s, { cards: [`${F}#L`] }))
    expect(s.players.p0.crypt).toContain(`${F}#L`)
    expect(s.lineUp).not.toContain(`${F}#L`)
    expect(s.players.p0.wlbWill).toBe(1)
    expect(s.turn!.power).toBe(2)
  })
  it('Ember goes off from the hand on my own turn, Power and all', () => {
    const cards = { ...mk(A, { fx: [{ k: 'destroy', from: 'hand', n: 1 }] }), ...mk(F, { ember: [P(2)] }) }
    const s = settle(answer(play(table(cards, { p0: [`${A}#h`, `${F}#h`] }), `${A}#h`), { cards: [`${F}#h`] }))
    expect(s.turn!.power).toBe(2)
  })
})

describe('War of Light Balanced: the return at a reshuffle, and Black Lantern sides into the Crypt', () => {
  const cards = { ...mk(F, { ember: [P(2)] }), ...mk(A, { fx: [{ k: 'destroy', from: 'hand', n: 1 }] }) }
  it('asked only when the draw reshuffles; the cards picked join the deck', () => {
    const st = table(cards)
    st.players.p0.crypt = [`${F}#c`]
    st.players.p0.deck = []
    st.players.p0.discard = Array.from({ length: 6 }, (_, i) => `punch#x${i}`)
    let s = must(endTurn(st, 'p0'))
    expect(asked(s)?.verb).toBe('RETURN')
    s = answer(s, { cards: [`${F}#c`] })
    expect(s.players.p0.crypt).toEqual([])
    expect([...s.players.p0.hand, ...s.players.p0.deck]).toContain(`${F}#c`)
    const full = table(cards)
    full.players.p0.crypt = [`${F}#c`]
    expect(asked(must(endTurn(full, 'p0')))?.verb).not.toBe('RETURN')
  })
  it('a Black Lantern front destroyed flips into the Crypt (War of Light: the discard pile)', () => {
    const back = `${FRONT.blBack}#h`
    const bal = answer(play(table(cards, { p0: [`${A}#h`, `${FRONT.id}#h`] }), `${A}#h`), { cards: [`${FRONT.id}#h`] })
    expect(bal.players.p0.crypt).toContain(back)
    expect(wolEvolve(bal, back)).toBe(1)
    const wol = answer(play(table(cards, { p0: [`${A}#h`, `${FRONT.id}#h`] }, { wol: true }), `${A}#h`), { cards: [`${FRONT.id}#h`] })
    expect(wol.players.p0.discard).toContain(back)
  })
})

describe('War of Light Balanced: the Battery and the Locations', () => {
  const cards = {
    ...mk(K1, {}, { ongoing: true }), ...mk(K2, {}, { ongoing: true }), ...mk(K3, {}, { ongoing: true }), ...mk(K4, { fx: [P(1)] }, { ongoing: true }),
    ...mk(L1, {}, { type: 'location' }), ...mk(H, { fx: [{ k: 'destroyInPlay' }] }),
  }
  it('a 4th Construct destroys one of the other three: into the Crypt, one Will', () => {
    const st = table(cards, { p0: [`${K4}#h`] })
    st.players.p0.locations = [`${K1}#a`, `${K2}#a`, `${K3}#a`]
    let s = play(st, `${K4}#h`)
    // full: it asks BUILD or PLAY IT first
    const once = answer(s, { option: 'playit' })
    expect(once.players.p0.locations).toEqual([`${K1}#a`, `${K2}#a`, `${K3}#a`])
    expect(once.turn!.played).toContain(`${K4}#h`)
    expect(once.pending).toBeFalsy()
    s = answer(s, { option: 'build' })
    expect(s.turn!.power).toBe(1)
    expect(asked(s)?.verb).toBe('DESTROY')
    expect(asked(s)?.cards).toEqual([`${K1}#a`, `${K2}#a`, `${K3}#a`])
    s = answer(s, { cards: [`${K2}#a`] })
    expect(s.players.p0.locations).toEqual([`${K1}#a`, `${K3}#a`, `${K4}#h`])
    expect(s.players.p0.crypt).toEqual([`${K2}#a`])
    expect(s.players.p0.wlbWill).toBe(1)
  })
  it('a Location takes no slot; War of Light has no Battery', () => {
    const st = table(cards, { p0: [`${K4}#h`] })
    st.players.p0.locations = [`${K1}#a`, `${K2}#a`, `${L1}#a`]
    expect(play(st, `${K4}#h`).pending).toBeFalsy()
    const wol = table(cards, { p0: [`${K4}#h`] }, { wol: true })
    wol.players.p0.locations = [`${K1}#a`, `${K2}#a`, `${K3}#a`]
    expect(play(wol, `${K4}#h`).pending).toBeFalsy()
  })
  it('a Location in play is never offered to be taken out', () => {
    const st = table(cards, { p0: [`${H}#h`] })
    st.players.p1.locations = [`${L1}#a`]
    expect(play(st, `${H}#h`).pending).toBeFalsy()
    const wol = table(cards, { p0: [`${H}#h`] }, { wol: true })
    wol.players.p1.locations = [`${L1}#a`]
    expect(asked(play(wol, `${H}#h`))?.cards).toEqual([`${L1}#a`])
  })
})

describe('War of Light Balanced: the commanders, open to everyone', () => {
  const cards = { ...mk(B, { madness: [P(1)] }), [CMD]: { wl: { unlock: { kw: 'madness', n: 2 } } } }
  const calls = (st: DcState, pid = 'p0') => dcAbilities(st, pid).filter(a => a.key.startsWith('call:'))
  it('no draft; every commander offered, locked until the deck holds its keyword (the Crypt does not count)', () => {
    const st = table(cards)
    expect(st.draft && st.pending?.cont.card === '_draft').toBeFalsy()
    st.turn!.power = 20
    st.players.p0.discard = [`${B}#1`]
    st.players.p0.crypt = [`${B}#2`]
    const mine = calls(st).find(a => a.key === `call:${CMD}#p0`)!
    expect(mine.label).toContain('(MADNESS 1/2)')
    expect(mine.ready).toBe(false)
    expect(calls(st).length).toBe(WL_COMMANDERS.filter(c => c.copies > 0).length)
    st.players.p0.hand = [`${B}#3`]
    expect(wlbUnlock(st, 'p0', `${CMD}#p0`)).toMatchObject({ have: 2, need: 2, kw: 'madness' })
    expect(calls(st).find(a => a.key === `call:${CMD}#p0`)!.ready).toBe(true)
  })
  it('a commander with terms is ready only when every one is met; what you did is kept across a save', () => {
    const st = table({ [CMD]: { wl: { unlock: { kw: 'madness', terms: [{ own: 'madness', n: 1 }, { did: 'destroyed', n: 1 }] } } }, ...mk(B, { madness: [P(1)] }) })
    st.players.p0.hand = [`${B}#1`, `${B}#2`]
    // two of the first don't stand in for the second
    expect(wlbUnlock(st, 'p0', `${CMD}#p0`)).toMatchObject({ have: 1, need: 2 })
    // a card destroyed on someone else's turn counts too
    wolDestroyed(st, 'p1', `${A}#9`)
    wolDestroyed(st, 'p0', `${A}#8`)
    expect(st.players.p1.wlbDid).toMatchObject({ destroyed: 1 })
    const back = roundTrip(st)!
    expect(back.players.p0.wlbDid).toMatchObject({ destroyed: 1 })
    expect(wlbUnlock(back, 'p0', `${CMD}#p0`)).toMatchObject({ have: 2, need: 2 })
  })
  it('several players call the same one; each calls once; the call clears Punches and Vulnerabilities, not Weaknesses, with no Will', () => {
    const st = table({ [CMD]: { wl: { unlock: null } } })
    st.turn!.power = 20
    st.players.p0.hand = ['vulnerability#v', 'weakness#w']
    let s = must(activateDcAbility(st, 'p0', `call:${CMD}#p0`))
    const p = s.players.p0
    expect(p.wlbCmd).toBe(CMD)
    expect(p.locations).toEqual([`${CMD}#p0`])
    expect([...p.deck, ...p.hand, ...p.discard].filter(c => /^(punch|vulnerability)#/.test(c))).toEqual([])
    expect(p.hand).toEqual(['weakness#w'])
    expect(p.wlbWill).toBeUndefined()
    expect(calls(s)).toEqual([])
    s.turn!.pid = 'p1'
    s.turn!.power = 20
    s = must(activateDcAbility(s, 'p1', `call:${CMD}#p1`))
    expect(s.players.p1.wlbCmd).toBe(CMD)
    expect(roundTrip(s).players.p1.wlbCmd).toBe(CMD)
  })
  it('War of Light: only your own commander, as before', () => {
    const st = table({}, {}, { wol: true })
    expect(calls(st).length).toBeLessThanOrEqual(1)
    expect(cardOf(CMD).wl?.unlock).toBeUndefined()
  })
})

describe('War of Light Balanced: review fixes', () => {
  const cmdIds = WL_COMMANDERS.map(c => c.id)
  const OPEN = Object.fromEntries(cmdIds.map(id => [id, { wl: { unlock: null } }]))
  const weaknesses = (st: DcState, pid: string) => [...st.players[pid].deck, ...st.players[pid].hand, ...st.players[pid].discard].filter(c => c.startsWith('weakness')).length

  it("Volthoom on top: each player calls the commander of the player on their left, none if they've called none", () => {
    const st = table(OPEN)
    st.svFaceUp = true
    st.superVillains = ['wlSvVolthoom#0', ...st.superVillains.slice(1)]
    st.turn!.power = 20
    st.players.p1.wlbCmd = cmdIds[2]
    const calls = (pid: string) => dcAbilities(st, pid).filter(a => a.key.startsWith('call:')).map(a => a.key)
    expect(calls('p0')).toEqual([`call:${cmdIds[2]}#p0`])
    expect(calls("p2")).toEqual([])
    // p2's left is p0, who has called none
    const s = must(activateDcAbility(st, 'p0', `call:${cmdIds[2]}#p0`))
    expect(s.players.p0.locations).toEqual([`${cmdIds[2]}#p0`])
    expect(s.players.p0.wlbCmd).toBeUndefined()
    // without him, the open choice is back
    st.superVillains = ['wlSvButcher#0', ...st.superVillains.slice(1)]
    expect(calls('p0').length).toBe(WL_COMMANDERS.length)
  })
  it('a borrowed commander goes home when Volthoom is beaten; one a player called themselves stays', async () => {
    const { passiveLeave } = await import('./wolPassives')
    const st = table(OPEN)
    st.players.p0.wlbCmd = cmdIds[0]
    st.players.p0.locations = [`${cmdIds[0]}#p0`]
    st.players.p1.locations = [`${cmdIds[2]}#p1`]
    passiveLeave(st, 'p0', 'wlSvVolthoom#0')
    expect(st.players.p0.locations).toEqual([`${cmdIds[0]}#p0`])
    expect(st.players.p1.locations).toEqual([])
  })
  it('an Ember Resurrect cannot take its own card; Entomb is no free gain to hand', () => {
    const cards = { ...mk(A, { fx: [{ k: 'destroy', from: 'hand', n: 1 }] }), ...mk(F, { ember: [{ k: 'resurrect', n: 9, other: true }] }), ...mk(B, {}, { cost: 2 }) }
    const st = table(cards, { p0: [`${A}#h`, `${F}#h`] })
    st.players.p0.crypt = [`${B}#c`]
    const s = answer(play(st, `${A}#h`), { cards: [`${F}#h`] })
    expect(s.players.p0.crypt).toContain(`${F}#h`)
    expect(asked(s)?.cards).toEqual([`${B}#c`])
    // Book of Life: the card just Entombed is not offered
    const book = { ...mk(A, { fx: [{ k: 'entomb', n: 20 }] }), ...mk(K1, { on: [{ when: 'entomb', ops: [{ k: 'resurrect', n: 9, other: true }] }] }, { ongoing: true }), ...mk(B, {}, { cost: 2 }), ...mk(C, {}, { cost: 2 }) }
    const t = table(book, { p0: [`${A}#h`] })
    t.players.p0.locations = [`${K1}#a`]
    t.players.p0.crypt = [`${B}#c`]
    t.lineUp[0] = `${C}#L`
    let u = answer(play(t, `${A}#h`), { cards: [`${C}#L`] })
    expect(u.players.p0.crypt).toContain(`${C}#L`)
    expect(asked(u)?.cards).toEqual([`${B}#c`])
    u = answer(u, { cards: [] })
    expect(u.players.p0.hand).not.toContain(`${C}#L`)
  })
  it("a First Appearance's Weakness per Construct counts Constructs only (no commander, no Location)", () => {
    const cards = { ...mk(K1, {}, { ongoing: true }), ...mk(L1, {}, { type: 'location' }), ...mk(A, { fx: [{ k: 'eachFoe', foe: [{ k: 'weaknessPerOngoing' }] }] }), ...OPEN }
    const st = table(cards, { p0: [`${A}#h`] })
    st.players.p1.locations = [`${cmdIds[0]}#p1`, `${K1}#a`, `${L1}#a`]
    const s = settle(play(st, `${A}#h`))
    expect(weaknesses(s, 'p1')).toBe(1)
  })
  it("Recall never takes a card whose colour went dark (Relic)", async () => {
    const { wlbRecallCards } = await import('./wolb')
    const st = table(mk(A, { recall: 1 }))
    st.players.p0.discard = [`${A}#r`]
    expect(wlbRecallCards(st, 'p0')).toEqual([`${A}#r`])
    st.wlDark = [cardOf(A).wl!.colour]
    expect(wlbRecallCards(st, 'p0')).toEqual([])
  })
  it('the discard prompt says Construct in Balanced and the old words in War of Light', () => {
    const cards = { ...mk(K1, {}, { ongoing: true }), ...mk(H, { fx: [{ k: 'destroyInPlay' }] }) }
    const st = table(cards, { p0: [`${H}#h`] })
    st.players.p1.locations = [`${K1}#a`]
    expect(asked(play(st, `${H}#h`))?.text).toContain('a Construct in play')
    const wol = table(cards, { p0: [`${H}#h`] }, { wol: true })
    wol.players.p1.locations = [`${K1}#a`]
    expect(asked(play(wol, `${H}#h`))?.text).toContain('an Ongoing card or a Location in play')
  })
})
