// War of Light's attacks, in the comic kit: the INCOMING! takeover on your phone, the hit when you take it (OOF), the
// CLANG of a block (which reads as a win). The attack's colour is G against A flat, crunched.

import type { CueFn } from '../types'
import { N, T, clap, crash, crunch, gate, glitch, hat, kick, osc, snare, stab, sub808 as s808, tapeStop, thud, whoosh } from './dcWolKit'

export const DC_WOL_ATTACKS: Record<string, CueFn> = {
  /** INCOMING! (about 2.6 s): a whoosh in, POW as the word slams (0.04), a crunched "wee-woo" siren over thirty-second
   *  hats through the shake, heartbeats slowing as the filter closes, then the siren winds down. */
  'incoming@wol': s => {
    whoosh(s, 0, { dur: 0.04 + 0.2, from: 4000, to: 900, gain: 0.04, pan: 0.5, panTo: 0 })
    kick(s, 0.04, 0.5)
    s808(s, N.G1, 0.04, 0.6, 0.3)
    const c = crunch(s, 4, 3)
    stab(c, [N.G4, N.Ab4], 0.04, { wave: 'square', dur: 0.3, gain: 0.12 })
    clap(s, 0.04, 0.22)
    crash(s, 0.04, 0.6, 0.05)
    const g = gate(c, 0.2, 0.8, T / 2, 0.7)
    for (let k = 0; k < 6; k++) osc(g, { type: 'square', m: k % 2 ? N.Ab5 : N.G5, dur: 0.15, release: 0.02, lp: 3000, gain: 0.035, at: 0.2 + k * 0.15 })
    for (let k = 0; 0.2 + k * T < 1.0; k++) hat(s, 0.2 + k * T, false, 0.02 + (k % 4 === 0 ? 0.01 : 0))
    ;[0.62, 0.92, 1.28, 1.72].forEach((t, i) => s808(s, N.G1, t, 0.3, 0.24 - i * 0.04))
    tapeStop(c, [N.G5], 1.9, { dur: 0.5, gain: 0.04, wave: 'square' })
  },

  /** You take the hit (about 1.1 s), OOF: kick and an 808 diving, a crunched snare, a body thud, a stab of G against
   *  A flat; a glitch, then the line winds down. */
  'hitYou@wol': s => {
    kick(s, 0, 0.5)
    s808(s, N.D1, 0, 0.6, 0.3, N.G1)
    const c = crunch(s, 4, 4)
    snare(c, 0, 0.25)
    thud(s, 0, 0.12)
    stab(c, [N.G4, N.Ab4], 0, { dur: 0.15, gain: 0.1 })
    glitch(s, [N.G4, N.Ab4, N.D5], 0.15, { dur: 0.2, gain: 0.035 })
    tapeStop(s, [N.D5, N.C5, N.Bb4], 0.4, { dur: 0.5, gain: 0.07 })
  },

  /** A block (about 0.8 s), CLANG: an anvil, a snare crack, a bright stab G D, a shield buzz and a short crash. */
  'clang@wol': s => {
    s.metal(587, { dur: 0.6, gain: 0.09, wet: 0.15 })
    snare(s, 0, 0.18)
    stab(s, [N.G5, N.D6], 0, { wave: 'square', dur: 0.25, gain: 0.08 })
    s.fm(1175, { ratio: 7, index: 4, dur: 0.12, gain: 0.03, at: 0.02 })
    crash(s, 0, 0.3, 0.04)
  },
}
