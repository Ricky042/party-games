// Harmonies' sound: "the meadow". Wooden tokens on a wooden board, a flute for the animals, a soft pad under the big
// moments; no noise beyond a breath. Every pitched note is in G major pentatonic (G A B D E), so nothing clashes with the
// meadow bed. Each kind of token has its own voice, so a player hears what landed without looking: water a round drop,
// fields a warm low marimba, trunks a knock, leaves a bright marimba, mountains a deep stone, buildings a little bell.
// A token set on top of another adds a wooden click as it seats ('stack').

import type { HapticId, SoundCategory, SoundPack, AmbienceFn } from '../types'
import type { Synth } from '../synth'
import { midiHz } from '../sampler'
import { marimba, reed, synthPad, epiano } from '../voices'
import { HARMONIES_ALL_CUES as HARMONIES_ALL, HARMONIES_PLAY_CUES, HARMONIES_SCORE_CUES, HARMONIES_UI_CUES } from '../derive/harmoniesCues'

const PC = [2, 4, 7, 9, 11] // D E G A B: G major pentatonic
/** Step `i` notes through G major pentatonic from `base` (a pentatonic MIDI note): gp(1, 67) is A4, gp(-1, 67) is E4. */
export function gp(i: number, base: number): number {
  const idx = Math.floor(base / 12) * 5 + Math.max(0, PC.indexOf(((base % 12) + 12) % 12)) + i
  return Math.floor(idx / 5) * 12 + PC[((idx % 5) + 5) % 5]
}
export const G_PENT = new Set(PC)

const hz = (m: number) => midiHz(m)
const G3 = 55, B3 = 59, D4 = 62, E4 = 64, G4 = 67, A4 = 69, B4 = 71, D5 = 74, E5 = 76, G5 = 79, A5 = 81, B5 = 83, D6 = 86

const mar = (s: Synth, m: number, at: number, gain: number, o: { dur?: number; pan?: number; wet?: number } = {}) =>
  marimba(s, hz(m), { at, gain, dur: 0.9, wet: 0.3, ...o })
const flute = (s: Synth, m: number, at: number, dur: number, gain: number, pan = 0) =>
  reed(s, hz(m), { kind: 'flute', at, dur, gain, pan, attack: 0.04, wet: 0.45 })
const pad = (s: Synth, ms: number[], at: number, dur: number, gain = 0.025) =>
  synthPad(s, ms.map(hz), { at, dur, attack: dur * 0.3, release: dur * 0.5, gain, wet: 0.7, bright: 0.2 })
const knock = (s: Synth, freq: number, at: number, gain: number) =>
  s.drum({ freq, dur: 0.12, skin: 'tek', at, gain })
const side = () => (Math.random() < 0.5 ? -1 : 1) * (0.1 + Math.random() * 0.25)

/** The six tokens' voices: one short gesture each. */
const TOKEN: Record<string, (s: Synth) => void> = {
  water: s => { s.tone({ freq: hz(D5) * s.vary(0.01), to: hz(G5), type: 'sine', dur: 0.16, gain: 0.12, attack: 0.004 }); mar(s, B4, 0.05, 0.1, { dur: 0.6, wet: 0.45 }) },
  field: s => { mar(s, G3, 0, 0.16, { dur: 0.7 }); mar(s, D4, 0.03, 0.08, { dur: 0.5 }) },
  trunk: s => { knock(s, 180, 0, 0.18); mar(s, B3, 0.01, 0.1, { dur: 0.45 }) },
  foliage: s => { mar(s, E5, 0, 0.11, { dur: 0.5 }); mar(s, A5, 0.06, 0.07, { dur: 0.4, pan: 0.2 }) },
  mountain: s => { knock(s, 90, 0, 0.2); mar(s, G3, 0, 0.12, { dur: 1 }); s.tone({ freq: hz(D4 - 12), type: 'sine', dur: 0.5, gain: 0.08, attack: 0.01 }) },
  building: s => { s.bell(hz(B5), { gain: 0.06, dur: 0.8, wet: 0.35 }); knock(s, 260, 0, 0.1) },
}

