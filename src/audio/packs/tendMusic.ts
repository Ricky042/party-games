// Tend's background music, in the manner of a calm sandbox game's soundtrack: a soft piano and a Rhodes, slow, plain, diatonic,
// with a lot of air. Each piece is a plan of eighteen chords (a six-chord progression three times: bare, fuller, then bare and
// high, ending on home). A chord is a low piano note and a soft Rhodes chord; on top of it, now and then and never in every bar,
// a short melody wanders by step through the key and stops, or the chord is spelled slowly, or there is nothing at all.
// The piece's own signature (a few notes) is stated in the middle and again at the end.
//
// Pieces are written in C and transposed by `shift`. Choices that are "random" (which bars have a melody, where it goes) come
// from a seeded generator, so a piece is the same every time the ear tool renders it, and differs a little each time in the
// game (the bed seeds it from the clock).
//
// Like duelMusic.ts: `playChord(s, piece, i, rng, at)` has no timers; the bed schedules a chord at a time, the ear a whole piece.

import type { AmbienceFn, SoundPack } from '../types'
import type { Synth } from '../synth'
import { onAudioContext } from '../engine'
import { SampleBank, chordOf, midiHz, note } from '../sampler'
import { TEND_BANK } from '../banks/tend'
import { synthPad } from '../voices'

export const TEND = new SampleBank(TEND_BANK)

/** A small seeded generator (mulberry32). */
export function seeded(seed: number) {
  let a = seed >>> 0
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  return { next, between: (a: number, b: number) => a + next() * (b - a), pick: <T,>(xs: T[]) => xs[Math.floor(next() * xs.length)] }
}
type Rng = ReturnType<typeof seeded>

/** A chord in C: its low note, the Rhodes' voicing, and the notes the melody may use over it (all MIDI). */
interface Chord { low: number; voicing: number[]; spell: number[] }
const CH: Record<string, Chord> = {
  Cmaj7: { low: 36, voicing: [55, 59, 64, 67], spell: [48, 55, 59, 64, 67, 71] },
  Am7: { low: 33, voicing: [55, 60, 64, 67], spell: [45, 52, 55, 60, 64, 67] },
  Fmaj7: { low: 41, voicing: [57, 60, 64, 65], spell: [48, 53, 57, 60, 64, 65] },
  Gsus: { low: 43, voicing: [55, 60, 62, 67], spell: [50, 55, 59, 62, 67, 71] },
  Em7: { low: 40, voicing: [55, 59, 62, 67], spell: [47, 52, 55, 59, 62, 67] },
  Dm7: { low: 38, voicing: [57, 60, 64, 65], spell: [50, 53, 57, 60, 64, 65] },
  G6: { low: 43, voicing: [59, 62, 64, 67], spell: [50, 55, 59, 62, 64, 67] },
  Fadd9: { low: 41, voicing: [57, 60, 62, 65], spell: [48, 53, 57, 60, 62, 65] },
}

/** The notes the melody walks through (C major pentatonic with the 4th and 7th, in MIDI from C4 up two octaves). */
const KEY = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84]
const PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84]

interface Piece {
  name: string
  bpm: number
  /** Semitones the whole piece is moved up from C. */
  shift: number
  /** Six chords, three times through. */
  prog: string[]
  /** The pool the melody walks (KEY or PENTA), and its centre note. */
  pool: number[]
  centre: number
  /** The signature: [MIDI in C, beats from the start of the phrase]. */
  sig: [number, number][]
  /** How full the middle is: chance (0..1) that a bar in the fuller pass has a melody. */
  melody: number
  /** Which spelling the broken chords use (indices into the chord's spell), and how far apart the notes are in beats. */
  arp: number[]
  arpStep: number
  /** Whether the Rhodes carries the chords (else the piano does, softer), and the level of the soft pad under all. */
  rhodes: boolean
  pad: number
  /** A handpan piece (the handpan carries it) or a cave piece (a pad, a low breath and very rare notes); default: the piano's. */
  kind?: 'handpan' | 'cave' | 'mc'
  /** A 'mc' piece (sparse, a little tune now and then in a lot of quiet): the instrument that plays it, the notes a bar tends to hold, and the chance a bar is only air. */
  lead?: 'piano' | 'rhodes' | 'aria'
  density?: number
  rest?: number
  /** Beats between a 'mc' bar's notes (default slow), and whether the signature tune returns every fourth bar and the bass keeps a pulse. */
  gaps?: number[]
  motif?: boolean
  pulse?: boolean
  /** Which recorded handpan carries a handpan piece (default: Aria Math). */
  inst?: 'aria' | 'mumi'
  /** How many chords, if not the usual eighteen. */
  chords?: number
  /** Beats a chord lasts, if not eight. */
  beats?: number
}

