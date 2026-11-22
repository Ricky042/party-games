// The nine Lantern corps as comic colours: each corps has a stab (its chord and timbre) and a word (its sound effect).
// A ring cue (`ring:<corps>`, under a second) is the colour and the word over a soft kick; commanders' calls and the
// bed's far-off flares use the same colours.

import type { CueFn } from '../types'
import type { Synth } from '../synth'
import { DC_CORPS } from '../derive/dcCues'
import { N, T, bell, coin, crash, crunch, gate, kick, midiHz, osc, pluck, pent, rhodes, spinUp, stab, sub808, supersaw, tapeStop, thwip, vox } from './dcWolKit'

export interface Corps {
  /** the colour's stab at `at` (the hit) */
  stab: (s: Synth, at: number, g?: number) => void
  /** the corps's word, a short gesture from `at` */
  word: (s: Synth, at: number, g?: number) => void
}

export const CORPS: Record<typeof DC_CORPS[number], Corps> = {
  /** Will: a bright square power chord. VMMM: spun up into it. */
  green: {
    stab: (s, at, g = 1) => stab(s, [N.G3, N.D4, N.G4], at, { wave: 'square', dur: 0.25, gain: 0.12 * g }),
    word: (s, at, g = 1) => { spinUp(s, [N.G4, N.D5], at, { dur: 0.22, gain: 0.07 * g }); stab(s, [N.G4, N.D5], at + 0.22, { wave: 'square', dur: 0.3, gain: 0.08 * g, wet: 0.35 }) },
  },
  /** Fear: a saw tritone that shivers. SKREE: stuttered. */
  yellow: {
    stab: (s, at, g = 1) => { osc(s, { type: 'sawtooth', m: N.G4, dur: 0.3, lp: 4000, lpTo: 900, gain: 0.07 * g, at }); osc(s, { type: 'sawtooth', m: N.Db5, dur: 0.3, lp: 4000, lpTo: 900, gain: 0.07 * g, at, detune: 20 }) },
    word: (s, at, g = 1) => { const st = gate(s, at, 0.4, T / 2); osc(st, { type: 'sawtooth', m: N.Db5, to: N.G5, dur: 0.4, lp: 5000, gain: 0.06 * g, at }); osc(st, { type: 'square', m: N.G4, dur: 0.4, lp: 3000, gain: 0.04 * g, at, detune: 40 }) },
  },
  /** Rage: a crunched G against A flat over an 808. GRRR. */
  red: {
    stab: (s, at, g = 1) => { sub808(s, N.G1, at, 0.5, 0.25 * g); stab(crunch(s, 3, 6), [N.G3, N.Ab3], at, { dur: 0.3, gain: 0.09 * g }) },
    word: (s, at, g = 1) => { const c = crunch(s, 3, 6); osc(c, { type: 'sawtooth', m: N.G2, dur: 0.4, lp: 1600, gain: 0.08 * g, at, detune: -20 }); osc(c, { type: 'sawtooth', m: N.Ab2, dur: 0.4, lp: 1600, gain: 0.08 * g, at, detune: 20 }) },
  },
  /** Hope: a dry FM bell chord. TING: a flick up to a high bell. */
  blue: {
    stab: (s, at, g = 1) => [N.Bb5, N.D6, N.F6, N.A6].forEach((m, i) => bell(s, m, at + i * 0.01, { dur: 0.6, gain: 0.035 * g, pan: -0.3 + i * 0.2 })),
    word: (s, at, g = 1) => { thwip(s, at, { gain: 0.04 * g }); bell(s, N.D7, at + 0.06, { dur: 0.7, gain: 0.04 * g, wet: 0.3 }) },
  },
  /** Love: a rhodes Bb major seventh. A sigh sliding down. */
  violet: {
    stab: (s, at, g = 1) => rhodes(s, [N.Bb4, N.D5, N.A5], at, { dur: 0.6, gain: 0.12 * g }),
    word: (s, at, g = 1) => osc(s, { type: 'triangle', m: N.D6, to: N.Bb5, glide: 0.25, dur: 0.4, gain: 0.05 * g, at, wet: 0.3, attack: 0.03 }),
  },
  /** Avarice: coins and a square arpeggio grabbing up the scale. KA-CHING. */
  orange: {
    stab: (s, at, g = 1) => pent(N.G5, 5).forEach((m, i) => pluck(s, m, at + i * 0.04, { dur: 0.12, cut: 5000, gain: 0.04 * g, pan: -0.3 + i * 0.15 })),
    word: (s, at, g = 1) => { coin(s, at, 0.045 * g); coin(s, at + 0.12, 0.035 * g, -0.2) },
  },
  /** Compassion: a soft "oo" chop. */
  indigo: {
    stab: (s, at, g = 1) => vox(s, [N.G4, N.D5], at, { dur: 0.45, gain: 0.12 * g, vowel: 'u' }),
    word: (s, at, g = 1) => vox(s, [N.Bb4], at, { dur: 0.5, gain: 0.08 * g, vowel: 'o', to: 'u' }),
  },
  /** Death: a reverse crash into a low G and A flat winding down. VWOOMP. */
  black: {
    stab: (s, at, g = 1) => { crash(s, at - 0.25, 0.25, 0.04 * g, true); tapeStop(crunch(s, 6, 2), [N.G2, N.Ab2], at, { dur: 0.5, gain: 0.12 * g }) },
    word: (s, at, g = 1) => { kick(s, at, 0.3 * g, 45); tapeStop(s, [N.G3], at, { dur: 0.4, gain: 0.07 * g }) },
  },
  /** Life: a supersaw G suspended swelling open, with glints. */
  white: {
    stab: (s, at, g = 1) => supersaw(s, [N.G4, N.A4, N.D5], at - 0.08, { dur: 0.7, attack: 0.1, gain: 0.09 * g }),
    word: (s, at, g = 1) => [N.G6, N.D6 + 12, N.G6 + 12].forEach((m, i) => thwip(s, at + i * 0.07, { from: 1500, to: midiHz(m), gain: 0.03 * g, pan: -0.3 + i * 0.3 })),
  },
}

/** A ring: the corps's stab on a soft kick, then its word. */
export const ring = (s: Synth, corps: keyof typeof CORPS, g = 1) => {
  kick(s, 0, 0.25 * g)
  CORPS[corps].stab(s, 0, g)
  CORPS[corps].word(s, 0.3, g)
}

export const DC_WOL_RINGS: Record<string, CueFn> = Object.fromEntries(DC_CORPS.map(c => [`ring:${c}`, (s: Synth) => ring(s, c)]))
