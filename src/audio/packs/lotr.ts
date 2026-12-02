// Duel for Middle-earth: "the hearth and the shadow". Bowed strings (a cello and a viola), a horn for the free peoples,
// a low wordless choir for the Shadow, timpani and skin drums for the armies, a struck anvil for fortresses, and dull
// gold for coins. E Dorian throughout (E F# G A B C# D): the Fellowship's lines lean on the bright C#, the Shadow's sit
// low on E and G. Never noise: every rush is pitched. Nothing depends on hidden information (there is none), and the
// side a move belongs to is public, so both phones hear the same sound for it.

import type { HapticId, SoundCategory, SoundPack, AmbienceFn } from '../types'
import type { Synth } from '../synth'
import { midiHz } from '../sampler'
import { bowed, formantChoir, synthPad } from '../voices'
import { LOTR_ALL_CUES, LOTR_PLAY_CUES, LOTR_SCORE_CUES, LOTR_UI_CUES } from '../derive/lotrCues'

const PC = [1, 2, 4, 6, 7, 9, 11] // C# D E F# G A B: E Dorian
export const E_DORIAN = new Set(PC)
const hz = (m: number) => midiHz(m)
const E2 = 40, B2 = 47, E3 = 52, Fs3 = 54, G3 = 55, A3 = 57, B3 = 59, Cs4 = 61, D4 = 62, E4 = 64, Fs4 = 66, G4 = 67, A4 = 69, B4 = 71, Cs5 = 73, D5 = 74, E5 = 76, Fs5 = 78, B5 = 83

const cello = (s: Synth, m: number, at: number, dur: number, gain: number, pan = 0) =>
  bowed(s, hz(m), { at, dur, gain, pan, attack: Math.min(0.12, dur * 0.3), wet: 0.4, bright: 0.35 })
const viola = (s: Synth, m: number, at: number, dur: number, gain: number, pan = 0) =>
  bowed(s, hz(m), { at, dur, gain, pan, attack: Math.min(0.08, dur * 0.25), wet: 0.45, bright: 0.55, vib: dur > 0.5 })
const harp = (s: Synth, m: number, at: number, gain: number, pan = 0) =>
  s.string(hz(m), { at, gain, pan, dur: 1.4, bright: 0.45, wet: 0.4 })
const horn = (s: Synth, m: number, at: number, dur: number, gain: number, pan = 0) =>
  s.horn(hz(m), { at, dur, gain, pan, attack: 0.09, wet: 0.5 })
const shadow = (s: Synth, ms: number[], at: number, dur: number, gain: number, vowel: 'a' | 'e' | 'o' | 'u' = 'u') =>
  formantChoir(s, ms.map(hz), { at, dur, gain, attack: dur * 0.3, release: dur * 0.4, wet: 0.6, vowel })
const pad = (s: Synth, ms: number[], at: number, dur: number, gain = 0.02) =>
  synthPad(s, ms.map(hz), { at, dur, attack: dur * 0.35, release: dur * 0.5, gain, wet: 0.7, bright: 0.15 })
/** dull gold: a soft low metal ring, not a bright clink */
const gold = (s: Synth, m: number, at: number, gain: number) =>
  s.metal(hz(m), { at, gain, dur: 0.5, partials: [[1, 1], [2.76, 0.35], [5.4, 0.12]], wet: 0.35 })
const skin = (s: Synth, freq: number, at: number, gain: number) => s.drum({ freq, at, gain, dur: 0.35, skin: 'deep' })
const side = () => (Math.random() < 0.5 ? -1 : 1) * (0.1 + Math.random() * 0.25)

