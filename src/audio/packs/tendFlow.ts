// Tend's flowing handpan songs. The older pieces in tendMusic.ts pluck a few notes per bar over a pad, which reads as separate
// notes. These are songs: a steady roll of notes that never stops (the arpeggio is one pattern, cycled), each ringing into the
// next; the chords share a top note that stays put while the roots move under it; and a melody written note by note rides on
// top, stating a phrase and answering it. They are laid out like a track: intro, tune, tune with more under it, a second tune
// on shifted chords, the first tune again, a thin ending, and a last chord that rings out.
//
// A song is data (a `Flow`): its tempo and grid, its chords, its arpeggio patterns, and its melodies, written as bars of
// `degree:steps` tokens (`r` is a rest; degrees index the flow's `scale`). The engine is `playFlow`. Like tendMusic.ts it has no
// timers: the ear tool renders a whole song, and a bed can schedule it a bar at a time.

import type { SoundPack } from '../types'
import type { Synth } from '../synth'
import { midiHz, note } from '../sampler'
import { synthPad } from '../voices'
import { G, TEND, seeded } from './tendMusic'

type Rng = ReturnType<typeof seeded>
type Inst = 'aria' | 'mumi' | 'hang'
/** One bar of an arpeggio: indices into a chord (0 is its bass note), or null for a rest. */
type Pat = (number | null)[]

export interface Section {
  /** Bars. */
  n: number
  /** The chords, one a bar, repeating. */
  loop: string[]
  arp: string
  /** The level of the roll, 0..1; a pair rises or falls across the section. */
  lvl: number | [number, number]
  /** Which melody plays (its bars cycle) and how hard. */
  mel?: string
  mlvl?: number
  /** Semitones the melody is moved. */
  up?: number
  /** A soft low piano note on each bar's first beat (level) and the pad's level. */
  bass?: number
  pad?: number
  /** A second roll, an octave up, in a pattern of another length so the two drift against each other. */
  arp2?: string
  lvl2?: number
}

export interface Flow {
  name: string
  label: string
  /** The instrument that plays the roll (and the tune, unless `lead` is another). */
  inst: Inst
  lead?: 'piano' | 'rhodes'
  /** Quarter notes a minute, grid steps a quarter note, and steps a bar. */
  bpm: number
  per: number
  steps: number
  /** How hard each step of the bar is struck, relative. */
  accents: number[]
  /** Steps a rolled note rings before it fades. */
  ring?: number
  scale: number[]
  chords: Record<string, number[]>
  arps: Record<string, Pat>
  mels: Record<string, string>
  form: Section[]
  /** The last chord, which rings out alone, and a high note over it. */
  end: string
  fin?: number
}

// the recorded handpans' own pitches (they move a note by a semitone at most): Mumi has eleven fixed notes, the hang nine
export const MUMI_NOTES = [49, 51, 53, 55, 56, 60, 63, 65, 67, 68, 72]
export const HANG_NOTES = [57, 62, 64, 65, 67, 69, 70, 72, 74]
const snap = (set: number[], m: number) => set.reduce((b, x) => (Math.abs(x - m) < Math.abs(b - m) ? x : b), set[0])

function strike(s: Synth, inst: Inst, midi: number, o: { at: number; strength: number; dur: number; pan?: number }) {
  const m = inst === 'mumi' ? snap(MUMI_NOTES, midi) : inst === 'hang' ? snap(HANG_NOTES, midi) : midi
  note(s, TEND, inst, m, { at: o.at, vel: 0.35 + 0.6 * o.strength, gain: G.hp * (0.45 + 0.55 * o.strength), dur: o.dur, release: 0.7, pan: o.pan, wet: 0.55 })
}

export const parseBar = (bar: string): [number | null, number][] =>
  bar.trim().split(/\s+/).filter(Boolean).map(tok => { const [d, l] = tok.split(':'); return [d === 'r' ? null : Number(d), Number(l)] as [number | null, number] })