export const PIECES: Piece[] = [
  // morning: the farm waking, a plain tune on the piano
  { name: 'morning', bpm: 66, shift: 0, prog: ['Cmaj7', 'Am7', 'Fmaj7', 'Gsus', 'Cmaj7', 'Em7'], pool: KEY, centre: 72,
    sig: [[67, 0], [72, 1.5], [71, 3], [67, 4.5], [64, 6]], melody: 0.55, arp: [0, 2, 3, 4, 3, 2], arpStep: 1, rhodes: true, pad: 0.6 },
  // rain on the barn roof: lower and slower, Rhodes
  { name: 'rain', bpm: 56, shift: -2, prog: ['Am7', 'Dm7', 'Fmaj7', 'Cmaj7', 'Em7', 'Gsus'], pool: PENTA, centre: 69,
    sig: [[69, 0], [67, 2], [64, 3.5], [67, 5.5]], melody: 0.4, arp: [1, 3, 4, 3], arpStep: 1.5, rhodes: true, pad: 0.8 },
  // the harvest: a little brighter and moving
  { name: 'harvest', bpm: 76, shift: 2, prog: ['Fadd9', 'Cmaj7', 'Dm7', 'G6', 'Fadd9', 'Cmaj7'], pool: KEY, centre: 74,
    sig: [[72, 0], [74, 1], [76, 2], [74, 3.5], [72, 5]], melody: 0.7, arp: [0, 1, 2, 3, 4, 5, 4, 3], arpStep: 0.75, rhodes: false, pad: 0.4 },
  // the long evening: very slow, high and almost bare
  { name: 'evening', bpm: 48, shift: 3, prog: ['Cmaj7', 'Fmaj7', 'Am7', 'Fmaj7', 'Cmaj7', 'Gsus'], pool: PENTA, centre: 76,
    sig: [[79, 0], [76, 3], [72, 5]], melody: 0.35, arp: [2, 4, 3], arpStep: 2, rhodes: true, pad: 1 },
  // the handpan: a tongue-drum in D minor rolling slowly, the Rhodes joining in the middle
  { name: 'handpan', bpm: 60, shift: 0, prog: ['Dm7', 'Fmaj7', 'Am7', 'Cmaj7', 'Dm7', 'Gsus'], pool: PENTA, centre: 69,
    sig: [[69, 0], [65, 1], [62, 2.5]], melody: 0.5, arp: [0, 1, 2], arpStep: 1, rhodes: true, pad: 0.5, kind: 'handpan' },
  // a second handpan piece on the Aria Math soundfont: A minor, slower, the chords in a lower key
  { name: 'aria', bpm: 54, shift: 0, prog: ['Am7', 'Fmaj7', 'Cmaj7', 'Gsus', 'Am7', 'Em7'], pool: PENTA, centre: 69,
    sig: [[69, 0], [67, 2]], melody: 0.5, arp: [0, 1, 2], arpStep: 1, rhodes: true, pad: 0.7, kind: 'handpan', inst: 'aria' },
  // a handpan piece on Mumi's recordings: they keep their own pitch, so the whole piece sits in A flat (the chords moved down four semitones)
  { name: 'mumi', bpm: 58, shift: -4, prog: ['Cmaj7', 'Am7', 'Fmaj7', 'Gsus', 'Cmaj7', 'Fmaj7'], pool: PENTA, centre: 69,
    sig: [[69, 0], [67, 2]], melody: 0.5, arp: [0, 1, 2], arpStep: 1, rhodes: true, pad: 0.6, kind: 'handpan', inst: 'mumi' },
  // three pieces for the game (C418's way: slow, simple notes with long gaps, a lot of air)
  { name: 'meadow', bpm: 52, shift: 0, prog: ['Cmaj7', 'Am7', 'Fmaj7', 'Gsus', 'Cmaj7', 'Em7'], pool: PENTA, centre: 74,
    sig: [[74, 0]], melody: 0, arp: [0], arpStep: 1, rhodes: false, pad: 0.5, kind: 'mc', lead: 'piano', density: 3, rest: 0.3 },
  { name: 'stillwater', bpm: 44, shift: -2, prog: ['Am7', 'Fmaj7', 'Cmaj7', 'Em7', 'Dm7', 'Am7'], pool: PENTA, centre: 72,
    sig: [[72, 0]], melody: 0, arp: [0], arpStep: 1, rhodes: true, pad: 1.1, kind: 'mc', lead: 'rhodes', density: 2.5, rest: 0.35 },
  { name: 'lanternwalk', bpm: 62, shift: 2, prog: ['Fadd9', 'Cmaj7', 'Dm7', 'G6', 'Fadd9', 'Em7'], pool: PENTA, centre: 70,
    sig: [[70, 0]], melody: 0, arp: [0], arpStep: 1, rhodes: true, pad: 0.7, kind: 'mc', lead: 'aria', density: 4, rest: 0.22 },
  // three livelier ones: the same quiet world, but with a tune that comes back and a gentle pulse under it
  { name: 'trail', bpm: 88, shift: 5, prog: ['Cmaj7', 'Am7', 'Fmaj7', 'Gsus', 'Cmaj7', 'Em7'], pool: PENTA, centre: 74, chords: 24,
    sig: [[72, 0], [76, 1], [79, 2], [76, 3], [74, 4.5]], melody: 0, arp: [0], arpStep: 1, rhodes: false, pad: 0.4, kind: 'mc', lead: 'piano', density: 5, rest: 0.12, gaps: [1, 1, 1.5, 2], motif: true, pulse: true },
  { name: 'ember', bpm: 96, shift: -2, prog: ['Am7', 'Dm7', 'Fmaj7', 'Cmaj7', 'Em7', 'Gsus'], pool: PENTA, centre: 72, chords: 24,
    sig: [[69, 0], [72, 1], [74, 2], [72, 3.5], [69, 5]], melody: 0, arp: [0], arpStep: 1, rhodes: true, pad: 0.6, kind: 'mc', lead: 'rhodes', density: 5, rest: 0.15, gaps: [1, 1.5, 1.5, 2], motif: true, pulse: true },
  { name: 'rivercross', bpm: 84, shift: 2, prog: ['Fadd9', 'Cmaj7', 'Dm7', 'G6', 'Fadd9', 'Em7'], pool: PENTA, centre: 71, chords: 24,
    sig: [[69, 0], [72, 0.75], [74, 1.5], [76, 2.5], [74, 4]], melody: 0, arp: [0], arpStep: 1, rhodes: true, pad: 0.5, kind: 'mc', lead: 'aria', density: 6, rest: 0.1, gaps: [0.75, 1, 1, 1.5], motif: true, pulse: true },
  // the cave: no tune, a low pad and a breath of air, and now and then one far-off note with its echo
  { name: 'cave', bpm: 40, shift: 0, prog: ['Cmaj7', 'Fmaj7', 'Am7', 'Fmaj7', 'Cmaj7', 'Em7'], pool: PENTA, centre: 76,
    sig: [[76, 0]], melody: 0.4, arp: [0], arpStep: 1, rhodes: true, pad: 1.4, kind: 'cave', chords: 14 },
]

