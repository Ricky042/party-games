// The Duel's background music, composed. Four pieces on the Nile's scale (D Phrygian dominant: D Eb F# G A Bb C), each a
// plan of sixteen chords (eight beats apiece, about two and a half minutes): an intro of drone and pad, a clarinet that
// states a short written motif and answers it, a flute that takes the tune an octave up with the choir under it, the
// first tune again ornamented and doubled with a bell on top, and an outro that thins to the drone on D.
//
// What plays what: bowed cellos hold the root; a synth pad and violas swell under each chord; a harp spells the chord; the
// clarinet and flute sing the motifs with grace notes and mordents on the marked notes; "oo" choir lights the lift; a soft
// frame drum plays the maqsum rhythm in the middle of two pieces; chimes ring above the last third. All of it is recorded
// instruments (the War of Light bank, which is shared; only the music is Duel's) with a synthesized stand-in until each
// loads (sampler.ts), plus the synth pad and the frame drum.
//
// The music is written as `playChord(s, piece, i, at)`: everything for chord `i`, `at` seconds from now, with no timers
// inside. The bed schedules one chord at a time (so stopping it cuts within eight seconds); the ear tool renders a whole
// piece by scheduling every chord at its offset.

import type { AmbienceFn, SoundPack } from '../types'
import type { Synth } from '../synth'
import { onAudioContext } from '../engine'
import { SampleBank, midiHz, note, chordOf, line, wantWholeBank } from '../sampler'
import { DC_WOL_BANK } from '../banks/dcWol'
import { synthPad } from '../voices'
import { drums, rnd, pick } from './duelKit'

/** The recorded instruments: the War of Light bank's files, with Duel's own handle on them (so Duel does not depend on the DC pack). */
export const WOL = new SampleBank(DC_WOL_BANK)

/** MIDI of D4. Notes are written in semitones from it. */
const D4 = 62
const SCALE = [0, 1, 4, 5, 7, 8, 10]
/** The next note of the Nile's scale above `m` (MIDI). */
const above = (m: number) => { let k = m + 1; while (!SCALE.includes((((k - D4) % 12) + 12) % 12)) k++; return k }

/** One chord: the cello's root, the pad's notes, and the harp's pool (low to high), all MIDI. */
interface Chord { root: number; pad: number[]; arp: number[] }
export const CH: Record<string, Chord> = {
  I: { root: 38, pad: [50, 57, 62, 66], arp: [50, 57, 62, 66, 69, 74] },       // D major: D A D F#
  bII: { root: 39, pad: [51, 58, 63, 67], arp: [51, 58, 63, 67, 70, 75] },      // Eb major, the Phrygian step
  iv: { root: 43, pad: [55, 58, 62, 67], arp: [55, 62, 67, 70, 74, 79] },       // G minor
  V: { root: 45, pad: [57, 62, 67, 72], arp: [57, 62, 67, 72, 74, 79] },        // A over D and G: A D G C, no third
}

/** A note of a motif: semitones from D4, beats, and an ornament (g: a grace note from above, m: a mordent). */
type Note = [number, number] | [number, number, 'g' | 'm']
type Motif = Note[]

interface Piece {
  name: string
  bpm: number
  /** Four chords, repeated through the sixteen. */
  prog: string[]
  A: Motif; A2: Motif; B: Motif; B2: Motif
  /** Beats between harp notes in the three harp textures (sparse, flowing, busy). */
  harp: [number, number, number]
  /** The frame drum's maqsum in the middle of the piece, and chimes in the last third. */
  drum?: boolean
  chimes?: boolean
  /** Overall loudness of the pad and the choir (0..1.5). */
  warmth?: number
}

