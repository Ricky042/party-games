// Home's kit: the bank, the notes and chords of the room, and the instruments the Home pack and its bed play (see home.ts).

import type { Synth } from '../synth'
import { SampleBank, note, wantBank } from '../sampler'
import { HOME_BANK } from '../banks/home'

/** The Home bank: fetched when Home is first up and sound is unlocked. */
export const HOME = new SampleBank(HOME_BANK)
export const wantHome = () => wantBank(HOME)

/** MIDI numbers for the notes Home uses. */
export const M = {
  F1: 29, C2: 36, D2: 38, F2: 41, A2: 45, Bb2: 46, C3: 48, D3: 50,
  F3: 53, G3: 55, A3: 57, Bb3: 58, C4: 60, D4: 62, E4: 64, F4: 65, G4: 67, Ab4: 68, A4: 69, Bb4: 70,
  C5: 72, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81, Bb5: 82, C6: 84, D6: 86, E6: 88, F6: 89,
} as const

/** The four chords of the room, vibraphone voicings (no root: the bass has it). */
export const CHORDS = {
  Fmaj9: { bass: M.F2, vibes: [M.A3, M.E4, M.G4, M.C5] },
  Dm9: { bass: M.D2, vibes: [M.F3, M.C4, M.E4, M.A4] },
  Bbmaj9: { bass: M.Bb2 - 12, vibes: [M.D4, M.A4, M.C5, M.F5] },
  C9sus: { bass: M.C2, vibes: [M.Bb3, M.D4, M.F4, M.G4] },
  Am7: { bass: M.A2 - 12, vibes: [M.G3, M.C4, M.E4, M.G4] },
} as const

export interface O { at?: number; gain?: number; pan?: number; wet?: number; vel?: number; dur?: number }

/** A wooden knock at its own pitch, whatever the cue's pitch option; its synth stand-in until the file has decoded. */
export function wood(s: Synth, name: 'blockHi' | 'blockLo' | 'claves', o: O = {}) {
  const key = name === 'blockHi' ? 76 : name === 'blockLo' ? 77 : 75
  if (HOME.ready(name)) { note(s, HOME, name, key - s.pitch, { vel: 0.6, wet: 0.06, ...o }); return }
  void HOME.load(s.ctx, [name]).catch(() => {})
  const f = (name === 'blockHi' ? 1180 : name === 'blockLo' ? 820 : 2400) * s.vary(0.02)
  const g = (o.gain ?? 0.5) * 0.28
  s.tone({ freq: f / Math.pow(2, s.pitch / 12), type: 'sine', dur: 0.05, gain: g, attack: 0.001, at: o.at, pan: o.pan, wet: 0.05 })
  s.tone({ freq: (f * 2.7) / Math.pow(2, s.pitch / 12), type: 'sine', dur: 0.025, gain: g * 0.35, attack: 0.001, at: o.at, pan: o.pan, wet: 0.05 })
}

/** A brush across the felt; its stand-in is a short soft noise. */
export function brush(s: Synth, o: O = {}) {
  if (HOME.ready('brush')) { note(s, HOME, 'brush', 38 - s.pitch, { vel: 0.5, wet: 0.1, ...o }); return }
  void HOME.load(s.ctx, ['brush']).catch(() => {})
  s.noise({ dur: 0.18, gain: (o.gain ?? 0.5) * 0.08, filter: 'bandpass', freq: 3200, to: 1800, q: 0.7, attack: 0.03, at: o.at, pan: o.pan, wet: 0.1 })
}

export const vibe = (s: Synth, m: number, o: O = {}) => note(s, HOME, 'vibes', m, { vel: 0.55, wet: 0.3, ...o })
export const cel = (s: Synth, m: number, o: O = {}) => note(s, HOME, 'celesta', m, { vel: 0.5, wet: 0.35, ...o })
export const bass = (s: Synth, m: number, o: O = {}) => note(s, HOME, 'bass', m, { vel: 0.6, wet: 0.1, ...o })

/** A chord on the vibes, rolled upward a little (a mallet across the bars), `roll` seconds between notes. */
export function roll(s: Synth, ms: readonly number[], o: O & { roll?: number } = {}) {
  const step = o.roll ?? 0.035
  ms.forEach((m, i) => vibe(s, m, { ...o, at: (o.at ?? 0) + i * step, pan: (i / Math.max(1, ms.length - 1) - 0.5) * 0.5, gain: (o.gain ?? 0.4) / Math.sqrt(ms.length) }))
}

