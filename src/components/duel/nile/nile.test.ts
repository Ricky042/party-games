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
  it('the Reveals tab prints the real count, bigger; a laurel row shifts only with more than one item', async () => {
    const k = await import('./gen/kit.js')
    const { p } = k.artFree(k.CT, { t: 'blue', fx: ['coin', ''], rows: [['wonder']], p: 2, reveals: 3 }, 0, 0, 120, 188)
    expect(p).toContain('Reveals 3')
    expect(p).toContain('font-size="13"')
    // the label is laid out from a fixed width, so the card and the words sit evenly in the pill
    expect(p).toContain('textLength="58"')
    const m = /M(-?[0-9.]+) [-0-9.]+ v-17.*?<rect x="(-?[0-9.]+)".*?<text x="(-?[0-9.]+)"/.exec(p)!
    const left = +m[1], right = left + 93
    expect(+m[2] - left).toBeCloseTo(right - (+m[3] + 58), 5)
    const one = k.fxRow([['vp', 3]], 60, 20, 30, '#fff', '#000', 100)
    const two = k.fxRow([['coin', 2], ['vp', 3]], 60, 20, 30, '#fff', '#000', 100)
    expect(two).not.toBe(one)
  })
  it('rows have no plus sign, and a guild’s coin and point are one laurel-and-coin glyph', () => {
    for (const c of Object.values(CARDS)) expect(JSON.stringify(effectRows(c)), c.id).not.toContain('"+"')
    expect(JSON.stringify(effectRows(CARDS.merchantsGuild))).toContain('"cvp"')
    expect(JSON.stringify(effectRows(CARDS.buildersGuild))).not.toContain('cvp')
  })
  it('plays every cinematic at phone sizes, with the real names', async () => {
    const m = await import('./gen/cinema.js')
    const keys: CinemaKey[] = ['age1', 'age2', 'age3', 'warW', 'warL', 'sciW', 'sciL', 'civW', 'civL', 'pair', 'token', 'again', 'coins2', 'coins5', 'eighth', ...Object.keys(WONDER_KEY).map((id): CinemaKey => `wonder:${id}`)]
    for (const k of keys) for (const [w, h] of [[375, 667], [430, 932]]) {
      const html = sceneHtml(k, m, w, h, { you: 'Sam', them: 'Priya', winner: 80, loser: 61 }, 't')
      expect(html, k).toContain('<svg')
      expect(html, k).not.toMatch(/NaN|undefined|Amara|Cassius|74 to 68/)
    }
  })
  it('tells a tied game as "A draw" with both names and the shared score, and a win as before', async () => {
    const m = await import('./gen/cinema.js')
    const tie = sceneHtml('civW', m, 390, 844, { you: 'Sam', them: 'Priya', draw: 71 }, 't')
    expect(tie).toContain('A draw')
    expect(tie).toContain('Sam and Priya both finish on 71')
    expect(tie).not.toMatch(/Civilian victory|wins|Amara|Cassius/)
    const win = sceneHtml('civW', m, 390, 844, { you: 'Sam', them: 'Priya', winner: 80, loser: 61 }, 't')
    expect(win).toContain('Sam wins 80 to 61')
    expect(win).not.toContain('A draw')
  })
  it('names the real loser of the coins at the front, for both viewer seats', async () => {
    const m = await import('./gen/cinema.js')
    const mine = sceneHtml('coins2', m, 390, 844, { you: 'Sam', them: 'Priya', coinLoss: { you: true, to: 5 } }, 't')
    expect(mine).toContain('Sam loses 2 coins')
    expect(mine).toContain('7 → 5 coins')
    expect(mine).not.toMatch(/Priya loses|Amara|Cassius/)
    const theirs = sceneHtml('coins5', m, 390, 844, { you: 'Sam', them: 'Priya', coinLoss: { you: false, to: 4 } }, 't')
    expect(theirs).toContain('Priya loses 5 coins')
    expect(theirs).toContain('9 → 4 coins')
    expect(theirs).not.toMatch(/Sam loses|Amara|Cassius/)
  })
  it('the scenes keep their poles and flags on a phone: the circus at 430 wide', async () => {
    const m = await import('./gen/cinema.js')
    const html = sceneHtml('wonder:circusMaximus', m, 430, 932, { you: 'Sam', them: 'Priya' }, 't')
    const flags = [...html.matchAll(/<g class="banner"[^>]*><path d="M([\d.]+) [\d.]+h([\d.]+)/g)]
    expect(flags.length).toBe(2)
    for (const [, x, wd] of flags) expect(+x + +wd).toBeLessThanOrEqual(430)
  })
})
