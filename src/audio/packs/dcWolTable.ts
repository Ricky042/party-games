// War of Light's small sounds, in the comic kit: taps, sheets, picks, and the cards landing on the table. Rules: every
// sound has a tonal body (a rounded 3 ms attack, a short decay; no bare noise clicks), at most three voices (they come
// fast), and every note in G minor pentatonic (G Bb C D F), so they sit on any of the set's grooves.
//
// Cards landing make one gesture: each landing is the next note of a pentatonic run when it comes within 0.9 s of the
// last, so PLAY ALL (a card every 300 ms, an eighth at the set's 100 BPM) climbs one line, brightening as it goes, over a
// half-time beat the landings play themselves (a soft kick on every fourth, a soft clap two after it). The card's type
// only colours its note. A power amount stays in key: its note is the amount's step up the scale.

import type { CueFn } from '../types'
import type { Synth } from '../synth'
import { N, bell, clap, coin, crunch, hat, hiss, kick, osc, pent, pluck, rhodes, rim, scratch, spinUp, stab, tapeStop, thwip } from './dcWolKit'

/** The landing run: G4 up two octaves of the pentatonic. */
const RUN = pent(N.G4, 10)
/** Power notes: the G minor pentatonic from D5 (pent builds on its root, so start at G4 and skip three). */
const POWER = pent(N.G4, 11).slice(3)
let runAt = -1, runStep = 0, runLast = RUN[0]
/** The next step of the landing run (back to its start after a 0.9 s pause, or in a new audio context). */
function runOn(s: Synth): { m: number; k: number } {
  const now = s.ctx.currentTime
  runStep = now < runAt || now - runAt > 0.9 ? 0 : runStep + 1
  runAt = now
  runLast = RUN[runStep % RUN.length]
  return { m: runLast, k: runStep }
}
/** For tests: start the run again; the run's last note. */
export const resetRunForTest = () => { runAt = -1; runStep = 0 }
export const lastRunNote = () => runLast

/** The beat under a run of landings: a soft kick on every fourth, a soft clap two after it. */
function groove(s: Synth, k: number) {
  if (k % 4 === 0) kick(s, 0, 0.12)
  else if (k % 4 === 2) clap(s, 0, 0.06)
}
/** The run brightens as it climbs. */
const cut = (k: number) => 1200 + 350 * Math.min(k, 10)

const blip = (s: Synth, from: number, to: number, g = 0.03) => osc(s, { hz: from, toHz: to, dur: 0.06, gain: g })
const pop = (s: Synth, m: number) => { osc(s, { hz: 400, toHz: 1200, dur: 0.03, gain: 0.03 }); pluck(s, m, 0.02, { dur: 0.12, cut: 6000, gain: 0.03, wave: 'triangle' }) }
const snap = (s: Synth, at = 0, g = 0.03) => hiss(s, { at, dur: 0.03, freq: 2500, q: 1.5, gain: g })

