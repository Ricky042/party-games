// The Harmonies pack: every cue in the contract plays, each sits in a lab group, every note is in G major pentatonic,
// and the moves of a real game (through the rules) turn into the right sounds on every phone.

import { describe, expect, it } from 'vitest'
import { Synth } from '../synth'
import harmoniesPack, { gp } from './harmonies'
import { HARMONIES_ALL_CUES, HM_TOKENS } from '../derive/harmoniesCues'
import { harmoniesSounds } from '../derive/harmoniesSounds'
import { buildInitialHarmoniesState, buildHarmoniesPlayer, startHarmonies, takeDish, placeToken, legalSpaces, endTurn, undo } from '../../utils/harmoniesLogic'
import type { HarmoniesState } from '../../types/harmonies'

let started = 0
const freqs: number[] = []
const param = (rec = false) => ({
  value: 0, setValueAtTime(v: number) { if (rec) freqs.push(v) }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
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

function rng(seed: number) {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
}
function room(): HarmoniesState {
  const st = buildInitialHarmoniesState('ABCDEF', 'p0', 'P0')
  st.players.p1 = buildHarmoniesPlayer('p1', 'P1', false, 1); st.seatOrder.push('p1')
  return startHarmonies(st, rng(7), 0)!
}

describe('the Harmonies pack', () => {
  it('has every cue in the contract, each in a lab group, and the meadow bed', () => {
    for (const c of HARMONIES_ALL_CUES) expect(harmoniesPack.cues[c], c).toBeTypeOf('function')
    const grouped = new Set(harmoniesPack.groups!.flatMap(g => g.cues))
    for (const c of HARMONIES_ALL_CUES) expect(grouped.has(c), c).toBe(true)
    expect(Object.keys(harmoniesPack.ambience ?? {})).toEqual(['meadow'])
    for (const t of HM_TOKENS) expect(HARMONIES_ALL_CUES).toContain(`place:${t}`)
  })

  it('plays something for every cue', () => {
    for (const c of HARMONIES_ALL_CUES) {
      started = 0
      harmoniesPack.cues[c](synth(), {})
      expect(started, c).toBeGreaterThan(0)
    }
  })

  it('steps through G major pentatonic', () => {
    expect(gp(1, 67)).toBe(69)
    expect(gp(-1, 67)).toBe(64)
    expect(gp(5, 67)).toBe(79)
    expect(gp(2, 71)).toBe(76)
  })
})

describe('what the table sounds like', () => {
  it('plays nothing without a change to hear', () => {
    const st = room()
    expect(harmoniesSounds(null, st, 'p0')).toEqual([])
    expect(harmoniesSounds(st, st, 'p0')).toEqual([])
  })

  it('a dish, then each token in its own voice, then the turn passing', () => {
    const a = room()
    expect(a.turn).toBe('p0')
    const b = takeDish(a, 'p0', 0)!
    expect(harmoniesSounds(a, b, 'p0').map(o => o.cue)).toEqual(['dish'])
    const colour = b.hand!.tokens[0]
    const space = legalSpaces(b.players.p0.board, colour)[0]
    const c = placeToken(b, 'p0', 0, space)!
    expect(harmoniesSounds(b, c, 'p0').map(o => o.cue)).toEqual([`place:${colour}`])
    // the other phone hears it too, a little quieter
    expect(harmoniesSounds(b, c, 'p1')[0].gain).toBeLessThan(1)
    expect(harmoniesSounds(c, undo(c, 'p0')!, 'p0').map(o => o.cue)).toEqual(['undo'])

    let d = c
    for (const i of [1, 2]) {
      const col = d.hand!.tokens[i]
      const sp = legalSpaces(d.players.p0.board, col)
      d = placeToken(d, 'p0', i, sp[sp.length - 1])!
    }
    const e = endTurn(d, 'p0')!
    expect(e.turn).toBe('p1')
    expect(harmoniesSounds(d, e, 'p1').map(o => o.cue)).toEqual(['refill', 'yourTurn'])
    expect(harmoniesSounds(d, e, 'p0').map(o => o.cue)).toEqual(['refill', 'turnPass'])
  })

  it('joins, leaves and the start', () => {
    const lobby = buildInitialHarmoniesState('ABCDEF', 'p0', 'P0')
    const two = { ...lobby, players: { ...lobby.players, p1: buildHarmoniesPlayer('p1', 'P1', false, 1) }, seatOrder: ['p0', 'p1'] }
    expect(harmoniesSounds(lobby, two, 'p0').map(o => o.cue)).toEqual(['join'])
    expect(harmoniesSounds(two, lobby, 'p0').map(o => o.cue)).toEqual(['leave'])
    const started = startHarmonies(two, rng(7), 0)!
    expect(harmoniesSounds(two, started, 'p0').map(o => o.cue)).toContain('startGame')
  })
})
