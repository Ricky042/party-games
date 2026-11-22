// The Heat pack: it has every cue the race screens may play, each runs on the synth stand-ins and on the recordings
// within the sampler's voice cap, the music stays in E Mixolydian, and the trackside song follows the race on the beat.

import { afterEach, describe, expect, it } from 'vitest'
import { Synth } from '../synth'
import { MAX_SAMPLE_VOICES, peakVoices, recordSampleNotes, resetSamplerForTest } from '../sampler'
import { HEAT_CUES } from '../derive/heatCues'
import { HEAT_BANK } from '../banks/heat'
import heatPack, { HEAT } from './heat'
import { E_MIXO } from './heatKit'
import { BAR, TIERS, nextBar, planStretch, playEvent } from './heatBed'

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
const synth = (pitch = 0) => { const out = node() as unknown as AudioNode; return new Synth(ctx, out, 1, pitch, out, 0.22) }
const loadBank = () => {
  for (const inst of Object.values(HEAT_BANK.instruments)) for (const z of inst.zones) HEAT.setBufferForTest(z.file, { duration: z.seconds + 0.02 } as AudioBuffer)
}
const PITCHED = new Set(['guitar', 'brass', 'bell'])
/** Cues made only of synthesized engines, tyres, cards and switches: no recording to log. */
const SYNTH_ONLY = new Set(['tap', 'back', 'toggle', 'sheetOut', 'nope', 'cardUp', 'cardDown', 'botLevel', 'leave', 'botIn', 'botOut', 'draftOther', 'shiftUp', 'shiftDown', 'shiftHeat',
  'unlock', 'stall', 'otherLocked', 'roundStart', 'heatIn', 'engineEmpty', 'accelerate', 'slipNo', 'draw', 'rev', 'pass', 'brake', 'flipPast', 'flipTurn', 'cornerClean', 'corner',
  'heatPay', 'heatDrain', 'stressIn', 'gearDrop', 'toLobby'])

describe('the Heat pack', () => {
  afterEach(() => { resetSamplerForTest() })

  it('has every cue in the contract, each in a lab group, and the ones the sound rows play', () => {
    for (const c of HEAT_CUES) expect(heatPack.cues[c], c).toBeTypeOf('function')
    const grouped = new Set(heatPack.groups!.flatMap(g => g.cues))
    for (const c of HEAT_CUES) expect(grouped.has(c), c).toBe(true)
    expect(Object.keys(heatPack.ambience ?? {})).toEqual(['trackside'])
    expect(heatPack.cues.toggle).toBeTypeOf('function')
    expect(heatPack.cues.yourTurn).toBeTypeOf('function')
    expect(new Set(HEAT_CUES).size).toBe(HEAT_CUES.length)
  })

  it('plays every cue on the stand-ins before the bank has decoded', () => {
    for (const c of HEAT_CUES) {
      started = 0
      heatPack.cues[c](synth(), {})
      expect(started, c).toBeGreaterThan(0)
    }
  })

  it('plays the recordings once the bank is in, under the voice cap', () => {
    loadBank()
    for (const c of HEAT_CUES) {
      recordSampleNotes(true)
      started = 0
      heatPack.cues[c](synth(), {})
      const log = recordSampleNotes(false)
      if (SYNTH_ONLY.has(c)) expect(started, c).toBeGreaterThan(0)
      else expect(log.length, c).toBeGreaterThan(0)
      expect(peakVoices(log), c).toBeLessThanOrEqual(MAX_SAMPLE_VOICES)
    }
  })

  it('keeps every guitar, brass and bell note in E Mixolydian', () => {
    loadBank()
    recordSampleNotes(true)
    for (const c of HEAT_CUES) heatPack.cues[c](synth(), {})
    const log = recordSampleNotes(false).filter(n => PITCHED.has(n.name))
    expect(log.length).toBeGreaterThan(50)
    for (const n of log) expect(E_MIXO.has(((Math.round(n.midi) % 12) + 12) % 12), `${n.name} ${n.midi}`).toBe(true)
  })

  it('keeps the drums at their own pitch whatever the cue is pitched to', () => {
    loadBank()
    recordSampleNotes(true)
    heatPack.cues.lockIn(synth(5), {})
    const kick = recordSampleNotes(false).find(n => n.name === 'kick')!
    expect(kick.midi + 5).toBe(36)
  })
})

describe('the trackside song', () => {
  afterEach(() => { resetSamplerForTest() })

  const parts = (t: 0 | 1 | 2 | 3, secs = 300, entering = true) => planStretch(t, secs, entering).map(e => e.part)

  it('lays its bars end to end on the beat, one bar apart', () => {
    for (const t of [0, 1, 2, 3] as const) {
      const plan = planStretch(t, 120)
      expect(plan.length).toBe(Math.ceil(120 / BAR))
      plan.forEach((e, i) => expect(e.at).toBeCloseTo(i * BAR, 6))
    }
    expect(nextBar(10, 10)).toBe(10)
    expect(nextBar(10, 10.01)).toBeCloseTo(10 + BAR, 6)
  })

  it('follows the race: intro in the lobby, groove and riff while racing, drive on the final lap, outro at the flag', () => {
    expect(new Set(parts(0))).toEqual(new Set(['intro', 'break']))
    expect(new Set(parts(1))).toEqual(new Set(['groove', 'riff', 'break']))
    expect(parts(2).filter(p => p === 'drive').length).toBeGreaterThan(parts(2).length * 0.8)
    expect(parts(3).slice(0, 2)).toEqual(['outro', 'tacet'])
    expect(parts(3, 300, false)).not.toContain('outro')
    expect(TIERS[0].level).toBeLessThan(TIERS[1].level)
    expect(TIERS[1].level).toBeLessThan(TIERS[2].level)
  })

  it('takes breathers while racing, and fewer on the final lap', () => {
    const share = (t: 1 | 2) => parts(t, 600).filter(p => p === 'break').length / parts(t, 600).length
    expect(share(1)).toBeGreaterThan(0.1)
    expect(share(2)).toBeLessThan(share(1) / 2)
    expect(share(2)).toBeGreaterThan(0)
  })

  it('plays guitar, kick, snare and crash as the bed, in E Mixolydian, under the cap', () => {
    loadBank()
    const s = synth()
    s.tag = 'bed'
    recordSampleNotes(true)
    for (const t of [0, 1, 2, 3] as const) planStretch(t, 200).forEach(e => playEvent(s, e, t * 200 + e.at))
    const log = recordSampleNotes(false)
    expect(new Set(log.map(n => n.name))).toEqual(new Set(['guitar', 'kick', 'snare', 'crash']))
    expect(log.every(n => n.bed)).toBe(true)
    for (const n of log.filter(n => n.name === 'guitar')) expect(E_MIXO.has(((Math.round(n.midi) % 12) + 12) % 12), `${n.midi}`).toBe(true)
    // the song leaves at least a third of the voices free for the cues over it
    expect(peakVoices(log)).toBeLessThanOrEqual(MAX_SAMPLE_VOICES * 2 / 3)
  })

  it('never books applause', () => {
    expect(HEAT_BANK.instruments).not.toHaveProperty('crowd')
  })
})
