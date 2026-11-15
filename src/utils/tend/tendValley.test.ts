import { describe, expect, it } from 'vitest'
import { AMBIENT, ambientState, badgeText, LAYER_FACTORS, layerOffset, nextScoring, panoHeight, seasonFor, STOPS, stopBadges, stopForWork, stopIndex, sunFor, swayDelay } from './tendValley'
import { newSheet } from './tendSheet'
import { spendOn } from './tendAreas'

describe('tendValley', () => {
  it('has six stops in road order with unique ids', () => {
    expect(STOPS.map((s) => s.id)).toEqual(['woods', 'farm', 'pond', 'mines', 'shop', 'depot'])
    expect(STOPS.map((s) => s.label)).toEqual(['Woods', 'Farm', 'Pond', 'Mines', 'Shop', 'Depot'])
    expect(stopIndex('shop')).toBe(4)
  })

  it('sends each task to its stop', () => {
    expect(stopForWork({ task: 'tend' })).toBe('farm')
    expect(stopForWork({ task: 'chop' })).toBe('woods')
    expect(stopForWork({ task: 'mine' })).toBe('mines')
    expect(stopForWork({ task: 'fish' })).toBe('pond')
    expect(stopForWork(null)).toBe('farm')
    expect(stopForWork(undefined)).toBe('farm')
  })

  it('slides each layer by its factor per stop (design: 22.5, 60, 150, 195 px)', () => {
    expect(LAYER_FACTORS.map((f) => layerOffset('farm', f))).toEqual([-22.5, -60, -150, -195])
    expect(layerOffset('woods', 1.3)).toBe(0)
    expect(Object.is(layerOffset('woods', 1), -0)).toBe(false)
    expect(layerOffset('depot', 1, 165)).toBe(-825)
    expect(layerOffset(3, 0.4)).toBe(-180)
    // two stops (Farm to Mines) moves 45, 120, 300, 390 px
    expect(LAYER_FACTORS.map((f) => layerOffset('farm', f) - layerOffset('mines', f))).toEqual([45, 120, 300, 390])
  })

  it('puts rounds in seasons', () => {
    expect([1, 5, 6, 9, 10, 12, 13].map(seasonFor)).toEqual([1, 1, 2, 2, 3, 3, 3])
  })

  it('moves the sun across the sky and the shadows with it', () => {
    const a = sunFor(1), m = sunFor(6.5), z = sunFor(12)
    expect(a).toMatchObject({ p: 0, cx: 50, cy: 118 })
    expect(z).toMatchObject({ p: 1, cx: 350, cy: 118 })
    expect(m.cy).toBeLessThan(30)
    expect(a.shadowDx).toBeGreaterThan(0) // sun on the left, shadows lean right
    expect(z.shadowDx).toBeLessThan(0)
    expect(Math.abs(m.shadowDx)).toBeLessThan(1)
    expect(a.shadowLen).toBeGreaterThan(m.shadowLen)
    expect(sunFor(-3)).toEqual(sunFor(1))
    expect(sunFor(40)).toEqual(sunFor(12))
  })

  it('sizes the panorama by phone', () => {
    expect(panoHeight(430, 932)).toBe(150)
    expect(panoHeight(390, 844)).toBe(132)
    expect(panoHeight(375, 812)).toBe(96)
    expect(panoHeight(375, 667)).toBe(56)
  })
})

describe('stopBadges', () => {
  const sheet = newSheet()
  it('marks nothing with an empty hand and no task', () => {
    const b = stopBadges({ sheet, tray: [], work: null })
    expect(Object.values(b).every((x) => x.count === 0 && !x.task)).toBe(true)
  })
  it('coins alone only light a dot, never a count (no "9+" noise)', () => {
    const b = stopBadges({ sheet, tray: ['coin', 'coin', 'coin'], work: null })
    expect(b.shop.count).toBe(0)
    expect(b.shop.coinOnly).toBe(true)
    expect(b.depot.count).toBe(0)
    expect(b.depot.coinOnly).toBe(true) // projects cost coins too
    expect(badgeText(b.shop)).toBe('')
  })
  it('counts the lines a good beyond coins can pay', () => {
    const b = stopBadges({ sheet, tray: ['coin', 'wood'], work: null })
    // a log pays the trellis lines and the first rod: a handful, not every coin line
    expect(b.shop.count).toBeGreaterThan(0)
    expect(b.shop.count).toBeLessThan(10)
    expect(b.shop.coinOnly).toBe(false)
  })
  it('badge text: a number, 9+ past nine, a dot, or nothing', () => {
    expect(badgeText({ count: 3, coinOnly: false })).toBe('3')
    expect(badgeText({ count: 12, coinOnly: false })).toBe('9+')
    expect(badgeText({ count: 0, coinOnly: true })).toBe('')
    expect(badgeText({ count: 0, coinOnly: false })).toBeNull()
  })
  it('counts goods that fit the manifest at the Depot, never wood', () => {
    const wood = (tray: string[]) => stopBadges({ sheet, tray, work: null }).depot.count
    expect(wood(['wood', 'wood'])).toBe(wood(['wood'])) // wood may pay an order box, but is never placed
    expect(stopBadges({ sheet, tray: ['pineapple', 'orange-rock'], work: null }).depot.count).toBeGreaterThanOrEqual(2)
  })
  it('a line that is already crossed out no longer counts', () => {
    // the first trellis line is Log, Log, coin: crossing it all takes one log line away
    let s = sheet
    for (const g of ['wood', 'wood', 'coin']) s = spendOn(s, 'trellis', 0, g)?.sheet ?? s
    expect(s).not.toBe(sheet)
    const before = stopBadges({ sheet, tray: ['wood'], work: null }).shop.count
    expect(stopBadges({ sheet: s, tray: ['wood'], work: null }).shop.count).toBe(before - 1)
  })
  it('marks the running task’s stop', () => {
    const b = stopBadges({ sheet, tray: [], work: { task: 'mine', from: 'c0', left: 2, energy: 0 } })
    expect(b.mines.task).toBe(true)
    expect(STOPS.filter((s) => b[s.id].task)).toHaveLength(1)
  })
  it('names the next scoring', () => {
    expect(nextScoring(1)).toBe('scores at 6')
    expect(nextScoring(6)).toBe('scores at 10')
    expect(nextScoring(12)).toBe('scores after 12')
  })
})

describe('golden hour', () => {
  it('loops stop under reduced motion, pause while hidden, run otherwise', () => {
    expect(ambientState(true, false)).toBe('off')
    expect(ambientState(true, true)).toBe('off')
    expect(ambientState(false, true)).toBe('paused')
    expect(ambientState(false, false)).toBe('running')
  })
  it('keeps to the approved timings: clouds 40-60 s, a 3.6 s sway of a few degrees', () => {
    for (const ms of [AMBIENT.cloudA, AMBIENT.cloudB]) { expect(ms).toBeGreaterThanOrEqual(40_000); expect(ms).toBeLessThanOrEqual(60_000) }
    expect(AMBIENT.sway).toBe(3_600)
    expect(AMBIENT.swayDeg).toBeLessThanOrEqual(4)
  })
  it('sway delays sit inside one cycle and neighbours differ', () => {
    for (let r = 0; r < 12; r++) for (let c = 0; c < 11; c++) {
      const d = swayDelay(r, c)
      expect(d).toBeLessThanOrEqual(0)
      expect(d).toBeGreaterThan(-AMBIENT.sway / 1000)
      expect(d).not.toBe(swayDelay(r, c + 1))
    }
  })
})
