// War of Light's Super-Villains: a score for each one's arrival (`villain:<id>`, the NEW SUPER-VILLAIN! reveal, on every
// phone) and its defeat (`defeat:<id>`, KA-BOOM on the defeater's phone). Both share one skeleton fitted to the screen,
// and each villain fills it with its own pedal, slam chord, motif and colour. The villains stand against the Oath: their
// music bends or breaks it (Krona plays the Oath itself, over the wrong bass). A defeat shatters the villain's motif and
// lets the Oath ring out in triumph.
//
// Arrival (about 4.5 s):
//   0.00–0.70  the approach: a timpani roll on the pedal, a noise riser, the choir swelling on the slam's top
//   0.70–0.74  near-silence
//   0.74       the slam (the cover coming down): timpani, horn, violins, low cellos, a crash and a glock
//   0.94–1.20  a First Appearance flourish (not for Nekron, who starts in play)
//   1.20–4.00  the villain's motif over a held pad, then the tail
// Defeat (about 3 s):
//   0.00–0.20  the slam chord swelling backwards
//   0.20       KA-BOOM: a victory hit on G
//   0.25–0.90  the motif shattering, falling in pizzicato and glock
//   0.90–1.26  the harp climbs as the card flies to the tray
//   1.26       the tray: the horn's fifths
//   1.30–3.00  the Oath, triumphant

import type { CueFn } from '../types'
import type { Synth } from '../synth'
import { chordOf, line, note } from '../sampler'
import { WOL, N, crash, lydian, oath, riser, run, whoosh } from './dcWolKit'
import { defeatCue, villainCue } from '../derive/dcCues'

const SLAM = 0.74, FLOURISH = 0.94, THEME = 1.2

interface Villain {
  /** the bass: the timpani roll, the cellos, the pad's root */
  pedal: number
  /** the slam's chord, low to high (three or four notes, the top at or above G4) */
  slam: number[]
  /** the motif: notes and lengths in steps */
  motif: [number, number][]
  step: number
  lead: string
  /** a voice doubling the motif an octave below, if any */
  under?: string
  /** the held pad under the motif */
  pad: string
  padNotes: number[]
  /** what only this villain does */
  colour?: (s: Synth) => void
  /** Nekron starts in play: no First Appearance */
  noFlourish?: boolean
}

function arrival(s: Synth, v: Villain) {
  // the approach
  note(s, WOL, 'timpRoll', v.pedal, { dur: 0.7, attack: 0.6, release: 0.05, vel: 0.5, gain: 0.32 })
  riser(s, { dur: 0.68, from: 300, to: 4000, gain: 0.04 })
  chordOf(s, WOL, 'choirOo', v.slam.slice(-2), { at: 0.1, dur: 0.6, attack: 0.5, release: 0.04, vel: 0.5, gain: 0.24 })
  // the slam
  note(s, WOL, 'timp', v.pedal, { at: SLAM, vel: 1, gain: 0.48, dur: 0.8, release: 0.4 })
  chordOf(s, WOL, 'horn', v.slam.slice(0, 2), { at: SLAM, dur: 0.5, attack: 0.008, release: 0.35, vel: 0.95, gain: 0.4 })
  chordOf(s, WOL, 'violins', v.slam.slice(-3), { at: SLAM, dur: 0.4, attack: 0.008, release: 0.3, vel: 0.9, gain: 0.32 })
  note(s, WOL, 'cellos', v.pedal, { at: SLAM, dur: 0.9, attack: 0.01, release: 0.5, vel: 0.85, gain: 0.36 })
  crash(s, { at: SLAM, dur: 1.2, gain: 0.045 })
  note(s, WOL, 'glock', v.slam[v.slam.length - 1] + 12, { at: SLAM, dur: 0.9, vel: 0.65, gain: 0.15, pan: 0.3 })
  // the First Appearance: the harp sweeps up the slam chord, glass answers
  if (!v.noFlourish) {
    run(s, 'harp', [...v.slam, v.slam[0] + 12, v.slam[1] + 12], { at: FLOURISH, step: 0.045, ring: 0.5, vel: 0.65, gain: 0.3, spread: 0.7 })
    whoosh(s, { at: FLOURISH, dur: 0.28, from: 700, to: 3500, gain: 0.025, pan: 0.3 })
  }
  // the theme
  chordOf(s, WOL, v.pad, v.padNotes, { at: THEME - 0.1, dur: 2.6, attack: 0.5, release: 0.9, vel: 0.45, gain: 0.22 })
  note(s, WOL, 'cellos', v.pedal, { at: THEME + 0.3, dur: 2.2, attack: 0.6, release: 0.9, vel: 0.45, gain: 0.26 })
  line(s, WOL, v.lead, v.motif, { at: THEME, step: v.step, release: 0.5, vel: 0.8, gain: 0.42 })
  if (v.under) line(s, WOL, v.under, v.motif.map(([m, b]) => [m - 12, b] as [number, number]), { at: THEME, step: v.step, release: 0.5, vel: 0.6, gain: 0.28 })
  v.colour?.(s)
}

