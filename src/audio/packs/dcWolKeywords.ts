// War of Light's keywords, each with a sound you know without looking (the user: "super obvious to the players, you
// should be able to tell just by audio that someone's triggered something, it should be cool"). The set is a graveyard,
// so the comic kit's drums, brass and scratches meet a crypt bank (banks/dcCrypt.ts: church organ, a tubular bell, a
// choir, xylophone bones, a music box, a harpsichord, an orchestral bass drum), each part played by a synth stand-in until
// its file has decoded. Each keyword has its own lead, so no two can be mistaken:
//
//   Devour     CHOMP CHOMP GULP: two bites on the toms, a growl, an organ tritone
//   Resurrect  a reversed cymbal into a major choir, the bell and the brass: back from the grave
//   Dredge     two shovels of gravel, then the record pulled out of the pile
//   Undying    a theremin gliding up and a choir "oo": it won't stay dead
//   Mill       a wave breaking left to right and spray off a music box
//   Delirium   a music box out of tune with itself, wobbling across the speakers
//   Tithe      coins on the plate and the church organ
//   Evolve     a riser into three organ chords climbing and the orchestra hit
//   Madness    a cackle: frantic xylophone, "ha ha ha", a crunched brass stab
//   Surveil    a harpsichord peeking and a far bell
//
// War of Light Balanced:
//   Recall     a tape pulled backwards and a rising harpsichord: it comes back to your hand
//   Delve      three shovels going down, each lower
//   Entomb     a stone slab dragged shut
//   Ember      a crackle catching, one warm bell
//   Returned   the bell, then bones putting themselves back together
//   Will       a bright music box up (gained) or down (spent)
//   Construct  a charge winding up and a ring locking in; slotDestroyed shatters it
//   Cleared    a long sweep, cards bursting, a major chord
//   Owned      a gate clanging and the brass claiming it
//
// The game writes a 'keyword' log entry when one goes off (utils/dc/wol.ts) and the motion plays its sound on every phone.

import type { CueFn } from '../types'
import { Synth } from '../synth'
import { SampleBank, note, wantBank } from '../sampler'
import { DC_CRYPT_BANK } from '../banks/dcCrypt'
import { N, brass, coin, crash, crunch, glitch, hiss, kick, orch, osc, riser, scratch, snare, spinUp, sub808, tapeStop, vox, whoosh } from './dcWolKit'

/** The crypt bank: fetched with the comic bank when the set turns War of Light. */
export const CRYPT = new SampleBank(DC_CRYPT_BANK)
export const wantCrypt = () => wantBank(CRYPT)

export type Op = { dur?: number; attack?: number; release?: number; vel?: number; pan?: number; wet?: number }
export const c = (s: Synth, name: string, m: number, at: number, gain: number, o: Op = {}) => note(s, CRYPT, name, m, { at, gain, ...o })
/** A chord on one crypt instrument, spread a little across the speakers. */
export const chord = (s: Synth, name: string, ms: number[], at: number, gain: number, o: Op = {}) =>
  ms.forEach((m, i) => c(s, name, m, at + i * 0.008, gain / Math.sqrt(ms.length), { pan: (i - (ms.length - 1) / 2) * 0.25, ...o }))
/** The coffin lid: the orchestral bass drum with the comic kick under it for phones. */
export const lid = (s: Synth, at: number, g = 0.4) => { c(s, 'bassDrum', 36, at, g, { wet: 0.2 }); kick(s, at, g * 0.5, 44) }
/** Gravel off a shovel. */
const shovel = (s: Synth, at: number, g = 0.07, pan = 0) => hiss(s, { at, dur: 0.2, filter: 'lowpass', freq: 2600, to: 500, q: 1.5, gain: g, attack: 0.015, release: 0.12, pan })
/** A theremin: two sines a few cents apart gliding, so it wobbles. */
const theremin = (s: Synth, m: number, to: number, at: number, dur: number, g = 0.04) => {
  osc(s, { m, to, glide: dur * 0.75, at, dur, attack: 0.12, release: 0.35, gain: g, wet: 0.45 })
  osc(s, { m, to, glide: dur * 0.75, at, dur, attack: 0.12, release: 0.35, gain: g * 0.8, detune: 11, wet: 0.45 })
}

