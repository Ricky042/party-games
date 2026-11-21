// 7 Wonders Duel: the Nile at dusk. Lyre and harp plucks in a Phrygian-dominant scale (D Eb F# G A Bb C), sistrum shakes,
// coin clinks, bronze and frame-drum hits for the war, a ney-like breath for the Ages. Nothing here may depend on hidden
// information (Duel has none, but the rule holds for every pack).

import type { SoundPack } from '../types'
import type { Synth } from '../synth'

// D Phrygian dominant over two octaves
const D = { d4: 293.66, eb4: 311.13, fs4: 369.99, g4: 392, a4: 440, bb4: 466.16, c5: 523.25, d5: 587.33, eb5: 622.25, fs5: 739.99, g5: 783.99, a5: 880, bb5: 932.33, d6: 1174.66 }

const lyre = (s: Synth, f: number, at = 0, gain = 0.2) => s.pluck(f * s.vary(0.004), { at, gain, dur: 0.7 })
const harp = (s: Synth, fs: number[], step = 0.07, gain = 0.16) => fs.forEach((f, i) => s.pluck(f, { at: i * step, gain, dur: 1 }))
/** A frame-drum or war-drum hit: a falling sine and a soft low noise. */
const drum = (s: Synth, at = 0, f = 110, gain = 0.4) => {
  s.tone({ freq: f * 1.6, to: f * 0.55, type: 'sine', dur: 0.3, gain, at, attack: 0.002 })
  s.noise({ at, dur: 0.1, gain: gain * 0.35, filter: 'lowpass', freq: 400 })
}
const clink = (s: Synth, at = 0, f = 2400) => {
  s.tone({ freq: f * s.vary(0.05), type: 'sine', dur: 0.14, gain: 0.09, at, attack: 0.001 })
  s.tone({ freq: f * 1.5 * s.vary(0.05), type: 'sine', dur: 0.09, gain: 0.05, at: at + 0.012, attack: 0.001 })
}
const whoosh = (s: Synth, from: number, to: number, dur: number, gain = 0.07, at = 0) =>
  s.noise({ at, dur, gain, filter: 'bandpass', freq: from, to, q: 0.5, attack: dur * 0.3 })
/** A soft breath pad (a ney): a few sines with slow vibrato. */
const breath = (s: Synth, freqs: number[], dur: number, gain = 0.1, at = 0) =>
  freqs.forEach(f => s.tone({ freq: f, type: 'sine', dur, gain: gain / Math.sqrt(freqs.length), at, attack: dur * 0.35, vibrato: [f * 0.006, 5] }))
const sistrum = (s: Synth, at = 0, dur = 0.5, gain = 0.06) => {
  for (let i = 0; i < 9; i++) s.noise({ at: at + i * (dur / 9), dur: 0.05, gain: gain * (1 - i / 14), filter: 'highpass', freq: 5000 })
}