export const CHORDS = 18
const chordsOf = (p: Piece) => p.chords ?? CHORDS
const beatsOf = (p: Piece) => p.beats ?? BEATS
/** Beats a chord lasts. */
const BEATS = 8

// Levels (set by ear).
export const G: Record<string, number> = { piano: 1.1, low: 0.5, rhodes: 0.6, pad: 0.05, mel: 1.0, arp: 0.65, hp: 0.65, air: 0.05 }

/** Walk `n` notes by step through the pool, starting near `from`: [midi, beats from the phrase start]. */
function walk(rng: Rng, pool: number[], from: number, n: number, spaced: number): [number, number][] {
  let idx = pool.reduce((best, m, i) => (Math.abs(m - from) < Math.abs(pool[best] - from) ? i : best), 0)
  const out: [number, number][] = []
  let t = 0
  for (let k = 0; k < n; k++) {
    out.push([pool[idx], t])
    t += spaced * rng.between(0.8, 1.7) * (k === n - 2 ? 1.4 : 1)
    const step = rng.pick([-2, -1, -1, 1, 1, 2])
    idx = Math.min(pool.length - 1, Math.max(0, idx + step))
  }
  return out
}

/** The recorded hang drum (FreePats, tuned D minor: A3 D4 E4 F4 G4 A4 Bb4 C5 D5). The music may shift a note up to two semitones, so it
 *  follows any chord (the sound of a handpan in a game soundtrack is a long, soft, shifted tone, not a faithful drum). */
