// The Duel's cinematic scores, composed on the recorded instruments (the same bank as the music, see duelMusic.ts). The
// first set was all synthesized and leaned on noise (rain, surf, wind, rowing strokes) whether or not it fit the scene.
// These have no noise at all: every scene is its own small piece of orchestration on the Nile's scale (D Phrygian
// dominant), and what each one is made of follows what the screen shows (a fanfare for a victory, a dirge of low horn and
// cellos for a loss, glass and bells for science, a timpani roll for thunder, a long horn for a lighthouse).
//
// Each function writes one scene of about six seconds; the synthesized stand-in plays until an instrument has decoded.

import type { Synth } from '../synth'
import { chordOf, line, note } from '../sampler'
import { WOL } from './duelMusic'
import { drums, rnd } from './duelKit'

const SCALE = [0, 1, 4, 5, 7, 8, 10]
/** Scale degree i as MIDI: 0 is D4 (62), 7 is D5, -7 is D3, -14 is D2. */
const dm = (i: number) => 62 + SCALE[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7)

interface O { dur?: number; vel?: number; pan?: number; attack?: number; release?: number; wet?: number }

/** A held chord of one instrument, swelling in and fading out. */
const hold = (s: Synth, inst: string, degs: number[], at: number, dur: number, gain: number, o: O = {}) =>
  chordOf(s, WOL, inst, degs.map(dm), { at, dur, attack: Math.min(2.2, dur * 0.4), release: Math.min(2.4, dur * 0.4), vel: 0.5, gain, spread: 0.5, ...o })
/** One note. */
const one = (s: Synth, inst: string, d: number, at: number, gain: number, o: O = {}) =>
  note(s, WOL, inst, dm(d), { at, vel: 0.6, gain, ...o })
/** A sung phrase: [degree, beats] with a pace in seconds per beat. */
const tune = (s: Synth, inst: string, notes: [number | null, number][], at: number, step: number, gain: number, o: O = {}) =>
  line(s, WOL, inst, notes.map(([d, b]) => [d === null ? null : dm(d), b] as [number | null, number]), { at, step, vel: 0.62, gain, attack: 0.07, release: 0.5, ...o })
/** Single notes struck one after another (harp, bells, pizzicato). */
const run = (s: Synth, inst: string, degs: number[], at: number, step: number, gain: number, o: O = {}) =>
  degs.forEach((d, i) => note(s, WOL, inst, dm(d), { at: at + i * step + rnd(0, 0.02), vel: rnd(0.45, 0.62), gain, pan: -0.4 + (i / Math.max(1, degs.length - 1)) * 0.8, ...o }))
/** A timpani strike on a degree (low: -14 is D2, -7 is D3). */
const timp = (s: Synth, d: number, at: number, gain = 0.34, vel = 0.7) => note(s, WOL, 'timp', dm(d), { at, vel, gain })
const roll = (s: Synth, d: number, at: number, dur: number, gain = 0.2) => note(s, WOL, 'timpRoll', dm(d), { at, dur, attack: dur * 0.6, release: 0.6, vel: 0.6, gain })

// Levels, set by ear against the music (docs/audio.md).
const G = { cello: 0.2, viola: 0.16, violin: 0.15, horn: 0.2, flute: 0.6, clar: 0.65, harp: 0.24, pizz: 0.22, glock: 0.2, glass: 0.2, vibes: 0.2, chimes: 0.28, ah: 0.3, oo: 0.3 }

