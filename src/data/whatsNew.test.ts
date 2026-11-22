import { describe, expect, it } from 'vitest'
import { RELEASES } from './whatsNew'
import type { ReleaseKind } from './whatsNew'
import { getGame } from '../design/games'

const KINDS: ReleaseKind[] = ['game', 'cards', 'buff', 'nerf', 'gone', 'feature', 'look', 'sound', 'fix']

describe('RELEASES', () => {
  it('has unique ids, newest first', () => {
    for (let i = 1; i < RELEASES.length; i++) expect(RELEASES[i - 1].id).toBeGreaterThan(RELEASES[i].id)
  })
  it('has valid dates that never increase down the list', () => {
    for (let i = 0; i < RELEASES.length; i++) {
      expect(RELEASES[i].date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(Number.isNaN(Date.parse(RELEASES[i].date))).toBe(false)
      if (i) expect(RELEASES[i - 1].date >= RELEASES[i].date).toBe(true)
    }
  })
  it('names real games and kinds, and keeps text short', () => {
    for (const r of RELEASES) {
      expect(r.title.length).toBeLessThanOrEqual(32)
      expect(r.items.length).toBeGreaterThan(0)
      expect((r.stats ?? []).length).toBeLessThanOrEqual(3)
      for (const s of r.stats ?? []) expect(s.game === 'app' || getGame(s.game)).toBeTruthy()
      for (const it of r.items) {
        expect(it.game === 'app' || getGame(it.game)).toBeTruthy()
        expect(KINDS).toContain(it.kind)
        expect(it.title.length).toBeLessThanOrEqual(48)
        expect((it.text ?? '').length).toBeLessThanOrEqual(140)
      }
    }
  })
})
