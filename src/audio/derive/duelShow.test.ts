import { describe, expect, it, vi } from 'vitest'
import { cinemaCue, showCues } from './duelShow'
import type { ShowTimes } from './duelShow'
import duelPack from '../packs/duel'
import { DUEL_ALL_CUES } from './duelCues'
import { WONDER_KEY } from '../../components/duel/nile/ids'
import { Synth } from '../synth'

const base: ShowTimes = { beat: 'any', mine: true, flyAt: 250, landAt: 760, sciAt: 250, showMs: 1400, peek: null, pawnAt: 350, tokenAt: 800, steps: 0, tokenLost: false }

describe('showCues', () => {
  it('plays a plain take as a fly then a landing, in time order', () => {
    const c = showCues(base)
    expect(c.map(x => x.cue)).toEqual(['cardFly', 'cardLand'])
    expect(c.map(x => x.at)).toEqual([250, 760])
  })
  it("adds the rise only for the opponent's card", () => {
    expect(showCues({ ...base, mine: false }).map(x => x.cue)[0]).toBe('cardRise')
    expect(showCues(base).map(x => x.cue)).not.toContain('cardRise')
  })
  it('lands by what the card is', () => {
    const land = (beat: ShowTimes['beat'], resource?: string) => { const c = showCues({ ...base, beat, resource }); return c[c.length - 1].cue }
    expect(land('coin')).toBe('coins')
    expect(land('vp')).toBe('vp')
    expect(land('discard')).toBe('discard')
    expect(land('brown', 'stone')).toBe('stone')
    expect(land('grey', 'glass')).toBe('glass')
    expect(land('brown')).toBe('wood')
  })
  it('walks the pawn one drum a step and drops a token', () => {
    const c = showCues({ ...base, beat: 'war', mine: false, peek: [700, 3000], steps: 3, tokenLost: true, landAt: 1900 })
    expect(c.filter(x => x.cue === 'pawnStep')).toHaveLength(3)
    expect(c.map(x => x.cue)).toContain('warTab')
    expect(c.map(x => x.cue)).toContain('tokenLoss')
    expect(c.map(x => x.at)).toEqual([...c.map(x => x.at)].sort((a, b) => a - b))
  })
  it('makes a Wonder tile and swell before its cinematic', () => {
    const c = showCues({ ...base, beat: 'wonder', showMs: 3000 })
    expect(c.map(x => x.cue)).toEqual(expect.arrayContaining(['wonderTile', 'wonderSwell']))
  })
})

describe('the Duel pack', () => {
  it('has every cue the show, the cinematics and the screens can ask for', () => {
    const wanted = new Set<string>(DUEL_ALL_CUES)
    const beats: ShowTimes['beat'][] = ['war', 'sci', 'brown', 'grey', 'coin', 'vp', 'any', 'discard', 'wonder']
    for (const beat of beats) for (const mine of [true, false]) {
      for (const c of showCues({ ...base, beat, mine, peek: beat === 'war' ? [700, 3000] : null, steps: 2, tokenLost: true, resource: 'stone' })) wanted.add(c.cue)
    }
    for (const key of ['age1', 'age2', 'age3', 'warW', 'warL', 'sciW', 'sciL', 'civW', 'civL', 'pair', 'token', 'again', 'coins2', 'coins5', 'eighth']) wanted.add(cinemaCue(key))
    for (const id of Object.keys(WONDER_KEY)) wanted.add(cinemaCue('wonder:' + id))
    const missing = [...wanted].filter(n => !duelPack.cues[n])
    expect(missing).toEqual([])
  })
  it('gives each of the twelve Wonders its own score', () => {
    const cues = Object.keys(WONDER_KEY).map(id => cinemaCue('wonder:' + id))
    expect(new Set(cues).size).toBe(12)
  })
  it('runs every cue and the bed without throwing, on a stand-in context', () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', { setTimeout, clearTimeout, setInterval, clearInterval })
    vi.stubGlobal('document', { hidden: false })
    const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} })
    const node = (): Record<string, unknown> => ({ connect: (x: unknown) => x, start() {}, stop() {}, setPeriodicWave() {}, gain: param(), frequency: param(), Q: param(), detune: param(), pan: param(), delayTime: param(), playbackRate: param(), curve: null, type: '' })
    const buffer = (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) })
    const ctx = { currentTime: 0, sampleRate: 8000, createOscillator: node, createGain: node, createBiquadFilter: node, createBufferSource: node, createBuffer: buffer, createStereoPanner: node, createDelay: node, createPeriodicWave: () => ({}) } as unknown as BaseAudioContext
    const out = node() as unknown as AudioNode
    const failed: string[] = []
    for (const [name, fn] of Object.entries(duelPack.cues)) {
      try { fn(new Synth(ctx, out, 1, 0, out, 0.3), {}) } catch (e) { failed.push(name + ': ' + String(e)) }
    }
    expect(failed).toEqual([])
    const stop = duelPack.ambience!.nile(new Synth(ctx, out, 1, 0, out, 0.3))
    stop()
    vi.runAllTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
})
