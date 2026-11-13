import { describe, expect, it } from 'vitest'
import type { WingspanLogKind } from '../../types/wingspan'
import { activatePower, drawCards, layEggs } from './wingspanLogic'
import { autoAnswer, cardPowerText, legalActions, logLine, pendingPrompt, playableBag, whyDisabled } from './wingspanView'
import { randomMove, seededRng, table } from './wingspanTestKit'

describe('Wingspan: what the screens ask', () => {
  it('lists the Nest actions at the start of a turn, and says why the rest are off', () => {
    const st = table(2, 11)
    const acts = legalActions(st, 'a')
    expect(acts).toEqual(expect.arrayContaining(['draw', 'eggs']))
    expect(acts).not.toContain('endTurn')
    expect(acts.includes('play')).toBe(playableBag(st, 'a').length > 0)
    expect(whyDisabled(st, 'b', 'draw')).toBe('It\'s Ana\'s turn.')
    expect(whyDisabled(st, 'a', 'endTurn')).toBe('Take your action first.')
    expect(whyDisabled(st, 'a', 'pass')).toBe('You still have an action you can take.')
    const drew = drawCards(st, 'a', { kind: 'faceUp', slot: 0 })!
    expect(whyDisabled(drew, 'a', 'endTurn')).toBe('Draw your second card first.')
    expect(whyDisabled(drew, 'a', 'eggs')).toBe('You have already taken your action this turn.')
    expect(legalActions(drew, 'a')).toContain('draw')
  })

  it('says what a pending question asks, and who it waits for', () => {
    let st = table(2, 11)
    st.players.a.party = [{ card: 'houseWren', eggs: 0, xp: [] }]
    st = layEggs(st, 'a', [-1])!
    st = activatePower(st, 'a')!
    const mine = pendingPrompt(st, 'a')!
    expect(mine).toMatchObject({ who: 'a', card: 'houseWren', text: 'Choose where to lay an egg.' })
    expect(mine.answers.slice(-1)).toEqual([{ kind: 'skip' }])
    expect(pendingPrompt(st, 'b')!.answers).toEqual([])
    expect(whyDisabled(st, 'b', 'answer')).toBe('Waiting for Ana.')
    expect(whyDisabled(st, 'a', 'endTurn')).toBe('Answer the Move\'s question first.')
    expect(autoAnswer(st)).toEqual(mine.answers[0])
  })

  it('writes every log line in words, and every card\'s Move', () => {
    let st = table(3, 5, true)
    const rng = seededRng(5)
    const kinds = new Set<WingspanLogKind>()
    for (let i = 0; i < 1500 && st.phase === 'playing'; i++) {
      st = randomMove(st, rng)!
      for (const e of st.log) {
        kinds.add(e.k)
        const line = logLine(st, e)
        expect(line, JSON.stringify(e)).toMatch(/^[A-Z].*\.$/)
        expect(line).not.toMatch(/undefined|NaN/)
      }
    }
    expect(kinds.size).toBeGreaterThan(8)
    expect(cardPowerText('houseWren')).toBe('Move: Lay an egg.')
  })
})
