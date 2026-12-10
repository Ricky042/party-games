import { describe, expect, it } from 'vitest'
import { DC_BUBBLE_MAX, DC_EMOTE_COOLDOWN_MS } from '../../../types/dc'
import { HECKLES, MONOLOGUES } from './trashMonologues'
import { monologueFor } from './trashTalk'
import { LINE_FLOOR_MS, STALE_MS, scheduleSays } from './useBotTrashTalk'

const seq = (...xs: number[]) => { let i = 0; return () => xs[i++ % xs.length] }

describe('the opening monologue', () => {
  it('one Champion speaks it, by name, its emote first; a second heckles after', () => {
    const solo = monologueFor(['b1'], ['Ricky'], seq(0))
    expect(solo.every(s => s.pid === 'b1')).toBe(true)
    expect(solo[0].mood).toBeDefined()
    expect(solo.slice(1).every(s => !s.mood)).toBe(true)
    expect(solo.map(s => s.line).join(' ')).toContain('Ricky')
    const two = monologueFor(['b1', 'b2'], ['Ricky'], seq(0))
    expect(two[two.length - 1]).toMatchObject({ pid: 'b2', mood: 'facepalm' })
    expect(two.length).toBe(solo.length + 1)
    expect(monologueFor([], ['Ricky'], seq(0))).toEqual([])
  })
  it('every line fits a bubble', () => {
    for (const m of MONOLOGUES) for (const l of m.lines) expect(l.replace(/\{name\}/g, 'Bartholo').length, l).toBeLessThanOrEqual(DC_BUBBLE_MAX)
    for (const l of HECKLES) expect(l.length, l).toBeLessThanOrEqual(DC_BUBBLE_MAX)
  })
})

describe('the table takes turns', () => {
  it('lines from two bots never land on top of each other', () => {
    const a = scheduleSays([{ pid: 'b1', mood: 'laugh', line: 'sit down' }], 0, 0, 1000, false)!
    const b = scheduleSays([{ pid: 'b2', mood: 'ez', line: 'skill issue' }], 100, a.floor, 1000, false, a.emoteFree)!
    expect(b.out[0].emoteAt!).toBeGreaterThanOrEqual(a.out[0].lineAt! + LINE_FLOOR_MS)
  })
  it('a reaction that would come too late is dropped, but the result never is', () => {
    expect(scheduleSays([{ pid: 'b1', mood: 'laugh' }], 0, STALE_MS + 2000, 500, false)).toBeNull()
    expect(scheduleSays([{ pid: 'b1', mood: 'ez', line: 'gg' }], 0, STALE_MS + 2000, 500, true)).not.toBeNull()
  })
  it('a monologue is said a line at a time, and a bot\u2019s emotes keep the server\u2019s cooldown', () => {
    const p = scheduleSays([{ pid: 'b1', mood: 'sip', line: 'well well well' }, { pid: 'b1', line: 'back for more?' }, { pid: 'b1', mood: 'cool', line: 'lol' }], 0, 0, 800, true)!
    const at = p.out.map(o => o.lineAt!)
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(LINE_FLOOR_MS)
    expect(p.out[2].emoteAt! - p.out[0].emoteAt!).toBeGreaterThan(DC_EMOTE_COOLDOWN_MS)
  })
})
