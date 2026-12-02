// Wingspan Pocket: "the grove". A kalimba (a tuned tine with a soft thumb click) for the cards and items, bird-like
// chirps (a quick FM glide up or down, never noise) for the Pokémon, round water drops for the water ones, a warm low
// wooden knock for the ground ones, a breathy ocarina for the end of the round, and a bright pastoral bed of soft
// chords with far-off chirps. D major pentatonic throughout (D E F# A B), so nothing clashes with the bed. Nothing
// depends on hidden information: every cue is told from what the log shows to the whole table.

import type { HapticId, SoundCategory, SoundPack, AmbienceFn } from '../types'
import type { Synth } from '../synth'
import { midiHz } from '../sampler'
import { modal, synthPad } from '../voices'
import { WINGSPAN_ALL_CUES, WINGSPAN_PLAY_CUES, WINGSPAN_SCORE_CUES, WINGSPAN_UI_CUES } from '../derive/wingspanCues'

const PC = [2, 4, 6, 9, 11] // D E F# A B: D major pentatonic
export const D_PENT = new Set(PC)
const hz = (m: number) => midiHz(m)
const D3 = 50, A3 = 57, B3 = 59, D4 = 62, E4 = 64, Fs4 = 66, A4 = 69, B4 = 71, D5 = 74, E5 = 76, Fs5 = 78, A5 = 81, B5 = 83, D6 = 86, E6 = 88, Fs6 = 90

/** a kalimba tine: a tuned bar with one inharmonic overtone that dies at once, and a soft click of the thumb */
const kal = (s: Synth, m: number, at: number, gain: number, pan = 0, dur = 1.1) => {
  modal(s, hz(m), [[1, 1, 1], [5.4, 0.22, 0.1], [11.6, 0.05, 0.04]], { at, gain, dur, pan, wet: 0.35 })
  s.tone({ freq: hz(m) * 3, type: 'sine', at, dur: 0.03, gain: gain * 0.1, attack: 0.002, pan })
}
/** a chirp: a little FM glide from one note to another, and back if `back` */
const chirp = (s: Synth, from: number, to: number, at: number, gain: number, pan = 0, dur = 0.09) => {
  s.fm(hz(from), { at, dur, gain, ratio: 2, index: 0.6, to: hz(to), attack: 0.01, pan, wet: 0.3 })
}
/** a trill: the chirp repeated, each a little higher */
const trill = (s: Synth, m: number, n: number, at: number, gain: number, pan = 0) => {
  for (let i = 0; i < n; i++) chirp(s, m + (i % 2 ? 0 : 2), m + 4 + (i % 2 ? 2 : 0), at + i * 0.075, gain * (1 - i * 0.08), pan, 0.06)
}
/** a round water drop: a sine that falls a fifth, quickly */
const drop = (s: Synth, m: number, at: number, gain: number, pan = 0) => {
  s.fm(hz(m + 7), { at, dur: 0.16, gain, ratio: 1, index: 0.15, to: hz(m), attack: 0.004, pan, wet: 0.4 })
}
/** a wooden knock: a low tuned bar, dry */
const knock = (s: Synth, m: number, at: number, gain: number) => {
  modal(s, hz(m), [[1, 1, 1], [2.9, 0.3, 0.2]], { at, gain, dur: 0.3, wet: 0.2 })
}
const ocarina = (s: Synth, m: number, at: number, dur: number, gain: number, pan = 0) =>
  s.flute(hz(m), { at, dur, gain, pan, breath: 0.06, wet: 0.5 })
const pad = (s: Synth, ms: number[], at: number, dur: number, gain = 0.02) =>
  synthPad(s, ms.map(hz), { at, dur, attack: dur * 0.3, release: dur * 0.5, gain, wet: 0.65, bright: 0.25 })
const side = () => (Math.random() < 0.5 ? -1 : 1) * (0.1 + Math.random() * 0.25)