export const duelPack: SoundPack = {
  id: 'duel',
  cues: {
    // the table
    select: s => lyre(s, D.a4, 0, 0.12),
    lift: s => { whoosh(s, 400, 1600, 0.16, 0.06); s.tone({ freq: D.d5, type: 'sine', dur: 0.12, gain: 0.07, at: 0.06 }) },
    back: s => whoosh(s, 1500, 400, 0.14, 0.05),
    yourTurn: s => { lyre(s, D.a4, 0, 0.18); lyre(s, D.d5, 0.13, 0.18) },
    build: s => { clink(s, 0); lyre(s, D.d5, 0.04, 0.16); lyre(s, D.a5, 0.16, 0.14) },
    discardPress: s => { whoosh(s, 2200, 300, 0.22, 0.07); s.tone({ freq: 160, type: 'sine', dur: 0.12, gain: 0.1, at: 0.16 }) },
    draftPick: s => { s.tone({ freq: 130, to: 80, type: 'sine', dur: 0.2, gain: 0.2 }); harp(s, [D.d5, D.fs5, D.a5], 0.06, 0.12) },

    // the take show (a card rises, flies, lands)
    cardRise: s => whoosh(s, 300, 1200, 0.3, 0.06),
    cardFly: s => whoosh(s, 800, 2400, 0.32, 0.07),
    cardLand: s => { s.tone({ freq: 180, to: 110, type: 'sine', dur: 0.14, gain: 0.14 }); s.noise({ dur: 0.04, gain: 0.05, filter: 'highpass', freq: 3000 }) },
    discard: s => { whoosh(s, 2400, 250, 0.3, 0.07); s.tone({ freq: 120, type: 'sine', dur: 0.16, gain: 0.1, at: 0.22 }) },
    wood: s => { s.tone({ freq: 140, to: 90, type: 'triangle', dur: 0.16, gain: 0.2 }); s.noise({ dur: 0.05, gain: 0.08, filter: 'bandpass', freq: 900 }) },
    stone: s => { s.tone({ freq: 90, to: 60, type: 'sine', dur: 0.22, gain: 0.26 }); s.noise({ dur: 0.06, gain: 0.09, filter: 'lowpass', freq: 1200 }) },
    clay: s => { s.tone({ freq: 220, to: 150, type: 'triangle', dur: 0.14, gain: 0.18 }); s.noise({ dur: 0.04, gain: 0.06, filter: 'bandpass', freq: 1800 }) },
    glass: s => { s.bell(D.d6, { dur: 0.6, gain: 0.1 }); s.bell(D.a5, { dur: 0.5, gain: 0.07, at: 0.05 }) },
    papyrus: s => { whoosh(s, 3500, 1200, 0.22, 0.06); s.noise({ at: 0.1, dur: 0.06, gain: 0.04, filter: 'highpass', freq: 5000 }) },
    coins: s => { clink(s, 0); clink(s, 0.07, 2900); clink(s, 0.14, 2200) },
    vp: s => harp(s, [D.d5, D.fs5, D.a5, D.d6], 0.06, 0.13),
    shield: s => { s.bell(D.d4 * 2, { dur: 0.7, gain: 0.16 }); drum(s, 0, 100, 0.3); s.noise({ dur: 0.08, gain: 0.08, filter: 'highpass', freq: 3500 }) },
    warTab: s => { drum(s, 0, 90, 0.4); drum(s, 0.22, 80, 0.3) },
    pawnStep: s => drum(s, 0, 100 * s.vary(0.04), 0.34),
    tokenLoss: s => { s.run([D.a4, D.eb4], 0.2, { type: 'triangle', dur: 0.5, gain: 0.14 }); clink(s, 0.4, 1800); clink(s, 0.47, 2300); clink(s, 0.55, 1500) },
    scienceTab: s => { sistrum(s, 0, 0.45); breath(s, [D.d5, D.a5], 0.7, 0.07) },
    scienceLand: s => { lyre(s, D.a5, 0, 0.16); lyre(s, D.d6, 0.1, 0.14); s.bell(D.d6, { dur: 0.8, gain: 0.07, at: 0.1 }) },
    wonderTile: s => harp(s, [D.d4, D.fs4, D.a4, D.d5, D.fs5], 0.06, 0.14),
    wonderSwell: s => { breath(s, [D.d4, D.a4, D.d5], 1.2, 0.2); sistrum(s, 0.7, 0.4, 0.07) },

    // the cinematics, one sting for each kind
    ageDawn: s => { breath(s, [D.d5, D.a5], 2.4, 0.13); lyre(s, D.d5, 0.6, 0.14); lyre(s, D.fs5, 1.0, 0.14); lyre(s, D.a5, 1.4, 0.14) },
    ageDay: s => { breath(s, [D.fs5, D.d6], 2, 0.13); harp(s, [D.d5, D.fs5, D.a5, D.d6], 0.18, 0.16); drum(s, 0, 100, 0.2) },
    ageDusk: s => { breath(s, [D.d4, D.eb4 * 1.5], 3, 0.14); lyre(s, D.a4, 0.5, 0.14); lyre(s, D.eb4, 1.2, 0.14); lyre(s, D.d4, 2, 0.16); drum(s, 0, 70, 0.3) },
    wonderSting: s => { harp(s, [D.d4, D.fs4, D.a4, D.d5, D.fs5, D.a5], 0.07, 0.14); s.chord([D.d5, D.fs5, D.a5], { type: 'sine', dur: 2, gain: 0.22, at: 0.5, attack: 0.15 }); s.bell(D.d5, { dur: 2, gain: 0.14, at: 0.5 }) },
    pairSting: s => { sistrum(s, 0, 0.35, 0.07); harp(s, [D.a5, D.d6], 0.12, 0.15); s.bell(D.a5, { dur: 1, gain: 0.1, at: 0.1 }) },
    tokenSting: s => { s.bell(D.d5, { dur: 1.4, gain: 0.16 }); harp(s, [D.fs5, D.a5, D.d6], 0.09, 0.12) },
    coinLoss: s => { s.run([D.a4, D.fs4, D.eb4], 0.18, { type: 'triangle', dur: 0.6, gain: 0.14 }); for (let i = 0; i < 6; i++) clink(s, 0.45 + i * 0.06, 1600 + (i % 3) * 400) },
    eighth: s => { s.bell(D.d4, { dur: 2.6, gain: 0.22 }); s.bell(D.d4 * 1.5, { dur: 2.2, gain: 0.1, at: 0.4 }); drum(s, 0.9, 70, 0.3) },
    warWin: s => { drum(s, 0, 90, 0.5); drum(s, 0.25, 90, 0.5); s.chord([D.d4, D.a4, D.d5], { type: 'sawtooth', dur: 1.8, gain: 0.2, at: 0.5, attack: 0.1 }); s.bell(D.d5, { dur: 2, gain: 0.14, at: 0.5 }) },
    warLose: s => { drum(s, 0, 70, 0.5); s.run([D.a4, D.fs4, D.eb4, D.d4], 0.28, { type: 'triangle', dur: 1, gain: 0.15 }); s.tone({ freq: 58, type: 'sine', dur: 2.4, gain: 0.25, at: 0.6, attack: 0.4 }) },
    sciWin: s => { sistrum(s, 0, 0.5, 0.07); harp(s, [D.d5, D.fs5, D.a5, D.d6, D.fs5 * 2], 0.12, 0.16); s.chord([D.d5, D.fs5, D.a5], { type: 'sine', dur: 2, gain: 0.2, at: 0.7, attack: 0.1 }) },
    sciLose: s => { s.run([D.d6, D.a5, D.fs5, D.d5], 0.22, { type: 'sine', dur: 0.8, gain: 0.12 }); breath(s, [D.d4, D.eb4], 2.4, 0.12, 0.6) },
    civWin: s => { harp(s, [D.d5, D.fs5, D.a5, D.d6], 0.1, 0.17); s.chord([D.d5, D.fs5, D.a5], { type: 'triangle', dur: 2.2, gain: 0.22, at: 0.5, attack: 0.08 }); s.bell(D.a5, { dur: 2, gain: 0.12, at: 0.5 }); clink(s, 1.2); clink(s, 1.3, 2900) },
    civLose: s => { s.run([D.a4, D.g4, D.fs4, D.d4], 0.3, { type: 'triangle', dur: 1, gain: 0.13 }); breath(s, [D.d4, D.a4], 2.2, 0.1, 0.6) },
    again: s => { lyre(s, D.d5, 0, 0.14); lyre(s, D.a5, 0.1, 0.14) },
  },
  haptic: {
    lift: 'select',
    build: 'confirm',
    select: 'tap',
    yourTurn: 'turn',
    coins: 'tap',
    shield: 'impact',
    warTab: 'impact',
    pawnStep: 'impact',
    tokenLoss: 'alert',
    wonderSwell: 'success',
    wonderSting: 'success',
    warWin: 'success',
    sciWin: 'success',
    civWin: 'success',
    warLose: 'fail',
    sciLose: 'fail',
    civLose: 'fail',
    coinLoss: 'fail',
  },
}

export default duelPack
