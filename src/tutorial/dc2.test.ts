import { describe, expect, it } from 'vitest'
import type { DcState } from '../types/dc'
import { answerDc, buyCard, endTurn, nextPlayAll, playCard, promptOf, settleDc } from '../utils/dcLogic'
import { DC_ME, dcMine, dcPriya } from './dc'
import { DC_TUTORIAL_2 } from './dc2'

const settle = (st: DcState) => settleDc(st) ?? st

function priyaTurn(st: DcState): DcState {
  let s = st
  for (let k = 0; k < 40 && !dcMine(s); k++) {
    const n = dcPriya(s)
    expect(n, `Priya has a move at ${k}`).not.toBeNull()
    s = n!
  }
  return s
}

/** The answer a player following the guide gives to the question on screen. */
function answer(id: string, st: DcState): DcState | null {
  const pr = promptOf(st, DC_ME)?.prompt
  expect(pr, `${id} has a question for you`).toBeTruthy()
  const p = pr!
  if (id === 'destroy') return answerDc(st, DC_ME, { cards: p.cards.filter(c => c.startsWith('vulnerability')).slice(0, 1) })
  if (id === 'discard2') return answerDc(st, DC_ME, { cards: p.cards.filter(c => c.startsWith('vulnerability')).slice(0, 2) })
  if (p.options?.length && !p.cards.length) return answerDc(st, DC_ME, { cards: [], option: p.options[0].id })
  return answerDc(st, DC_ME, { cards: p.cards.slice(0, Math.max(1, p.min)) })
}

function moveFor(id: string, st: DcState): DcState | null {
  if (id.startsWith('play-')) return playCard(st, DC_ME, id.slice(5))
  if (id.startsWith('playAll')) { const n = nextPlayAll(st, DC_ME); return n ? playCard(st, DC_ME, n.card) : null }
  if (id === 'ras' || id === 'lexDown' || id === 'hecate') return buyCard(st, DC_ME, { from: 'superVillain' })
  if (id === 'spend' || id === 'final') return endTurn(st, DC_ME)
  return answer(id, st)
}

function playThrough() {
  let st = DC_TUTORIAL_2.start()
  const seen: Record<string, DcState> = {}
  for (const step of DC_TUTORIAL_2.steps) {
    if (step.table) st = step.table()
    seen[step.id] = st
    if (step.go === 'watch') { st = priyaTurn(st); continue }
    if (step.go !== 'move' || step.until) continue
    for (let k = 0; k < 12 && !step.done!(st); k++) {
      const next = moveFor(step.id, st)
      expect(next, `${step.id}, move ${k}`).not.toBeNull()
      expect(step.accept!(st, next!), `${step.id} accepts it`).toBe(true)
      st = settle(next!)
    }
    expect(step.done!(st), `${step.id} is done`).toBe(true)
  }
  return { st, seen }
}

describe('DC tutorial, part two', () => {
  it('plays both sets through the rules: two Super-Villains to the end, then the night set’s mechanics', () => {
    const { st, seen } = playThrough()
    const me = (s: DcState) => s.players[DC_ME]
    const all = (s: DcState) => [...me(s).hand, ...me(s).deck, ...me(s).discard]
    // the Watchtower stays out, and drew on Catwoman
    expect(me(seen.location).locations).toContain('watchtower#80')
    // the Vulnerability is gone for good
    expect(all(seen['play-superStrength#80'])).not.toContain('vulnerability#80')
    // enough for Ra's al Ghul, and for Lex Luthor on the next turn
    expect(seen.rack1.turn!.power).toBeGreaterThanOrEqual(8)
    expect(seen.rack2.turn!.power).toBeGreaterThanOrEqual(10)
    // Lex Luthor's First Appearance gave you a Weakness
    expect(all(seen.weakness).some(c => c.startsWith('weakness'))).toBe(true)
    // the game ended when the last Super-Villain fell
    expect(seen.count.phase).toBe('ended')
    // Justice League Dark: the Seal from the Line-Up, the Revert, the Weakness sent back, Hecate's Reward
    expect(me(seen.reverted).scorePile).toContain('shazamChampionOfMagic#80')
    expect(me(seen.reverted).discard).toContain('billyBatsonChosen#80')
    expect(all(seen.playAll3)).not.toContain('weaknessJld#80')
    expect(seen.rack3.turn!.power).toBeGreaterThanOrEqual(8)
    expect(me(seen.reward).scorePile).toContain('hecate#0')
    expect(me(seen.reward).scorePile.length).toBeGreaterThanOrEqual(me(seen.rack3).scorePile.length + 3)
    expect(st.set).toBe('jld')
  })
})