const cues: Record<string, (s: Synth) => void> = {
  // ── interface: soft wood ─────────────────────────────────────────────────────────────
  tap: s => mar(s, D5, 0, 0.08, { dur: 0.25, pan: side() }),
  select: s => { mar(s, G4, 0, 0.09, { dur: 0.3 }); mar(s, D5, 0.05, 0.08, { dur: 0.35 }) },
  toggle: s => { mar(s, D5, 0, 0.08, { dur: 0.2 }); mar(s, G5, 0.06, 0.08, { dur: 0.3 }) },
  sheetOpen: s => { [G4, B4, D5].forEach((m, i) => mar(s, m, i * 0.05, 0.07, { dur: 0.4, pan: -0.2 + i * 0.2 })) },
  sheetClose: s => { [D5, B4, G4].forEach((m, i) => mar(s, m, i * 0.05, 0.06, { dur: 0.35, pan: 0.2 - i * 0.2 })) },
  back: s => { mar(s, B4, 0, 0.08, { dur: 0.25 }); mar(s, G4, 0.07, 0.08, { dur: 0.35 }) },
  undo: s => { [E5, B4, G4].forEach((m, i) => mar(s, m, i * 0.06, 0.08, { dur: 0.3 })) },
  nope: s => { mar(s, A4, 0, 0.1, { dur: 0.3 }); mar(s, E4, 0.1, 0.1, { dur: 0.45 }) },
  join: s => { flute(s, D5, 0, 0.18, 0.06, -0.2); flute(s, G5, 0.12, 0.35, 0.06, 0.2) },
  leave: s => { flute(s, G5, 0, 0.18, 0.05, 0.2); flute(s, D5, 0.12, 0.35, 0.05, -0.2) },
  playAgain: s => { [G4, B4, D5, G5].forEach((m, i) => mar(s, m, i * 0.07, 0.09, { dur: 0.5 })) },

  // ── the dishes and the tokens ────────────────────────────────────────────────────────
  // three tokens lifted from a dish: three quick wooden clicks rising
  dish: s => { [D4, G4, B4].forEach((m, i) => { mar(s, m + 12, i * 0.07, 0.09, { dur: 0.35, pan: -0.2 + i * 0.2 }); knock(s, 300 + i * 40, i * 0.07, 0.04) }) },
  ...Object.fromEntries(Object.entries(TOKEN).map(([t, f]) => [`place:${t}`, f])),
  stack: s => { knock(s, 420, 0.04, 0.07); knock(s, 520, 0.09, 0.05) },
  // no room for it: it goes back in the box, a soft fall
  putBack: s => { mar(s, D5, 0, 0.07, { dur: 0.25 }); mar(s, A4, 0.08, 0.07, { dur: 0.25 }); mar(s, E4, 0.16, 0.08, { dur: 0.4 }) },
  // the dishes fill again from the bag
  refill: s => { for (let i = 0; i < 3; i++) knock(s, 220 + Math.random() * 120, i * 0.06, 0.05); mar(s, G4, 0.2, 0.05, { dur: 0.3 }) },

  // ── the animals ──────────────────────────────────────────────────────────────────────
  cardTake: s => { epiano(s, hz(B4), { gain: 0.05, dur: 0.5 }); epiano(s, hz(D5), { at: 0.06, gain: 0.05, dur: 0.6 }) },
  // an animal moves onto its habitat: a bird's call on the flute over a marimba fifth
  cube: s => { mar(s, G4, 0, 0.09, { dur: 0.7 }); mar(s, D5, 0, 0.06, { dur: 0.7 }); flute(s, B5, 0.05, 0.12, 0.05, 0.15); flute(s, D6, 0.17, 0.25, 0.05, 0.25) },
  // every cube of a card is out: a little phrase and a pad
  cardDone: s => { [G4, B4, D5, E5, G5].forEach((m, i) => mar(s, m, i * 0.08, 0.09, { dur: 0.6, pan: -0.3 + i * 0.15 })); flute(s, B5, 0.4, 0.6, 0.05); pad(s, [G3, D4, B4], 0.2, 1.6) },
  spiritKeep: s => { pad(s, [E4, B4, D5], 0, 1.8, 0.03); flute(s, E5, 0.15, 0.5, 0.05, -0.2); flute(s, B5, 0.5, 0.8, 0.05, 0.2) },

  // ── the turns ────────────────────────────────────────────────────────────────────────
  yourTurn: s => { flute(s, D5, 0, 0.16, 0.07, -0.1); flute(s, G5, 0.14, 0.45, 0.07, 0.1); mar(s, G4, 0.14, 0.08, { dur: 0.8 }) },
  turnPass: s => mar(s, B4, 0, 0.06, { dur: 0.5, pan: side() }),
  lastRound: s => { pad(s, [E4, B4, D5], 0, 2.2, 0.03); [E5, D5, B4, A4].forEach((m, i) => mar(s, m, 0.1 + i * 0.16, 0.08, { dur: 0.7 })) },

  // ── the scores ───────────────────────────────────────────────────────────────────────
  startGame: s => { pad(s, [G3, D4, B4], 0, 2.4, 0.03); [G4, A4, B4, D5].forEach((m, i) => mar(s, m, i * 0.12, 0.09, { dur: 0.8 })); flute(s, G5, 0.5, 0.4, 0.06); flute(s, A5, 0.85, 0.2, 0.05); flute(s, B5, 1.0, 0.8, 0.06) },
  tallyRow: s => { mar(s, D5, 0, 0.08, { dur: 0.4 }); mar(s, G5, 0.05, 0.06, { dur: 0.5 }) },
  win: s => { pad(s, [G3, D4, B4, D5], 0, 3, 0.035); [G4, B4, D5, G5, B5].forEach((m, i) => mar(s, m, i * 0.1, 0.1, { dur: 0.9 })); flute(s, D6, 0.55, 0.3, 0.06); flute(s, B5, 0.85, 0.3, 0.05); flute(s, G5 + 12, 1.15, 1.2, 0.06) },
  lose: s => { pad(s, [E4, B4, D5], 0, 2.4, 0.03); [B4, A4, G4, E4].forEach((m, i) => mar(s, m, i * 0.16, 0.08, { dur: 0.8 })) },
  soloEnd: s => { pad(s, [G3, D4, B4], 0, 2.6, 0.03); [D5, E5, G5].forEach((m, i) => mar(s, m, i * 0.14, 0.09, { dur: 0.8 })); flute(s, B5, 0.5, 1, 0.05) },
}

