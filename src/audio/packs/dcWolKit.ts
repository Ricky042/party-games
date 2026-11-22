// War of Light's comic kit: the set sounds like a comic book come alive (the user's ruling: "Spider-Verse style"). Half
// recorded, half synthesized (the all-synth first take was "super synthy"): the drums, record scratches, brass stabs, the
// trumpet hook, the orchestra hit and the electric piano are recordings (the comic bank, banks/dcComic.ts, each played by
// its synth stand-in until its file has decoded); the 808, risers, zaps, glitches and tape stops stay synthesized. Punchy drums and an 808, saw and square stabs, scratches, glitches, tape stops, and sound effects you
// could print in a panel: POW (impact), ZAP, WHOOSH, THWIP, VWOOMP (tapeStop), KRAK (scratch + splat).
//
// The frame: 100 BPM (a beat is 0.6 s, a sixteenth 0.15 s, which is where the screen's own timings fall), G Dorian
// (G A Bb C D E F) with the G minor pentatonic for fast runs; villains bend it with A flat and D flat. Mixed dry and
// close; reverb only on a "throw" (the last stab of a phrase). Before every big hit the sound cuts out for 20 to 40 ms
// (the gutter between panels), so the hit reads as a new panel. Phones lose everything under ~300 Hz, so every hit has
// a layer above it (the kick's knock, the 808's second harmonic, a clap, a stab).

import { Synth } from '../synth'
import { SampleBank, chordOf, midiHz, note, wantBank } from '../sampler'
import { DC_COMIC_BANK } from '../banks/dcComic'
import { epiano, formantChoir, lead as leadVoice } from '../voices'
import { n } from './dcThemes'

export { n, midiHz }

/** Note names as MIDI numbers: N.G4, N.Cs5 (C sharp), N.Bb3 (B flat). */
export const N: Record<string, number> = new Proxy({} as Record<string, number>, {
  get: (_t, k: string) => n(k.replace('s', '#')),
})

/** One beat, an eighth, a sixteenth and a thirty-second at 100 BPM, in seconds. */
export const B = 0.6, E = 0.3, S = 0.15, T = 0.075

const scale = (steps: number[]) => (root: number, count: number) =>
  Array.from({ length: count }, (_, i) => root + 12 * Math.floor(i / steps.length) + steps[i % steps.length])
/** G minor pentatonic and G Dorian, `count` notes up from a root (MIDI). */
export const pent = scale([0, 3, 5, 7, 10])
export const dorian = scale([0, 2, 3, 5, 7, 9, 10])

/** The set's hook, one bar: [note, sixteenth it starts on, length in sixteenths]. */
export const HOOK: [number, number, number][] = [
  [N.G4, 0, 2], [N.Bb4, 2, 1], [N.C5, 3, 1], [N.D5, 4, 2], [N.F5, 6, 1], [N.D5, 7, 1],
  [N.C5, 8, 1], [N.Bb4, 9, 2], [N.G4, 11, 1], [N.D5, 12, 4],
]
/** The hero chord, Gm9, and its stab voicing. */
export const GM9 = [N.G3, N.Bb3, N.D4, N.F4, N.A4]

export interface O { at?: number; gain?: number; pan?: number; wet?: number }
const DRY = 0.08

// ── the recordings ──

/** The comic bank: fetched when the set turns War of Light. */
export const COMIC = new SampleBank(DC_COMIC_BANK)
export const wantComic = () => wantBank(COMIC)
/** A recording once its instrument has decoded, else the synth stand-in (and the instrument starts loading). */
function rec(s: Synth, name: string, play: () => void, synth: () => void) {
  if (COMIC.ready(name)) { play(); return }
  void COMIC.load(s.ctx, [name]).catch(() => {})
  synth()
}
/** One recorded drum hit at its own pitch (shifted by o.shift semitones), whatever the cue's pitch option. */
const drum = (s: Synth, name: string, key: number, at: number, g: number, o: O & { shift?: number; dur?: number; release?: number } = {}) =>
  note(s, COMIC, name, key + (o.shift ?? 0) - s.pitch, { at, gain: g, vel: 1, pan: o.pan, wet: o.wet ?? DRY, dur: o.dur, release: o.release })

