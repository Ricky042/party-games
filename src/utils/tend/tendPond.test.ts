import { describe, expect, it } from 'vitest'
import { castFaces, dieNote, newlyCaught, pondCells, pondPlaces, rodNote } from './tendPond'
import { newSheet } from './tendSheet'
import { FISH_BY_ID, parseFish } from './tendFishing'

const z = '0'.repeat(25)
const mark = (i: number[]) => z.split('').map((v, k) => (i.includes(k) ? '1' : v)).join('')

describe('tend pond view', () => {
  it('locks the river, lake and grotto until opened, and names what opens them', () => {
    const fresh = pondPlaces(newSheet())
    expect(fresh.map((p) => [p.id, p.locked])).toEqual([['pond', false], ['river', true], ['lake', true], ['grotto', true]])
    expect(fresh.find((p) => p.id === 'river')!.opener).toBe('bridge')
    const opened = pondPlaces({ ...newSheet(), locations: { lake: 1 } })
    expect(opened.find((p) => p.id === 'lake')!.locked).toBe(false)
    expect(opened.find((p) => p.id === 'grotto')!.locked).toBe(true)
  })
  it('names the rod', () => {
    expect(rodNote('base').name).toBe('No rod')
    expect(rodNote('rod-1').area).toMatch(/four sides/)
    expect(rodNote('rod-2').name).toMatch(/3/)
  })
  it('before the cast: the squares the dice can name are picks', () => {
    const cells = pondCells({ place: 'pond', rod: 'rod-1', fished: null, black: 2, white: 'T', left: 2 })
    expect(cells[1].every((c) => c.look === 'pick')).toBe(true)
    expect(cells[0].some((c) => c.look === 'pick')).toBe(false)
    expect(cells.flat().some((c) => c.catchable)).toBe(false)
    const unset = pondCells({ place: 'pond', rod: 'rod-1', fished: null, black: 2, white: null, left: 2 })
    expect(unset.flat().every((c) => c.look === 'plain')).toBe(true)
  })
  it('after the cast: centre, area, caught, and only goods with an action left are catchable', () => {
    const fished = parseFish(`pond:11:${mark([6])}`)!
    const cells = pondCells({ place: 'pond', rod: 'rod-1', fished, black: 2, white: 2, left: 1 })
    expect(cells[1][1].look).toBe('caught')
    expect(cells[0][1].look).toBe('area')
    expect(cells[1][2].look).toBe('area')
    expect(cells[3][3].look).toBe('plain')
    expect(cells[0][1].catchable).toBe(!!FISH_BY_ID.pond.grid[0][1])
    expect(cells[1][2].catchable).toBe(false) // nothing printed there
    const none = pondCells({ place: 'pond', rod: 'rod-1', fished, black: 2, white: 2, left: 0 })
    expect(none.flat().some((c) => c.catchable)).toBe(false)
    const centre = pondCells({ place: 'pond', rod: 'base', fished: parseFish(`pond:00:${z}`), black: null, white: null, left: 1 })
    expect(centre[0][0].look).toBe('centre')
    expect(centre[0][1].look).toBe('plain')
  })
  it('says what each die names', () => {
    expect(dieNote('row', null, null)).toBe('picks the row')
    expect(dieNote('row', 2, 1)).toBe('row 2')
    expect(dieNote('column', 'T', null)).toBe('wild: any column')
    expect(dieNote('column', 'T', 1)).toBe('wild: column 2')
  })
  it('shows the faces kept, or the square’s own when they no longer fit', () => {
    const f = parseFish(`pond:13:${z}`)!
    expect(castFaces(f, 2, 'T')).toEqual({ black: 2, white: 'T' })
    expect(castFaces(f, null, null)).toEqual({ black: 2, white: 4 })
    expect(castFaces(f, 5, 1)).toEqual({ black: 2, white: 4 })
  })
  it('finds the squares caught since the last look, only within one cast', () => {
    expect(newlyCaught(`pond:11:${z}`, `pond:11:${mark([6])}`)).toEqual([6])
    expect(newlyCaught(undefined, `pond:11:${mark([6])}`)).toEqual([6])
    expect(newlyCaught(`pond:11:${mark([6])}`, `pond:11:${mark([6])}`)).toEqual([])
    expect(newlyCaught(`pond:22:${z}`, `pond:11:${mark([6])}`)).toEqual([])
    expect(newlyCaught(`pond:11:${z}`, undefined)).toEqual([])
  })
})
