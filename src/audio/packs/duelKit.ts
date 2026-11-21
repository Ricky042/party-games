// The Duel pack's building blocks: the scale, and small themed textures (rain, thunder, a crowd, gulls, an owl, water,
// a chisel yard, hooves, a marching legion) that the cues and the scenes' scores are made of.

import type { Synth } from '../synth'

const D4 = 293.66
/** D Phrygian dominant (D Eb F# G A Bb C): the Nile's scale. Semitones from D. */
const SCALE = [0, 1, 4, 5, 7, 8, 10]
/** Scale degree i as a frequency: 0 is D4, 7 is D5, -7 is D3. */
export const deg = (i: number) => D4 * Math.pow(2, (SCALE[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7)) / 12)
export const st = (k: number) => D4 * Math.pow(2, k / 12)
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]

export const lyre = (s: Synth, f: number, at = 0, g = 0.14, pan = 0) => s.string(f, { at, gain: g, bright: 0.55, dur: 1.6, pan })
export const oud = (s: Synth, f: number, at = 0, g = 0.16, pan = 0) => s.string(f, { at, gain: g, bright: 0.3, dur: 1.3, pan })
/** A run of strings up or down the scale degrees. */
export const harp = (s: Synth, degs: number[], at = 0, step = 0.08, g = 0.12, pan = 0) =>
  degs.forEach((d, i) => s.string(deg(d), { at: at + i * step, gain: g, bright: 0.5, dur: 2, pan: pan + (i / Math.max(1, degs.length - 1) - 0.5) * 0.6 }))

/** Drums from a pattern: D dum (deep), t tek (rim), s slap, . rest. */
export function drums(s: Synth, pattern: string, at: number, step: number, g = 0.3, freq = 95) {
  [...pattern].forEach((c, i) => {
    const t = at + i * step
    if (c === 'D') s.drum({ at: t, gain: g, freq, skin: 'deep' })
    else if (c === 't') s.drum({ at: t, gain: g * 0.7, freq: freq * 2.6, skin: 'tek' })
    else if (c === 's') s.drum({ at: t, gain: g * 0.6, freq, skin: 'slap' })
  })
}

/** Noise that swells and fades over `dur`: rain, wind, surf, a crowd. */
export function bed(s: Synth, o: { filter?: BiquadFilterType; freq?: number; q?: number; gain: number; at?: number; dur: number; attack?: number; release?: number; pan?: number; wet?: number; lfo?: { rate: number; depth: number } }) {
  const n = s.loopNoise({ filter: o.filter, freq: o.freq, q: o.q, gain: 1, pan: o.pan, wet: o.wet, lfo: o.lfo })
  const c = s.ctx.currentTime + (o.at ?? 0)
  const g = n.gain.gain
  const peak = o.gain * s.gain
  g.setValueAtTime(0.0001, c)
  g.linearRampToValueAtTime(peak, c + (o.attack ?? o.dur * 0.3))
  g.setValueAtTime(peak, c + o.dur - (o.release ?? o.dur * 0.3))
  g.linearRampToValueAtTime(0.0001, c + o.dur)
  window.setTimeout(n.stop, ((o.at ?? 0) + o.dur) * 1000 + 250)
}

export const rain = (s: Synth, at = 0, dur = 4, g = 0.07) => bed(s, { filter: 'highpass', freq: 3200, q: 0.4, gain: g, at, dur, wet: 0.2 })
export const wind = (s: Synth, at = 0, dur = 4, g = 0.06) => bed(s, { filter: 'bandpass', freq: 500, q: 1.2, gain: g, at, dur, wet: 0.4, lfo: { rate: 0.4, depth: 0.5 } })
export const surf = (s: Synth, at = 0, dur = 4, g = 0.08) => bed(s, { filter: 'lowpass', freq: 700, q: 0.5, gain: g, at, dur, wet: 0.3, lfo: { rate: 0.22, depth: 0.7 } })
export const crowd = (s: Synth, at = 0, dur = 3, g = 0.07) => bed(s, { filter: 'bandpass', freq: 900, q: 0.5, gain: g, at, dur, attack: dur * 0.4, release: dur * 0.4, wet: 0.35, lfo: { rate: 5, depth: 0.25 } })
export const sand = (s: Synth, at = 0, dur = 3, g = 0.04) => bed(s, { filter: 'bandpass', freq: 2400, q: 0.5, gain: g * 0.6, at, dur, wet: 0.15, lfo: { rate: 0.8, depth: 0.5 } })