export const DC_WOL_TABLE: Record<string, CueFn> = {
  // ── the interface ──
  /** A tap: one soft high D. */
  'tap@wol': s => pluck(s, N.D6, 0, { gain: 0.03, dur: 0.1, cut: 4000, wave: 'triangle' }),
  /** A button pressed: a G and a rim. */
  'press@wol': s => { pluck(s, N.G5, 0, { gain: 0.04, dur: 0.12 }); rim(s, 0, 0.03) },
  /** A card picked: a bloop up to F. */
  'select@wol': s => { blip(s, 600, 900); pluck(s, N.F5, 0.03, { gain: 0.04, dur: 0.14 }) },
  /** A card put back: a bloop down to C. */
  'unselect@wol': s => { blip(s, 900, 600); pluck(s, N.C5, 0.03, { gain: 0.035, dur: 0.12 }) },
  /** A card opened to read: THWIP, and a rhodes B flat and F. */
  'cardOpen@wol': s => { thwip(s, 0, { gain: 0.035 }); rhodes(s, [N.Bb4], 0.03, { dur: 0.3, gain: 0.06 }); pluck(s, N.F5, 0.05, { gain: 0.03, dur: 0.2, wave: 'triangle' }) },
  /** Closed again: the flick down. */
  'cardClose@wol': s => { thwip(s, 0, { from: 3000, to: 900, gain: 0.03 }); pluck(s, N.D5, 0.02, { gain: 0.03, dur: 0.1 }) },
  /** The read button: a bell D. */
  'read@wol': s => bell(s, N.D6, 0, { dur: 0.4, gain: 0.06 }),
  /** A sheet slides up: a breath of air and four notes climbing. */
  'sheetOpen@wol': s => { hiss(s, { dur: 0.2, freq: 1200, to: 3500, q: 1.2, attack: 0.1, gain: 0.015 }); [N.G4, N.Bb4, N.C5, N.D5].forEach((m, i) => pluck(s, m, i * 0.03, { gain: 0.03, dur: 0.1 })) },
  /** And down. */
  'sheetClose@wol': s => { hiss(s, { dur: 0.2, freq: 3500, to: 1200, q: 1.2, attack: 0.05, gain: 0.013 }); [N.D5, N.C5, N.Bb4, N.G4].forEach((m, i) => pluck(s, m, i * 0.03, { gain: 0.028, dur: 0.1 })) },
  /** Back: D down to G. */
  'back@wol': s => { pluck(s, N.D5, 0, { gain: 0.035, dur: 0.1 }); pluck(s, N.G4, 0.06, { gain: 0.035, dur: 0.14 }) },
  /** A seat tapped: a rim and a D. */
  'seatTap@wol': s => { rim(s, 0, 0.025); pluck(s, N.D5, 0, { gain: 0.03, dur: 0.1 }) },
  /** Confirm: a little POW, a soft kick and a square stab G D. */
  'confirm@wol': s => { kick(s, 0, 0.15); stab(s, [N.G4, N.D5], 0, { wave: 'square', dur: 0.16, gain: 0.06 }) },
  /** End your turn: a G minor dyad winding down (VWOOMP) over a soft kick. */
  'endTurn@wol': s => { kick(s, 0, 0.14); tapeStop(s, [N.G4, N.Bb4], 0.02, { dur: 0.35, gain: 0.07 }) },
  /** PLAY ALL: the record spun up and a breath in, "go" (the landings carry the rest). */
  'playAll@wol': s => { spinUp(s, [N.G3, N.D4], 0, { dur: 0.25, gain: 0.07 }); hiss(s, { dur: 0.25, filter: 'highpass', freq: 800, to: 6000, attack: 0.24, gain: 0.02 }); kick(s, 0.25, 0.15) },
  /** STOP: the needle lifted. */
  'playAllStop@wol': s => { tapeStop(s, [N.D4], 0, { dur: 0.15, gain: 0.06 }); rim(s, 0.12, 0.03) },

  // ── cards on the table ──
  /** A card leaves the hand: a flick of air (the landing carries the note). */
  'cardFly@wol': s => hiss(s, { dur: 0.12, freq: 1500, to: 4000, q: 1.2, attack: 0.06, gain: 0.01 }),
  /** A card lands (no type of its own: a starter, a Weakness): the run's note, a soft pluck. */
  'cardLand@wol': s => { const { m, k } = runOn(s); pluck(s, m, 0, { wave: 'triangle', cut: cut(k), gain: 0.05, dur: 0.2 }); groove(s, k) },
  /** A hero lands: the run's note on a square, with a chirp an octave up. */
  'zap@wol': s => { const { m, k } = runOn(s); pluck(s, m, 0, { cut: cut(k), gain: 0.055, dur: 0.22 }); osc(s, { type: 'triangle', m: m + 12, dur: 0.06, gain: 0.02 }); groove(s, k) },
  /** A villain lands: the run's note crunched an octave down, with a snap. */
  'wham@wol': s => { const { m, k } = runOn(s); pluck(crunch(s, 5, 2), m - 12, 0, { wave: 'sawtooth', cut: cut(k), gain: 0.06, dur: 0.2 }); snap(s); groove(s, k) },
  /** A Super Power lands: the run's note swept up into a bell. */
  'zrakk@wol': s => { const { m, k } = runOn(s); bell(s, m, 0.04, { dur: 0.4, gain: 0.05 }); osc(s, { type: 'sawtooth', m: m - 12, to: m, glide: 0.05, dur: 0.1, lp: cut(k), gain: 0.025 }); groove(s, k) },
  /** Equipment lands: a metal tink over the run's note. */
  'klik@wol': s => { const { m, k } = runOn(s); bell(s, m + 12, 0, { dur: 0.15, gain: 0.025, ratio: 5.4, index: 1.2 }); pluck(s, m, 0, { cut: cut(k), gain: 0.045, dur: 0.16 }); groove(s, k) },
  /** A Location lands: a rhodes note on a soft kick. */
  'fwump@wol': s => { const { m, k } = runOn(s); rhodes(s, [m], 0, { dur: 0.35, gain: 0.08 }); if (k % 4) kick(s, 0, 0.12); else groove(s, k) },
  /** Power reaches the count: a note higher up the pentatonic the bigger the amount (in key, never a semitone shift). */
  'powerLand@wol': s => {
    const step = Math.max(0, Math.min(7, Math.round(s.pitch))), m = POWER[step] - s.pitch
    pluck(s, m, 0, { gain: 0.05, dur: 0.25, cut: 3000 + step * 600, pan: 0.2 })
    osc(s, { m: m + 12, dur: 0.35, gain: 0.035, pan: 0.2, wet: 0.2 })
  },
  /** The power tag pops: D F G climbing. */
  'powerTag@wol': s => [N.D6, N.F6, N.G6].forEach((m, i) => pluck(s, m, i * 0.04, { gain: 0.03, dur: 0.1, cut: 6000, pan: -0.2 + i * 0.2 })),
  /** A hero's bonus: G up to D, and a snap. */
  'bonus@wol': s => { stab(s, [N.G4], 0, { wave: 'square', dur: 0.1, gain: 0.06 }); stab(s, [N.D5], 0.1, { wave: 'square', dur: 0.2, gain: 0.07 }); snap(s, 0.1) },
  /** Small pops: bubbles. */
  'tagPop@wol': s => pop(s, N.F6),
  'chipPop@wol': s => pop(s, N.D6),
  /** Cards discarded: F D C falling, and a flick. */
  'discard@wol': s => { [N.F5, N.D5, N.C5].forEach((m, i) => pluck(s, m, i * 0.05, { gain: 0.035 - i * 0.005, dur: 0.1 })); hiss(s, { dur: 0.1, freq: 3000, to: 1200, gain: 0.01 }) },
  /** The table swept: a whoosh across and the pentatonic falling. */
  'sweep@wol': s => { hiss(s, { dur: 0.3, freq: 3000, to: 800, q: 1.2, attack: 0.1, gain: 0.02, pan: 0.4, panTo: -0.4 }); pent(N.G5, 6).reverse().forEach((m, i) => pluck(s, m, i * 0.04, { gain: 0.025, dur: 0.1 })) },
  /** The Line-Up refilled: THWIP and an F. */
  'refill@wol': s => { thwip(s, 0, { gain: 0.025 }); pluck(s, N.F5, 0.04, { gain: 0.035, dur: 0.14 }) },
  /** The table moves aside: a swish. */
  'reflow@wol': s => { hiss(s, { dur: 0.2, filter: 'lowpass', freq: 1000, attack: 0.08, gain: 0.02 }); osc(s, { type: 'triangle', m: N.D4, dur: 0.18, attack: 0.05, gain: 0.025 }) },
  /** A card bought: KA-CHING, and a hat. */
  'kaChing@wol': s => { coin(s, 0, 0.045); hat(s, 0.07, true, 0.03) },
  /** A deck shuffled: flicks speeding up and a little scratch. */
  'shuffle@wol': s => {
    let t = 0
    for (let i = 0; i < 8; i++) { hiss(s, { at: t, dur: 0.025, freq: 2500 + (i % 2) * 800, q: 1.5, gain: 0.015, pan: i % 2 ? 0.25 : -0.25 }); t += 0.06 - i * 0.005 }
    scratch(s, t, { dur: 0.12, shape: [0.6, 1.4, 0.8], gain: 0.02 })
  },
}