// ── plumbing ──

/** A gain shape: up over `attack`, then either falling away (exp) to `dur` or held and released over `release`. */
function shape(p: AudioParam, t: number, peak: number, attack: number, dur: number, release?: number) {
  const top = Math.max(0.0001, peak)
  p.setValueAtTime(0.0001, t)
  p.linearRampToValueAtTime(top, t + Math.max(0.001, attack))
  if (release === undefined) p.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.005, dur))
  else {
    p.setValueAtTime(top, t + Math.max(attack, dur - release))
    p.linearRampToValueAtTime(0.0001, t + dur)
  }
}

interface Osc extends O {
  type?: OscillatorType
  /** MIDI note (or Hz with `hz`) */
  m?: number
  hz?: number
  dur: number
  attack?: number
  /** held, then released over this many seconds (default: falls away from the attack) */
  release?: number
  /** glide to this MIDI note (or `toHz`) over `glide` seconds (default the whole note) */
  to?: number
  toHz?: number
  glide?: number
  detune?: number
  /** low-pass: starts at `lp` Hz, moves to `lpTo` over `lpTime` (default the whole note) */
  lp?: number
  lpTo?: number
  lpTime?: number
  q?: number
}

/** One oscillator through an optional low-pass, shaped and routed. */
export function osc(s: Synth, v: Osc) {
  const { ctx } = s, t = ctx.currentTime + (v.at ?? 0)
  const o = ctx.createOscillator()
  o.type = v.type ?? 'sine'
  const f = s.hz(v.hz ?? midiHz(v.m ?? 69))
  o.frequency.setValueAtTime(f, t)
  const to = v.toHz ?? (v.to !== undefined ? midiHz(v.to) : undefined)
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(1, s.hz(to)), t + (v.glide ?? v.dur))
  if (v.detune) o.detune.value = v.detune
  let tail: AudioNode = o
  if (v.lp) {
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'; lp.Q.value = v.q ?? 0.7
    lp.frequency.setValueAtTime(v.lp, t)
    if (v.lpTo) lp.frequency.exponentialRampToValueAtTime(Math.max(20, v.lpTo), t + (v.lpTime ?? v.dur))
    o.connect(lp); tail = lp
  }
  const g = ctx.createGain()
  shape(g.gain, t, (v.gain ?? 0.1) * s.gain, v.attack ?? 0.003, v.dur, v.release)
  tail.connect(g)
  s.route(g, { pan: v.pan, wet: v.wet ?? DRY })
  o.start(t); o.stop(t + v.dur + 0.05)
}

/** One two-second noise buffer per audio context (synth.noise fills a fresh one every call). */
const NOISE = new WeakMap<BaseAudioContext, AudioBuffer>()
function noiseBuf(ctx: BaseAudioContext): AudioBuffer {
  let b = NOISE.get(ctx)
  if (!b) {
    const len = ctx.sampleRate * 2
    b = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = b.getChannelData(0)
    let seed = 99
    for (let i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1 }
    NOISE.set(ctx, b)
  }
  return b
}
let offset = 0

interface Hiss extends O {
  dur: number
  attack?: number
  release?: number
  filter?: BiquadFilterType
  freq?: number
  to?: number
  q?: number
  /** pan sweeps from `pan` to this over the sound */
  panTo?: number
}

/** Filtered noise from the shared buffer: hats, claps, cracks, whooshes, risers. */
export function hiss(s: Synth, o: Hiss) {
  const { ctx } = s, t = ctx.currentTime + (o.at ?? 0)
  const src = ctx.createBufferSource()
  src.buffer = noiseBuf(ctx)
  src.loop = true
  const f = ctx.createBiquadFilter()
  f.type = o.filter ?? 'bandpass'
  f.frequency.setValueAtTime(o.freq ?? 1500, t)
  if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + o.dur)
  f.Q.value = o.q ?? 0.8
  const g = ctx.createGain()
  shape(g.gain, t, (o.gain ?? 0.1) * s.gain, o.attack ?? 0.002, o.dur, o.release)
  src.connect(f).connect(g)
  if (o.panTo !== undefined && typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner()
    p.pan.setValueAtTime(o.pan ?? 0, t)
    p.pan.linearRampToValueAtTime(o.panTo, t + o.dur)
    g.connect(p)
    s.route(p, { wet: o.wet ?? DRY })
  } else s.route(g, { pan: o.pan, wet: o.wet ?? DRY })
  offset = (offset + 0.37) % 1.5
  src.start(t, offset)
  src.stop(t + o.dur + 0.03)
}

