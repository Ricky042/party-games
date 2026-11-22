// Tend's sound: a calm valley. Only three recorded instruments speak: the hang drum (its own notes, never moved), an Aria handpan and
// a soft piano, with the synth pad under the big moments. No noise. Every pitched note is in C major pentatonic (C D E G A), which all
// the songs in the rotation contain, so a cue never clashes with the music. One cue is one gesture, at most six sample voices.

import type { HapticId, SoundCategory, SoundPack } from '../types'
import type { Synth } from '../synth'
import { chordOf, midiHz, note, type NoteOpts } from '../sampler'
import { synthPad } from '../voices'
import { TEND } from './tendMusic'
import { TEND_AMBIENCE } from './tendBed'
import { TEND_PLAY_CUES, TEND_SCORE_CUES, TEND_UI_CUES } from '../derive/tendCues'

const PC = [0, 2, 4, 7, 9]
/** Step `i` notes through C major pentatonic from `base` (a pentatonic MIDI note): pent(2, 60) is E4, pent(-1, 60) is A3. */
export function pent(i: number, base: number): number {
  const idx = Math.floor(base / 12) * 5 + Math.max(0, PC.indexOf(((base % 12) + 12) % 12)) + i
  return Math.floor(idx / 5) * 12 + PC[((idx % 5) + 5) % 5]
}

// The three voices. The hang drum may only play A3 D4 E4 G4 A4 C5 D5 (57 62 64 67 69 72 74).
type O = NoteOpts
const hang = (s: Synth, m: number, at: number, gain: number, o: O = {}) => note(s, TEND, 'hang', m, { at, gain, vel: 0.5, wet: 0.55, release: 0.2, ...o })
const aria = (s: Synth, m: number, at: number, gain: number, o: O = {}) => note(s, TEND, 'aria', m, { at, gain, vel: 0.5, wet: 0.6, release: 0.25, ...o })
const piano = (s: Synth, m: number, at: number, gain: number, o: O = {}) => note(s, TEND, 'piano', m, { at, gain, vel: 0.5, wet: 0.5, release: 0.2, ...o })
const pad = (s: Synth, ms: number[], at: number, dur: number, gain = 0.03) =>
  synthPad(s, ms.map(m => midiHz(m)), { at, dur, attack: dur * 0.35, release: dur * 0.5, gain, wet: 0.75, bright: 0.15 })
const side = () => (Math.random() < 0.5 ? -1 : 1) * (0.15 + Math.random() * 0.3)

/** The hang drum's own notes by name, for reading. */
const A3 = 57, D4 = 62, E4 = 64, G4 = 67, A4 = 69, C5 = 72, D5 = 74

/** A two-note hang glide: from the note before, ending on the stop's own note. */
const glide = (from: number, to: number) => (s: Synth) => {
  hang(s, from, 0, 0.4, { dur: 0.22, vel: 0.4, pan: -0.15 })
  hang(s, to, 0.1, 0.55, { dur: 0.55, vel: 0.55, pan: 0.1 })
}