const ACC8 = [1, 0.55, 0.62, 0.7, 0.85, 0.7, 0.62, 0.55]
const ACC6 = [1, 0.5, 0.6, 0.85, 0.5, 0.6]

// ------------------------------------------------------------------------------------------------------------------
// 1. Aria flow: the Aria Math handpan in A minor. Am, F, C, G, with G4 on top of every roll.
const ARIA_FLOW: Flow = {
  name: 'aria-flow', label: 'Aria flow (Aria Math handpan, A minor, 84)', inst: 'aria', bpm: 84, per: 2, steps: 8, accents: ACC8, ring: 6,
  scale: [67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84],
  chords: { Am: [45, 57, 60, 64, 67], F: [53, 57, 60, 64, 67], C: [48, 55, 60, 64, 67], G: [43, 55, 59, 62, 67] },
  arps: {
    wave: [0, 1, 2, 3, 4, 3, 2, 1],
    lilt: [0, 2, 1, 3, 2, 4, 3, 2],
    half: [0, null, 2, null, 3, null, 4, 3],
  },
  mels: {
    A: '3:2 4:2 5:4 | 6:3 5:1 4:4 | 3:2 5:2 7:4 | 6:2 5:2 4:4 | 5:2 6:2 7:4 | 8:3 7:1 6:4 | 7:2 5:2 3:2 5:2 | 4:2 3:2 2:4',
    B: '6:2 8:2 7:2 6:2 | 7:3 5:1 3:4 | 4:2 5:2 4:2 2:2 | 3:2 5:2 8:4 | 8:2 7:2 6:2 8:2 | 7:2 8:2 7:2 5:2 | 7:2 4:2 5:2 4:2 | 5:4 3:4',
    Z: '3:4 5:4 | 6:4 5:4 | 4:4 2:4 | 1:8',
  },
  form: [
    { n: 4, loop: ['Am', 'F', 'C', 'G'], arp: 'half', lvl: [0.25, 0.5], pad: 0.6 },
    { n: 8, loop: ['Am', 'F', 'C', 'G'], arp: 'wave', lvl: 0.5, mel: 'A', mlvl: 0.8, pad: 0.6 },
    { n: 8, loop: ['Am', 'F', 'C', 'G'], arp: 'wave', lvl: 0.55, mel: 'A', mlvl: 0.85, bass: 0.7, pad: 0.7 },
    { n: 8, loop: ['F', 'C', 'G', 'Am'], arp: 'lilt', lvl: 0.6, mel: 'B', mlvl: 0.9, bass: 0.8, pad: 0.8 },
    { n: 8, loop: ['Am', 'F', 'C', 'G'], arp: 'wave', lvl: 0.5, mel: 'A', mlvl: 0.7, pad: 0.6 },
    { n: 4, loop: ['Am', 'F', 'G', 'Am'], arp: 'half', lvl: [0.45, 0.15], mel: 'Z', mlvl: 0.6, pad: 0.7 },
  ],
  end: 'Am', fin: 81,
}

