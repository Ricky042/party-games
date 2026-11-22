import { afterEach, describe, expect, it, vi } from 'vitest'
import dcPack from '../packs/dc'
import { DC_ALL_CUES, DC_BEDS, DC_SCORE_CUES, heroCue, villainCue } from './dcCues'
import { Synth } from '../synth'
import { SUPER_HEROES, SUPER_VILLAINS } from '../../data/dcCards'
import { BN_HEROES, BN_REVISED_HEROES, BN_SUPER_VILLAINS } from '../../data/dcBnCards'
import { WL_HEROES, WL_SUPER_VILLAINS } from '../../data/dcWolCards'
import { JLD_CHARACTERS, JLD_NEMESES } from '../../data/dcJldCards'

const heroIds = [...SUPER_HEROES, ...BN_HEROES, ...BN_REVISED_HEROES, ...WL_HEROES, ...JLD_CHARACTERS].map(h => h.id)
const villainIds = [...SUPER_VILLAINS, ...BN_SUPER_VILLAINS, ...WL_SUPER_VILLAINS, ...JLD_NEMESES].map(v => v.id)

const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} })
const node = (): Record<string, unknown> => ({ connect: (x: unknown) => x, start() {}, stop() {}, gain: param(), frequency: param(), Q: { value: 0 }, detune: { value: 0 }, pan: { value: 0 } })
const buffer = (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) })
const makeSynth = () => {
  const ctx = { currentTime: 0, sampleRate: 8000, createOscillator: node, createGain: node, createBiquadFilter: node, createBufferSource: node, createBuffer: buffer, createStereoPanner: node } as unknown as BaseAudioContext
  const out = node() as unknown as AudioNode
  return new Synth(ctx, out, 1, 0, out, 0.22)
}

describe('the DC pack', () => {
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals() })

  it('has every cue the screens can ask for, a hero motif for every hero and a theme for every villain', () => {
    const wanted = [...DC_ALL_CUES, ...heroIds.map(heroCue), ...villainIds.map(villainCue)]
    expect(wanted.filter(n => !dcPack.cues[n])).toEqual([])
  })

  it('gives every cue a category and keeps scenes to the scores and the villains', () => {
    expect(Object.keys(dcPack.cues).filter(n => !dcPack.categories?.[n])).toEqual([])
    expect([...(dcPack.scenes ?? [])].sort()).toEqual([...DC_SCORE_CUES, ...villainIds.map(villainCue)].sort())
  })

  it('has the four beds', () => {
    expect(Object.keys(dcPack.ambience ?? {}).sort()).toEqual([...DC_BEDS].sort())
  })

  it('runs every cue and bed on a stand-in context without throwing, and never uses noise', () => {
    vi.useFakeTimers()
    vi.stubGlobal('window', { setTimeout, clearTimeout, setInterval, clearInterval })
    vi.stubGlobal('document', { hidden: false })
    const noise = vi.spyOn(Synth.prototype, 'noise')
    const loop = vi.spyOn(Synth.prototype, 'loopNoise')
    const rattle = vi.spyOn(Synth.prototype, 'rattle')
    const flute = vi.spyOn(Synth.prototype, 'flute')
    const drum = vi.spyOn(Synth.prototype, 'drum')
    const failed: string[] = []
    for (const [name, fn] of Object.entries(dcPack.cues)) {
      try { fn(makeSynth(), {}); fn(makeSynth(), { gain: 0.5, pitch: 3 }) } catch (e) { failed.push(name + ': ' + String(e)) }
    }
    for (const [name, bed] of Object.entries(dcPack.ambience ?? {})) {
      try {
        const stop = bed(makeSynth())
        vi.advanceTimersByTime(90_000)
        stop()
      } catch (e) { failed.push('bed ' + name + ': ' + String(e)) }
    }
    expect(failed).toEqual([])
    expect(noise).not.toHaveBeenCalled()
    expect(loop).not.toHaveBeenCalled()
    expect(rattle).not.toHaveBeenCalled()
    expect(flute).not.toHaveBeenCalled()
    expect(drum.mock.calls.filter(([o]) => (o?.skin ?? 'deep') === 'deep')).toHaveLength(0)
    vi.runAllTimers()
  })
})