const cues: Record<string, (s: Synth) => void> = {
  // ── interface: kalimba plucks ───────────────────────────────────────────────────────
  tap: s => kal(s, B5, 0, 0.07, side(), 0.7),
  select: s => { kal(s, D5, 0, 0.07); kal(s, A5, 0.05, 0.06) },
  sheetOpen: s => { [D5, Fs5, A5].forEach((m, i) => kal(s, m, i * 0.045, 0.06, -0.2 + i * 0.2, 0.8)) },
  sheetClose: s => { [A5, Fs5, D5].forEach((m, i) => kal(s, m, i * 0.045, 0.05, 0.2 - i * 0.2, 0.8)) },
  back: s => { kal(s, Fs5, 0, 0.06); kal(s, D5, 0.07, 0.06) },
  nope: s => { kal(s, A4, 0, 0.07, 0, 0.5); kal(s, Fs4, 0.11, 0.07, 0, 0.7); knock(s, D3 + 12, 0.1, 0.05) },
  join: s => { chirp(s, A5, D6, 0, 0.05, -0.2); chirp(s, B5, E6, 0.12, 0.05, 0.2); kal(s, D6, 0.2, 0.05) },
  leave: s => { chirp(s, E6, B5, 0, 0.05, 0.2); kal(s, A5, 0.08, 0.06, 0.2); kal(s, D5, 0.2, 0.06, -0.2, 0.9) },
  playAgain: s => { [D5, E5, Fs5, A5, D6].forEach((m, i) => kal(s, m, i * 0.07, 0.065, -0.3 + i * 0.15)) },

  // ── a Pokémon joins the Party: its ground sets its voice ─────────────────────────────
  // the sky: a quick chirp up and a high tine
  catchSky: s => { chirp(s, A5, E6, 0, 0.06, -0.15, 0.1); chirp(s, B5, Fs6, 0.1, 0.05, 0.15, 0.08); kal(s, D6, 0.16, 0.06); kal(s, A5, 0.24, 0.05) },
  // the water: two round drops and a low tine
  catchWater: s => { drop(s, B4, 0, 0.07, -0.2); drop(s, Fs5, 0.1, 0.06, 0.2); kal(s, D5, 0.18, 0.07); kal(s, A4, 0.26, 0.06) },
  // the ground: a wooden knock, a warm tine, a small step up
  catchEarth: s => { knock(s, D3 + 12, 0, 0.12); knock(s, A3 + 12, 0.09, 0.08); kal(s, D5, 0.12, 0.07); kal(s, Fs5, 0.2, 0.06) },

  // ── items and cards ───────────────────────────────────────────────────────────────────
  // an item taken: one bright tine and a tiny crunch of the tall grass
  item: s => { kal(s, A5, 0, 0.07, side(), 0.6); s.noise({ at: 0, dur: 0.04, gain: 0.012, filter: 'highpass', freq: 5000 }) },
  // a card taken: a papery swish and a tine
  drawCard: s => { s.noise({ dur: 0.12, gain: 0.014, filter: 'bandpass', freq: 3200, to: 1800, q: 1.2 }); kal(s, Fs5, 0.06, 0.065); kal(s, B5, 0.12, 0.05) },
  discard: s => { s.swept({ from: 1100, to: 400, dur: 0.18, type: 'triangle', gain: 0.03 }); kal(s, A4, 0.12, 0.05, 0, 0.5) },
  // three matching items cleared: a falling run of tines
  clearItems: s => { [E6, B5, A5, Fs5, D5].forEach((m, i) => kal(s, m, i * 0.05, 0.05, 0.3 - i * 0.15, 0.6)) },
  reshuffle: s => { s.noise({ dur: 0.35, gain: 0.016, filter: 'bandpass', freq: 2400, to: 3600, q: 0.9 }); kal(s, D5, 0.2, 0.04); kal(s, A5, 0.3, 0.04) },

  // ── eggs and training ─────────────────────────────────────────────────────────────────
  // an egg laid: a soft round pop and one warm tine (rises with each egg of a lay)
  egg: s => { drop(s, D5, 0, 0.06); kal(s, A5, 0.04, 0.07, 0, 0.9) },
  eggLost: s => { kal(s, A5, 0, 0.06, 0, 0.6); kal(s, D5, 0.09, 0.06, 0, 0.8); knock(s, D3 + 12, 0.1, 0.05) },
  // a card trained: two warm low tines and a breath of pad
  train: s => { kal(s, D4, 0, 0.08, 0, 1.4); kal(s, A4, 0.12, 0.07, 0, 1.4); pad(s, [D4, A4, Fs5 - 12], 0, 1.2, 0.015) },

  // ── Moves and the Hunt ───────────────────────────────────────────────────────────────
  // a Move fires: a rising shimmer of tines under a chirp
  power: s => { [D5, E5, Fs5, A5].forEach((m, i) => kal(s, m, i * 0.04, 0.05, -0.3 + i * 0.2, 0.7)); chirp(s, B5, Fs6, 0.1, 0.04) },
  huntWin: s => { chirp(s, D6, A5, 0, 0.05); kal(s, A5, 0.07, 0.07); kal(s, D6, 0.14, 0.07); kal(s, Fs6, 0.21, 0.06) },
  huntMiss: s => { chirp(s, A5, E5, 0, 0.045); kal(s, Fs5, 0.1, 0.06, 0, 0.6); kal(s, D5, 0.2, 0.06, 0, 0.9) },

  // ── turns and rounds ─────────────────────────────────────────────────────────────────
  yourTurn: s => { chirp(s, B5, E6, 0, 0.05, -0.1); kal(s, A5, 0.1, 0.075); kal(s, D6, 0.2, 0.075); pad(s, [D4, A4], 0, 0.9, 0.012) },
  pass: s => { kal(s, B4, 0, 0.05, 0, 0.6) },
  // a round is over: a falling-then-rising little phrase on the ocarina over a pad
  roundEnd: s => { pad(s, [D4, A4, Fs5], 0, 2.4, 0.02); ocarina(s, A4, 0.05, 0.4, 0.06); ocarina(s, B4, 0.4, 0.35, 0.06); ocarina(s, D5, 0.75, 0.9, 0.065); kal(s, A5, 0.8, 0.06); kal(s, D6, 0.9, 0.05) },
  // the last round: two low ocarina calls like an owl at dusk, and a slow tine
  finalRound: s => { ocarina(s, D4, 0, 0.7, 0.07); ocarina(s, A3, 0.8, 1.1, 0.07); pad(s, [D4, A4], 0, 2.4, 0.02); kal(s, A4, 1.5, 0.06, 0, 1.6) },

  // ── the start and the end ────────────────────────────────────────────────────────────
  startGame: s => { pad(s, [D4, A4, Fs5], 0, 3, 0.024); [D5, E5, Fs5, A5, B5, D6].forEach((m, i) => kal(s, m, 0.2 + i * 0.11, 0.065, -0.4 + i * 0.16)); chirp(s, A5, E6, 0.95, 0.05); chirp(s, B5, Fs6, 1.1, 0.045, 0.2) },
  win: s => { pad(s, [D4, A4, Fs5, D5], 0, 3.4, 0.028); [D5, Fs5, A5, D6, Fs6, A5 + 12].forEach((m, i) => kal(s, m, i * 0.1, 0.07, -0.4 + i * 0.16, 1.4)); trill(s, A5, 4, 0.7, 0.05, -0.2); trill(s, B5, 4, 0.95, 0.045, 0.2); ocarina(s, D5, 0.8, 1.8, 0.06) },
  lose: s => { pad(s, [D4, B3, Fs4], 0, 3, 0.02); ocarina(s, A4, 0, 0.6, 0.055); ocarina(s, Fs4, 0.55, 0.6, 0.055); ocarina(s, D4, 1.1, 1.5, 0.055); kal(s, D3 + 12, 1.1, 0.06, 0, 1.5) },
}