// ------------------------------------------------------------------------------------------------------------------
// 2. Mumi flow: Mumi's handpan in A flat. Its eleven notes are Db Eb F G Ab C, so the chords are made from those: Ab, Fm, Db, Eb.
const MUMI_FLOW: Flow = {
  name: 'mumi-flow', label: 'Mumi flow (Mumi handpan, A flat, 76)', inst: 'mumi', bpm: 76, per: 2, steps: 8, accents: ACC8, ring: 6,
  // melody: C4 Eb4 F4 G4 Ab4 C5
  scale: [60, 63, 65, 67, 68, 72],
  chords: { Ab: [56, 60, 63, 65, 68], Fm: [53, 56, 60, 63, 65], Db: [49, 56, 60, 65, 68], Eb: [51, 55, 60, 63, 67] },
  arps: {
    wave: [0, 1, 2, 3, 4, 3, 2, 1],
    lilt: [0, 2, 1, 3, 2, 4, 3, 2],
    half: [0, null, 2, null, 3, null, 4, 3],
  },
  mels: {
    A: '1:2 2:2 4:4 | 5:3 4:1 2:4 | 4:2 2:2 3:1 4:3 | 3:2 1:2 3:4 | 1:2 4:2 5:4 | 5:2 4:2 2:2 4:2 | 2:2 4:2 5:2 4:2 | 3:3 2:1 1:4',
    B: '5:4 4:2 5:2 | 4:2 5:2 4:2 2:2 | 5:3 4:1 3:2 4:2 | 3:2 2:2 1:4 | 5:2 4:2 5:4 | 5:2 4:2 2:2 4:2 | 1:2 3:2 4:2 5:2 | 5:2 4:2 3:4',
    Z: '1:4 2:4 | 4:4 2:4 | 4:4 2:4 | 0:8',
  },
  form: [
    { n: 4, loop: ['Ab', 'Fm', 'Db', 'Eb'], arp: 'half', lvl: [0.25, 0.5], pad: 0.6 },
    { n: 8, loop: ['Ab', 'Fm', 'Db', 'Eb'], arp: 'wave', lvl: 0.5, mel: 'A', mlvl: 0.8, pad: 0.6 },
    { n: 8, loop: ['Ab', 'Fm', 'Db', 'Eb'], arp: 'wave', lvl: 0.55, mel: 'A', mlvl: 0.85, bass: 0.7, pad: 0.7 },
    { n: 8, loop: ['Fm', 'Db', 'Ab', 'Eb'], arp: 'lilt', lvl: 0.6, mel: 'B', mlvl: 0.9, bass: 0.8, pad: 0.8 },
    { n: 8, loop: ['Ab', 'Fm', 'Db', 'Eb'], arp: 'wave', lvl: 0.5, mel: 'A', mlvl: 0.7, pad: 0.6 },
    { n: 4, loop: ['Ab', 'Fm', 'Eb', 'Ab'], arp: 'half', lvl: [0.45, 0.15], mel: 'Z', mlvl: 0.6, pad: 0.7 },
  ],
  end: 'Ab', fin: 72,
}

// ------------------------------------------------------------------------------------------------------------------
// 3. Tide: slow. The Aria handpan in D minor at 52, each note ringing nine steps so the roll is one long wash, A4 on top of all
// four chords, and a tune of long notes that breathes over it.
const TIDE: Flow = {
  name: 'tide', label: 'Tide (slow, Aria Math, D minor, 52)', inst: 'aria', bpm: 52, per: 2, steps: 8, accents: [1, 0.6, 0.66, 0.72, 0.85, 0.72, 0.66, 0.6], ring: 9,
  scale: [65, 67, 69, 70, 72, 74, 76, 77, 79, 81, 82, 84],
  chords: { Dm: [50, 57, 62, 65, 69], Bb: [46, 58, 62, 65, 69], F: [53, 57, 60, 65, 69], C: [48, 55, 60, 64, 69] },
  arps: {
    wave: [0, 1, 2, 3, 4, 3, 2, 1],
    half: [0, null, 2, null, 3, null, 4, null],
    drift: [0, 2, 3, 4, 3, 2, 1, 2],
  },
  mels: {
    A: '5:4 7:4 | 8:4 7:2 5:2 | 7:2 8:2 9:4 | 8:4 6:2 4:2 | 9:4 7:2 5:2 | 5:4 7:2 8:2 | 9:3 8:1 7:4 | 6:4 4:4',
    B: '9:6 8:2 | 8:4 7:2 5:2 | 7:4 8:4 | 6:4 8:4 | 9:4 10:2 9:2 | 8:6 7:2 | 7:2 8:2 9:4 | 8:2 6:2 4:4',
    Z: '5:4 7:4 | 5:4 4:4 | 7:4 5:4 | 5:8',
  },
  form: [
    { n: 4, loop: ['Dm', 'Bb', 'F', 'C'], arp: 'half', lvl: [0.2, 0.42], pad: 0.8 },
    { n: 8, loop: ['Dm', 'Bb', 'F', 'C'], arp: 'wave', lvl: 0.42, mel: 'A', mlvl: 0.75, pad: 0.9 },
    { n: 8, loop: ['Dm', 'Bb', 'F', 'C'], arp: 'drift', lvl: 0.46, mel: 'B', mlvl: 0.8, bass: 0.55, pad: 1 },
    { n: 8, loop: ['Dm', 'Bb', 'F', 'C'], arp: 'wave', lvl: 0.42, mel: 'A', mlvl: 0.65, pad: 0.9 },
    { n: 4, loop: ['Bb', 'F', 'C', 'Dm'], arp: 'half', lvl: [0.4, 0.12], mel: 'Z', mlvl: 0.55, pad: 0.9 },
  ],
  end: 'Dm', fin: 74,
}

