// War of Light: trophy or weapon, and the leader pays more for the next Super-Villain (#468).
import { afterEach, describe, expect, it } from 'vitest'
import type { DcState } from '../../types/dc'
import {
  answerDc, buildDcPlayer, buildInitialDcState, buyCard, endTurn, normalizeDc, ownedCards, promptOf, scoresOf, setDcBaseOptions,
  priceOf, startDc, undoTo, undoable, vpGroups, vpIn, answerNext, wolSvExtra, WL_RULES,
} from '../dcLogic'
import { dcCard } from '../../data/dcCards'
import { WL_SUPER_VILLAINS } from '../../data/dcWolCards'
import { logLine, setWolView } from '../../components/dc/view'
import { applyPatch, resetPatch } from '../../sim/dc/patch'
import { decodeDc, encodeDc } from '../spectate/boards/dc'

const SVS = ['wlSvNekron#0', 'wlSvButcher#0', 'wlSvRelic#0', 'wlSvKrona#0']

/** A War of Light game on p0's turn with Power to spend, four known Super-Villains, empty hands and piles. */
function table(n = 3, power = 20): DcState {
  const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    lobby.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat', 'Dev', 'Eve'][i], false, i)
    lobby.seatOrder.push(`p${i}`)
  }
  let st = startDc(setDcBaseOptions(lobby, { wol: true }) as DcState, 11) as DcState
  for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
  st.turn!.pid = 'p0'
  st.turn!.power = power
  st.superVillains = [...SVS]
  st.svFaceUp = true
  for (const id of st.seatOrder) {
    const p = st.players[id]
    p.hand = []
    p.discard = []
    p.crypt = []
    p.locations = []
    p.hero = ''
    p.deck = Array.from({ length: 10 }, (_, i) => `punch#${id}d${i}`)
  }
  return st
}
const beat = (st: DcState, pid = 'p0') => buyCard(st, pid, { from: 'superVillain' })!
const choose = (st: DcState, option: 'trophy' | 'weapon', pid = 'p0') => answerDc(st, pid, { cards: [], option })!
const score = (st: DcState, pid: string) => scoresOf(st).find(s => s.pid === pid)!
const vp = (id: string) => dcCard(id).vp!

afterEach(() => { resetPatch(); setWolView(false) })

