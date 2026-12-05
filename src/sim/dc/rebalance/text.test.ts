import { describe, expect, it } from 'vitest'
import { WL_BACKS, WL_MAIN_DECK } from '../../../data/dcWolCards'
import { applyPatch, patchedCard, resetPatch } from '../patch'
import { cardText } from './text'

describe('cardText', () => {
  it('no op, condition or foe of a War of Light card reads unknown', () => {
    const bad = [...WL_MAIN_DECK, ...WL_BACKS].filter(c => cardText(c).includes('‹?')).map(c => `${c.id}: ${cardText(c)}`)
    expect(bad).toEqual([])
  })
  it('simple cards read as they print', () => {
    const same = ['wlAmonSur', 'wlYellowImpulse', 'wlBlueBeetle', 'wlFirestorm', 'wlFearGas', 'wlDespotellis', 'wlKryb', 'wlRomatRu', 'wlScarecrow', 'wlYellowRing', 'wlArkillo', 'wlTerrorWave', 'wlLyssa', 'wlBlackRing', 'wlUndyingWill', 'wlKidEternity', 'wlBloodRage', 'wlLastRites', 'wlMartyrsLight', 'wlZamarons', 'wlFatality', 'wlBookOfParallax', 'wlQward', 'wlGravedigger']
    const wrong = same.map(id => WL_MAIN_DECK.find(c => c.id === id)!).filter(c => cardText(c) !== c.text).map(c => `${c.id}\n  ${JSON.stringify(c.text)}\n  ${JSON.stringify(cardText(c))}`)
    expect(wrong).toEqual([])
  })
  it('a patched number shows in the text', () => {
    applyPatch({ cards: { wlAmonSur: { wl: { fx: [{ k: 'power', n: 1 }] } } } })
    expect(cardText(patchedCard('wlAmonSur'))).toContain('+1 Power')
    resetPatch()
    expect(cardText(patchedCard('wlAmonSur'))).toContain('+2 Power')
  })
})
