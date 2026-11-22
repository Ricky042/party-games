// DC's themes as data: a leitmotif for every hero (1.5-2.2 s) and a theme for every Super-Villain (3.5-5 s: hit, motif, tail),
// the nine Lantern corps rings, the four opening scores and the four set stingers. Each hero or villain is one small spec
// (a root, a mode, a lead instrument, a motif in scale degrees with a rhythm, a tempo, a bed under it and an opening hit);
// one renderer turns a spec into a cue. Only Synth methods are used, and never noise: the whooshes and crashes are pitched.

import type { CueFn, CueOpts } from '../types'
import type { Synth, ToneOpts } from '../synth'
import { heroCue, ringCue, villainCue } from '../derive/dcCues'

// ---------------------------------------------------------------------------------------------------------------------
// Pitch helpers

const PCS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
/** 'Bb3' -> MIDI note (C4 = 60). */
export const n = (name: string): number => {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name)
  if (!m) throw new Error('bad note ' + name)
  return 12 * (Number(m[3]) + 1) + PCS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)
}
const F = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

export type Mode =
  | 'major' | 'mixo' | 'dorian' | 'minor' | 'phryg' | 'lydian' | 'locrian' | 'harmMinor' | 'phrygDom'
  | 'whole' | 'octa' | 'penta' | 'fifths' | 'chrom'
const MODES: Record<Mode, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10], dorian: [0, 2, 3, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10],
  phryg: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], locrian: [0, 1, 3, 5, 6, 8, 10], harmMinor: [0, 2, 3, 5, 7, 8, 11],
  phrygDom: [0, 1, 4, 5, 7, 8, 10], whole: [0, 2, 4, 6, 8, 10], octa: [0, 2, 3, 5, 6, 8, 9, 11], penta: [0, 2, 4, 7, 9],
  fifths: [0, 7], chrom: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
}

// ---------------------------------------------------------------------------------------------------------------------
// The spec

export type Lead = 'horn' | 'organ' | 'fm' | 'string' | 'bell' | 'theremin' | 'timp'
export type Bed = 'none' | 'pad' | 'choir' | 'drone' | 'organ' | 'harp' | 'pulse' | 'march' | 'heart' | 'tick' | 'shimmer' | 'wobble' | 'swell' | 'waltz'
export type Hit = 'none' | 'stab' | 'orch' | 'gong' | 'knell' | 'timp' | 'glass' | 'clang' | 'zap' | 'sting' | 'ring' | 'screech' | 'choir' | 'bells'
export type Tail = 'none' | 'gong' | 'knell' | 'chord' | 'glass' | 'sigh' | 'stab' | 'bells'
export type Extra =
  | 'double8' | 'sparkle' | 'third' | 'fifth' | 'echo' | 'swing' | 'shrink' | 'cluster' | 'clinks' | 'lowDouble' | 'bleeps'
  | 'vibrato' | 'chirps' | 'tremolo' | 'haha' | 'meow'

export interface MotifSpec {
  /** MIDI note of scale degree 0. */
  root: number
  mode: Mode
  lead: Lead
  /** Scale degrees (negative goes below the root, past the scale length goes up an octave). 99 is a rest. */
  motif: number[]
  /** Beats of each note, cycled. */
  rhythm: number[]
  tempo: number
  bed: Bed
  hit: Hit
  extra?: Extra[]
  /** FM ratio and index, string brightness, lead gain multiplier. */
  timbre?: { ratio?: number; index?: number; bright?: number; gain?: number }
}
export interface ThemeSpec extends MotifSpec { tail: Tail }

const REST = 99
const S = (root: number, mode: Mode, lead: Lead, motif: number[], rhythm: number[], tempo: number, bed: Bed, hit: Hit, extra?: Extra[], timbre?: MotifSpec['timbre']): MotifSpec =>
  ({ root, mode, lead, motif, rhythm, tempo, bed, hit, ...(extra ? { extra } : {}), ...(timbre ? { timbre } : {}) })
const T = (tail: Tail, sp: MotifSpec): ThemeSpec => ({ ...sp, tail })

// ---------------------------------------------------------------------------------------------------------------------
// Heroes