describe('trophy or weapon', () => {
  it('beating one asks: trophy first, then weapon, showing the card', () => {
    const st = beat(table())
    const pr = promptOf(st, 'p0')!.prompt
    expect(pr.kind).toBe('option')
    expect(pr.options!.map(o => o.id)).toEqual(['trophy', 'weapon'])
    expect(pr.show).toEqual(['wlSvNekron#0'])
    expect(st.players.p0.wlBeat).toBe(1)
    // it counts while the question is open
    expect(score(st, 'p0').vp).toBe(vp('wlSvNekron'))
  })
  it('a trophy stays in front of you at its printed VP, never in a zone a card reads', () => {
    const st = choose(beat(table()), 'trophy')
    const p = st.players.p0
    expect(p.wlTrophies).toEqual(['wlSvNekron#0'])
    expect([...p.discard, ...p.deck, ...p.hand]).not.toContain('wlSvNekron#0')
    expect(ownedCards(p)).toContain('wlSvNekron#0')
    expect(st.wlWeapons ?? []).toEqual([])
    expect(score(st, 'p0')).toMatchObject({ vp: vp('wlSvNekron'), superVillains: 1 })
    expect(st.log.find(e => e.kind === 'spoils')).toMatchObject({ by: 'p0', note: 'trophy', count: vp('wlSvNekron') })
  })
  it('a weapon goes to your discard pile and is worth 1 VP wherever it ends up', () => {
    const st = choose(beat(table()), 'weapon')
    const p = st.players.p0
    expect(p.discard).toContain('wlSvNekron#0')
    expect(p.wlTrophies ?? []).toEqual([])
    expect(st.wlWeapons).toEqual(['wlSvNekron#0'])
    expect(score(st, 'p0')).toMatchObject({ vp: WL_RULES.weaponVp, superVillains: 1 })
    // taken by a foe, or destroyed into a Crypt: still 1 VP, and the count beaten stays with whoever beat it
    p.discard = []
    st.players.p1.crypt = ['wlSvNekron#0']
    expect(score(st, 'p1')).toMatchObject({ vp: WL_RULES.weaponVp, superVillains: 0 })
    expect(score(st, 'p0')).toMatchObject({ vp: 0, superVillains: 1 })
  })
  it('the VP count lists Trophies and Weapons and adds up to the score', () => {
    let st = choose(beat(table()), 'trophy')
    st.turn!.power = 20
    st = endTurn(st, 'p0')!
    for (let i = 0; i < 6 && st.pending; i++) st = answerNext(st, () => ({ cards: [] }))!
    st.turn!.pid = 'p0'
    st.turn!.power = 30
    st.svFaceUp = true
    st = choose(beat(st), 'weapon')
    const p = st.players.p0
    const groups = vpGroups(p, false, st.wlWeapons)
    expect(groups.map(g => g.label)).toEqual(expect.arrayContaining(['Trophies', 'Weapons']))
    expect(groups.reduce((t, g) => t + g.vp, 0)).toBe(vpIn(st, ownedCards(p)))
  })
  it('the last Super-Villain is a trophy without asking, and the game ends with that turn', () => {
    const one = table()
    one.superVillains = ['wlSvKrona#0']
    one.wlFirst = 'p1' // p0 is the last seat of the round (equal turns)
    let st = beat(one)
    expect(st.pending).toBeFalsy()
    expect(st.players.p0.wlTrophies).toEqual(['wlSvKrona#0'])
    expect(st.log.find(e => e.kind === 'defeat')).toMatchObject({ note: 'trophy' })
    st = endTurn(st, 'p0')!
    for (let i = 0; i < 6 && st.pending; i++) st = answerNext(st, () => ({ cards: [] }))!
    expect(st.phase).toBe('ended')
    expect(score(st, 'p0').vp).toBe(vp('wlSvKrona'))
  })
  it('a tie on VP goes to whoever beat more', () => {
    const st = table(2)
    st.players.p0.wlTrophies = ['wlSvParallax#0']
    st.players.p0.wlBeat = 1
    st.players.p1.discard = ['wlSvButcher#9', 'wlSvRelic#9']
    st.wlWeapons = ['wlSvButcher#9', 'wlSvRelic#9']
    st.players.p1.wlBeat = 2
    st.players.p1.wlVp = Array.from({ length: vp('wlSvParallax') - 2 }, (_, i) => `wlVp#t${i}`)
    expect(score(st, 'p0').vp).toBe(score(st, 'p1').vp)
    st.superVillains = []
    st.svFaceUp = false
    st.wlFirst = 'p1'
    let end = endTurn(st, 'p0')!
    for (let i = 0; i < 6 && end.pending; i++) end = answerNext(end, () => ({ cards: [] }))!
    expect(end.phase).toBe('ended')
    expect(end.winners).toEqual(['p1'])
  })
  it('can be undone before choosing, never after', () => {
    const before = table()
    const asked = beat(before)
    expect(undoable(before, asked, 'p0')).toBe(true)
    const back = undoTo(before, asked, 'p0')!
    expect(back.superVillains[0]).toBe('wlSvNekron#0')
    expect(back.players.p0.wlBeat ?? 0).toBe(0)
    expect(undoable(before, choose(asked, 'trophy'), 'p0')).toBe(false)
    expect(undoable(before, choose(asked, 'weapon'), 'p0')).toBe(false)
  })
  it('comes back from Firebase as it was', () => {
    for (const option of ['trophy', 'weapon'] as const) {
      const st = choose(beat(table()), option)
      const back = normalizeDc(JSON.parse(JSON.stringify(st)))!
      expect(back.players.p0.wlBeat).toBe(1)
      expect(back.players.p0.wlTrophies).toEqual(option === 'trophy' ? ['wlSvNekron#0'] : [])
      expect(back.wlWeapons).toEqual(option === 'weapon' ? ['wlSvNekron#0'] : [])
    }
    // Firebase drops the empty lists
    const bare = JSON.parse(JSON.stringify(table()))
    delete bare.wlWeapons
    delete bare.players.p0.wlTrophies
    const back = normalizeDc(bare)!
    expect(back.wlWeapons).toEqual([])
    expect(back.players.p0.wlTrophies).toEqual([])
  })
  it('every Super-Villain says both choices on the card', () => {
    for (const c of WL_SUPER_VILLAINS) expect(c.text).toContain(`Beaten: a Trophy (${c.vp} VP) or a Weapon in your deck (${WL_RULES.weaponVp}\u00a0VP).`)
  })
  it('the log says which was chosen', () => {
    setWolView(true)
    const st = choose(beat(table()), 'weapon')
    const e = st.log.find(x => x.kind === 'spoils')!
    expect(logLine(st, e)).toMatch(/Ann.*Nekron.*weapon/i)
  })
})