// ------------------------------------------------------------------------------------------------------------------
// 4. Current: fast. Mumi's handpan at 126 in A flat, a driving roll on the eighths with a piano heartbeat under it and a tune
// that skips on the off-beats.
const CURRENT: Flow = {
  name: 'current', label: 'Current (fast, Mumi, A flat, 126)', inst: 'mumi', bpm: 126, per: 2, steps: 8, accents: [1, 0.5, 0.7, 0.55, 0.9, 0.5, 0.72, 0.6], ring: 5,
  scale: [60, 63, 65, 67, 68, 72],
  chords: { Fm: [53, 56, 60, 63, 65], Db: [49, 56, 60, 65, 68], Ab: [56, 60, 63, 65, 68], Eb: [51, 55, 60, 63, 67] },
  arps: {
    drive: [0, 3, 2, 3, 4, 3, 2, 4],
    drive2: [0, 2, 3, 2, 4, 3, 4, 3],
    half: [0, null, 3, null, 4, null, 3, null],
  },
  mels: {
    A: '5:2 5:1 4:1 2:2 4:2 | 5:2 4:1 2:1 4:4 | 1:2 3:1 4:1 5:4 | 3:2 2:1 1:1 3:2 1:2 | 5:2 5:1 4:1 2:2 4:2 | 5:2 4:1 2:1 4:4 | 4:2 5:2 4:2 3:2 | 3:1 2:1 1:2 3:4',
    B: '5:3 4:1 5:2 4:2 | 3:2 5:2 3:4 | 5:2 4:1 2:1 4:2 5:2 | 4:2 2:2 4:2 5:2 | 5:3 4:1 5:2 4:2 | 3:2 5:2 3:4 | 5:2 4:1 2:1 4:2 5:2 | 3:2 2:2 1:4',
    Z: '5:4 4:4 | 4:4 2:4 | 3:4 1:4 | 0:8',
  },
  form: [
    { n: 4, loop: ['Fm', 'Db', 'Ab', 'Eb'], arp: 'half', lvl: [0.3, 0.55], bass: 0.5, pad: 0.4 },
    { n: 8, loop: ['Fm', 'Db', 'Ab', 'Eb'], arp: 'drive', lvl: 0.5, mel: 'A', mlvl: 0.85, bass: 0.6, pad: 0.4 },
    { n: 8, loop: ['Fm', 'Db', 'Ab', 'Eb'], arp: 'drive2', lvl: 0.55, mel: 'A', mlvl: 0.9, bass: 0.75, pad: 0.5 },
    { n: 8, loop: ['Ab', 'Eb', 'Fm', 'Db'], arp: 'drive', lvl: 0.6, mel: 'B', mlvl: 0.9, bass: 0.8, pad: 0.55 },
    { n: 8, loop: ['Fm', 'Db', 'Ab', 'Eb'], arp: 'drive2', lvl: 0.55, mel: 'A', mlvl: 0.9, bass: 0.75, pad: 0.5 },
    { n: 4, loop: ['Db', 'Ab', 'Eb', 'Fm'], arp: 'half', lvl: [0.5, 0.2], mel: 'Z', mlvl: 0.6, bass: 0.4, pad: 0.5 },
  ],
  end: 'Fm', fin: 65,
}

