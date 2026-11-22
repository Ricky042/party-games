// War of Light's small sounds: taps, sheets, picks, and the cards landing on the table, in the set's own key (G Lydian)
// on the recorded bank. The base set's versions are in B flat and clicky, which rubbed against every War of Light cue.
// Rules: soft attacks, short rings, one or two voices at most (they come fast), nothing below G3 but a timpani.
//
// Cards landing make one gesture: each landing is the next note of a G Lydian run when it comes within 0.9 s of the
// last, so PLAY ALL (a card every 300 ms) climbs the harp instead of stacking a separate sound per card. The card's type
// only colours its note (a hero's harp, a villain's low pizzicato, a power's ring tone, equipment's glock, a location's
// choir). A power amount stays in key: its note is the amount's step up the Lydian scale, not a semitone shift.

import type { CueFn } from '../types'
import type { Synth } from '../synth'
import { chordOf, midiHz, note } from '../sampler'
import { WOL, N, lydian, run } from './dcWolKit'

/** The landing run: G4 up through two octaves of G Lydian. */
const RUN = lydian(N.G4, 12)
/** Power notes: G Lydian from D5 up an octave. */
const POWER = lydian(N.G4, 12).slice(4)
let runAt = -1, runStep = 0
/** The next note of the landing run (back to its start after a 0.9 s pause, or in a new audio context). */
function runNote(s: Synth): number {
  const now = s.ctx.currentTime
  runStep = now < runAt || now - runAt > 0.9 ? 0 : runStep + 1
  runAt = now
  return RUN[runStep % RUN.length]
}
/** For tests: start the run again. */
export const resetRunForTest = () => { runAt = -1; runStep = 0 }

/** A soft harp pluck. */
const harp = (s: Synth, m: number, o: { at?: number; gain?: number; vel?: number; ring?: number; pan?: number } = {}) =>
  note(s, WOL, 'harp', m, { at: o.at, dur: o.ring ?? 0.5, vel: o.vel ?? 0.45, gain: o.gain ?? 0.14, pan: o.pan })