const cues: Record<string, (s: Synth) => void> = {
  // ── interface: plucked strings ───────────────────────────────────────────────────────
  tap: s => harp(s, B4, 0, 0.07, side()),
  select: s => { harp(s, E4, 0, 0.07); harp(s, B4, 0.05, 0.06) },
  sheetOpen: s => { [E4, G4, B4].forEach((m, i) => harp(s, m, i * 0.045, 0.06, -0.2 + i * 0.2)) },
  sheetClose: s => { [B4, G4, E4].forEach((m, i) => harp(s, m, i * 0.045, 0.05, 0.2 - i * 0.2)) },
  back: s => { harp(s, G4, 0, 0.06); harp(s, E4, 0.07, 0.06) },
  nope: s => { cello(s, Fs3, 0, 0.22, 0.08); cello(s, E3, 0.12, 0.3, 0.08) },
  join: s => { horn(s, B3, 0, 0.3, 0.05); horn(s, E4, 0.2, 0.5, 0.05) },
  leave: s => { horn(s, E4, 0, 0.3, 0.045); horn(s, B3, 0.2, 0.5, 0.045) },
  playAgain: s => { [E4, Fs4, G4, B4].forEach((m, i) => harp(s, m, i * 0.07, 0.07, -0.3 + i * 0.2)) },

  // ── the chapter's cards ──────────────────────────────────────────────────────────────
  // a card taken into play: a bowed lift and a pluck where it lands (the beat gives it a step per colour)
  take: s => { viola(s, B3, 0, 0.18, 0.06); harp(s, E4, 0.12, 0.08); harp(s, B4, 0.15, 0.05) },
  // a card sold: it slides away and two coins land
  discard: s => { s.swept({ from: 900, to: 300, dur: 0.22, type: 'triangle', gain: 0.035 }); gold(s, A4, 0.18, 0.06); gold(s, E4, 0.28, 0.05) },
  // cards turn face up
  reveal: s => { harp(s, Cs5, 0, 0.05, -0.2); harp(s, E5, 0.06, 0.05, 0.2) },
  // the other player's move, told: one low horn call
  theirMove: s => { horn(s, E3, 0, 0.5, 0.055); cello(s, B2, 0.05, 0.6, 0.04) },

  // ── coins ────────────────────────────────────────────────────────────────────────────
  coin: s => { gold(s, B4, 0, 0.07); gold(s, E5, 0.07, 0.06) },
  coinLose: s => { gold(s, E5, 0, 0.06); gold(s, B4, 0.08, 0.06); cello(s, E3, 0.12, 0.3, 0.05) },

  // ── the Quest ────────────────────────────────────────────────────────────────────────
  // Frodo and Sam walk: a soft pluck per step on the Fellowship's bright line (the beat raises it as they go)
  stepFellowship: s => { harp(s, E4, 0, 0.07); s.drum({ freq: 160, dur: 0.08, skin: 'tek', gain: 0.03 }) },
  // the Nazgûl ride: a low cello stab and a skin, darker each step
  stepNazgul: s => { cello(s, E3, 0, 0.16, 0.07); skin(s, 70, 0, 0.06) },
  // a bonus space reached on the road
  bonus: s => { horn(s, E4, 0, 0.25, 0.05); horn(s, B4, 0.16, 0.5, 0.05); harp(s, Cs5, 0.16, 0.05) },

  // ── the map ──────────────────────────────────────────────────────────────────────────
  // units raised: a skin roll under a held cello
  units: s => { for (let i = 0; i < 3; i++) skin(s, 80 + i * 6, i * 0.09, 0.07); cello(s, E2 + 12, 0.05, 0.5, 0.06) },
  // units fight: timpani and a stab on both voices
  battle: s => { s.timp(hz(E2), { gain: 0.14, dur: 0.9 }); s.timp(hz(B2), { at: 0.12, gain: 0.1, dur: 0.8 }); cello(s, E3, 0.1, 0.35, 0.07); viola(s, G4, 0.1, 0.3, 0.05) },
  // units march: two steps of skin under a horn
  march: s => { skin(s, 90, 0, 0.07); skin(s, 86, 0.2, 0.07); horn(s, B3, 0.05, 0.4, 0.04) },
  unitLost: s => { cello(s, G3, 0, 0.25, 0.07); cello(s, E3, 0.18, 0.5, 0.06) },
  // a fortress raised: the anvil struck twice
  fortress: s => { s.metal(hz(E3), { gain: 0.09, dur: 1, partials: [[1, 1], [2.4, 0.5], [4.1, 0.25], [6.7, 0.1]], wet: 0.45 }); s.metal(hz(E3), { at: 0.22, gain: 0.07, dur: 1.1, partials: [[1, 1], [2.4, 0.5], [4.1, 0.25]], wet: 0.45 }); skin(s, 60, 0, 0.08) },
  fortressFalls: s => { s.timp(hz(B2), { gain: 0.12, dur: 1 }); s.swept({ from: 600, to: 120, dur: 0.6, type: 'sawtooth', gain: 0.03 }); cello(s, E2 + 12, 0.15, 0.8, 0.06) },
  // a Landmark built: horn and strings rise together
  landmark: s => { horn(s, E4, 0, 0.35, 0.05); horn(s, B4, 0.22, 0.7, 0.05); viola(s, G4, 0.22, 0.7, 0.04); cello(s, E3, 0, 1, 0.05) },

  // ── the Races ────────────────────────────────────────────────────────────────────────
  // an Alliance token kept: a choir breath and a harp turn
  keep: s => { pad(s, [E4, B4, Cs5], 0, 1.4, 0.022); [E5, Cs5, B4].forEach((m, i) => harp(s, m, 0.1 + i * 0.06, 0.06)) },
  // a brazier lit: a quick rising fire of plucks over a low fifth
  brazier: s => { [B3, E4, Fs4, B4].forEach((m, i) => harp(s, m, i * 0.04, 0.06, -0.3 + i * 0.2)); viola(s, E4, 0.1, 0.5, 0.035) },
  again: s => { horn(s, B4, 0, 0.2, 0.05); horn(s, E5, 0.14, 0.4, 0.05) },

  // ── the turns and chapters ───────────────────────────────────────────────────────────
  yourTurn: s => { harp(s, B4, 0, 0.08); harp(s, E5, 0.1, 0.08); viola(s, B4, 0.1, 0.6, 0.035) },
  // a chapter opens (the beat raises it a step per chapter): the horn over the hall, the Shadow under it
  chapter: s => { pad(s, [E3, B3, E4], 0, 2.6, 0.022); horn(s, E4, 0.1, 0.5, 0.055); horn(s, Fs4, 0.6, 0.3, 0.05); horn(s, B4, 0.9, 1.1, 0.055); shadow(s, [E3, B3], 0.3, 2, 0.02) },

  // ── the start and the end ────────────────────────────────────────────────────────────
  startGame: s => { pad(s, [E3, B3, G4], 0, 3, 0.025); cello(s, E3, 0, 2.4, 0.06); [B3, E4, Fs4, G4, B4].forEach((m, i) => harp(s, m, 0.3 + i * 0.12, 0.06)); horn(s, B4, 1, 1.2, 0.05) },
  win: s => { pad(s, [E3, B3, Cs5, E5], 0, 3.4, 0.03); horn(s, E4, 0, 0.4, 0.06); horn(s, B4, 0.3, 0.4, 0.06); horn(s, Cs5, 0.6, 0.3, 0.06); horn(s, E5, 0.85, 1.6, 0.065); [E4, G4, B4, D5, Fs5].forEach((m, i) => harp(s, m, 0.85 + i * 0.07, 0.06)); viola(s, B5 - 12, 0.85, 1.8, 0.04) },
  lose: s => { shadow(s, [E3, G3, B3], 0, 3, 0.035, 'a'); cello(s, G3, 0.2, 0.8, 0.06); cello(s, Fs3, 0.9, 0.8, 0.06); cello(s, E3, 1.6, 1.4, 0.06); s.timp(hz(E2), { at: 1.6, gain: 0.1, dur: 1.2 }) },
}

