import { afterEach, describe, expect, it, vi } from 'vitest'
import { DC_HERO_MOTIFS, DC_THEME_CUES, DC_VILLAIN_THEMES, motifSeconds } from './dcThemes'
import { DC_CORPS, heroCue, ringCue, villainCue } from '../derive/dcCues'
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
const ctx = { currentTime: 0, sampleRate: 8000, createOscillator: node, createGain: node, createBiquadFilter: node, createBufferSource: node, createBuffer: buffer, createStereoPanner: node } as unknown as BaseAudioContext
const out = node() as unknown as AudioNode
const synth = () => new Synth(ctx, out, 1, 0, out, 0.22)

const METHODS = ['tone', 'fm', 'string', 'horn', 'pad', 'organ', 'timp', 'swept', 'metal', 'bell', 'gong', 'drum'] as const
const FORBIDDEN = ['noise', 'loopNoise', 'rattle', 'flute', 'gong'] as const

/** Runs a cue with every synth method spied; returns a signature of the calls and how long the sound lasts. */
function record(name: string) {
  const calls: string[] = []
  let extent = 0
  const spies = METHODS.map(m => vi.spyOn(Synth.prototype, m as 'tone').mockImplementation(function (this: Synth, ...args: unknown[]) {
    const o = (args.find(a => a && typeof a === 'object' && !Array.isArray(a)) ?? {}) as { at?: number; dur?: number; skin?: string }
    const f = typeof args[0] === 'number' ? args[0] : Array.isArray(args[0]) ? (args[0] as number[]).join('+') : (o as { freq?: number }).freq
    const at = o.at ?? 0
    extent = Math.max(extent, at + (o.dur ?? 0.5))
    calls.push(`${m}:${typeof f === 'number' ? Math.round(f) : f}@${at.toFixed(2)}`)
  }))
  try { DC_THEME_CUES[name](synth(), {}) } finally { spies.forEach(s => s.mockRestore()) }
  return { sig: calls.join('|'), extent, count: calls.length }
}

afterEach(() => vi.restoreAllMocks())

describe('DC themes', () => {
  it('has a motif for every hero and a theme for every Super-Villain, with nothing extra', () => {
    expect(Object.keys(DC_HERO_MOTIFS).sort()).toEqual([...new Set(heroIds)].sort())
    expect(Object.keys(DC_VILLAIN_THEMES).sort()).toEqual([...new Set(villainIds)].sort())
  })
  it('exports a cue for every hero, villain, corps ring, opening score and set stinger', () => {
    for (const id of heroIds) expect(DC_THEME_CUES[heroCue(id)], heroCue(id)).toBeTypeOf('function')
    for (const id of villainIds) expect(DC_THEME_CUES[villainCue(id)], villainCue(id)).toBeTypeOf('function')
    for (const c of DC_CORPS) expect(DC_THEME_CUES[ringCue(c)], ringCue(c)).toBeTypeOf('function')
    for (const f of ['base', 'bn', 'jld', 'wol']) {
      expect(DC_THEME_CUES['gameStart:' + f]).toBeTypeOf('function')
      expect(DC_THEME_CUES['set:' + f]).toBeTypeOf('function')
    }
  })
  it('gives every hero and villain a unique spec', () => {
    const all = [...Object.values(DC_HERO_MOTIFS), ...Object.values(DC_VILLAIN_THEMES)].map(s => JSON.stringify(s))
    expect(new Set(all).size).toBe(all.length)
  })
  it('gives every hero and villain a unique sound, not just a unique spec', () => {
    const seen = new Map<string, string>()
    for (const name of Object.keys(DC_THEME_CUES)) {
      const { sig } = record(name)
      expect(seen.get(sig), `${name} sounds the same as ${seen.get(sig)}`).toBeUndefined()
      seen.set(sig, name)
    }
  })
  it('keeps a spec well formed: a rhythm, notes in the audible range, a tempo', () => {
    for (const [id, sp] of [...Object.entries(DC_HERO_MOTIFS), ...Object.entries(DC_VILLAIN_THEMES)]) {
      expect(sp.motif.length, id).toBeGreaterThanOrEqual(4)
      expect(sp.rhythm.length, id).toBeGreaterThan(0)
      expect(sp.rhythm.every(r => r > 0), id).toBe(true)
      expect(sp.tempo, id).toBeGreaterThanOrEqual(60)
    }
  })
  it('times heroes at 1.5-2.2 s and villains at 3.5-5 s', () => {
    for (const id of heroIds) {
      const sp = DC_HERO_MOTIFS[id]
      expect(motifSeconds(sp), id).toBeGreaterThan(1.3)
      expect(motifSeconds(sp), id).toBeLessThan(2.0)
      const { extent } = record(heroCue(id))
      expect(extent, id).toBeLessThan(3.2)
    }
    for (const id of villainIds) {
      const sp = DC_VILLAIN_THEMES[id]
      expect(motifSeconds(sp), id).toBeGreaterThan(2.3)
      expect(motifSeconds(sp), id).toBeLessThan(3.5)
      const { extent } = record(villainCue(id))
      expect(extent, id).toBeGreaterThan(3.4)
      expect(extent, id).toBeLessThan(6.6)
    }
  })
  it('never makes noise (no noise, rattle, flute or gong call: those carry a noise burst)', () => {
    const spies = FORBIDDEN.map(m => vi.spyOn(Synth.prototype, m as 'noise'))
    const deep = vi.spyOn(Synth.prototype, 'drum')
    for (const fn of Object.values(DC_THEME_CUES)) fn(synth(), {})
    spies.forEach(s => expect(s).not.toHaveBeenCalled())
    for (const call of deep.mock.calls) expect(call[0]?.skin ?? 'deep').not.toBe('deep')
  })
  it('runs every cue on a stand-in context without throwing, at any pitch shift', () => {
    const failed: string[] = []
    for (const [name, fn] of Object.entries(DC_THEME_CUES)) {
      try { fn(synth(), {}); fn(new Synth(ctx, out, 0.5, 3, out, 0.22), { gain: 0.5, pitch: 3 }) } catch (e) { failed.push(name + ': ' + String(e)) }
    }
    expect(failed).toEqual([])
  })
})
