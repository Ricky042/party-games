// The expert's play order when it knows the top of its deck (decision 458).
import { describe, expect, it } from 'vitest'
import type { DcState } from '../../../types/dc'
import { answerNext, buildDcPlayer, buildInitialDcState, setDcBaseOptions, startDc } from '../../dcLogic'
import { setKnown } from '../core'
import { expertFor, SOLVES } from './expert'
import { legalMoves } from './moves'
import { mulberry32 } from './rng'
import type { Move } from './types'

function lobby(n: number): DcState {
  const st = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat'][i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  return setDcBaseOptions(st, { wol: true }) as DcState
}
function table(hand: string[], deck: string[], known: string[]): DcState {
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
  setKnown(st.players.p0, known)
  return st
}
const next = (st: DcState): Move | null | 'wait' => {
  const bot = expertFor('x', 'wol', undefined, undefined)
  return bot.plan!(st, 'p0', legalMoves(st, 'p0'), mulberry32(1))
}
const played = (m: Move | null | 'wait') => (m && m !== 'wait' && m.kind === 'play' ? m.inst : null)
const junkDeck = (top: string) => [top, ...Array.from({ length: 8 }, (_, i) => `wlFirestorm#r${i}`)]

describe('the expert knowing the top of its deck', () => {
  const hand = ['wlPriestess#0', 'wlPhantomStranger#0']
  it('a known Punch on top: it mills before it draws', () => {
    const st = table(hand, junkDeck('punch#top'), ['punch#top'])
    expect(played(next(st))).toBe('wlPriestess#0')
  })
  it('a known good card on top: it draws before it mills', () => {
    const deck = ['wlWhisper#top', ...Array.from({ length: 8 }, (_, i) => `punch#r${i}`)]
    const st = table(hand, deck, ['wlWhisper#top'])
    expect(played(next(st))).toBe('wlPhantomStranger#0')
  })
  it('a draw and a mill that stay within the known cards are searched, not treated as hidden', () => {
    const top = ['punch#a', 'wlWhisper#b', 'wlFirestorm#c']
    const deck = [...top, ...Array.from({ length: 6 }, (_, i) => `wlFirestorm#r${i}`)]
    const h = ['wlMartianManhunter#0', 'wlPriestess#0']
    const known = table(h, deck, top)
    const before = SOLVES.n
    expect(next(known)).not.toBeNull()
    expect(SOLVES.n).toBe(before + 1)
    const unknown = table(h, deck, [])
    const mid = SOLVES.n
    next(unknown)
    expect(SOLVES.n).toBe(mid)
  })
})