// ------------------------------------------------------------------------------------------------------------------
// 5. Blockwalk: the sandbox way (C418's Sweden, Wet Hands): a plain tune on the piano, with room around it, over a soft slow roll
// on the Aria handpan, in C.
const BLOCKWALK: Flow = {
  name: 'blockwalk', label: 'Blockwalk (Minecraft-style: piano tune over handpan, C major, 72)', inst: 'aria', lead: 'piano', bpm: 72, per: 2, steps: 8,
  accents: [1, 0.5, 0.6, 0.5, 0.8, 0.5, 0.6, 0.5], ring: 7,
  // G4 A4 C5 D5 E5 G5 A5 C6
  scale: [67, 69, 72, 74, 76, 79, 81, 84],
  chords: { C: [48, 55, 60, 64, 67], Am: [45, 57, 60, 64, 67], F: [53, 57, 60, 64, 67], G: [43, 55, 60, 62, 67] },
  arps: {
    sparse: [0, null, 2, null, 3, null, 2, null],
    soft: [0, null, 2, 3, 4, null, 3, 2],
    wave: [0, 1, 2, 3, 4, 3, 2, 1],
  },
  mels: {
    A: '4:3 3:1 2:4 | r:2 1:2 2:2 4:2 | 5:4 4:2 3:2 | 3:4 r:4 | 4:3 5:1 6:4 | 5:2 4:2 3:2 2:2 | 1:3 2:1 3:4 | 2:6 r:2',
    B: '2:4 4:2 3:2 | 3:2 2:2 1:4 | 2:2 4:2 5:4 | 4:3 3:1 r:4 | 5:2 4:2 2:2 1:2 | 3:4 2:4 | 4:2 3:2 2:4 | 0:6 r:2',
    Z: '4:4 3:4 | 2:6 r:2 | 1:4 2:4 | 2:8',
  },
  form: [
    { n: 4, loop: ['C', 'Am', 'F', 'G'], arp: 'sparse', lvl: [0.25, 0.4], bass: 0.5, pad: 0.6 },
    { n: 8, loop: ['C', 'Am', 'F', 'G'], arp: 'sparse', lvl: 0.4, mel: 'A', mlvl: 0.6, bass: 0.5, pad: 0.6 },
    { n: 4, loop: ['C', 'Am', 'F', 'G'], arp: 'soft', lvl: 0.42, pad: 0.7 },
    { n: 8, loop: ['Am', 'F', 'C', 'G'], arp: 'soft', lvl: 0.42, mel: 'B', mlvl: 0.62, bass: 0.55, pad: 0.7 },
    { n: 4, loop: ['C', 'Am', 'F', 'G'], arp: 'wave', lvl: 0.4, pad: 0.7 },
    { n: 8, loop: ['C', 'Am', 'F', 'G'], arp: 'soft', lvl: 0.4, mel: 'A', mlvl: 0.55, bass: 0.5, pad: 0.7 },
    { n: 4, loop: ['F', 'Am', 'G', 'C'], arp: 'sparse', lvl: [0.35, 0.12], mel: 'Z', mlvl: 0.5, pad: 0.7 },
  ],
  end: 'C', fin: 72,
}

