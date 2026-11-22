import { afterEach, describe, expect, it } from 'vitest'
import { Synth } from '../synth'
import { peakVoices, recordSampleNotes, resetSamplerForTest } from '../sampler'
import type { LoggedNote } from '../sampler'
import { TEND_BANK } from '../banks/tend'
import { TEND, seeded } from './tendMusic'
import { FLOWS, HANG_NOTES, MUMI_NOTES, flowBar, flowBars, flowEnd, flowPlan, parseBar, playFlow } from './tendFlow'

// a fake audio context: nothing sounds, but every recorded note a song books is logged by the sampler
const param = () => ({
  value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
  cancelScheduledValues() {}, setTargetAtTime() {}, setValueCurveAtTime() {},
})
const node = (): Record<string, unknown> => ({ connect: (x: unknown) => x, disconnect() {}, gain: param(), frequency: param(), Q: param(), detune: param(), pan: param(), delayTime: param(), playbackRate: param() })
const source = () => () => ({ ...node(), start() {}, stop() {}, setPeriodicWave() {} })
const ctx = {
  currentTime: 0, sampleRate: 8000, createOscillator: source(), createBufferSource: source(), createGain: node,
  createBiquadFilter: node, createStereoPanner: node, createDelay: node, createPeriodicWave: () => ({}),
  createWaveShaper: node,
  createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
} as unknown as BaseAudioContext
const synth = () => { const out = node() as unknown as AudioNode; return new Synth(ctx, out, 1, 0, out, 0.22) }

const decoded = () => {
  for (const inst of Object.values(TEND_BANK.instruments)) for (const z of inst.zones) TEND.setBufferForTest(z.file, { duration: z.seconds + 0.02 } as AudioBuffer)
}
const logOf = (play: (s: Synth) => void): LoggedNote[] => {
  resetSamplerForTest()
  ;(TEND as unknown as { turns: Map<string, number> }).turns.clear() // round-robin takes start over, so two runs are comparable
  recordSampleNotes(true)
  play(synth())
  return recordSampleNotes(false)
}

describe('Tend flow songs', () => {
  afterEach(() => resetSamplerForTest())

  it('has unique names', () => {
    expect(new Set(FLOWS.map(f => f.name)).size).toBe(FLOWS.length)
  })
  for (const f of FLOWS) {
    it(`${f.name}: every melody bar fills the bar and stays on the scale`, () => {
      for (const [key, m] of Object.entries(f.mels)) {
        m.split('|').forEach((bar, i) => {
          const toks = parseBar(bar)
          expect(toks.reduce((n, x) => n + x[1], 0), `${key} bar ${i + 1}`).toBe(f.steps)
          for (const [d] of toks) if (d !== null) expect(f.scale[d], `${key} bar ${i + 1} degree ${d}`).toBeTypeOf('number')
        })
      }
    })
    it(`${f.name}: every section names real chords, patterns and melodies`, () => {
      for (const s of f.form) {
        for (const c of s.loop) expect(f.chords[c], c).toBeDefined()
        expect(f.arps[s.arp], s.arp).toBeDefined()
        if (s.arp2) expect(f.arps[s.arp2]).toBeDefined()
        if (s.mel) expect(f.mels[s.mel]).toBeDefined()
      }
      expect(f.chords[f.end]).toBeDefined()
    })
    it(`${f.name}: patterns only reach notes the chords have`, () => {
      const most = Math.min(...Object.values(f.chords).map(c => c.length))
      for (const p of Object.values(f.arps)) for (const i of p) if (i !== null) expect(i).toBeLessThan(most)
    })
    it(`${f.name}: a fixed-pitch handpan only plays its own notes`, () => {
      const set = f.inst === 'mumi' ? MUMI_NOTES : f.inst === 'hang' ? HANG_NOTES : null
      if (!set || f.lead) return
      const near = (m: number) => Math.min(...set.map(x => Math.abs(x - m)))
      for (const c of Object.values(f.chords)) for (const m of c) expect(near(m), `chord note ${m}`).toBe(0)
      for (const m of f.scale) expect(near(m), `scale note ${m}`).toBe(0)
    })
  }
  for (const f of FLOWS) {
    it(`${f.name}: booking bar by bar plays exactly the notes the whole song does`, () => {
      decoded()
      const whole = logOf(s => playFlow(s, f, seeded(5), 0))
      const barSec = (f.steps * 60) / f.bpm / f.per
      const bars = logOf(s => {
        const rng = seeded(5), plan = flowPlan(f)
        expect(plan).toHaveLength(flowBars(f))
        plan.forEach((p, i) => { expect(p.bar).toBe(i); expect(p.g).toBe(i * f.steps); flowBar(s, f, plan, i, rng, i * barSec) })
        flowEnd(s, f, rng, plan.length * barSec)
      })
      expect(whole.length).toBeGreaterThan(50)
      expect(bars).toEqual(whole)
    })
  }

  for (const name of ['blockwalk', 'aria-flow', 'lantern', 'tide', 'starfield']) {
    it(`${name}: stays within 18 recorded voices at once`, () => {
      decoded()
      const f = FLOWS.find(x => x.name === name)!
      const peak = peakVoices(logOf(s => playFlow(s, f, seeded(5), 0)))
      expect(peak, name).toBeLessThanOrEqual(18)
    })
  }
})