export const PIECES: Piece[] = [
  // dusk over the dunes: a falling hijaz line, then the rising answer
  { name: 'dusk', bpm: 56, prog: ['I', 'bII', 'iv', 'V'],
    A: [[7, 2], [8, 1], [7, 1], [5, 1], [4, 1, 'm'], [1, 1], [0, 1]],
    A2: [[4, 2, 'g'], [5, 1], [4, 1], [1, 2], [0, 2]],
    B: [[0, 1], [1, 1], [4, 2], [5, 1], [7, 3]],
    B2: [[8, 2], [7, 1], [5, 1], [4, 2, 'g'], [1, 1], [0, 1]],
    harp: [2, 1, 0.5], chimes: true },
  // an oasis: a light, turning dance, with the drum
  { name: 'oasis', bpm: 62, prog: ['I', 'iv', 'I', 'V'],
    A: [[0, 1], [4, 1], [5, 1, 'g'], [4, 1], [1, 1], [4, 1], [0, 2]],
    A2: [[7, 1], [5, 1], [4, 1], [5, 1], [7, 2], [8, 2, 'm']],
    B: [[7, 1], [8, 1], [12, 2], [13, 1], [12, 1], [8, 2]],
    B2: [[16, 2], [13, 1], [12, 1], [8, 2], [7, 2]],
    harp: [1, 1, 0.5], drum: true },
  // stars over the temple: slow and wide, long notes, bells
  { name: 'stars', bpm: 46, prog: ['I', 'V', 'bII', 'iv'],
    A: [[7, 4], [8, 2], [7, 2]],
    A2: [[4, 3], [5, 1], [1, 2], [0, 2]],
    B: [[12, 3], [13, 1], [12, 2], [8, 2]],
    B2: [[16, 4], [13, 2], [12, 2]],
    harp: [4, 2, 1], chimes: true, warmth: 1.2 },
  // the voyage: moving, the drum under it
  { name: 'voyage', bpm: 68, prog: ['I', 'bII', 'iv', 'V'],
    A: [[0, 0.5], [1, 0.5], [4, 1], [5, 1], [7, 1], [5, 1], [4, 1], [1, 1], [0, 1]],
    A2: [[7, 1], [8, 1], [7, 0.5], [5, 0.5], [4, 1], [1, 1], [4, 1], [5, 1], [7, 1]],
    B: [[12, 1], [13, 1], [16, 2], [13, 1], [12, 1], [8, 2]],
    B2: [[8, 1], [12, 1], [13, 1], [12, 1], [8, 1], [7, 1], [5, 1], [4, 1]],
    harp: [1, 0.5, 0.5], drum: true },
]

/** What each of the sixteen chords adds. */
interface Role {
  pad: number
  harp: 0 | 1 | 2 | 3 | 'one'
  mel?: 'A' | 'A2' | 'B' | 'B2'
  inst?: 'clarinet' | 'flute'
  /** The same phrase doubled on the other instrument, an octave apart. */
  double?: boolean
  orn?: boolean
  choir?: boolean
  drum?: boolean
  bell?: boolean
}
const PLAN: Role[] = [
  { pad: 0.6, harp: 0 }, { pad: 0.8, harp: 'one' },
  { pad: 1, harp: 1, mel: 'A', inst: 'clarinet' }, { pad: 1, harp: 1 },
  { pad: 1, harp: 1, mel: 'A2', inst: 'clarinet' }, { pad: 1, harp: 1 },
  { pad: 1, harp: 2, mel: 'B', inst: 'flute', drum: true }, { pad: 1, harp: 2, drum: true },
  { pad: 1.1, harp: 2, mel: 'B2', inst: 'flute', choir: true, drum: true }, { pad: 1.1, harp: 2, choir: true, drum: true },
  { pad: 1, harp: 3, mel: 'A', inst: 'flute', orn: true, double: true, bell: true }, { pad: 1, harp: 3, bell: true },
  { pad: 1.1, harp: 3, mel: 'B2', inst: 'flute', orn: true, double: true, choir: true, bell: true }, { pad: 1, harp: 2, choir: true },
  { pad: 0.8, harp: 'one', mel: 'A2', inst: 'clarinet' }, { pad: 0.5, harp: 0, choir: true },
]
export const CHORDS = PLAN.length