export const DC_HERO_MOTIFS: Record<string, MotifSpec> = {
  // Base set
  superman: S(n('Bb3'), 'major', 'horn', [0, 4, 7, 9, 7], [0.5, 1, 1.5, 0.5, 1.5], 160, 'pad', 'timp', ['double8']),
  batman: S(n('Bb2'), 'minor', 'horn', [0, 0, 0, 2, 0, 0, 0, 1], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 135, 'organ', 'none'),
  wonderWoman: S(n('D4'), 'dorian', 'horn', [0, 2, 4, 5, 4, 2, 4], [0.5, 0.5, 0.5, 1, 0.5, 0.5, 1.5], 165, 'march', 'timp'),
  flash: S(n('Bb4'), 'major', 'fm', [0, 2, 4, 2, 4, 6, 4, 6, 7, 9, 7, 11], [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 1.25], 130, 'tick', 'none', ['echo']),
  greenLantern: S(n('G3'), 'lydian', 'fm', [0, 2, 4, 7, 4, 7], [0.5, 0.5, 0.5, 1, 0.5, 1.5], 150, 'none', 'ring', ['sparkle'], { ratio: 2, index: 2 }),
  aquaman: S(n('Eb3'), 'lydian', 'string', [0, 4, 2, 6, 4, 8, 7], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.5], 140, 'wobble', 'none', undefined, { bright: 0.4 }),
  cyborg: S(n('C4'), 'whole', 'fm', [0, 2, 4, 6, 4, 2, 5, 3, 1, 4], [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.75], 100, 'tick', 'none', ['bleeps'], { ratio: 1.41, index: 3 }),
  // Blackest Night
  bnAtom: S(n('Bb5'), 'major', 'bell', [7, 6, 5, 4, 3, 2, 1, 0], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 100, 'none', 'none', ['shrink']),
  bnHawkman: S(n('E4'), 'phrygDom', 'horn', [0, 1, 4, 7, 5, 4, 1], [0.5, 0.5, 0.5, 1, 0.5, 0.5, 1], 150, 'pulse', 'screech'),
  bnStarSapphire: S(n('F4'), 'lydian', 'string', [0, 2, 4, 6, 8, 6, 4], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.5], 150, 'choir', 'bells'),
  bnBlackRacer: S(n('C2'), 'phryg', 'timp', [0, 0, 1, 0, 4], [1, 0.5, 0.5, 1, 1.5], 145, 'heart', 'knell'),
  bnCreeper: S(n('A4'), 'octa', 'string', [0, 8, 1, 9, 0, 8, 3], [0.25, 0.25, 0.25, 0.25, 0.5, 0.5, 1.5], 120, 'tick', 'none', ['swing'], { bright: 0.9 }),
  bnPsychoPirate: S(n('A3'), 'whole', 'theremin', [0, 2, 4, 2, 0, -2, 0], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.5], 150, 'shimmer', 'none', ['third']),
  bnNightshade: S(n('F#3'), 'phryg', 'bell', [0, 1, 3, 1, 0, -1, 0], [0.75, 0.5, 0.5, 0.75, 0.5, 0.5, 1], 150, 'drone', 'glass'),
  bnNightwing: S(n('Eb4'), 'mixo', 'string', [0, 2, 4, 2, 5, 7, 9, 7], [0.25, 0.25, 0.5, 0.25, 0.25, 0.5, 0.5, 1], 120, 'tick', 'none', ['echo']),
  bnBlackCanary: S(n('E5'), 'penta', 'theremin', [0, 2, 1, 3, 2, 0], [0.5, 0.75, 0.5, 0.75, 1, 1], 150, 'none', 'none', ['vibrato'], { gain: 0.7 }),
  // War of Light
  wlhPsychoPirate: S(n('C#4'), 'octa', 'fm', [0, 3, 6, 2, 5, 1, 4], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.5], 150, 'shimmer', 'none', ['double8'], { ratio: 1.414, index: 2.5 }),
  wlhSinestro: S(n('D4'), 'harmMinor', 'horn', [0, 2, 3, 6, 5, 3, 0], [0.5, 0.5, 1, 0.5, 0.5, 0.5, 1], 150, 'drone', 'sting'),
  wlhHawkman: S(n('Ab3'), 'minor', 'horn', [0, -1, 0, 2, 1, 0], [0.75, 0.5, 0.75, 0.5, 0.5, 1], 130, 'pulse', 'knell'),
  wlhBlackHand: S(n('C3'), 'phryg', 'bell', [0, 1, 0, 1, 3, 1, 0], [0.5, 0.5, 0.5, 0.5, 1, 0.5, 1], 150, 'heart', 'knell'),
  wlhMera: S(n('D3'), 'phrygDom', 'horn', [0, 0, 1, 0, 4, 3, 1], [0.5, 0.25, 0.25, 0.5, 0.5, 0.5, 1.5], 135, 'pulse', 'stab', ['lowDouble']),
  wlhBlackRacer: S(n('A2'), 'phryg', 'timp', [0, 1, 0, 3, 1, 0], [1, 0.5, 0.5, 1, 0.5, 1], 150, 'heart', 'none'),
  wlhDeadEarth: S(n('E3'), 'whole', 'organ', [0, 2, 4, 5, 3, 1, 0], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.5], 150, 'choir', 'gong', ['tremolo']),
  wlhKyle: S(n('A3'), 'lydian', 'fm', [0, 2, 4, 6, 7, 9, 11], [0.25, 0.25, 0.25, 0.25, 0.5, 0.5, 1.5], 120, 'none', 'ring', ['sparkle'], { ratio: 2, index: 1.2 }),
  wlhAtom: S(n('G5'), 'lydian', 'fm', [6, 5, 4, 3, 2, 1, 0], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 100, 'none', 'none', ['shrink'], { ratio: 5, index: 1 }),
  wlhAquaman: S(n('G3'), 'lydian', 'string', [0, 4, 2, 5, 4, 7], [0.5, 0.5, 0.75, 0.75, 0.5, 1.5], 150, 'wobble', 'none', ['third']),
  wlhStarSapphire: S(n('Bb3'), 'major', 'string', [0, 4, 8, 6, 4, 1], [0.5, 0.5, 1, 0.5, 0.5, 1.5], 150, 'choir', 'none', ['sparkle']),
  wlhWonderWoman: S(n('G4'), 'lydian', 'horn', [0, 2, 4, 6, 4, 7, 6], [0.5, 0.5, 0.5, 1, 0.5, 0.5, 1], 150, 'march', 'timp'),
  // Justice League Dark
  doctorFateLordOfOrder: S(n('E3'), 'fifths', 'organ', [0, 1, 2, 3, 4, 3, 2], [0.5, 0.5, 0.5, 0.5, 1, 0.5, 1], 150, 'none', 'gong', ['tremolo']),
  deadmanCharacter: S(n('E4'), 'dorian', 'theremin', [4, 2, 0, 2, -1, 0], [0.75, 0.5, 0.75, 0.5, 0.5, 1.5], 150, 'wobble', 'none'),
  detectiveChimpCharacter: S(n('G4'), 'penta', 'bell', [0, 1, 2, 1, 3, 2, 4, 2, 0], [0.25, 0.25, 0.25, 0.25, 0.5, 0.25, 0.5, 0.5, 1], 130, 'pulse', 'none', ['swing']),
  doctorFate: S(n('E3'), 'whole', 'organ', [0, 2, 4, 2, 0], [1, 0.5, 1, 0.5, 1.5], 150, 'none', 'choir', ['third']),
  johnConstantineCharacter: S(n('B3'), 'harmMinor', 'horn', [0, 2, 3, 2, 5, 3, 2, 0], [0.5, 0.5, 0.5, 0.5, 0.75, 0.75, 0.5, 0.5], 150, 'pulse', 'none', ['swing']),
  madameXanaduCharacter: S(n('D5'), 'whole', 'bell', [0, 2, 4, 6, 4, 2, 5], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.5], 150, 'shimmer', 'glass', ['sparkle']),
  manBatCharacter: S(n('B4'), 'octa', 'theremin', [0, 3, 1, 4, 2, 5, 3, 6], [0.25, 0.25, 0.5, 0.25, 0.25, 0.5, 0.5, 1], 120, 'none', 'none', ['chirps'], { gain: 0.7 }),
  ragman: S(n('F3'), 'phryg', 'string', [0, 1, -1, 0, 3, 1, 0], [0.5, 0.5, 0.75, 0.5, 0.75, 0.5, 1], 150, 'drone', 'none', ['swing', 'third']),
  swampThingJld: S(n('E2'), 'mixo', 'organ', [0, 2, 4, 2, 0], [0.75, 0.75, 1, 0.5, 0.5], 110, 'wobble', 'none'),
  wonderWomanCharacter: S(n('E4'), 'dorian', 'horn', [0, 4, 2, 5, 4, 2, 0], [0.5, 0.5, 0.5, 1, 0.5, 0.5, 1], 150, 'march', 'zap'),
  zatanna: S(n('A4'), 'whole', 'bell', [0, 2, 4, 5, 4, 2, 0], [0.5, 0.5, 0.5, 1, 0.5, 0.5, 1], 150, 'none', 'bells', ['sparkle', 'echo']),
}

// ---------------------------------------------------------------------------------------------------------------------
// Super-Villains

