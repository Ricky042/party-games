// What a seat knows is on top of its own deck (DcPlayer.topKnown, knownTopOf): set by a surveil it kept and by cards put
// on top; drawn, milled and reshuffled away as it should be (decision 458).
import { describe, expect, it } from 'vitest'
import type { DcAnswer, DcState } from '../../types/dc'
import { answerDc, answerNext, buildDcPlayer, buildInitialDcState, normalizeDc, playCard, setDcBaseOptions, startDc } from '../dcLogic'
import { drawRaw, knownTopOf, setKnown, toTop, topCards, topOfDeck } from './core'

function lobby(n: number): DcState {
  const st = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat'][i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  return setDcBaseOptions(st, { wol: true }) as DcState
}
function table(hand: string[], deck: string[]): DcState {
  let st = startDc(lobby(2), 7) as DcState
  for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
  st.turn!.pid = 'p0'
  st.turn!.mem = {}
  for (const pid of st.seatOrder) {
    const p = st.players[pid]
    p.discard = []; p.hand = pid === 'p0' ? hand : []; p.crypt = []; p.locations = []; p.hero = ''
    p.deck = pid === 'p0' ? deck : Array.from({ length: 10 }, (_, i) => `punch#${pid}d${i}`)
    delete p.topKnown
  }
  return st
}
const answer = (st: DcState, a: Partial<DcAnswer>) => answerDc(st, 'p0', { cards: [], ...a }) as DcState

describe('the top of my deck I know', () => {
  it('a surveil that keeps two cards knows them, in the order put back; a draw and a mill walk along it', () => {
    let st = table(['wlBlueRing#0'], ['punch#a', 'vulnerability#b', 'wlKryb#c', 'wlFearGas#d'])
    st = playCard(st, 'p0', 'wlBlueRing#0')!
    st = answer(st, {}) // bin none
    st = answer(st, { cards: ['vulnerability#b', 'punch#a'] }) // order: b on top
    expect(st.players.p0.deck.slice(0, 2)).toEqual(['vulnerability#b', 'punch#a'])
    expect(knownTopOf(st, 'p0')).toEqual(['vulnerability#b', 'punch#a'])
    drawRaw(st, 'p0', 1)
    expect(knownTopOf(st, 'p0')).toEqual(['punch#a'])
    for (const c of topCards(st, 'p0', 2)) { st.players.p0.deck.splice(st.players.p0.deck.indexOf(c), 1) }
    expect(knownTopOf(st, 'p0')).toEqual([])
  })
  it('a surveil that bins one leaves the kept ones known, and what was known below them', () => {
    let st = table(['wlBlueRing#0'], ['punch#a', 'punch#b', 'punch#c'])
    setKnown(st.players.p0, ['punch#a', 'punch#b', 'punch#c'])
    st = playCard(st, 'p0', 'wlBlueRing#0')!
    st = answer(st, { cards: ['punch#a'] })
    expect(st.players.p0.deck).toEqual(['punch#b', 'punch#c'])
    expect(knownTopOf(st, 'p0')).toEqual(['punch#b', 'punch#c'])
  })
  it('a card put on top is known and in front; a card taken from the middle ends the run there', () => {
    const st = table([], ['punch#a', 'punch#b', 'punch#c'])
    toTop(st, 'p0', 'x#1')
    toTop(st, 'p0', 'x#2')
    expect(knownTopOf(st, 'p0')).toEqual(['x#2', 'x#1'])
    st.players.p0.deck.splice(1, 1)
    expect(knownTopOf(st, 'p0')).toEqual(['x#2'])
  })
  it('a reshuffle from an empty deck clears it, so nothing stale looks known', () => {
    const st = table([], ['punch#a'])
    setKnown(st.players.p0, ['punch#a'])
    st.players.p0.deck = []
    st.players.p0.discard = ['punch#a', 'punch#b']
    topOfDeck(st, 'p0')
    expect(st.players.p0.topKnown).toBeUndefined()
    expect(knownTopOf(st, 'p0')).toEqual([])
  })
  it('survives a round trip through normalizeDc, and the key is absent when nothing is known', () => {
    const st = table([], ['punch#a', 'punch#b'])
    expect('topKnown' in normalizeDc(JSON.parse(JSON.stringify(st))).players.p0).toBe(false)
    toTop(st, 'p0', 'x#1')
    const back = normalizeDc(JSON.parse(JSON.stringify(st)))
    expect(back.players.p0.topKnown).toEqual(['x#1'])
    expect(knownTopOf(back, 'p0')).toEqual(['x#1'])
  })
})
