// War of Light: the Super-Villains' passives (decisions 470, 471): The Butcher, Atrocitus, Superboy-Prime, Agent Orange, The Anti-Monitor, Nekron, Parallax, Krona.
import { afterEach, describe, expect, it } from 'vitest'
import type { DcAnswer, DcPrompt, DcState } from '../../types/dc'
import {
  activateDcAbility, answerDc, answerNext, buildDcPlayer, buildInitialDcState, buyCard, canAct, dcAbilities, endTurn, normalizeDc,
  ownedCards, passiveChips, playCard, priceOf, promptOf, scoresOf, setDcBaseOptions, startDc, undoable, waitingOn, wolCanCycle, wolCycle, WL_RULES,
} from '../dcLogic'

import { WL_HEROES, WL_MAIN_DECK, WL_SUPER_VILLAINS } from '../../data/dcWolCards'
import { applyPatch, resetPatch } from '../../sim/dc/patch'
import { decodeDc, encodeDc } from '../spectate/boards/dc'
import { seatsOf } from '../../components/dc/view'
import { dcCard } from '../../data/dcCards'
import { wolPassive, wolStolenFrom } from './wolPassives'
import { wolDiscarded, wolDredgeCards, wolUndyingCards, wolCommanderInst, wolCallCost } from './wol'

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
    expect(wolPassive(table(NEKRON))).toBe('nekron')
    expect(wolPassive(table('wlSvRelic#0'))).toBe('relic')
    expect(wolPassive(table('wlSvVolthoom#0'))).toBe('volthoom')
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
    expect(priceOf(st, { from: 'superVillain' })).toBe(cardOfSv(BUTCHER) + 2)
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
  it('playing a Weakness gives +2 Power and passes it to the player on your left, each time', () => {
    let st = withHand(table(ATROCITUS, 3, 0), 'p0', ['weakness#a', 'weakness#b', 'punch#c'])
    const before = st
    st = playCard(st, 'p0', 'weakness#a')!
    expect(st.pending).toBeUndefined()
    expect(st.players.p1.discard).toEqual(['weakness#a'])
    expect(st.players.p0.hand).toEqual(['weakness#b', 'punch#c'])
    expect(st.turn!.played).toEqual([])
    expect(st.turn!.power).toBe(WL_RULES.plaguePower)
    expect(st.log.find(e => e.kind === 'play')!.power).toBe(WL_RULES.plaguePower)
    expect(st.log.some(e => e.kind === 'pass' && e.by === 'p0' && e.to === 'p1')).toBe(true)
    // a foe's pile changed: it cannot be taken back
    expect(undoable(before, st, 'p0')).toBe(false)
    // no button for it: playing the card is all there is
    expect(dcAbilities(st, 'p0').some(a => a.key.startsWith('pv:'))).toBe(false)
    st = playCard(st, 'p0', 'weakness#b')!
    expect(st.players.p1.discard).toEqual(['weakness#a', 'weakness#b'])
    expect(st.turn!.power).toBe(2 * WL_RULES.plaguePower)
  })
  it('skips a seat voted out, and ends with him', () => {
    const st = withHand(table(ATROCITUS, 3, 0), 'p0', ['weakness#a'])
    st.kicked = ['p1']
    const after = playCard(st, 'p0', 'weakness#a')!
    expect(after.players.p2.discard).toEqual(['weakness#a'])
    expect(after.players.p1.discard).toEqual([])
    const other = playCard(withHand(table(BUTCHER, 3, 0), 'p0', ['weakness#a']), 'p0', 'weakness#a')!
    expect(other.turn!.played).toEqual(['weakness#a'])
    expect(other.turn!.power).toBe(0)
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
  /** He is on top with these cards under him, stolen from these players. */
  const robbed = (st: DcState, from: string[]) => {
    st.wlHoard = from.map((_, i) => st.mainDeck.pop()!.replace(/#.*/, `#h${i}`))
    st.wlHoardFrom = [...from]
    return st
  }
  it('while he is on top the Line-Up has 4 cards; he costs his printed price, whatever is under him', () => {
    let st = robbed(lineUpOf(table(ORANGE)), ['p1', 'p2', 'p1'])
    expect(priceOf(st, { from: 'superVillain' })).toBe(cardOfSv(ORANGE))
    const total = everyCard(st).length
    for (let i = 0; i < 4; i++) st = endTurn(st, st.turn!.pid)!
    expect(st.lineUp[4]).toBe('')
    expect(st.lineUp.filter(Boolean)).toHaveLength(WL_RULES.hoardLineUp)
    // sweeps go back to the main deck as ever: nothing more goes under him
    expect(st.wlHoard).toHaveLength(3)
    expect(everyCard(st)).toHaveLength(total)
    expect(new Set(everyCard(st)).size).toBe(total)
  })
  it('a cycle leaves the hoard alone and refills only 4 slots', () => {
    let st = lineUpOf(table(ORANGE, 3, 5))
    const total = everyCard(st).length
    st = wolCycle(st, 'p0')!
    expect(st.wlHoard).toBeUndefined()
    expect(st.lineUp.filter(Boolean)).toHaveLength(4)
    expect(everyCard(st)).toHaveLength(total)
  })
  it('beaten: the beater chooses 2 of the cards under him; the rest go back to their owners’ discard piles', () => {
    let st = robbed(lineUpOf(table(ORANGE, 3, 40)), ['p0', 'p1', 'p2', 'p1', 'p2'])
    const hoard = [...st.wlHoard!]
    const total = everyCard(st).length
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
    st = answer(st, 'p0', { cards: [hoard[1], hoard[2]] })
    expect(st.players.p0.discard).toEqual(expect.arrayContaining([hoard[1], hoard[2]]))
    expect(st.players.p0.discard).toContain(hoard[0])
    expect(st.players.p1.discard).toEqual([hoard[3]])
    expect(st.players.p2.discard).toEqual([hoard[4]])
    expect(st.log.filter(e => e.kind === 'take' && e.note === 'hoardBack').map(e => e.by)).toEqual(['p0', 'p1', 'p2'])
    expect(st.wlHoard).toBeUndefined()
    expect(st.wlHoardFrom).toBeUndefined()
    expect(everyCard(st)).toHaveLength(total)
    expect(new Set(everyCard(st)).size).toBe(total)
  })
  it('a card still under him when the game ends scores for its owner', () => {
    const st = lineUpOf(table(ORANGE))
    const before = scoresOf(st).find(s => s.pid === 'p1')!.vp
    st.wlHoard = ['wlSvButcher#9', 'punch#h']
    st.wlHoardFrom = ['p1', 'p2']
    st.wlWeapons = ['wlSvButcher#9']
    expect(scoresOf(st).find(s => s.pid === 'p1')!.vp).toBe(before + WL_RULES.weaponVp)
  })
  it('a card whose owner was voted out goes to the bottom of the main deck', () => {
    let st = robbed(lineUpOf(table(ORANGE, 3, 40)), ['p1', 'p2', 'p2'])
    const hoard = [...st.wlHoard!]
    st.kicked = ['p2']
    st = answer(buy(st), 'p0', { option: 'trophy' })
    st = answer(st, 'p0', { cards: [hoard[0], hoard[1]] })
    expect(st.mainDeck[st.mainDeck.length - 1]).toBe(hoard[2])
    expect(st.players.p2.discard).toEqual([])
  })
  it('two or fewer under him are taken whole, without a question; after he falls the Line-Up has 5 again', () => {
    let st = robbed(lineUpOf(table(ORANGE, 3, 40)), ['p1', 'p2'])
    const hoard = [...st.wlHoard!]
    const total = everyCard(st).length
    st = buy(st)
    expect(st.wlHoard).toBeUndefined()
    expect(st.wlHoardFrom).toBeUndefined()
    expect(st.players.p0.discard).toEqual(expect.arrayContaining(hoard))
    st = answer(st, 'p0', { option: 'trophy' })
    expect(st.pending).toBeUndefined()
    expect(everyCard(st)).toHaveLength(total)
    st.lineUp[4] = ''
    st = endTurn(st, 'p0')!
    expect(st.lineUp.filter(Boolean)).toHaveLength(5)
  })
  it('is rebuilt from Firebase (nothing under him, then cards and their owners), and cleared by a new game', () => {
    const st = lineUpOf(table(ORANGE))
    st.wlHoard = ['wlFearGas#x', 'wlScar#y']
    st.wlHoardFrom = ['p1', 'p2']
    const back = normalizeDc(JSON.parse(JSON.stringify(st)))
    expect(back.wlHoard).toEqual(['wlFearGas#x', 'wlScar#y'])
    expect(back.wlHoardFrom).toEqual(['p1', 'p2'])
    const again = startDc({ ...st, phase: 'ended' }, 5)!
    expect(again.wlHoardFrom).toBeUndefined()
    delete st.wlHoard
    delete st.wlHoardFrom
    const none = normalizeDc(JSON.parse(JSON.stringify(st)))
    expect('wlHoard' in none).toBe(false)
    expect('wlHoardFrom' in none).toBe(false)
  })
})

describe('The Anti-Monitor: Raid Boss', () => {
  it('costs 11 a player less the damage, plus the surcharge, and never below 0', () => {
    expect(priceOf(table(MONITOR, 2), { from: 'superVillain' })).toBe(22)
    expect(priceOf(table(MONITOR, 5), { from: 'superVillain' })).toBe(55)
    const st = table(MONITOR)
    expect(priceOf(st, { from: 'superVillain' })).toBe(WL_RULES.amHealthPer * 3)
    st.wlDamage = { p0: 10, p1: 7 }
    expect(priceOf(st, { from: 'superVillain' })).toBe(16)
    st.players.p0.wlBeat = 2
    expect(priceOf(st, { from: 'superVillain' })).toBe(18)
    st.wlDamage = { p0: 40 }
    expect(priceOf(st, { from: 'superVillain' })).toBe(3)
    // a player voted out lowers his full health, but never to nothing
    const k = table(MONITOR)
    k.wlDamage = { p0: 25 }
    k.kicked = ['p2']
    expect(priceOf(k, { from: 'superVillain' })).toBe(1)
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
    expect(priceOf(st, { from: 'superVillain' })).toBe(28)
    // all of it
    st = answer(use(st, 'pv:strike'), 'p0', { option: 'all' })
    expect(st.turn!.power).toBe(0)
    expect(st.wlDamage).toEqual({ p0: 12 })
    expect(keyOf(st, 'pv:strike')!.ready).toBe(false)
    st = endTurn(st, 'p0')!
    expect(st.wlDamage).toEqual({ p0: 12 })
    expect(priceOf(st, { from: 'superVillain' })).toBe(21)
  })
  it('only offers amounts below what is left, and never the last point of health', () => {
    let st = table(MONITOR, 3, 50)
    st.wlDamage = { p1: 28 }
    st = use(st, 'pv:strike')
    const opts = promptOf(st, 'p0')!.prompt.options!
    expect(opts.map(o => o.id)).toEqual(['1', '2', '3', 'all'])
    expect(opts.find(o => o.id === 'all')!.label).toMatch(/4/)
    st = answer(st, 'p0', { option: 'all' })
    expect(st.wlDamage).toEqual({ p1: 28, p0: 4 })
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
    expect(board.svCost).toBe(27)
    expect(board.seats.s2.passVp).toBe(4)
    const back = decodeDc({ board: JSON.parse(JSON.stringify(board)), order: st.seatOrder.map(id => key[id]), seats, turn: 's0', phase: 'playing' })!
    expect(back.passive).toEqual({ id: 'antiMonitor', hoard: 0, damage: [['s1', 6]], fed: 0 })
    expect(back.seats.s2.passVp).toBe(4)
    expect(back.svCost).toBe(27)
    // a made-up passive is dropped
    const odd = JSON.parse(JSON.stringify(board))
    odd.passive = { id: 'x'.repeat(40), hoard: 9999 }
    expect(decodeDc({ board: odd, order: st.seatOrder.map(id => key[id]), seats, turn: 's0', phase: 'playing' })!.passive).toBeUndefined()
    // no passive while he is face down, none to show under Nekron but his id
    const down = table('wlSvRelic#0')
    down.svFaceUp = false
    expect(encodeDc(down, key).passive).toBeUndefined()
    expect(encodeDc(table(NEKRON), key).passive).toEqual({ id: 'nekron' })
    const hoard = lineUpOf(table(ORANGE))
    hoard.wlHoard = [hoard.mainDeck[0], hoard.mainDeck[1], hoard.mainDeck[2]]
    expect(encodeDc(hoard, key).passive).toEqual({ id: 'agentOrange', hoard: 3 })
  })
})

// ── Slice 2 (decision 471): Nekron, Parallax, Krona ────────────────────────────────────────────────────────────

const PARALLAX = 'wlSvParallax#0'
const KRONA = 'wlSvKrona#0'
const evKey = (inst: string) => inst.replace(/#/g, '_')
const cryptBuy = (st: DcState, owner: string, inst: string, pid = 'p0') => buyCard(st, pid, { from: 'crypt', owner, inst })

describe('Nekron: The Open Graves', () => {
  it('buys any card out of any Crypt at its printed cost into your own discard pile', () => {
    const card = cardOfWl(3, 6)[0]
    const c = card.id
    const st = table(NEKRON, 3, 20)
    st.players.p0.crypt = [`${c}#a`]
    st.players.p1.crypt = [`${c}#b`]
    expect(priceOf(st, { from: 'crypt', owner: 'p1', inst: `${c}#b` })).toBe(card.cost)
    const own = cryptBuy(st, 'p0', `${c}#a`)!
    expect(own.players.p0.discard).toContain(`${c}#a`)
    expect(own.players.p0.crypt).toEqual([])
    expect(own.turn!.power).toBe(20 - card.cost)
    expect(own.players.p0.wlPassVp).toBeUndefined()
    const foe = cryptBuy(st, 'p1', `${c}#b`)!
    expect(foe.players.p0.discard).toContain(`${c}#b`)
    expect(foe.players.p1.crypt).toEqual([])
    expect(foe.players.p1.wlPassVp).toBe(WL_RULES.graveVp)
    expect(foe.players.p0.wlPassVp).toBeUndefined()
    expect(foe.log.some(e => e.kind === 'buy' && e.from === 'crypt' && e.victim === 'p1')).toBe(true)
    expect(everyCard(foe).length).toBe(everyCard(st).length)
  })
  it('only while he is on top, on your own turn, with the Power, and never a Super-Villain', () => {
    const c = cardOfWl(3, 6)[0].id
    const st = table(BUTCHER, 3, 20)
    st.players.p1.crypt = [`${c}#b`]
    expect(cryptBuy(st, 'p1', `${c}#b`)).toBeNull()
    const n = table(NEKRON, 3, 1)
    n.players.p1.crypt = [`${c}#b`, ATROCITUS]
    expect(cryptBuy(n, 'p1', `${c}#b`)).toBeNull()
    n.turn!.power = 30
    expect(cryptBuy(n, 'p1', ATROCITUS)).toBeNull()
    expect(cryptBuy(n, 'p1', `${c}#zz`)).toBeNull()
    expect(cryptBuy(n, 'p1', `${c}#b`, 'p1')).toBeNull()
    expect(cryptBuy(n, 'p1', `${c}#b`)).not.toBeNull()
  })
  it('keeps Evolve counters and weapon marks, and can be undone like another buy', () => {
    const st = table(NEKRON, 3, 20)
    const bl = WL_MAIN_DECK.find(x => x.blBack)!
    const card = `${bl.blBack}#7`
    st.players.p1.crypt = [card]
    st.wlEvolve = { [evKey(card)]: 3 }
    st.wlWeapons = [card]
    const after = cryptBuy(st, 'p1', card)!
    expect(after.wlEvolve![evKey(card)]).toBe(3)
    expect(after.wlWeapons).toEqual([card])
    expect(undoable(st, after, 'p0')).toBe(true)
  })
})

describe('Parallax: The Fear Tithe', () => {
  /** p0 ends a turn in which they made `made` Power; the others made `last` on their last turns. */
  function made(n: number, last: Record<string, number>, top = PARALLAX, seats = 3) {
    const st = table(top, seats, n)
    st.wlLastPower = last
    return endTurn(st, 'p0')!
  }
  it('records each turn’s Power at the clean-up (spent counts)', () => {
    const st = table(PARALLAX, 3, 7)
    st.turn!.spent = 2
    expect(endTurn(st, 'p0')!.wlLastPower!.p0).toBe(9)
  })
  it('every 5th Power is taken off the maker as it is made, before it can be spent', () => {
    let st = table(PARALLAX, 3, 0)
    st.wlLastPower = { p1: 3, p2: 1 }
    st.players.p0.hand = Array.from({ length: 6 }, (_, i) => `punch#t${i}`)
    for (let i = 0; i < 4; i++) st = playCard(st, 'p0', `punch#t${i}`)!
    expect([st.turn!.power, st.players.p2.wlBank]).toEqual([4, undefined])
    st = playCard(st, 'p0', 'punch#t4')!
    expect([st.turn!.power, st.players.p2.wlBank, st.turn!.wlTithe]).toEqual([4, 1, 1])
    expect(st.log.filter(e => e.note === 'share').map(e => [e.by, e.to, e.power])).toEqual([['p0', 'p2', 1]])
    st = playCard(st, 'p0', 'punch#t5')!
    expect([st.turn!.power, st.players.p2.wlBank]).toEqual([5, 1])
    // what was made, the tithe included, is what is remembered
    expect(endTurn(st, 'p0')!.wlLastPower!.p0).toBe(6)
  })
  it('banked Power paid at the start of a turn is not tithed again', () => {
    let st = made(0, { p1: 0, p2: 9 })
    st.players.p2.wlBank = 7
    st = endTurn(st, 'p1')!
    expect(st.turn!.pid).toBe('p2')
    expect(st.turn!.power).toBe(7)
    expect(st.turn!.wlTithe).toBeUndefined()
    expect(endTurn(st, 'p2')!.wlLastPower!.p2).toBe(0)
  })
  it('what is still owed at the clean-up is taken then (14 made: 2), paid at the start of the lowest player’s next turn', () => {
    let st = made(14, { p1: 3, p2: 1 })
    expect(st.players.p2.wlBank).toBe(2)
    expect(st.players.p1.wlBank).toBeUndefined()
    expect(st.log.some(e => e.kind === 'keyword' && e.note === 'share' && e.by === 'p0' && e.to === 'p2' && e.power === 2)).toBe(true)
    // p1 made nothing: nothing to share
    st = endTurn(st, 'p1')!
    expect(st.turn!.pid).toBe('p2')
    expect(st.turn!.power).toBe(2)
    expect(st.players.p2.wlBank).toBeUndefined()
  })
  it('ties go to the first on the left (paid at once when it is their turn next); no turn yet counts 0; under 5 Power shares nothing', () => {
    const tie = made(9, { p1: 1, p2: 1 })
    expect(tie.turn!.pid).toBe('p1')
    expect(tie.turn!.power).toBe(1)
    expect(tie.log.some(e => e.note === 'share' && e.to === 'p1' && e.power === 1)).toBe(true)
    expect(made(10, { p1: 4 }).players.p2.wlBank).toBe(2)
    const small = made(4, { p1: 4, p2: 0 })
    expect([small.players.p1.wlBank, small.players.p2.wlBank]).toEqual([undefined, undefined])
  })
  it('never to yourself, in two-player games too', () => {
    const two = made(10, { p0: 0, p1: 7 }, PARALLAX, 2)
    expect(two.log.filter(e => e.note === 'share').map(e => [e.by, e.to, e.power])).toEqual([['p0', 'p1', 2]])
    expect(two.turn!.power).toBe(2)
  })
  it('works only while Parallax is on top', () => {
    const st = made(14, { p1: 3, p2: 1 }, BUTCHER)
    expect(st.players.p2.wlBank).toBeUndefined()
  })
  it('the bank is rebuilt from Firebase and cleared by a new game; a watcher sees the passive', () => {
    const next = made(14, { p1: 3, p2: 1 })
    const back = normalizeDc(JSON.parse(JSON.stringify(next)))
    expect(back.players.p2.wlBank).toBe(2)
    expect(back.wlLastPower!.p0).toBe(14)
    const key = Object.fromEntries(next.seatOrder.map((id, i) => [id, `s${i}`]))
    expect(encodeDc(next, key).passive).toEqual({ id: 'parallax' })
    const fresh = startDc({ ...next, phase: 'ended' }, 5)!
    expect(fresh.wlLastPower).toBeUndefined()
    expect(fresh.players.p2.wlBank).toBeUndefined()
  })
})

describe('Krona: The Shared Clock', () => {
  const punches = (st: DcState, pid: string, n: number) => { st.players[pid].hand = Array.from({ length: n }, (_, i) => `punch#${pid}k${i}`) }
  it('every card played by anyone ticks the clock, across turns and players', () => {
    let st = table(KRONA, 3, 0)
    punches(st, 'p0', 3)
    punches(st, 'p1', 2)
    st = playCard(st, 'p0', 'punch#p0k0')!
    st = playCard(st, 'p0', 'punch#p0k1')!
    expect(st.wlClock).toBe(2)
    st = endTurn(st, 'p0')!
    expect(st.turn!.pid).toBe('p1')
    expect(st.wlClock).toBe(2)
    st = playCard(st, 'p1', 'punch#p1k0')!
    expect(st.wlClock).toBe(3)
  })
  it('the 24th card resolves, then no more cards this turn (buying, abilities and cycling stay), the clock starts again', () => {
    let st = lineUpOf(table(KRONA, 3, 0))
    st.wlClock = WL_RULES.kronaClock - 1
    st.players.p0.hand = ['punch#a', 'punch#b']
    st = playCard(st, 'p0', 'punch#a')!
    expect(st.turn!.power).toBe(1)
    expect(st.wlClock).toBeUndefined()
    expect(st.turn!.wlLocked).toBe(true)
    expect(st.log.some(e => e.kind === 'keyword' && e.note === 'clock')).toBe(true)
    expect(playCard(st, 'p0', 'punch#b')).toBeNull()
    expect(st.turn!.pid).toBe('p0')
    expect(canAct(st, 'p0')).toBe(true)
    expect(wolCanCycle(st, 'p0')).toBe(true)
    st.turn!.power = 9
    expect(buyCard(st, 'p0', { from: 'lineUp', inst: st.lineUp[0] })).not.toBeNull()
    expect(buyCard(st, 'p0', { from: 'kick' })).not.toBeNull()
    // the next turn is free again, and the clock counts from 0
    const next = endTurn(st, 'p0')!
    expect(next.turn!.wlLocked).toBeUndefined()
    expect(next.wlClock).toBeUndefined()
  })
  it('a turn in which nothing was played resets the clock; one with plays keeps it', () => {
    const idle = table(KRONA, 3, 0)
    idle.wlClock = WL_RULES.kronaClock - 1
    expect(endTurn(idle, 'p0')!.wlClock).toBeUndefined()
    const busy = table(KRONA, 3, 0)
    busy.wlClock = 5
    busy.players.p0.hand = ['punch#a']
    expect(endTurn(playCard(busy, 'p0', 'punch#a')!, 'p0')!.wlClock).toBe(6)
  })
  it('the clock ends with him', () => {
    let st = table(KRONA, 3, 40)
    st.wlClock = 4
    st = buy(st)
    expect(st.wlClock).toBeUndefined()
  })
  it('is rebuilt from Firebase, and a watcher sees the clock', () => {
    const st = table(KRONA)
    st.wlClock = 7
    expect(normalizeDc(JSON.parse(JSON.stringify(st))).wlClock).toBe(7)
    const key = Object.fromEntries(st.seatOrder.map((id, i) => [id, `s${i}`]))
    const board = encodeDc(st, key)
    expect(board.passive).toEqual({ id: 'krona', clock: 7 })
    const seats = Object.fromEntries(st.seatOrder.map(id => [key[id], { name: st.players[id].name }]))
    const back = decodeDc({ board: JSON.parse(JSON.stringify(board)), order: st.seatOrder.map(id => key[id]), seats, turn: 's0', phase: 'playing' })!
    expect(back.passive!.clock).toBe(7)
    expect(startDc({ ...st, phase: 'ended' }, 3)!.wlClock).toBeUndefined()
  })
  it('chips: the clock, amber one short', () => {
    const st = table(KRONA)
    st.wlClock = WL_RULES.kronaClock - 1
    expect(passiveChips(st)).toEqual([{ text: 'CLOCK 23/24', warn: true }])
    st.wlClock = 3
    expect(passiveChips(st)).toEqual([{ text: 'CLOCK 3/24', warn: false }])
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
  for (const [name, sv] of [['The Butcher', BUTCHER], ['Atrocitus', ATROCITUS], ['Superboy-Prime', PRIME], ['Agent Orange', ORANGE], ['The Anti-Monitor', MONITOR], ['Nekron', NEKRON], ['Parallax', PARALLAX], ['Krona', KRONA], ['Relic', 'wlSvRelic#0'], ['Volthoom', 'wlSvVolthoom#0']] as const) {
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
          if (++moves > 30000) throw new Error(`${name} game ${g} did not end`)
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
              const opts = [{ from: 'superVillain' as const }, { from: 'kick' as const }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst })),
                ...st.seatOrder.flatMap(owner => (st.players[owner].crypt ?? []).map(inst => ({ from: 'crypt' as const, owner, inst })))]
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

// ── Relic and Volthoom (decision 472) ──────────────────────────────────────────────────────────────────────────

const RELIC = 'wlSvRelic#0'
const VOLTHOOM = 'wlSvVolthoom#0'
type WlCardT = (typeof WL_MAIN_DECK)[number]
const wlOf = (colour: string, pred: (c: WlCardT) => boolean = () => true) =>
  WL_MAIN_DECK.find(c => c.wl?.colour === colour && c.type !== 'weakness' && !c.ongoing && pred(c))!
/** a plain card of this colour that is only Power (no question, no keyword) */
const plain = (colour: string) => wlOf(colour)
const RELIC_COST = 22
const cardOfSv = (inst: string) => WL_SUPER_VILLAINS.find(c => c.id === inst.split('#')[0])!.cost
function discardTry(st: DcState, inst: string): DcState {
  const s = JSON.parse(JSON.stringify(st)) as DcState
  wolDiscarded(s, 'p0', inst, 'hand')
  return s
}

describe('Relic: Draining the Spectrum', () => {
  const play = (st: DcState, ...cards: string[]) => { st.turn!.playedIds.push(...cards.map(c => c.split("#")[0])); return st }
  it('costs 2 less for each different colour played this turn, never below 0', () => {
    expect(cardOfSv(RELIC)).toBe(RELIC_COST)
    let st = table(RELIC, 3, 0)
    expect(priceOf(st, { from: 'superVillain' })).toBe(RELIC_COST)
    st = play(st, `${plain('yellow').id}#a`)
    expect(priceOf(st, { from: 'superVillain' })).toBe(RELIC_COST - 2)
    st = play(st, `${plain('yellow').id}#b`)
    expect(priceOf(st, { from: 'superVillain' })).toBe(RELIC_COST - 2)
    st = play(st, `${plain('black').id}#c`)
    expect(priceOf(st, { from: 'superVillain' })).toBe(RELIC_COST - 4)
    st = play(st, 'punch#p0z')
    expect(priceOf(st, { from: 'superVillain' })).toBe(RELIC_COST - 4)
    st.turn!.playedIds = ['yellow', 'black', 'red', 'white', 'blue', 'violet'].map(c => plain(c).id)
    expect(priceOf(st, { from: 'superVillain' })).toBe(RELIC_COST - 12)
    st.turn!.svDiscount = 30
    expect(priceOf(st, { from: 'superVillain' })).toBe(0)
  })
  it('comes off before the surcharge', () => {
    const st = table(RELIC, 3, 0)
    st.turn!.playedIds = [plain('yellow').id, plain('black').id]
    st.players.p0.wlBeat = 1
    expect(priceOf(st, { from: 'superVillain' })).toBe(RELIC_COST - 4 + WL_RULES.svSurcharge)
    st.turn!.playedIds = ['yellow', 'black', 'red', 'white', 'blue', 'violet'].map(c => plain(c).id)
    expect(priceOf(st, { from: 'superVillain' })).toBe(RELIC_COST - 12 + WL_RULES.svSurcharge)
  })
  it('colours played go dark for the next player at the clean-up, replaced each turn, and are announced', () => {
    let st = table(RELIC, 3, 0)
    st = play(st, `${plain('yellow').id}#a`, `${plain('red').id}#b`)
    st = endTurn(st, 'p0')!
    expect(st.wlDark).toEqual(['yellow', 'red'])
    expect(st.log.some(e => e.kind === 'keyword' && e.note === 'dark:yellow,red')).toBe(true)
    expect(passiveChips(st)).toEqual([{ text: 'DARK · YELLOW RED', warn: true }])
    st = endTurn(st, 'p1')!
    expect(st.wlDark).toBeUndefined()
  })
  it('dark colours: Power and plain text stay; Madness, Undying, Dredge, Devour, Resurrect and keyword conditions go off', () => {
    const st = table(RELIC, 3, 0)
    const mad = wlOf('yellow', c => !!c.wl!.madness)
    const madInst = `${mad.id}#m`
    st.players.p0.hand = [madInst]
    expect(discardTry(st, madInst).log.some(e => e.kind === 'madness')).toBe(true)
    st.wlDark = ['yellow']
    expect(discardTry(st, madInst).log.some(e => e.kind === 'madness')).toBe(false)
    const und = wlOf('black', c => !!c.wl!.undying)
    st.players.p0.discard = [`${und.id}#u`]
    delete st.wlDark
    expect(wolUndyingCards(st, 'p0')).toEqual([`${und.id}#u`])
    st.wlDark = ['black']
    expect(wolUndyingCards(st, 'p0')).toEqual([])
    const dre = wlOf('black', c => !!c.wl!.dredge)
    st.players.p0.discard = [`${dre.id}#d`]
    expect(wolDredgeCards(st, 'p0')).toEqual([])
    delete st.wlDark
    expect(wolDredgeCards(st, 'p0')).toEqual([`${dre.id}#d`])
    // Resurrect: the Power is still made, nothing is asked
    const res = wlOf('white', c => c.wl!.fx?.length === 2 && c.wl!.fx.some(o => o.k === 'resurrect') && c.wl!.fx.some(o => o.k === 'power'))
    const resInst = `${res.id}#r`
    const run = (dark?: string) => {
      const s = table(RELIC, 3, 0)
      s.players.p1.crypt = ['punch#p1c']
      s.players.p0.hand = [resInst]
      if (dark) s.wlDark = [dark]
      return playCard(s, 'p0', resInst)!
    }
    expect(promptOf(run(), 'p0')).not.toBeNull()
    const dim = run('white')
    expect(promptOf(dim, 'p0')).toBeNull()
    expect(dim.turn!.power).toBeGreaterThan(0)
    expect(promptOf(run('yellow'), 'p0')).not.toBeNull()
  })
  it('wlDark is rebuilt from Firebase only when full, shown to watchers, cleared by a new game and when he falls', () => {
    let st = table(RELIC, 3, 40)
    expect(normalizeDc(JSON.parse(JSON.stringify(st))).wlDark).toBeUndefined()
    st.wlDark = ['red']
    expect(normalizeDc(JSON.parse(JSON.stringify(st))).wlDark).toEqual(['red'])
    const key = Object.fromEntries(st.seatOrder.map((id, i) => [id, `s${i}`]))
    expect(encodeDc(st, key).passive).toEqual({ id: 'relic', dark: ['red'] })
    expect(startDc({ ...st, phase: 'ended' }, 3)!.wlDark).toBeUndefined()
    st = buy(st)
    expect(st.wlDark).toBeUndefined()
  })
  it('does nothing under another villain', () => {
    const st = table(BUTCHER, 3, 0)
    st.turn!.playedIds = [plain('yellow').id]
    expect(priceOf(st, { from: 'superVillain' })).toBe(cardOfSv(BUTCHER))
    expect(endTurn(st, 'p0')!.wlDark).toBeUndefined()
  })
})

// ── Reviewer fixes (decision 472) ──────────────────────────────────────────────────────────────────────────────

describe('reviewer fixes: Krona, Relic, Parallax', () => {
  it('Krona locked: no Undying plays and no ability that begins by playing a card; unlocked they are offered', () => {
    const und = wlOf('black', c => !!c.wl!.undying)
    const ryut = WL_MAIN_DECK.find(c => c.id === 'wlRyut')!
    const use = ryut.wl!.use!
    const saved = use.ops
    try {
      use.ops = [{ k: 'play', from: 'pile', n: 1, after: 'bottom', may: true }]
      const st = table(KRONA, 3, 0)
      st.players.p0.discard = [`${und.id}#u`, 'punch#pd']
      st.players.p0.locations = ['wlRyut#r']
      expect(keyOf(st, `undying:${und.id}#u`)).toBeTruthy()
      expect(keyOf(st, 'use:wlRyut#r')).toBeTruthy()
      st.turn!.wlLocked = true
      expect(keyOf(st, `undying:${und.id}#u`)).toBeUndefined()
      expect(keyOf(st, 'use:wlRyut#r')).toBeUndefined()
      expect(activateDcAbility(st, 'p0', `undying:${und.id}#u`)).toBeNull()
      // an ability that does not play a card stays
      use.ops = saved
      expect(keyOf(st, 'use:wlRyut#r')).toBeTruthy()
    } finally { use.ops = saved }
  })
  it('Krona beaten: the lock ends with him', () => {
    let st = table(KRONA, 3, 40)
    st.turn!.wlLocked = true
    st = buy(st)
    expect(st.turn!.wlLocked).toBeUndefined()
  })
  it('Relic: the player ending their turn can still Dredge for their next hand (dark is for the next player)', () => {
    const dre = wlOf('black', c => !!c.wl!.dredge)
    const st = table(RELIC, 3, 0)
    st.turn!.playedIds = [plain('black').id]
    st.players.p0.discard = [`${dre.id}#d`]
    const next = endTurn(st, 'p0')!
    expect(next.wlDark).toEqual(['black'])
    expect(promptOf(next, 'p0')?.prompt.cards).toContain(`${dre.id}#d`)
  })
  it('Parallax beaten: the turn he falls in shares nothing', () => {
    let st = table(PARALLAX, 3, 40)
    st.wlLastPower = { p1: 3, p2: 1 }
    st = buy(st)
    while (waitingOn(st).length) st = answerNext(st, pr => ({ cards: [], option: pr.options?.[0]?.id })) as DcState
    st = endTurn(st, 'p0')!
    expect(st.players.p2.wlBank).toBeUndefined()
  })
})

describe('Volthoom: Stolen Rings', () => {
  const heroes = ['wlhKyle', 'wlhStarSapphire', 'wlhAtom', 'wlhMera']
  const cmdId = (h: string) => WL_HEROES.find(x => x.id === h)!.cmd
  function ring(n: number, power = 20) {
    const st = table(VOLTHOOM, n, power)
    st.seatOrder.forEach((id, i) => { st.players[id].hero = heroes[i] })
    return st
  }
  it('each player uses the commander of the player on their left, in 2 and 4 player games', () => {
    const two = ring(2)
    expect(wolCommanderInst(two, 'p0')).toBe(`${cmdId('wlhStarSapphire')}#p0`)
    expect(wolCommanderInst(two, 'p1')).toBe(`${cmdId('wlhKyle')}#p1`)
    const four = ring(4)
    const left = (pid: string) => four.seatOrder[(four.seatOrder.indexOf(pid) + 1) % 4]
    for (const id of four.seatOrder) expect(wolCommanderInst(four, id)).toBe(`${cmdId(four.players[left(id)].hero!)}#${id}`)
    four.kicked = [left('p0')]
    expect(wolStolenFrom(four, 'p0')).toBe(left(left('p0')))
  })
  it('only while he is on top; his own commander comes back after', () => {
    const st = ring(3)
    expect(wolCommanderInst(st, 'p0')).not.toBe(`${cmdId('wlhKyle')}#p0`)
    st.superVillains = [BUTCHER, ...st.superVillains.slice(1)]
    expect(wolCommanderInst(st, 'p0')).toBe(`${cmdId('wlhKyle')}#p0`)
    expect(wolStolenFrom(st, 'p0')).toBeUndefined()
  })
  it('calling it costs its own price plus your tax, and its once-a-turn use stays on the user', () => {
    let st = ring(2, 20)
    const inst = wolCommanderInst(st, 'p0')!
    expect(wolCallCost(st, 'p0')).toBe(5)
    st.players.p0.cmdTax = 2
    expect(wolCallCost(st, 'p0')).toBe(7)
    expect(keyOf(st, `call:${inst}`)).toBeTruthy()
    st = use(st, `call:${inst}`)
    expect(st.players.p0.locations).toContain(inst)
    expect(st.turn!.power).toBe(13)
    st.players.p0.hand = ['punch#a']
    st.players.p0.deck = ['punch#d1', 'punch#d2']
    expect(keyOf(st, `use:${inst}`)?.ready).toBe(true)
    st = use(st, `use:${inst}`)
    if (waitingOn(st).length) st = answerNext(st, pr => ({ cards: pr.cards.slice(0, Math.max(1, pr.min)) })) as DcState
    expect(keyOf(st, `use:${inst}`)?.ready).toBe(false)
  })
  it('a stolen commander goes back beside its player when he falls; no knock-out tax', () => {
    let st = ring(2, 40)
    const inst = wolCommanderInst(st, 'p0')!
    st = use(st, `call:${inst}`)
    expect(st.players.p0.locations).toContain(inst)
    st = buy(st)
    expect(st.players.p0.locations).not.toContain(inst)
    expect(st.players.p0.cmdTax ?? 0).toBe(0)
    expect(wolCommanderInst(st, 'p0')).toBe(`${cmdId('wlhKyle')}#p0`)
  })
  it('only one commander at a time in play', () => {
    const st = ring(2, 20)
    st.players.p0.locations = [`${cmdId('wlhKyle')}#p0`]
    expect(dcAbilities(st, 'p0').some(a => a.key.startsWith('call:'))).toBe(false)
  })
  it('the crown shows the commander in play, even when the waiting one is stolen', () => {
    const st = ring(2, 20)
    const crown = () => seatsOf(st, 'p0', () => false)[0].cmd!
    const nameOf = (h: string) => dcCard(cmdId(h)).name
    expect(crown()).toMatchObject({ name: nameOf('wlhStarSapphire'), inPlay: false })
    st.players.p0.locations = [`${cmdId('wlhKyle')}#p0`]
    expect(crown()).toMatchObject({ name: nameOf('wlhKyle'), inPlay: true })
  })
})

describe('put on top is news of its own (2026-12-08)', () => {
  it('Ryut logs a topdeck, not a take (a take reads BACK IN YOUR HAND)', () => {
    let st = table(KRONA, 3, 0)
    st.players.p0.discard = ['punch#pd', 'vulnerability#v']
    st.players.p0.locations = ['wlRyut#r']
    const n0 = st.logCount
    st = activateDcAbility(st, 'p0', 'use:wlRyut#r')!
    if (waitingOn(st).length) st = answerNext(st, pr => ({ cards: [pr.cards[0]] })) as DcState
    const fresh = st.log.filter(e => e.n > n0)
    expect(fresh.some(e => e.kind === 'topdeck' && e.by === 'p0')).toBe(true)
    expect(fresh.some(e => e.kind === 'take')).toBe(false)
    expect(st.players.p0.deck.length).toBeGreaterThan(0)
  })
})