const THIRD = 1 / 3
export const DC_VILLAIN_THEMES: Record<string, ThemeSpec> = {
  // Base set (D minor / octatonic)
  rasAlGhul: T('bells', S(n('D3'), 'harmMinor', 'bell', [0, 2, 3, 5, 7, 5, 3, 2], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 80, 'organ', 'knell', ['lowDouble'])),
  antiMonitor: T('gong', S(n('D3'), 'octa', 'horn', [16, 8, 0, -8], [1, 1, 1, 1.5], 90, 'swell', 'gong', ['cluster'])),
  atrocitus: T('stab', S(n('C3'), 'phrygDom', 'horn', [0, 0, 1, 0, 4, 3, 1, 0], [0.5, 0.25, 0.25, 0.5, 0.5, 0.5, 0.5, 1], 85, 'pulse', 'orch', ['lowDouble'])),
  blackManta: T('sigh', S(n('D2'), 'minor', 'organ', [0, 2, 4, 2, 1, 0], [1, 0.75, 1, 0.5, 0.75, 0.5], 90, 'swell', 'timp', ['tremolo'])),
  brainiac: T('bells', S(n('E4'), 'whole', 'fm', [0, 2, 4, 2, 5, 3, 6, 1, 4, 2, 5, 0, 3, 6, 1, 4], [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.5], 90, 'tick', 'zap', ['bleeps'], { ratio: 1.41, index: 3.5 })),
  captainCold: T('glass', S(n('A4'), 'octa', 'bell', [8, 6, 4, 3, 1, 0], [0.75, 0.75, 0.75, 0.75, 0.75, 0.75], 90, 'shimmer', 'glass', ['sparkle'])),
  darkseid: T('gong', S(n('D2'), 'minor', 'horn', [0, 0, 3, 2, 0, -2, 0], [1, 0.5, 1, 0.5, 0.5, 0.5, 0.5], 90, 'drone', 'gong', ['lowDouble'])),
  deathstroke: T('stab', S(n('E3'), 'phrygDom', 'string', [0, 1, 4, 1, 0, 4, 5, 4], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1], 90, 'tick', 'clang', ['clinks', 'echo'])),
  joker: T('sigh', S(n('A4'), 'chrom', 'fm', [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1], [0.25, 0.25, 0.5, 0.25, 0.25, 0.5, 0.25, 0.25, 0.5, 0.25, 0.25, 0.5], 80, 'none', 'stab', ['haha', 'swing'], { ratio: 1.5, index: 3 })),
  lexLuthor: T('chord', S(n('G3'), 'minor', 'horn', [0, 0, 2, 0, 4, 3, 2, 0], [0.75, 0.25, 0.75, 0.25, 0.75, 0.25, 0.5, 1], 90, 'march', 'timp')),
  parallax: T('sigh', S(n('F#3'), 'octa', 'theremin', [0, 4, 0, 4, 2, 6, 3], [0.75, 0.75, 0.5, 0.5, 0.75, 0.75, 0.5], 90, 'shimmer', 'sting', ['vibrato'])),
  sinestro: T('stab', S(n('B3'), 'harmMinor', 'horn', [0, 2, 3, 6, 5, 3, 2, 0], [0.5, 0.5, 0.5, 0.75, 0.5, 0.5, 0.5, 0.75], 90, 'pad', 'ring')),
  // Blackest Night
  bnBlackHand: T('knell', S(n('C3'), 'phryg', 'bell', [0, 1, 3, 1, 0, -2, 0], [0.75, 0.75, 0.75, 0.75, 0.5, 0.5, 0.5], 90, 'choir', 'knell', ['lowDouble'])),
  bnScar: T('stab', S(n('F#3'), 'phrygDom', 'horn', [0, 1, 0, 1, 4, 1, 0, 5], [0.5, 0.5, 0.5, 0.5, 0.75, 0.75, 0.5, 0.5], 90, 'pulse', 'sting', ['cluster'])),
  bnBlMaxLord: T('chord', S(n('G3'), 'octa', 'organ', [0, 1, 3, 4, 6, 4, 3, 1], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.5], 100, 'shimmer', 'glass', ['tremolo'])),
  bnNekron: T('knell', S(n('C2'), 'phryg', 'organ', [0, 0, 1, 4, 3, 1, 0], [1, 0.5, 0.5, 1, 0.5, 0.5, 0.5], 90, 'heart', 'knell', ['lowDouble'])),
  // War of Light
  wlSvNekron: T('knell', S(n('Ab3'), 'whole', 'bell', [0, 1, 2, 1, 0, -1, 0], [0.75, 0.75, 0.75, 0.75, 0.5, 0.5, 0.5], 90, 'heart', 'knell', ['echo'])),
  wlSvAgentOrange: T('bells', S(n('A4'), 'chrom', 'fm', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 7], [0.5, 0.25, 0.25, 0.5, 0.25, 0.25, 0.5, 0.25, 0.25, 0.5, 0.5, 0.5], 80, 'tick', 'bells', ['sparkle', 'double8'])),
  wlSvButcher: T('stab', S(n('G2'), 'phrygDom', 'timp', [0, 0, 3, 0, 0, 5, 3, 0, 0, 3], [0.5, 0.25, 0.25, 0.5, 0.5, 0.25, 0.25, 0.5, 0.5, 1], 90, 'pulse', 'orch', ['third'])),
  wlSvRelic: T('knell', S(n('E2'), 'octa', 'organ', [0, 0, 3, 0, 3, 5, 3, 0], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1], 90, 'tick', 'clang', ['clinks', 'tremolo'])),
  wlSvAtrocitus: T('stab', S(n('D3'), 'phrygDom', 'horn', [0, 1, 0, 4, 1, 0, 5, 4], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1], 90, 'march', 'orch', ['lowDouble', 'double8'])),
  wlSvParallax: T('sigh', S(n('F#3'), 'whole', 'theremin', [0, 2, 4, 2, 5, 3, 1], [0.75, 0.75, 0.5, 0.5, 0.75, 0.75, 0.5], 90, 'shimmer', 'sting', ['third'])),
  wlSvKrona: T('chord', S(n('G3'), 'lydian', 'horn', [0, 2, 4, 6, 7, 6, 4, 7], [0.75, 0.75, 0.5, 0.5, 0.75, 0.5, 0.75, 0.5], 90, 'pad', 'orch', ['double8'])),
  wlSvSuperboyPrime: T('stab', S(n('Bb3'), 'major', 'horn', [0, 4, 6, 5, 7, 3, 7], [0.5, 0.5, 0.5, 0.75, 0.5, 0.75, 1], 90, 'none', 'stab', ['swing', 'cluster'])),
  wlSvVolthoom: T('chord', S(n('G3'), 'chrom', 'fm', [0, 5, 10, 3, 8, 1, 6, 11, 4], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 90, 'choir', 'ring', ['cluster', 'double8'], { ratio: 2, index: 2 })),
  wlSvAntiMonitor: T('gong', S(n('C3'), 'octa', 'horn', [16, 8, 0, -8, -16], [0.75, 0.75, 1, 1, 1], 90, 'drone', 'gong', ['cluster', 'lowDouble'])),
  // Justice League Dark
  enchantress: T('sigh', S(n('B4'), 'whole', 'theremin', [0, 1, 2, 3, 2, 1, 0], [0.75, 0.75, 0.75, 0.75, 0.5, 0.5, 0.5], 90, 'shimmer', 'bells', ['vibrato', 'third'])),
  hecate: T('chord', S(n('F#3'), 'dorian', 'organ', [0, 2, 4, 2, 4, 6, 4, 6, 8, 4, 2, 0], [THIRD, THIRD, THIRD, THIRD, THIRD, THIRD, THIRD, THIRD, THIRD, THIRD, THIRD, THIRD], 80, 'choir', 'glass', ['tremolo'])),
  antonArcane: T('sigh', S(n('G2'), 'phryg', 'horn', [0, 1, 0, 4, 3, 1], [1, 0.5, 0.5, 1, 0.75, 0.75], 90, 'wobble', 'sting', ['cluster'])),
  brotherNight: T('knell', S(n('C#2'), 'phryg', 'organ', [0, 0, 1, 0, -1, 0], [1, 0.75, 0.75, 0.75, 0.75, 0.5], 90, 'choir', 'knell', ['tremolo'])),
  doctorDestiny: T('bells', S(n('E4'), 'whole', 'theremin', [0, 2, 4, 5, 4, 3, 1], [0.75, 0.75, 0.75, 0.75, 0.5, 0.5, 0.5], 90, 'shimmer', 'bells', ['sparkle'])),
  manBat: T('sigh', S(n('F#4'), 'whole', 'theremin', [0, 3, 1, 5, 2, 4, 0], [0.5, 0.5, 0.5, 0.5, 0.75, 0.75, 1], 90, 'none', 'screech', ['chirps'])),
  morgaineLeFey: T('chord', S(n('D4'), 'dorian', 'string', [0, 2, 4, 6, 4, 2, 5, 3, 1, 0], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 100, 'harp', 'glass', ['echo'])),
  queenOfFables: T('bells', S(n('C5'), 'major', 'fm', [4, 2, 0, 2, 4, 4, 4, 2, 2, 2, 4, 7], [1, 0.5, 0.5, 1, 0.5, 0.5, 1, 0.5, 0.5, 1, 0.5, 0.5], 170, 'waltz', 'bells', undefined, { ratio: 4, index: 0.8 })),
  theOtherkind: T('glass', S(n('C#4'), 'whole', 'fm', [0, 3, 1, 4, 2, 5, 0], [0.75, 0.75, 0.75, 0.75, 0.5, 0.5, 0.5], 90, 'swell', 'zap', ['cluster'], { ratio: 1.618, index: 2.2 })),
  zatannaZataraNemesis: T('chord', S(n('D5'), 'major', 'bell', [7, 6, 5, 4, 3, 2, 1, 0], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 80, 'harp', 'bells', ['sparkle', 'echo'])),
  johnConstantine: T('sigh', S(n('B3'), 'harmMinor', 'horn', [0, 2, 3, 2, 0, -2, 0], [0.75, 0.75, 0.75, 0.75, 0.5, 0.5, 0.5], 90, 'pulse', 'stab')),
  klarionNemesis: T('sigh', S(n('G4'), 'major', 'fm', [0, 2, 4, 2, 4, 5, 4, 2, 0], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 90, 'tick', 'bells', ['meow'], { ratio: 3.5, index: 1 })),
  lordSatanus: T('gong', S(n('E2'), 'octa', 'organ', [0, 4, 0, 4, 3, 0], [1, 1, 0.5, 0.5, 0.75, 0.75], 90, 'swell', 'gong', ['lowDouble', 'tremolo'])),
  merlin: T('chord', S(n('G3'), 'lydian', 'string', [0, 2, 4, 6, 9, 7, 4, 2, 0], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 90, 'harp', 'choir', ['double8'])),
  mordru: T('knell', S(n('B2'), 'locrian', 'horn', [0, 1, 0, 4, 3, 1, 0], [1, 0.5, 0.5, 0.75, 0.75, 0.5, 0.5], 90, 'organ', 'orch', ['third'])),
  neron: T('stab', S(n('E3'), 'octa', 'organ', [0, 4, 0, 4, 3, 7, 4], [0.75, 0.75, 0.5, 0.5, 0.75, 0.75, 0.5], 90, 'wobble', 'sting', ['tremolo', 'third'])),
  theLordsOfOrder: T('chord', S(n('E3'), 'fifths', 'organ', [0, 1, 2, 3, 4, 5, 4, 3], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1], 90, 'organ', 'bells', ['double8'])),
  upsideDownMan: T('sigh', S(n('E5'), 'major', 'bell', [0, -2, -4, -5, -7, -5, -4, -2, 0], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 90, 'wobble', 'zap', ['echo'])),
  xanadothLordOfChaos: T('gong', S(n('C#3'), 'chrom', 'fm', [0, 6, 1, 7, 2, 8, 3, 9, 4, 10, 5], [0.25, 0.5, 0.25, 0.75, 0.5, 0.25, 0.5, 0.25, 0.75, 0.25, 0.25], 90, 'swell', 'sting', ['cluster', 'swing'], { ratio: 2.7, index: 4 })),
}