/** The meadow: a very quiet bed of far birds (flute pairs) and the odd marimba note over a slow pad, with long rests. */
const meadow: AmbienceFn = s => {
  let live = true
  const timers: number[] = []
  const later = (sec: number, fn: () => void) => { timers.push(window.setTimeout(() => { if (live) fn() }, sec * 1000)) }
  const CH = [[G3, D4, B4], [E4, B4, D5], [D4, A4, B4], [G3, B3, E4]]
  let c = 0
  const padLoop = () => { pad(s, CH[c++ % CH.length], 0, 9, 0.012); later(8, padLoop) }
  const bird = () => {
    const top = [G5, A5, B5, D6][Math.floor(Math.random() * 4)]
    const pan = (Math.random() - 0.5) * 1.4
    flute(s, top, 0, 0.1, 0.022, pan)
    flute(s, gp(Math.random() < 0.5 ? -1 : -2, top), 0.14, 0.18, 0.02, pan)
    if (Math.random() < 0.4) flute(s, top, 0.4, 0.1, 0.018, pan)
    later(5 + Math.random() * 9, bird)
  }
  const drop = () => { mar(s, gp(Math.floor(Math.random() * 7), G4), 0, 0.03, { dur: 1, wet: 0.6, pan: (Math.random() - 0.5) }); later(7 + Math.random() * 10, drop) }
  later(1.5, padLoop)
  later(4, bird)
  later(9, drop)
  return () => { live = false; timers.forEach(t => window.clearTimeout(t)) }
}

const haptic: Record<string, HapticId> = {
  select: 'select', nope: 'fail', dish: 'select', putBack: 'alert', cardTake: 'confirm', cube: 'confirm', cardDone: 'success',
  spiritKeep: 'confirm', yourTurn: 'turn', lastRound: 'alert', win: 'success', lose: 'fail',
  ...Object.fromEntries(Object.keys(TOKEN).map(t => [`place:${t}`, 'tap' as HapticId])),
}

const categories: Record<string, SoundCategory> = {}
for (const n of HARMONIES_UI_CUES) categories[n] = 'ui'
for (const n of HARMONIES_PLAY_CUES) categories[n] = 'play'
for (const n of HARMONIES_SCORE_CUES) categories[n] = 'score'

const harmoniesPack: SoundPack = {
  id: 'harmonies',
  name: 'Harmonies',
  cues: cues as SoundPack['cues'],
  groups: [
    { label: 'Interface: buttons and sheets', cues: HARMONIES_UI_CUES },
    { label: 'Tokens: one voice per kind', cues: HARMONIES_PLAY_CUES.filter(c => c === 'dish' || c.startsWith('place:') || c === 'stack' || c === 'putBack' || c === 'refill') },
    { label: 'Animals and spirits', cues: ['cardTake', 'cube', 'cardDone', 'spiritKeep'] },
    { label: 'Turns', cues: ['yourTurn', 'turnPass', 'lastRound'] },
    { label: 'Start and end', cues: HARMONIES_SCORE_CUES },
  ],
  haptic,
  ambience: { meadow },
  categories,
  scenes: ['startGame', 'win', 'lose', 'soloEnd'],
  space: 0.3,
}

// Levels, matched to Home and Tend with the ear tool: the whole pack up about 5 dB, the quietest ticks a little more.
const trim: Record<string, number> = {}
for (const n of HARMONIES_ALL) trim[n] = 1.8
for (const n of ['tap', 'stack', 'refill', 'turnPass', 'sheetClose']) trim[n] = 2.4
harmoniesPack.trim = trim

export default harmoniesPack
