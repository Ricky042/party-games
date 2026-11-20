import { describe, it, expect } from 'vitest'
import { CARDS, WONDERS } from '../../../data/duelCards'
import { effectRows } from './effectRows'
import { WONDER_KEY } from './ids'
import { sceneHtml } from './Cinema'
import type { CinemaKey } from './Cinema'

describe('Nile look', () => {
  it('has art for every card', async () => {
    const { ART } = await import('./gen/art.js')
    const missing = Object.keys(CARDS).filter(id => !ART[id])
    expect(missing).toEqual([])
  })
  it('draws a row of glyphs for every card, and a key for every wonder', () => {
    for (const c of Object.values(CARDS)) expect(effectRows(c).length, c.id).toBeGreaterThan(0)
    for (const id of Object.keys(WONDERS)) expect(WONDER_KEY[id], id).toBeTruthy()
  })
  it('plays every cinematic at phone sizes, with the real names', async () => {
    const m = await import('./gen/cinema.js')
    const keys: CinemaKey[] = ['age2', 'age3', 'warW', 'warL', 'sciW', 'sciL', 'civW', 'civL', 'pair', 'token', 'again', 'coins2', 'coins5', 'eighth', ...Object.keys(WONDER_KEY).map((id): CinemaKey => `wonder:${id}`)]
    for (const k of keys) for (const [w, h] of [[375, 667], [430, 932]]) {
      const html = sceneHtml(k, m, w, h, { you: 'Sam', them: 'Priya', winner: 80, loser: 61 }, 't')
      expect(html, k).toContain('<svg')
      expect(html, k).not.toMatch(/NaN|undefined|Amara|Cassius|74 to 68/)
    }
  })
})