// ---------------------------------------------------------------------------------------------------------------------
// The renderer

const LEAD_GAIN: Record<Lead, number> = { horn: 0.14, organ: 0.11, fm: 0.13, string: 0.11, bell: 0.13, theremin: 0.1, timp: 0.3 }
/** A bronze tam-tam without the noise burst Synth.gong would add. */
const TAM: [number, number][] = [[1, 1], [1.47, 0.85], [2.09, 0.7], [2.57, 0.55], [3.6, 0.4], [4.9, 0.3], [6.3, 0.2]]
const CLANG: [number, number][] = [[1, 1], [2.4, 0.7], [3.9, 0.5], [5.3, 0.3]]

const degMidi = (sp: MotifSpec, d: number): number => {
  const sc = MODES[sp.mode]
  const len = sc.length
  return sp.root + sc[((d % len) + len) % len] + 12 * Math.floor(d / len)
}
/** The root folded into a mid register, for hits and beds that must stay audible whatever the lead's register. */
const anchor = (root: number): number => { let r = root; while (r < 43) r += 12; while (r > 66) r -= 12; return r }

interface Note { d: number; at: number; dur: number; k: number }
const SHRINK = 0.88
function timeline(sp: MotifSpec, start: number): { notes: Note[]; end: number } {
  const beat = 60 / sp.tempo
  const shrink = !!sp.extra?.includes('shrink')
  const swing = !!sp.extra?.includes('swing')
  const notes: Note[] = []
  let t = start
  sp.motif.forEach((d, k) => {
    let dur = sp.rhythm[k % sp.rhythm.length] * beat
    if (shrink) dur *= Math.pow(SHRINK, k)
    notes.push({ d, at: t + (swing && k % 2 ? dur * 0.25 : 0), dur, k })
    t += dur
  })
  return { notes, end: t }
}
/** Seconds the motif itself lasts (without the hit's lead-in). */
export const motifSeconds = (sp: MotifSpec): number => timeline(sp, 0).end