export function thunder(s: Synth, at = 0, g = 0.3, dur = 3) {
  s.noise({ at, dur: 0.18, gain: g * 0.8, filter: 'highpass', freq: 1500 })
  bed(s, { filter: 'lowpass', freq: 160, q: 0.7, gain: g, at: at + 0.05, dur, attack: 0.12, release: dur * 0.8, wet: 0.5 })
  s.drum({ at: at + 0.04, freq: 55, gain: g * 0.9, dur: 1 })
}

export function gulls(s: Synth, at = 0, n = 3, g = 0.05) {
  for (let i = 0; i < n; i++) {
    const t = at + i * rnd(0.25, 0.5)
    const f = rnd(1500, 2300)
    s.tone({ freq: f, to: f * 0.7, type: 'triangle', dur: 0.28, gain: g, at: t, attack: 0.03, vibrato: [60, 24], pan: rnd(-0.7, 0.7), wet: 0.4 })
  }
}

export function owl(s: Synth, at = 0, g = 0.09) {
  s.tone({ freq: 390, to: 350, type: 'sine', dur: 0.5, gain: g, at, attack: 0.12, wet: 0.5, pan: -0.4 })
  s.tone({ freq: 360, to: 300, type: 'sine', dur: 0.7, gain: g, at: at + 0.6, attack: 0.1, wet: 0.5, pan: -0.4 })
}

export function drips(s: Synth, at = 0, n = 6, dur = 3, g = 0.07) {
  for (let i = 0; i < n; i++) {
    const f = deg(rnd(7, 14) | 0) * 2
    s.tone({ freq: f * 1.5, to: f, type: 'sine', dur: 0.2, gain: g, at: at + (i / n) * dur + rnd(0, 0.2), attack: 0.002, pan: rnd(-0.8, 0.8), wet: 0.6 })
  }
}

/** Sparkles: tiny bells on the scale, scattered. */
export function sparkles(s: Synth, at = 0, n = 6, dur = 2, g = 0.07, lo = 14) {
  for (let i = 0; i < n; i++) s.bell(deg(lo + ((Math.random() * 7) | 0)), { at: at + (i / n) * dur + rnd(0, 0.15), gain: g, dur: 1.2, pan: rnd(-0.8, 0.8), wet: 0.6 })
}

/** Stone being worked: tek taps with a stone click, in a loose rhythm. */
export function chisel(s: Synth, at = 0, n = 6, step = 0.22, g = 0.14) {
  for (let i = 0; i < n; i++) {
    const t = at + i * step + rnd(0, 0.03)
    s.drum({ at: t, freq: rnd(300, 420), gain: g, skin: 'tek', pan: rnd(-0.5, 0.5) })
    s.noise({ at: t, dur: 0.025, gain: g * 0.5, filter: 'highpass', freq: 4500 })
  }
}

export const hooves = (s: Synth, at = 0, dur = 2.5, g = 0.18) => {
  const step = 0.16
  for (let i = 0; i < dur / step; i++) {
    const t = at + i * step
    s.drum({ at: t, freq: 130, gain: g * (i % 3 === 0 ? 1 : 0.7), skin: i % 3 === 2 ? 'slap' : 'tek', pan: Math.sin(i / 4) * 0.5 })
  }
}

/** A legion marching: a steady dum . tek drum and a rattle of kit. */
export function march(s: Synth, at = 0, bars = 3, g = 0.26) {
  for (let b = 0; b < bars; b++) {
    drums(s, 'D.tD.t.', at + b * 0.84, 0.12, g, 80)
    s.rattle({ at: at + b * 0.84, dur: 0.4, count: 4, freq: 3000, gain: 0.03 })
  }
}

/** The held chord under a scene: a choir-like pad on scale degrees. */
export const choir = (s: Synth, degs: number[], at: number, dur: number, g = 0.12, bright = 0.35) =>
  s.pad(degs.map(deg), { at, dur, gain: g, attack: dur * 0.4, bright, wet: 0.7 })

export const phrase = (s: Synth, notes: [number, number][], at = 0, g = 0.14) => {
  let t = at
  for (const [d, len] of notes) { s.flute(deg(d), { at: t, dur: len * 1.1, gain: g, wet: 0.6 }); t += len }
}

export { rnd, pick }