const cues: Record<string, (s: Synth) => void> = {
  // ── interface: a finger on glass, short and soft ───────────────────────────────────────
  tap: s => hang(s, A4, 0, 0.4, { dur: 0.2, vel: 0.4 }),
  select: s => { hang(s, G4, 0, 0.5, { dur: 0.35 }); piano(s, 79, 0.05, 0.25, { dur: 0.3, vel: 0.35 }) },
  unselect: s => hang(s, D4, 0, 0.42, { dur: 0.3, vel: 0.35 }),
  sheetOpen: s => { aria(s, 64, 0, 0.35, { dur: 0.35, pan: -0.2 }); aria(s, 67, 0.07, 0.35, { dur: 0.35 }); aria(s, 72, 0.14, 0.4, { dur: 0.5, pan: 0.2 }) },
  sheetClose: s => { aria(s, 72, 0, 0.3, { dur: 0.3, pan: 0.2 }); aria(s, 67, 0.07, 0.3, { dur: 0.3 }); aria(s, 64, 0.14, 0.32, { dur: 0.4, pan: -0.2 }) },
  menuOpen: s => { piano(s, 67, 0, 0.35, { dur: 0.4, vel: 0.4 }); piano(s, 72, 0.09, 0.4, { dur: 0.5, vel: 0.45, pan: 0.15 }) },
  menuClose: s => { piano(s, 72, 0, 0.32, { dur: 0.3, vel: 0.4 }); piano(s, 67, 0.09, 0.35, { dur: 0.4, vel: 0.35, pan: -0.15 }) },
  back: s => { hang(s, G4, 0, 0.4, { dur: 0.2, vel: 0.4 }); hang(s, D4, 0.09, 0.45, { dur: 0.35, vel: 0.4 }) },
  toggle: s => { hang(s, E4, 0, 0.4, { dur: 0.15, vel: 0.4 }); hang(s, A4, 0.07, 0.45, { dur: 0.3, vel: 0.45 }) },
  copy: s => { piano(s, 76, 0, 0.3, { dur: 0.2, vel: 0.4, pan: -0.2 }); piano(s, 79, 0.06, 0.3, { dur: 0.3, vel: 0.4, pan: 0.2 }) },
  nope: s => { piano(s, 62, 0, 0.45, { dur: 0.3, vel: 0.4 }); piano(s, 57, 0.1, 0.5, { dur: 0.5, vel: 0.4 }) },
  undo: s => { hang(s, D5, 0, 0.35, { dur: 0.18, vel: 0.4, pan: 0.2 }); hang(s, A4, 0.07, 0.38, { dur: 0.18, vel: 0.4 }); hang(s, E4, 0.14, 0.42, { dur: 0.4, vel: 0.4, pan: -0.2 }) },
  edit: s => { piano(s, 69, 0, 0.3, { dur: 0.2, vel: 0.4 }); piano(s, 72, 0.06, 0.35, { dur: 0.35, vel: 0.4 }) },
  lookAround: s => { aria(s, 76, 0, 0.3, { dur: 0.6, vel: 0.4, pan: -0.4, attack: 0.03 }); aria(s, 79, 0.22, 0.28, { dur: 0.7, vel: 0.35, pan: 0.4, attack: 0.03 }) },
  'stop:woods': glide(A3, D4),
  'stop:farm': glide(D4, E4),
  'stop:pond': glide(E4, G4),
  'stop:mines': glide(D4, A3),
  'stop:shop': glide(G4, A4),
  'stop:depot': glide(A4, C5),
  join: s => { hang(s, G4, 0, 0.45, { dur: 0.35, pan: -0.2 }); hang(s, A4, 0.1, 0.45, { dur: 0.35 }); hang(s, D5, 0.2, 0.5, { dur: 0.7, pan: 0.2 }) },
  leave: s => { hang(s, D5, 0, 0.38, { dur: 0.3, pan: 0.2, vel: 0.4 }); hang(s, A4, 0.11, 0.38, { dur: 0.3, vel: 0.4 }); hang(s, E4, 0.22, 0.4, { dur: 0.6, pan: -0.2, vel: 0.4 }) },
  playAgain: s => { hang(s, G4, 0, 0.45, { dur: 0.3 }); hang(s, C5, 0.1, 0.45, { dur: 0.35, pan: 0.15 }); hang(s, D5, 0.2, 0.5, { dur: 0.7, pan: -0.15 }) },

  // ── the road: tasks, energy ────────────────────────────────────────────────────────────
  tasksTaken: s => { chordOf(s, TEND, 'piano', [60, 64, 67], { gain: 0.5, vel: 0.45, wet: 0.5, dur: 0.9, spread: 0.4 }); hang(s, C5, 0.1, 0.4, { dur: 0.8 }) },
  deal: s => piano(s, 79, 0, 0.22, { dur: 0.2, vel: 0.3, pan: side() }),
  taskStart: s => { hang(s, A4, 0, 0.42, { dur: 0.3 }); hang(s, D5, 0.09, 0.45, { dur: 0.5, pan: 0.15 }) },
  taskDone: s => { piano(s, 64, 0, 0.4, { dur: 0.5, vel: 0.45 }); piano(s, 67, 0.08, 0.4, { dur: 0.5, vel: 0.45, pan: 0.1 }); piano(s, 72, 0.16, 0.45, { dur: 0.7, vel: 0.5, pan: 0.2 }); aria(s, 72, 0.2, 0.3, { dur: 1 }) },
  energy: s => { hang(s, D5, 0, 0.38, { dur: 0.3, pan: 0.15 }); piano(s, 81, 0.05, 0.28, { dur: 0.4, vel: 0.35, pan: -0.15 }) },
  gain: s => { hang(s, G4, 0, 0.4, { dur: 0.2, vel: 0.4 }); hang(s, C5, 0.06, 0.42, { dur: 0.4, vel: 0.45 }) },
  claim: s => { piano(s, 55, 0, 0.4, { dur: 0.7, vel: 0.45 }); hang(s, C5, 0.07, 0.45, { dur: 0.6, pan: -0.15 }); hang(s, D5, 0.17, 0.45, { dur: 0.8, pan: 0.15 }) },
  skip: s => { hang(s, A4, 0, 0.35, { dur: 0.15, vel: 0.35 }); hang(s, G4, 0.07, 0.35, { dur: 0.25, vel: 0.35 }) },
  move: s => hang(s, D4, 0, 0.35, { dur: 0.22, vel: 0.35, pan: side() }),

  // ── the farm ───────────────────────────────────────────────────────────────────────────
  till: s => { piano(s, 60, 0, 0.55, { dur: 0.35, vel: 0.4 }); hang(s, A3, 0.04, 0.4, { dur: 0.3, vel: 0.35 }) },
  fence: s => { hang(s, D4, 0, 0.45, { dur: 0.18, vel: 0.5, pan: -0.1 }); hang(s, D4, 0.1, 0.35, { dur: 0.2, vel: 0.35, pan: 0.1 }) },
  trellis: s => { for (let i = 0; i < 4; i++) aria(s, pent(i, 60), i * 0.07, 0.3, { dur: 0.3, vel: 0.4, pan: -0.2 + i * 0.12 }) },
  plant: s => { hang(s, A4, 0, 0.35, { dur: 0.25, vel: 0.35 }); piano(s, 76, 0.08, 0.28, { dur: 0.4, vel: 0.35, pan: 0.15 }) },
  water: s => { [84, 79, 76].forEach((m, i) => piano(s, m, i * 0.09, 0.26 - i * 0.03, { dur: 0.3, vel: 0.35, pan: i % 2 ? 0.3 : -0.3 })) },
  grow: s => { for (let i = 0; i < 4; i++) aria(s, pent(i * 2, 67), i * 0.14, 0.28, { dur: 0.55, vel: 0.4, attack: 0.05, pan: -0.15 + i * 0.1 }) },
  harvest: s => { for (let i = 0; i < 3; i++) piano(s, pent(i * 2, 72), i * 0.07, 0.38, { dur: 0.5, vel: 0.45, pan: -0.15 + i * 0.15 }); hang(s, A4, 0.04, 0.4, { dur: 0.7 }) },
  harvestBig: s => { [G4, A4, C5, D5].forEach((m, i) => hang(s, m, i * 0.08, 0.4, { dur: 0.6, pan: -0.25 + i * 0.17 })); piano(s, 60, 0.02, 0.45, { dur: 1 }); piano(s, 67, 0.1, 0.4, { dur: 1, vel: 0.45 }) },
  animal: s => { aria(s, 55, 0, 0.4, { dur: 0.45, vel: 0.4, attack: 0.02, pan: -0.15 }); aria(s, 60, 0.12, 0.4, { dur: 0.6, vel: 0.4, attack: 0.02, pan: 0.15 }) },

  // ── the woods and the mines ────────────────────────────────────────────────────────────
  dig: s => { piano(s, 55, 0, 0.5, { dur: 0.3, vel: 0.4 }); hang(s, A3, 0.04, 0.35, { dur: 0.2, vel: 0.35 }) },
  find: s => { piano(s, 81, 0, 0.26, { dur: 0.3, vel: 0.35, pan: -0.2 }); hang(s, D5, 0.08, 0.4, { dur: 0.5, pan: 0.15 }) },
  findRare: s => { hang(s, A4, 0, 0.42, { dur: 0.4 }); hang(s, D5, 0.1, 0.42, { dur: 0.5, pan: 0.15 }); piano(s, 79, 0.2, 0.35, { dur: 0.7, vel: 0.45, pan: -0.15 }); piano(s, 84, 0.3, 0.38, { dur: 0.9, vel: 0.5, pan: 0.2 }); aria(s, 72, 0.3, 0.3, { dur: 1.1 }) },
  bonus: s => { hang(s, C5, 0, 0.42, { dur: 0.4, pan: -0.15 }); aria(s, 79, 0.07, 0.3, { dur: 0.7, pan: 0.2 }) },
  levelUp: s => { [E4, G4, C5, D5].forEach((m, i) => hang(s, m, i * 0.1, 0.42, { dur: 0.6, pan: -0.25 + i * 0.17 })); piano(s, 79, 0.4, 0.4, { dur: 1.1, vel: 0.5 }); aria(s, 84, 0.4, 0.28, { dur: 1.2 }) },
  geode: s => { piano(s, 88, 0, 0.26, { dur: 0.2, vel: 0.45, pan: -0.2 }); hang(s, D5, 0.06, 0.4, { dur: 0.5 }); aria(s, 81, 0.12, 0.28, { dur: 0.8, pan: 0.2 }); piano(s, 84, 0.2, 0.3, { dur: 0.9, vel: 0.4, pan: 0.1 }) },
  unlock: s => { [67, 72, 76].forEach((m, i) => piano(s, m, i * 0.09, 0.4, { dur: 0.5, vel: 0.45, pan: -0.2 + i * 0.2 })); aria(s, 72, 0.18, 0.3, { dur: 1.1 }) },

  // ── the pond ───────────────────────────────────────────────────────────────────────────
  roll: s => { [79, 76, 72, 69].forEach((m, i) => piano(s, m, i * 0.05, 0.28, { dur: 0.25, vel: 0.35, pan: i % 2 ? 0.3 : -0.3 })) },
  catch: s => { hang(s, A4, 0, 0.42, { dur: 0.4 }); piano(s, 76, 0.06, 0.3, { dur: 0.4, vel: 0.4, pan: 0.2 }); piano(s, 81, 0.12, 0.28, { dur: 0.6, vel: 0.4, pan: -0.2 }) },

  // ── the shop and the depot ─────────────────────────────────────────────────────────────
  stamp: s => { piano(s, 60, 0, 0.6, { dur: 0.35, vel: 0.6 }); hang(s, A3, 0, 0.45, { dur: 0.3, vel: 0.5 }) },
  lineDone: s => { [E4, G4, C5].forEach((m, i) => hang(s, m, i * 0.08, 0.42, { dur: 0.5, pan: -0.2 + i * 0.2 })); piano(s, 60, 0.05, 0.4, { dur: 0.9 }); piano(s, 67, 0.12, 0.35, { dur: 0.9, vel: 0.45 }) },
  coin: s => { piano(s, 84, 0, 0.26, { dur: 0.25, vel: 0.45, pan: -0.2 }); piano(s, 88, 0.06, 0.26, { dur: 0.3, vel: 0.45, pan: 0.2 }) },
  sell: s => { piano(s, 88, 0, 0.24, { dur: 0.2, vel: 0.45, pan: -0.2 }); piano(s, 91, 0.07, 0.24, { dur: 0.3, vel: 0.45, pan: 0.2 }); hang(s, G4, 0, 0.32, { dur: 0.3, vel: 0.4 }) },
  place: s => { hang(s, D4, 0, 0.45, { dur: 0.25, vel: 0.45 }); piano(s, 67, 0.05, 0.3, { dur: 0.4, vel: 0.35, pan: 0.15 }) },
  rowDone: s => { [D4, G4, A4, D5].forEach((m, i) => hang(s, m, i * 0.08, 0.42, { dur: 0.55, pan: -0.25 + i * 0.17 })); piano(s, 48, 0.02, 0.5, { dur: 1 }) },

  // ── the neighbours' cards ──────────────────────────────────────────────────────────────
  draw: s => { piano(s, 72, 0, 0.22, { dur: 0.2, vel: 0.35, pan: -0.15 }); piano(s, 76, 0.05, 0.24, { dur: 0.3, vel: 0.35, pan: 0.15 }) },
  keep: s => { hang(s, G4, 0, 0.42, { dur: 0.3 }); hang(s, C5, 0.1, 0.45, { dur: 0.6, pan: 0.1 }); piano(s, 48, 0.1, 0.4, { dur: 0.8 }) },
  swap: s => { hang(s, E4, 0, 0.4, { dur: 0.25, pan: -0.5 }); hang(s, A4, 0.07, 0.4, { dur: 0.3, pan: 0.5 }) },
  gift: s => { for (let i = 0; i < 3; i++) piano(s, pent(i, 72), i * 0.08, 0.32, { dur: 0.45, vel: 0.4, pan: -0.15 + i * 0.15 }); hang(s, G4, 0.24, 0.4, { dur: 0.7 }) },
  claimGifts: s => { for (let i = 0; i < 4; i++) piano(s, pent(i, 72), i * 0.1, 0.34, { dur: 0.6, vel: 0.45, pan: -0.25 + i * 0.17 }); hang(s, G4, 0, 0.4, { dur: 0.9 }) },
  nbDone: s => { hang(s, A4, 0, 0.42, { dur: 0.3 }); hang(s, D5, 0.1, 0.45, { dur: 0.5, pan: 0.15 }); aria(s, 81, 0.2, 0.28, { dur: 0.9, pan: -0.15 }) },

  // ── the round ──────────────────────────────────────────────────────────────────────────
  finish: s => { [D4, G4, C5].forEach((m, i) => hang(s, m, i * 0.1, 0.42, { dur: 0.6, pan: -0.2 + i * 0.2 })); piano(s, 48, 0, 0.45, { dur: 1 }) },
  otherDone: s => hang(s, E4, 0, 0.3, { dur: 0.4, vel: 0.3, pan: side() }),
  allDone: s => { piano(s, 55, 0, 0.4, { dur: 1.1 }); hang(s, G4, 0, 0.4, { dur: 0.7, pan: -0.2 }); hang(s, C5, 0.12, 0.42, { dur: 0.8 }); hang(s, D5, 0.24, 0.45, { dur: 0.9, pan: 0.2 }); aria(s, 79, 0.3, 0.28, { dur: 1 }) },
  roundStart: yourTurn,
  yourTurn,

  // ── music moments ──────────────────────────────────────────────────────────────────────
  startGame: s => {
    hang(s, D4, 0, 0.4, { dur: 1, pan: -0.25 }); hang(s, G4, 0.3, 0.42, { dur: 1, pan: -0.05 }); hang(s, C5, 0.6, 0.45, { dur: 1, pan: 0.15 })
    piano(s, 55, 0.9, 0.45, { dur: 2.5, vel: 0.5 }); piano(s, 72, 0.9, 0.4, { dur: 2.5, vel: 0.5, pan: 0.2 }); aria(s, 79, 1.2, 0.3, { dur: 2.5, pan: -0.2 })
    pad(s, [48, 55, 64], 0.5, 3.2)
  },
  seasonScore: s => {
    ;[60, 64, 67, 72].forEach((m, i) => piano(s, m, i * 0.22, 0.4, { dur: 1, vel: 0.5, pan: -0.25 + i * 0.17 }))
    hang(s, A4, 0.9, 0.4, { dur: 1.5, pan: 0.2 }); aria(s, 76, 1.1, 0.28, { dur: 1.8, pan: -0.2 })
    pad(s, [48, 55, 64], 0.4, 2.8)
  },
  // the opening tune of the 'blockwalk' song: E5 D5 C5, then home
  results: s => {
    ;[76, 74, 72].forEach((m, i) => piano(s, m, i * 0.55, 0.45, { dur: 1.5, vel: 0.5, pan: 0.25 - i * 0.2 }))
    chordOf(s, TEND, 'piano', [48, 55, 64], { at: 1.8, gain: 0.5, vel: 0.45, wet: 0.5, dur: 3, spread: 0.4 }); aria(s, 79, 2.4, 0.28, { dur: 3 })
    pad(s, [48, 55, 64], 1.6, 4)
  },
  win: s => {
    ;[60, 64, 67, 72, 76].forEach((m, i) => piano(s, m, i * 0.25, 0.42, { dur: 1.2, vel: 0.55, pan: -0.3 + i * 0.15 }))
    hang(s, D5, 1.3, 0.45, { dur: 1, pan: 0.2 }); aria(s, 72, 1.8, 0.32, { dur: 4 }); piano(s, 79, 2, 0.4, { dur: 3, vel: 0.5, pan: -0.15 })
    pad(s, [48, 55, 64, 72], 0.8, 5)
  },
}

