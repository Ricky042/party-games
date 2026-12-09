// War of Light's Super-Villains, in the comic kit: a score for each one's arrival (`villain:<id>`, the NEW
// SUPER-VILLAIN! reveal, on every phone) and its defeat (`defeat:<id>`, KA-BOOM on the defeater's phone). Both share
// one skeleton fitted to the screen; each villain fills it with its own bass note, slam chord, motif, timbre, drum
// pattern and a colour for its ability. Villains bend the set's G minor: A flat (dread), the tritone (fear).
//
// Arrival (about 4.5 s):
//   0.00–0.70  the approach: a siren saw climbing, noise swelling, snare ticks speeding up
//   0.70–0.74  the gutter
//   0.74       the slam (the cover coming down): a big crunched POW on the villain's chord
//   0.94–1.20  First Appearance: a scratch and a glitch (not for Nekron, who starts in play)
//   1.20–3.60  one bar of the villain's groove (16 sixteenths): its drums, its 808, its motif
//   3.60–4.50  the tail: the chord winds down, one last 808
// Defeat (about 3 s):
//   0.00–0.18  the slam chord swelling backwards, snare ticks
//   0.20       KA-BOOM: a big POW on G minor
//   0.25–0.90  the motif shattered: crunched chops, each falling, while the villain's bass winds down
//   0.90–1.26  the card flies to the tray: a whoosh up and a spin-back scratch
//   1.26–3.00  the victory: kick and clap, the set's hook in double time, ending on a Gm9 stab thrown into the room

import type { CueFn } from '../types'
import type { Synth } from '../synth'
import {
  GM9, HOOK, N, S, T, WIKA, bell, brass, orch, trumpet, clap, coin, crash, crunch, gate, glitch, hat, impact, kick, lead, osc, pluck, rim,
  riser, scratch, snare, spinUp, splat, stab, sub808, supersaw, tapeStop, thwip, vox, whoosh,
} from './dcWolKit'
import { defeatCue, villainCue } from '../derive/dcCues'
import { c as crypt, chord as cchord, lid } from './dcWolKeywords'

const SLAM = 0.74, FLOURISH = 0.94, GROOVE = 1.2, TAIL = 3.6

type Timbre = (s: Synth, m: number, at: number, dur: number) => void

interface Beat {
  /** sixteenths of the bar (0..15) */
  k?: number[]
  sn?: number[]
  cl?: number[]
  rim?: number[]
  /** hats: every `h` thirty-seconds (2 = sixteenths, 4 = eighths, 8/3 = triplets) */
  h?: number
  wet?: number
}

interface Villain {
  /** the 808's note */
  pedal: number
  /** the slam chord, low to high */
  slam: number[]
  motif: [number, number][]
  step: number
  timbre: Timbre
  beat: Beat
  /** the timbre goes through the crunch bus */
  crushed?: boolean
  colour?: (s: Synth) => void
  noFlourish?: boolean
}

function drums(s: Synth, at: number, b: Beat) {
  for (const k of b.k ?? []) kick(s, at + k * S, 0.4)
  for (const k of b.sn ?? []) snare(s, at + k * S, 0.2, { wet: b.wet })
  for (const k of b.cl ?? []) clap(s, at + k * S, 0.16, { wet: b.wet })
  for (const k of b.rim ?? []) rim(s, at + k * S, 0.05, ((k % 3) - 1) * 0.3)
  if (b.h) for (let t = 0; t < 32; t += b.h) hat(s, at + t * T / 2 + (Math.round(t) % 4 === 2 ? 0.012 : 0), false, Math.round(t) % 4 === 0 ? 0.03 : 0.018)
}

