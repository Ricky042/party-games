// War of Light's ambience bed ("lantern"), on the recorded bank: space between the stars of the Lantern corps. It is
// booked in 16-second sections, each a little ahead, over War of Light's G pedal, and between them come rare events: a
// cell of the Oath on a flute or clarinet, harp fifths, glockenspiel stars, a glass swell, a Lantern ring far off (the
// rings live on here, since only six corps have commanders), a chime's toll.
//
// The bed's synth is tagged 'bed', so its notes are the first to go when a cue needs voices (sampler.ts), and it runs
// on its own bus, so stopping it fades out what is already booked. An instrument not loaded yet is left out (a bed
// never plays stand-ins); the quiet sines under it play from the start. Sections and events are pure functions of a
// Synth and a time, so the bed tool (tools/audio/bed.ts) renders minutes of it offline.

import type { AmbienceFn } from '../types'
import { Synth } from '../synth'
import { chordOf, line, midiHz, note } from '../sampler'
import { WOL, N, fifths, lydian, oath, run, sigh } from './dcWolKit'
import { DC_CORPS, ringCue } from '../derive/dcCues'
import { DC_WOL_SAMPLED } from './dcWol'

export const SECTION = 16
const ready = (inst: string) => WOL.ready(inst)

/** The pads over G, one per section in turn: B/F#, A/E, C#/E, B/D (the Oath's colours of G Lydian). */
const PADS = [[N.B3, N.Fs4], [N.A3, N.E4], [N.Cs4, N.E4], [N.B3, N.D4]]
const PAD_VOICES = ['choirOo', 'vibesBowed', 'violas']

/** A sine held level: a linear swell in, held, a linear fade out over the same time (so two overlap evenly). */
function held(s: Synth, midi: number, o: { at: number; dur: number; fade: number; gain: number; wet?: number; vibrato?: number }) {
  const { ctx } = s, t = ctx.currentTime + o.at
  const osc = ctx.createOscillator(), g = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.value = s.hz(midiHz(midi))
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(o.gain * s.gain, t + o.fade)
  g.gain.setValueAtTime(o.gain * s.gain, t + o.dur - o.fade)
  g.gain.linearRampToValueAtTime(0, t + o.dur)
  if (o.vibrato) {
    const lfo = ctx.createOscillator(), lg = ctx.createGain()
    lfo.frequency.value = 0.2; lg.gain.value = o.vibrato
    lfo.connect(lg).connect(osc.frequency)
    lfo.start(t); lfo.stop(t + o.dur + 0.05)
  }
  osc.connect(g)
  s.route(g, { wet: o.wet })
  osc.start(t); osc.stop(t + o.dur + 0.05)
}

/** Book section `i` of the bed, starting `at` seconds from now. */
export function lanternSection(s: Synth, i: number, at: number) {
  // the pedal: low sines always, the cellos once loaded; each section's fade out is the next one's fade in
  held(s, N.G1, { at, dur: SECTION + 3, fade: 3, gain: 0.03 })
  held(s, N.D2, { at, dur: SECTION + 3, fade: 3, gain: 0.018 })
  if (ready('cellos')) note(s, WOL, 'cellos', N.G2, { at, dur: SECTION, attack: 3, release: 3, vel: 0.4, gain: 0.13 })
  // the pad over G, its colour and voice changing section by section
  const pad = PAD_VOICES[i % PAD_VOICES.length]
  if (ready(pad)) chordOf(s, WOL, pad, [N.G3, ...PADS[i % PADS.length]], { at: at + 0.5, dur: SECTION, attack: 4, release: 4, vel: 0.35, gain: 0.11 })
  // a synthesized shimmer high above, and the solar wind
  ;[N.D5, N.Fs5].forEach((m, k) => held(s, m, { at: at + 2 + k, dur: SECTION - 2, fade: 4, gain: 0.005, vibrato: 1.5, wet: 0.8 }))
  if (i % 2) s.noise({ at: at + 4, dur: 8, freq: 500, to: 1500, q: 2, attack: 4, gain: 0.006, wet: 0.8, pan: (i % 4) - 2 > 0 ? 0.5 : -0.5 })
}