// ------------------------------------------------------------------------------------------------------------------
// 6. Lantern dance: different. The hang drum in 6/8 at 96, a jig. A3 stays underneath for the whole song and the chords
// (Dm, F, Am7, Gm6) change over it.
const LANTERN: Flow = {
  name: 'lantern', label: 'Lantern dance (hang drum, 6/8 jig, D minor, 96)', inst: 'hang', bpm: 96, per: 2, steps: 6, accents: ACC6, ring: 5,
  // D4 E4 F4 G4 A4 Bb4 C5 D5
  scale: [62, 64, 65, 67, 69, 70, 72, 74],
  chords: { Dm: [57, 62, 65, 69, 72], F: [57, 65, 69, 72, 74], Am: [57, 64, 67, 72, 74], Gm: [57, 62, 67, 70, 74] },
  arps: {
    jig: [0, 1, 2, 3, 2, 1],
    jig2: [0, 2, 1, 3, 2, 1],
    half: [0, null, 2, 0, null, 3],
  },
  mels: {
    A: '6:2 5:1 4:3 | 2:3 4:1 6:2 | 5:2 4:1 3:3 | 5:2 4:1 3:3 | 6:2 5:1 4:3 | 4:3 5:1 6:2 | 6:2 4:1 5:3 | 5:3 4:3',
    B: '7:3 6:1 4:2 | 6:3 7:1 6:2 | 7:2 6:1 4:3 | 5:2 4:1 3:3 | 4:2 6:1 7:3 | 7:2 6:1 4:3 | 6:2 7:1 6:3 | 5:3 4:3',
    Z: '4:6 | 3:6 | 5:3 4:3 | 1:6',
  },
  form: [
    { n: 4, loop: ['Dm', 'F', 'Am', 'Gm'], arp: 'half', lvl: [0.3, 0.55], pad: 0.5 },
    { n: 8, loop: ['Dm', 'F', 'Am', 'Gm'], arp: 'jig', lvl: 0.5, mel: 'A', mlvl: 0.85, pad: 0.5 },
    { n: 8, loop: ['Dm', 'F', 'Am', 'Gm'], arp: 'jig2', lvl: 0.55, mel: 'A', mlvl: 0.9, bass: 0.6, pad: 0.6 },
    { n: 8, loop: ['F', 'Am', 'Gm', 'Dm'], arp: 'jig', lvl: 0.6, mel: 'B', mlvl: 0.9, bass: 0.7, pad: 0.6 },
    { n: 8, loop: ['Dm', 'F', 'Am', 'Gm'], arp: 'jig2', lvl: 0.55, mel: 'A', mlvl: 0.85, bass: 0.6, pad: 0.6 },
    { n: 4, loop: ['Dm', 'F', 'Gm', 'Dm'], arp: 'half', lvl: [0.5, 0.2], mel: 'Z', mlvl: 0.6, pad: 0.6 },
  ],
  end: 'Dm', fin: 74,
}

// ------------------------------------------------------------------------------------------------------------------
// 7. Starfield: different. The Aria handpan in C Lydian at 76 with two rolls that drift: an eight-step one and, an octave up,
// a five-step one, so they line up differently every bar. Long bell notes now and then. No tune to sing, only shimmer.
const STARFIELD: Flow = {
  name: 'starfield', label: 'Starfield (ambient, two rolls drifting, C Lydian, 76)', inst: 'aria', bpm: 76, per: 2, steps: 8,
  accents: [1, 0.6, 0.66, 0.7, 0.82, 0.7, 0.66, 0.6], ring: 5,
  // C5 D5 E5 F#5 G5 A5 B5 C6
  scale: [72, 74, 76, 78, 79, 81, 83, 84],
  chords: { Cmaj: [48, 60, 64, 67, 71], D: [50, 62, 66, 69, 72], Em: [52, 59, 64, 67, 71] },
  arps: {
    wave: [0, 1, 2, 3, 4, 3, 2, 1],
    slow: [0, null, 2, null, 4, null, 3, null],
    five: [2, 4, 3, null, 1],
  },
  mels: { S: '4:6 r:2 | 3:4 5:4 | 6:6 r:2 | 5:4 3:4' },
  form: [
    { n: 4, loop: ['Cmaj', 'D', 'Em', 'D'], arp: 'slow', lvl: [0.2, 0.42], pad: 0.9 },
    { n: 8, loop: ['Cmaj', 'D', 'Em', 'D'], arp: 'wave', lvl: 0.42, arp2: 'five', lvl2: 0.3, pad: 1 },
    { n: 8, loop: ['Cmaj', 'D', 'Em', 'D'], arp: 'wave', lvl: 0.45, arp2: 'five', lvl2: 0.34, mel: 'S', mlvl: 0.6, bass: 0.5, pad: 1 },
    { n: 8, loop: ['Cmaj', 'D', 'Em', 'D'], arp: 'wave', lvl: 0.45, arp2: 'five', lvl2: 0.34, mel: 'S', mlvl: 0.55, up: 0, pad: 1 },
    { n: 4, loop: ['Cmaj', 'D', 'Em', 'Cmaj'], arp: 'slow', lvl: [0.4, 0.12], arp2: 'five', lvl2: 0.18, pad: 0.9 },
  ],
  end: 'Cmaj', fin: 84,
}

