// The Heat pack: it has every cue the race screens may play, each runs on the synth stand-ins and on the recordings
// within the sampler's voice cap, the music stays in E Mixolydian, and the trackside bed gets busier toward the flag.

import { afterEach, describe, expect, it } from 'vitest'
import { Synth } from '../synth'
import { MAX_SAMPLE_VOICES, peakVoices, recordSampleNotes, resetSamplerForTest } from '../sampler'
import { HEAT_CUES } from '../derive/heatCues'
import { HEAT_BANK } from '../banks/heat'
import heatPack, { HEAT } from './heat'
import { E_MIXO } from './heatKit'
import { REST_LEVEL, TIERS, planStretch, playEvent, seeded } from './heatBed'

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

describe('the trackside bed', () => {
  afterEach(() => { resetSamplerForTest() })

  it('gets louder and restless toward the flag, and quiet once it is over', () => {
    expect(TIERS[0].crowd).toBeLessThan(TIERS[1].crowd)
    expect(TIERS[1].crowd).toBeLessThan(TIERS[2].crowd)
    expect(TIERS[2].restSec[1]).toBeLessThan(TIERS[1].restSec[0])
    expect(TIERS[3].crowd).toBeLessThan(TIERS[1].crowd)
    expect(REST_LEVEL).toBeLessThan(0.2)
  })

  it('books more cheers and far cars on the final lap than mid-race', () => {
    const count = (t: 1 | 2) => planStretch(t, seeded(7), 300).filter(e => e.k === 'swell' || e.k === 'pass').length
    expect(count(2)).toBeGreaterThan(count(1) * 1.5)
  })

  it('rests between stretches, with no cheers or PA during a rest', () => {
    const plan = planStretch(1, seeded(3), 400, false)
    expect(plan.some(e => e.k === 'rest')).toBe(true)
    let resting = false
    for (const e of plan) {
      if (e.k === 'rest') resting = true
      else if (e.k === 'play') resting = false
      else if (resting) expect(e.k, `${e.k} at ${e.at}`).toBe('pass')
    }
  })

  it('opens the final lap with a cheer and a call, and the end with one big cheer', () => {
    const last = planStretch(2, seeded(1), 5)
    expect(last.find(e => e.k === 'swell')?.at).toBe(0)
    expect(last.some(e => e.k === 'pa' && e.at < 2)).toBe(true)
    expect(planStretch(3, seeded(1), 5)[0]).toEqual({ k: 'cheer', at: 0 })
  })

  it('plays its recordings as the bed, under the cap', () => {
    loadBank()
    const s = synth()
    s.tag = 'bed'
    const rng = seeded(9)
    recordSampleNotes(true)
    planStretch(2, seeded(9), 120).forEach(e => playEvent(s, e, e.at, rng))
    const log = recordSampleNotes(false)
    expect(log.length).toBeGreaterThan(5)
    expect(log.every(n => n.bed)).toBe(true)
    expect(peakVoices(log)).toBeLessThanOrEqual(MAX_SAMPLE_VOICES)
  })
})