function leadNote(s: Synth, sp: MotifSpec, f: number, prev: number | null, at: number, dur: number, g: number) {
  const t = sp.timbre ?? {}
  const gl = g * (t.gain ?? 1)
  switch (sp.lead) {
    case 'horn': s.horn(f, { at, dur: Math.min(dur * 1.15, 1.4), gain: gl, attack: 0.025 }); break
    case 'organ': s.organ([f], { at, dur: Math.min(dur * 1.1, 1.6), gain: gl, ...(sp.extra?.includes('tremolo') ? { tremolo: 0.5 } : {}) }); break
    case 'fm': s.fm(f, { at, ratio: t.ratio ?? 3.5, index: t.index ?? 1.5, dur: Math.min(Math.max(dur * 1.3, 0.25), 0.9), gain: gl }); break
    case 'string': s.string(f, { at, dur: Math.min(Math.max(dur * 1.5, 0.3), 1.0), gain: gl, bright: t.bright ?? 0.7 }); break
    case 'bell': s.bell(f, { at, dur: Math.min(Math.max(dur * 2.4, 0.5), 1.1), gain: gl }); break
    case 'theremin':
      s.tone({ freq: prev ?? f, to: f, type: 'sine', at, dur: dur * 1.05, attack: 0.07, gain: gl, vibrato: [f * 0.012, 5.5] })
      s.tone({ freq: (prev ?? f) * 2, to: f * 2, type: 'sine', at, dur: dur * 1.05, attack: 0.1, gain: gl * 0.18, vibrato: [f * 0.02, 5.5] })
      break
    case 'timp': s.timp(f, { at, dur: Math.min(Math.max(dur * 1.2, 0.4), 1), gain: gl }); break
  }
}

function layers(s: Synth, sp: MotifSpec, d: number, f: number, at: number, dur: number, g: number) {
  const ex = sp.extra
  if (!ex) return
  if (ex.includes('double8')) s.fm(f * 2, { at, ratio: 3.5, index: 1, dur: 0.4, gain: g * 0.4 })
  if (ex.includes('sparkle')) s.fm(f * 4, { at, ratio: 4, index: 1, dur: 0.35, gain: g * 0.3 })
  if (ex.includes('third')) s.tone({ freq: F(degMidi(sp, d + 2)), type: 'triangle', at, dur: Math.min(dur * 1.1, 1), gain: g * 0.45, attack: 0.03 })
  if (ex.includes('fifth')) s.tone({ freq: f * 1.5, type: 'triangle', at, dur: Math.min(dur * 1.1, 1), gain: g * 0.45, attack: 0.03 })
  if (ex.includes('echo')) s.string(f, { at: at + dur * 0.75, gain: g * 0.35, dur: 0.35, bright: 0.8 })
  if (ex.includes('lowDouble')) s.tone({ freq: f / 2, type: 'sine', at, dur: Math.min(dur * 1.1, 1.2), gain: g * 0.7, attack: 0.03 })
  if (ex.includes('clinks')) s.metal(f * 4, { at, dur: 0.18, gain: g * 0.35, partials: [[1, 1], [2.76, 0.6], [5.4, 0.3]] })
  if (ex.includes('bleeps')) s.fm(f * 2, { at: at + dur * 0.5, ratio: 1.41, index: 3, dur: 0.09, gain: g * 0.4 })
  if (ex.includes('vibrato')) s.tone({ freq: f, type: 'sine', at, dur: Math.min(dur * 1.1, 1), gain: g * 0.35, attack: 0.08, vibrato: [f * 0.015, 5.8] })
  if (ex.includes('chirps')) s.tone({ freq: f * 2, to: f * 3.2, type: 'sine', at, dur: 0.12, gain: g * 0.5, attack: 0.01 })
}

function hit(s: Synth, sp: MotifSpec, kind: Hit, at: number, g: number) {
  const a = anchor(sp.root)
  const chord = [F(a - 12), F(a - 12 + (MODES[sp.mode][2] ?? 4)), F(a - 12 + (MODES[sp.mode][4] ?? 7))]
  switch (kind) {
    case 'none': break
    case 'stab': chord.forEach(f => s.horn(f, { at, dur: 0.5, gain: g * 0.6, attack: 0.012 })); break
    case 'orch':
      chord.forEach(f => s.horn(f, { at, dur: 0.7, gain: g * 0.6, attack: 0.012 }))
      s.timp(F(a - 24), { at, gain: g * 1.2, dur: 0.9 })
      s.metal(F(a + 12), { at, dur: 1.1, gain: g * 0.45, partials: TAM })
      break
    case 'gong':
      s.metal(F(a - 12), { at, dur: 2.6, gain: g * 0.9, partials: TAM, attack: 0.01 })
      s.timp(F(a - 24), { at, gain: g * 1.1, dur: 0.8 })
      break
    case 'knell':
      s.bell(F(a), { at, dur: 2.2, gain: g * 1.3 })
      s.bell(F(a + 6), { at: at + 0.04, dur: 1.8, gain: g * 0.7 })
      s.metal(F(a - 12), { at, dur: 2, gain: g * 0.5, partials: TAM, attack: 0.01 })
      break
    case 'timp':
      s.timp(F(a - 24), { at, gain: g * 1.3 })
      s.timp(F(a - 17), { at: at + 0.12, gain: g * 1.0, dur: 0.7 })
      break
    case 'glass':
      ;[0, 7, 14].forEach((st, i) => s.fm(F(a + 12 + st), { at: at + i * 0.07, ratio: 1, index: 0.4, attack: 0.12, dur: 1.4, gain: g * 0.8, decayIndex: false }))
      break
    case 'clang':
      s.metal(F(a + 12), { at, dur: 1, gain: g * 1.1, partials: CLANG })
      s.drum({ at, gain: g * 0.9, freq: F(a - 12), skin: 'slap' })
      break
    case 'zap':
      s.swept({ at, from: 3200, to: 300, dur: 0.3, type: 'sawtooth', gain: g * 1.1, freq: F(a - 12) })
      s.bell(F(a + 24), { at: at + 0.2, dur: 0.8, gain: g * 0.6 })
      break
    case 'sting':
      s.horn(F(a - 12), { at, dur: 0.55, gain: g * 0.7, attack: 0.01 })
      s.horn(F(a - 6), { at, dur: 0.55, gain: g * 0.7, attack: 0.01 })
      s.drum({ at, gain: g * 0.6, freq: 140, skin: 'tek' })
      break
    case 'ring':
      s.swept({ at, from: 400, to: 2400, dur: 0.45, type: 'triangle', gain: g * 1.1, freq: F(a - 12), q: 7 })
      s.fm(F(a + 12), { at: at + 0.3, ratio: 2, index: 2, dur: 0.7, gain: g * 0.8, attack: 0.08 })
      break
    case 'screech':
      s.tone({ freq: 2200, to: 1500, type: 'sine', at, dur: 0.4, gain: g * 0.45, attack: 0.02, vibrato: [60, 11] })
      break
    case 'choir':
      s.pad([F(a), F(a + (MODES[sp.mode][2] ?? 4)), F(a + (MODES[sp.mode][4] ?? 7))], { at, dur: 1.2, attack: 0.25, bright: 0.25, gain: g * 0.9 })
      break
    case 'bells':
      ;[0, 4, 7].forEach((st, i) => s.fm(F(a + 24 + st), { at: at + i * 0.08, ratio: 3.5, index: 1.5, dur: 0.8, gain: g * 0.7 }))
      break
  }
}