// Levels (set by ear, see docs/audio.md).
export const G: Record<string, number> = { cello: 0.14, pad: 0.03, violas: 0.14, harp: 0.24, clarinet: 0.75, flute: 0.65, choir: 0.3, chimes: 0.3, drum: 0.1 }

/** A motif as MIDI notes and beats, with its ornaments written out (a grace note is a short note borrowed from the next). */
function expand(m: Motif, lift: number, ornaments: boolean): [number | null, number][] {
  const out: [number | null, number][] = []
  for (const [semis, beats, orn] of m) {
    const n = D4 + semis + lift
    if (ornaments && orn === 'g' && beats > 0.6) { out.push([above(n), 0.2], [n, beats - 0.2]) }
    else if (ornaments && orn === 'm' && beats > 0.9) { out.push([n, 0.17], [above(n), 0.17], [n, beats - 0.34]) }
    else out.push([n, beats])
  }
  return out
}

/** Everything for chord `i` of `piece`, starting `at` seconds from now. */
export function playChord(s: Synth, piece: Piece, i: number, at = 0) {
  const role = PLAN[i]
  const beat = 60 / piece.bpm
  const len = 8 * beat
  const c = CH[i >= 14 ? 'I' : piece.prog[i % 4]]
  const warm = piece.warmth ?? 1
  const last = i === CHORDS - 1

  // the drone: cellos on the root and the fifth, swelling in and out
  note(s, WOL, 'cellos', c.root, { at, dur: len * 1.05, attack: 2.2, release: last ? 4 : 2.2, vel: 0.5, gain: G.cello })
  if (i % 2 === 0 || last) note(s, WOL, 'cellos', c.root + 7, { at: at + 0.3, dur: len * 1.8, attack: 2.8, release: last ? 4 : 2.4, vel: 0.4, gain: G.cello * 0.55, pan: 0.15 })

  // the pad: synth ensemble and violas, overlapping so the sound never gaps
  synthPad(s, c.pad.map(m => midiHz(m)), { at, dur: len * 1.1, attack: 2.4, release: last ? 5 : 2.4, gain: G.pad * role.pad * warm, wet: 0.6 })
  chordOf(s, WOL, 'violas', c.pad.slice(1), { at, dur: len * 1.05, attack: 2.4, release: last ? 5 : 2.4, vel: 0.45 * role.pad, gain: G.violas * warm, spread: 0.5 })

  // the harp spells the chord
  if (role.harp === 'one') note(s, WOL, 'harp', c.arp[2], { at: at + 4 * beat, vel: 0.5, gain: G.harp, pan: 0.2 })
  else if (role.harp) {
    const step = piece.harp[role.harp - 1]
    const path = role.harp === 1 ? [0, 2, 3, 2] : role.harp === 2 ? [0, 1, 2, 3, 4, 3, 2, 1] : [0, 1, 2, 3, 4, 5, 4, 3, 2, 1]
    for (let k = 0; k * step < 8; k++) {
      const idx = path[k % path.length]
      note(s, WOL, 'harp', c.arp[idx] + (role.harp === 3 && k % 8 === 7 ? 12 : 0), { at: at + k * step * beat + rnd(0, 0.025), vel: rnd(0.42, 0.62) - (idx === 0 ? 0 : 0.08), gain: G.harp * (role.harp === 3 ? 0.85 : 1), pan: -0.3 + (idx / 5) * 0.6 })
    }
  }

  // the melody
  if (role.mel && role.inst) {
    const motif = piece[role.mel]
    const main = role.inst
    const lift = main === 'flute' ? 12 : 0
    const start = at + (main === 'flute' ? 0.15 : 0.35) * beat
    line(s, WOL, main, expand(motif, lift, !!role.orn), { at: start, step: beat, vel: 0.62, gain: main === 'flute' ? G.flute : G.clarinet, pan: main === 'flute' ? 0.25 : -0.2, attack: 0.07, release: 0.5 })
    if (role.double) line(s, WOL, 'clarinet', expand(motif, 0, false), { at: start + 0.04, step: beat, vel: 0.5, gain: G.clarinet * 0.6, pan: -0.3, attack: 0.1, release: 0.5 })
  }

  // the choir: "oo" under the lift, and the last chord's fade
  if (role.choir) chordOf(s, WOL, 'choirOo', last ? [c.pad[1], c.pad[2]] : c.pad.slice(1), { at: at + 0.4, dur: len * 1.05, attack: 2.6, release: last ? 5.5 : 2.5, vel: 0.4, gain: G.choir * warm, spread: 0.6 })

  // the frame drum: the maqsum (dum tek . tek dum . tek .), twice a chord, very soft
  if (piece.drum && role.drum) for (let k = 0; k < 2; k++) drums(s, 'Dt.tD.t.', at + k * 4 * beat, beat / 2, G.drum, 92)

  // chimes ring a chord tone over the last third
  if (piece.chimes && role.bell) for (const [b, k] of [[1.5, 4], [5, 3]] as const) note(s, WOL, 'chimes', Math.min(75, c.arp[k] + (c.arp[k] < 66 ? 12 : 0)), { at: at + b * beat, vel: 0.35, gain: G.chimes, pan: rnd(-0.5, 0.5) })

  // the final flute note: D, left ringing
  if (last) note(s, WOL, 'flute', D4 + 12 + 12, { at: at + 2 * beat, dur: 5, attack: 0.3, release: 3, vel: 0.35, gain: G.flute * 0.8, pan: 0.2 })
}

