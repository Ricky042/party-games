import { describe, expect, it } from 'vitest'
import { hintAnchors, hintRing, type HintPage } from './hintAnchors'

const hand: HintPage = { on: 'hand', pill: a => (a === 'use:wlX#1' ? 'p1' : undefined) }
const rack: HintPage = { on: 'rack' }

describe('where the Champion’s choice is rung', () => {
  it('rings the card in hand, and the way to the other page for what isn’t on this one', () => {
    expect(hintAnchors({ at: 'hand', inst: 'a#1' }, hand)).toEqual(['hand:a#1'])
    expect(hintAnchors({ at: 'hand', inst: 'a#1' }, rack)).toEqual(['yourHand'])
    expect(hintAnchors({ at: 'lineUp', slot: 2 }, hand)).toEqual(['toRack'])
    expect(hintAnchors({ at: 'lineUp', slot: 2 }, rack)).toEqual(['lineUp:2'])
    expect(hintAnchors({ at: 'end' }, rack)).toEqual(['endTurn'])
    expect(hintAnchors({ at: 'sv' }, rack)).toEqual(['superVillain'])
  })
  it('follows an ability from its pill to the button in the tray', () => {
    expect(hintAnchors({ at: 'ability', key: 'use:wlX#1' }, hand)).toEqual(['tap:p1'])
    expect(hintAnchors({ at: 'ability', key: 'use:wlX#1' }, { ...hand, open: 'use:wlX#1' })).toEqual(['trayAct'])
    expect(hintAnchors({ at: 'cmd' }, hand)).toEqual(['cmd'])
    expect(hintAnchors({ at: 'cmd' }, { ...hand, open: 'cmd' })).toEqual(['trayAct'])
  })
  it('rings a card’s button only when that card is the one advised', () => {
    const zoom: HintPage = { on: 'zoom', zoom: { inst: 'a#1', from: 'hand' }, slot: -1 }
    expect(hintAnchors({ at: 'hand', inst: 'a#1' }, zoom)).toEqual(['action'])
    expect(hintAnchors({ at: 'hand', inst: 'a#2' }, zoom)).toEqual([])
    expect(hintAnchors({ at: 'lineUp', slot: 3 }, { on: 'zoom', zoom: { inst: 'b#1', from: 'lineUp' }, slot: 3 })).toEqual(['action'])
    expect(hintAnchors({ at: 'cmd' }, { on: 'zoom', zoom: { inst: 'c#1', from: 'cmd' }, slot: -1 })).toEqual(['action'])
  })
  it('rings the answer on a question’s screen', () => {
    const q: HintPage = { on: 'answer' }
    expect(hintAnchors({ at: 'pick', inst: 'a#1' }, q)).toEqual(['hand:a#1'])
    expect(hintAnchors({ at: 'defense', inst: 'a#1' }, q)).toEqual(['defense:a#1'])
    expect(hintAnchors({ at: 'stop', how: 'take' }, q)).toEqual(['takeIt'])
    expect(hintAnchors({ at: 'stop', how: 'skip' }, q)).toEqual(['skip'])
    expect(hintAnchors({ at: 'option', id: 'yes' }, q)).toEqual(['option:yes'])
  })
  it('rings a foe’s token for a card bought out of their Crypt, your own box for yours', () => {
    expect(hintAnchors({ at: 'crypt', owner: 'p0', inst: 'a#1', own: true }, hand)).toEqual(['crypt'])
    expect(hintAnchors({ at: 'crypt', owner: 'p2', inst: 'a#1', own: false }, hand)).toEqual(['seat:p2'])
    expect(hintAnchors({ at: 'crypt', owner: 'p2', inst: 'a#1', own: false }, rack)).toEqual(['seat:p2'])
  })
  it('points the way to a card that is out of sight', () => {
    expect(hintAnchors({ at: 'pick', inst: 'a#1' }, { on: 'answer', tab: () => 'Discard' })).toEqual(['hand:a#1', 'choicetab:Discard'])
    expect(hintAnchors({ at: 'hand', inst: 'a#1' }, { on: 'pile' })).toEqual(['pileClose'])
  })
  it('writes safe CSS, on the button inside a wrapper', () => {
    // TAKE IT carries its name on the button itself
    expect(hintRing(['takeIt'], 'red')).not.toContain('> button')
    expect(hintRing([], 'red')).toBe('')
    expect(hintRing(['toRack'], 'red')).toContain('[data-dc="toRack"] > button')
    expect(hintRing(['hand:a"b'], 'red')).toContain('[data-dc="hand:a\\"b"]')
  })
})
