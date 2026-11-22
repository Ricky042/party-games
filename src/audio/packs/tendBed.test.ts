import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Synth } from '../synth'
import { recordSampleNotes, resetSamplerForTest } from '../sampler'
import { TEND_BANK } from '../banks/tend'
import { TEND } from './tendMusic'
import { FLOWS } from './tendFlow'
import { resetAudioSettingsForTest, setAudioSettings } from '../settings'
import {
  FADE_OUT, FIRST_MAX, FIRST_MIN, HOME_SEC, REST_MAX, REST_MIN, ROTATION, TEND_AMBIENCE, duckBed, pickSong, poolFor, setValleyTime,
} from './tendBed'

const gains: { value: number; ramps: number[] }[] = []
const param = () => ({
  value: 1, setValueAtTime() {}, linearRampToValueAtTime(v: number) { (this as unknown as { ramps: number[] }).ramps.push(v) }, exponentialRampToValueAtTime() {},
  cancelScheduledValues() {}, setTargetAtTime() {}, setValueCurveAtTime() {}, ramps: [] as number[],
})
let disconnects = 0
const node = (): Record<string, unknown> => ({ connect: (x: unknown) => x, disconnect() { disconnects++ }, gain: param(), frequency: param(), Q: param(), detune: param(), pan: param(), delayTime: param(), playbackRate: param() })
const gainNode = () => { const n = node(); gains.push(n.gain as never); return n }
const source = () => () => ({ ...node(), start() {}, stop() {}, setPeriodicWave() {} })
const ctx = {
  currentTime: 0, sampleRate: 8000, createOscillator: source(), createBufferSource: source(), createGain: gainNode,
  createBiquadFilter: node, createStereoPanner: node, createDelay: node, createPeriodicWave: () => ({}),
  createWaveShaper: node,
  createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
} as unknown as BaseAudioContext & { currentTime: number }
const synth = () => { const out = node() as unknown as AudioNode; return new Synth(ctx, out, 1, 0, out, 0.22) }
const decoded = () => { for (const inst of Object.values(TEND_BANK.instruments)) for (const z of inst.zones) TEND.setBufferForTest(z.file, { duration: z.seconds + 0.02 } as AudioBuffer) }

/** Run the clock `sec` seconds in timer steps, returning each song's start (the bar-0 booking) as a note log marker. */
function run(sec: number) {
  const steps = Math.round(sec / 0.5)
  for (let i = 0; i < steps; i++) { ctx.currentTime += 0.5; vi.advanceTimersByTime(500) }
}

