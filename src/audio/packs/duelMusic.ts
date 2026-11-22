// The Duel's background music: slow, sparse pieces in the spirit of a calm game soundtrack (soft piano-like strings, a few
// bells, a held pad, long silences between). Each piece is a short melody on the Nile's scale (D Phrygian dominant, as
// degrees from deg()); the player plays one, rests for a while, and picks another. A little is left out and moved each time
// so no pass is quite the same. No noise anywhere: only plucked strings, bells and a soft pad.

import type { AmbienceFn } from '../types'
import type { Synth } from '../synth'
import { deg, rnd, pick } from './duelKit'

/** A note: [beat it starts on, scale degree (0 is D4, 7 is D5, -7 is D3), beats it lasts]. */
type Note = [number, number, number]

interface Piece {
  name: string
  /** Beats per minute: all slow. */
  bpm: number
  /** The melody (one pass), and the chord held under each block of `chordBeats` beats. */
  melody: Note[]
  chords: number[][]
  chordBeats: number
  beats: number
  /** Loudness and brightness of the strings: a lone high piece is lighter than a low one. */
  gain: number
  bright: number
}

export const PIECES: Piece[] = [
  {
    // low and slow: the dunes at dusk
    name: 'sand', bpm: 54, beats: 16, chordBeats: 8, gain: 0.17, bright: 0.3,
    melody: [[0, 0, 1.5], [1.5, 1, 0.5], [2, 2, 2], [4, 1, 1], [5, 0, 3], [8, 4, 1.5], [9.5, 3, 0.5], [10, 2, 2], [12, 1, 1], [13, 2, 0.5], [13.5, 1, 0.5], [14, 0, 2]],
    chords: [[-7, -3, 0], [-6, -5, -3]],
  },
  {
    // the reeds along the river: small ripples that climb and settle
    name: 'reeds', bpm: 66, beats: 16, chordBeats: 8, gain: 0.14, bright: 0.4,
    melody: [[0, 4, 0.5], [0.5, 5, 0.5], [1, 7, 1], [2.5, 5, 0.5], [3, 4, 1.5], [6, 2, 1], [8, 3, 0.5], [8.5, 4, 0.5], [9, 5, 1], [10.5, 4, 0.5], [11, 3, 1], [12, 1, 0.5], [12.5, 2, 0.5], [13, 1, 1], [14, 0, 2]],
    chords: [[-7, -4, 0], [-5, -3, 1]],
  },
  {
    // the stars over the temple: wide gaps, bell-like
    name: 'starlight', bpm: 48, beats: 16, chordBeats: 8, gain: 0.12, bright: 0.55,
    melody: [[0, 7, 2], [3, 4, 1], [5, 5, 3], [10, 8, 2], [13, 7, 1], [14.5, 4, 1.5]],
    chords: [[-7, 0, 4], [-6, 1, 5]],
  },
  {
    // the river carrying you on: a walking line over a drone
    name: 'river', bpm: 60, beats: 16, chordBeats: 4, gain: 0.15, bright: 0.35,
    melody: [[0, 0, 1], [1, 2, 1], [2, 3, 1], [3, 4, 2], [6, 3, 1], [7, 2, 1], [8, 1, 1], [9, 2, 1], [10, 0, 2], [13, 4, 1], [14, 3, 1], [15, 2, 1]],
    chords: [[-7, -3], [-6, -3], [-5, -3], [-7, -3]],
  },
]

/** Play one pass of a piece. Every timeout is collected in `timers` so stopping the bed cancels what's left. Returns seconds. */
function playPiece(s: Synth, piece: Piece, timers: number[]): number {
  const beat = 60 / piece.bpm
  const up = Math.random() < 0.3 ? 7 : 0
  const later = (sec: number, fn: () => void) => { timers.push(window.setTimeout(fn, sec * 1000)) }
  piece.chords.forEach((chord, i) => {
    later(i * piece.chordBeats * beat, () => s.pad(chord.map(deg), { dur: piece.chordBeats * beat * 1.15, gain: 0.05, attack: 2.2, bright: 0.2, wet: 0.8 }))
  })
  for (const [at, d, len] of piece.melody) {
    if (Math.random() < 0.12) continue
    const t = at * beat + rnd(-0.04, 0.06)
    const f = deg(d + up)
    later(Math.max(0, t), () => {
      s.string(f, { gain: piece.gain, bright: piece.bright, dur: Math.max(2.2, len * beat * 1.8), wet: 0.55, pan: rnd(-0.25, 0.25) })
      if (Math.random() < 0.3) s.bell(f * 2, { gain: piece.gain * 0.22, dur: 1.8, wet: 0.7, pan: rnd(-0.5, 0.5) })
    })
  }
  return piece.beats * beat + 3
}

/** A bed that plays pieces with long rests between them. `only` fixes one piece; otherwise it shuffles through all. */
export function music(only?: string): AmbienceFn {
  return s => {
    const timers: number[] = []
    let alive = true
    let last = ''
    let next = 0
    const drone = s.loopTone({ freq: 73.4, gain: 0.012 })
    const go = () => {
      if (!alive) return
      if (document.hidden) { next = window.setTimeout(go, 4000); return }
      const choices = only ? PIECES.filter(p => p.name === only) : PIECES.filter(p => p.name !== last)
      const piece = pick(choices)
      last = piece.name
      const secs = playPiece(s, piece, timers)
      next = window.setTimeout(go, (secs + rnd(7, 18)) * 1000)
    }
    next = window.setTimeout(go, 1500)
    return () => {
      alive = false
      window.clearTimeout(next)
      timers.forEach(t => window.clearTimeout(t))
      drone.stop()
    }
  }
}
