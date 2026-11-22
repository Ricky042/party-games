// The DC pack's building blocks: a comic-book orchestra. Brass (horn), timpani, pizzicato and harp (plucked string),
// glockenspiel, celesta and vibraphone (FM bells), choir pads, a theremin, a tonal "crash" (gong metal, no cymbal noise),
// and pitched sweeps for every whoosh, zap and rip. NOTHING here is noise: no s.noise, s.loopNoise, s.rattle, s.flute,
// s.gong (its thump is a noise burst) or s.drum with the deep skin (also a noise burst). A test spies on all of them.

import type { Synth } from '../synth'

/** Pitch classes. */
export const P = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 } as const
/** MIDI note to Hz. */
export const mhz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)
/** A pitch class in an octave (C4 = middle C) as Hz. */
export const N = (pc: number, oct: number) => mhz(12 * (oct + 1) + pc)
/** A frequency shifted by semitones. */
export const up = (f: number, semis: number) => f * Math.pow(2, semis / 12)
/** A chord from semitone offsets above a root frequency. */
export const chordOf = (root: number, semis: number[]) => semis.map(k => up(root, k))
export const MAJ = [0, 4, 7]
export const MIN = [0, 3, 7]
export const FIFTH = [0, 7]

/** Plucked string, short and bright: pizzicato. */
export const pizz = (s: Synth, f: number, at = 0, g = 0.11, pan = 0) => s.string(f, { at, gain: g, bright: 0.8, dur: 0.3, pan })
/** A tuned tek: a tiny pitched rim tap (marimba-ish). */
export const tek = (s: Synth, f: number, at = 0, g = 0.12, pan = 0) => s.drum({ skin: 'tek', freq: f, at, gain: g, pan })
/** A run of harp strings. */
export const harpGl = (s: Synth, freqs: number[], at = 0, step = 0.07, g = 0.1, pan = 0) =>
  freqs.forEach((f, i) => s.string(f, { at: at + i * step, gain: g, bright: 0.5, dur: 1.6, pan: pan + (i / Math.max(1, freqs.length - 1) - 0.5) * 0.5 }))
/** Glockenspiel: bright FM bell, ratio 3.5. */
export const glock = (s: Synth, f: number, at = 0, g = 0.1, dur = 0.9, pan = 0) =>
  s.fm(f, { ratio: 3.5, index: 1.5, dur, gain: g, at, pan, wet: 0.35 })
/** Celesta: softer, ratio 4, with a small bell on top. */
export const celesta = (s: Synth, f: number, at = 0, g = 0.09, dur = 1.1, pan = 0) => {
  s.fm(f, { ratio: 4, index: 1.1, dur, gain: g, at, pan, wet: 0.4 })
  s.bell(f * 2, { at, gain: g * 0.3, dur: dur * 0.8, pan, wet: 0.4 })
}
/** Vibraphone: a mellow FM bar. */
export const vibes = (s: Synth, f: number, at = 0, g = 0.09, dur = 1.2) =>
  s.fm(f, { ratio: 4, index: 0.6, dur, gain: g, at, wet: 0.35 })
/** Brass chord stab: a sharp attack. */
export const brassStab = (s: Synth, freqs: number[], at = 0, g = 0.14, dur = 0.5) =>
  freqs.forEach(f => s.horn(f, { at, dur, gain: g / Math.sqrt(freqs.length), attack: 0.015 }))
/** A tonal crash: gong-style metal partials, a pitched stand-in for a cymbal. */
const CRASH: [number, number][] = [[1, 1], [1.34, 0.9], [1.78, 0.8], [2.31, 0.7], [2.97, 0.55], [3.8, 0.45], [5.1, 0.3]]
export const crash = (s: Synth, f = 520, at = 0, g = 0.1, dur = 1.6) => s.metal(f, { at, gain: g, dur, partials: CRASH, wet: 0.5 })
/** A big orchestra hit: brass chord, timpani and a tonal crash. */
export const orchHit = (s: Synth, root: number, chord: number[], at = 0, g = 0.16, dur = 0.7) => {
  brassStab(s, chordOf(root, chord), at, g, dur)
  s.timp(root / 2, { at, gain: g * 1.6, dur: dur + 0.3 })
  crash(s, root * 2, at, g * 0.45, dur + 0.7)
}
/** A timpani roll that gets faster (accel < 1) and louder. */
export const timpRoll = (s: Synth, f: number, n: number, at = 0, step = 0.1, accel = 0.9, g = 0.22) => {
  let t = at
  let d = step
  for (let i = 0; i < n; i++) { s.timp(f, { at: t, gain: g * (0.5 + 0.5 * (i / Math.max(1, n - 1))), dur: 0.35 }); t += d; d *= accel }
  return t
}
/** A tom: a short tuned thump (or a tek when high). */
export const tom = (s: Synth, f: number, at = 0, g = 0.22, tekish = false) =>
  tekish ? tek(s, f, at, g) : s.timp(f, { at, gain: g, dur: 0.32 })