describe('Tend valley bed', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('document', { hidden: false })
    ctx.currentTime = 0
    gains.length = 0; disconnects = 0
    resetAudioSettingsForTest()
    resetSamplerForTest()
    decoded()
    setValleyTime(0, false)
  })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); resetSamplerForTest() })

  it('poolFor follows the seasons', () => {
    expect(poolFor(0, false)).toEqual(['blockwalk', 'aria-flow'])
    for (const r of [1, 5]) expect(poolFor(r, false)).toEqual(['blockwalk', 'aria-flow'])
    for (const r of [6, 9]) expect(poolFor(r, false)).toEqual(['aria-flow', 'lantern', 'blockwalk'])
    for (const r of [10, 13]) expect(poolFor(r, false)).toEqual(['tide', 'starfield', 'lantern'])
    expect(poolFor(13, true)).toEqual(['starfield', 'tide'])
  })

  it('the rotation leaves out current and mumi-flow, and every song exists', () => {
    expect(ROTATION).not.toContain('current')
    expect(ROTATION).not.toContain('mumi-flow')
    for (const n of ROTATION) expect(FLOWS.some(f => f.name === n)).toBe(true)
    for (const r of [0, 3, 7, 11]) for (const n of poolFor(r, false)) expect(ROTATION).toContain(n)
  })

  it('pickSong never repeats the last song', () => {
    let last: string | null = null
    for (let i = 0; i < 1000; i++) {
      const pool = poolFor(i % 14, i % 50 === 0)
      const n = pickSong(pool, last, Math.random)
      expect(n).not.toBe(last)
      expect(ROTATION).toContain(n)
      last = n
    }
    // a one-song pool that is the last falls back to the whole rotation
    expect(pickSong(['tide'], 'tide', Math.random)).not.toBe('tide')
  })

  const noteCount = () => recordSampleNotes(false).length
  it('the first song is blockwalk, after 5 to 8 seconds', () => {
    recordSampleNotes(true)
    const stop = TEND_AMBIENCE.valley(synth())
    run(FIRST_MIN - 1)
    expect(recordSampleNotes(false).length).toBe(0)
    recordSampleNotes(true)
    run(FIRST_MAX - FIRST_MIN + 1.5)
    const log = recordSampleNotes(false)
    expect(log.length).toBeGreaterThan(0)
    // blockwalk is the only song with a piano tune and a 72 bpm hand pan roll: its bar is 3.33 s, so the first roll notes are all aria
    expect(log.some(n => n.name === 'aria')).toBe(true)
    expect(log.every(n => n.bed)).toBe(true)
    stop()
  })

  it('every rest is 45 to 90 s after the home chord', () => {
    const stop = TEND_AMBIENCE['song:tide'](synth())
    // the times notes are booked; a gap over 20 s separates songs (the last booking of a song is its home chord)
    const booked: number[] = []
    for (let i = 0; i < 2400; i++) {
      ctx.currentTime += 0.5
      recordSampleNotes(true)
      vi.advanceTimersByTime(500)
      if (noteCount() > 0) booked.push(ctx.currentTime)
    }
    stop()
    const gaps = booked.slice(1).map((t, i) => t - booked[i]).filter(g => g > 20)
    expect(gaps.length).toBeGreaterThanOrEqual(3)
    for (const g of gaps) {
      // the home chord is booked AHEAD before it sounds, then rings HOME_SEC, then the rest; allow the booking window and timer steps
      expect(g).toBeGreaterThanOrEqual(HOME_SEC + REST_MIN - 2.5)
      expect(g).toBeLessThanOrEqual(HOME_SEC + REST_MAX + 3.5)
    }
  })

  it('books nothing while hidden, muted or at ambience volume 0', () => {
    const stop = TEND_AMBIENCE['song:blockwalk'](synth())
    vi.stubGlobal('document', { hidden: true })
    recordSampleNotes(true)
    run(30)
    expect(noteCount()).toBe(0)
    vi.stubGlobal('document', { hidden: false })
    setAudioSettings({ muted: true })
    recordSampleNotes(true)
    run(10)
    expect(noteCount()).toBe(0)
    setAudioSettings({ muted: false, ambience: 0 })
    recordSampleNotes(true)
    run(10)
    expect(noteCount()).toBe(0)
    setAudioSettings({ ambience: 0.4 })
    recordSampleNotes(true)
    run(5)
    expect(noteCount()).toBeGreaterThan(0)
    stop()
  })

  it('stop ramps the gains to 0, disconnects, and clears the timer', () => {
    const stop = TEND_AMBIENCE.valley(synth())
    const mine = gains.slice()
    expect(mine.length).toBeGreaterThanOrEqual(2)
    expect(vi.getTimerCount()).toBe(1)
    stop()
    expect(vi.getTimerCount()).toBe(1)   // only the disconnect timeout is left
    for (const g of mine.slice(0, 2)) expect(g.ramps[g.ramps.length - 1]).toBe(0)
    const before = disconnects
    vi.advanceTimersByTime((FADE_OUT + 0.3) * 1000)
    expect(disconnects).toBeGreaterThan(before)
    expect(vi.getTimerCount()).toBe(0)
    recordSampleNotes(true)
    run(30)
    expect(noteCount()).toBe(0)
  })

  it('duckBed ramps the live bed and does nothing without one', () => {
    expect(() => duckBed(0.3, 1)).not.toThrow()
    const stop = TEND_AMBIENCE.valley(synth())
    duckBed(0.3, 1)
    const [dry, wet] = gains.slice(0, 2)
    expect(dry.ramps[dry.ramps.length - 1]).toBe(0.3)
    expect(wet.ramps[wet.ramps.length - 1]).toBe(0.3)
    stop()
    expect(() => duckBed(1, 1)).not.toThrow()
  })

  it('declares valley and one song bed per flow', () => {
    expect(Object.keys(TEND_AMBIENCE)).toEqual(['valley', ...FLOWS.map(f => `song:${f.name}`)])
  })
})