/** Two rising hang notes and a bright piano tail: your turn (and a new round). */
function yourTurn(s: Synth) {
  hang(s, A4, 0, 0.45, { dur: 0.4, pan: -0.15 }); hang(s, D5, 0.13, 0.48, { dur: 0.6, pan: 0.15 }); piano(s, 81, 0.26, 0.3, { dur: 0.9, vel: 0.4 })
}

const haptic: Record<string, HapticId> = {}
const set = (id: HapticId, names: string) => names.split(' ').forEach(n => { haptic[n] = id })
set('tap', 'tap select unselect stop:woods stop:farm stop:pond stop:mines stop:shop stop:depot undo gain coin place swap water till fence trellis move skip dig find')
set('select', 'plant animal taskStart energy draw catch bonus')
set('confirm', 'tasksTaken taskDone finish keep gift nbDone')
set('impact', 'stamp levelUp findRare')
set('success', 'claim lineDone rowDone unlock claimGifts seasonScore results win startGame')
set('turn', 'roundStart yourTurn allDone')
set('fail', 'nope')

const categories: Record<string, SoundCategory> = {}
for (const n of TEND_UI_CUES) categories[n] = 'ui'
for (const n of TEND_PLAY_CUES) categories[n] = 'play'
for (const n of TEND_SCORE_CUES) categories[n] = 'score'

