import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseSettings, getAudioSettings, setAudioSettings, resetAudioSettingsForTest } from './settings'
import { HAPTIC_PATTERNS, patternFor, haptic } from './haptics'
import { ambienceOff, ambienceOn, ambienceRunning, canPlay, claimOwnPack, playCue, registerPack, resetEngineForTest, setEngineForTest, soundOff, startAmbience, stopAmbience } from './engine'
import { DEFAULT_AUDIO_SETTINGS } from './types'
import { sharedPack } from './packs/shared'

describe('settings', () => {
  it('falls back to defaults for nothing, junk or wrong types', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_AUDIO_SETTINGS)
    expect(parseSettings('not json')).toEqual(DEFAULT_AUDIO_SETTINGS)
    expect(parseSettings(JSON.stringify({ muted: 'yes', sfx: 'loud', haptics: 3 }))).toEqual(DEFAULT_AUDIO_SETTINGS)
  })
  it('keeps valid values and clamps volumes', () => {
    expect(parseSettings(JSON.stringify({ muted: true, sfx: 5, ambience: -1, haptics: false }))).toEqual({ muted: true, sfx: 1, ambience: 0, haptics: false, ui: 1, play: 1, score: 1 })
    expect(parseSettings(JSON.stringify({ score: 0.3, ui: 9 }))).toMatchObject({ score: 0.3, ui: 1, play: 1 })
  })
  it('stores a change and reads it back', () => {
    const store: Record<string, string> = {}
    vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v } })
    resetAudioSettingsForTest()
    setAudioSettings({ muted: true })
    expect(getAudioSettings().muted).toBe(true)
    expect(JSON.parse(store['pg-audio']).muted).toBe(true)
    vi.unstubAllGlobals()
    resetAudioSettingsForTest()
  })
})

describe('haptics', () => {
  it('reduces every pattern to one pulse under reduced motion', () => {
    for (const id of Object.keys(HAPTIC_PATTERNS) as (keyof typeof HAPTIC_PATTERNS)[]) {
      expect(typeof patternFor(id, true)).toBe('number')
    }
    expect(patternFor('alert', false)).toEqual([60, 40, 60])
  })
  it('vibrates when the phone can, and not when haptics are off', () => {
    const vibrate = vi.fn()
    vi.stubGlobal('navigator', { vibrate })
    resetAudioSettingsForTest()
    haptic('impact')
    expect(vibrate).toHaveBeenCalledWith(80)
    vibrate.mockClear()
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ haptics: false }), setItem: () => {} })
    resetAudioSettingsForTest()
    haptic('impact')
    expect(vibrate).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
    resetAudioSettingsForTest()
  })
})

function fakeContext() {
  const node = () => ({ connect: (n: unknown) => n, start() {}, stop() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, gain: param(), frequency: param(), Q: { value: 0 }, detune: { value: 0 }, type: '', buffer: null as unknown })
  function param() { return { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} } }
  return {
    state: 'running',
    currentTime: 0,
    sampleRate: 8000,
    createOscillator: vi.fn(node),
    createGain: vi.fn(node),
    createBiquadFilter: vi.fn(node),
    createBufferSource: vi.fn(node),
    createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
  }
}

describe('engine', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { hidden: false })
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
    resetAudioSettingsForTest()
    resetEngineForTest()
    registerPack(sharedPack)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('plays a known cue and runs its oscillators', () => {
    const ctx = fakeContext()
    setEngineForTest(ctx as unknown as AudioContext, ctx.createGain() as unknown as GainNode)
    expect(playCue('shared', 'yourTurn')).toBe(true)
    expect(ctx.createOscillator).toHaveBeenCalled()
  })
  it('drops the same cue twice inside the throttle', () => {
    const ctx = fakeContext()
    setEngineForTest(ctx as unknown as AudioContext, ctx.createGain() as unknown as GainNode)
    expect(playCue('shared', 'tap')).toBe(true)
    expect(playCue('shared', 'tap')).toBe(false)
  })
  it('plays nothing when muted, hidden or unknown', () => {
    const ctx = fakeContext()
    setEngineForTest(ctx as unknown as AudioContext, ctx.createGain() as unknown as GainNode)
    expect(playCue('shared', 'nope')).toBe(false)
    vi.stubGlobal('document', { hidden: true })
    expect(playCue('shared', 'toggle')).toBe(false)
    vi.stubGlobal('document', { hidden: false })
    setAudioSettings({ muted: true })
    expect(playCue('shared', 'toggle')).toBe(false)
    expect(ctx.createOscillator).not.toHaveBeenCalled()
  })
  it('falls back to the shared pack for a game with no pack of its own', () => {
    const ctx = fakeContext()
    setEngineForTest(ctx as unknown as AudioContext, ctx.createGain() as unknown as GainNode)
    expect(playCue('fakeArtist', 'win')).toBe(true)
  })
  it('never lends a shared sound to a game with a pack of its own, loaded or still loading', () => {
    const ctx = fakeContext()
    setEngineForTest(ctx as unknown as AudioContext, ctx.createGain() as unknown as GainNode)
    registerPack({ id: 'mine', cues: { own: () => {} } })
    expect(playCue('mine', 'win')).toBe(false)
    expect(playCue('mine', 'own')).toBe(true)
    claimOwnPack('later')
    expect(playCue('later', 'win')).toBe(false)
  })
})