const CURVES = new Map<string, Float32Array>()
/** A bitcrushed, overdriven bus (the halftone dots of the sound): a child Synth whose dry output goes through a
 *  WaveShaper. One per cue, never one per note. */
export function crunch(s: Synth, bits = 4, drive = 3): Synth {
  const { ctx } = s
  const key = bits + ':' + drive
  let curve = CURVES.get(key)
  if (!curve) {
    curve = new Float32Array(2048)
    const steps = Math.pow(2, bits - 1), norm = Math.tanh(drive)
    for (let i = 0; i < 2048; i++) {
      const x = (i / 2047) * 2 - 1
      curve[i] = Math.round((Math.tanh(drive * x) / norm) * steps) / steps
    }
    CURVES.set(key, curve)
  }
  const ws = ctx.createWaveShaper()
  ws.curve = curve as Float32Array<ArrayBuffer>
  ws.oversample = 'none'
  ws.connect(s.out)
  const c = new Synth(ctx, ws, s.gain, s.pitch, s.send, s.space)
  c.tag = s.tag
  return c
}

/** A stutter: a child Synth whose output is chopped on and off every `step` seconds from `at` for `dur`. */
export function gate(s: Synth, at: number, dur: number, step = T / 2, duty = 0.5): Synth {
  const { ctx } = s, t = ctx.currentTime + at
  const g = ctx.createGain()
  g.gain.setValueAtTime(1, ctx.currentTime)
  for (let k = 0; k * step < dur; k++) {
    g.gain.setValueAtTime(1, t + k * step)
    g.gain.setValueAtTime(0, t + k * step + step * duty)
  }
  g.gain.setValueAtTime(1, t + dur)
  g.connect(s.out)
  const c = new Synth(ctx, g, s.gain, s.pitch, s.send, s.space)
  c.tag = s.tag
  return c
}

// ── drums ──

/** The kick: a sine dropping onto its note, a click, and a knock a phone can play. */
export function kick(s: Synth, at = 0, g = 0.5, tune = 49) {
  rec(s, 'kick', () => drum(s, 'kick', 36, at, g * 0.8, { shift: Math.max(-7, Math.min(7, 12 * Math.log2(tune / 49))) }), () => kickSynth(s, at, g, tune))
}
function kickSynth(s: Synth, at: number, g: number, tune: number) {
  osc(s, { hz: tune * 3.2, toHz: tune, glide: 0.06, dur: 0.32, attack: 0.004, gain: g, at })
  hiss(s, { at, dur: 0.012, filter: 'highpass', freq: 2500, gain: g * 0.25 })
  osc(s, { type: 'square', hz: 380, toHz: 190, glide: 0.025, dur: 0.07, lp: 1200, gain: g * 0.12, at })
}
export function snare(s: Synth, at = 0, g = 0.3, o: O = {}) {
  rec(s, 'snare', () => drum(s, 'snare', 38, at, g * 0.85, o), () => snareSynth(s, at, g, o))
}
function snareSynth(s: Synth, at: number, g: number, o: O) {
  osc(s, { type: 'triangle', hz: 330, toHz: 190, dur: 0.08, gain: g * 0.5, at, pan: o.pan, wet: o.wet })
  hiss(s, { at, dur: 0.16, freq: 1800, q: 0.9, gain: g, pan: o.pan, wet: o.wet })
  hiss(s, { at, dur: 0.09, filter: 'highpass', freq: 6000, gain: g * 0.4, pan: o.pan, wet: o.wet })
}
/** A clap: one noise burst opening three times 12 ms apart, then a tail. */
export function clap(s: Synth, at = 0, g = 0.28, o: O = {}) {
  rec(s, 'clap', () => drum(s, 'clap', 39, at, g * 0.8, { ...o, wet: o.wet ?? 0.12 }), () => clapSynth(s, at, g, o))
}
function clapSynth(s: Synth, at: number, g: number, o: O) {
  const { ctx } = s, t = ctx.currentTime + at
  const src = ctx.createBufferSource()
  src.buffer = noiseBuf(ctx)
  const f = ctx.createBiquadFilter()
  f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.6
  const v = ctx.createGain(), peak = g * s.gain
  v.gain.setValueAtTime(0, t)
  for (const k of [0, 0.012, 0.024]) { v.gain.setValueAtTime(peak, t + k); v.gain.setValueAtTime(peak * 0.15, t + k + 0.008) }
  v.gain.setValueAtTime(peak, t + 0.032)
  v.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
  src.connect(f).connect(v)
  s.route(v, { pan: o.pan, wet: o.wet ?? 0.12 })
  offset = (offset + 0.29) % 1.5
  src.start(t, offset); src.stop(t + 0.2)
}
export const hat = (s: Synth, at = 0, open = false, g = 0.06, pan = 0.15) =>
  rec(s, open ? 'hatO' : 'hatC', () => drum(s, open ? 'hatO' : 'hatC', open ? 46 : 42, at, g, { pan }), () => hatSynth(s, at, open, g, pan))
