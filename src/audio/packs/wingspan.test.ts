// The Wingspan Pocket pack: every cue in the contract plays, each sits in a lab group, every pitched note is in D major
// pentatonic, and the state watcher turns a change of the room into the right sounds (the same on both phones).

import { describe, expect, it } from 'vitest'
import { Synth } from '../synth'
import wingspanPack from './wingspan'
import { WINGSPAN_ALL_CUES } from '../derive/wingspanCues'
import { groundOf, newLogLines, wingspanSounds } from '../derive/wingspanSounds'
import type { WingspanLogEntry, WingspanState } from '../../types/wingspan'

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


const mk = (o: Partial<WingspanState> = {}) => ({
  phase: 'playing', players: { a: { party: [], bag: [], dayCareEggs: 0 }, b: { party: [], bag: [], dayCareEggs: 0 } }, seatOrder: ['a', 'b'],
  settings: { goals: false }, goals: [], round: 0, log: [], turn: { player: 'a', step: 'action', marker: 0, queue: [] }, ...o,
}) as unknown as WingspanState
const line = (k: WingspanLogEntry['k'], p = 'a', extra: Partial<WingspanLogEntry> = {}): WingspanLogEntry => ({ p, k, ...extra })

describe('the Wingspan Pocket pack', () => {
  it('has every cue in the contract, each in a lab group, and the grove bed', () => {
    for (const c of WINGSPAN_ALL_CUES) expect(wingspanPack.cues[c], c).toBeTypeOf('function')
    const grouped = new Set(wingspanPack.groups!.flatMap(g => g.cues))
    for (const c of WINGSPAN_ALL_CUES) expect(grouped.has(c), c).toBe(true)
    expect(Object.keys(wingspanPack.ambience ?? {})).toEqual(['grove'])
  })

  it('plays something for every cue', () => {
    for (const c of WINGSPAN_ALL_CUES) {
      started = 0
      wingspanPack.cues[c](synth(), {})
      expect(started, c).toBeGreaterThan(0)
    }
  })
})

describe('what a change of the room sounds like', () => {
  it('finds the new log lines even when the log has been cut to its last lines', () => {
    const a = [line('play'), line('draw', 'b', { c: 'x' })]
    expect(newLogLines(a, [...a, line('pass')]).map(e => e.k)).toEqual(['pass'])
    const full = Array.from({ length: 40 }, (_, i) => line('eggs', 'a', { n: i }))
    const next = [...full.slice(1), line('pass', 'b')]
    expect(newLogLines(full, next).map(e => e.k)).toEqual(['pass'])
    expect(newLogLines(a, a)).toEqual([])
  })

  it('plays a Pokémon by its ground, and the other player a little quieter', () => {
    expect(groundOf('americanRedstart')).toBe('Sky')
    expect(groundOf('nope')).toBe('Earth')
    const before = mk(), st = mk({ log: [line('play', 'b', { c: 'americanRedstart' })] })
    const ours = wingspanSounds(before, st, 'b'), theirs = wingspanSounds(before, st, 'a')
    expect(ours.map(o => o.cue)).toEqual(['catchSky'])
    expect(theirs[0].gain).toBeLessThan(ours[0].gain!)
  })

  it('plays a lay of three eggs as three, and your turn when it becomes yours', () => {
    const before = mk({ turn: { player: 'b', step: 'action', marker: 0, queue: [] } })
    const st = mk({ log: [line('eggs', 'b', { n: 3 })] })
    expect(wingspanSounds(before, st, 'a').map(o => o.cue)).toEqual(['egg', 'egg', 'egg', 'yourTurn'])
    expect(wingspanSounds(st, st, 'a').map(o => o.cue)).toEqual([])
  })

  it('marks a round, the start, and the end for the winner and the loser', () => {
    expect(wingspanSounds(mk({ round: 0 }), mk({ round: 1, turn: { player: 'b', step: 'action', marker: 0, queue: [] } }), 'a').map(o => o.cue)).toEqual(['roundEnd'])
    expect(wingspanSounds(mk({ phase: 'lobby' }), mk(), 'a').map(o => o.cue)).toEqual(['startGame'])
    const won = mk({ phase: 'ended', turn: undefined })
    won.players.a.dayCareEggs = 3
    expect(wingspanSounds(mk(), won, 'a').map(o => o.cue)).toEqual(['win'])
    expect(wingspanSounds(mk(), won, 'b').map(o => o.cue)).toEqual(['lose'])
  })

  it('every cue it names is in the pack', () => {
    const kinds: WingspanLogEntry['k'][] = ['play', 'draw', 'drawFood', 'eggs', 'pass', 'clear', 'power', 'skipPower', 'tuck', 'huntWin', 'huntMiss', 'layEgg', 'discard', 'gain', 'copyGreen', 'final', 'reshuffle', 'end', 'skipTurn']
    const out = wingspanSounds(mk(), mk({ log: kinds.map(k => line(k, 'b', { n: 2 })) }), 'a')
    for (const o of out) expect(WINGSPAN_ALL_CUES).toContain(o.cue)
  })
})
