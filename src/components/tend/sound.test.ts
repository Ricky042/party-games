import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const cueMock = vi.fn()

import { setTendPlayer, getTendMusicPref, markTendMounted, setTendMusicPref, tendAuto, tendCue, tendMusicOn } from './sound'
import type { SfxNode } from '../../audio/tapSfx'
import { onTendClick } from './useTendSfx'

beforeEach(() => { setTendPlayer(cueMock as never); vi.useFakeTimers(); cueMock.mockClear() })
afterEach(() => { setTendPlayer(null); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('tendAuto', () => {
  it('is silent before mount and within 1.2 s, then plays once per key', () => {
    expect(tendAuto('select', 'a')).toBe(false)
    const unmount = markTendMounted()
    vi.advanceTimersByTime(1000)
    expect(tendAuto('select', 'a')).toBe(false)
    vi.advanceTimersByTime(300)
    expect(tendAuto('select', 'a')).toBe(true)
    expect(tendAuto('select', 'a')).toBe(false)
    expect(tendAuto('select', 'b')).toBe(true)
    expect(cueMock).toHaveBeenCalledTimes(2)
    unmount()
    expect(tendAuto('select', 'c')).toBe(false)
  })
})

describe('default tap', () => {
  const click = (el: SfxNode) => onTendClick({ target: el } as unknown as MouseEvent)
  const btn = (attrs: Record<string, string> = {}): SfxNode => ({ tagName: 'BUTTON', dataset: attrs['data-sfx'] !== undefined ? { sfx: attrs['data-sfx'] } : {}, getAttribute: () => null })

  it('plays tap after a tick', () => {
    click(btn())
    expect(cueMock).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(cueMock).toHaveBeenCalledWith('tend', 'tap', undefined)
  })
  it('is dropped when a tendCue fired in the same click', () => {
    click(btn())
    tendCue('select')
    cueMock.mockClear()
    vi.advanceTimersByTime(1)
    expect(cueMock).not.toHaveBeenCalled()
  })
  it('data-sfx plays at once; none, ignore and unknown names are silent', () => {
    click(btn({ 'data-sfx': 'select' }))
    expect(cueMock).toHaveBeenCalledWith('tend', 'select', undefined)
    cueMock.mockClear()
    click(btn({ 'data-sfx': 'none' })); click(btn({ 'data-sfx': 'nonsense' }))
    click({ ...btn(), parentElement: { tagName: 'DIV', dataset: { sfxIgnore: '' } } })
    vi.advanceTimersByTime(5)
    expect(cueMock).not.toHaveBeenCalled()
  })
})

describe('tendMusicOn', () => {
  it('host or solo: on unless off; guest: only if on', () => {
    expect(tendMusicOn(null, true)).toBe(true)
    expect(tendMusicOn('on', true)).toBe(true)
    expect(tendMusicOn('off', true)).toBe(false)
    expect(tendMusicOn(null, false)).toBe(false)
    expect(tendMusicOn('on', false)).toBe(true)
    expect(tendMusicOn('off', false)).toBe(false)
  })
})

describe('storage failing', () => {
  it('never throws', () => {
    const boom = () => { throw new Error('blocked') }
    vi.stubGlobal('localStorage', { getItem: boom, setItem: boom })
    expect(getTendMusicPref()).toBeNull()
    expect(() => setTendMusicPref('off')).not.toThrow()
  })
})