function handpan(s: Synth, midi: number, o: { at: number; strength: number; pan?: number }, inst: 'aria' | 'mumi' | 'hang' = 'aria') {
  // strength 0..1: a ghost note, a plain hit, an accent. Harder strikes are brighter and louder.
  note(s, TEND, inst, midi, { at: o.at, vel: 0.35 + 0.6 * o.strength, gain: G.hp * (0.45 + 0.55 * o.strength), pan: o.pan, wet: 0.55 })
}

/** Grooves in beats: [beat, which note (0 is the low one, 1.. the upper ones, wrapping), strength]. Like a player's hands: a low
 *  "dum" on the strong beats, "tek"s between, soft ghost notes in the gaps. */
const GROOVES: [number, number, number][][] = [
  // bare: dum . tek . dum . tek .
  [[0, 0, 1], [2, 2, 0.6], [4, 0, 0.85], [6, 3, 0.7]],
  // the roll: dum . tek tek . dum tek .
  [[0, 0, 1], [1.5, 1, 0.5], [2, 2, 0.7], [3, 1, 0.45], [4, 0, 0.9], [5.5, 2, 0.55], [6, 3, 0.8], [7, 2, 0.4]],
  // busy, with ghost notes between
  [[0, 0, 1], [0.5, 1, 0.25], [1, 2, 0.6], [1.5, 3, 0.3], [2, 1, 0.7], [2.5, 2, 0.25], [3, 3, 0.55], [4, 0, 0.9], [4.5, 2, 0.25], [5, 1, 0.6], [5.5, 3, 0.3], [6, 2, 0.75], [6.5, 1, 0.25], [7, 3, 0.5]],
  // high and thin: a few bright notes
  [[0.5, 3, 0.6], [3, 4, 0.7], [5, 2, 0.5], [6.5, 4, 0.8]],
]

/** The handpan piece: it plays alone at first, then the Rhodes and a low piano note join, then it thins to high notes. `bare`: the handpan
 *  only (the ear tool renders this to judge the recording). */
function playHandpan(s: Synth, piece: Piece, i: number, rng: Rng, at: number, bare = false) {
  const beat = 60 / piece.bpm, len = 8 * beat
  const pass = Math.floor(i / 6), last = i === CHORDS - 1
  const inst = piece.inst ?? 'aria'
  const c0 = CH[last ? piece.prog[0] : piece.prog[i % 6]], sh = piece.shift
  const c: Chord = { low: c0.low + sh, voicing: c0.voicing.map(m => m + sh), spell: c0.spell.map(m => m + sh) }
  const t = (b: number) => at + b * beat + rng.between(0, 0.025)
  if (!bare) {
    if (pass >= 1) {
      note(s, TEND, 'piano', c.low, { at: t(0), vel: 0.4, gain: G.low * 0.8, dur: len })
      chordOf(s, TEND, 'rhodes', c.voicing, { at: t(0.3), vel: 0.35, gain: G.rhodes * 0.8, spread: 0.5 })
    }
    synthPad(s, c.voicing.map(m => midiHz(m)), { at, dur: len * 1.1, attack: 3, release: 3.5, gain: G.pad * piece.pad, wet: 0.7, bright: 0.2 })
  }
  // the chord's notes folded into the drum's range: the lowest is the "dum", the rest are the "tek"s
  const fold = (m: number) => { while (m < 57) m += 12; while (m > 76) m -= 12; return m }
  // Mumi has eleven notes at fixed pitches: use the chord's own notes among them (none is shifted)
  const pcs = new Set(c.voicing.concat(c.spell).map(m => ((m % 12) + 12) % 12))
  const own = MUMI_ALL.filter(m => pcs.has(m % 12))
  const set = inst === 'mumi' ? (own.length >= 3 ? own : MUMI_ALL) : [...new Set(c.voicing.concat(c.spell).map(fold))].sort((a, b) => a - b)
  const low = set[0], upper = set.slice(1)
  if (last) { handpan(s, low, { at: t(0), strength: 1, pan: -0.1 }, inst); handpan(s, upper[1], { at: t(2.5), strength: 0.6, pan: 0.3 }, inst); return }
  const groove = GROOVES[pass === 2 ? 3 : pass === 1 ? 2 : i < 2 ? 0 : 1]
  groove.forEach(([b, k, strength], n) => {
    const m = k === 0 ? low : upper[(k - 1) % upper.length]
    handpan(s, m, { at: t(b), strength: Math.min(1, strength * rng.between(0.9, 1.08)), pan: k === 0 ? -0.15 : (n % 2 ? 0.3 : -0.3) * rng.between(0.6, 1) }, inst)
  })
}