// Levels, set by ear (tools/audio/ear.ts): ui peaks about -22 dBFS, play about -17, the scores under -10.
const trim: Record<string, number> = {
  tap: 0.8,
  select: 0.81,
  unselect: 1.12,
  sheetOpen: 0.59,
  sheetClose: 0.91,
  menuOpen: 1.05,
  menuClose: 1.5,
  back: 1.06,
  toggle: 0.43,
  copy: 1.4,
  nope: 1.05,
  undo: 1.12,
  edit: 1.12,
  lookAround: 1.3,
  'stop:woods': 1.13,
  'stop:farm': 0.90,
  'stop:pond': 1.00,
  'stop:mines': 1.05,
  'stop:shop': 0.61,
  'stop:depot': 1.08,
  join: 0.53,
  leave: 0.82,
  playAgain: 0.64,
  tasksTaken: 1.51,
  deal: 2.94,
  taskStart: 1,
  taskDone: 1.23,
  energy: 2.19,
  gain: 1.46,
  claim: 1.8,
  skip: 1.46,
  move: 2.74,
  till: 1.24,
  fence: 3.31,
  trellis: 1.72,
  plant: 1.26,
  water: 3.27,
  grow: 2.51,
  harvest: 1.35,
  harvestBig: 0.83,
  animal: 2.02,
  dig: 2.3,
  find: 2.21,
  findRare: 1.16,
  bonus: 1.51,
  levelUp: 1.04,
  geode: 1.41,
  unlock: 1.06,
  roll: 2.26,
  catch: 0.92,
  stamp: 0.95,
  lineDone: 0.88,
  coin: 2.99,
  sell: 1.95,
  place: 1.5,
  rowDone: 1.19,
  draw: 3.8,
  keep: 1.12,
  swap: 1.17,
  gift: 1.5,
  claimGifts: 1.48,
  nbDone: 1.15,
  finish: 1.22,
  otherDone: 1.75,
  allDone: 1.16,
  roundStart: 1.4,
  yourTurn: 1.4,
  startGame: 2.02,
  seasonScore: 1.91,
  results: 2.82,
  win: 2.66,
}