export const FLOWS: Flow[] = [ARIA_FLOW, MUMI_FLOW, TIDE, CURRENT, BLOCKWALK, LANTERN, STARFIELD]

/** Seconds one bar lasts, and a whole song to its last ring. */
export const barSeconds = (f: Flow) => (f.steps * 60) / f.bpm / f.per
export const flowSeconds = (f: Flow) => f.form.reduce((a, x) => a + x.n, 0) * barSeconds(f) + 10

/** One bar of the plan: where it sits in the song and what plays in it. */
export interface BarPlan {
  bar: number
  sec: Section
  /** The bar's place in its section. */
  secBar: number
  chord: number[]
  /** The section's melody, parsed (its bars cycle), or null. */
  mel: [number | null, number][][] | null
  /** The level of the roll in this bar. */
  lvl: number
  /** The global step index at the bar's start. */
  g: number
}

/** Every bar of the song, in order. */
export function flowPlan(f: Flow): BarPlan[] {
  const out: BarPlan[] = []
  let bar = 0
  for (const sec of f.form) {
    const mel = sec.mel ? f.mels[sec.mel].split('|').map(parseBar) : null
    for (let b = 0; b < sec.n; b++, bar++) {
      const lvl = Array.isArray(sec.lvl) ? sec.lvl[0] + (sec.lvl[1] - sec.lvl[0]) * (sec.n > 1 ? b / (sec.n - 1) : 0) : sec.lvl
      out.push({ bar, sec, secBar: b, chord: f.chords[sec.loop[b % sec.loop.length]], mel, lvl, g: bar * f.steps })
    }
  }
  return out
}

/** How many bars a song has (before its ending chord). */
export const flowBars = (f: Flow) => f.form.reduce((a, x) => a + x.n, 0)

const lowNote = (m: number) => { let b = m - 12; while (b < 34) b += 12; return b }

function melNoteOf(s: Synth, f: Flow, rng: Rng, m: number, a: number, dur: number, strength: number) {
  if (f.lead) note(s, TEND, f.lead, m, { at: a, vel: 0.4 + 0.2 * strength, gain: G.mel * 1.3 * (0.55 + 0.45 * strength), dur: dur * 1.2, release: 0.9, pan: rng.between(-0.1, 0.1), wet: 0.5 })
  else strike(s, f.inst, m, { at: a, strength, dur })
}

