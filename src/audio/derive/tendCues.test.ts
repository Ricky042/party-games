import { afterEach, describe, expect, it } from 'vitest'
import tendPack, { pent } from '../packs/tend'
import { TEND } from '../packs/tendMusic'
import { TEND_ALL_CUES, TEND_SCORE_CUES } from './tendCues'
import { TEND_BANK } from '../banks/tend'
import { Synth } from '../synth'
import { peakVoices, recordSampleNotes, resetSamplerForTest } from '../sampler'

const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {}, setValueCurveAtTime() {} })
const node = (): Record<string, unknown> => ({ connect: (x: unknown) => x, disconnect() {}, start() {}, stop() {}, gain: param(), frequency: param(), Q: param(), detune: param(), pan: param(), delayTime: param(), playbackRate: param(), setPeriodicWave() {} })
const buffer = (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) })
const makeSynth = () => {
  const ctx = { currentTime: 0, sampleRate: 8000, createOscillator: node, createGain: node, createBiquadFilter: node, createBufferSource: node, createBuffer: buffer, createStereoPanner: node, createWaveShaper: node, createDelay: node, createPeriodicWave: () => ({}), decodeAudioData: async () => { throw new Error('no files in tests') } } as unknown as BaseAudioContext
  const out = node() as unknown as AudioNode
  return new Synth(ctx, out, 1, 0, out, 0.22)
}
const decodeAll = () => {
  for (const inst of Object.values(TEND_BANK.instruments)) for (const z of inst.zones) TEND.setBufferForTest(z.file, { duration: z.seconds + 0.02 } as AudioBuffer)
}
const PENT = new Set([0, 2, 4, 7, 9])
const HANG = new Set([57, 62, 64, 67, 69, 72, 74])

describe('the Tend pack', () => {
  afterEach(() => { resetSamplerForTest() })

  it('has every cue and gives each a category; the scores are its scenes', () => {
    expect(TEND_ALL_CUES.filter(n => !tendPack.cues[n])).toEqual([])
    expect(Object.keys(tendPack.cues).filter(n => !tendPack.categories?.[n])).toEqual([])
    expect(tendPack.scenes).toEqual([...TEND_SCORE_CUES])
  })

  it('steps through the pentatonic', () => {
    expect([0, 1, 2, 3, 4, 5].map(i => pent(i, 60))).toEqual([60, 62, 64, 67, 69, 72])
    expect(pent(-1, 60)).toBe(57)
  })

  it('runs every cue on a stand-in context without throwing', () => {
    const failed: string[] = []
    for (const [name, fn] of Object.entries(tendPack.cues)) {
      try { fn(makeSynth(), {}); fn(makeSynth(), { gain: 0.5, pitch: 3 }) } catch (e) { failed.push(name + ': ' + String(e)) }
    }
    expect(failed).toEqual([])
  })

  it('plays only C pentatonic, hang notes unshifted, at most six voices a cue, and never the rhodes or the mumi', () => {
    decodeAll()
    const bad: string[] = []
    for (const [name, fn] of Object.entries(tendPack.cues)) {
      resetSamplerForTest()
      recordSampleNotes(true)
      fn(makeSynth(), {})
      const log = recordSampleNotes(false)
      if (!log.length) bad.push(name + ': no recorded notes')
      for (const n of log) {
        if (!PENT.has(((n.midi % 12) + 12) % 12)) bad.push(`${name}: ${n.name} ${n.midi} out of key`)
        if (n.name === 'rhodes' || n.name === 'mumi') bad.push(`${name}: plays ${n.name}`)
        if (n.name === 'hang' && !HANG.has(n.midi)) bad.push(`${name}: hang ${n.midi} is not a real note`)
      }
      if (peakVoices(log) > 6) bad.push(`${name}: ${peakVoices(log)} voices`)
    }
    expect(bad).toEqual([])
  })

  it('quotes the opening tune E5 D5 C5 in results, on the piano', () => {
    decodeAll()
    recordSampleNotes(true)
    tendPack.cues.results(makeSynth(), {})
    const log = recordSampleNotes(false).filter(n => n.name === 'piano').sort((a, b) => a.start - b.start)
    expect(log.slice(0, 3).map(n => n.midi)).toEqual([76, 74, 72])
  })
})
