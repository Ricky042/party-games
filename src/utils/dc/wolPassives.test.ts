// War of Light: the Super-Villains' passives (decision 470): The Butcher, Atrocitus, Superboy-Prime, Agent Orange, The Anti-Monitor.
import { afterEach, describe, expect, it } from 'vitest'
import type { DcAnswer, DcPrompt, DcState } from '../../types/dc'
import {
  activateDcAbility, answerDc, answerNext, buildDcPlayer, buildInitialDcState, buyCard, canAct, dcAbilities, endTurn, normalizeDc,
  ownedCards, playCard, priceOf, promptOf, scoresOf, setDcBaseOptions, startDc, undoable, waitingOn, wolCycle, WL_RULES,
} from '../dcLogic'

import { WL_MAIN_DECK } from '../../data/dcWolCards'
import { applyPatch, resetPatch } from '../../sim/dc/patch'
import { decodeDc, encodeDc } from '../spectate/boards/dc'
import { wolPassive } from './wolPassives'

const BUTCHER = 'wlSvButcher#0'
const ATROCITUS = 'wlSvAtrocitus#0'
const PRIME = 'wlSvSuperboyPrime#0'
const ORANGE = 'wlSvAgentOrange#0'
const MONITOR = 'wlSvAntiMonitor#0'
const NEKRON = 'wlSvNekron#0'
const REST = ['wlSvKrona#0', 'wlSvRelic#0', 'wlSvParallax#0']

afterEach(() => resetPatch())

/** A War of Light game on p0's turn with Power to spend, `top` face up, empty hands and piles, a known Line-Up and main deck. */
function table(top: string, n = 3, power = 20): DcState {
  const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    lobby.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat', 'Dev', 'Eve'][i], false, i)
    lobby.seatOrder.push(`p${i}`)
  }
  let st = startDc(setDcBaseOptions(lobby, { wol: true }) as DcState, 11) as DcState
  for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
  st.turn!.pid = 'p0'
  st.turn!.power = power
  st.turn!.mem = {}
  st.superVillains = [top, ...[NEKRON, ...REST].filter(c => c !== top)]
  st.svFaceUp = true
  for (const id of st.seatOrder) {
    const p = st.players[id]
    p.hand = []
    p.discard = []
    p.crypt = []
    p.locations = []
    p.hero = ''
    p.deck = Array.from({ length: 12 }, (_, i) => `punch#${id}d${i}`)
  }
  return st
}
const withHand = (st: DcState, pid: string, hand: string[]) => { st.players[pid].hand = hand; return st }
const keyOf = (st: DcState, key: string) => dcAbilities(st, 'p0').find(a => a.key === key)
const answer = (st: DcState, pid: string, a: Partial<DcAnswer>) => answerDc(st, pid, { cards: [], ...a }) as DcState
const use = (st: DcState, key: string, pid = 'p0') => activateDcAbility(st, pid, key) as DcState
const buy = (st: DcState, pid = 'p0') => buyCard(st, pid, { from: 'superVillain' }) as DcState
const cardOfWl = (min: number, max: number) => WL_MAIN_DECK.filter(c => c.cost >= min && c.cost <= max)
/** Every card in the room, the hoard included (a commander waits beside its player and is not one of them). */
function everyCard(st: DcState): string[] {
  const out = [...st.mainDeck, ...st.lineUp.filter(Boolean), ...st.kicks, ...st.weaknesses, ...st.superVillains, ...st.destroyed, ...(st.wlHoard ?? [])]
  for (const id of st.seatOrder) out.push(...ownedCards(st.players[id]))
  if (st.turn) out.push(...st.turn.played, ...st.turn.borrowed.map(b => b.inst))
  return out.filter(c => !c.startsWith('wlc'))
}
const lineUpOf = (st: DcState, n = 5) => {
  const cards = WL_MAIN_DECK.filter(c => c.cost <= 6).slice(0, n + 6).map((c, i) => `${c.id}#L${i}`)
  st.lineUp = cards.slice(0, n)
  st.wlOrder = [...st.lineUp]
  st.mainDeck = cards.slice(n)
  return st
}