/** Book bar `bar` of a plan (its pad, bass, rolls and tune), its start `at` seconds from now. Book the bars in order with one generator. */
export function flowBar(s: Synth, f: Flow, plan: BarPlan[], bar: number, rng: Rng, at = 0) {
  const { sec, chord: c, mel, lvl: L, g, secBar } = plan[bar]
  const stepSec = 60 / f.bpm / f.per, barSec = f.steps * stepSec
  const ring = (f.ring ?? 6) * stepSec
  const t0 = at
  if (sec.pad) synthPad(s, [c[1], c[2], c[3]].map(m => midiHz(m)), { at: t0, dur: barSec * 1.5, attack: 1.4, release: 2.2, gain: G.pad * sec.pad, wet: 0.7, bright: 0.2 })
  if (sec.bass) note(s, TEND, 'piano', lowNote(c[0]), { at: t0 + rng.between(0, 0.02), vel: 0.35, gain: G.low * 0.8 * sec.bass, dur: barSec * 0.9 })
  const pat = f.arps[sec.arp], pat2 = sec.arp2 ? f.arps[sec.arp2] : null
  for (let k = 0; k < f.steps; k++) {
    const gk = g + k
    const at1 = t0 + k * stepSec + rng.between(0, 0.018)
    const i = pat[gk % pat.length]
    if (i !== null) {
      const st = Math.min(1, L * f.accents[k % f.accents.length] * rng.between(0.93, 1.07) + (i === 0 ? 0.2 : 0))
      strike(s, f.inst, c[i], { at: at1, strength: st, dur: ring, pan: (i - 2) * 0.12 })
    }
    const j = pat2 ? pat2[gk % pat2.length] : null
    if (pat2 && j !== null) strike(s, f.inst, c[j] + 12, { at: at1 + 0.03, strength: (sec.lvl2 ?? 0.3) * rng.between(0.9, 1.1), dur: ring * 1.2, pan: 0.35 * (j % 2 ? 1 : -1) })
  }
  if (mel) {
    let p = 0
    for (const [d, len] of mel[secBar % mel.length]) {
      if (d !== null) melNoteOf(s, f, rng, f.scale[d] + (sec.up ?? 0), t0 + p * stepSec + rng.between(0, 0.015), Math.min(4.5, Math.max(1, len * stepSec * 1.6)), (sec.mlvl ?? 0.8) * rng.between(0.95, 1.05))
      p += len
    }
  }
}

/** The last chord, which rings out alone, `at` seconds from now. */
export function flowEnd(s: Synth, f: Flow, rng: Rng, at = 0) {
  const stepSec = 60 / f.bpm / f.per
  // home: the first chord's bass, spelled slowly upward, and the last high note
  const t0 = at, c = f.chords[f.end]
  synthPad(s, [c[1], c[2], c[3]].map(m => midiHz(m)), { at: t0, dur: 8, attack: 1, release: 4, gain: G.pad * 0.8, wet: 0.8, bright: 0.15 })
  note(s, TEND, 'piano', lowNote(c[0]), { at: t0, vel: 0.35, gain: G.low * 0.7, dur: 6 })
  strike(s, f.inst, c[0], { at: t0, strength: 1, dur: 7 })
  for (let i = 1; i <= 4; i++) strike(s, f.inst, c[i], { at: t0 + i * stepSec * 1.7, strength: 0.5 - i * 0.07, dur: 6, pan: (i - 2) * 0.12 })
  if (f.fin) melNoteOf(s, f, rng, f.fin, t0 + stepSec * 4.5, 6, 0.6)
}

/** The whole song, `at` seconds from now (the seeded generator only humanises the timing and strength a hair). */
export function playFlow(s: Synth, f: Flow, rng: Rng, at = 0) {
  const barSec = barSeconds(f)
  const plan = flowPlan(f)
  for (const p of plan) flowBar(s, f, plan, p.bar, rng, at + p.bar * barSec)
  flowEnd(s, f, rng, at + plan.length * barSec)
}

/** The ear's cues, one song each (with a fixed seed). */
export const FLOW_CUES: Record<string, (s: Synth) => void> = Object.fromEntries(
  FLOWS.map((f, n) => [`flow:${f.name}`, (s: Synth) => playFlow(s, f, seeded(101 + n * 7), 0)]),
)
export const flowPack = { id: 'tend-flow', cues: FLOW_CUES, banks: [TEND], space: 0.4 } as unknown as SoundPack
