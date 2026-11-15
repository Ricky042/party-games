import { describe, expect, it } from 'vitest'
import { LAYER_FACTORS, layerOffset, panoHeight, seasonFor, STOPS, stopForWork, stopIndex, sunFor } from './tendValley'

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