export const SCENES: Record<string, (s: Synth) => void> = {
  // ── the moments ──────────────────────────────────────────────────────────────────────────────────
  // Age I: dawn on the Nile, the first courses of a pyramid. A drone wakes, a flute climbs, the harp lifts the sun.
  ageDawn: s => {
    hold(s, 'cellos', [-14, -7], 0, 6, G.cello, { vel: 0.45 })
    hold(s, 'violas', [-7, -3, 0], 0.4, 5.4, G.viola)
    tune(s, 'flute', [[4, 1], [7, 0.8], [9, 0.8], [11, 2.4]], 0.9, 0.5, G.flute, { pan: 0.2 })
    run(s, 'harp', [0, 4, 7, 9, 11, 14], 2.4, 0.3, G.harp)
    timp(s, -14, 0.1, 0.2, 0.5); timp(s, -14, 3.4, 0.22, 0.5)
    hold(s, 'choirOo', [0, 4, 7], 2.6, 3.4, G.oo * 0.8)
    run(s, 'chimes', [14, 18], 4.2, 0.4, G.chimes)
  },
  // Age II: a bright harbour at noon. A quick clarinet tune over pizzicato and a light frame drum, then a horn call.
  ageDay: s => {
    drums(s, 'D.tt.D.tD.t.tD.', 0, 0.2, 0.16, 95)
    run(s, 'pizz', [-7, -3, 0, -3, -7, -3, 0, 4], 0, 0.4, G.pizz)
    tune(s, 'clarinet', [[0, 0.5], [1, 0.5], [4, 1], [5, 0.5], [4, 0.5], [1, 1], [4, 1], [5, 1], [7, 2]], 0.3, 0.26, G.clar, { pan: -0.2 })
    hold(s, 'violas', [0, 4, 7], 0, 4.4, G.viola * 0.8)
    run(s, 'harp', [7, 9, 11, 14, 11, 9, 7], 3, 0.18, G.harp)
    one(s, 'horn', -7, 3.6, G.horn, { dur: 2, attack: 0.15 })
    run(s, 'glock', [14, 11], 4.2, 0.35, G.glock)
  },
  // Age III: a great city at dusk. A warm choir, a falling violin line, lanterns as soft bells.
  ageDusk: s => {
    hold(s, 'choirOo', [0, 4, 7], 0, 6, G.oo)
    hold(s, 'cellos', [-14, -7], 0, 6.4, G.cello, { vel: 0.45 })
    tune(s, 'violins', [[11, 1.4], [9, 0.8], [7, 1.2], [4, 1.8]], 0.5, 0.6, G.violin * 1.1, { pan: 0.15 })
    run(s, 'glock', [14, 16, 18, 16, 14, 11, 14, 18], 1.4, 0.5, G.glock * 0.8)
    run(s, 'chimes', [18, 21], 4.6, 0.7, G.chimes * 0.8)
    one(s, 'flute', 7, 3.4, G.flute * 0.8, { dur: 2.4, attack: 0.3, release: 1.4 })
  },
  // war won: the wall is down. A timpani roll breaks into a horn fanfare and a full choir, banners and bells over it.
  warWin: s => {
    roll(s, -14, 0, 0.9, 0.22); timp(s, -14, 0.9, 0.42, 0.9)
    one(s, 'horn', 0, 0.9, G.horn, { dur: 1.1 }); one(s, 'horn', 4, 1.5, G.horn, { dur: 1.1 }); one(s, 'horn', 7, 2.1, G.horn * 1.1, { dur: 2.6, release: 1.6 })
    hold(s, 'violins', [4, 7, 11], 1.2, 4.4, G.violin, { vel: 0.7 })
    hold(s, 'cellos', [-14, -7], 0.9, 5, G.cello, { vel: 0.7 })
    hold(s, 'choirAh', [0, 4, 7, 11], 2.1, 4, G.ah, { vel: 0.6 })
    drums(s, 'D.DDD.D.', 1.1, 0.14, 0.26, 80)
    run(s, 'glock', [14, 11, 14, 18], 3, 0.18, G.glock); run(s, 'chimes', [21, 18], 4.2, 0.4, G.chimes)
  },
  // war lost: the wall burns. A low horn and slow timpani, cellos and violas sinking a half step, one toll.
  warLose: s => {
    one(s, 'horn', -14, 0, G.horn * 1.1, { dur: 3, attack: 0.5, release: 1.6, vel: 0.5 })
    timp(s, -14, 0.1, 0.4, 0.8); timp(s, -14, 1.5, 0.3, 0.6); timp(s, -13, 3.2, 0.4, 0.8)
    hold(s, 'cellos', [-14, -13, -10], 0.3, 5.6, G.cello, { vel: 0.55 })
    hold(s, 'violas', [-7, -6, -3], 1, 5, G.viola, { vel: 0.5 })
    tune(s, 'clarinet', [[4, 1.4], [1, 1.4], [0, 1.4], [-3, 2.4]], 1.4, 0.55, G.clar * 0.8, { pan: -0.2 })
    hold(s, 'choirOo', [-7, -6, -3], 2.6, 3.4, G.oo * 0.7)
    one(s, 'chimes', 7, 3.2, G.chimes * 0.9, { vel: 0.5 })
  },
  // science won: an observatory. Bowed vibes and glass bloom into a bright choir, the harp counts the stars.
  sciWin: s => {
    hold(s, 'vibesBowed', [0, 4, 9], 0, 6, G.vibes)
    hold(s, 'choirAh', [0, 4, 9, 11], 0.6, 5.2, G.ah * 0.8)
    run(s, 'glock', [14, 16, 18, 21, 18, 16], 0.5, 0.45, G.glock)
    run(s, 'harp', [0, 2, 4, 7, 9, 11, 14, 16], 0.2, 0.14, G.harp)
    hold(s, 'glass', [11, 14], 2.4, 3.6, G.glass * 0.8)
    one(s, 'flute', 14, 3.4, G.flute * 0.8, { dur: 2.4, attack: 0.25, release: 1.4 })
    one(s, 'chimes', 21, 3.4, G.chimes)
  },
  // science lost: the rival's cold light in the library. Low glass, a descending clarinet, bells far away.
  sciLose: s => {
    hold(s, 'cellos', [-14, -7], 0, 6.4, G.cello, { vel: 0.4 })
    hold(s, 'glass', [-7, -6], 0.4, 5.6, G.glass * 0.9)
    tune(s, 'clarinet', [[11, 1.2], [9, 1.2], [7, 1.2], [4, 2.4]], 1, 0.6, G.clar * 0.8, { pan: -0.3 })
    run(s, 'vibesBowed', [14, 16, 14, 18], 0.8, 1.1, G.vibes * 0.7)
    run(s, 'glock', [18, 16, 14, 12], 2, 0.9, G.glock * 0.7)
  },
  // civilian win: a thriving city crowned. Horns, then the harp and a full, warm choir under a violin line.
  civWin: s => {
    one(s, 'horn', 0, 0, G.horn, { dur: 1.2 }); one(s, 'horn', 7, 0.6, G.horn * 1.1, { dur: 3, release: 1.6 })
    run(s, 'harp', [0, 4, 7, 11, 14, 11, 7], 0.3, 0.16, G.harp)
    hold(s, 'choirAh', [0, 4, 7, 11], 0.8, 5.2, G.ah)
    tune(s, 'violins', [[7, 1.2], [9, 0.8], [11, 1.4], [14, 2.6]], 1, 0.5, G.violin, { pan: 0.2 })
    hold(s, 'cellos', [-14, -7], 0.5, 5.8, G.cello)
    timp(s, -14, 0.1, 0.3, 0.7)
    run(s, 'glock', [14, 18, 21], 2.4, 0.28, G.glock); run(s, 'chimes', [21, 25], 4, 0.5, G.chimes)
  },
  // civilian loss: the rival's silver wreath. Slow, plain, and sad: violas and cello, a flute that falls and does not rise.
  civLose: s => {
    hold(s, 'cellos', [-14, -7], 0, 6.5, G.cello, { vel: 0.45 })
    hold(s, 'violas', [-3, 0, 4], 0.3, 6, G.viola * 0.9)
    tune(s, 'clarinet', [[7, 1.4], [5, 1.4], [4, 1.4], [0, 2.6]], 0.6, 0.6, G.clar * 0.85, { pan: -0.2 })
    tune(s, 'flute', [[11, 1.4], [9, 1.4], [7, 2.8]], 3.4, 0.55, G.flute * 0.7, { pan: 0.3 })
    hold(s, 'choirOo', [0, 4], 1.6, 4.6, G.oo * 0.6)
    run(s, 'harp', [4, 0], 5, 0.7, G.harp * 0.8)
  },
  // a science pair: aurora over a frozen lake, two quills meet. Two glass notes a hair apart, then stars.
  pairSting: s => {
    hold(s, 'choirOo', [4, 9, 11], 0, 5, G.oo * 0.9)
    one(s, 'vibesBowed', 7, 0.5, G.vibes, { dur: 2, pan: -0.6 }); one(s, 'vibesBowed', 7, 0.9, G.vibes, { dur: 2, pan: 0.6 })
    one(s, 'glock', 14, 1.2, G.glock * 1.2)
    run(s, 'glock', [16, 18, 21, 18, 16, 14, 18], 1.6, 0.22, G.glock * 0.8)
    run(s, 'harp', [4, 7, 9, 11], 1.4, 0.16, G.harp)
    hold(s, 'glass', [7, 11], 1.5, 3.5, G.glass * 0.7)
  },
  // a progress token: a mason's yard, an arch closing on its keystone. Pizzicato builds, then a timpani hit and the choir.
  tokenSting: s => {
    run(s, 'pizz', [-7, -3, 0, 4, 7, 4, 7, 9], 0, 0.28, G.pizz)
    run(s, 'harp', [0, 2, 4], 1.2, 0.5, G.harp)
    timp(s, -14, 2.9, 0.4, 0.9)
    one(s, 'horn', 0, 2.9, G.horn, { dur: 1.6, release: 1.4 })
    hold(s, 'choirAh', [0, 4, 7], 3, 3, G.ah * 0.9)
    one(s, 'chimes', 14, 3, G.chimes * 1.1); one(s, 'glock', 18, 3.3, G.glock)
  },
  // another turn: the hourglass runs. A ticking glock over the harp climbing, a flute raising a question.
  again: s => {
    for (let i = 0; i < 8; i++) one(s, 'pizz', i % 2 ? -3 : -7, 0.2 + i * 0.3, G.pizz * 0.8)
    run(s, 'harp', [0, 2, 4, 7, 9, 11, 14], 0.4, 0.3, G.harp)
    hold(s, 'violas', [0, 4, 7], 0, 4.4, G.viola * 0.8)
    one(s, 'glock', 14, 2.7, G.glock * 1.1)
    tune(s, 'flute', [[7, 0.6], [9, 0.6], [11, 1.6]], 2.7, 0.5, G.flute * 0.85)
    hold(s, 'cellos', [-14], 0, 4.8, G.cello * 0.9, { vel: 0.4 })
  },
  // coins lost: a fortress gives up its chests. Two heavy hits and a low horn, then coins falling down the scale.
  coinLoss: s => {
    timp(s, -14, 0, 0.42, 0.9); timp(s, -14, 0.5, 0.42, 0.9)
    one(s, 'horn', -13, 0.2, G.horn, { dur: 1.6, vel: 0.6 })
    hold(s, 'cellos', [-14, -13], 0.2, 3.4, G.cello, { vel: 0.6 })
    run(s, 'pizz', [11, 9, 7, 5, 4, 1, 0], 0.9, 0.2, G.pizz, { vel: 0.5 })
    run(s, 'glock', [18, 16, 14, 11, 9, 7], 1, 0.3, G.glock * 0.7)
    tune(s, 'clarinet', [[4, 1], [1, 1], [0, 2]], 3.1, 0.5, G.clar * 0.8)
  },
  // the eighth Wonder is lost: seven stand and the eighth site crumbles. Deep tolling, seven bells falling, one low drone.
  eighth: s => {
    timp(s, -14, 0, 0.5, 0.9); timp(s, -14, 3.4, 0.4, 0.7)
    hold(s, 'cellos', [-14, -12], 0, 6, G.cello, { vel: 0.5 })
    one(s, 'horn', -14, 0.1, G.horn * 1.1, { dur: 4, attack: 0.6, release: 2, vel: 0.5 })
    run(s, 'vibesBowed', [11, 9, 7, 5, 4, 1, 0], 0.6, 0.5, G.vibes * 0.8)
    run(s, 'chimes', [14, 11, 9, 7, 4, 1, 0], 0.7, 0.4, G.chimes * 0.8)
    hold(s, 'choirOo', [-7, -5], 2.6, 3.6, G.oo * 0.7)
  },

  // ── the Wonders ─────────────────────────────────────────────────────────────────────────────────
  // Pyramids, desert dusk: monumental. Deep horn and cellos, five slow stone strikes, a grave clarinet, a harp climbing the face.
  'wonder:pyramids': s => {
    hold(s, 'cellos', [-14, -7], 0, 6.4, G.cello * 1.1, { vel: 0.5 })
    one(s, 'horn', -14, 0.2, G.horn, { dur: 4, attack: 0.5, release: 2, vel: 0.55 })
    for (let i = 0; i < 5; i++) timp(s, -14, 0.3 + i * 0.55, 0.26 + i * 0.04, 0.6 + i * 0.07)
    tune(s, 'clarinet', [[7, 1], [9, 0.6], [11, 1.8]], 3, 0.5, G.clar * 0.85)
    run(s, 'harp', [0, 4, 7, 9, 11, 14, 16, 18, 21], 3.2, 0.12, G.harp)
    hold(s, 'violas', [-7, -3, 0], 1.4, 5, G.viola)
  },
  // Temple of Artemis, Ephesus at dawn: doves, white marble. Flutes flutter, a harp and bright choir, a high violin.
  'wonder:artemis': s => {
    hold(s, 'choirOo', [4, 7, 11], 0, 6, G.oo)
    for (let i = 0; i < 6; i++) one(s, 'flute', 14 + (i % 3), 0.4 + i * 0.7, G.flute * 0.55, { dur: 0.6, attack: 0.05, release: 0.35, pan: Math.sin(i) * 0.8 })
    run(s, 'harp', [7, 9, 11, 14, 11, 9], 0.6, 0.35, G.harp)
    tune(s, 'violins', [[14, 2], [16, 1.2], [14, 2.4]], 1.6, 0.5, G.violin * 0.9, { pan: 0.2 })
    run(s, 'glock', [18, 21, 18], 3.2, 0.4, G.glock * 0.8); run(s, 'chimes', [21], 2.5, 0.4, G.chimes * 0.8)
    hold(s, 'cellos', [-14], 0, 5.6, G.cello * 0.8, { vel: 0.4 })
  },
  // Hanging Gardens, Babylon at noon: terraces, falling water. Harp cascades and glock drops, flutes between, a warm choir.
  'wonder:gardens': s => {
    run(s, 'harp', [4, 7, 9, 11, 9, 7, 4, 7, 11, 14], 0.3, 0.22, G.harp)
    run(s, 'glock', [14, 11, 16, 9, 14, 18, 11, 16], 0.6, 0.55, G.glock * 0.7)
    tune(s, 'flute', [[11, 1], [14, 1.6]], 1.5, 0.55, G.flute * 0.8, { pan: 0.3 })
    tune(s, 'flute', [[9, 1], [11, 1.6]], 3.5, 0.55, G.flute * 0.8, { pan: -0.3 })
    hold(s, 'choirOo', [4, 9], 1, 5, G.oo * 0.7)
    hold(s, 'violas', [0, 4, 7], 0, 5.6, G.viola * 0.8)
    hold(s, 'cellos', [-14], 0, 5.8, G.cello * 0.7, { vel: 0.4 })
  },
  // Great Library, Alexandria by night: moon, owls, scrolls spiralling up. Muted pizzicato climbing, bowed glass, a lone clarinet.
  'wonder:library': s => {
    hold(s, 'cellos', [-14, -7], 0, 6.2, G.cello, { vel: 0.4 })
    hold(s, 'glass', [0, 5, 7], 0.4, 5.6, G.glass * 0.8)
    run(s, 'pizz', [0, 2, 4, 5, 7, 9, 11, 12, 14, 16], 1.2, 0.2, G.pizz * 0.9)
    tune(s, 'clarinet', [[4, 1.2], [5, 1], [4, 1], [1, 2.2]], 0.5, 0.55, G.clar * 0.7, { pan: -0.3 })
    run(s, 'harp', [0, 2, 4, 5, 7, 9], 1.2, 0.2, G.harp * 0.8)
    one(s, 'chimes', 21, 3.6, G.chimes); run(s, 'glock', [18, 21], 4, 0.5, G.glock * 0.8)
  },
  // Colossus, Rhodes at stormy sunrise: a bronze giant. Horn and bronze-deep timpani, a rising brass phrase, a long roll like surf and thunder.
  'wonder:colossus': s => {
    roll(s, -14, 0, 2.6, 0.2)
    timp(s, -14, 0.2, 0.5, 0.95); timp(s, -10, 1, 0.4, 0.8)
    one(s, 'horn', -14, 0.3, G.horn * 1.1, { dur: 3, attack: 0.3, release: 1.6 })
    one(s, 'horn', -10, 1.2, G.horn, { dur: 2.2, release: 1.4 })
    hold(s, 'cellos', [-14, -7], 0, 6, G.cello, { vel: 0.6 })
    tune(s, 'horn', [[0, 0.8], [4, 0.8], [7, 1.6]], 3.2, 0.55, G.horn * 1.1)
    hold(s, 'choirAh', [0, 4, 7], 3.2, 3.2, G.ah * 0.8)
    hold(s, 'violins', [4, 7, 11], 3.2, 3, G.violin * 0.9)
  },
  // Great Lighthouse, Pharos in a night storm: a beam through clouds. One long horn beacon, a bell tolling the same note, a distant timpani roll for the thunder.
  'wonder:lighthouse': s => {
    one(s, 'horn', -7, 0.4, G.horn * 1.1, { dur: 2.8, attack: 0.4, release: 1.8, vel: 0.6 })
    one(s, 'horn', -7, 3.6, G.horn, { dur: 2, attack: 0.4, release: 1.6, vel: 0.55 })
    for (let i = 0; i < 5; i++) one(s, 'chimes', 7, 1.2 + i * 1.1, G.chimes * 0.9, { pan: -0.4 + i * 0.2 })
    roll(s, -14, 0.8, 2.2, 0.2); timp(s, -14, 0.8, 0.4, 0.9)
    roll(s, -14, 4, 2, 0.18); timp(s, -14, 4, 0.34, 0.8)
    hold(s, 'cellos', [-14, -7], 0, 6.4, G.cello, { vel: 0.5 })
    hold(s, 'violas', [-7, -3, 0], 1.6, 4.6, G.viola * 0.9)
    run(s, 'harp', [0, 4, 7, 11], 4.3, 0.2, G.harp)
  },
  // Mausoleum, Halicarnassus at twilight: a white tomb, cypress. An elegy: cello, violas, a clarinet, a choir, a single bell at the end.
  'wonder:mausoleum': s => {
    hold(s, 'choirOo', [0, 4, 7], 0, 6.5, G.oo)
    hold(s, 'cellos', [-14, -7], 0, 6.6, G.cello, { vel: 0.45 })
    hold(s, 'violas', [-3, 0, 4], 0.4, 6, G.viola)
    tune(s, 'clarinet', [[7, 1.6], [5, 1.6], [4, 3]], 1, 0.5, G.clar * 0.8, { pan: -0.2 })
    run(s, 'glock', [14, 11, 9, 14], 3, 0.6, G.glock * 0.7)
    one(s, 'chimes', 7, 5.2, G.chimes)
  },
  // Circus Maximus, Rome in the afternoon: crowds, chariots. Brass calls, galloping timpani and a quick, tumbling clarinet.
  'wonder:circus': s => {
    one(s, 'horn', 0, 0.2, G.horn, { dur: 0.7 }); one(s, 'horn', 4, 0.9, G.horn, { dur: 0.7 }); one(s, 'horn', 7, 1.6, G.horn * 1.1, { dur: 1.6 })
    for (let i = 0; i < 12; i++) timp(s, i % 3 === 2 ? -10 : -14, 1.2 + i * 0.28, 0.24, 0.55 + (i % 3 === 0 ? 0.15 : 0))
    tune(s, 'clarinet', [[0, 0.5], [4, 0.5], [5, 0.5], [7, 0.5], [5, 0.5], [4, 0.5], [7, 1], [8, 0.5], [12, 1.5]], 2, 0.26, G.clar * 0.85)
    hold(s, 'violins', [4, 7, 11], 3.8, 2.6, G.violin * 0.9)
    hold(s, 'cellos', [-14, -7], 0, 6, G.cello, { vel: 0.6 })
    drums(s, 'D.tD.t', 4.4, 0.13, 0.22); one(s, 'chimes', 14, 5.2, G.chimes)
  },
  // Piraeus, the harbour at noon: white houses, glittering water. A sunny harp, a bouncing pizzicato, flute and a clarinet answering; no oars.
  'wonder:piraeus': s => {
    run(s, 'harp', [7, 9, 11, 14, 11, 9, 7, 9, 11, 14, 16], 0.5, 0.25, G.harp)
    run(s, 'pizz', [0, 4, 0, 7, 0, 4, 0, 9], 0.2, 0.38, G.pizz)
    tune(s, 'flute', [[11, 0.6], [14, 0.6], [16, 1.2], [14, 0.6], [11, 1.2]], 1.2, 0.4, G.flute * 0.8, { pan: 0.25 })
    tune(s, 'clarinet', [[7, 0.6], [9, 0.6], [11, 1.4]], 3.6, 0.4, G.clar * 0.7, { pan: -0.25 })
    run(s, 'glock', [18, 21, 18, 16, 14], 1, 1, G.glock * 0.6)
    hold(s, 'violas', [0, 4, 7], 0, 6, G.viola * 0.8)
    hold(s, 'cellos', [-14], 0, 6.2, G.cello * 0.8, { vel: 0.4 })
  },
  // Sphinx, Giza in moonlight: a glowing eye, a lion with a king's face. Low bowed vibes and a slow clarinet riddle, a rising glass tone for the eye.
  'wonder:sphinx': s => {
    hold(s, 'cellos', [-14, -10], 0, 6.5, G.cello, { vel: 0.4 })
    hold(s, 'vibesBowed', [-7, -3, 0], 0, 6.4, G.vibes * 0.9)
    tune(s, 'clarinet', [[0, 1.4], [1, 1], [4, 1.4], [1, 1], [0, 2]], 0.8, 0.55, G.clar * 0.8, { pan: -0.2 })
    one(s, 'glass', 7, 1.2, G.glass, { dur: 3, attack: 1.8, release: 1.4 })
    timp(s, -14, 3.6, 0.4, 0.8); one(s, 'horn', -14, 3.6, G.horn * 0.9, { dur: 2.6, release: 1.6, vel: 0.5 })
    one(s, 'chimes', 14, 3.7, G.chimes * 0.9)
  },
  // Statue of Zeus, Olympus in a thunderstorm: a god enthroned. Thunder as timpani rolls, a huge horn and choir, strings blazing.
  'wonder:zeus': s => {
    roll(s, -14, 0, 1.2, 0.22); timp(s, -14, 1.2, 0.5, 1)
    roll(s, -14, 2.2, 1.2, 0.22); timp(s, -14, 3.4, 0.5, 1)
    roll(s, -14, 4.2, 0.9, 0.2); timp(s, -14, 5.1, 0.45, 0.9)
    one(s, 'horn', -14, 0.4, G.horn * 1.2, { dur: 3.4, attack: 0.5, release: 2, vel: 0.7 })
    hold(s, 'choirAh', [0, 4, 7, 11], 0.6, 5.8, G.ah * 1.1, { vel: 0.7 })
    hold(s, 'violins', [4, 7, 11], 3.4, 3.2, G.violin, { vel: 0.8 })
    hold(s, 'cellos', [-14, -7], 0.2, 6.4, G.cello, { vel: 0.7 })
  },
  // Appian Way, a misty dawn on the Roman road: a marching legion. A steady timpani step (two to the bar), a horn tune, plain strings.
  'wonder:appian': s => {
    for (let i = 0; i < 8; i++) timp(s, i % 2 ? -10 : -14, 0.3 + i * 0.75, 0.22, 0.55)
    hold(s, 'cellos', [-14, -7], 0, 6.4, G.cello, { vel: 0.5 })
    hold(s, 'violas', [-7, -3, 0], 0.5, 5.6, G.viola * 0.9)
    tune(s, 'horn', [[0, 1], [4, 1], [7, 2.2]], 1, 0.55, G.horn)
    tune(s, 'clarinet', [[4, 1], [5, 1], [7, 2]], 3.6, 0.5, G.clar * 0.7, { pan: -0.2 })
    hold(s, 'choirOo', [0, 7], 0.6, 5.6, G.oo * 0.6)
    run(s, 'harp', [0, 4, 7], 4.5, 0.3, G.harp)
  },
}