function fall(s: Synth, v: Villain) {
  // the slam swelling backwards into the blow
  chordOf(s, WOL, 'violins', v.slam.slice(-3), { dur: 0.2, attack: 0.19, release: 0.03, vel: 0.7, gain: 0.26 })
  riser(s, { dur: 0.2, from: 600, to: 5000, gain: 0.04 })
  // KA-BOOM on G
  note(s, WOL, 'timp', N.G2, { at: 0.2, vel: 1, gain: 0.5, dur: 1, release: 0.5 })
  chordOf(s, WOL, 'horn', [N.G3, N.D4], { at: 0.2, dur: 0.4, attack: 0.008, release: 0.3, vel: 0.95, gain: 0.4 })
  note(s, WOL, 'cellos', N.G2, { at: 0.2, dur: 0.4, attack: 0.008, release: 0.3, vel: 0.9, gain: 0.32 })
  crash(s, { at: 0.2, dur: 1.4, gain: 0.05 })
  // the motif breaks apart: its first notes fall an octave, alternating pizzicato and glock
  v.motif.slice(0, 6).forEach(([m], i) => note(s, WOL, i % 2 ? 'glock' : 'pizz', i % 2 ? m + 12 - i : m - i, { at: 0.26 + i * 0.1, dur: 0.4, vel: 0.65 - i * 0.06, gain: i % 2 ? 0.12 : 0.3, pan: (i % 2 ? 0.3 : -0.3) }))
  // the card to the tray: the harp climbs G Lydian
  run(s, 'harp', lydian(N.G3, 8), { at: 0.9, step: 0.045, ring: 0.6, vel: 0.6, gain: 0.3, spread: 0.6 })
  // the tray: the fifths
  note(s, WOL, 'timp', N.G2, { at: 1.26, vel: 0.8, gain: 0.38, dur: 0.8, release: 0.4 })
  chordOf(s, WOL, 'horn', [N.G3, N.D4], { at: 1.26, dur: 1.5, attack: 0.02, release: 0.6, vel: 0.85, gain: 0.38 })
  // the Oath, triumphant
  note(s, WOL, 'cellos', N.G2, { at: 1.26, dur: 1.6, attack: 0.05, release: 0.6, vel: 0.7, gain: 0.32 })
  line(s, WOL, 'violins', oath(N.G4).map((m, i) => [m, i === 4 ? 6 : 1] as [number, number]), { at: 1.3, step: 0.12, attack: 0.02, release: 0.6, vel: 0.85, gain: 0.34 })
  chordOf(s, WOL, 'choirAh', [N.B4, N.D5], { at: 1.78, dur: 1.0, attack: 0.15, release: 0.6, vel: 0.6, gain: 0.24 })
  note(s, WOL, 'glock', N.D6, { at: 1.78, dur: 1.0, vel: 0.55, gain: 0.14, pan: 0.3 })
}

const steps = (ms: number[], len = 1): [number, number][] => ms.map(m => [m, len])

