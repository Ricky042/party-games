// What the Fake Artist tutorial says happens does happen: you're an artist at table one and the Fake at table two,
// the strokes go down in turn, the guess phase resolves by itself, and the whole script reaches its end.
import { describe, expect, it } from 'vitest'
import { replay } from './replay'
import { thaw } from './clock'
import { FAKE_ARTIST_RULES, FAKE_ARTIST_TUTORIAL, FA_ME, faBot, faMine, faTable1, faTable2 } from './fakeArtist'

describe('the Fake Artist tutorial', () => {
  const r = replay(FAKE_ARTIST_TUTORIAL, FAKE_ARTIST_RULES)
  it('plays to the end', () => {
    expect(r.ids[r.ids.length - 1]).toBe('end')
    expect(r.st.phase).toBe('ended')
    expect(r.st.winner).toBe('fakeArtist')
  })
  it('makes you an artist at table one, shown only your own word', () => {
    const t = faTable1()
    expect(t.fakeArtistId).not.toBe(FA_ME)
    expect(t.word).toBe('Penguin')
    expect(t.phase).toBe('wordReveal')
  })
  it('makes you the Fake at table two, the drawing done and the clock frozen', () => {
    const t = faTable2()
    expect(t.fakeArtistId).toBe(FA_ME)
    expect(t.phase).toBe('reveal')
    expect(Object.keys(t.strokes)).toHaveLength(12)
    expect(t.guessTimerEndsAt).toBeLessThan(1e11)
    expect(thaw(t, Date.now()).guessTimerEndsAt).toBeGreaterThan(Date.now())
  })
  it('lets you draw any stroke and carries the guess phase to the vote and the result', () => {
    expect(Object.values(r.at.laps.strokes).map(s => s.playerId)).toContain(FA_ME)
    expect(r.at.voteWatch.phase).toBe('voting')
    expect(r.at.result.phase).toBe('ended')
    expect(r.at.result.winner).toBe('artists')
  })
  it('waits for the bots before it is your move', () => {
    expect(faMine(r.at.jo)).toBe(false)
    expect(faBot(r.at.jo)).not.toBeNull()
    expect(faMine(r.at.decoys)).toBe(false)
  })
})
