import { beforeEach, describe, expect, it } from 'vitest'
import type { BankManifest, Zone } from './bank'
import { MAX_SAMPLE_VOICES, SampleBank, chordOf, line, note, pickZone, resetSamplerForTest, setSampleFetcher } from './sampler'
import { Synth } from './synth'

const calls: string[] = []
const param = (name = '') => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() { calls.push('cancel ' + name) }, exponentialRampToValueAtTime() {} })
const node = (): Record<string, unknown> => ({ connect: (x: unknown) => x, start() {}, stop() {}, setPeriodicWave() {}, gain: param('gain'), frequency: param(), Q: { value: 0 }, detune: param(), pan: { value: 0 }, delayTime: param() })
const sources: Record<string, unknown>[] = []
const ctx = {
  currentTime: 0, sampleRate: 8000,
  createOscillator: () => { calls.push('osc'); return node() },
  createGain: node, createBiquadFilter: node, createStereoPanner: node, createDelay: node, createPeriodicWave: () => ({}),
  createBufferSource: () => { const n = { ...node(), playbackRate: param(), loop: false, loopStart: 0, loopEnd: 0, buffer: null }; sources.push(n); return n },
  createBuffer: (_c: number, len: number) => ({ synth: true, getChannelData: () => new Float32Array(len) }),
  decodeAudioData: async (b: ArrayBuffer) => ({ duration: b.byteLength / 1000 }),
} as unknown as BaseAudioContext
const synth = (pitch = 0) => { const out = node() as unknown as AudioNode; return new Synth(ctx, out, 1, pitch, out, 0.25) }

const z = (file: string, root: number, lo: number, hi: number, extra: Partial<Zone> = {}): Zone => ({ file, root, lo, hi, seconds: 2.5, ...extra })
const MANIFEST: BankManifest = {
  id: 'test', base: '/audio/test/', credits: ['test'],
  instruments: {
    violins: { kind: 'sustain', fallback: 'ensemble', core: true, zones: [z('v55.m4a', 55, 53, 56, { loop: [1, 2] }), z('v58.m4a', 58.1, 57, 60, { loop: [1, 2] })] },
    harp: { kind: 'oneshot', fallback: 'string', zones: [z('h60a.m4a', 60, 58, 62, { rr: 1 }), z('h60b.m4a', 60.02, 58, 62, { rr: 2 })] },
  },
}

beforeEach(() => { calls.length = 0; sources.length = 0; resetSamplerForTest() })

describe('pickZone', () => {
  const zones = MANIFEST.instruments.violins.zones
  it('takes the zone whose range holds the note, and the nearest one outside every range', () => {
    expect(pickZone(zones, 54)?.file).toBe('v55.m4a')
    expect(pickZone(zones, 59)?.file).toBe('v58.m4a')
    expect(pickZone(zones, 40)?.file).toBe('v55.m4a')
    expect(pickZone(zones, 90)?.file).toBe('v58.m4a')
    expect(pickZone([], 60)).toBeUndefined()
  })
  it('rotates between round-robin takes of one note', () => {
    const h = MANIFEST.instruments.harp.zones
    expect([0, 1, 2, 3].map(t => pickZone(h, 60, t)?.file)).toEqual(['h60a.m4a', 'h60b.m4a', 'h60a.m4a', 'h60b.m4a'])
  })
})