/** Mumi's handpan, kept at its own pitch (it has eleven recorded notes, so no note is shifted): each bar plays four of them. */
const MUMI_ALL = [49, 51, 53, 55, 56, 60, 63, 65, 67, 68, 72]
const MUMI_BARS = [[49, 56, 60, 63, 68], [53, 60, 65, 68, 72], [51, 56, 63, 67, 72], [55, 60, 63, 67, 72]]
function playMumi(s: Synth, i: number, rng: Rng, at: number) {
  const beat = 1, set = MUMI_BARS[i % 4], pass = Math.floor(i / 4)
  const groove = GROOVES[pass === 0 ? (i < 2 ? 0 : 1) : pass === 1 ? 2 : 3]
  groove.forEach(([b, k, strength], n) => {
    const m = k === 0 ? set[0] : set[1 + ((k - 1) % 4)]
    handpan(s, m, { at: at + b * beat + rng.between(0, 0.025), strength: Math.min(1, strength * rng.between(0.9, 1.08)), pan: k === 0 ? -0.15 : (n % 2 ? 0.3 : -0.3) * rng.between(0.6, 1) }, 'mumi')
  })
}

/** The cave piece: a low pad, a breath of filtered air, a slow Rhodes root, and one far-off piano note with its echoes. */
function playCave(s: Synth, piece: Piece, i: number, rng: Rng, at: number) {
  const beat = 60 / piece.bpm, len = 8 * beat
  const last = i === chordsOf(piece) - 1
  const c = CH[last ? piece.prog[0] : piece.prog[i % 6]]
  const t = (b: number) => at + b * beat + rng.between(0, 0.1)
  synthPad(s, c.voicing.slice(0, 3).map(m => midiHz(m - 12)), { at, dur: len * 1.15, attack: 5, release: 5, gain: G.pad * piece.pad, wet: 0.85, bright: 0.12 })
  s.noise({ at, dur: len * 1.2, attack: len * 0.5, filter: 'lowpass', freq: i % 2 ? 420 : 260, to: i % 2 ? 260 : 420, gain: G.air * 0.9, wet: 0.6 })
  if (i % 2 === 0) note(s, TEND, 'rhodes', c.low, { at: t(0.5), vel: 0.3, gain: G.rhodes * 0.7 })
  if (i > 0 && !last && rng.next() < piece.melody) {
    const m = rng.pick(piece.pool.filter(x => x >= 69 && x <= 84))
    const first = rng.between(1, 4)
    ;[0, 1.1, 2.4].forEach((d, k) => note(s, TEND, 'piano', m, { at: t(first + d), vel: 0.4 - k * 0.1, gain: G.mel * (0.8 - k * 0.22), pan: [0, -0.5, 0.55][k] }))
  }
  if (last) note(s, TEND, 'piano', 72, { at: t(3), vel: 0.3, gain: G.mel * 0.6, dur: 6 })
}