/** The keyword cues: moments, budgeted like a score (they're meant to stand out). */
export const DC_WOL_KEYWORD_CUES = ['devour', 'resurrect', 'dredge', 'undying', 'mill', 'delirium', 'tithe', 'evolve', 'madness@wol', 'surveil@wol',
  'recall', 'delve', 'entomb', 'ember', 'returned', 'willGain', 'willSpend', 'construct', 'slotDestroyed', 'cleared', 'owned']

const CUES: Record<string, CueFn> = {
  devour: s => {
    const bite = crunch(s, 4, 3)
    ;[0, 0.17].forEach((t, i) => { c(s, 'tomLo', 41, t, 0.32 - i * 0.04); kick(s, t, 0.3, 52); snare(bite, t, 0.12) })
    osc(bite, { type: 'sawtooth', m: N.G2, to: N.D1, at: 0, dur: 0.55, lp: 900, lpTo: 200, gain: 0.05, attack: 0.02 })
    osc(s, { hz: 650, toHz: 70, at: 0.36, dur: 0.18, gain: 0.08 })
    lid(s, 0.42, 0.42)
    chord(s, 'organ', [N.G2, N.Db3, N.G3], 0.42, 0.3, { dur: 0.6, release: 0.6, wet: 0.35 })
    c(s, 'choirAh', N.Db4, 0.44, 0.12, { dur: 0.5, release: 0.4, wet: 0.45 })
  },
  resurrect: s => {
    crash(s, 0, 0.45, 0.05, true)
    whoosh(s, 0, { dur: 0.45, gain: 0.035, from: 300, to: 3000 })
    lid(s, 0.45, 0.38)
    chord(s, 'choirAh', [N.G4, N.B4, N.D5], 0.45, 0.3, { dur: 1.1, attack: 0.04, release: 0.7, wet: 0.5 })
    brass(s, [N.G3, N.B3, N.D4], 0.45, { dur: 0.45, gain: 0.08 })
    orch(s, N.G4, 0.45, { gain: 0.07 })
    c(s, 'tubBell', N.D5, 0.47, 0.16, { wet: 0.45 })
  },
  dredge: s => {
    shovel(s, 0, 0.08, -0.3); c(s, 'tomLo', 41, 0.02, 0.2)
    shovel(s, 0.22, 0.07, 0.3); c(s, 'tomLo', 41, 0.24, 0.17)
    scratch(s, 0.44, { dur: 0.26, shape: [0.3, 1.8], gain: 0.05 })
    sub808(s, N.G2, 0.44, 0.5, 0.18, N.G1)
    chord(s, 'harpsi', [N.G3, N.Bb3, N.D4, N.G4], 0.62, 0.3)
  },
  undying: s => {
    spinUp(s, [N.G3, N.D4], 0, { dur: 0.3, gain: 0.05 })
    theremin(s, N.G4, N.D5, 0.08, 1, 0.045)
    c(s, 'choirOo', N.D5, 0.25, 0.18, { dur: 0.9, attack: 0.2, release: 0.6, wet: 0.55 })
    c(s, 'choirOo', N.G4, 0.25, 0.12, { dur: 0.9, attack: 0.2, release: 0.6, wet: 0.55 })
    kick(s, 0.3, 0.25, 44)
    c(s, 'musicBox', N.G6, 0.7, 0.1, { wet: 0.5 })
  },
  mill: s => {
    hiss(s, { at: 0, dur: 0.7, filter: 'lowpass', freq: 300, to: 3500, q: 1.2, attack: 0.5, release: 0.15, gain: 0.09, pan: -0.7, panTo: 0.7 })
    hiss(s, { at: 0.55, dur: 0.9, filter: 'highpass', freq: 2500, to: 800, attack: 0.01, release: 0.8, gain: 0.05, pan: 0.6, wet: 0.35 })
    lid(s, 0.55, 0.3)
    sub808(s, N.G1, 0.55, 0.6, 0.15)
    ;[N.D7, N.Bb6, N.G6, N.F6, N.D6, N.Bb5].forEach((m, i) => c(s, 'musicBox', m, 0.58 + i * 0.05, 0.09, { pan: 0.6 - i * 0.2, wet: 0.45 }))
  },
  delirium: s => {
    // the same phrase twice, the second 40 cents flat and on the other side: a music box that can't hold its tune
    ;[N.D6, N.Db6, N.G6, N.Fs6, N.Bb5].forEach((m, i) => {
      c(s, 'musicBox', m, i * 0.13, 0.1, { pan: -0.7, wet: 0.45 })
      c(s, 'musicBox', m - 1, i * 0.13 + 0.03, 0.07, { pan: 0.7, wet: 0.45 })
    })
    tapeStop(s, [N.G4, N.Db5], 0.2, { dur: 0.7, gain: 0.04 })
    glitch(s, [N.A5, N.Bb5, N.B5], 0.55, { dur: 0.3, gain: 0.035 })
    ;[-40, 40].forEach(d => osc(s, { type: 'triangle', m: N.Db4, at: 0.1, dur: 0.9, gain: 0.03, detune: d, attack: 0.2, wet: 0.4 }))
    c(s, 'tomLo', 41, 0, 0.2)
  },
  tithe: s => {
    ;[0, 0.07, 0.13, 0.2].forEach((t, i) => coin(s, t, 0.045 - i * 0.005, (i % 2 ? 0.4 : -0.4)))
    lid(s, 0.28, 0.32)
    chord(s, 'organ', [N.G2, N.D3, N.G3, N.Bb3, N.D4], 0.28, 0.32, { dur: 0.9, release: 0.8, wet: 0.45 })
    c(s, 'tubBell', N.G4, 0.3, 0.15, { wet: 0.45 })
  },
  evolve: s => {
    riser(s, N.G3, 0, 0.5, { gain: 0.03 })
    ;[[N.G2, N.D3, N.G3], [N.Bb2, N.F3, N.Bb3], [N.D3, N.A3, N.D4]].forEach((ch, i) => {
      chord(s, 'organ', ch, 0.5 + i * 0.15, 0.26 + i * 0.03, { dur: i === 2 ? 0.8 : 0.16, release: i === 2 ? 0.7 : 0.08, wet: 0.35 })
      c(s, 'bassDrum', 36, 0.5 + i * 0.15, 0.25 + i * 0.05)
    })
    orch(s, N.D4, 0.8, { gain: 0.08 })
    crash(s, 0.8, 0.9, 0.03)
  },
  'madness@wol': s => {
    ;[N.G5, N.Ab5, N.G5, N.Bb5, N.A5, N.Db6, N.C6, N.G6].forEach((m, i) => c(s, 'xylo', m, i * 0.045, 0.1, { pan: (i % 2 ? 0.4 : -0.4) }))
    brass(crunch(s, 4, 2.5), [N.G3, N.Db4], 0, { dur: 0.3, gain: 0.07 })
    ;[N.D5, N.Bb4, N.G4].forEach((m, i) => vox(s, [m], 0.38 + i * 0.12, { dur: 0.09, vowel: 'a', gain: 0.07, wet: 0.3 }))
    scratch(s, 0.36, { dur: 0.15, gain: 0.03 })
    kick(s, 0, 0.3)
  },
  recall: s => {
    tapeStop(s, [N.D4, N.G4], 0, { dur: 0.25, gain: 0.03 })
    whoosh(s, 0, { dur: 0.35, gain: 0.04, from: 3000, to: 400 })
    ;[N.D4, N.G4, N.B4, N.D5, N.G5].forEach((m, i) => c(s, 'harpsi', m, 0.18 + i * 0.05, 0.12, { pan: 0.5 - i * 0.25 }))
    kick(s, 0.42, 0.25)
  },
  delve: s => {
    ;[N.G3, N.D3, N.G2].forEach((m, i) => {
      shovel(s, i * 0.17, 0.08, i % 2 ? 0.4 : -0.4)
      c(s, 'tomLo', 45 - i * 4, i * 0.17 + 0.02, 0.22)
      c(s, 'harpsi', m, i * 0.17 + 0.03, 0.12)
    })
    sub808(s, N.G2, 0.45, 0.45, 0.16, N.G1)
  },
  entomb: s => {
    hiss(s, { at: 0, dur: 0.45, filter: 'bandpass', freq: 500, to: 160, q: 3, gain: 0.12, attack: 0.1, release: 0.1 })
    lid(s, 0.45, 0.45)
    c(s, 'choirOo', N.G3, 0.45, 0.16, { dur: 0.5, release: 0.5, wet: 0.55 })
  },
  ember: s => {
    ;[0, 0.04, 0.11, 0.15, 0.24].forEach((t, i) => hiss(s, { at: t, dur: 0.05, filter: 'highpass', freq: 3500 + i * 400, gain: 0.05, release: 0.03, pan: i % 2 ? 0.5 : -0.5 }))
    whoosh(s, 0.1, { dur: 0.4, gain: 0.03, from: 200, to: 1600 })
    c(s, 'tubBell', N.B4, 0.32, 0.12, { wet: 0.45 })
    chord(s, 'choirAh', [N.G4, N.B4], 0.32, 0.14, { dur: 0.45, attack: 0.1, release: 0.4, wet: 0.45 })
  },
  returned: s => {
    c(s, 'tubBell', N.D4, 0, 0.14, { wet: 0.45 })
    ;[N.G4, N.Bb4, N.D5, N.G5].forEach((m, i) => c(s, 'xylo', m, 0.12 + i * 0.07, 0.11, { pan: -0.45 + i * 0.3 }))
    c(s, 'choirOo', N.D5, 0.2, 0.12, { dur: 0.5, attack: 0.12, release: 0.4, wet: 0.5 })
  },
  willGain: s => {
    ;[N.G5, N.B5, N.D6].forEach((m, i) => c(s, 'musicBox', m, i * 0.07, 0.11, { wet: 0.35 }))
    osc(s, { m: N.G4, to: N.G5, glide: 0.2, at: 0, dur: 0.3, gain: 0.04, attack: 0.03, release: 0.12 })
  },
  willSpend: s => {
    ;[N.D6, N.B5, N.G5].forEach((m, i) => c(s, 'musicBox', m, i * 0.06, 0.1, { wet: 0.3 }))
    osc(s, { m: N.G5, to: N.G3, glide: 0.25, at: 0, dur: 0.32, gain: 0.045, release: 0.12 })
    kick(s, 0.24, 0.2)
  },
  construct: s => {
    riser(s, N.G3, 0, 0.3, { gain: 0.03 })
    lid(s, 0.3, 0.3)
    chord(s, 'harpsi', [N.G3, N.D4, N.G4], 0.3, 0.24)
    c(s, 'tubBell', N.G5, 0.31, 0.13, { wet: 0.4 })
  },
  slotDestroyed: s => {
    crash(s, 0, 0.4, 0.05)
    ;[N.G6, N.Db6, N.Ab5, N.D5].forEach((m, i) => c(s, 'xylo', m, i * 0.04, 0.1, { pan: i % 2 ? 0.5 : -0.5 }))
    sub808(s, N.G2, 0.05, 0.4, 0.16, N.G1)
  },
  cleared: s => {
    whoosh(s, 0, { dur: 0.5, gain: 0.05, from: 200, to: 4000 })
    ;[0.1, 0.19, 0.28, 0.37].forEach((t, i) => { c(s, 'tomLo', 41 + i * 3, t, 0.2); hiss(s, { at: t, dur: 0.08, filter: 'highpass', freq: 3000, gain: 0.04, release: 0.05 }) })
    lid(s, 0.5, 0.4)
    crash(s, 0.5, 0.8, 0.035)
    brass(s, [N.G3, N.B3, N.D4], 0.5, { dur: 0.45, gain: 0.08 })
    c(s, 'tubBell', N.G4, 0.52, 0.14, { wet: 0.45 })
  },
  owned: s => {
    c(s, 'tubBell', N.G3, 0, 0.18, { wet: 0.35 })
    snare(crunch(s, 4, 2), 0, 0.1)
    lid(s, 0, 0.35)
    ;[[N.D3, N.G3], [N.G3, N.D4]].forEach((ch, i) => brass(s, ch, 0.18 + i * 0.16, { dur: i ? 0.4 : 0.12, gain: 0.08 }))
  },
  'surveil@wol': s => {
    ;[N.G4, N.D5, N.G5].forEach((m, i) => c(s, 'harpsi', m, i * 0.09, 0.12, { pan: -0.3 + i * 0.3 }))
    c(s, 'tubBell', N.D4, 0.3, 0.08, { wet: 0.6 })
    whoosh(s, 0.05, { dur: 0.35, gain: 0.02 })
  },
}

/** Levels, set by the ear tool: every keyword about -31 dB, above a card landing (-35) and under a KA-BOOM (-27). */
const LEVEL: Record<string, number> = { devour: 0.75, dredge: 1.3, mill: 1.3, delirium: 1.8, 'madness@wol': 0.85, 'surveil@wol': 1.9 }
const vol = (s: Synth, k: number) => { const v = new Synth(s.ctx, s.out, s.gain * k, s.pitch, s.send, s.space); v.tag = s.tag; return v }
export const DC_WOL_KEYWORDS: Record<string, CueFn> = Object.fromEntries(Object.entries(CUES).map(([k, fn]) => [k, LEVEL[k] ? ((s, o) => fn(vol(s, LEVEL[k]), o)) as CueFn : fn]))