const hatSynth = (s: Synth, at: number, open: boolean, g: number, pan: number) =>
  hiss(s, { at, dur: open ? 0.22 : 0.035, filter: 'highpass', freq: 7500, gain: g, pan })
export function rim(s: Synth, at = 0, g = 0.1, pan = 0) {
  rec(s, 'rim', () => drum(s, 'rim', 37, at, g * 0.9, { pan }), () => rimSynth(s, at, g, pan))
}
function rimSynth(s: Synth, at: number, g: number, pan: number) {
  osc(s, { type: 'triangle', hz: 1650, dur: 0.03, gain: g * 0.6, at, pan, attack: 0.001 })
  hiss(s, { at, dur: 0.015, freq: 2200, q: 4, gain: g, pan })
}
/** A crash cymbal; `rev` swells it backwards into `at + dur` (the pull into a hit). */
export function crash(s: Synth, at = 0, dur = 1.1, g = 0.05, rev = false) {
  if (rev) hiss(s, { at, dur, filter: 'highpass', freq: 3000, to: 8000, attack: dur * 0.96, gain: g })
  else rec(s, 'crash', () => drum(s, 'crash', 49, at, g * 1.2, { dur, release: Math.min(0.6, dur * 0.5), wet: 0.2 }),
    () => hiss(s, { at, dur, filter: 'highpass', freq: 4500, gain: g, wet: 0.2 }))
}

// ── bass ──

/** The 808: a sine dropping onto its note (or gliding from another), with its second harmonic for phones. */
export function sub808(s: Synth, m: number, at = 0, dur = 0.6, g = 0.35, from?: number) {
  const f = midiHz(m)
  if (from !== undefined) osc(s, { m: from, to: m, glide: 0.1, dur, gain: g, at, attack: 0.004 })
  else osc(s, { hz: f * 1.5, toHz: f, glide: 0.04, dur, gain: g, at, attack: 0.004 })
  osc(s, { type: 'triangle', hz: f * 2, toHz: from !== undefined ? f * 2 : undefined, dur: dur * 0.8, lp: 900, gain: g * 0.35, at, attack: 0.004 })
}
/** A bass stab: a saw and a square an octave down through a snapping low-pass. */
export function bassStab(s: Synth, m: number, at = 0, dur = 0.22, g = 0.1, pan = 0) {
  osc(s, { type: 'sawtooth', m, dur, lp: 2600, lpTo: 220, q: 4, gain: g, at, detune: 8, pan })
  osc(s, { type: 'square', m: m - 12, dur, lp: 1800, lpTo: 180, q: 2, gain: g * 0.6, at, detune: -8, pan })
}

