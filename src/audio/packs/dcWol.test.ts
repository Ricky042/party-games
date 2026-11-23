// War of Light's comic cues, played on a fake context that records every source (oscillator or noise) and when it
// sounds: each cue stays inside its budget of sources at once (on the synth stand-ins, before the comic bank has decoded),
// and once the bank is in, plays its drums, brass and keys as recordings within the sampler's voice cap; the commanders' calls are
// all different; the landing run climbs; a power amount stays in key; the bed stays light.

import { afterEach, describe, expect, it } from 'vitest'
import { Synth } from '../synth'
import { MAX_SAMPLE_VOICES, SampleBank, peakVoices, recordSampleNotes, resetSamplerForTest } from '../sampler'
import { COMIC } from './dcWolKit'
import { DC_COMIC_BANK } from '../banks/dcComic'
import { DC_VARIANTS } from '../derive/dcCues'
import { DC_WOL_MORE_MOMENTS, DC_WOL_MORE_SCORES } from './dcWolMore'
import { CRYPT, DC_WOL_KEYWORD_CUES } from './dcWolKeywords'
import { DC_CRYPT_BANK } from '../banks/dcCrypt'
import { DC_HERO_MOTIFS } from './dcThemes'
import { DC_WOL } from './dcWol'
import { BAR, LANTERN_EVENTS, lanternBar, lanternEvent, pickEvent } from './dcWolBed'
import { lastRunNote, resetRunForTest } from './dcWolTable'

interface Src { type: string; f: number; start: number; end: number }
let log: Src[] = []
let shapers = 0
const param = (rec?: (v: number) => void) => ({
  value: 0, setValueAtTime(v: number) { rec?.(v) }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
  cancelScheduledValues() {}, setTargetAtTime() {}, setValueCurveAtTime() {},
})
const node = (): Record<string, unknown> => ({ connect: (x: unknown) => x, disconnect() {}, gain: param(), frequency: param(), Q: param(), detune: param(), pan: param(), delayTime: param(), playbackRate: param() })
const source = (kind: string) => () => {
  const src: Src = { type: kind, f: 0, start: 0, end: 0 }
  return {
    ...node(),
    frequency: param(v => { if (!src.f) src.f = v }),
    set type(t: string) { src.type = t },
    start(t = 0) { src.start = t; log.push(src) },
    stop(t = 0) { src.end = t },
    setPeriodicWave() {},
  }
}
const ctx = {
  currentTime: 0, sampleRate: 8000, createOscillator: source('sine'), createBufferSource: source('noise'), createGain: node,
  createBiquadFilter: node, createStereoPanner: node, createDelay: node, createPeriodicWave: () => ({}),
  createWaveShaper: () => { shapers++; return node() },
  createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
} as unknown as BaseAudioContext
const synth = (pitch = 0) => { const out = node() as unknown as AudioNode; return new Synth(ctx, out, 1, pitch, out, 0.22) }
const at = (t: number) => { (ctx as { currentTime: number }).currentTime = t }

/** The most sources sounding at once. */
const peak = (l: Src[]) => Math.max(0, ...l.map(a => l.filter(b => b.start <= a.start && b.end > a.start).length))
const play = (name: string, pitch = 0) => { log = []; shapers = 0; DC_WOL[name](synth(pitch), {}); return log }
const midi = (f: number) => Math.round(69 + 12 * Math.log2(f / 440))
const PENT = new Set([7, 10, 0, 2, 5])
const inPent = (m: number) => PENT.has(((m % 12) + 12) % 12)

const commanders = Object.keys(DC_WOL).filter(k => k.startsWith('commander:'))
const heroes = Object.keys(DC_WOL).filter(k => k.startsWith('hero:'))
const scores = Object.keys(DC_WOL).filter(k => /^(villain|defeat):wlSv/.test(k))