describe('the window: from the reveal to the defeat', () => {
  it('a passive is active while its villain is face up on top, in a War of Light game', () => {
    const st = table(BUTCHER)
    expect(wolPassive(st)).toBe('butcher')
    st.svFaceUp = false
    expect(wolPassive(st)).toBeUndefined()
    expect(wolPassive(table(NEKRON))).toBeUndefined()
    expect(wolPassive(table(ATROCITUS))).toBe('atrocitus')
    expect(wolPassive(table(PRIME))).toBe('superboyPrime')
    expect(wolPassive(table(ORANGE))).toBe('agentOrange')
    expect(wolPassive(table(MONITOR))).toBe('antiMonitor')
  })
  it('ends at the defeat, and the next one starts when he is revealed, not before', () => {
    let st = table(NEKRON, 3, 40)
    st.superVillains = [NEKRON, BUTCHER, ...REST]
    st = buy(st)
    expect(wolPassive(st)).toBeUndefined()
    expect(dcAbilities(st, 'p0').some(a => a.key.startsWith('pv:'))).toBe(false)
    st = answer(st, 'p0', { option: 'trophy' })
    expect(st.superVillains[0]).toBe(BUTCHER)
    expect(wolPassive(st)).toBeUndefined()
    st = endTurn(st, 'p0')!
    expect(st.svFaceUp).toBe(true)
    expect(wolPassive(st)).toBe('butcher')
  })
})

describe('The Butcher: Feed the Beast', () => {
  it('once a turn, destroys a card in hand for +3 Power and the next one costs 1 more', () => {
    let st = withHand(table(BUTCHER, 3, 0), 'p0', ['punch#a', 'punch#b', 'weakness#w'])
    expect(keyOf(st, 'pv:feed')).toMatchObject({ ready: true, source: BUTCHER })
    expect(keyOf(st, 'pv:feed')!.label).toMatch(/Feed the Beast/)
    const printed = priceOf(st, { from: 'superVillain' })!
    st = use(st, 'pv:feed')
    expect(promptOf(st, 'p0')!.prompt.cards).toEqual(['punch#a', 'punch#b', 'weakness#w'])
    st = answer(st, 'p0', { cards: ['weakness#w'] })
    expect(st.turn!.power).toBe(WL_RULES.feedPower)
    expect(st.players.p0.hand).toEqual(['punch#a', 'punch#b'])
    expect(st.weaknesses).toContain('weakness#w')
    expect(st.wlFed).toBe(1)
    expect(priceOf(st, { from: 'superVillain' })).toBe(printed + 1)
    // once a turn
    expect(keyOf(st, 'pv:feed')!.ready).toBe(false)
    expect(activateDcAbility(st, 'p0', 'pv:feed')).toBeNull()
  })
  it('anyone feeding him raises the price, and a new turn lets the next player feed', () => {
    let st = withHand(table(BUTCHER, 3, 0), 'p0', ['punch#a', 'kick#b'])
    st = answer(use(st, 'pv:feed'), 'p0', { cards: ['punch#a'] })
    st = endTurn(st, 'p0')!
    expect(st.turn!.pid).toBe('p1')
    st = withHand(st, 'p1', ['punch#c', 'kick#d'])
    expect(dcAbilities(st, 'p1').find(a => a.key === 'pv:feed')!.ready).toBe(true)
    st = answer(use(st, 'pv:feed', 'p1'), 'p1', { cards: ['punch#c'] })
    expect(st.wlFed).toBe(2)
    expect(priceOf(st, { from: 'superVillain' })).toBe(10 + 2)
  })
  it('a last card needs no question; an empty hand cannot feed; the tunable number is read', () => {
    let st = withHand(table(BUTCHER, 3, 0), 'p0', ['punch#a'])
    st = use(st, 'pv:feed')
    expect(st.pending).toBeUndefined()
    expect(st.turn!.power).toBe(3)
    expect(withHand(table(BUTCHER), 'p0', [])).toBeTruthy()
    expect(keyOf(withHand(table(BUTCHER), 'p0', []), 'pv:feed')!.ready).toBe(false)
    applyPatch({ rules: { feedPower: 5 } })
    expect(use(withHand(table(BUTCHER, 3, 0), 'p0', ['punch#a']), 'pv:feed').turn!.power).toBe(5)
  })
  it('wlFed ends with him', () => {
    let st = withHand(table(BUTCHER, 3, 40), 'p0', ['punch#a', 'kick#b'])
    st = answer(use(st, 'pv:feed'), 'p0', { cards: ['punch#a'] })
    st = answer(buy(st), 'p0', { option: 'trophy' })
    expect(st.wlFed).toBeUndefined()
  })
})

