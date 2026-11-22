// War of Light's recorded cues, played on a fake context with every instrument "decoded": each stays inside its voice
// budget, and the commanders' calls are all different.

import { afterEach, describe, expect, it } from 'vitest'
import { Synth } from '../synth'
import { peakVoices, recordSampleNotes, resetSamplerForTest } from '../sampler'
import { DC_WOL_BANK } from '../banks/dcWol'
import { WOL } from './dcWolKit'
import { DC_WOL_SAMPLED } from './dcWol'
import { LANTERN_EVENTS, SECTION, lanternEvent, lanternSection, pickEvent } from './dcWolBed'
import { resetRunForTest } from './dcWolTable'

const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} })
const node = (): Record<string, unknown> => ({ connect: (x: unknown) => x, start() {}, stop() {}, gain: param(), frequency: param(), Q: { value: 0 }, detune: param(), pan: { value: 0 }, delayTime: param(), playbackRate: param(), setPeriodicWave() {} })
const ctx = {
  currentTime: 0, sampleRate: 8000, createOscillator: node, createGain: node, createBiquadFilter: node, createBufferSource: node,
  createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }), createStereoPanner: node, createDelay: node, createPeriodicWave: () => ({}),
} as unknown as BaseAudioContext
const synth = (pitch = 0) => { const out = node() as unknown as AudioNode; return new Synth(ctx, out, 1, pitch, out, 0.22) }

for (const inst of Object.values(DC_WOL_BANK.instruments)) for (const z of inst.zones) WOL.setBufferForTest(z.file, { duration: z.seconds } as AudioBuffer)

const play = (name: string, pitch = 0) => {
  resetSamplerForTest()
  recordSampleNotes(true)
  DC_WOL_SAMPLED[name](synth(pitch), {})
  return recordSampleNotes(false)
}
const calls = Object.keys(DC_WOL_SAMPLED).filter(k => k.startsWith('commander:'))

describe('War of Light on recorded instruments', () => {
  afterEach(() => resetSamplerForTest())

  it('has the twelve commander calls', () => expect(calls).toHaveLength(12))

  it('keeps each commander call to 18 voices at once, at any pitch', () => {
    const over = calls.map(c => [c, peakVoices(play(c)), peakVoices(play(c, 3))] as const).filter(([, a, b]) => a > 18 || b > 18)
    expect(over).toEqual([])
  })

  it('gives every commander a call of its own', () => {
    const sig = (c: string) => play(c).map(x => `${x.name}${Math.round(x.midi)}@${x.start.toFixed(2)}`).join(' ')
    const sigs = calls.map(sig)
    expect(new Set(sigs).size).toBe(calls.length)
  })
})

describe('War of Light\'s Super-Villains and attacks', () => {
  afterEach(() => resetSamplerForTest())
  const scores = Object.keys(DC_WOL_SAMPLED).filter(k => /^(villain|defeat):wlSv/.test(k))

  it('has an arrival and a defeat for each of the ten', () => expect(scores).toHaveLength(20))

  it('keeps each score to 20 voices at once, and each attack to 14', () => {
    const peak = (c: string) => Math.max(peakVoices(play(c)), peakVoices(play(c, 3)))
    expect(scores.filter(c => peak(c) > 20).map(c => [c, peak(c)])).toEqual([])
    expect(['incoming@wol', 'hitYou@wol', 'clang@wol'].filter(c => peak(c) > 14).map(c => [c, peak(c)])).toEqual([])
  })
})

describe('War of Light\'s lantern bed', () => {
  afterEach(() => resetSamplerForTest())
  const bed = () => { const s = synth(); s.tag = 'bed'; return s }

  it('keeps two overlapping sections to 10 voices, and each event to 12', () => {
    resetSamplerForTest()
    recordSampleNotes(true)
    const s = bed()
    lanternSection(s, 0, 0)
    lanternSection(s, 1, SECTION)
    expect(peakVoices(recordSampleNotes(false))).toBeLessThanOrEqual(10)
    for (const kind of LANTERN_EVENTS) for (const r of [0.1, 0.5, 0.9]) {
      resetSamplerForTest()
      recordSampleNotes(true)
      lanternEvent(bed(), bed(), kind, 0, r)
      // a far ring is the whole ring cue, quieter; the bed's voices are the first a cue takes back
      expect(peakVoices(recordSampleNotes(false)), kind).toBeLessThanOrEqual(kind === 'ring' ? 24 : 12)
    }
  })

  it('picks every kind of event', () => {
    const seen = new Set(Array.from({ length: 100 }, (_, i) => pickEvent(i / 100)))
    expect([...seen].sort()).toEqual([...LANTERN_EVENTS].sort())
  })
})

describe('War of Light\'s small sounds', () => {
  afterEach(() => { resetSamplerForTest(); resetRunForTest() })
  const at = (t: number) => { (ctx as { currentTime: number }).currentTime = t }
  const midis = (name: string, pitch = 0) => play(name, pitch).map(x => Math.round(x.midi))
  /** the run's note: the highest note that is not the glock's octave above it */
  const runNote = (name: string) => Math.max(...play(name).filter(x => x.name !== 'glock').map(x => Math.round(x.midi)))

  it('cards landing close together climb one G Lydian run, and a pause starts it again', () => {
    const tops: number[] = []
    ;['zap@wol', 'klik@wol', 'cardLand@wol', 'wham@wol'].forEach((c, i) => { at(i * 0.3); tops.push(runNote(c)) })
    at(5)
    const again = runNote('zap@wol')
    at(0)
    expect(tops.slice(1).every((m, i) => m > tops[i])).toBe(true)
    expect(again).toBe(tops[0])
  })

  it('a power amount stays in G Lydian at every size', () => {
    const lyd = new Set([0, 2, 4, 6, 7, 9, 11])
    for (let p = 0; p <= 8; p++) expect(midis('powerLand@wol', p).every(m => lyd.has((((m + p) - 55) % 12 + 12) % 12))).toBe(true)
  })
})
