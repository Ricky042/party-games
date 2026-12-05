import { describe, expect, it } from 'vitest'
import { cardFeatures } from '../../../utils/dc/ml/features'
import { WOL_SPACE } from '../../../utils/dc/ml/encode'
import { Net, randomWeights } from '../../../utils/dc/ml/net'
import { FastNet } from '../../../utils/dc/ml/fastNet'
import { applyPatch, patchedCard, pristineCard, resetPatch } from '../patch'

describe('card caches follow the patch', () => {
  it('cardFeatures changes after applyPatch and comes back after resetPatch', () => {
    resetPatch()
    const before = Array.from(cardFeatures('wlAmonSur'))
    applyPatch({ cards: { wlAmonSur: { cost: 5, wl: { fx: [{ k: 'power', n: 1 }] } } } })
    expect(patchedCard('wlAmonSur').cost).toBe(5)
    expect(pristineCard('wlAmonSur').cost).toBe(3)
    expect(Array.from(cardFeatures('wlAmonSur'))).not.toEqual(before)
    resetPatch()
    expect(Array.from(cardFeatures('wlAmonSur'))).toEqual(before)
  })
  it('nets forget the embedding of a patched card, and only that card', () => {
    resetPatch()
    const net = new Net(randomWeights(3)), fast = new FastNet(randomWeights(3), 'ts')
    const ci = WOL_SPACE.index.get('wlAmonSur')!, cj = WOL_SPACE.index.get('wlFearGas')!
    const before = Array.from(net.embed(ci)), other = net.embed(cj)
    fast.embed(ci)
    applyPatch({ cards: { wlAmonSur: { cost: 6, wl: { fx: [{ k: 'power', n: 1 }] } } } })
    expect(Array.from(net.embed(ci))).not.toEqual(before)
    expect(net.embed(cj)).toBe(other)
    resetPatch()
    expect(Array.from(net.embed(ci))).toEqual(before)
  })
})
