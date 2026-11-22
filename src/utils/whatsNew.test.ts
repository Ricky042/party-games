import { describe, expect, it } from 'vitest'
import { forGame, gamesIn, headlineStats, parseId, releasesSince, summarize, whatsNewOnHome } from './whatsNew'
import type { Release } from '../data/whatsNew'

const st = (seen: number | null, read: number | null, available = true) => ({ seen, read, available })

const R = (id: number, items: Release['items'], extra: Partial<Release> = {}): Release => ({ id, date: '2026-11-22', title: 't', items, ...extra })

describe('parseId', () => {
  it('takes positive whole numbers only', () => {
    expect(parseId('4')).toBe(4)
    expect(parseId(null)).toBeNull()
    expect(parseId('')).toBeNull()
    expect(parseId('0')).toBeNull()
    expect(parseId('-2')).toBeNull()
    expect(parseId('3.5')).toBeNull()
    expect(parseId('abc')).toBeNull()
  })
})

describe('whatsNewOnHome', () => {
  it('does nothing when storage is unavailable or there are no releases', () => {
    expect(whatsNewOnHome(st(1, 1, false), 3)).toEqual({ popup: false, unread: false, write: {} })
    expect(whatsNewOnHome(st(1, 1), null)).toEqual({ popup: false, unread: false, write: {} })
  })
  it('a first-time phone gets no pop-up and records the newest', () => {
    expect(whatsNewOnHome(st(null, null), 3)).toEqual({ popup: false, unread: false, write: { seen: 3, read: 3 } })
  })
  it('a phone behind pops once and records seen, leaving the dot lit', () => {
    expect(whatsNewOnHome(st(1, 1), 3)).toEqual({ popup: true, unread: true, write: { seen: 3 } })
  })
  it('after the pop-up, the next visit shows no pop-up but the dot until it is read', () => {
    expect(whatsNewOnHome(st(3, 1), 3)).toEqual({ popup: false, unread: true, write: {} })
    expect(whatsNewOnHome(st(3, 3), 3)).toEqual({ popup: false, unread: false, write: {} })
  })
  it('a phone from before the dot existed reads what it has seen', () => {
    expect(whatsNewOnHome(st(2, null), 3)).toEqual({ popup: true, unread: true, write: { read: 2, seen: 3 } })
    expect(whatsNewOnHome(st(3, null), 3)).toEqual({ popup: false, unread: false, write: { read: 3 } })
  })
  it('a rolled-back deploy never writes lower', () => {
    const d = whatsNewOnHome(st(5, 5), 3)
    expect(d.popup).toBe(false)
    expect(d.unread).toBe(false)
    expect(d.write).toEqual({})
  })
  it('is idempotent once its writes are applied (StrictMode)', () => {
    const first = whatsNewOnHome(st(1, 1), 3)
    const second = whatsNewOnHome(st(first.write.seen ?? 1, 1), 3)
    expect(second.popup).toBe(false)
  })
})

describe('summarize and headlineStats', () => {
  const r = R(9, [
    { game: 'dc', kind: 'cards', title: 'a', count: 12 },
    { game: 'dc', kind: 'buff', title: 'b' },
    { game: 'duel', kind: 'feature', title: 'c' },
    { game: 'app', kind: 'fix', title: 'd', count: 20 },
    { game: 'heat', kind: 'feature', title: 'e', count: 3 },
  ])
  it('counts, sorts by weight, and puts app last', () => {
    const s = summarize(r)
    expect(s.map(x => x.game)).toEqual(['dc', 'heat', 'duel', 'app'])
    expect(s[0].counts).toEqual({ cards: 12, buff: 1 })
    expect(s[0].weight).toBe(13)
  })
  it('falls back to the three biggest counts, leaving fixes out', () => {
    const h = headlineStats(r)
    expect(h).toHaveLength(3)
    expect(h[0]).toMatchObject({ game: 'dc', n: '12', label: 'new cards' })
    expect(h.every(x => x.label !== 'fixes')).toBe(true)
  })
  it('uses hand-picked stats when given', () => {
    expect(headlineStats(R(1, r.items, { stats: [{ game: 'dc', n: '5', label: 'x' }] }))).toEqual([{ game: 'dc', n: '5', label: 'x' }])
  })
})

describe('releasesSince, gamesIn, forGame', () => {
  const rs = [R(3, [{ game: 'duel', kind: 'feature', title: 'x' }]), R(2, [{ game: 'dc', kind: 'fix', title: 'y' }]), R(1, [{ game: 'heat', kind: 'game', title: 'z' }])]
  it('returns newer releases newest first', () => {
    expect(releasesSince(rs, 1).map(r => r.id)).toEqual([3, 2])
    expect(releasesSince(rs, 3)).toEqual([])
  })
  it('lists games in GAMES order', () => {
    expect(gamesIn(rs)).toEqual(['duel', 'dc', 'heat'])
  })
  it('cuts to a game and hides releases without it', () => {
    expect(forGame(rs, 'dc').map(r => r.id)).toEqual([2])
    expect(forGame(rs, 'all')).toBe(rs)
  })
})