// ── melody ──

/** A synth stab: a chord of detuned saws (or squares) through one low-pass that snaps shut. */
export function stab(s: Synth, ms: number[], at = 0, o: O & { dur?: number; wave?: OscillatorType; bright?: number; attack?: number; release?: number } = {}) {
  const { ctx } = s, t = ctx.currentTime + at
  const dur = o.dur ?? 0.18, bright = o.bright ?? 1
  const lp = ctx.createBiquadFilter(), g = ctx.createGain()
  lp.type = 'lowpass'; lp.Q.value = 2
  lp.frequency.setValueAtTime(500 + 6000 * bright, t)
  lp.frequency.exponentialRampToValueAtTime(500 + 900 * bright, t + Math.min(dur, 0.16))
  shape(g.gain, t, (o.gain ?? 0.12) * s.gain, o.attack ?? 0.003, dur, o.release)
  lp.connect(g)
  s.route(g, { pan: o.pan, wet: o.wet ?? DRY })
  const pair = ms.length <= 3
  for (const m of ms) for (const d of pair ? [-12, 12] : [0]) {
    const v = ctx.createOscillator(), vg = ctx.createGain()
    v.type = o.wave ?? 'sawtooth'
    v.frequency.value = s.hz(midiHz(m))
    v.detune.value = d
    vg.gain.value = 1 / Math.sqrt(ms.length * (pair ? 2 : 1))
    v.connect(vg).connect(lp)
    v.start(t); v.stop(t + dur + 0.05)
  }
}
/** A plucked synth note, rounded (a 3 ms attack, never a click). */
export const pluck = (s: Synth, m: number, at = 0, o: O & { dur?: number; wave?: OscillatorType; cut?: number } = {}) =>
  osc(s, { type: o.wave ?? 'square', m, dur: o.dur ?? 0.18, lp: o.cut ?? 2600, lpTo: (o.cut ?? 2600) / 4, lpTime: 0.1, gain: o.gain ?? 0.06, at, pan: o.pan, wet: o.wet })
/** An FM bell. */
export const bell = (s: Synth, m: number, at = 0, o: O & { dur?: number; index?: number; ratio?: number } = {}) =>
  s.fm(midiHz(m), { ratio: o.ratio ?? 3.5, index: o.index ?? 3, dur: o.dur ?? 0.5, gain: o.gain ?? 0.06, at, pan: o.pan, wet: o.wet ?? DRY })
/** KA-CHING: two square coins, C6 then F6. */
export function coin(s: Synth, at = 0, g = 0.04, pan = 0.2) {
  pluck(s, N.C6, at, { dur: 0.07, cut: 7000, gain: g, pan })
  pluck(s, N.F6, at + 0.07, { dur: 0.3, cut: 7000, gain: g, pan })
}
/** A supersaw chord swelling in (three detuned saws a note). */
export function supersaw(s: Synth, ms: number[], at = 0, o: O & { dur?: number; attack?: number; cut?: number } = {}) {
  const { ctx } = s, t = ctx.currentTime + at, dur = o.dur ?? 0.8
  const lp = ctx.createBiquadFilter(), g = ctx.createGain()
  lp.type = 'lowpass'; lp.frequency.value = o.cut ?? 3000; lp.Q.value = 0.7
  shape(g.gain, t, (o.gain ?? 0.08) * s.gain, o.attack ?? 0.2, dur, Math.min(0.3, dur * 0.4))
  lp.connect(g)
  s.route(g, { pan: o.pan, wet: o.wet ?? 0.15 })
  for (const m of ms.slice(0, 3)) for (const d of [-15, 0, 15]) {
    const v = ctx.createOscillator(), vg = ctx.createGain()
    v.type = 'sawtooth'; v.frequency.value = s.hz(midiHz(m)); v.detune.value = d
    vg.gain.value = 1 / Math.sqrt(Math.min(3, ms.length) * 3)
    v.connect(vg).connect(lp)
    v.start(t); v.stop(t + dur + 0.05)
  }
}
/** A rhodes chord (electric piano). */
export const rhodes = (s: Synth, ms: number[], at = 0, o: O & { dur?: number; attack?: number } = {}) =>
  rec(s, 'keys', () => ms.slice(0, 3).forEach((m, i) => note(s, COMIC, 'keys', m, { at: at + i * 0.012, dur: o.dur ?? 0.6, attack: o.attack, release: 0.25, vel: 0.6, gain: (o.gain ?? 0.08) * 0.75 / Math.sqrt(ms.length), pan: (o.pan ?? 0) + (i - 1) * 0.15, wet: o.wet ?? 0.15 })),
    () => rhodesSynth(s, ms, at, o))
