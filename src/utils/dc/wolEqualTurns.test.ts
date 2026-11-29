// War of Light: equal turns. Once the game's end is reached, the round plays out so everyone has had as many turns.
import { describe, expect, it } from 'vitest'
import type { DcState } from '../../types/dc'
import { answerNext, buildDcPlayer, buildInitialDcState, buyCard, endTurn, normalizeDc, setDcBaseOptions, startDc } from '../dcLogic'
import { logLine } from '../../components/dc/view'
import { passiveMoment } from '../../components/dc/passiveView'

/** A War of Light game of n on p0's turn with Power to spend, one Super-Villain left, empty hands and piles. */
function table(n: number, first: string): DcState {
  const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    lobby.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat', 'Dev', 'Eve'][i], false, i)
    lobby.seatOrder.push(`p${i}`)
  }
  let st = startDc(setDcBaseOptions(lobby, { wol: true }) as DcState, 11) as DcState
  for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
  st.turn!.pid = 'p0'
  st.turn!.power = 30
  st.superVillains = ['wlSvKrona#0']
  st.svFaceUp = true
  st.wlFirst = first
  for (const id of st.seatOrder) {
    const p = st.players[id]
    Object.assign(p, { hand: [], discard: [], crypt: [], locations: [], hero: '' })
    p.deck = Array.from({ length: 10 }, (_, i) => `punch#${id}d${i}`)
  }
  return st
}

/** End pid's turn, answering anything asked with nothing. */
function pass(st: DcState, pid: string): DcState {
  let s = endTurn(st, pid)!
  for (let g = 0; g < 20 && s.pending; g++) s = answerNext(s, pr => pr.kind === 'option' ? { cards: [], option: pr.options![0].id } : { cards: pr.cards.slice(0, pr.min) })!
  return s
}

describe('equal turns', () => {
  it('remembers who took the first turn, through Firebase', () => {
    const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
    lobby.players.p1 = buildDcPlayer('p1', 'Ben', false, 1)
    lobby.seatOrder.push('p1')
    let st = startDc(setDcBaseOptions(lobby, { wol: true }) as DcState, 3) as DcState
    for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
    expect(st.wlFirst).toBe(st.turn!.pid)
    expect(normalizeDc(JSON.parse(JSON.stringify(st))).wlFirst).toBe(st.wlFirst)
  })

  it('ends at once when the last seat of the round beats the last Super-Villain', () => {
    let st = buyCard(table(3, 'p1'), 'p0', { from: 'superVillain' })!
    st = pass(st, 'p0')
    expect(st.phase).toBe('ended')
    expect(st.wlFinal).toBeUndefined()
  })

  it('plays the round out when an earlier seat beats him, then ends on the seat before the first', () => {
    let st = buyCard(table(4, 'p0'), 'p0', { from: 'superVillain' })!
    st = pass(st, 'p0')
    expect(st.phase).toBe('playing')
    expect(st.wlFinal).toBe(true)
    expect(st.turn!.pid).toBe('p1')
    const note = st.log.find(e => e.kind === 'keyword' && e.note === 'final')!
    expect(note.count).toBe(3)
    expect(logLine(st, note)).toContain('3 more to go')
    expect(passiveMoment(st, note, 'p2')).toMatchObject({ shout: 'LAST ROUND', big: '3' })
    expect(normalizeDc(JSON.parse(JSON.stringify(st))).wlFinal).toBe(true)
    st = pass(st, 'p1')
    expect(st.turn!.pid).toBe('p2')
    st = pass(st, 'p2')
    expect(st.turn!.pid).toBe('p3')
    expect(st.phase).toBe('playing')
    st = pass(st, 'p3')
    expect(st.phase).toBe('ended')
    expect(st.log.filter(e => e.note === 'final')).toHaveLength(1)
  })

  it('plays the round out when the main deck runs dry too', () => {
    const t = table(3, 'p2')
    t.superVillains = ['wlSvKrona#0', 'wlSvRelic#0']
    t.mainDeck = []
    t.lineUp = []
    let st = pass(t, 'p0')
    expect(st.phase).toBe('playing')
    expect(st.turn!.pid).toBe('p1')
    st = pass(st, 'p1')
    expect(st.phase).toBe('ended')
  })

  it('turns the next Super-Villain over in a last round the main deck set off', () => {
    const t = table(4, 'p3')
    t.superVillains = ['wlSvKrona#0', 'wlSvRelic#0', 'wlSvButcher#0']
    t.mainDeck = []
    t.lineUp = []
    let st = pass(t, 'p0')
    expect(st.wlFinal).toBe(true)
    st.turn!.power = 30
    st = buyCard(st, 'p1', { from: 'superVillain' })!
    for (let g = 0; g < 5 && st.pending; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id }))!
    expect(st.svFaceUp).toBe(false)
    st = pass(st, 'p1')
    expect(st.phase).toBe('playing')
    expect(st.turn!.pid).toBe('p2')
    expect(st.svFaceUp).toBe(true)
    expect(st.log.some(e => e.kind === 'reveal' && e.card === 'wlSvRelic#0')).toBe(true)
    st = pass(st, 'p2')
    expect(st.phase).toBe('ended')
  })

  it('a game in progress from before (no first player kept) ends as it did', () => {
    const t = table(3, 'p0')
    delete t.wlFirst
    let st = pass(t, 'p0')
    expect(st.wlFirst).toBeUndefined()
    st.turn!.power = 30
    st = pass(buyCard(st, 'p1', { from: 'superVillain' })!, 'p1')
    expect(st.phase).toBe('ended')
  })
})