describe('Atrocitus: Blood Plague', () => {
  it('passes a Weakness to the player on your left for +2 Power, any number of times', () => {
    let st = withHand(table(ATROCITUS, 3, 0), 'p0', ['weakness#a', 'weakness#b', 'punch#c'])
    const before = st
    expect(keyOf(st, 'pv:plague')!.ready).toBe(true)
    expect(keyOf(st, 'pv:plague')!.label).toMatch(/Blood Plague/)
    // two Weakness cards are the same card: no question
    st = use(st, 'pv:plague')
    expect(st.pending).toBeUndefined()
    expect(st.players.p1.discard).toEqual(['weakness#a'])
    expect(st.players.p0.hand).toEqual(['weakness#b', 'punch#c'])
    expect(st.turn!.power).toBe(WL_RULES.plaguePower)
    expect(st.log.some(e => e.kind === 'pass' && e.by === 'p0' && e.to === 'p1')).toBe(true)
    // a foe's pile changed: it cannot be taken back
    expect(undoable(before, st, 'p0')).toBe(false)
    // a second one
    st = use(st, 'pv:plague')
    expect(st.players.p1.discard).toEqual(['weakness#a', 'weakness#b'])
    expect(st.turn!.power).toBe(2 * WL_RULES.plaguePower)
    expect(keyOf(st, 'pv:plague')!.ready).toBe(false)
  })
  it('needs a Weakness in hand, and skips a seat voted out', () => {
    expect(keyOf(withHand(table(ATROCITUS), 'p0', ['punch#a']), 'pv:plague')!.ready).toBe(false)
    const st = withHand(table(ATROCITUS, 3, 0), 'p0', ['weakness#a'])
    st.kicked = ['p1']
    const after = use(st, 'pv:plague')
    expect(after.players.p2.discard).toEqual(['weakness#a'])
    expect(after.players.p1.discard).toEqual([])
  })
})