describe('the sampler', () => {
  it('plays a synthesized stand-in until the instrument has loaded, and asks for it the first time', async () => {
    const asked: string[] = []
    setSampleFetcher(async url => { asked.push(url); return new ArrayBuffer(3000) })
    const bank = new SampleBank(MANIFEST)
    note(synth(), bank, 'violins', 55, { dur: 2 })
    expect(sources).toHaveLength(0)
    expect(calls.filter(c => c === 'osc').length).toBeGreaterThan(0)
    expect(asked).toEqual(['/audio/test/v55.m4a', '/audio/test/v58.m4a'])
    await bank.load(ctx, ['violins'])
    expect(bank.ready('violins')).toBe(true)
    expect(bank.ready('harp')).toBe(false)
    note(synth(), bank, 'violins', 57, { dur: 2 })
    expect(sources).toHaveLength(1)
  })
  it('shifts pitch by playbackRate from the measured root, including the cue\'s pitch option', () => {
    const bank = new SampleBank(MANIFEST)
    bank.setBufferForTest('v58.m4a', { duration: 2.5 } as AudioBuffer)
    note(synth(1), bank, 'violins', 58.1)
    const rate = (sources[0].playbackRate as { value: number }).value
    expect(rate).toBeCloseTo(Math.pow(2, 1 / 12))
  })
  it('loops a held note past its recording, and never loops a one-shot', () => {
    const bank = new SampleBank(MANIFEST)
    bank.setBufferForTest('v55.m4a', { duration: 2.5 } as AudioBuffer)
    bank.setBufferForTest('h60a.m4a', { duration: 2 } as AudioBuffer)
    note(synth(), bank, 'violins', 55, { dur: 6 })
    note(synth(), bank, 'harp', 60, { dur: 6 })
    expect(sources[0]).toMatchObject({ loop: true, loopStart: 1, loopEnd: 2 })
    expect(sources[1].loop).toBe(false)
  })
  it('skips the encoder padding at the start and shifts the loop by it', () => {
    const bank = new SampleBank(MANIFEST)
    bank.setBufferForTest('v55.m4a', { duration: 2.53 } as AudioBuffer)
    note(synth(), bank, 'violins', 55, { dur: 6 })
    expect(sources[0].loopStart).toBeCloseTo(1.03)
    expect(sources[0].loopEnd).toBeCloseTo(2.03)
  })
  it('a failed download leaves the stand-in playing', async () => {
    setSampleFetcher(async () => { throw new Error('offline') })
    const bank = new SampleBank(MANIFEST)
    await bank.load(ctx)
    note(synth(), bank, 'harp', 60)
    expect(sources.filter(n => !(n.buffer as { synth?: boolean } | null)?.synth)).toHaveLength(0)
    expect(bank.core()).toEqual(['violins'])
  })
  it(`keeps at most ${MAX_SAMPLE_VOICES} sample voices, fading the oldest`, () => {
    const bank = new SampleBank(MANIFEST)
    bank.setBufferForTest('v55.m4a', { duration: 2.5 } as AudioBuffer)
    for (let i = 0; i < MAX_SAMPLE_VOICES + 3; i++) note(synth(), bank, 'violins', 55, { dur: 3 })
    expect(calls.filter(c => c === 'cancel gain')).toHaveLength(3)
  })
  it('counts only the voices that overlap in time, so a long cue keeps its own early notes', () => {
    const bank = new SampleBank(MANIFEST)
    bank.setBufferForTest('v55.m4a', { duration: 2.5 } as AudioBuffer)
    // 40 short notes booked one after another: never more than one sounds at once
    for (let i = 0; i < 40; i++) note(synth(), bank, 'violins', 55, { at: i * 0.2, dur: 0.1, release: 0.02 })
    expect(calls.filter(c => c === 'cancel gain')).toHaveLength(0)
  })
  it('chords and legato lines play every note, and rests play nothing', () => {
    const bank = new SampleBank(MANIFEST)
    bank.setBufferForTest('v55.m4a', { duration: 2.5 } as AudioBuffer)
    bank.setBufferForTest('v58.m4a', { duration: 2.5 } as AudioBuffer)
    chordOf(synth(), bank, 'violins', [55, 59, 62])
    line(synth(), bank, 'violins', [[55, 1], [null, 1], [57, 2], [59, 1]])
    expect(sources).toHaveLength(6)
  })
  it('an unknown instrument is silent', () => {
    note(synth(), new SampleBank(MANIFEST), 'kazoo', 60)
    expect(sources).toHaveLength(0)
    expect(calls).toHaveLength(0)
  })
})