function arrival(s: Synth, v: Villain) {
  const top = v.slam[v.slam.length - 1]
  // the approach
  riser(s, v.pedal + 24, 0, SLAM - 0.04, { gain: 0.05 })
  osc(s, { type: 'sawtooth', m: top, to: top + 12, dur: SLAM - 0.04, lp: 600, lpTo: 4000, attack: 0.5, release: 0.02, gain: 0.03, pan: -0.2 })
  // the slam
  impact(s, v.pedal, v.slam, SLAM, { big: true, crash: 1.2 })
  // the graveyard under it: the organ on the slam and a bell tolling the pedal (meshes with the keywords)
  cchord(s, 'organ', v.slam, SLAM, 0.22, { dur: 1.2, release: 0.8, wet: 0.4 })
  crypt(s, 'tubBell', v.pedal + 24, SLAM, 0.14, { wet: 0.5 })
  // First Appearance
  if (!v.noFlourish) {
    scratch(s, FLOURISH, { dur: 0.13, gain: 0.04 })
    scratch(s, FLOURISH + 0.13, { dur: 0.13, shape: WIKA.slice().reverse(), gain: 0.04 })
    glitch(s, v.slam, FLOURISH + 0.05, { dur: 0.2, gain: 0.03 })
  }
  // the groove
  drums(s, GROOVE, v.beat)
  for (const k of v.beat.k ?? [0]) sub808(s, v.pedal, GROOVE + k * S, 0.45, 0.24)
  const voice = v.crushed ? crunch(s, 4, 3) : s
  let t = GROOVE
  for (const [m, len] of v.motif) { v.timbre(voice, m, t, len * v.step); t += len * v.step }
  v.colour?.(s)
  // the tail
  tapeStop(s, v.slam.slice(-2), TAIL, { dur: 0.6, gain: 0.06 })
  sub808(s, v.pedal, TAIL + 0.3, 0.6, 0.22)
  crypt(s, 'tubBell', v.pedal + 24, TAIL + 0.3, 0.09, { wet: 0.6 })
}

function fall(s: Synth, v: Villain) {
  // the slam swelling backwards into the blow
  stab(s, v.slam, 0, { dur: 0.18, attack: 0.17, release: 0.01, gain: 0.07 })
  crash(s, 0, 0.18, 0.04, true)
  for (let k = 0; k < 5; k++) snare(s, k * 0.035, 0.05 + k * 0.02)
  // KA-BOOM
  impact(s, N.G1, [N.G3, N.D4, N.F4, N.A4], 0.2, { big: true, crash: 1.4, wave: 'square' })
  // the motif shattered
  const c = crunch(s, 4, 4)
  v.motif.slice(0, 6).forEach(([m], i) => pluck(c, m - i * 2, 0.27 + i * 0.1, { wave: 'sawtooth', dur: 0.09, cut: 4000 - i * 400, gain: 0.07 - i * 0.007, pan: i % 2 ? 0.4 : -0.4 }))
  tapeStop(s, [v.pedal + 24], 0.3, { dur: 0.55, gain: 0.07 })
  // to the tray
  whoosh(s, 0.9, { dur: 0.34, from: 600, to: 4000, gain: 0.04, pan: -0.3, panTo: 0.4 })
  scratch(s, 0.98, { dur: 0.26, shape: [1.8, 0.5, 1.2, 0.3], gain: 0.035 })
  lid(s, 1.2, 0.3)   // into the grave: the coffin lid
  // the victory
  const V = 1.26
  ;[0, 4, 8, 12].forEach(k => kick(s, V + k * T, k ? 0.3 : 0.45))
  ;[4, 12].forEach(k => clap(s, V + k * T, 0.18))
  for (let k = 0; k < 16; k++) hat(s, V + k * T, false, 0.018)
  sub808(s, N.G1, V, 0.5, 0.26)
  sub808(s, N.D2, V + 8 * T, 0.4, 0.2)
  HOOK.forEach(([m, at, len]) => trumpet(s, m, V + at * T, { dur: len * T + 0.03, gain: 0.06 }))
  brass(s, GM9.slice(1).map(m => m + 12), V + 16 * T, { dur: 0.4, gain: 0.1, wet: 0.45 })
  orch(s, N.G4, V + 16 * T, { gain: 0.08, wet: 0.4 })
  kick(s, V + 16 * T, 0.4)
  crash(s, V + 16 * T, 1, 0.04)
  cchord(s, 'choirAh', [N.G4, N.B4, N.D5], V + 16 * T, 0.2, { dur: 0.9, attack: 0.03, release: 0.7, wet: 0.5 })
  crypt(s, 'tubBell', N.G5, V + 16 * T, 0.1, { wet: 0.5 })
}