const rhodesSynth = (s: Synth, ms: number[], at: number, o: O & { dur?: number; attack?: number }) =>
  ms.slice(0, 3).forEach((m, i) => epiano(s, midiHz(m), { at: at + i * 0.012, dur: o.dur ?? 0.6, attack: o.attack, gain: (o.gain ?? 0.08) / Math.sqrt(ms.length), pan: o.pan, wet: o.wet ?? 0.15 }))
/** A vocal chop. */
export const vox = (s: Synth, ms: number[], at = 0, o: O & { dur?: number; vowel?: 'a' | 'e' | 'o' | 'u'; to?: 'a' | 'e' | 'o' | 'u'; attack?: number } = {}) =>
  formantChoir(s, ms.map(midiHz), { at, dur: o.dur ?? 0.3, attack: o.attack ?? 0.02, release: 0.1, vowel: o.vowel ?? 'u', to: o.to, gain: o.gain ?? 0.1, pan: o.pan, wet: o.wet ?? 0.15 })
/** A lead synth note. */
/** The trumpet (the hook's voice), short and punchy; the square lead stands in. */
export const trumpet = (s: Synth, m: number, at = 0, o: O & { dur?: number } = {}) =>
  rec(s, 'trumpet', () => note(s, COMIC, 'trumpet', m, { at, dur: o.dur ?? 0.2, release: 0.06, vel: 0.9, gain: (o.gain ?? 0.07) * 1.6, pan: o.pan, wet: o.wet ?? DRY }),
    () => lead(s, m, at, { dur: o.dur, wave: 'square', gain: o.gain, pan: o.pan, wet: o.wet }))
/** A brass section stab (the chord's top three notes), with the synth stab standing in. */
export function brass(s: Synth, ms: number[], at = 0, o: O & { dur?: number } = {}) {
  rec(s, 'brass', () => chordOf(s, COMIC, 'brass', ms.slice(-3), { at, dur: o.dur ?? 0.25, release: 0.12, vel: 0.95, gain: (o.gain ?? 0.12) * 1.6, pan: o.pan, wet: o.wet ?? DRY, spread: 0.4 }),
    () => stab(s, ms, at, { dur: o.dur, gain: o.gain, pan: o.pan, wet: o.wet }))
}
/** The orchestra hit (BWAAM) on one note, for the biggest panels. */
export function orch(s: Synth, m: number, at = 0, o: O & { dur?: number } = {}) {
  rec(s, 'orchHit', () => note(s, COMIC, 'orchHit', m, { at, dur: o.dur ?? 0.6, release: 0.3, vel: 1, gain: (o.gain ?? 0.12) * 1.6, pan: o.pan, wet: o.wet ?? 0.2 }),
    () => stab(s, [m - 12, m, m + 7], at, { dur: o.dur ?? 0.3, gain: o.gain, wet: o.wet }))
}
export const lead = (s: Synth, m: number, at = 0, o: O & { dur?: number; wave?: 'sawtooth' | 'square'; from?: number } = {}) =>
  leadVoice(s, midiHz(m), { at, dur: o.dur ?? 0.2, wave: o.wave ?? 'square', unison: 2, from: o.from !== undefined ? midiHz(o.from) : undefined, gain: o.gain ?? 0.07, pan: o.pan, wet: o.wet ?? DRY })

// ── the printed words ──

