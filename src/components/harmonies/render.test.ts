import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { GameThemeProvider } from '../../design/theme'
import { getGame } from '../../design/games'
import { ANIMAL_CARDS, SPIRIT_CARDS, CARD_BY_ID } from '../../data/harmoniesCards'
import { AnimalCard, SpiritCard, PatternDiagram } from './Cards'
import { HowToPlay, ScoringReference } from './Help'

// These parts draw cards by id or straight from the card data, so a change to the cards can break them without a
// type error (the rules sheet once asked for a card that had been replaced, and never opened).
const draw = (el: ReactElement) => renderToString(createElement(GameThemeProvider, { flavor: getGame('harmonies')!, children: el }))

describe('Harmonies: the parts that draw cards', () => {
  it('opens the rules and the scoring sheets on both sides', () => {
    for (const side of ['A', 'B'] as const) {
      expect(draw(createElement(HowToPlay, { side }))).toContain('Your turn')
      expect(draw(createElement(ScoringReference, { side, spirits: true }))).toContain('Scoring')
    }
  })

  it('draws every animal card at every size, and its habitat in all six turns', () => {
    for (const card of ANIMAL_CARDS) {
      for (const size of ['large', 'mini', 'held', 'compact', 'chip'] as const) {
        expect(draw(createElement(AnimalCard, { card, size, cubesLeft: 1 })).length).toBeGreaterThan(50)
      }
      for (let turns = 0; turns < 6; turns++) {
        expect(draw(createElement(PatternDiagram, { pattern: card.pattern, w: 96, h: 80, turns, maxS: 18, dark: true })).length).toBeGreaterThan(50)
      }
    }
  })

  it('draws every spirit, as its own card and as a held card', () => {
    for (const spirit of SPIRIT_CARDS) {
      expect(draw(createElement(SpiritCard, { spirit, size: 'large' }))).toContain(spirit.name)
      expect(draw(createElement(SpiritCard, { spirit, size: 'held' })).length).toBeGreaterThan(50)
      expect(draw(createElement(AnimalCard, { card: CARD_BY_ID[spirit.id], size: 'held', cubesLeft: 1 })).length).toBeGreaterThan(50)
    }
  })
})