/** The hearth: a very quiet bed of a slow cello drone with a far, wordless choir, and now and then a harp falling
 *  somewhere far off, with long rests. */
const hearth: AmbienceFn = s => {
  let live = true
  const timers: number[] = []
  const later = (sec: number, fn: () => void) => { timers.push(window.setTimeout(() => { if (live) fn() }, sec * 1000)) }
  const CH = [[E3, B3, G4], [D4, A3, Fs4], [E3, B3, Cs4 + 12], [G3, D4, B4]]
  let c = 0
  const drone = () => { pad(s, CH[c++ % CH.length], 0, 10, 0.01); later(9, drone) }
  const voices = () => { shadow(s, [E3, B3], 0, 6, 0.008); later(14 + Math.random() * 12, voices) }
  const harpFall = () => {
    const top = [B4, Cs5, E5][Math.floor(Math.random() * 3)]
    const pan = (Math.random() - 0.5) * 1.2
    ;[top, top - 3, top - 5].forEach((m, i) => harp(s, m, i * 0.18, 0.018, pan))
    later(9 + Math.random() * 12, harpFall)
  }
  later(1.5, drone)
  later(6, voices)
  later(10, harpFall)
  return () => { live = false; timers.forEach(t => window.clearTimeout(t)) }
}

const haptic: Record<string, HapticId> = {
  select: 'select', nope: 'fail', take: 'tap', discard: 'tap', coinLose: 'alert', bonus: 'confirm', battle: 'alert',
  fortress: 'confirm', fortressFalls: 'alert', landmark: 'confirm', keep: 'confirm', brazier: 'confirm', again: 'confirm',
  yourTurn: 'turn', chapter: 'alert', win: 'success', lose: 'fail',
}

const categories: Record<string, SoundCategory> = {}
for (const n of LOTR_UI_CUES) categories[n] = 'ui'
for (const n of LOTR_PLAY_CUES) categories[n] = 'play'
for (const n of LOTR_SCORE_CUES) categories[n] = 'score'

const lotrPack: SoundPack = {
  id: 'lotr',
  name: 'Middle-earth',
  cues: cues as SoundPack['cues'],
  groups: [
    { label: 'Interface: buttons and sheets', cues: LOTR_UI_CUES },
    { label: 'Cards and coins', cues: ['take', 'discard', 'reveal', 'theirMove', 'coin', 'coinLose'] },
    { label: 'The Quest', cues: ['stepFellowship', 'stepNazgul', 'bonus'] },
    { label: 'The map', cues: ['units', 'battle', 'march', 'unitLost', 'fortress', 'fortressFalls', 'landmark'] },
    { label: 'Races, turns and chapters', cues: ['keep', 'brazier', 'again', 'yourTurn', 'chapter'] },
    { label: 'Start and end', cues: LOTR_SCORE_CUES },
  ],
  haptic,
  ambience: { hearth },
  categories,
  scenes: ['startGame', 'chapter', 'win', 'lose'],
  space: 0.35,
}

// Levels: up to Harmonies' and Tend's, the quiet plucks a little more (check with `npm run ear -- lotr "*"`).
const trim: Record<string, number> = {}
for (const n of LOTR_ALL_CUES) trim[n] = 1.8
for (const n of ['tap', 'reveal', 'stepFellowship', 'sheetClose']) trim[n] = 2.4
lotrPack.trim = trim

export default lotrPack