function bed(s: Synth, sp: MotifSpec, start: number, end: number, g: number) {
  const dur = Math.max(0.5, end - start)
  const a = anchor(sp.root)
  const low = F(a - 12)
  const beat = 60 / sp.tempo
  const sc = MODES[sp.mode]
  const triad = [F(a - 12), F(a - 12 + (sc[2] ?? 4)), F(a - 12 + (sc[4] ?? 7))]
  switch (sp.bed) {
    case 'none': break
    case 'pad': s.pad(triad, { at: start, dur, attack: dur * 0.4, bright: 0.3, gain: g * 0.6 }); break
    case 'choir':
      s.pad(triad.map(f => f * 2), { at: start, dur, attack: Math.min(0.6, dur * 0.4), bright: 0.2, gain: g * 0.55 })
      s.tone({ freq: low * 4, type: 'sine', at: start, dur, attack: 0.5, gain: g * 0.18, vibrato: [low * 0.06, 5] })
      break
    case 'drone':
      s.tone({ freq: low, type: 'sine', at: start, dur, attack: 0.3, gain: g * 0.55, vibrato: [low * 0.004, 3] })
      s.tone({ freq: low * 1.5, type: 'sine', at: start, dur, attack: 0.4, gain: g * 0.25 })
      break
    case 'organ': s.organ([low, low * 1.5], { at: start, dur, attack: 0.2, gain: g * 0.6, tremolo: 0.5 }); break
    case 'harp':
      for (let t = start, i = 0; t < end; t += beat, i++) s.string([triad[0], triad[1], triad[2], triad[1]][i % 4] * 2, { at: t, gain: g * 0.45, dur: 0.7, bright: 0.45 })
      break
    case 'pulse':
      for (let t = start; t < end; t += beat) s.string(low, { at: t, gain: g * 0.55, dur: 0.4, bright: 0.5 })
      break
    case 'march':
      for (let t = start, i = 0; t < end; t += beat, i++) {
        if (i % 2 === 0) s.timp(low, { at: t, gain: g * 0.9, dur: 0.4 })
        else s.drum({ at: t, gain: g * 0.5, freq: 150, skin: 'tek' })
      }
      break
    case 'heart':
      for (let t = start; t < end; t += 1.1) {
        s.timp(low, { at: t, gain: g * 0.8, dur: 0.35 })
        s.timp(low * 1.12, { at: t + 0.26, gain: g * 0.55, dur: 0.3 })
      }
      break
    case 'tick':
      for (let t = start + beat / 2; t < end; t += beat) s.drum({ at: t, gain: g * 0.45, freq: 130, skin: 'tek' })
      break
    case 'shimmer':
      ;[0, 6].forEach((st, i) => s.tone({ freq: F(a + 12 + st), type: 'sine', at: start, dur, attack: 0.4, gain: g * 0.22, vibrato: [F(a + 12 + st) * 0.01, 4 + i] }))
      break
    case 'wobble':
      s.tone({ freq: low, type: 'sine', at: start, dur, attack: 0.3, gain: g * 0.55, vibrato: [low * 0.03, 0.7] })
      s.tone({ freq: low * 1.5, type: 'sine', at: start, dur, attack: 0.4, gain: g * 0.3, vibrato: [low * 0.03, 0.5], detune: 14 })
      break
    case 'swell': s.pad([low, low * 1.5], { at: start, dur: dur + 0.4, attack: dur * 0.7, bright: 0.2, gain: g * 0.8 }); break
    case 'waltz':
      for (let t = start, i = 0; t < end; t += beat, i++) {
        if (i % 3 === 0) s.string(low, { at: t, gain: g * 0.6, dur: 0.5, bright: 0.4 })
        else s.string(triad[1] * 2, { at: t, gain: g * 0.3, dur: 0.25, bright: 0.8 })
      }
      break
  }
}

function tail(s: Synth, sp: MotifSpec, kind: Tail, at: number, g: number) {
  const a = anchor(sp.root)
  const sc = MODES[sp.mode]
  switch (kind) {
    case 'none': break
    case 'gong': s.metal(F(a - 12), { at, dur: 2.4, gain: g, partials: TAM, attack: 0.01 }); s.timp(F(a - 24), { at, dur: 0.8, gain: g * 1.1 }); break
    case 'knell': s.bell(F(a), { at, dur: 2.2, gain: g * 1.2 }); break
    case 'chord': s.pad([F(a - 12), F(a - 12 + (sc[2] ?? 4)), F(a - 12 + (sc[4] ?? 7))], { at: at - 0.3, dur: 1.5, attack: 0.2, bright: 0.3, gain: g * 0.8 }); break
    case 'glass': [14, 7, 0].forEach((st, i) => s.fm(F(a + 12 + st), { at: at + i * 0.22, ratio: 1, index: 0.4, attack: 0.1, dur: 1.1, gain: g * 0.7, decayIndex: false })); break
    case 'sigh': s.tone({ freq: F(a), to: F(a - 5), type: 'sine', at, dur: 1.2, attack: 0.1, gain: g * 0.6, vibrato: [3, 5] }); break
    case 'stab': [F(a - 12), F(a - 12 + (sc[2] ?? 4)), F(a - 12 + (sc[4] ?? 7))].forEach(f => s.horn(f, { at, dur: 0.6, gain: g * 0.6, attack: 0.012 })); break
    case 'bells': [12, 7, 0].forEach((st, i) => s.fm(F(a + 24 + st), { at: at + i * 0.18, ratio: 3.5, index: 1.5, dur: 1, gain: g * 0.6 })); break
  }
}