describe('Superboy-Prime: Tantrum', () => {
  const cheap = () => cardOfWl(1, 3)[0]
  const dear = () => cardOfWl(5, 6)[0]
  function bought(power: number, extra: (st: DcState) => void = () => {}) {
    let st = lineUpOf(table(PRIME, 3, power))
    st.lineUp = [`${cheap().id}#c`, `${dear().id}#d`, ...st.lineUp.slice(2)]
    st.wlOrder = [...st.lineUp]
    extra(st)
    st = buyCard(st, 'p0', { from: 'lineUp', inst: `${cheap().id}#c` })!
    st = buyCard(st, 'p0', { from: 'lineUp', inst: `${dear().id}#d` })!
    return st
  }
  it('above 10 Power made, destroys the dearest card gained this turn from your discard pile', () => {
    let st = bought(20)
    expect(st.players.p0.discard).toEqual(expect.arrayContaining([`${dear().id}#d`]))
    st = endTurn(st, 'p0')!
    expect(st.players.p0.crypt).toContain(`${dear().id}#d`)
    expect(st.players.p0.discard).not.toContain(`${dear().id}#d`)
    expect(st.players.p0.discard).toContain(`${cheap().id}#c`)
    expect(st.log.find(e => e.kind === 'destroy' && e.note === 'tantrum')).toMatchObject({ card: `${dear().id}#d`, from: 'discard' })
  })
  it('counts the Power spent as well as what is left, and does not fire at 10 or less', () => {
    let low = bought(10)
    low = endTurn(low, 'p0')!
    expect(low.players.p0.crypt).not.toContain(`${dear().id}#d`)
    expect(low.players.p0.discard).toContain(`${dear().id}#d`)
    applyPatch({ rules: { tantrumOver: 9 } })
    const high = endTurn(bought(10), 'p0')!
    expect(high.players.p0.crypt).toContain(`${dear().id}#d`)
  })
  it('spares a Victory Point, and ties go to the first', () => {
    let st = lineUpOf(table(PRIME, 3, 20))
    const same = cardOfWl(3, 3)
    const [a, b] = [`${same[0].id}#a`, `${same[1]?.id ?? same[0].id}#b`]
    st.lineUp = [a, b, ...st.lineUp.slice(2)]
    st.wlOrder = [...st.lineUp]
    st = buyCard(st, 'p0', { from: 'lineUp', inst: a })!
    st = buyCard(st, 'p0', { from: 'lineUp', inst: b })!
    st = buyCard(st, 'p0', { from: 'kick' })!
    expect(st.players.p0.wlVp).toHaveLength(1)
    st = endTurn(st, 'p0')!
    const tantrum = st.log.filter(e => e.kind === 'destroy' && e.note === 'tantrum').map(e => e.card)
    expect(tantrum).toEqual([a])
    expect(st.players.p0.wlVp).toHaveLength(1)
    // only a Victory Point gained: nothing to destroy
    let vp = table(PRIME, 3, 20)
    vp = endTurn(buyCard(vp, 'p0', { from: 'kick' })!, 'p0')!
    expect(vp.players.p0.crypt).toEqual([])
  })
  it('does nothing under another villain', () => {
    const st = endTurn(bought0(), 'p0')!
    expect(st.players.p0.crypt).toEqual([])
    function bought0() {
      let s = lineUpOf(table(NEKRON, 3, 20))
      s = buyCard(s, 'p0', { from: 'lineUp', inst: s.lineUp[0] })!
      return s
    }
  })
})