describe('War of Light in the comic kit', () => {
  afterEach(() => { resetSamplerForTest(); resetRunForTest(); at(0) })

  it('has twelve commander calls and an arrival and a defeat for each of ten Super-Villains', () => {
    expect(commanders).toHaveLength(12)
    expect(scores).toHaveLength(20)
  })

  it('has a War of Light version of every set variant', () => {
    expect(DC_VARIANTS.wol.filter(k => !DC_WOL[k + '@wol'])).toEqual([])
  })

  it('plays the synth stand-ins until the comic bank has decoded', () => {
    recordSampleNotes(true)
    for (const k of Object.keys(DC_WOL)) DC_WOL[k](synth(), {})
    expect(recordSampleNotes(false)).toEqual([])
  })

  it('once the comic bank is in, plays recorded drums, brass, trumpet and keys, each cue within the voice cap', () => {
    const decoded = (bank: SampleBank, man = DC_COMIC_BANK) => {
      for (const inst of Object.values(man.instruments)) for (const z of inst.zones)
        bank.setBufferForTest(z.file, { duration: z.seconds + 0.02 } as AudioBuffer)
    }
    decoded(COMIC)
    decoded(CRYPT, DC_CRYPT_BANK)
    const used = new Set<string>(), over: [string, number][] = []
    for (const k of Object.keys(DC_WOL)) {
      resetSamplerForTest()
      recordSampleNotes(true)
      DC_WOL[k](synth(), {})
      const notes = recordSampleNotes(false)
      notes.forEach(x => used.add(x.name))
      if (peakVoices(notes) > MAX_SAMPLE_VOICES) over.push([k, peakVoices(notes)])
    }
    expect(over).toEqual([])
    expect([...used].sort()).toEqual([...Object.keys(DC_COMIC_BANK.instruments), ...Object.keys(DC_CRYPT_BANK.instruments)].sort())
  })

  it('keeps every cue inside its budget of sources at once, with at most two crunch buses', () => {
    const budget = (k: string) => /^(commander|hero):/.test(k) ? 48 : /^(villain|defeat|set|gameStart):/.test(k) ? 64
      : /^(incoming|hitYou|clang)@/.test(k) ? 40 : DC_WOL_MORE_SCORES.some(n => k === n + '@wol') || DC_WOL_KEYWORD_CUES.includes(k) ? 48 : k.startsWith('ring:') ? 24 : 24
    const over = Object.keys(DC_WOL).map(k => [k, peak(play(k)), shapers] as const).filter(([k, p, w]) => p > budget(k) || w > 2)
    expect(over).toEqual([])
  })

  it('gives every War of Light hero a comic theme, each different', () => {
    expect(heroes.sort()).toEqual(Object.keys(DC_HERO_MOTIFS).filter(id => id.startsWith('wlh')).map(id => 'hero:' + id).sort())
    const sig = (c: string) => play(c).map(x => `${x.type}${Math.round(x.f)}@${x.start.toFixed(3)}`).sort().join(' ')
    expect(new Set(heroes.map(sig)).size).toBe(heroes.length)
  })

  it('gives every commander a call of its own', () => {
    const sig = (c: string) => play(c).map(x => `${x.type}${Math.round(x.f)}@${x.start.toFixed(3)}`).sort().join(' ')
    expect(new Set(commanders.map(sig)).size).toBe(12)
  })

  it('keeps the small sounds small: at most eight sources at once', () => {
    const small = DC_VARIANTS.wol.filter(k => !['incoming', 'hitYou', 'clang', 'yourTurn', ...DC_WOL_MORE_SCORES, ...DC_WOL_MORE_MOMENTS, 'madness', 'surveil'].includes(k)).map(k => k + '@wol')
    expect(small.map(k => [k, peak(play(k))] as const).filter(([, p]) => p > 8)).toEqual([])
  })

  it('cards landing close together climb one pentatonic run, and a pause starts it again', () => {
    const notes: number[] = []
    ;['zap@wol', 'klik@wol', 'cardLand@wol', 'wham@wol', 'zrakk@wol', 'fwump@wol'].forEach((c, i) => { at(i * 0.3); play(c); notes.push(lastRunNote()) })
    at(5); play('zap@wol')
    expect(notes.slice(1).every((m, i) => m > notes[i])).toBe(true)
    expect(lastRunNote()).toBe(notes[0])
    expect(notes.every(inPent)).toBe(true)
  })

  it('a power amount stays in G minor pentatonic at every size', () => {
    for (let p = 0; p <= 8; p++) {
      const ms = play('powerLand@wol', p).filter(x => x.type !== 'noise').map(x => midi(x.f))
      expect(ms.every(inPent), `amount ${p}: ${ms}`).toBe(true)
    }
  })
})

describe('War of Light\'s bed', () => {
  const bed = () => { const s = synth(); s.tag = 'bed'; return s }

  it('keeps two bars of the beat to 20 sources at once, and each event to 24', () => {
    for (const bar of [0, 1, 8, 9]) {
      log = []
      lanternBar(bed(), bar, 0)
      lanternBar(bed(), bar + 1, BAR)
      expect(peak(log), 'bar ' + bar).toBeLessThanOrEqual(20)
    }
    for (const kind of LANTERN_EVENTS) for (const r of [0.1, 0.5, 0.9]) {
      log = []
      lanternEvent(bed(), bed(), kind, 0, r, 3)
      expect(peak(log), kind).toBeLessThanOrEqual(24)
    }
  })

  it('picks every kind of event', () => {
    const seen = new Set(Array.from({ length: 100 }, (_, i) => pickEvent(i / 100)))
    expect([...seen].sort()).toEqual([...LANTERN_EVENTS].sort())
  })
})