/** The grove: a very quiet bed of slow soft chords with a bright chime now and then, far-off bird calls, and a water
 *  drop, with long rests. */
const grove: AmbienceFn = s => {
  let live = true
  const timers: number[] = []
  const later = (sec: number, fn: () => void) => { timers.push(window.setTimeout(() => { if (live) fn() }, sec * 1000)) }
  const CH = [[D4, A4, Fs5], [B3, Fs4, D5], [D4, A4, E5], [A3, E4, B4]]
  let c = 0
  const chords = () => { pad(s, CH[c++ % CH.length], 0, 9, 0.011); later(8, chords) }
  const call = () => {
    const top = [A5, B5, D6, E6][Math.floor(Math.random() * 4)]
    const pan = (Math.random() - 0.5) * 1.4
    const n = 1 + Math.floor(Math.random() * 3)
    for (let i = 0; i < n; i++) chirp(s, top - (i % 2) * 2, top + 3 + (i % 2) * 2, i * 0.16, 0.012, pan, 0.07)
    later(6 + Math.random() * 10, call)
  }
  const chime = () => {
    const m = [D5, E5, Fs5, A5, B5][Math.floor(Math.random() * 5)]
    kal(s, m, 0, 0.016, (Math.random() - 0.5), 1.4)
    if (Math.random() < 0.5) kal(s, m + 7 > B5 ? m - 5 : m + 5, 0.4, 0.012, (Math.random() - 0.5), 1.4)
    later(10 + Math.random() * 12, chime)
  }
  const water = () => { drop(s, [B4, D5, Fs5][Math.floor(Math.random() * 3)], 0, 0.014, (Math.random() - 0.5)); later(12 + Math.random() * 14, water) }
  later(1.5, chords)
  later(4, call)
  later(8, chime)
  later(14, water)
  return () => { live = false; timers.forEach(t => window.clearTimeout(t)) }
}

