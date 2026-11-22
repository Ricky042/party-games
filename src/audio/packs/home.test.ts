// The Home pack: it has every cue the app's screens may play, each runs on the synth stand-ins and on the recordings
// within the sampler's voice cap, the code boxes climb, and the lamplight bed stays in F major and light.

import { afterEach, describe, expect, it } from 'vitest'
import { Synth } from '../synth'
import { MAX_SAMPLE_VOICES, peakVoices, recordSampleNotes, resetSamplerForTest } from '../sampler'
import { HOME_CUES, codeKeyPitch } from '../derive/homeCues'
import { HOME_BANK } from '../banks/home'
import homePack, { HOME } from './home'
import { ROUND, SONG_BARS, playBar, playEnd, seeded } from './homeBed'

let started = 0
const param = () => ({
  value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
  cancelScheduledValues() {}, setTargetAtTime() {}, setValueCurveAtTime() {},
})
const node = (): Record<string, unknown> => ({ connect: (x: unknown) => x, disconnect() {}, gain: param(), frequency: param(), Q: param(), detune: param(), pan: param(), delayTime: param(), playbackRate: param() })
const source = () => () => ({ ...node(), type: 'sine', start() { started++ }, stop() {}, setPeriodicWave() {} })
const ctx = {
  currentTime: 0, sampleRate: 8000, createOscillator: source(), createBufferSource: source(), createGain: node,
  createBiquadFilter: node, createStereoPanner: node, createDelay: node, createPeriodicWave: () => ({}),
  createWaveShaper: node, createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len), duration: len / 8000 }),
  decodeAudioData: () => new Promise(() => {}),
} as unknown as BaseAudioContext
const synth = (pitch = 0) => { const out = node() as unknown as AudioNode; return new Synth(ctx, out, 1, pitch, out, 0.3) }
const loadBank = () => {
  for (const inst of Object.values(HOME_BANK.instruments)) for (const z of inst.zones) HOME.setBufferForTest(z.file, { duration: z.seconds + 0.02 } as AudioBuffer)
}
const F_MAJOR = new Set([5, 7, 9, 10, 0, 2, 4])

describe('the Home pack', () => {
  afterEach(() => { resetSamplerForTest() })

  it('has every cue in the contract, each in a lab group', () => {
    for (const c of HOME_CUES) expect(homePack.cues[c], c).toBeTypeOf('function')
    const grouped = new Set(homePack.groups!.flatMap(g => g.cues))
    for (const c of HOME_CUES) expect(grouped.has(c), c).toBe(true)
    expect(Object.keys(homePack.ambience ?? {})).toEqual(['lamplight'])
  })

  it('plays every cue on the stand-ins before the bank has decoded', () => {
    for (const c of HOME_CUES) {
      started = 0
      homePack.cues[c](synth(), {})
      expect(started, c).toBeGreaterThan(0)
    }
  })

  it('plays every cue from the recordings once the bank is in, under the voice cap', () => {
    loadBank()
    for (const c of HOME_CUES) {
      recordSampleNotes(true)
      homePack.cues[c](synth(), {})
      const log = recordSampleNotes(false)
      expect(log.length, c).toBeGreaterThan(0)
      expect(peakVoices(log), c).toBeLessThanOrEqual(MAX_SAMPLE_VOICES)
    }
  })

  it('keeps the taps at their own pitch while the code keys climb the pentatonic', () => {
    expect([0, 1, 2, 3, 4, 5].map(codeKeyPitch)).toEqual([0, 2, 4, 7, 9, 12])
    expect(codeKeyPitch(9)).toBe(12)
    loadBank()
    recordSampleNotes(true)
    homePack.cues.codeKey(synth(7), {})
    const log = recordSampleNotes(false)
    // the log holds the asked note; the cue's pitch (7) is added as it plays: the wood cancels it, the celesta keeps it
    expect(log.find(n => n.name === 'claves')!.midi + 7).toBe(75)
    expect(log.find(n => n.name === 'celesta')!.midi + 7).toBe(77 + 7)
  })

  it('stays in F major and light through a whole song of the lamplight bed', () => {
    loadBank()
    const rng = seeded(42)
    recordSampleNotes(true)
    const s = synth()
    s.tag = 'bed'
    for (let b = 0; b < SONG_BARS; b++) playBar(s, b, rng, b * 3.2)
    playEnd(s, SONG_BARS * 3.2)
    const log = recordSampleNotes(false)
    expect(ROUND).toHaveLength(8)
    const pitched = log.filter(n => n.name === 'vibes' || n.name === 'bass' || n.name === 'celesta')
    expect(pitched.length).toBeGreaterThan(SONG_BARS * 4)
    for (const n of pitched) expect(F_MAJOR.has(((n.midi % 12) + 12) % 12), `${n.name} ${n.midi}`).toBe(true)
    expect(peakVoices(log)).toBeLessThanOrEqual(14)
    expect(log.every(n => n.bed)).toBe(true)
  })
})