export const DC_WOL_TABLE: Record<string, CueFn> = {
  // ── the interface ──
  /** A tap: one high harp D, barely there. */
  'tap@wol': s => harp(s, N.D6, { gain: 0.08, vel: 0.35, ring: 0.3 }),
  /** A button pressed: a pizzicato G under a harp D. */
  'press@wol': s => { note(s, WOL, 'pizz', N.G4, { dur: 0.3, vel: 0.45, gain: 0.12 }); harp(s, N.D5, { at: 0.01, gain: 0.07, ring: 0.35 }) },
  /** A card picked: the harp rises B to D. */
  'select@wol': s => { harp(s, N.B5, { gain: 0.1, ring: 0.35 }); harp(s, N.D6, { at: 0.05, gain: 0.1, ring: 0.45 }) },
  /** A card put back: D to B. */
  'unselect@wol': s => { harp(s, N.D6, { gain: 0.09, ring: 0.3 }); harp(s, N.B5, { at: 0.05, gain: 0.08, ring: 0.35 }) },
  /** A card opened to read: the harp rolls G B D and a bowed vibraphone F# blooms. */
  'cardOpen@wol': s => {
    ;[N.G4, N.B4, N.D5].forEach((m, i) => harp(s, m, { at: i * 0.035, gain: 0.14, vel: 0.45, ring: 0.45, pan: -0.15 + i * 0.15 }))
    note(s, WOL, 'vibesBowed', N.Fs5, { at: 0.08, dur: 0.35, attack: 0.08, release: 0.3, vel: 0.4, gain: 0.12 })
  },
  /** Closed again: D down to B. */
  'cardClose@wol': s => { harp(s, N.D5, { gain: 0.13, ring: 0.3 }); harp(s, N.B4, { at: 0.05, gain: 0.11, ring: 0.35 }) },
  /** The read button: a glass D. */
  'read@wol': s => note(s, WOL, 'glass', N.D5, { dur: 0.35, attack: 0.04, release: 0.3, vel: 0.5, gain: 0.45 }),
  /** A sheet slides up: the harp climbs the Oath (G A B C# D). */
  'sheetOpen@wol': s => [N.G4, N.A4, N.B4, N.Cs5, N.D5].forEach((m, i) => harp(s, m, { at: i * 0.03, gain: 0.08, vel: 0.4, ring: 0.35 })),
  /** And down: the sigh (D C# B) to G. */
  'sheetClose@wol': s => [N.D5, N.Cs5, N.B4, N.G4].forEach((m, i) => harp(s, m, { at: i * 0.03, gain: 0.07, vel: 0.35, ring: 0.3 })),
  /** Back: two pizzicato notes falling, D to G. */
  'back@wol': s => { note(s, WOL, 'pizz', N.D4, { dur: 0.25, vel: 0.4, gain: 0.1 }); note(s, WOL, 'pizz', N.G3, { at: 0.06, dur: 0.3, vel: 0.4, gain: 0.1 }) },
  /** A seat tapped: one pizzicato D. */
  'seatTap@wol': s => note(s, WOL, 'pizz', N.D4, { dur: 0.25, vel: 0.4, gain: 0.1 }),
  /** Confirm: a soft timpani G and the horn's fifth. */
  'confirm@wol': s => {
    note(s, WOL, 'timp', N.G2, { vel: 0.5, gain: 0.22, dur: 0.5 })
    chordOf(s, WOL, 'horn', [N.G3, N.D4], { dur: 0.3, attack: 0.02, release: 0.3, vel: 0.6, gain: 0.2 })
  },
  /** End your turn: the harp sighs D C# B over a timpani G. */
  'endTurn@wol': s => {
    note(s, WOL, 'timp', N.G2, { vel: 0.5, gain: 0.24, dur: 0.6 })
    ;[N.D5, N.Cs5, N.B4].forEach((m, i) => harp(s, m, { at: 0.02 + i * 0.08, gain: 0.12, vel: 0.5, ring: 0.6 }))
  },
  /** PLAY ALL: the harp sweeps up an octave and the violins breathe in, ready for the run of cards. */
  'playAll@wol': s => {
    lydian(N.G3, 8).forEach((m, i) => harp(s, m, { at: i * 0.025, gain: 0.1, vel: 0.45, ring: 0.4 }))
    chordOf(s, WOL, 'violins', [N.G4, N.D5], { at: 0.05, dur: 0.35, attack: 0.15, release: 0.3, vel: 0.4, gain: 0.12 })
  },
  /** STOP: a pizzicato G and a short horn D. */
  'playAllStop@wol': s => {
    note(s, WOL, 'pizz', N.G3, { dur: 0.3, vel: 0.5, gain: 0.14 })
    note(s, WOL, 'horn', N.D4, { at: 0.02, dur: 0.18, attack: 0.02, release: 0.2, vel: 0.5, gain: 0.14 })
  },

  // ── cards on the table ──
  /** A card leaves the hand: a breath of air (the landing carries the note). */
  'cardFly@wol': s => s.noise({ dur: 0.16, freq: 1400, to: 3200, q: 1.2, attack: 0.07, gain: 0.012, wet: 0.3 }),
  /** A card lands (no type of its own: a starter, a Weakness): the run's note, plucked. */
  'cardLand@wol': s => note(s, WOL, 'pizz', runNote(s), { dur: 0.3, vel: 0.45, gain: 0.12 }),
  /** A hero lands: the run's note on the harp, a glock octave above. */
  'zap@wol': s => { const m = runNote(s); harp(s, m, { gain: 0.2, vel: 0.6, ring: 0.5 }); note(s, WOL, 'glock', m + 12, { dur: 0.3, vel: 0.3, gain: 0.06 }) },
  /** A villain lands: the run's note on the harp over a low pizzicato. */
  'wham@wol': s => { const m = runNote(s); harp(s, m, { gain: 0.12, vel: 0.5, ring: 0.45 }); note(s, WOL, 'pizz', m - 12, { dur: 0.3, vel: 0.55, gain: 0.12 }) },
  /** A Super Power lands: the run's note as a ring tone (FM) with the harp. */
  'zrakk@wol': s => {
    const m = runNote(s)
    harp(s, m, { gain: 0.15, vel: 0.55, ring: 0.45 })
    s.fm(midiHz(m + 12), { ratio: 2, index: 1.6, dur: 0.35, attack: 0.01, gain: 0.035, wet: 0.4 })
  },
  /** Equipment lands: the run's note on the glock, a pizzicato under it. */
  'klik@wol': s => { const m = runNote(s); note(s, WOL, 'glock', m + 12, { dur: 0.35, vel: 0.45, gain: 0.12 }); note(s, WOL, 'pizz', m, { dur: 0.25, vel: 0.45, gain: 0.13 }) },
  /** A Location lands: a soft timpani G and the choir on the run's note. */
  'fwump@wol': s => {
    const m = runNote(s)
    note(s, WOL, 'timp', N.G2, { vel: 0.45, gain: 0.2, dur: 0.6 })
    note(s, WOL, 'choirOo', m, { dur: 0.5, attack: 0.08, release: 0.4, vel: 0.45, gain: 0.14 })
  },
  /** Power reaches the count: a glass note, higher up the Lydian scale the bigger the amount (in key, never a semitone shift). */
  'powerLand@wol': s => {
    const step = Math.max(0, Math.min(7, Math.round(s.pitch)))
    note(s, WOL, 'glass', POWER[step] - s.pitch, { dur: 0.35, attack: 0.02, release: 0.3, vel: 0.55, gain: 0.55, pan: 0.2 })
    harp(s, POWER[step] - s.pitch, { gain: 0.2, vel: 0.55, ring: 0.4, pan: 0.2 })
  },
  /** The power tag pops: glock B D F#. */
  'powerTag@wol': s => run(s, 'glock', [N.B5, N.D6, N.Fs6], { step: 0.04, ring: 0.3, vel: 0.4, gain: 0.13, spread: 0.4 }),
  /** A hero's bonus: the horn's fifth, G up to D. */
  'bonus@wol': s => { note(s, WOL, 'horn', N.G3, { dur: 0.14, attack: 0.02, release: 0.15, vel: 0.6, gain: 0.3 }); note(s, WOL, 'horn', N.D4, { at: 0.1, dur: 0.25, attack: 0.02, release: 0.25, vel: 0.65, gain: 0.32 }) },
  /** Small pops: one glock note. */
  'tagPop@wol': s => note(s, WOL, 'glock', N.Fs6, { dur: 0.25, vel: 0.35, gain: 0.13 }),
  'chipPop@wol': s => note(s, WOL, 'glock', N.D6, { dur: 0.25, vel: 0.35, gain: 0.13 }),
  /** Cards discarded: pizzicato down the fifths, D B G. */
  'discard@wol': s => [N.D4, N.B3, N.G3].forEach((m, i) => note(s, WOL, 'pizz', m, { at: i * 0.06, dur: 0.25, vel: 0.45 - i * 0.05, gain: 0.11 })),
  /** The table swept: the harp falls down the scale. */
  'sweep@wol': s => lydian(N.G5, 6).reverse().forEach((m, i) => harp(s, m, { at: i * 0.04, gain: 0.08, vel: 0.4, ring: 0.35 })),
  /** The Line-Up refilled: a harp A and a glass D. */
  'refill@wol': s => { harp(s, N.A5, { gain: 0.09, ring: 0.4 }); note(s, WOL, 'glass', N.D6, { at: 0.03, dur: 0.3, attack: 0.02, release: 0.25, vel: 0.35, gain: 0.06 }) },
  /** The table moves aside: a viola D breathes. */
  'reflow@wol': s => note(s, WOL, 'violas', N.D4, { dur: 0.3, attack: 0.1, release: 0.3, vel: 0.4, gain: 0.2 }),
  /** A card bought: the glock rings G B D over a harp G. */
  'kaChing@wol': s => {
    harp(s, N.G5, { gain: 0.12, ring: 0.5 })
    run(s, 'glock', [N.G6, N.B6, N.D7], { at: 0.03, step: 0.05, ring: 0.4, vel: 0.4, gain: 0.07, spread: 0.5 })
  },
  /** A deck shuffled: soft pizzicato G and D, back and forth. */
  'shuffle@wol': s => Array.from({ length: 6 }, (_, i) => note(s, WOL, 'pizz', i % 2 ? N.D4 : N.G3, { at: i * 0.05, dur: 0.2, vel: 0.35, gain: 0.08, pan: i % 2 ? 0.25 : -0.25 })),
}