/** The whole length of a piece in seconds, to the last note's end. */
export const pieceSeconds = (p: Piece) => CHORDS * 8 * (60 / p.bpm) + 7

/** The ear tool's cues: each piece as one offline render. */
export const MUSIC_CUES: Record<string, (s: Synth) => void> = Object.fromEntries(
  PIECES.map(p => [`piece:${p.name}`, (s: Synth) => { for (let i = 0; i < CHORDS; i++) playChord(s, p, i, i * 8 * (60 / p.bpm)) }]),
)
/** The ear tool's pack for the music. */
export const musicPack = { id: 'duel-music', cues: MUSIC_CUES, banks: [WOL], space: 0.35 } as unknown as SoundPack

/** A bed that plays pieces with a rest between them. `only` fixes one piece; otherwise it shuffles through all. */
export function music(only?: string): AmbienceFn {
  return s => {
    let alive = true
    let last = ''
    const timers = new Set<number>()
    const later = (ms: number, fn: () => void) => { const t = window.setTimeout(() => { timers.delete(t); fn() }, ms); timers.add(t) }
    // the instruments the pieces use that the bank does not fetch up front
    onAudioContext(ctx => { void WOL.load(ctx, ['clarinet', 'flute', 'violas', 'choirOo', 'chimes']) })
    const go = () => {
      if (!alive) return
      if (document.hidden) { later(4000, go); return }
      const piece = pick(only ? PIECES.filter(p => p.name === only) : PIECES.filter(p => p.name !== last))
      last = piece.name
      const len = 8 * (60 / piece.bpm)
      for (let i = 0; i < CHORDS; i++) later(Math.max(0, i * len - 0.4) * 1000, () => { if (alive) playChord(s, piece, i, 0.4) })
      later((pieceSeconds(piece) + rnd(6, 12)) * 1000, go)
    }
    later(1500, go)
    return () => { alive = false; timers.forEach(t => window.clearTimeout(t)); timers.clear() }
  }
}

/** Start fetching every recorded instrument the Duel's scenes and music play (called once the room is up). */
export const wantDuelBank = () => wantWholeBank(WOL)