describe('Agent Orange: The Hoard', () => {
  it('a sweep goes to the hoard, not the main deck; he costs 1 more for every 2', () => {
    let st = lineUpOf(table(ORANGE))
    const [a, b] = st.lineUp
    const deck = st.mainDeck.length
    const total = everyCard(st).length
    expect(priceOf(st, { from: 'superVillain' })).toBe(9)
    st = endTurn(st, 'p0')!
    expect(st.wlHoard).toEqual([a, b])
    expect(st.mainDeck).toHaveLength(deck - 2)
    expect(everyCard(st)).toHaveLength(total)
    expect(priceOf(st, { from: 'superVillain' })).toBe(10)
    // the line-up refilled; sweep again next turn: four in the hoard
    st = endTurn(st, 'p1')!
    expect(st.wlHoard).toHaveLength(4)
    expect(priceOf(st, { from: 'superVillain' })).toBe(11)
    expect(everyCard(st)).toHaveLength(total)
  })
  it('a cycle puts all five in the hoard', () => {
    let st = lineUpOf(table(ORANGE, 3, 5))
    const line = [...st.lineUp]
    const total = everyCard(st).length
    st = wolCycle(st, 'p0')!
    expect(st.wlHoard).toEqual(line)
    expect(priceOf(st, { from: 'superVillain' })).toBe(9 + 2)
    expect(everyCard(st)).toHaveLength(total)
  })
  it('beaten: the beater takes 2 of the hoard into their discard pile, the rest go to the bottom of the main deck', () => {
    let st = lineUpOf(table(ORANGE, 3, 5))
    st = wolCycle(st, 'p0')!
    const hoard = [...st.wlHoard!]
    st.turn!.power = 40
    const total = everyCard(st).length
    const mainBefore = [...st.mainDeck]
    st = buy(st)
    // the spoils question first, then the hoard's
    expect(promptOf(st, 'p0')!.prompt.kind).toBe('option')
    expect(wolPassive(st)).toBeUndefined()
    expect(everyCard(st)).toHaveLength(total)
    st = answer(st, 'p0', { option: 'trophy' })
    const pr = promptOf(st, 'p0')!.prompt
    expect(pr.kind).toBe('choose')
    expect(pr.cards).toEqual(hoard)
    expect([pr.min, pr.max]).toEqual([2, 2])
    st = answer(st, 'p0', { cards: [hoard[1], hoard[3]] })
    expect(st.players.p0.discard).toEqual(expect.arrayContaining([hoard[1], hoard[3]]))
    expect(st.mainDeck).toEqual([...mainBefore, hoard[0], hoard[2], hoard[4]])
    expect(st.wlHoard).toBeUndefined()
    expect(everyCard(st)).toHaveLength(total)
    expect(new Set(everyCard(st)).size).toBe(total)
  })
  it('a small hoard is taken whole, without a question; after he falls sweeps go back to the main deck', () => {
    let st = lineUpOf(table(ORANGE, 3, 40))
    st = endTurn(st, 'p0')!
    st = endTurn(st, 'p1')!
    expect(st.wlHoard).toHaveLength(4)
    st = lineUpOf(table(ORANGE, 3, 40))
    st.wlHoard = [st.mainDeck.pop()!]
    const total = everyCard(st).length
    st = buy(st)
    expect(st.wlHoard).toBeUndefined()
    expect(st.players.p0.discard).toHaveLength(1)
    st = answer(st, 'p0', { option: 'trophy' })
    expect(st.pending).toBeUndefined()
    expect(everyCard(st)).toHaveLength(total)
    const deck = st.mainDeck.length
    st = endTurn(st, 'p0')!
    expect(st.wlHoard).toBeUndefined()
    expect(st.mainDeck.length).toBeGreaterThanOrEqual(deck - 3)
  })
  it('is rebuilt from Firebase (the hoard is empty, then not)', () => {
    const st = lineUpOf(table(ORANGE))
    st.wlHoard = ['wlFearGas#x', 'wlScar#y']
    expect(normalizeDc(JSON.parse(JSON.stringify(st))).wlHoard).toEqual(['wlFearGas#x', 'wlScar#y'])
    delete st.wlHoard
    expect('wlHoard' in normalizeDc(JSON.parse(JSON.stringify(st)))).toBe(false)
  })
})