/** A C418-style bar: a low note now and then, a few soft notes walking the pentatonic with long gaps, sometimes nothing at all. */
function playMc(s: Synth, piece: Piece, i: number, rng: Rng, at: number) {
  const beat = 60 / piece.bpm, len = BEATS * beat
  const last = i === chordsOf(piece) - 1
  const c0 = CH[last ? piece.prog[0] : piece.prog[i % 6]], sh = piece.shift
  const t = (b: number) => at + b * beat + rng.between(0, 0.05)
  const lead = piece.lead ?? 'piano'
  synthPad(s, c0.voicing.map(m => midiHz(m + sh)), { at, dur: len * 1.2, attack: 4, release: 4, gain: G.pad * piece.pad * 0.3, wet: 0.8, bright: 0.15 })
  if (i % 2 === 0 || rng.next() < 0.3) note(s, TEND, lead === 'rhodes' ? 'rhodes' : 'piano', c0.low + sh + 12, { at: t(0), vel: 0.3, gain: G.low * 0.9 })
  if (lead === 'rhodes' && i % 3 === 0) chordOf(s, TEND, 'rhodes', c0.voicing.map(m => m + sh), { at: t(0.4), vel: 0.3, gain: G.rhodes * 0.8, spread: 0.6 })
  if (last) { note(s, TEND, lead === 'aria' ? 'piano' : lead, piece.sig[0][0] + sh, { at: t(2), vel: 0.3, gain: G.mel * 0.8 }); return }
  if (piece.pulse) { note(s, TEND, 'piano', c0.low + sh + 12, { at: t(4), vel: 0.26, gain: G.low * 0.7 }) }
  const play = (m: number, b: number, vel: number) => {
    if (lead === 'aria') { let f = m; while (f < 57) f += 12; while (f > 76) f -= 12; handpan(s, f, { at: t(b), strength: vel + 0.4, pan: rng.between(-0.3, 0.3) }, 'aria') }
    else note(s, TEND, lead, m, { at: t(b), vel, gain: G.mel * 1.5, pan: rng.between(-0.2, 0.2) })
  }
  if (piece.motif && i >= 2 && i % 4 === 1) { for (const [m, b] of piece.sig) play(m + sh + (i >= 12 && i % 8 === 1 ? 12 : 0), b + 0.5, 0.45); return }
  if (i >= 2 && rng.next() < (piece.rest ?? 0.3)) return
  // the bar's few notes
  let idx = piece.pool.reduce((b, m, k) => (Math.abs(m - (piece.centre + rng.pick([-3, 0, 0, 2]))) < Math.abs(piece.pool[b] - piece.centre) ? k : b), 0)
  let b = rng.pick([0.5, 1, 1.5, 2])
  const n = Math.max(1, Math.round((piece.density ?? 3) + rng.between(-1, 1)))
  for (let k = 0; k < n && b < 7; k++) {
    const m = piece.pool[Math.min(piece.pool.length - 1, Math.max(0, idx))] + sh
    const vel = rng.between(0.3, 0.5)
    play(m, b, vel)
    if (rng.next() < 0.18) note(s, TEND, lead === 'aria' ? 'piano' : lead, m - 12, { at: t(b), vel: 0.3, gain: G.mel * 0.5 })
    idx += rng.pick([-2, -1, -1, 1, 1, 2])
    b += rng.pick(piece.gaps ?? [1.5, 2, 2, 2.5, 3])
  }
}

/** Everything for chord `i`, `at` seconds from now. `rng` should be the piece's seeded generator, called in order. */
export function playChord(s: Synth, piece: Piece, i: number, rng: Rng, at = 0) {
  if (piece.kind === 'handpan') return playHandpan(s, piece, i, rng, at)
  if (piece.kind === 'cave') return playCave(s, piece, i, rng, at)
  if (piece.kind === 'mc') return playMc(s, piece, i, rng, at)
  const beat = 60 / piece.bpm
  const len = BEATS * beat
  const pass = Math.floor(i / 6)
  const last = i === CHORDS - 1
  const c = CH[last ? piece.prog[0] : piece.prog[i % 6]]
  const sh = piece.shift
  const t = (b: number) => at + b * beat + rng.between(0, 0.04)

  // the low note, then the chord (the Rhodes, or the piano softer); the first pass is only these
  note(s, TEND, 'piano', c.low + sh, { at: t(0), vel: 0.4, gain: G.low, dur: len })
  if (piece.rhodes) chordOf(s, TEND, 'rhodes', c.voicing.map(m => m + sh), { at: t(0.3), vel: 0.4, gain: G.rhodes, spread: 0.5 })
  else chordOf(s, TEND, 'piano', c.voicing.map(m => m + sh), { at: t(0.5), vel: 0.35, gain: G.piano * 0.55, spread: 0.4 })
  synthPad(s, c.voicing.map(m => midiHz(m + sh)), { at, dur: len * 1.1, attack: 3, release: 3.5, gain: G.pad * piece.pad, wet: 0.7, bright: 0.2 })

  if (last) {
    // home: the signature's first note, once, and then nothing
    note(s, TEND, 'piano', piece.sig[0][0] + sh, { at: t(2), vel: 0.35, gain: G.mel, dur: 6 })
    return
  }
  if (pass === 0) return

  // the signature: in the middle of the fuller pass, and again in the third
  const sigAt = pass === 1 ? 3 : 2
  if (i % 6 === sigAt) {
    for (const [m, b] of piece.sig) note(s, TEND, 'piano', m + sh + (pass === 2 ? 12 : 0), { at: t(0.5 + b), vel: 0.45, gain: G.mel })
    return
  }
  const r = rng.next()
  const p = pass === 1 ? piece.melody : piece.melody * 0.6
  if (r < p) {
    // a short walk, one to five notes
    const notes = walk(rng, piece.pool, piece.centre + (pass === 2 ? 5 : 0) + rng.pick([-3, 0, 0, 2]), rng.pick([3, 4, 5]), piece.arpStep * 1.6)
    notes.forEach(([m, b]) => { if (b < BEATS - 0.5) note(s, TEND, 'piano', m + sh, { at: t(0.5 + b), vel: rng.between(0.35, 0.55), gain: G.mel, pan: rng.between(-0.15, 0.2) }) })
  } else if (r < p + 0.25 && pass === 1) {
    // the chord, spelled slowly
    piece.arp.forEach((k, n) => { const b = n * piece.arpStep; if (b < BEATS - 0.5) note(s, TEND, 'piano', c.spell[k] + sh, { at: t(0.5 + b), vel: 0.3 + (n === 0 ? 0.08 : 0), gain: G.arp }) })
  }
  // otherwise: only the chord, and the air
}