export const tendPack: SoundPack = {
  id: 'tend',
  name: 'Tend',
  space: 0.4,
  banks: [TEND],
  cues,
  haptic,
  categories,
  trim,
  scenes: [...TEND_SCORE_CUES],
  ambience: TEND_AMBIENCE,
  groups: [
    { label: 'Interface', cues: TEND_UI_CUES.filter(n => !n.startsWith('stop:')) },
    { label: 'The road', cues: [...TEND_UI_CUES.filter(n => n.startsWith('stop:')), 'tasksTaken', 'deal', 'taskStart', 'taskDone', 'energy', 'gain', 'claim', 'skip', 'move'] },
    { label: 'The farm', cues: ['till', 'fence', 'trellis', 'plant', 'water', 'grow', 'harvest', 'harvestBig', 'animal'] },
    { label: 'Woods and mines', cues: ['dig', 'find', 'findRare', 'bonus', 'levelUp', 'geode', 'unlock'] },
    { label: 'The pond', cues: ['roll', 'catch'] },
    { label: 'Shop and depot', cues: ['stamp', 'lineDone', 'coin', 'sell', 'place', 'rowDone'] },
    { label: 'Neighbors', cues: ['draw', 'keep', 'swap', 'gift', 'claimGifts', 'nbDone'] },
    { label: 'The round', cues: ['finish', 'otherDone', 'allDone', 'roundStart', 'yourTurn'] },
    { label: 'Music moments', cues: TEND_SCORE_CUES },
  ],
}

export default tendPack