/** ZAP: a square diving, with an FM fizz. */
export function zap(s: Synth, at = 0, o: O & { from?: number; to?: number; dur?: number } = {}) {
  const from = o.from ?? 2600, to = o.to ?? 260, dur = o.dur ?? 0.14, g = o.gain ?? 0.06
  osc(s, { type: 'square', hz: from, toHz: to, dur, lp: 5000, gain: g, at, pan: o.pan })
  s.fm(from, { to, ratio: 3.3, index: 5, dur, gain: g * 0.6, at, pan: o.pan, wet: DRY })
}
/** WHOOSH: noise swept across the panel, left to right (or back), with a pitched edge so it reads as a word. */
export function whoosh(s: Synth, at = 0, o: O & { dur?: number; from?: number; to?: number; panTo?: number } = {}) {
  const dur = o.dur ?? 0.35, g = o.gain ?? 0.05
  hiss(s, { at, dur, freq: o.from ?? 3000, to: o.to ?? 700, q: 1.4, attack: dur * 0.4, gain: g, pan: o.pan ?? 0.3, panTo: o.panTo ?? -0.3 })
  s.swept({ at, from: o.from ?? 3000, to: o.to ?? 700, dur, type: 'sawtooth', freq: 110, q: 6, attack: dur * 0.4, gain: g * 0.3, pan: o.pan, wet: DRY })
}
/** A riser into `at + dur`: a saw climbing through an opening filter, noise swelling, snare ticks speeding up. */
export function riser(s: Synth, m: number, at = 0, dur = 0.5, o: O & { semis?: number; ticks?: boolean } = {}) {
  const g = o.gain ?? 0.05
  osc(s, { type: 'sawtooth', m, to: m + (o.semis ?? 12), dur, lp: 400, lpTo: 6000, attack: dur * 0.9, release: 0.02, gain: g * 0.6, at })
  hiss(s, { at, dur, filter: 'highpass', freq: 500, to: 7000, attack: dur * 0.96, gain: g })
  if (o.ticks !== false) [0, 0.4, 0.6, 0.75, 0.85, 0.92].forEach((k, i) =>
    hiss(s, { at: at + dur * k, dur: 0.05, freq: 1800, gain: g * (0.3 + i * 0.13) }))
}
/** A scratch: a saw and noise following the record's hand (WIKA: back, forth, back, forth). */
export const WIKA = [0.4, 1.6, 0.6, 1.9, 0.3]
export function scratch(s: Synth, at = 0, o: O & { dur?: number; shape?: number[]; base?: number } = {}) {
  // the record pulled back (the hand's last move falls) or pushed (it rises); a higher base plays the record faster
  const sh = o.shape ?? WIKA, name = sh[sh.length - 1] < sh[0] ? 'scratchOut' : 'scratchIn'
  const shift = Math.max(-7, Math.min(7, 12 * Math.log2((o.base ?? 220) / 220)))
  rec(s, name, () => drum(s, name, name === 'scratchIn' ? 29 : 30, at, (o.gain ?? 0.05) * 2, { shift, pan: o.pan, dur: (o.dur ?? 0.22) + 0.12, release: 0.06 }),
    () => scratchSynth(s, at, o))
}
function scratchSynth(s: Synth, at: number, o: O & { dur?: number; shape?: number[]; base?: number }) {
  const { ctx } = s, t = ctx.currentTime + at, dur = o.dur ?? 0.22, base = o.base ?? 220, sh = o.shape ?? WIKA, g = o.gain ?? 0.05
  const v = ctx.createOscillator(), vg = ctx.createGain()
  v.type = 'sawtooth'
  v.frequency.setValueCurveAtTime(Float32Array.from(sh, k => s.hz(base * k)), t, dur)
  shape(vg.gain, t, g * s.gain, 0.01, dur, 0.03)
  v.connect(vg)
  s.route(vg, { pan: o.pan, wet: DRY })
  v.start(t); v.stop(t + dur + 0.05)
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), ng = ctx.createGain()
  src.buffer = noiseBuf(ctx)
  f.type = 'bandpass'; f.Q.value = 3
  f.frequency.setValueCurveAtTime(Float32Array.from(sh, k => base * 4 * k), t, dur)
  shape(ng.gain, t, g * 1.4 * s.gain, 0.01, dur, 0.03)
  src.connect(f).connect(ng)
  s.route(ng, { pan: o.pan, wet: DRY })
  src.start(t, 0.5); src.stop(t + dur + 0.03)
}
/** VWOOMP: notes winding down like a record stopped by hand. */
export const tapeStop = (s: Synth, ms: number[], at = 0, o: O & { dur?: number; wave?: OscillatorType } = {}) =>
  ms.forEach(m => osc(s, { type: o.wave ?? 'sawtooth', m, toHz: midiHz(m) * 0.18, dur: o.dur ?? 0.35, lp: 5000, lpTo: 250, release: (o.dur ?? 0.35) * 0.25, gain: (o.gain ?? 0.07) / Math.sqrt(ms.length), at, pan: o.pan, wet: o.wet }))
