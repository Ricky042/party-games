// A bank of recorded instruments: the manifest the prep tool (tools/audio/prep.mjs) writes for a game, and the sampler
// (sampler.ts) plays from. One bank per game or set (dc/wol: War of Light). Files sit in public/audio/<game>/<set>/ with
// a content hash in the name, so they never go stale in the cache.

/** One recorded note of an instrument. */
export interface Zone {
  /** File name inside the bank's folder. */
  file: string
  /** The pitch actually measured in the recording, as a MIDI number (may be fractional: 66.97 is F#4 a little flat). */
  root: number
  /** Lowest and highest MIDI notes this zone plays (by pitch-shifting). */
  lo: number
  hi: number
  /** Round-robin take (1, 2…): notes in the same range rotate between takes so repeats never sound identical. */
  rr?: number
  /** Loop start and end in seconds from the sound's start, for notes held longer than the recording (sustains). */
  loop?: [number, number]
  /** Loudness correction for this file, multiplied in (default 1). */
  gain?: number
  /** Seconds of usable sound (after trimming). */
  seconds: number
}

export interface BankInstrument {
  /** sustain: held notes, may loop; oneshot: struck or plucked, rings out. */
  kind: 'sustain' | 'oneshot'
  zones: Zone[]
  /** The synthesized voice (voices.ts or the Synth) that plays while this instrument is still loading. */
  fallback: string
  /** Decoded first, as soon as sound is unlocked; the rest decode the first time they are asked for. */
  core?: boolean
  /** Instrument-wide loudness (default 1). */
  gain?: number
}

export interface BankManifest {
  id: string
  /** URL folder of the files, e.g. '/audio/dc/wol/'. */
  base: string
  instruments: Record<string, BankInstrument>
  /** Where each source came from and its licence, as CREDITS.md lists it. */
  credits: string[]
}
