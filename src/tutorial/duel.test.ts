// What 7 Wonders Duel's tutorial says happens does happen: the rigged row, Priya leaving your cards, the prices it
// quotes, Piraeus built with its extra turn, the card sold.
import { describe, expect, it } from 'vitest'
import { CARDS } from '../data/duelCards'
import { cardPrice, isAccessible } from '../utils/duelLogic'
import { DUEL_RULES } from './registry'
import { replay } from './replay'
import { DUEL_ME, DUEL_THEM, DUEL_TUTORIAL, duelStart, slotOf } from './duel'

describe('the 7 Wonders Duel tutorial', () => {
  const r = replay(DUEL_TUTORIAL, DUEL_RULES)
  const me = (id: string) => r.at[id].players[DUEL_ME]
  it('starts on your move, Age I, with the row rigged and Piraeus yours', () => {
    const st = duelStart()
    expect(st.phase).toBe('playing')
    expect(st.age).toBe(1)
    expect(st.turn).toBe(DUEL_ME)
    expect(st.players[DUEL_ME].coins).toBe(7)
    expect(st.players[DUEL_ME].wonders.map(w => w.wonderId)).toContain('piraeus')
    for (const id of ['lumberYard', 'tavern', 'guardTower', 'scriptorium']) {
      const i = slotOf(st, id)
      expect(i, id).toBeGreaterThanOrEqual(0)
      expect(isAccessible(st, i) && st.structure[i].faceUp, id).toBe(true)
    }
    expect(new Set(st.structure.map(s => s.cardId)).size).toBe(st.structure.length)
  })
  it('the free cards are free and the Scriptorium is 2', () => {
    expect(cardPrice(r.at['take-lumberYard'], DUEL_ME, CARDS.lumberYard).coins).toBe(0)
    expect(cardPrice(r.at['take-scriptorium'], DUEL_ME, CARDS.scriptorium).coins).toBe(2)
  })
  it('Priya leaves your cards', () => {
    expect(r.st.players[DUEL_THEM].city.filter(c => ['lumberYard', 'tavern', 'guardTower', 'scriptorium'].includes(c))).toEqual([])
  })
  it('moves the pawn toward Priya for the Guard Tower', () => {
    expect(r.at.war.pawn).not.toBe(0)
  })
  it('builds Piraeus for 6 coins and gives another turn', () => {
    expect(me('piraeus').coins - me('again').coins).toBe(6)
    expect(r.at.again.turn).toBe(DUEL_ME)
  })
  it('sells a card for 3 (2 and the Tavern)', () => {
    expect(me('priya5').coins - me('discard').coins).toBe(3)
  })
})