describe('The Anti-Monitor: Raid Boss', () => {
  it('costs 30 less the damage, plus the surcharge, and never below 0', () => {
    const st = table(MONITOR)
    expect(priceOf(st, { from: 'superVillain' })).toBe(WL_RULES.amHealth)
    st.wlDamage = { p0: 10, p1: 7 }
    expect(priceOf(st, { from: 'superVillain' })).toBe(13)
    st.players.p0.wlBeat = 2
    expect(priceOf(st, { from: 'superVillain' })).toBe(15)
    st.wlDamage = { p0: 40 }
    expect(priceOf(st, { from: 'superVillain' })).toBe(2)
    st.turn!.svDiscount = 5
    expect(priceOf(st, { from: 'superVillain' })).toBe(0)
  })
  it('a strike spends Power and the damage stays across turns', () => {
    let st = table(MONITOR, 3, 12)
    st = use(st, 'pv:strike')
    const pr = promptOf(st, 'p0')!.prompt
    expect(pr.kind).toBe('option')
    expect(pr.options!.map(o => o.id)).toEqual(['1', '2', '3', '5', '8', 'all'])
    st = answer(st, 'p0', { option: '5' })
    expect(st.turn!.power).toBe(7)
    expect(st.wlDamage).toEqual({ p0: 5 })
    expect(priceOf(st, { from: 'superVillain' })).toBe(25)
    // all of it
    st = answer(use(st, 'pv:strike'), 'p0', { option: 'all' })
    expect(st.turn!.power).toBe(0)
    expect(st.wlDamage).toEqual({ p0: 12 })
    expect(keyOf(st, 'pv:strike')!.ready).toBe(false)
    st = endTurn(st, 'p0')!
    expect(st.wlDamage).toEqual({ p0: 12 })
    expect(priceOf(st, { from: 'superVillain' })).toBe(18)
  })
  it('only offers amounts below what is left, and never the last point of health', () => {
    let st = table(MONITOR, 3, 50)
    st.wlDamage = { p1: 25 }
    st = use(st, 'pv:strike')
    const opts = promptOf(st, 'p0')!.prompt.options!
    expect(opts.map(o => o.id)).toEqual(['1', '2', '3', 'all'])
    expect(opts.find(o => o.id === 'all')!.label).toMatch(/4/)
    st = answer(st, 'p0', { option: 'all' })
    expect(st.wlDamage).toEqual({ p1: 25, p0: 4 })
    expect(priceOf(st, { from: 'superVillain' })).toBe(1)
    expect(st.superVillains[0]).toBe(MONITOR)
  })
  it('beaten: the other players tied for the most damage get 4 VP; the killer is excluded; the damage is cleared', () => {
    let st = table(MONITOR, 3, 100)
    st.wlDamage = { p0: 15, p1: 6, p2: 6 }
    const vpBefore = scoresOf(st).map(s => s.vp)
    st = buy(st)
    expect(priceOf(st, { from: 'superVillain' })).toBeNull()
    expect(st.players.p1.wlPassVp).toBe(WL_RULES.amAssistVp)
    expect(st.players.p2.wlPassVp).toBe(WL_RULES.amAssistVp)
    expect(st.players.p0.wlPassVp).toBeUndefined()
    expect(st.wlDamage).toBeUndefined()
    const after = scoresOf(st)
    expect(after.find(s => s.pid === 'p1')!.vp).toBe(vpBefore[1] + 4)
    expect(after.find(s => s.pid === 'p2')!.vp).toBe(vpBefore[2] + 4)
  })
  it('only the top other damager, even when one did not strike last; none with no damage', () => {
    let st = table(MONITOR, 3, 100)
    st.wlDamage = { p1: 9, p2: 8 }
    st = buy(st)
    expect(st.players.p1.wlPassVp).toBe(4)
    expect(st.players.p2.wlPassVp).toBeUndefined()
    let none = table(MONITOR, 3, 100)
    none = buy(none)
    expect([none.players.p1.wlPassVp, none.players.p2.wlPassVp]).toEqual([undefined, undefined])
  })
  it('comes back from Firebase, and is cleared by a new game', () => {
    const st = table(MONITOR)
    st.wlDamage = { p0: 3 }
    st.players.p1.wlPassVp = 4
    st.wlFed = 2
    const back = normalizeDc(JSON.parse(JSON.stringify(st)))
    expect(back.wlDamage).toEqual({ p0: 3 })
    expect(back.players.p1.wlPassVp).toBe(4)
    expect(back.wlFed).toBe(2)
    st.phase = 'ended'
    const again = startDc(st, 5)!
    expect(again.wlDamage).toBeUndefined()
    expect(again.wlFed).toBeUndefined()
    expect(again.wlHoard).toBeUndefined()
    expect(again.players.p1.wlPassVp).toBeUndefined()
  })
  it('a watcher sees the passive and the VP', () => {
    const st = table(MONITOR)
    st.wlDamage = { p1: 6 }
    st.players.p2.wlPassVp = 4
    const key = Object.fromEntries(st.seatOrder.map((id, i) => [id, `s${i}`]))
    const seats = Object.fromEntries(st.seatOrder.map(id => [key[id], { name: st.players[id].name }]))
    const board = encodeDc(st, key)
    expect(board.passive).toEqual({ id: 'antiMonitor', damage: [['s1', 6]] })
    expect(board.svCost).toBe(24)
    expect(board.seats.s2.passVp).toBe(4)
    const back = decodeDc({ board: JSON.parse(JSON.stringify(board)), order: st.seatOrder.map(id => key[id]), seats, turn: 's0', phase: 'playing' })!
    expect(back.passive).toEqual({ id: 'antiMonitor', hoard: 0, damage: [['s1', 6]], fed: 0 })
    expect(back.seats.s2.passVp).toBe(4)
    expect(back.svCost).toBe(24)
    // a made-up passive is dropped
    const odd = JSON.parse(JSON.stringify(board))
    odd.passive = { id: 'x'.repeat(40), hoard: 9999 }
    expect(decodeDc({ board: odd, order: st.seatOrder.map(id => key[id]), seats, turn: 's0', phase: 'playing' })!.passive).toBeUndefined()
    // no passive under Nekron
    expect(encodeDc(table(NEKRON), key).passive).toBeUndefined()
    const hoard = lineUpOf(table(ORANGE))
    hoard.wlHoard = [hoard.mainDeck[0], hoard.mainDeck[1], hoard.mainDeck[2]]
    expect(encodeDc(hoard, key).passive).toEqual({ id: 'agentOrange', hoard: 3 })
  })
})

