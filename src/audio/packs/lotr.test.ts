// The Middle-earth pack: every cue in the contract plays, each sits in a lab group, and each beat of the table turns
// into the right sounds (the same on both phones, a side's own voice for the Quest).

import { describe, expect, it } from 'vitest'
import { Synth } from '../synth'
import lotrPack from './lotr'
import { LOTR_ALL_CUES } from '../derive/lotrCues'
import { QUEST_STEP_MS, lotrBeatSounds } from '../derive/lotrSounds'
import type { LotrState } from '../../types/lotr'

let started = 0

const param = (rec = false) => ({
  value: 0, setValueAtTime() { void rec }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
  cancelScheduledValues() {}, setTargetAtTime() {}, setValueCurveAtTime() {},
})
const node = (): Record<string, unknown> => ({ connect: (x: unknown) => x, disconnect() {}, gain: param(), frequency: param(), Q: param(), detune: param(), pan: param(), delayTime: param(), playbackRate: param() })
const source = () => () => ({ ...node(), frequency: param(true), type: 'sine', start() { started++ }, stop() {}, setPeriodicWave() {} })
const ctx = {
  currentTime: 0, sampleRate: 8000, createOscillator: source(), createBufferSource: source(), createGain: node,
  createBiquadFilter: node, createStereoPanner: node, createDelay: node, createPeriodicWave: () => ({}),
  createWaveShaper: node, createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len), duration: len / 8000 }),
} as unknown as BaseAudioContext
const synth = () => { const out = node() as unknown as AudioNode; return new Synth(ctx, out, 1, 0, out, 0.3) }

const st = { players: { a: { side: 'fellowship' }, b: { side: 'sauron' } } } as unknown as LotrState

describe('the Middle-earth pack', () => {
  it('has every cue in the contract, each in a lab group, and the hearth bed', () => {
    for (const c of LOTR_ALL_CUES) expect(lotrPack.cues[c], c).toBeTypeOf('function')
    const grouped = new Set(lotrPack.groups!.flatMap(g => g.cues))
    for (const c of LOTR_ALL_CUES) expect(grouped.has(c), c).toBe(true)
    expect(Object.keys(lotrPack.ambience ?? {})).toEqual(['hearth'])
  })

  it('plays something for every cue', () => {
    for (const c of LOTR_ALL_CUES) {
      started = 0
      lotrPack.cues[c](synth(), {})
      expect(started, c).toBeGreaterThan(0)
    }
  })
})

describe('what a beat sounds like', () => {
  it("walks the Quest a footfall per step, in its side's voice, timed with the walk", () => {
    const f = lotrBeatSounds({ n: 1, kind: 'quest', by: 'a', from: 2, to: 5 }, st, 'a')
    expect(f.map(o => o.cue)).toEqual(['stepFellowship', 'stepFellowship', 'stepFellowship'])
    expect(f.map(o => o.at)).toEqual([0, QUEST_STEP_MS, 2 * QUEST_STEP_MS])
    expect(lotrBeatSounds({ n: 2, kind: 'quest', by: 'b', from: 0, to: 1 }, st, 'a').map(o => o.cue)).toEqual(['stepNazgul'])
  })

  it("sounds the same move the same on both phones, the other player's a little quieter", () => {
    const ev = { n: 3, kind: 'take', by: 'a', slot: 0, cardId: 'x', what: 'discard', paid: 0 } as const
    expect(lotrBeatSounds(ev, st, 'a').map(o => o.cue)).toEqual(lotrBeatSounds(ev, st, 'b').map(o => o.cue))
    expect(lotrBeatSounds(ev, st, 'b')[0].gain).toBeLessThan(1)
  })

  it('a fight adds the battle after the units land; a kept token is told once', () => {
    expect(lotrBeatSounds({ n: 4, kind: 'units', by: 'a', region: 'rohan', amount: 2, fought: 1 }, st, 'a').map(o => o.cue)).toEqual(['units', 'battle'])
    expect(lotrBeatSounds({ n: 5, kind: 'units', by: 'a', region: 'rohan', amount: 2, fought: 0 }, st, 'a').map(o => o.cue)).toEqual(['units'])
    // the other player's keep is told by its own beat (keepTell), so their keep event itself is silent
    expect(lotrBeatSounds({ n: 6, kind: 'keep', by: 'b', token: 'entsAgain', options: [] }, st, 'a')).toEqual([])
    expect(lotrBeatSounds({ kind: 'keepTell', by: 'b' }, st, 'a').map(o => o.cue)).toEqual(['keep'])
  })

  it('every cue it names is in the pack', () => {
    const evs = [
      { n: 1, kind: 'reveal', slots: [1] }, { n: 1, kind: 'coins', by: 'a', amount: 3, why: 'card' }, { n: 1, kind: 'loseCoin', by: 'a', victim: 'b' },
      { n: 1, kind: 'bonus', by: 'a', at: 3, bonus: 'coin' }, { n: 1, kind: 'move', by: 'a', from: 'rohan', to: 'gondor', fought: 1 },
      { n: 1, kind: 'removeUnit', by: 'a', region: 'rohan' }, { n: 1, kind: 'removeFortress', by: 'a', region: 'rohan' },
      { n: 1, kind: 'fortress', by: 'b', region: 'mordor' }, { n: 1, kind: 'landmark', by: 'a', id: 'x', paid: 0 },
      { n: 1, kind: 'lit', by: 'a', key: 'k', on: true }, { n: 1, kind: 'again', by: 'a' }, { n: 1, kind: 'chapter', chapter: 2 }, { kind: 'popup' },
    ] as Parameters<typeof lotrBeatSounds>[0][]
    for (const ev of evs) for (const o of lotrBeatSounds(ev, st, 'a')) expect(LOTR_ALL_CUES, ev.kind).toContain(o.cue)
  })
})