export const LANTERN_EVENTS = ['oath', 'harp', 'glock', 'glass', 'ring', 'chimes'] as const
export type LanternEvent = typeof LANTERN_EVENTS[number]
const WEIGHTS: Record<LanternEvent, number> = { oath: 0.25, harp: 0.15, glock: 0.2, glass: 0.15, ring: 0.18, chimes: 0.07 }

/** Pick an event by weight from a random number in 0..1. */
export const pickEvent = (r: number): LanternEvent => {
  let acc = 0
  for (const k of LANTERN_EVENTS) { acc += WEIGHTS[k]; if (r < acc) return k }
  return 'oath'
}

/** Play one event `at` seconds from now; `far` is the bed's quieter synth for the distant rings; `r` picks the variant. */
export function lanternEvent(s: Synth, far: Synth, kind: LanternEvent, at: number, r = 0.5) {
  const pan = r * 1.4 - 0.7
  if (kind === 'oath') {
    const inst = r < 0.5 ? 'flute' : 'clarinet'
    const cell = [oath(N.G4).slice(0, 3), sigh(N.G4), fifths(N.G4)][Math.floor(r * 3) % 3]
    if (ready(inst)) line(s, WOL, inst, cell.map((m, k) => [m, k === cell.length - 1 ? 3 : 1] as [number, number]), { at, step: 0.45, attack: 0.15, release: 1, vel: 0.4, gain: 0.15, pan })
  } else if (kind === 'harp') {
    if (ready('harp')) run(s, 'harp', fifths(N.G3), { at, step: 0.25, ring: 2, vel: 0.45, gain: 0.14, pan, spread: 0.4 })
  } else if (kind === 'glock') {
    const high = lydian(N.G5, 7)
    if (ready('glock')) run(s, 'glock', [0, 1, 2].map(k => high[Math.floor(r * 7 + k * 3) % 7]), { at, step: 0.6, ring: 1.5, vel: 0.35, gain: 0.06, pan, spread: 1 })
  } else if (kind === 'glass') {
    if (ready('glass')) note(s, WOL, 'glass', [N.B5, N.D5, N.Cs5][Math.floor(r * 3) % 3], { at, dur: 4, attack: 1.5, release: 2, vel: 0.4, gain: 0.07, pan })
  } else if (kind === 'ring') {
    const corps = DC_CORPS[Math.floor(r * DC_CORPS.length) % DC_CORPS.length]
    const cue = DC_WOL_SAMPLED[ringCue(corps)]
    if (cue) cue(far, {})                                                  // a ring plays now: callers pass at 0
  } else if (ready('chimes')) {
    note(s, WOL, 'chimes', N.G4, { at, dur: 4, vel: 0.4, gain: 0.1, pan })
  }
}

/** The live bed: sections booked half a second ahead, an event every 9 to 15 seconds, a 1.2 s fade when it stops. */
export const lanternBed: AmbienceFn = s0 => {
  const { ctx } = s0
  const dry = ctx.createGain(), wet = ctx.createGain()
  dry.connect(s0.out)
  if (s0.send) wet.connect(s0.send)
  const s = new Synth(ctx, dry, s0.gain, 0, s0.send ? wet : undefined, s0.space)
  const far = new Synth(ctx, dry, s0.gain * 0.25, 0, s0.send ? wet : undefined, s0.space)
  s.tag = far.tag = 'bed'
  let i = 0
  const section = () => { if (!document.hidden) lanternSection(s, i, 0.5); i++ }
  section()
  const sections = window.setInterval(section, SECTION * 1000)
  let ev = 0
  const event = () => {
    ev = window.setTimeout(() => { if (!document.hidden) lanternEvent(s, far, pickEvent(Math.random()), 0, Math.random()); event() }, (9 + Math.random() * 6) * 1000)
  }
  event()
  return () => {
    window.clearInterval(sections)
    window.clearTimeout(ev)
    const t = ctx.currentTime
    for (const g of [dry.gain, wet.gain]) { g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 1.2) }
    window.setTimeout(() => { try { dry.disconnect(); wet.disconnect() } catch { /* gone already */ } }, 1400)
  }
}
