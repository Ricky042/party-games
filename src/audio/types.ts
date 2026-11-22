// The shared audio and haptics types. A game's sound pack is a table of cues: each one draws a short sound with the
// Synth (Web Audio, no sound files). Games never touch the AudioContext directly.

import type { Synth } from './synth'
import type { SampleBank } from './sampler'

export type SoundCategory = 'ui' | 'play' | 'score'
export type HapticId = 'tap' | 'select' | 'confirm' | 'turn' | 'alert' | 'impact' | 'success' | 'fail' | 'heartbeat'

export interface CueOpts {
  /** 0..1 loudness inside the cue (default 1). */
  gain?: number
  /** Semitones up or down, for a cue that rises with a count (a combo, a streak). */
  pitch?: number
}

export type CueFn = (s: Synth, o: CueOpts) => void

/** A looping bed (water, night air). It starts when the game's table is up and returns what stops it. */
export type AmbienceFn = (s: Synth) => () => void

export interface SoundPack {
  id: string
  /** The game's name, as the sound lab heads its section. */
  name?: string
  cues: Record<string, CueFn>
  /** What each cue is for, in order, as the sound lab lists them (Interface, the Wonders…). A cue in no group shows under Other. */
  groups?: { label: string; cues: readonly string[] }[]
  /** The haptic that goes with a cue, if any. */
  haptic?: Record<string, HapticId>
  /** Looping beds, played on the ambience volume. */
  ambience?: Record<string, AmbienceFn>
  /** Per-cue loudness trim (multiplies the cue's gain; default 1): evens out a pack so a small tick is not lost under a score. */
  trim?: Record<string, number>
  /** Cues that are a whole scene (a cinematic's score): they play on a bus the screen fades out when the scene closes, so no tail bleeds on. */
  scenes?: string[]
  /** Which mixer slider a cue sits under (default 'play'): 'ui' taps and sheets, 'play' the game's own sounds, 'score' the music of the scenes. */
  categories?: Record<string, SoundCategory>
  /** How much of this game's sound goes into the shared room reverb, 0..1 (default 0.25): a temple wants more than a pub. */
  space?: number
  /** Recorded instruments this pack's cues play (sampler.ts). The offline renderer loads them all before it plays. */
  banks?: SampleBank[]
}

export interface AudioSettings {
  muted: boolean
  /** Sound effects volume, 0..1. */
  sfx: number
  /** Ambience volume, 0..1. */
  ambience: number
  haptics: boolean
  /** Per-category volumes, 0..1, on top of the sound volume: interface taps, the game's sounds, the music of the scenes. */
  ui: number
  play: number
  score: number
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = { muted: false, sfx: 0.8, ambience: 0.4, haptics: true, ui: 1, play: 1, score: 1 }
