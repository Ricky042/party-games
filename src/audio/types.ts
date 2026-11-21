// The shared audio and haptics types. A game's sound pack is a table of cues: each one draws a short sound with the
// Synth (Web Audio, no sound files). Games never touch the AudioContext directly.

import type { Synth } from './synth'

export type HapticId = 'tap' | 'select' | 'confirm' | 'turn' | 'alert' | 'impact' | 'success' | 'fail' | 'heartbeat'

export interface CueOpts {
  /** 0..1 loudness inside the cue (default 1). */
  gain?: number
  /** Semitones up or down, for a cue that rises with a count (a combo, a streak). */
  pitch?: number
}

export type CueFn = (s: Synth, o: CueOpts) => void

export interface SoundPack {
  id: string
  cues: Record<string, CueFn>
  /** The haptic that goes with a cue, if any. */
  haptic?: Record<string, HapticId>
}

export interface AudioSettings {
  muted: boolean
  /** Sound effects volume, 0..1. */
  sfx: number
  /** Ambience volume, 0..1. */
  ambience: number
  haptics: boolean
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = { muted: false, sfx: 0.8, ambience: 0.4, haptics: true }