/** A pitched whoosh, zap or rip. */
export const zapSweep = (s: Synth, from: number, to: number, dur = 0.3, at = 0, g = 0.14, type: 'sawtooth' | 'square' | 'triangle' = 'sawtooth', freq = 110) =>
  s.swept({ from, to, dur, at, gain: g, type, freq, q: 8, wet: 0.3 })
/** A theremin: a sine with a late, wide vibrato and a glide. */
export const theremin = (s: Synth, f: number, at = 0, dur = 1.2, g = 0.1, to?: number, pan = 0) =>
  s.tone({ freq: f, to, type: 'sine', dur, gain: g, at, attack: Math.min(0.25, dur * 0.3), vibrato: [f * 0.014, 5.5], wet: 0.5, pan })
/** A low bell with a gong's metal under it (no noise thump: a timpani instead). */
const GONGP: [number, number][] = [[1, 1], [1.47, 0.85], [2.09, 0.7], [2.57, 0.55], [3.6, 0.4], [4.9, 0.3]]
export const knell = (s: Synth, f: number, at = 0, g = 0.12, dur = 2.6) => {
  s.bell(f, { at, gain: g, dur, wet: 0.6 })
  s.metal(f * 0.5, { at, gain: g * 0.6, dur: dur * 1.1, partials: GONGP, wet: 0.6 })
  s.timp(f / 2, { at, gain: g * 1.4, dur: 0.8 })
}
/** Glass: a smooth FM tone with a slow attack. */
export const glass = (s: Synth, f: number, at = 0, g = 0.09, dur = 1.6, pan = 0) => {
  s.fm(f, { ratio: 1, index: 0.4, dur, attack: 0.06, gain: g, at, pan, wet: 0.6, decayIndex: false })
  s.fm(f * 2.01, { ratio: 1, index: 0.2, dur: dur * 0.6, attack: 0.04, gain: g * 0.35, at, pan, wet: 0.6 })
}
/** A lub-dub heartbeat from timpani. */
export const heartbeat = (s: Synth, at = 0, g = 0.2, f = 58) => {
  s.timp(f, { at, gain: g, dur: 0.3 })
  s.timp(f * 0.9, { at: at + 0.2, gain: g * 0.7, dur: 0.3 })
}
/** A siren: two slow sine glides, a fourth apart, rising and falling. */
export const siren = (s: Synth, at = 0, dur = 2, g = 0.05, lo = 440, hi = 620) => {
  s.tone({ freq: lo, to: hi, type: 'sine', dur: dur / 2, gain: g, at, attack: 0.2, wet: 0.7 })
  s.tone({ freq: hi, to: lo, type: 'sine', dur: dur / 2, gain: g, at: at + dur / 2, attack: 0.05, wet: 0.7 })
  s.tone({ freq: lo * 1.34, to: hi * 1.34, type: 'sine', dur: dur / 2, gain: g * 0.6, at, attack: 0.2, wet: 0.7 })
  s.tone({ freq: hi * 1.34, to: lo * 1.34, type: 'sine', dur: dur / 2, gain: g * 0.6, at: at + dur / 2, attack: 0.05, wet: 0.7 })
}
/** A coin: a pair of very high bells. */
export const coin = (s: Synth, at = 0, g = 0.08, f = 2400) => {
  s.bell(f, { at, gain: g, dur: 0.7, wet: 0.35 })
  s.bell(f * 1.5, { at: at + 0.06, gain: g * 0.8, dur: 0.7, wet: 0.35 })
}
/** A choir-like pad. */
export const choirPad = (s: Synth, freqs: number[], at = 0, dur = 1.5, g = 0.1, bright = 0.35) =>
  s.pad(freqs, { at, dur, gain: g, attack: dur * 0.4, bright, wet: 0.7 })
/** A comic trombone wah: a horn that slides, with vibrato. */
export const wah = (s: Synth, f: number, to: number, at = 0, dur = 0.4, g = 0.11) =>
  s.tone({ freq: f, to, type: 'sawtooth', dur, gain: g, at, attack: 0.03, vibrato: [f * 0.02, 6], wet: 0.3 })
/** Ring charge: an FM swell that settles into a chord (a Lantern ring). */
export const ringCharge = (s: Synth, root: number, chord: number[], at = 0, g = 0.1, dur = 1.2) => {
  s.fm(root, { ratio: 2, index: 2.5, dur, attack: dur * 0.5, gain: g, at, wet: 0.5, decayIndex: true })
  chord.forEach(k => s.fm(up(root, k), { ratio: 3, index: 0.8, dur: dur * 0.9, attack: dur * 0.4, gain: g * 0.5, at: at + dur * 0.3, wet: 0.5 }))
}
export const rnd = (a: number, b: number) => a + Math.random() * (b - a)