/** Plays a spec: hit, then the motif over its bed, then (for a villain) the tail and any flourish after it. */
export function renderSpec(s: Synth, sp: MotifSpec, villain: boolean, o: CueOpts = {}) {
  const g = o.gain ?? 1
  const start = villain ? 0.5 : sp.hit === 'none' ? 0.04 : 0.18
  const { notes, end } = timeline(sp, start)
  hit(s, sp, sp.hit, 0, g * (villain ? 1 : 0.75))
  bed(s, sp, start, end, g)
  let prev: number | null = null
  for (const nt of notes) {
    if (nt.d >= REST) continue
    const f = F(degMidi(sp, nt.d))
    const gn = (LEAD_GAIN[sp.lead] ?? 0.12) * g * (sp.extra?.includes('shrink') ? Math.pow(0.9, nt.k) : 1)
    leadNote(s, sp, f, prev, nt.at, nt.dur, gn)
    layers(s, sp, nt.d, f, nt.at, nt.dur, gn)
    prev = f
  }
  const ex = sp.extra
  const last = notes.length ? F(degMidi(sp, notes[notes.length - 1].d)) : F(sp.root)
  let after = end
  if (ex?.includes('cluster')) {
    ;[0, 1, 6].forEach(st => s.fm(last * Math.pow(2, st / 12), { at: end, ratio: 1, index: 0.8, attack: 0.05, dur: 0.9, gain: 0.07 * g, decayIndex: false }))
  }
  if (ex?.includes('haha')) {
    ;[1, 0.94, 0.89, 0.84, 0.79, 0.75].forEach((r, i) => s.fm(last * r * 2, { at: end + i * 0.11, ratio: 1.5, index: 3, dur: 0.09, gain: 0.14 * g }))
    after = end + 0.66
  }
  if (ex?.includes('meow')) {
    s.tone({ freq: 700, to: 1000, type: 'sine', at: end, dur: 0.22, attack: 0.03, gain: 0.12 * g, vibrato: [25, 9] })
    s.tone({ freq: 1000, to: 560, type: 'sine', at: end + 0.2, dur: 0.4, attack: 0.02, gain: 0.12 * g, vibrato: [25, 9] })
    after = end + 0.55
  }
  if (villain && 'tail' in sp) tail(s, sp, (sp as ThemeSpec).tail, after, g)
}

const heroCueFn = (sp: MotifSpec): CueFn => (s, o) => renderSpec(s, sp, false, o)
const villainCueFn = (sp: ThemeSpec): CueFn => (s, o) => renderSpec(s, sp, true, o)

// ---------------------------------------------------------------------------------------------------------------------
// The corps rings (about 1 s each)

const tn = (s: Synth, midi: number, o: Omit<ToneOpts, 'freq'>) => s.tone({ ...o, freq: F(midi) })

const RINGS: Record<string, CueFn> = {
  green: s => {
    s.swept({ from: 300, to: 1800, dur: 0.4, type: 'triangle', gain: 0.16, freq: F(n('G2')), q: 7 })
    ;[n('G4'), n('B4'), n('D5')].forEach((m, i) => s.fm(F(m), { at: 0.1 + i * 0.03, ratio: 1, index: 2, attack: 0.25, dur: 0.9, gain: 0.1, decayIndex: false }))
    s.horn(F(n('G3')), { at: 0.15, dur: 0.9, gain: 0.14, attack: 0.15 })
  },
  yellow: s => {
    ;[n('C5'), n('F#5')].forEach((m, i) => tn(s, m, { type: 'sine', dur: 1.0, attack: 0.15, gain: 0.12, vibrato: [F(m) * 0.012, 5 + i * 1.3] }))
    ;[n('C6'), n('F#6')].forEach((m, i) => s.fm(F(m), { at: 0.2 + i * 0.12, ratio: 1.414, index: 1.5, dur: 0.8, gain: 0.07 }))
  },
  red: s => {
    s.horn(F(n('D2')), { dur: 0.95, gain: 0.2, attack: 0.04 })
    s.horn(F(n('D2')) * 1.06, { dur: 0.95, gain: 0.16, attack: 0.04 })
    for (let i = 0; i < 8; i++) s.drum({ at: 0.18 + i * 0.065, freq: 150 + (i % 2) * 40, gain: 0.3, skin: 'tek' })
  },
  blue: s => {
    ;[n('E6'), n('G#6'), n('B6'), n('D#7')].forEach((m, i) => s.fm(F(m), { at: i * 0.07, ratio: 3.5, index: 1.2, dur: 1.0, gain: 0.1 }))
  },
  violet: s => {
    s.pad([n('F3'), n('A3'), n('C4'), n('E4'), n('G4')].map(F), { dur: 1.1, attack: 0.3, bright: 0.3, gain: 0.16 })
    tn(s, n('F5'), { type: 'sine', dur: 0.9, attack: 0.2, gain: 0.07, vibrato: [3, 5] })
  },
  orange: s => {
    for (let i = 0; i < 8; i++) s.fm(F(n('C5') + i), { at: i * 0.08, ratio: 3.5, index: 1.5, dur: 0.4, gain: 0.12 })
    s.fm(F(n('C6') + 4), { at: 0.66, ratio: 3.5, index: 1.5, dur: 0.6, gain: 0.12 })
  },
  indigo: s => {
    ;[n('C4'), n('D4'), n('E4'), n('F#4'), n('G4')].forEach((m, i) => tn(s, m, { type: 'sine', at: i * 0.13, dur: 0.55, attack: 0.05, gain: 0.1, vibrato: [F(m) * 0.006, 5] }))
  },
  black: s => {
    ;[n('C2'), n('Db2')].forEach(m => tn(s, m, { type: 'sine', dur: 1.1, attack: 0.05, gain: 0.2 }))
    s.bell(F(n('C3')), { at: 0.1, dur: 1.6, gain: 0.2 })
    s.timp(F(n('C2')), { gain: 0.25, dur: 0.8 })
  },
  white: s => {
    s.pad([F(n('C4')), F(n('C5'))], { dur: 1.1, attack: 0.2, bright: 0.6, gain: 0.14 })
    tn(s, n('C6'), { type: 'sine', dur: 0.9, attack: 0.1, gain: 0.07 })
    ;[n('C6'), n('G6'), n('C7')].forEach((m, i) => s.fm(F(m), { at: 0.15 + i * 0.1, ratio: 3.5, index: 1, dur: 0.9, gain: 0.09 }))
  },
}

// ---------------------------------------------------------------------------------------------------------------------
// The opening scores (about 3 s) and the set stingers (about 1 s)

