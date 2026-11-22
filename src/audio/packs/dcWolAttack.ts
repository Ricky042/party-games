// War of Light's attacks: the INCOMING! takeover on your phone, the hit when you take it, the CLANG of a block. The
// attack breaks the Oath: G against A flat (a half step of dread), C# turned into a trill of fear, the sigh broken onto
// B flat. Every hit keeps a layer above 300 Hz for phone speakers (horn, violins, glock, glass, a noise crack).

import type { CueFn } from '../types'
import { chordOf, line, note } from '../sampler'
import { WOL, N, crash, run, whoosh } from './dcWolKit'

export const DC_WOL_ATTACKS: Record<string, CueFn> = {
  /** INCOMING! (about 2.6 s, fitted to the takeover): a whoosh from the top right; the sforzando as the word slams at
   *  0.04 (horn G, cellos G against A flat, timpani, a short choir G/A flat, a glock crack); violins trill C#/D in fear
   *  through the shake, over a timpani roll; then pizzicato G/A flat pulses slow down under a glass C# and fade. */
  'incoming@wol': s => {
    whoosh(s, { dur: 0.3, from: 4000, to: 900, gain: 0.04, pan: 0.5 })
    note(s, WOL, 'timp', N.G2, { at: 0.04, vel: 0.9, gain: 0.42, dur: 0.8, release: 0.4 })
    note(s, WOL, 'horn', N.G3, { at: 0.04, dur: 0.45, attack: 0.01, release: 0.3, vel: 0.95, gain: 0.42 })
    chordOf(s, WOL, 'cellos', [N.G2, N.Ab2], { at: 0.04, dur: 0.5, attack: 0.01, release: 0.3, vel: 0.85, gain: 0.34 })
    chordOf(s, WOL, 'choirAh', [N.G4, N.Ab4], { at: 0.04, dur: 0.28, attack: 0.02, release: 0.25, vel: 0.7, gain: 0.26 })
    note(s, WOL, 'glock', N.Ab6, { at: 0.04, dur: 0.7, vel: 0.6, gain: 0.14, pan: 0.3 })
    crash(s, { at: 0.04, dur: 0.6, gain: 0.03 })
    // the fear trill: C# and D alternating, every 0.08 s
    line(s, WOL, 'violins', Array.from({ length: 10 }, (_, i) => [i % 2 ? N.D5 : N.Cs5, 1] as [number, number]), { at: 0.2, step: 0.08, attack: 0.01, release: 0.12, vel: 0.55, gain: 0.24, pan: -0.15 })
    note(s, WOL, 'timpRoll', N.G2, { at: 0.36, dur: 0.3, attack: 0.05, release: 0.2, vel: 0.4, gain: 0.25 })
    // the dread settling: pulses slowing, quieter each time
    ;[0.62, 0.92, 1.28, 1.72].forEach((t, i) => note(s, WOL, 'pizz', i % 2 ? N.Ab3 : N.G3, { at: t, dur: 0.4, vel: 0.6 - i * 0.08, gain: 0.3 - i * 0.04 }))
    note(s, WOL, 'glass', N.Cs5, { at: 0.6, dur: 1.4, attack: 0.4, release: 0.6, vel: 0.45, gain: 0.14, pan: 0.25 })
  },

  /** You take the hit (about 1.1 s): timpani and a cello/viola G/A flat sforzando, the horn sinks B flat to A, a noise
   *  thud; the violins fall down the sigh (D C# B) and break on B flat. */
  'hitYou@wol': s => {
    note(s, WOL, 'timp', N.G2, { vel: 0.9, gain: 0.45, dur: 0.7, release: 0.35 })
    chordOf(s, WOL, 'cellos', [N.G2, N.Ab2], { dur: 0.35, attack: 0.005, release: 0.25, vel: 0.9, gain: 0.32 })
    chordOf(s, WOL, 'violas', [N.G3, N.Ab3], { dur: 0.3, attack: 0.005, release: 0.25, vel: 0.85, gain: 0.26 })
    line(s, WOL, 'horn', [[N.Bb3, 2], [N.A3, 3]], { at: 0.02, step: 0.1, release: 0.3, vel: 0.85, gain: 0.36 })
    s.noise({ dur: 0.18, freq: 900, to: 300, q: 0.8, attack: 0.003, gain: 0.07 })
    line(s, WOL, 'violins', [[N.D5, 1], [N.Cs5, 1], [N.B4, 1], [N.Bb4, 3]], { at: 0.12, step: 0.09, attack: 0.01, release: 0.3, vel: 0.6, gain: 0.26, pan: 0.2 })
  },

  /** A block (about 0.8 s): chimes D and a glock D ring over the horn's open fifth G/D, a glass shimmer above. */
  'clang@wol': s => {
    note(s, WOL, 'chimes', N.D5, { dur: 0.8, vel: 0.75, gain: 0.32 })
    run(s, 'glock', [N.D6, N.A6], { at: 0.01, step: 0.05, ring: 0.6, vel: 0.6, gain: 0.15, spread: 0.6 })
    chordOf(s, WOL, 'horn', [N.G3, N.D4], { dur: 0.35, attack: 0.01, release: 0.3, vel: 0.8, gain: 0.32 })
    note(s, WOL, 'glass', N.D6, { at: 0.04, dur: 0.5, attack: 0.05, release: 0.35, vel: 0.4, gain: 0.12, pan: -0.3 })
    crash(s, { dur: 0.3, gain: 0.025 })
  },
}