const haptic: Record<string, HapticId> = {
  select: 'select', nope: 'fail', catchSky: 'confirm', catchWater: 'confirm', catchEarth: 'confirm', egg: 'tap', power: 'tap',
  huntWin: 'confirm', huntMiss: 'alert', train: 'tap', yourTurn: 'turn', finalRound: 'alert', roundEnd: 'confirm',
  win: 'success', lose: 'fail',
}

const categories: Record<string, SoundCategory> = {}
for (const n of WINGSPAN_UI_CUES) categories[n] = 'ui'
for (const n of WINGSPAN_PLAY_CUES) categories[n] = 'play'
for (const n of WINGSPAN_SCORE_CUES) categories[n] = 'score'

const wingspanPack: SoundPack = {
  id: 'wingspan',
  name: 'Wingspan Pocket',
  cues: cues as SoundPack['cues'],
  groups: [
    { label: 'Interface: buttons and sheets', cues: WINGSPAN_UI_CUES },
    { label: 'A Pokémon joins: one voice per ground', cues: ['catchSky', 'catchWater', 'catchEarth'] },
    { label: 'Items and cards', cues: ['item', 'drawCard', 'discard', 'clearItems', 'reshuffle'] },
    { label: 'Eggs and training', cues: ['egg', 'eggLost', 'train'] },
    { label: 'Moves and the Hunt', cues: ['power', 'huntWin', 'huntMiss'] },
    { label: 'Turns and rounds', cues: ['yourTurn', 'pass', 'roundEnd', 'finalRound'] },
    { label: 'Start and end', cues: WINGSPAN_SCORE_CUES },
  ],
  haptic,
  ambience: { grove },
  categories,
  scenes: ['startGame', 'roundEnd', 'finalRound', 'win', 'lose'],
  space: 0.35,
}

const trim: Record<string, number> = {}
for (const n of WINGSPAN_ALL_CUES) trim[n] = 1.8
for (const n of ['tap', 'item', 'pass', 'sheetClose', 'drawCard']) trim[n] = 2.4
wingspanPack.trim = trim

export default wingspanPack
