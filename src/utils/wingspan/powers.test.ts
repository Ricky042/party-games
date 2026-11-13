import { describe, expect, it } from 'vitest'
import { WINGSPAN_BIRDS } from '../../data/wingspanCards'
import { isGreen, parsePower, powerSentence } from './powers'

describe('Wingspan powers: reading every card', () => {
  it('parses all 106 cards, leaving no power string unread', () => {
    const unread = WINGSPAN_BIRDS.filter(b => !parsePower(b.power)).map(b => `${b.name}: ${b.power}`)
    expect(unread).toEqual([])
  })

  it('agrees with each card\'s colour', () => {
    for (const b of WINGSPAN_BIRDS) expect(isGreen(parsePower(b.power)!), b.name).toBe(b.color === 'green')
  })

  it('gives every distinct power a teaching sentence in the Pokémon words', () => {
    const distinct = [...new Set(WINGSPAN_BIRDS.map(b => b.power))]
    expect(distinct.length).toBeGreaterThan(80)
    for (const s of distinct) {
      const text = powerSentence(parsePower(s)!)
      expect(text, s).toMatch(/^(Move|Ability): [A-Z].+\.$/)
      // the bird game's words never show
      expect(text, s).not.toMatch(/\[|invertebrate|seed|fish|fruit|rodent|bird|flock|nest|reserve|tuck|hunt|wingspan|undefined/i)
    }
  })

  it('reads the notation\'s shapes', () => {
    expect(parsePower('[draw_invertebrate] or [draw_fruit]')).toEqual({
      kind: 'brown', pay: [], options: [[{ kind: 'draw', what: 'invertebrate' }], [{ kind: 'draw', what: 'fruit' }]],
    })
    expect(parsePower('[draw_rodent] [tuck_rodent]')).toEqual({
      kind: 'brown', pay: [], options: [[{ kind: 'draw', what: 'rodent' }, { kind: 'tuck', what: 'rodent' }]],
    })
    expect(parsePower('[discard_invertebrate] or [discard_seed] [arrow] [lay_egg]')).toEqual({
      kind: 'brown', pay: [{ kind: 'discard', what: 'invertebrate' }, { kind: 'discard', what: 'seed' }],
      options: [[{ kind: 'layEgg', where: 'any' }]],
    })
    expect(parsePower('[discard_egg] [arrow] [draw_any_card] [draw_any_card]')).toEqual({
      kind: 'brown', pay: [{ kind: 'discard', what: 'egg' }], options: [[{ kind: 'draw', what: 'card' }, { kind: 'draw', what: 'card' }]],
    })
    expect(parsePower('[hunt_75]')).toEqual({ kind: 'brown', pay: [], options: [[{ kind: 'hunt', under: 75 }]] })
    expect(parsePower('[lay_egg] and [all_players]: [lay_egg]')).toEqual({
      kind: 'brown', pay: [], options: [[{ kind: 'layEgg', where: 'any' }]], allPlayers: { atom: { kind: 'layEgg', where: 'any' }, fromOneDeck: false },
    })
    expect(parsePower('[all_players]: [draw_any_food] from 1 deck')).toMatchObject({ allPlayers: { atom: { kind: 'draw', what: 'any' }, fromOneDeck: true } })
    expect(parsePower('[all_players]: [draw_bird] draw blind from 1 food deck')).toMatchObject({ allPlayers: { atom: { kind: 'draw', what: 'bird' }, fromOneDeck: true } })
    expect(parsePower('[draw_bird] with [rodent] in its cost')).toMatchObject({ options: [[{ filter: { kind: 'costHas', food: 'rodent' } }]] })
    expect(parsePower('[draw_bird] with egg limit 2+')).toMatchObject({ options: [[{ filter: { kind: 'eggLimit', min: 2 } }]] })
    expect(parsePower('[draw_bird] smallest [wingspan]')).toMatchObject({ options: [[{ filter: { kind: 'smallest' } }]] })
    expect(parsePower('[gain_invertebrate] or [tuck_any_food]')).toMatchObject({ options: [[{ kind: 'gain', what: 'invertebrate' }], [{ kind: 'tuck', what: 'any' }]] })
    expect(parsePower('[lay_egg] on another bird')).toMatchObject({ options: [[{ kind: 'layEgg', where: 'other' }]] })
  })

  it('reads the copy powers and the four green kinds', () => {
    expect(parsePower('copy rightmost brown bird power of the player to your left')).toEqual({ kind: 'copy', from: 'leftRightmost' })
    expect(parsePower('copy any brown bird power of the player to your right')).toEqual({ kind: 'copy', from: 'rightAny' })
    expect(parsePower('copy a brown power on 1 of your birds')).toEqual({ kind: 'copy', from: 'own' })
    expect(parsePower('ignore 1 [rodent] in bird costs')).toEqual({ kind: 'ignore', food: 'rodent' })
    expect(parsePower('use [fish] as [any] when playing birds')).toEqual({ kind: 'useAsAny', food: 'fish' })
    expect(parsePower('[seed] in powers are [any]')).toEqual({ kind: 'powersAny', food: 'seed' })
    expect(parsePower('copy a green power in any flock (1 per turn)')).toEqual({ kind: 'copyGreen' })
  })

  it('refuses what it doesn\'t know', () => {
    expect(parsePower('[fly_away]')).toBeNull()
    expect(parsePower('draw a card')).toBeNull()
    expect(parsePower('[draw_fish] [arrow] [lay_egg] [arrow] [draw_bird]')).toBeNull()
  })

  it('teaches in short sentences', () => {
    expect(powerSentence(parsePower('[discard_fish] [arrow] [lay_egg]')!)).toBe('Move: Discard a Lure from your Bag to lay an egg.')
    expect(powerSentence(parsePower('[discard_egg] [arrow] [draw_any_card] [draw_any_card]')!)).toBe('Move: Remove an egg to draw 2 cards (a Pokémon or an item).')
    expect(powerSentence(parsePower('[draw_seed] or [draw_fruit]')!)).toBe('Move: Draw an Apricorn from a deck, or draw a Berry from a deck.')
  })
})
