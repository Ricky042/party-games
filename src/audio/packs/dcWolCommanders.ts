// War of Light's commanders: one call each (`commander:<card id>`), played when a commander is called into play (the
// CALLED! beat, on every phone). Every call shares one frame fitted to the caller's animation, on the set's 100 BPM grid,
// and fills it with that commander's riff and a gesture for its ability:
//
//   0.00–0.27  the charge: a riser and a reversed crash pulling into the hit
//   0.27–0.30  the gutter (silence, so the hit reads as a new panel)
//   0.30       CALLED!: POW (kick, 808, clap, crash, ink) and the corps's colour stab
//   0.30–1.20  the commander's riff (six sixteenths), over closed hats
//   1.20       the card flies back: a whoosh, and the riff's last note winds down (VWOOMP)
//   1.56       it sits: a soft kick and the ability's gesture

import type { CueFn } from '../types'
import type { Synth } from '../synth'
import { CORPS } from './dcWolRings'
import type { Corps } from './dcWolRings'
import {
  brass,
  N, S, T, bassStab, bell, clap, coin, crash, crunch, gate, hat, hiss, kick, lead, osc, pent, pluck, rhodes, riser,
  scratch, snare, spinUp, splat, stab, sub808, supersaw, tapeStop, thwip, vox, whoosh,
} from './dcWolKit'

const HIT = 0.3, BACK = 1.2, SEAT = 1.56

interface Commander {
  corps: keyof typeof CORPS
  /** the riff, from HIT to BACK */
  riff: (s: Synth) => void
  /** the riff's last note, wound down as the card flies back */
  last: number
  /** the ability, from SEAT */
  seat: (s: Synth) => void
  /** no hats under the riff (it carries its own beat) */
  noHats?: boolean
}

function frame(s: Synth, c: Commander) {
  const corps: Corps = CORPS[c.corps]
  riser(s, N.G3, 0, HIT - 0.03, { gain: 0.04 })
  crash(s, 0, HIT - 0.03, 0.035, true)
  kick(s, HIT, 0.5)
  sub808(s, N.G1, HIT, 0.7, 0.28)
  clap(s, HIT, 0.22)
  crash(s, HIT, 0.8, 0.045)
  splat(s, HIT, 0.04)
  corps.stab(s, HIT)
  brass(s, [N.G3, N.D4, N.G4], HIT, { dur: 0.22, gain: 0.07 })
  if (!c.noHats) for (let k = 1; HIT + k * S < BACK; k++) hat(s, HIT + k * S, false, 0.025 + (k % 2) * 0.01)
  c.riff(s)
  whoosh(s, BACK, { dur: 0.36, from: 3000, to: 700, gain: 0.035, pan: 0.3, panTo: -0.3 })
  tapeStop(s, [c.last], BACK, { dur: 0.3, gain: 0.05 })
  kick(s, SEAT, 0.25)
  c.seat(s)
}

/** Notes one per step from `at`: [note or null for a rest, length in steps]. */
function seq(notes: [number | null, number][], at: number, step: number, play: (m: number, at: number, dur: number) => void) {
  let t = at
  for (const [m, len] of notes) { if (m !== null) play(m, t, len * step); t += len * step }
}
const ones = (ms: number[]): [number, number][] => ms.map(m => [m, 1])