/** Seconds a piece lasts, to the last ring. */
export const pieceSeconds = (p: Piece) => chordsOf(p) * beatsOf(p) * (60 / p.bpm) + 8

const SEEDS: Record<string, number> = { morning: 11, rain: 23, harvest: 37, evening: 41, handpan: 53, cave: 67, aria: 71, mumi: 73, trail: 91, ember: 93, rivercross: 97, meadow: 81, stillwater: 83, lanternwalk: 89 }

/** The ear's cues: one piece each, with a fixed seed. */
export const MUSIC_CUES: Record<string, (s: Synth) => void> = Object.fromEntries(
  PIECES.map(p => [`piece:${p.name}`, (s: Synth) => { const rng = seeded(SEEDS[p.name]); for (let i = 0; i < chordsOf(p); i++) playChord(s, p, i, rng, i * beatsOf(p) * (60 / p.bpm)) }]),
)
/** The handpan alone, for judging the recording. */
MUSIC_CUES['solo:mumi'] = (s: Synth) => { const rng = seeded(59); for (let i = 0; i < 12; i++) playMumi(s, i, rng, i * 8) }
MUSIC_CUES['solo:handpan'] = (s: Synth) => { const p = PIECES.find(x => x.name === 'handpan')!; const rng = seeded(53); for (let i = 0; i < 8; i++) playHandpan(s, p, i, rng, i * 8 * (60 / p.bpm), true) }
export const musicPack = { id: 'tend-music', cues: MUSIC_CUES, banks: [TEND], space: 0.4 } as unknown as SoundPack

/** A bed that plays the pieces with a long rest between them (a calm game's rhythm: a piece, then minutes of quiet). */
export function music(only?: string): AmbienceFn {
  return s => {
    let alive = true, last = ''
    const timers = new Set<number>()
    const later = (ms: number, fn: () => void) => { const t = window.setTimeout(() => { timers.delete(t); fn() }, ms); timers.add(t) }
    onAudioContext(ctx => { void TEND.load(ctx) })
    const go = () => {
      if (!alive) return
      if (document.hidden) { later(4000, go); return }
      const pool = only ? PIECES.filter(p => p.name === only) : PIECES.filter(p => p.name !== last)
      const piece = pool[Math.floor(Math.random() * pool.length)]
      last = piece.name
      const rng = seeded(Math.floor(Math.random() * 1e9))
      const len = beatsOf(piece) * (60 / piece.bpm)
      for (let i = 0; i < chordsOf(piece); i++) later(Math.max(0, i * len - 0.4) * 1000, () => { if (alive) playChord(s, piece, i, rng, 0.4) })
      later((pieceSeconds(piece) + 20 + Math.random() * 40) * 1000, go)
    }
    later(2000, go)
    return () => { alive = false; timers.forEach(t => window.clearTimeout(t)); timers.clear() }
  }
}
