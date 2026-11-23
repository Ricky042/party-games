// War of Light's sound: a comic book come alive (the user's ruling: "Spider-Verse style"), in the comic kit (dcWolKit.ts:
// recorded drums, scratches, brass, trumpet, orchestra hit and keys over a synthesized 808 and effects): 100 BPM, G minor (Dorian), punchy drums and an 808, synth stabs, scratches and glitches, and sound
// effects you could print in a panel. These cues replace the base DC pack's for the set. The recorded orchestra in
// banks/dcWol.ts is no longer War of Light's; Duel's music still plays it.

import type { CueFn } from '../types'
import { GM9, HOOK, N, S, T, brass, orch, trumpet, wantComic, clap, crunch, hat, hiss, impact, kick, osc, pent, pluck, riser, scratch, snare, sub808, tapeStop, thwip, whoosh } from './dcWolKit'
import { CORPS, DC_WOL_RINGS } from './dcWolRings'
import { DC_WOL_COMMANDERS, DC_WOL_HEROES } from './dcWolCommanders'
import { DC_WOL_ATTACKS } from './dcWolAttack'
import { DC_WOL_VILLAIN_CUES } from './dcWolVillains'
import { DC_WOL_TABLE } from './dcWolTable'
import { DC_WOL_MORE } from './dcWolMore'
import { DC_WOL_KEYWORDS, wantCrypt } from './dcWolKeywords'
import { withGrave } from './dcWolGrave'
import { DC_CORPS } from '../derive/dcCues'

/** Called when the set is chosen: fetch the comic and crypt banks (the synth stands in until they have decoded). */
export const wantWol = () => { wantComic(); wantCrypt() }

export const DC_WOL: Record<string, CueFn> = withGrave({
  ...DC_WOL_COMMANDERS,
  ...DC_WOL_HEROES,
  ...DC_WOL_ATTACKS,
  ...DC_WOL_VILLAIN_CUES,
  ...DC_WOL_TABLE,
  ...DC_WOL_MORE,
  ...DC_WOL_RINGS,

  /** The set's tune (the lobby toggle): a scratch, POW, the hook's first notes in sixteenths, and the record stopped.
   *  About two seconds. */
  'set:wol': s => {
    scratch(s, 0, { dur: 0.25, gain: 0.05 })
    impact(s, N.G1, [N.G3, N.D4, N.F4, N.A4], 0.3, { wave: 'square' })
    HOOK.slice(0, 6).forEach(([m], i) => trumpet(s, m, 0.3 + i * S, { dur: S + 0.02, gain: 0.06 }))
    for (let k = 1; k < 6; k++) hat(s, 0.3 + k * S, false, 0.025)
    brass(s, [N.D4, N.F4, N.A4], 1.2, { dur: 0.25, gain: 0.08 })
    tapeStop(s, [N.D5, N.F5], 1.5, { dur: 0.4, gain: 0.06 })
  },

  /** The opening: the nine corps flash one per sixteenth over a riser; then the whole hook over a half-time beat and
   *  an 808, and a final POW. About four seconds. */
  'gameStart:wol': s => {
    DC_CORPS.forEach((c, i) => CORPS[c].stab(s, i * S, 0.55))
    riser(s, N.G3, 0, 1.47, { gain: 0.04 })
    const t = 1.5, bar = 16 * S
    ;[0, 10].forEach(k => { kick(s, t + k * S, 0.4); sub808(s, N.G1, t + k * S, 0.5, 0.24) })
    snare(s, t + 8 * S, 0.2)
    for (let k = 0; k < 16; k++) hat(s, t + k * S, false, k % 2 ? 0.016 : 0.026)
    HOOK.forEach(([m, at, len]) => trumpet(s, m, t + at * S, { dur: len * S + 0.02, gain: 0.065 }))
    brass(s, GM9.slice(1), t, { dur: 0.3, gain: 0.06 })
    impact(s, N.G1, GM9.slice(1).map(m => m + 12), t + bar, { crash: 1.2, wave: 'square' })
    orch(s, N.G4, t + bar, { gain: 0.1 })
  },

  // ── the moves, in War of Light's voice ──

  /** Your turn: a two-note snare pickup, then kick, 808 and a square stab G D, and a THWIP. */
  'yourTurn@wol': s => {
    snare(s, 0, 0.08); snare(s, T, 0.12)
    kick(s, S, 0.35); sub808(s, N.G1, S, 0.5, 0.2)
    brass(s, [N.G4, N.C5, N.D5], S, { dur: 0.3, gain: 0.07 })
    thwip(s, 0.3, { gain: 0.03 })
  },
  /** A card dealt: a flick of air and a soft D. */
  'deal@wol': s => { hiss(s, { dur: 0.025, freq: 3000, q: 1.2, gain: 0.01 }); pluck(s, N.D5, 0, { gain: 0.03, dur: 0.1, wave: 'triangle' }) },
  /** The turn passes on: a short spin-back and two notes falling. */
  'turnPass@wol': s => { scratch(s, 0, { dur: 0.15, shape: [1.6, 0.4], gain: 0.025 }); pluck(s, N.F4, 0.1, { gain: 0.035 }); pluck(s, N.D4, 0.2, { gain: 0.035, dur: 0.25 }) },

  /** A commander that is not a War of Light one called (rare): a small POW and the green stab. */
  called: s => { kick(s, 0, 0.3); clap(s, 0, 0.12); CORPS.green.stab(s, 0, 0.8) },
  /** A commander knocked out: a punch, the record stopping, a cartoon fall. */
  knockedOut: s => {
    kick(s, 0, 0.4); snare(crunch(s, 4, 3), 0, 0.2)
    tapeStop(s, [N.G4, N.D5], 0.05, { dur: 0.4, gain: 0.06 })
    osc(s, { hz: 900, toHz: 70, dur: 0.6, gain: 0.05, at: 0.3 })
    kick(s, 0.9, 0.2, 40)
  },
  /** The Line-Up swept: a whoosh and the pentatonic falling. */
  lineupSweep: s => { whoosh(s, 0, { dur: 0.4, gain: 0.04 }); pent(N.G4, 8).reverse().forEach((m, i) => pluck(s, m, 0.05 + i * 0.04, { gain: 0.035, dur: 0.12 })) },
  /** A crown pops: a bubble. */
  crownPop: s => { osc(s, { hz: 400, toHz: 1200, dur: 0.03, gain: 0.04 }); pluck(s, N.D6, 0.02, { gain: 0.04, dur: 0.15, wave: 'triangle' }) },
  // the keywords last: each its own sound (dcWolKeywords.ts)
  ...DC_WOL_KEYWORDS,
})