// ── Whole games with a passive forced on top ────────────────────────────────────────────────────────────────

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

describe('random games with a passive on top from the start', () => {
  const cardCount = (n: number) => WL_MAIN_DECK.reduce((t, c) => t + c.copies, 0) + 60 + 20 + 8 + n * 10
  for (const [name, sv] of [['The Butcher', BUTCHER], ['Atrocitus', ATROCITUS], ['Superboy-Prime', PRIME], ['Agent Orange', ORANGE], ['The Anti-Monitor', MONITOR]] as const) {
    it(`${name}: 40 games end, and no card is lost or copied`, () => {
      for (let g = 0; g < 40; g++) {
        const r = lcg(g + 77)
        const n = 2 + (g % 4)
        const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
        for (let i = 1; i < n; i++) { lobby.players[`p${i}`] = buildDcPlayer(`p${i}`, `P${i}`, false, i); lobby.seatOrder.push(`p${i}`) }
        let st = startDc(setDcBaseOptions(lobby, { wol: true }) as DcState, g * 7919 + 5) as DcState
        st.superVillains = st.superVillains.includes(sv) ? [sv, ...st.superVillains.filter(c => c !== sv)] : [sv, ...st.superVillains.slice(1)]
        let moves = 0
        let sawAbility = false
        while (st.phase === 'playing') {
          if (++moves > 8000) throw new Error(`${name} game ${g} did not end`)
          if (waitingOn(st).length && (!st.turn || !canAct(st, st.turn.pid) || r() < 0.5)) {
            const next = answerNext(st, pr => randomAnswer(pr, r))
            if (!next) throw new Error(`${name} game ${g}: a random answer was refused`)
            st = next
          } else {
            const pid = st.turn!.pid
            const p = st.players[pid]
            const roll = r()
            let next: DcState | null = null
            const abilities = dcAbilities(st, pid).filter(a => a.ready)
            if (abilities.length && roll < 0.3) {
              const a = abilities[Math.floor(r() * abilities.length)]
              if (a.key.startsWith('pv:')) sawAbility = true
              next = activateDcAbility(st, pid, a.key)
            } else if (p.hand.length && roll < 0.75) next = playCard(st, pid, p.hand[Math.floor(r() * p.hand.length)])
            else if (roll < 0.95) {
              const opts = [{ from: 'superVillain' as const }, { from: 'kick' as const }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst }))]
              const affordable = opts.filter(b => { const c = priceOf(st, b); return c !== null && c <= st.turn!.power })
              if (affordable.length) next = buyCard(st, pid, affordable[Math.floor(r() * affordable.length)])
            }
            st = next ?? endTurn(st, pid) ?? st
          }
          const all = everyCard(st)
          if (new Set(all).size !== all.length) throw new Error(`${name} game ${g}: a card is in two places`)
          if (all.length !== cardCount(n)) throw new Error(`${name} game ${g}: ${all.length} cards, expected ${cardCount(n)}`)
        }
        expect(st.winners!.length).toBeGreaterThan(0)
        void sawAbility
      }
    }, 600_000)
  }
})