const COMMANDERS: Record<string, Commander> = {
  /** Psycho-Pirate, two masks: a square line on the left, answered a tritone up on a stuttering saw on the right. Two
   *  record flicks and two coins as he sits (+1 for each of the first two discards). */
  wlcPsychoPirate: {
    corps: 'yellow', last: N.Gb5,
    riff: s => {
      seq(ones([N.G4, N.Bb4, N.Db5, N.C5]), HIT, T * 1.5, (m, at, d) => lead(s, m, at, { dur: d + 0.05, wave: 'square', gain: 0.06, pan: -0.4 }))
      const g = gate(s, 0.75, 0.45, T / 2)
      seq(ones([N.Db5, N.E5, N.G5, N.Gb5]), 0.75, T * 1.5, (m, at, d) => lead(g, m, at, { dur: d + 0.05, wave: 'sawtooth', gain: 0.06, pan: 0.4 }))
    },
    seat: s => { scratch(s, SEAT, { dur: 0.1, shape: [0.5, 1.5], gain: 0.03 }); scratch(s, SEAT + 0.15, { dur: 0.1, shape: [0.5, 1.5], gain: 0.03 }); pluck(s, N.D5, SEAT + 0.1, { cut: 6000, gain: 0.04 }); pluck(s, N.F5, SEAT + 0.25, { cut: 6000, gain: 0.045, dur: 0.3 }) },
  },
  /** Sinestro: the 808 slides from G to the tritone under a falling saw line, which echoes back stuttering. The tritone
   *  hits twice as he sits (each Madness goes off twice), with a flam. */
  wlcSinestro: {
    corps: 'yellow', last: N.Db4,
    riff: s => {
      sub808(s, N.Db2, HIT + 0.15, 0.9, 0.22, N.G1)
      ;[N.G4, N.F4, N.Db4].forEach((m, i) => stab(s, [m], HIT + i * 0.3, { dur: 0.22, gain: 0.08, bright: 0.6 }))
      const g = gate(s, HIT + 0.15, 0.9, T / 2)
      ;[N.G4, N.F4, N.Db4].forEach((m, i) => stab(g, [m], HIT + 0.15 + i * 0.3, { dur: 0.15, gain: 0.04, bright: 0.5 }))
    },
    seat: s => { [0, 0.15].forEach(t => stab(s, [N.G4, N.Db5], SEAT + t, { dur: 0.15, gain: 0.07 })); snare(s, SEAT + 0.15, 0.15); clap(s, SEAT + 0.17, 0.12) },
  },
  /** Hawkman: a dotted brass line, wings beating across the panel and back, a mace CLANG. Pulled from the discard pile
   *  as he sits (a reversed crash) and two notes up (+2). */
  wlcHawkman: {
    corps: 'black', last: N.G3,
    riff: s => {
      seq([[N.G3, 1.5], [N.F3, 0.5], [N.G3, 1.5], [N.Bb3, 0.5], [N.A3, 1], [N.G3, 1]], HIT, S, (m, at, d) => stab(s, [m, m + 12], at, { dur: d * 0.9, gain: 0.09, bright: 0.6 }))
      whoosh(s, 0.45, { dur: 0.25, from: 1500, to: 400, gain: 0.04, pan: -0.6, panTo: 0.6 })
      whoosh(s, 0.75, { dur: 0.25, from: 1500, to: 400, gain: 0.04, pan: 0.6, panTo: -0.6 })
      s.metal(587, { at: 0.9, dur: 0.3, gain: 0.05, wet: 0.15 })
    },
    seat: s => { crash(s, SEAT - 0.25, 0.25, 0.03, true); pluck(s, N.D5, SEAT, { gain: 0.04 }); pluck(s, N.G5, SEAT + 0.1, { gain: 0.045, dur: 0.3 }) },
  },
  /** Black Hand: a heartbeat in the 808 under a crunched square crawling G A flat, and record crackle. Three spins up
   *  as he sits (the Undying, back from the pile). */
  wlcBlackHand: {
    corps: 'black', last: N.G3, noHats: true,
    riff: s => {
      ;[0.5, 0.62, 0.95, 1.07].forEach((t, i) => sub808(s, N.G1, t, 0.25, i % 2 ? 0.18 : 0.26))
      const c = crunch(s, 4, 3)
      seq(ones([N.G3, N.Ab3, N.G3, N.Ab3, N.Bb3, N.Ab3]), HIT, S, (m, at, d) => pluck(c, m, at, { dur: d, cut: 2000, gain: 0.07 }))
      for (let k = 0; k < 8; k++) hiss(s, { at: HIT + k * 0.11 + (k % 3) * 0.02, dur: 0.004, filter: 'highpass', freq: 3000, gain: 0.03 })
    },
    seat: s => [N.G3, N.D4, N.G4].forEach((m, i) => spinUp(s, [m], SEAT + i * 0.1, { dur: 0.15, gain: 0.05 })),
  },
  /** The Black Racer: a crunched 808 line racing in sixteenths, thirty-second hats, cars passing left then right. SNAP,
   *  and a card drawn as he sits. */
  wlcBlackRacer: {
    corps: 'red', last: N.Ab3, noHats: true,
    riff: s => {
      const c = crunch(s, 4, 4)
      seq(ones([N.G2, N.G2, N.Ab2, N.G2, N.Bb2, N.Ab2]), HIT, S, (m, at, d) => sub808(c, m, at, d, 0.2))
      for (let k = 0; HIT + k * T < BACK; k++) hat(s, HIT + k * T, false, 0.02 + (k % 4 === 0 ? 0.015 : 0))
      whoosh(s, 0.5, { dur: 0.3, from: 2500, to: 600, gain: 0.04, pan: -0.8, panTo: 0.2 })
      whoosh(s, 0.85, { dur: 0.3, from: 2500, to: 600, gain: 0.04, pan: 0.8, panTo: -0.2 })
    },
    seat: s => { snare(s, SEAT, 0.15); hiss(s, { at: SEAT, dur: 0.03, filter: 'highpass', freq: 4000, gain: 0.06 }); thwip(s, SEAT + 0.15, { gain: 0.04 }) },
  },
  /** Mera, Red Lantern: a growling reese bass under a square line, a wave crashing. A GULP and a bass falling as she sits
   *  (Devour). */
  wlcMera: {
    corps: 'red', last: N.Ab3,
    riff: s => {
      ;[-12, 12].forEach(d => osc(s, { type: 'sawtooth', m: N.G2, dur: 0.9, lp: 300, lpTo: 1400, q: 3, gain: 0.06, at: HIT, detune: d, release: 0.1 }))
      seq(ones([N.G3, N.G3, N.Ab3, N.G3, N.D4, N.C4]), HIT, S, (m, at, d) => lead(s, m + 12, at, { dur: d, wave: 'square', gain: 0.05 }))
      hiss(s, { at: 0.62, dur: 0.6, freq: 800, q: 0.8, attack: 0.1, gain: 0.04 })
    },
    seat: s => { osc(s, { hz: 600, toHz: 80, dur: 0.15, gain: 0.08, at: SEAT }); [0.12, 0.2].forEach(t => bell(s, N.D6, SEAT + t, { ratio: 1, index: 4, dur: 0.06, gain: 0.03 })); bassStab(s, N.Bb3, SEAT + 0.25, 0.15, 0.08); bassStab(s, N.G3, SEAT + 0.4, 0.3, 0.08) },
  },
  /** The Entity's Champion: a supersaw climbing the whole tone G A B C# and opening onto G. Three glints as it sits
   *  (Resurrect 3). */
  wlcChampion: {
    corps: 'white', last: N.G5,
    riff: s => {
      ;[N.G4, N.A4, N.B4, N.Cs5].forEach((m, i) => supersaw(s, [m], HIT + i * S, { dur: S + 0.02, attack: 0.01, gain: 0.06 }))
      crash(s, 0.6, 0.3, 0.03, true)
      supersaw(s, [N.G4, N.D5, N.G5], 0.9, { dur: 0.32, attack: 0.02, gain: 0.08 })
    },
    seat: s => [N.G5, N.D6, N.G6].forEach((m, i) => thwip(s, SEAT + i * 0.1, { from: 1200, to: 440 * Math.pow(2, (m - 69) / 12), gain: 0.035, pan: -0.3 + i * 0.3 })),
  },
  /** Kyle Rayner, every colour: eight sixteenths up the scale, each note in another corps's sound. Two bells as he sits
   *  (each Resurrect pays twice). */
  wlcKyle: {
    corps: 'white', last: N.G5,
    riff: s => {
      const ms = pent(N.G4, 6), at = (i: number) => HIT + i * S
      pluck(s, ms[0], at(0), { gain: 0.05 })
      osc(s, { type: 'sawtooth', m: ms[1], dur: S, lp: 3000, gain: 0.04, at: at(1), detune: 25 })
      pluck(crunch(s, 4, 3), ms[2], at(2), { wave: 'sawtooth', gain: 0.05 })
      bell(s, ms[3], at(3), { gain: 0.05 })
      rhodes(s, [ms[4]], at(4), { dur: 0.2, gain: 0.08 })
      vox(s, [ms[5]], at(5), { dur: 0.15, gain: 0.08 })
      coin(s, at(5) + 0.07, 0.03)
    },
    seat: s => { bell(s, N.D6, SEAT, { gain: 0.05 }); bell(s, N.G6, SEAT + 0.15, { gain: 0.05, wet: 0.3 }) },
  },
  /** The Atom: bells getting smaller, higher and faster, down to one tiny tink. Two pips as he sits (mills two). */
  wlcAtom: {
    corps: 'blue', last: N.G6,
    riff: s => {
      const gaps = [S, S, T, T, T / 2, T / 2, T / 2, T / 2], ms = pent(N.G5, 9)
      let t = HIT
      gaps.forEach((g, i) => { bell(s, ms[i], t, { dur: 0.3 - i * 0.03, gain: 0.05 - i * 0.004, pan: ((i % 3) - 1) * 0.3 }); t += g })
      spinUp(s, [N.G6], t, { dur: 0.1, gain: 0.03, wave: 'square' })
      bell(s, N.G7, t + 0.12, { dur: 0.1, gain: 0.03, index: 1 })
    },
    seat: s => [0, 0.12].forEach(t => osc(s, { hz: 1200, toHz: 600, dur: 0.05, gain: 0.04, at: SEAT + t })),
  },
  /** Aquaman: a round 808 gliding under an FM line, three waves rolling in, bubbles. SPLASH as he sits. */
  wlcAquaman: {
    corps: 'blue', last: N.G5,
    riff: s => {
      sub808(s, N.G1, HIT + 0.05, 0.85, 0.2, N.D1)
      seq(ones([N.G4, N.D5, N.Bb4, N.F5, N.D5, N.G5]), HIT, S, (m, at) => bell(s, m, at, { ratio: 2, index: 1.5, dur: 0.25, gain: 0.05 }))
      ;[0.3, 0.6, 0.9].forEach(t => hiss(s, { at: t, dur: 0.3, filter: 'lowpass', freq: 500, to: 1500, attack: 0.15, gain: 0.04 }))
      ;[0.5, 0.8].forEach(t => osc(s, { hz: 500, toHz: 1100, dur: 0.04, gain: 0.025, at: t }))
    },
    seat: s => { hiss(s, { at: SEAT, dur: 0.4, freq: 900, q: 0.7, gain: 0.06 }); sub808(s, N.G1, SEAT, 0.3, 0.15) },
  },
  /** Star Sapphire: a rhodes B flat major seventh, a high shimmer, and a sigh. Two scratches back and two flicks up as
   *  she sits (once a turn she discards and draws). */
  wlcStarSapphire: {
    corps: 'violet', last: N.Bb4,
    riff: s => {
      rhodes(s, [N.Bb4, N.D5, N.A5], HIT + 0.02, { dur: 0.8, gain: 0.1 })
      bell(s, N.A6, 0.4, { dur: 0.8, gain: 0.025, ratio: 2, index: 1, wet: 0.3 })
      seq([[N.D5, 1], [N.C5, 1], [N.Bb4, 1]], 0.75, S, (m, at, d) => osc(s, { type: 'triangle', m, at, dur: d + 0.05, attack: 0.02, gain: 0.05 }))
    },
    seat: s => {
      ;[0, 0.12].forEach(t => scratch(s, SEAT + t, { dur: 0.1, shape: [1.4, 0.5], gain: 0.03 }))
      ;[0.3, 0.42].forEach((t, i) => thwip(s, SEAT + t, { gain: 0.035, pan: i ? 0.3 : -0.3 }))
    },
  },
  /** Wonder Woman, Star Sapphire: a half-time march under a brass line, and the lasso's crack. Three stabs stacking up as
   *  she sits (+1, +1, +1). */
  wlcWonderWoman: {
    corps: 'violet', last: N.D5, noHats: true,
    riff: s => {
      kick(s, 0.6, 0.3); snare(s, 0.6, 0.15); kick(s, 0.9, 0.25); snare(s, 1.05, 0.1)
      seq(ones([N.G4, N.A4, N.Bb4, N.C5, N.Bb4, N.D5]), HIT, S, (m, at, d) => stab(s, [m], at, { dur: d * 0.9, gain: 0.07, bright: 0.7 }))
      hiss(s, { at: 1.05, dur: 0.02, filter: 'highpass', freq: 2000, gain: 0.08 })
      osc(s, { type: 'sawtooth', hz: 3000, toHz: 800, dur: 0.08, gain: 0.03, at: 1.05 })
    },
    seat: s => [N.G4, N.Bb4, N.D5].forEach((m, i) => { stab(s, [m, m + 7], SEAT + i * 0.12, { wave: 'square', dur: 0.12, gain: 0.05 + i * 0.01 }); clap(s, SEAT + i * 0.12, 0.08) }),
  },
}

