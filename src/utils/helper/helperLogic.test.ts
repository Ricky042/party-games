import { describe, expect, it } from 'vitest'
import { acceptOffer, closeNews, countPlay, declineOffer, emptySaved, markSeen, newsFor, nextTip, parseSaved, playedBefore, resetTips, shouldOffer } from './helperLogic'
import type { HelperContent, HelperCtx } from '../../helper/types'
import { TEND_HELP } from '../../helper/content/tend'
import { DC_HELP } from '../../helper/content/dc'
import { WOL_HELP } from '../../helper/content/wol'
import { SR_HELP } from '../../helper/content/saltroad'
import { DC_ANCHORS, TEND_ANCHORS } from '../../helper/anchors'

const ctx = (o: Partial<HelperCtx> = {}): HelperCtx => ({ phase: 'round', myTurn: true, flags: {}, ...o })
const content: HelperContent = {
  game: 'tend', title: 't', version: 3,
  news: [{ version: 2, title: 'a', text: 'a', tipId: 'b' }, { version: 3, title: 'c', text: 'c' }],
  tips: [
    { id: 'a', title: 'a', text: 'a', when: c => c.phase === 'round' },
    { id: 'b', title: 'b', text: 'b', since: 2, when: () => true },
  ],
}

describe('helper logic', () => {
  it('offers until answered', () => {
    expect(shouldOffer(emptySaved(1))).toBe(true)
    expect(shouldOffer(acceptOffer(emptySaved(1)))).toBe(false)
    expect(shouldOffer(declineOffer(emptySaved(1)))).toBe(false)
  })
  it('shows the first unseen tip in priority order, only when on', () => {
    expect(nextTip(content, ctx(), emptySaved(3))).toBeNull()
    const on = acceptOffer(emptySaved(3))
    expect(nextTip(content, ctx(), on)?.id).toBe('a')
    expect(nextTip(content, ctx(), markSeen(on, 'a'))?.id).toBe('b')
    expect(nextTip(content, ctx({ phase: 'x' }), on)?.id).toBe('b')
    expect(nextTip(content, ctx(), markSeen(markSeen(on, 'a'), 'b'))).toBeNull()
  })
  it('shows a newer tip to a returning player who skipped the tutorial', () => {
    const s = { ...declineOffer(emptySaved(1)), plays: 2 }
    expect(nextTip(content, ctx({ phase: 'x' }), s)?.id).toBe('b')
    expect(nextTip(content, ctx({ phase: 'x' }), { ...s, plays: 0 })).toBeNull()
  })
  it('gives news only to returning players behind the version, then catches them up', () => {
    expect(newsFor(content, emptySaved(3))).toEqual([])
    expect(newsFor(content, { ...emptySaved(1), plays: 0 })).toEqual([])
    const old = countPlay(emptySaved(1))
    expect(newsFor(content, old).map(n => n.version)).toEqual([2, 3])
    const done = closeNews(content, old, false)
    expect(done.version).toBe(3)
    expect(newsFor(content, done)).toEqual([])
  })
  it('"Show me" queues the linked tips, and they show even with tips off', () => {
    const s = closeNews(content, countPlay(declineOffer(emptySaved(1))), true)
    expect(s.queued).toEqual(['b'])
    expect(nextTip(content, ctx(), s)?.id).toBe('b')
    expect(markSeen(s, 'b').queued).toBeUndefined()
  })
  it("'I've played' puts the phone at the baseline so every news item shows", () => {
    const s = playedBefore(emptySaved(3), 1)
    expect(shouldOffer(s)).toBe(false)
    expect(newsFor(content, s).map(n => n.version)).toEqual([2, 3])
    expect(newsFor(WOL_HELP, playedBefore(emptySaved(2), WOL_HELP.baseline as number)).length).toBe(Math.min(12, WOL_HELP.news.length))
  })
  it('resets to show tips again', () => {
    const r = resetTips(markSeen(declineOffer(emptySaved(1)), 'a'))
    expect(r.seen).toEqual([])
    expect(r.offer).toBe('on')
  })
  it('tolerates junk storage', () => {
    expect(parseSaved(null, 2)).toEqual(emptySaved(2))
    expect(parseSaved('x', 2)).toEqual(emptySaved(2))
    expect(parseSaved({ seen: [1, 'a'], version: 'z', plays: -4, offer: 'maybe' }, 2)).toEqual({ seen: ['a'], version: 2, plays: 0 })
  })
})

describe('helper content', () => {
  const anchors = [...DC_ANCHORS.map(a => `[data-dc="${a}"]`), ...TEND_ANCHORS.map(a => `[${a}]`)]
  for (const c of [TEND_HELP, DC_HELP, WOL_HELP, SR_HELP]) {
    describe(c.game, () => {
      it('has unique ids and short text', () => {
        const ids = c.tips.map(t => t.id)
        expect(new Set(ids).size).toBe(ids.length)
        for (const t of c.tips) { expect(t.text.length).toBeLessThanOrEqual(190); expect(t.title.length).toBeLessThanOrEqual(32) }
      })
      it('only aims at known anchors', () => {
        for (const t of c.tips) for (const a of t.aim ?? []) for (const s of a.sel) expect(anchors).toContain(s)
      })
      it('links news to real tips, at or below the version', () => {
        for (const n of c.news) {
          expect(n.version).toBeLessThanOrEqual(c.version)
          if (n.tipId) expect(c.tips.map(t => t.id)).toContain(n.tipId)
        }
        for (const t of c.tips) expect(t.since ?? 0).toBeLessThanOrEqual(c.version)
      })
    })
  }
})