describe('a slider at 0 is off', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { hidden: false })
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
    resetAudioSettingsForTest()
    resetEngineForTest()
    registerPack(sharedPack)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('sound volume at 0 draws no cue at all', () => {
    const ctx = fakeContext()
    setEngineForTest(ctx as unknown as AudioContext, ctx.createGain() as unknown as GainNode)
    setAudioSettings({ sfx: 0 })
    expect(soundOff()).toBe(true)
    expect(canPlay()).toBe(false)
    expect(playCue('shared', 'yourTurn')).toBe(false)
    expect(ctx.createOscillator).not.toHaveBeenCalled()
    setAudioSettings({ sfx: 0.01 })
    expect(playCue('shared', 'yourTurn')).toBe(true)
  })

  it('a category at 0 draws nothing and takes no voice', () => {
    const ctx = fakeContext()
    setEngineForTest(ctx as unknown as AudioContext, ctx.createGain() as unknown as GainNode)
    const drawn = vi.fn()
    registerPack({ id: 'mix', cues: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`c${i}`, drawn])), categories: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`c${i}`, 'ui' as const])) })
    setAudioSettings({ ui: 0 })
    for (let i = 0; i < 12; i++) expect(playCue('mix', `c${i}`)).toBe(false)
    expect(drawn).not.toHaveBeenCalled()
    // the muted cues held no voices, so the cap still lets ten through once the slider is up
    setAudioSettings({ ui: 1 })
    expect(playCue('mix', 'c0')).toBe(true)
  })

  it('ambience at 0 stops the bed, and the slider coming up starts it again', () => {
    const ctx = fakeContext()
    const stop = vi.fn()
    const bed = vi.fn(() => stop)
    registerPack({ id: 'amb', cues: {}, ambience: { loop: bed } })
    setEngineForTest(ctx as unknown as AudioContext, ctx.createGain() as unknown as GainNode, ctx.createGain() as unknown as GainNode)
    expect(startAmbience('amb', 'loop')).toBe(true)
    expect(ambienceRunning('amb', 'loop')).toBe(true)
    setAudioSettings({ ambience: 0 })
    expect(stop).toHaveBeenCalledTimes(1)
    expect(ambienceRunning('amb', 'loop')).toBe(false)
    expect(ambienceOn('amb', 'loop')).toBe(true)
    setAudioSettings({ ambience: 0.5 })
    expect(bed).toHaveBeenCalledTimes(2)
    expect(ambienceRunning('amb', 'loop')).toBe(true)
  })

  it('a bed asked for at 0 waits unscheduled; a stopped one never comes back', () => {
    const ctx = fakeContext()
    const bed = vi.fn(() => () => {})
    registerPack({ id: 'amb', cues: {}, ambience: { loop: bed } })
    setEngineForTest(ctx as unknown as AudioContext, ctx.createGain() as unknown as GainNode, ctx.createGain() as unknown as GainNode)
    setAudioSettings({ ambience: 0 })
    expect(ambienceOff()).toBe(true)
    expect(startAmbience('amb', 'loop')).toBe(false)
    expect(bed).not.toHaveBeenCalled()
    setAudioSettings({ muted: true, ambience: 1 })
    expect(bed).not.toHaveBeenCalled()
    setAudioSettings({ muted: false })
    expect(bed).toHaveBeenCalledTimes(1)
    stopAmbience('amb', 'loop')
    setAudioSettings({ ambience: 0 })
    setAudioSettings({ ambience: 1 })
    expect(bed).toHaveBeenCalledTimes(1)
  })

  it('a 0 volume is kept as 0 when stored', () => {
    expect(parseSettings(JSON.stringify({ sfx: 0, ambience: 0, ui: 0 }))).toMatchObject({ sfx: 0, ambience: 0, ui: 0 })
  })
})