export const DC_WOL_COMMANDERS: Record<string, CueFn> = Object.fromEntries(
  Object.entries(COMMANDERS).map(([id, c]) => [`commander:${id}`, (s: Synth) => frame(s, c)]),
)

// ── the heroes ──
// A War of Light hero's theme (`hero:<card id>`: drafted, or its card opened) is the same character's music as its
// commander call, framed as a short panel of its own rather than fitted to the call's animation:
//
//   0.15       a snare pickup (two sixteenth-of-a-sixteenth hits)
//   0.30       the hit: kick, 808, clap, the corps's colour stab and a brass G
//   0.30–1.20  the riff, over closed hats
//   1.20       the button: a kick, a brass stab on the riff's last note, a crash ringing out

/** Dead Earth has no commander: a crunched whole-tone fall (G F E flat D flat B A), a low "oo", and the earth glitching. */
const DEAD_EARTH: Commander = {
  corps: 'black', last: N.A3,
  riff: s => {
    const c = crunch(s, 4, 3)
    seq(ones([N.G4, N.F4, N.Eb4, N.Db4, N.B3, N.A3]), HIT, S, (m, at, d) => pluck(c, m, at, { wave: 'sawtooth', dur: d, cut: 2400, gain: 0.07 }))
    vox(s, [N.G3, N.Db4], HIT, { dur: 0.9, vowel: 'o', to: 'u', gain: 0.07, wet: 0.3 })
    sub808(s, N.G1, 0.75, 0.45, 0.2, N.Db2)
  },
  seat: () => {},
  noHats: true,
}