describe('the leader pays more', () => {
  it('the next one costs 1 more for each beaten beyond whoever has beaten the fewest', () => {
    const st = table()
    const printed = dcCard('wlSvNekron').cost
    const price = () => priceOf(st, { from: 'superVillain' })! - printed
    expect(price()).toBe(0)
    st.players.p0.wlBeat = 2
    expect(price()).toBe(2)
    st.players.p1.wlBeat = 1
    st.players.p2.wlBeat = 1
    expect(price()).toBe(1)
    st.players.p0.wlBeat = 1
    expect(price()).toBe(0)
    expect(wolSvExtra(st, 'p0')).toMatchObject({ n: 0, beat: 1, least: 1, fewest: ['p0', 'p1', 'p2'] })
  })
  it('the engine charges it, and refuses a buy one short', () => {
    const printed = dcCard('wlSvNekron').cost
    const st = table(2, printed)
    st.players.p0.wlBeat = 1
    expect(buyCard(st, 'p0', { from: 'superVillain' })).toBeNull()
    st.turn!.power = printed + 1
    expect(beat(st).turn!.power).toBe(0)
  })
  it('a player put out of the game does not hold the count down', () => {
    const st = table()
    st.players.p0.wlBeat = 2
    st.players.p1.wlBeat = 2
    st.kicked = ['p2']
    expect(wolSvExtra(st, 'p0').n).toBe(0)
  })
  it('a patch changes both numbers and is put back', () => {
    applyPatch({ rules: { svSurcharge: 2, weaponVp: 0 } })
    const st = table()
    st.players.p0.wlBeat = 2
    expect(wolSvExtra(st, 'p0').n).toBe(4)
    resetPatch()
    expect(wolSvExtra(st, 'p0').n).toBe(2)
    expect(WL_RULES.weaponVp).toBe(1)
  })
  it('a watcher sees the turn player’s price', () => {
    const st = table()
    st.players.p0.wlBeat = 2
    const key = Object.fromEntries(st.seatOrder.map((id, i) => [id, `s${i}`]))
    const board = encodeDc(st, key)
    expect(board.svCost).toBe(dcCard('wlSvNekron').cost + 2)
    const seats = Object.fromEntries(st.seatOrder.map(id => [key[id], { name: st.players[id].name }]))
    const back = decodeDc({ board: JSON.parse(JSON.stringify(board)), order: st.seatOrder.map(id => key[id]), seats, turn: key.p0, phase: 'playing' })
    expect(back).toMatchObject({ svCost: board.svCost, svExtra: 2, weapons: [] })
    // a discount can hide the surcharge in the price, so it is sent on its own
    st.turn!.svDiscount = 2
    expect(encodeDc(st, key)).toMatchObject({ svCost: dcCard('wlSvNekron').cost, svExtra: 2 })
  })
  it('a watcher knows which Super-Villains are weapons', () => {
    const st = choose(beat(table()), 'weapon')
    const key = Object.fromEntries(st.seatOrder.map((id, i) => [id, `s${i}`]))
    const seats = Object.fromEntries(st.seatOrder.map(id => [key[id], { name: st.players[id].name }]))
    const back = decodeDc({ board: JSON.parse(JSON.stringify(encodeDc(st, key))), order: st.seatOrder.map(id => key[id]), seats, turn: key.p0, phase: 'playing' })
    expect(back?.weapons).toEqual(['wlSvNekron'])
  })
})