const SCORES: Record<string, CueFn> = {
  // Bb Lydian comic title card: timpani roll, brass fanfare, glockenspiel sparkle, a held chord.
  'gameStart:base': s => {
    for (let i = 0; i < 8; i++) s.timp(F(n('Bb2')), { at: i * 0.07, gain: 0.12 + i * 0.03, dur: 0.3 })
    ;[[0, 'Bb3'], [0.5, 'F4'], [0.9, 'Bb4'], [1.3, 'A4'], [1.7, 'D5']].forEach(([t, nm]) => s.horn(F(n(nm as string)), { at: t as number, dur: 0.6, gain: 0.15, attack: 0.02 }))
    ;['Bb5', 'D6', 'F6', 'A6', 'Bb6'].forEach((nm, i) => s.fm(F(n(nm)), { at: 0.55 + i * 0.12, ratio: 3.5, index: 1.5, dur: 0.6, gain: 0.1 }))
    ;['Bb3', 'D4', 'F4', 'A4'].forEach(nm => s.horn(F(n(nm)), { at: 2.1, dur: 1.2, gain: 0.1, attack: 0.04 }))
    s.timp(F(n('Bb2')), { at: 2.1, gain: 0.4, dur: 1.2 })
    s.bell(F(n('Bb5')), { at: 2.15, dur: 1.5, gain: 0.12 })
  },
  // Blackest Night: a knell, the tritone, a rising choir.
  'gameStart:bn': s => {
    s.bell(F(n('C3')), { dur: 2.4, gain: 0.22 })
    s.bell(F(n('F#3')), { at: 0.9, dur: 2.2, gain: 0.2 })
    s.bell(F(n('C3')), { at: 1.8, dur: 2.2, gain: 0.22 })
    s.metal(F(n('C2')), { dur: 2.6, gain: 0.14, partials: TAM, attack: 0.01 })
    s.pad([F(n('C4')), F(n('Db4')), F(n('G4'))], { at: 0.4, dur: 2.6, attack: 1.2, bright: 0.2, gain: 0.16 })
    s.pad([F(n('C5')), F(n('Eb5')), F(n('Gb5'))], { at: 1.6, dur: 1.6, attack: 0.9, bright: 0.2, gain: 0.1 })
  },
  // Justice League Dark: an organ chord under a whole-tone celesta run.
  'gameStart:jld': s => {
    s.organ([F(n('E2')), F(n('B2')), F(n('E3'))], { dur: 3.2, attack: 0.4, gain: 0.14, tremolo: 0.5 })
    ;[0, 2, 4, 6, 8, 10, 12, 14, 12, 10].forEach((st, i) => s.fm(F(n('E5') + st), { at: 0.3 + i * 0.2, ratio: 4, index: 1.2, dur: 0.8, gain: 0.1 }))
    s.bell(F(n('E5')), { at: 2.4, dur: 1.2, gain: 0.1 })
  },
  // War of Light: the nine corps' chords in turn, then the green oath.
  'gameStart:wol': s => {
    const chords: string[][] = [['G3', 'B3', 'D4'], ['C3', 'F#3', 'C4'], ['D3', 'D#3', 'A3'], ['E5', 'G#5', 'B5'], ['F3', 'A3', 'C4'], ['C5', 'Db5', 'E5'], ['C4', 'D4', 'F#4'], ['C2', 'Db2', 'G2'], ['C4', 'C5', 'G5']]
    chords.forEach((c, i) => c.forEach(nm => s.fm(F(n(nm)), { at: i * 0.19, ratio: 1, index: 1.4, attack: 0.04, dur: 0.5, gain: 0.07 })))
    s.swept({ at: 1.75, from: 300, to: 2000, dur: 0.4, type: 'triangle', gain: 0.14, freq: F(n('G2')), q: 7 })
    ;[[2.15, 'G3'], [2.5, 'B3'], [2.85, 'D4']].forEach(([t, nm]) => s.horn(F(n(nm as string)), { at: t as number, dur: 0.9, gain: 0.14, attack: 0.03 }))
    ;['G3', 'D4', 'G4', 'B4'].forEach(nm => s.horn(F(n(nm)), { at: 3.2, dur: 1, gain: 0.1, attack: 0.04 }))
    s.fm(F(n('G5')), { at: 3.2, ratio: 3.5, index: 1.5, dur: 1, gain: 0.1 })
  },
  'set:base': s => {
    ;[['Bb3', 0], ['F4', 0.15], ['Bb4', 0.3]].forEach(([nm, t]) => s.horn(F(n(nm as string)), { at: t as number, dur: 0.5, gain: 0.14, attack: 0.02 }))
    ;['D6', 'F6', 'Bb6'].forEach((nm, i) => s.fm(F(n(nm)), { at: 0.3 + i * 0.1, ratio: 3.5, index: 1.5, dur: 0.6, gain: 0.1 }))
  },
  'set:bn': s => {
    s.bell(F(n('C3')), { dur: 1.6, gain: 0.2 })
    s.bell(F(n('F#3')), { at: 0.3, dur: 1.3, gain: 0.14 })
    s.metal(F(n('C2')), { dur: 1.5, gain: 0.1, partials: TAM, attack: 0.01 })
  },
  'set:jld': s => {
    ;[0, 2, 4, 6, 8, 10].forEach((st, i) => s.fm(F(n('E5') + st), { at: i * 0.11, ratio: 4, index: 1.2, dur: 0.7, gain: 0.1 }))
    s.organ([F(n('E3')), F(n('G#3'))], { at: 0.1, dur: 1, attack: 0.2, gain: 0.08 })
  },
  'set:wol': s => {
    s.swept({ from: 300, to: 1800, dur: 0.35, type: 'triangle', gain: 0.15, freq: F(n('G2')), q: 7 })
    ;[n('G4'), n('B4'), n('D5')].forEach((m, i) => s.fm(F(m), { at: 0.1 + i * 0.03, ratio: 1, index: 2, attack: 0.2, dur: 0.8, gain: 0.09, decayIndex: false }))
    s.horn(F(n('G3')), { at: 0.15, dur: 0.8, gain: 0.12, attack: 0.12 })
    ;[n('G5'), n('D6'), n('G6')].forEach((m, i) => s.fm(F(m), { at: 0.45 + i * 0.1, ratio: 3.5, index: 1.2, dur: 0.6, gain: 0.08 }))
  },
}

export const DC_THEME_CUES: Record<string, CueFn> = {
  ...Object.fromEntries(Object.entries(DC_HERO_MOTIFS).map(([id, sp]) => [heroCue(id), heroCueFn(sp)])),
  ...Object.fromEntries(Object.entries(DC_VILLAIN_THEMES).map(([id, sp]) => [villainCue(id), villainCueFn(sp)])),
  ...Object.fromEntries(Object.entries(RINGS).map(([c, fn]) => [ringCue(c), fn])),
  ...SCORES,
}