function heroTheme(s: Synth, c: Commander) {
  snare(s, 0.15, 0.08); snare(s, 0.225, 0.14)
  kick(s, HIT, 0.45)
  sub808(s, N.G1, HIT, 0.6, 0.24)
  clap(s, HIT, 0.18)
  CORPS[c.corps].stab(s, HIT, 0.8)
  brass(s, [N.G3, N.D4, N.G4], HIT, { dur: 0.2, gain: 0.06 })
  if (!c.noHats) for (let k = 1; HIT + k * S < BACK; k++) hat(s, HIT + k * S, false, 0.022 + (k % 2) * 0.01)
  c.riff(s)
  kick(s, BACK, 0.35)
  brass(s, [c.last - 12, c.last], BACK, { dur: 0.35, gain: 0.08, wet: 0.3 })
  crash(s, BACK, 0.9, 0.035)
}

/** Each War of Light hero and the commander whose music it shares. */
const HERO_OF: Record<string, Commander> = {
  wlhPsychoPirate: COMMANDERS.wlcPsychoPirate, wlhSinestro: COMMANDERS.wlcSinestro, wlhHawkman: COMMANDERS.wlcHawkman,
  wlhBlackHand: COMMANDERS.wlcBlackHand, wlhMera: COMMANDERS.wlcMera, wlhBlackRacer: COMMANDERS.wlcBlackRacer,
  wlhDeadEarth: DEAD_EARTH, wlhKyle: COMMANDERS.wlcKyle, wlhAtom: COMMANDERS.wlcAtom, wlhAquaman: COMMANDERS.wlcAquaman,
  wlhStarSapphire: COMMANDERS.wlcStarSapphire, wlhWonderWoman: COMMANDERS.wlcWonderWoman,
}

export const DC_WOL_HEROES: Record<string, CueFn> = Object.fromEntries(
  Object.entries(HERO_OF).map(([id, c]) => [`hero:${id}`, (s: Synth) => heroTheme(s, c)]),
)