export const DC_WOL_VILLAINS: Record<string, Villain> = {
  /** Nekron, lord of the dead (in play from the start): a funeral march in G Phrygian, the chimes over the choir's
   *  lament, a heartbeat in the timpani. */
  wlSvNekron: {
    pedal: N.G2, slam: [N.G3, N.Ab3, N.D4, N.G4], noFlourish: true,
    motif: [[N.G4, 2], [N.Ab4, 2], [N.G4, 2], [N.F4, 1], [N.Eb4, 1], [N.D4, 4], [N.Eb4, 2], [N.D4, 6]], step: 0.13,
    lead: 'chimes', pad: 'choirOo', padNotes: [N.G3, N.Bb3, N.D4],
    colour: s => [1.4, 1.53, 2.1, 2.23, 2.8, 2.93].forEach(t => note(s, WOL, 'timp', N.G2, { at: t, vel: 0.4, gain: 0.2, dur: 0.4 })),
  },
  /** Agent Orange, greed: a clarinet climbing chromatically, grabbing more, with pizzicato snatches under each grab. */
  wlSvAgentOrange: {
    pedal: N.A2, slam: [N.A3, N.Eb4, N.A4, N.C5],
    motif: steps([N.A4, N.Bb4, N.B4, N.C5, N.Cs5, N.D5, N.Eb5, N.E5, N.F5, N.Fs5]).concat([[N.A5, 4]]), step: 0.14,
    lead: 'clarinet', pad: 'violas', padNotes: [N.A3, N.Eb4],
    colour: s => [1.2, 1.48, 1.76, 2.04].forEach((t, i) => note(s, WOL, 'pizz', N.A3 + i, { at: t, dur: 0.3, vel: 0.6, gain: 0.26 })),
  },
  /** The Butcher, rage: stamping G Phrygian dominant on the horn and cellos, timpani on the first stamps. */
  wlSvButcher: {
    pedal: N.G2, slam: [N.G3, N.B3, N.D4, N.Ab4],
    motif: [[N.G3, 1], [N.G3, 1], [N.Bb3, 2], [N.G3, 1], [N.G3, 1], [N.C4, 2], [N.Bb3, 1], [N.Ab3, 1], [N.G3, 4]], step: 0.13,
    lead: 'horn', under: 'cellos', pad: 'violas', padNotes: [N.Ab3],
    colour: s => [1.2, 1.72].forEach(t => note(s, WOL, 'timp', N.G2, { at: t, vel: 0.6, gain: 0.28, dur: 0.3 })),
  },
  /** Relic, the light's end: violas worry an octatonic figure over E while glass and glock clink like failing machines. */
  wlSvRelic: {
    pedal: N.E2, slam: [N.E3, N.Bb3, N.G4, N.Cs5],
    motif: [[N.E4, 1], [N.F4, 1], [N.G4, 1], [N.Ab4, 1], [N.Bb4, 2], [N.Ab4, 1], [N.G4, 1], [N.E4, 4]], step: 0.15,
    lead: 'violas', pad: 'vibesBowed', padNotes: [N.Bb3, N.E4],
    colour: s => [1.5, 1.95, 2.4, 2.85].forEach((t, i) => note(s, WOL, i % 2 ? 'glass' : 'glock', i % 2 ? N.Cs5 : N.G6, { at: t, dur: 0.4, vel: 0.5, gain: i % 2 ? 0.12 : 0.1, pan: i % 2 ? -0.4 : 0.4 })),
  },
  /** Atrocitus unbound: the horn's oath of rage in D Phrygian dominant, cellos doubling, the violins' broken B flat. */
  wlSvAtrocitus: {
    pedal: N.D2, slam: [N.D3, N.Eb3, N.Fs4, N.A4],
    motif: [[N.D4, 2], [N.Eb4, 2], [N.D4, 1], [N.Fs4, 2], [N.Eb4, 1], [N.D4, 2], [N.G4, 2], [N.Fs4, 4]], step: 0.13,
    lead: 'horn', under: 'cellos', pad: 'choirAh', padNotes: [N.D4, N.A4],
    colour: s => note(s, WOL, 'violins', N.Bb4, { at: 2.4, dur: 0.6, attack: 0.01, release: 0.4, vel: 0.8, gain: 0.26 }),
  },
  /** Parallax, fear itself: a whole-tone flute wavering over glass, violins trembling a tritone apart. */
  wlSvParallax: {
    pedal: N.Fs2, slam: [N.Fs3, N.C4, N.E4, N.Bb4],
    motif: [[N.Fs5, 3], [N.Gs5, 3], [N.As5, 2], [N.Gs5, 2], [N.C6, 3], [N.As5, 3], [N.Fs5, 4]], step: 0.12,
    lead: 'flute', pad: 'glass', padNotes: [N.C5, N.Fs5],
    colour: s => line(s, WOL, 'violins', Array.from({ length: 12 }, (_, i) => [i % 2 ? N.C5 : N.Fs4, 1] as [number, number]), { at: 1.3, step: 0.09, attack: 0.01, release: 0.12, vel: 0.4, gain: 0.16, pan: -0.3 }),
  },
  /** Krona, who would see the beginning: the Oath itself, proud on the horn, over A flat, the wrong bass. */
  wlSvKrona: {
    pedal: N.Ab2, slam: [N.Ab3, N.D4, N.G4, N.Cs5],
    motif: oath(N.G4).map((m, i) => [m, i === 4 ? 5 : 2] as [number, number]), step: 0.13,
    lead: 'horn', under: 'cellos', pad: 'choirOo', padNotes: [N.Ab3, N.C4],
    colour: s => note(s, WOL, 'glass', N.D6, { at: 2.4, dur: 1.4, attack: 0.4, release: 0.6, vel: 0.45, gain: 0.12 }),
  },
  /** Superboy-Prime, a hero's fanfare gone wrong: B flat major on the horn, cracking onto E, the brass clusters. */
  wlSvSuperboyPrime: {
    pedal: N.Bb2, slam: [N.Bb3, N.D4, N.E4, N.F4],
    motif: [[N.Bb3, 1], [N.D4, 1], [N.F4, 2], [N.Bb4, 2], [N.A4, 1], [N.E4, 3], [N.Eb4, 1], [N.Bb3, 4]], step: 0.14,
    lead: 'horn', pad: 'violins', padNotes: [N.D5, N.E5],
    colour: s => chordOf(s, WOL, 'violins', [N.E4, N.F4, N.Bb4], { at: 2.2, dur: 0.3, attack: 0.008, release: 0.25, vel: 0.85, gain: 0.26 }),
  },
  /** Volthoom, the first Lantern: the choir climbs a twelve-tone row, bowed vibraphone ringing each step. */
  wlSvVolthoom: {
    pedal: N.G2, slam: [N.G3, N.Cs4, N.Fs4, N.C5],
    motif: steps([N.G4, N.C5, N.F5, N.Bb4, N.Eb5, N.Ab4, N.Cs5, N.Fs5, N.B4]).concat([[N.E5, 4]]), step: 0.15,
    lead: 'choirAh', pad: 'vibesBowed', padNotes: [N.G4, N.Cs5],
    colour: s => run(s, 'glock', [N.G6, N.Cs6, N.Fs6, N.C6], { at: 2.4, step: 0.12, ring: 0.5, vel: 0.45, gain: 0.1, spread: 0.8 }),
  },
  /** The Anti-Monitor, the end of worlds: the horn falls in octaves from C, chimes tolling, the choir a cluster. */
  wlSvAntiMonitor: {
    pedal: N.C2, slam: [N.C3, N.Db4, N.G4, N.Ab4],
    motif: [[N.C5, 3], [N.Fs4, 3], [N.C4, 3], [N.Fs3, 3], [N.C3, 6]], step: 0.13,
    lead: 'horn', under: 'cellos', pad: 'choirAh', padNotes: [N.Db4, N.G4],
    colour: s => [1.2, 1.97, 2.75].forEach((t, i) => note(s, WOL, 'chimes', N.C5 - 6 * i, { at: t, dur: 1, vel: 0.6, gain: 0.24 })),
  },
}

export const DC_WOL_VILLAIN_CUES: Record<string, CueFn> = Object.fromEntries(Object.entries(DC_WOL_VILLAINS).flatMap(([id, v]) => [
  [villainCue(id), (s: Synth) => arrival(s, v)],
  [defeatCue(id), (s: Synth) => fall(s, v)],
]))