/** The record spun up to speed. */
export const spinUp = (s: Synth, ms: number[], at = 0, o: O & { dur?: number; wave?: OscillatorType } = {}) =>
  ms.forEach(m => osc(s, { type: o.wave ?? 'sawtooth', hz: midiHz(m) * 0.25, to: m, dur: o.dur ?? 0.25, lp: 600, lpTo: 5000, attack: (o.dur ?? 0.25) * 0.7, release: 0.04, gain: (o.gain ?? 0.06) / Math.sqrt(ms.length), at, pan: o.pan, wet: o.wet }))
/** THWIP: a quick sine flick up (or down) with a crack of air. */
export function thwip(s: Synth, at = 0, o: O & { from?: number; to?: number; dur?: number } = {}) {
  osc(s, { hz: o.from ?? 900, toHz: o.to ?? 3600, dur: o.dur ?? 0.07, gain: o.gain ?? 0.05, at, pan: o.pan, wet: o.wet })
  hiss(s, { at, dur: 0.015, filter: 'highpass', freq: 4000, gain: (o.gain ?? 0.05) * 0.5, pan: o.pan })
}
/** A glitch: square blips skipping around `ms` every other thirty-second-and-a-half (seeded, so it repeats). */
export function glitch(s: Synth, ms: number[], at = 0, o: O & { dur?: number; step?: number; seed?: number } = {}) {
  const step = o.step ?? T / 2, dur = o.dur ?? 0.3
  for (let i = 0, k = o.seed ?? 3; i * step < dur; i += 2, k = (k * 7 + 3) % 97) {
    const m = ms[k % ms.length] + [0, 12, -12][k % 3]
    pluck(s, m, at + i * step, { dur: 0.03, cut: 5000, gain: o.gain ?? 0.05, pan: ((k % 5) - 2) * 0.2 })
  }
}
/** The ink splat under a hit. */
export const splat = (s: Synth, at = 0, g = 0.05) => hiss(s, { at, dur: 0.05, freq: 1500, q: 0.7, gain: g })
/** A body thud. */
export const thud = (s: Synth, at = 0, g = 0.1) => hiss(s, { at, dur: 0.12, filter: 'lowpass', freq: 900, to: 300, gain: g })

/** POW: kick, 808 on the root, clap, a stab, a crash and the ink. `big` puts the stab through the crunch and doubles it
 *  an octave up. */
export function impact(s: Synth, root: number, chord: number[], at = 0, o: { big?: boolean; gain?: number; wave?: OscillatorType; crash?: number } = {}) {
  const g = o.gain ?? 1
  kick(s, at, 0.5 * g)
  sub808(s, root, at, 0.7, 0.3 * g)
  clap(s, at, 0.24 * g)
  // the brass section on the chord; a big hit adds the orchestra hit and a crunched synth stab for grit
  brass(s, chord, at, { dur: 0.3, gain: 0.13 * g })
  if (o.big) {
    orch(s, chord[chord.length - 1], at, { gain: 0.12 * g })
    stab(crunch(s, 5, 2.5), chord, at, { dur: 0.22, gain: 0.06 * g, wave: o.wave })
  }
  crash(s, at, o.crash ?? 0.8, 0.05 * g)
  splat(s, at, 0.05 * g)
}
