// War of Light's shared kit: the recorded bank, note names, and the hybrid gestures every big cue is built from. The
// orchestra (the bank) carries the Oath and the weight; synthesis carries the rings' power: an FM ring charge, noise risers,
// crashes and whooshes. Phones lose most energy under ~300 Hz, so every hit has a layer above that (horn, violins, choir,
// a noise crack or glock); timpani, low cellos and sines are weight only.

import type { Synth } from '../synth'
import { DC_WOL_BANK } from '../banks/dcWol'
import { SampleBank, midiHz, note } from '../sampler'
import type { NoteOpts } from '../sampler'
import { n } from './dcThemes'

export const WOL = new SampleBank(DC_WOL_BANK)
export { n }

/** Note names as MIDI numbers: N.G4, N.Cs5 (C sharp), N.Bb3 (B flat). */
export const N: Record<string, number> = new Proxy({} as Record<string, number>, {
  get: (_t, k: string) => n(k.replace('s', '#')),
})

/** The Oath: G A B C# D, and its cells, from a G (MIDI) root. */
export const oath = (g: number) => [g, g + 2, g + 4, g + 6, g + 7]
export const sigh = (g: number) => [g + 7, g + 6, g + 4]
export const fifths = (g: number) => [g, g + 7, g + 12]
/** G Lydian from a G, `count` notes up. */
export const lydian = (g: number, count: number) => {
  const steps = [0, 2, 4, 6, 7, 9, 11]
  return Array.from({ length: count }, (_, i) => g + 12 * Math.floor(i / 7) + steps[i % 7])
}

/** The ring charging: FM tones on a chord swelling into `at + dur`, with a resonant sweep rising under them. */
export function charge(s: Synth, midis: number[], o: { at?: number; dur?: number; gain?: number; pan?: number } = {}) {
  const at = o.at ?? 0, dur = o.dur ?? 0.35, gain = o.gain ?? 0.07
  midis.forEach((m, i) => s.fm(midiHz(m), { at: at + i * 0.012, ratio: 1, index: 2.2, attack: dur * 0.85, dur: dur + 0.25, gain: gain / Math.sqrt(midis.length), decayIndex: false, pan: (o.pan ?? 0) + (i - (midis.length - 1) / 2) * 0.15, wet: 0.35 }))
  s.swept({ at, from: 300, to: 2400, dur: dur + 0.05, type: 'triangle', gain: gain * 1.4, freq: midiHz(midis[0] - 24), q: 6, attack: dur * 0.8 })
}

/** A noise riser: band-passed noise sweeping up and swelling into its end. */
export function riser(s: Synth, o: { at?: number; dur?: number; from?: number; to?: number; gain?: number; pan?: number } = {}) {
  const dur = o.dur ?? 0.4
  s.noise({ at: o.at, dur, freq: o.from ?? 400, to: o.to ?? 3500, q: 1.2, attack: dur * 0.92, gain: o.gain ?? 0.05, pan: o.pan, wet: 0.3 })
}

/** A noise crash: bright, high-passed, falling away (the crack that carries a hit on a phone). */
export function crash(s: Synth, o: { at?: number; dur?: number; gain?: number; pan?: number } = {}) {
  s.noise({ at: o.at, dur: o.dur ?? 1.1, filter: 'highpass', freq: 2200, to: 5000, q: 0.5, attack: 0.004, gain: o.gain ?? 0.05, pan: o.pan, wet: 0.45 })
}

/** A whoosh across the field: noise swept from `from` to `to` Hz. */
export function whoosh(s: Synth, o: { at?: number; dur?: number; from?: number; to?: number; gain?: number; pan?: number } = {}) {
  const dur = o.dur ?? 0.3
  s.noise({ at: o.at, dur, freq: o.from ?? 3000, to: o.to ?? 600, q: 1.5, attack: dur * 0.4, gain: o.gain ?? 0.05, pan: o.pan, wet: 0.25 })
}

/** One-shot notes one after another (harp runs, pizzicato, glockenspiel), each held at most `ring` seconds. */
export function run(s: Synth, inst: string, midis: number[], o: NoteOpts & { step?: number; ring?: number; spread?: number } = {}) {
  const step = o.step ?? 0.04
  midis.forEach((m, i) => note(s, WOL, inst, m, {
    ...o, at: (o.at ?? 0) + i * step, dur: o.ring ?? 0.7,
    pan: (o.pan ?? 0) + (midis.length > 1 ? (i / (midis.length - 1) - 0.5) * (o.spread ?? 0.5) : 0),
  }))
}