// ── timbres ──
const fmBell = (ratio: number): Timbre => (s, m, at, d) => bell(s, m, at, { ratio, index: 2.5, dur: Math.max(0.2, d), gain: 0.07 })
const square: Timbre = (s, m, at, d) => pluck(s, m, at, { dur: d * 0.9, cut: 3500, gain: 0.07 })
const sawStab: Timbre = (s, m, at, d) => stab(s, [m, m + 12], at, { dur: d * 0.85, gain: 0.09, bright: 0.6 })
const sawLead: Timbre = (s, m, at, d) => lead(s, m, at, { dur: d, wave: 'sawtooth', gain: 0.07 })
const superLead: Timbre = (s, m, at, d) => supersaw(s, [m], at, { dur: d + 0.02, attack: 0.01, gain: 0.08 })

const ones = (ms: number[], len = 1): [number, number][] => ms.map(m => [m, len])

export const DC_WOL_VILLAINS: Record<string, Villain> = {
  /** Nekron, lord of the dead (in play from the start): a crushed bell's lament over a funeral trap beat, kick on one,
   *  snare on three in a big room; a heartbeat, and five ghosts spinning up in the tail (Resurrect 5). */
  wlSvNekron: {
    pedal: N.G1, slam: [N.G3, N.Ab3, N.D4, N.G4], noFlourish: true, crushed: true,
    motif: [[N.G4, 2], [N.Ab4, 2], [N.G4, 2], [N.F4, 1], [N.Eb4, 1], [N.D4, 4], [N.Eb4, 2], [N.D4, 2]], step: S,
    timbre: fmBell(1.4), beat: { k: [0, 10], sn: [8], h: 4, wet: 0.4 },
    colour: s => {
      ;[1.8, 1.92].forEach(t => sub808(s, N.G1, t, 0.2, 0.15))
      ;[N.G4, N.Bb4, N.D5, N.F5, N.G5].forEach((m, i) => spinUp(s, [m], 3.7 + i * 0.12, { dur: 0.15, gain: 0.03, wave: 'triangle' }))
    },
  },
  /** Agent Orange, greed: a square pluck grabbing up chromatically over bouncy sixteenth hats; scratches snatch, two
   *  coins (gain 2), and a sour buzz at the end (the Weakness he leaves). */
  wlSvAgentOrange: {
    pedal: N.A1, slam: [N.A3, N.Eb4, N.A4, N.C5],
    motif: ones([N.A4, N.Bb4, N.B4, N.C5, N.Cs5, N.D5, N.Eb5, N.E5, N.F5, N.Fs5]).concat([[N.A5, 4]]), step: S,
    timbre: square, beat: { k: [0, 6, 10], sn: [4, 12], h: 2 },
    colour: s => {
      ;[1.5, 1.95].forEach(t => scratch(s, t, { dur: 0.1, shape: [0.5, 1.6], gain: 0.03 }))
      coin(s, 2.4, 0.05); coin(s, 3.0, 0.05, -0.2)
      ;[N.A3, N.Bb3].forEach(m => osc(s, { type: 'sawtooth', m, dur: 0.4, lp: 1200, gain: 0.04, at: 3.3 }))
    },
  },
  /** The Butcher, rage: a stamping saw-brass line, double kicks and a clap stomp; the cleaver chops twice. */
  wlSvButcher: {
    pedal: N.G1, slam: [N.G3, N.B3, N.D4, N.Ab4], crushed: true,
    motif: [[N.G3, 1], [N.G3, 1], [N.Bb3, 2], [N.G3, 1], [N.G3, 1], [N.C4, 2], [N.Bb3, 1], [N.Ab3, 1], [N.G3, 4]], step: S,
    timbre: sawStab, beat: { k: [0, 1, 8, 9], cl: [4, 12], h: 4 },
    colour: s => [1.2, 1.72].forEach(t => { s.metal(1400, { at: t, dur: 0.2, gain: 0.05, wet: 0.1 }); splat(s, t, 0.06) }),
  },
  /** Relic, the light's end: a bitcrushed square worrying an octatonic figure over mechanical rims; glitches, and two
   *  power-downs (the commanders he knocks out). */
  wlSvRelic: {
    pedal: N.E1, slam: [N.E3, N.Bb3, N.G4, N.Cs5], crushed: true,
    motif: [[N.E4, 1], [N.F4, 1], [N.G4, 1], [N.Ab4, 1], [N.Bb4, 2], [N.Ab4, 1], [N.G4, 1], [N.E4, 4]], step: S,
    timbre: square, beat: { k: [0, 8], rim: [2, 3, 6, 7, 10, 11, 14, 15], sn: [12] },
    colour: s => { glitch(s, [N.E5, N.Bb5, N.G5], 1.9, { dur: 0.25, gain: 0.03 }); [2.4, 3.3].forEach(t => tapeStop(s, [N.E4, N.Bb4], t, { dur: 0.35, gain: 0.05, wave: 'square' })) },
  },
  /** Atrocitus unbound: a crunched saw oath of rage over a growling reese and a heavy half-time beat; a ROAR. */
  wlSvAtrocitus: {
    pedal: N.D1, slam: [N.D3, N.Eb3, N.Fs4, N.A4], crushed: true,
    motif: [[N.D4, 2], [N.Eb4, 2], [N.D4, 1], [N.Fs4, 2], [N.Eb4, 1], [N.D4, 2], [N.G4, 2], [N.Fs4, 4]], step: S,
    timbre: sawLead, beat: { k: [0, 3, 10], sn: [8], h: 4 },
    colour: s => {
      ;[-14, 14].forEach(d => osc(s, { type: 'sawtooth', m: N.D2, dur: 2.2, lp: 400, lpTo: 900, q: 3, gain: 0.045, at: 1.25, detune: d, attack: 0.2, release: 0.3 }))
      vox(s, [N.A4], 2.4, { dur: 0.6, vowel: 'a', to: 'o', gain: 0.12 })
      osc(s, { type: 'sawtooth', m: N.A3, to: N.D3, dur: 0.6, lp: 1500, gain: 0.04, at: 2.4 })
    },
  },
  /** Parallax, fear itself: a wavering whole-tone saw over skittering triplet hats; the second half stutters
   *  (Madness). */
  wlSvParallax: {
    pedal: N.Fs1, slam: [N.Fs3, N.C4, N.E4, N.Bb4],
    motif: [[N.Fs5, 3], [N.Gs5, 3], [N.As5, 2], [N.Gs5, 2], [N.C6, 3], [N.As5, 3]], step: S,
    timbre: (s, m, at, d) => osc(s, { type: 'sawtooth', m, dur: d, lp: 3000, gain: 0.05, at, attack: 0.02, release: 0.05, detune: ((m * 7) % 5 - 2) * 12 }),
    beat: { k: [0, 7], sn: [12], h: 8 / 3 },
    colour: s => { const g = gate(s, 2.4, 1.2, T / 2); [N.Fs4, N.C5, N.Fs4, N.C5].forEach((m, i) => osc(g, { type: 'sawtooth', m, dur: 0.3, lp: 2500, gain: 0.04, at: 2.4 + i * 0.3, release: 0.05 })) },
  },
  /** Krona, who would see the beginning: he steals the set's own hook on a supersaw, over the wrong bass (A flat) and a
   *  four-on-the-floor; a reverse swell and seven glints. */
  wlSvKrona: {
    pedal: N.Ab1, slam: [N.Ab3, N.D4, N.G4, N.Cs5],
    motif: HOOK.map(([m, , len]) => [m, len] as [number, number]), step: S * 0.9,
    timbre: superLead, beat: { k: [0, 4, 8, 12], cl: [4, 12], h: 4 },
    colour: s => { crash(s, 3.0, 0.6, 0.04, true); for (let i = 0; i < 7; i++) thwip(s, 3.6 + i * 0.07, { from: 1500, to: 3000 + i * 300, gain: 0.025, pan: -0.6 + i * 0.2 }) },
  },
  /** Superboy-Prime, a hero's fanfare gone wrong: a bright B flat stab arpeggio cracking onto E; SMASH. */
  wlSvSuperboyPrime: {
    pedal: N.Bb1, slam: [N.Bb3, N.D4, N.E4, N.F4],
    motif: [[N.Bb3, 1], [N.D4, 1], [N.F4, 2], [N.Bb4, 2], [N.A4, 1], [N.E4, 3], [N.Eb4, 1], [N.Bb3, 4]], step: S,
    timbre: (s, m, at, d) => stab(s, [m, m + 12], at, { wave: 'square', dur: d * 0.85, gain: 0.08 }),
    beat: { k: [0, 6, 8], sn: [4, 12], h: 4 },
    colour: s => impact(s, N.E1, [N.E4, N.F4, N.Bb4], 2.2, { gain: 0.6 }),
  },
  /** Volthoom, the first Lantern: a twelve-tone row on a glassy FM pluck, every note somewhere else in the room, over a
   *  deep 808 and almost no beat; two coins falling lower (his tax). */
  wlSvVolthoom: {
    pedal: N.G1, slam: [N.G3, N.Cs4, N.Fs4, N.C5],
    motif: ones([N.G4, N.C5, N.F5, N.Bb4, N.Eb5, N.Ab4, N.Cs5, N.Fs5, N.B4, N.E5, N.A4, N.D5], 1.2), step: S,
    timbre: (s, m, at, d) => bell(s, m, at, { ratio: 2.01, index: 1.5, dur: d + 0.2, gain: 0.06, pan: (((m * 5) % 7) - 3) * 0.25 }),
    beat: { k: [0], rim: [12] },
    colour: s => { pluck(s, N.C6, 3.6, { cut: 6000, gain: 0.04 }); pluck(s, N.Fs5, 3.8, { cut: 6000, gain: 0.04 }) },
  },
  /** The Anti-Monitor, the end of worlds: a supersaw falling in octaves and tritones, an 808 dropping, a gated snare,
   *  three gongs; then everything winds down to silence. */
  wlSvAntiMonitor: {
    pedal: N.C1, slam: [N.C3, N.Db4, N.G4, N.Ab4],
    motif: [[N.C5, 3], [N.Fs4, 3], [N.C4, 3], [N.Fs3, 3], [N.C3, 4]], step: S,
    timbre: superLead, beat: { k: [0, 10], sn: [8], h: 4, wet: 0.5 },
    colour: s => [1.2, 1.97, 2.75].forEach((t, i) => s.gong(523 / Math.pow(2, i / 2), { at: t, dur: 1.4, gain: 0.07, wet: 0.3 })),
  },
}

/** Emerald Dawn's eighteen play one of the ten scores each, the nearest in temper (their own come with its cinematics). */
const ED_SCORES: Record<string, string[]> = {
  Nekron: ['BlackHand', 'BlackRacer'], AgentOrange: ['Brainiac', 'LexLuthor'], Butcher: ['Lobo', 'Doomsday'], Relic: ['CyborgSuperman', 'Controllers'],
  Atrocitus: ['Trigon', 'KanjarRo'], Parallax: ['Sinestro', 'PsychoPirate'], Krona: ['AbraKadabra', 'Grodd'], SuperboyPrime: ['VandalSavage'],
  Volthoom: ['Eclipso'], AntiMonitor: ['Darkseid', 'Ranx'],
}
const ED_VILLAINS: [string, Villain][] = Object.entries(ED_SCORES).flatMap(([from, ids]) => ids.map((id): [string, Villain] => ['wlbSv' + id, DC_WOL_VILLAINS['wlSv' + from]]))

export const DC_WOL_VILLAIN_CUES: Record<string, CueFn> = Object.fromEntries([...Object.entries(DC_WOL_VILLAINS), ...ED_VILLAINS].flatMap(([id, v]) => [
  [villainCue(id), (s: Synth) => arrival(s, v)],
  [defeatCue(id), (s: Synth) => fall(s, v)],
]))
