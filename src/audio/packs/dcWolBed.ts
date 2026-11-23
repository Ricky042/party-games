// War of Light's ambience bed ("lantern"), in the comic kit: a quiet lo-fi beat heard from the next room, at the set's
// 100 BPM. Bars of 2.4 s, booked on the audio clock (a beat cannot ride timer jitter), in sections of eight bars over
// Gm9, C9, Fmaj9, Gm9 (two bars each): a rhodes chord and a low sine on the root, record crackle; the drums (a kick,
// a rim on three, swung hats) play only in every other section, a shaker tick keeps the pulse in the rest. Every 12 to
// 20 seconds, on a bar line, an event: a Lantern ring far off, a soft scratch, a city siren, a vocal chop, a glitch of
// the chord, a riser, a bell tolling or a music box from the graveyard (the crypt bank). Everything goes through one low-pass (the wall), so it never tires the ear.
//
// Bars and events are pure functions of a Synth and a time, so the bed tool (tools/audio/bed.ts) renders it offline.

import type { AmbienceFn } from '../types'
import { Synth } from '../synth'
import { DC_CORPS } from '../derive/dcCues'
import { N, S, hat, hiss, kick, midiHz, osc, rhodes, rim, riser, scratch, glitch, vox } from './dcWolKit'
import { ring } from './dcWolRings'
import { c as crypt } from './dcWolKeywords'

export const BAR = 2.4
export const SECTION = BAR * 8

/** The chords, two bars each: [root, rhodes voicing]. */
const CHORDS: [number, number[]][] = [
  [N.G2, [N.Bb3, N.F4, N.A4]],
  [N.C3, [N.Bb3, N.D4, N.E4]],
  [N.F2, [N.A3, N.C4, N.E4]],
  [N.G2, [N.Bb3, N.D4, N.F4]],
]
const chordOf = (bar: number) => CHORDS[Math.floor((bar % 8) / 2)]
/** A repeatable 0..1 from a bar number (the bed's small variations). */
const hash = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x) }

/** A sine held level: a linear swell in, held, a linear fade out. */
function held(s: Synth, midi: number, at: number, dur: number, gain: number) {
  const { ctx } = s, t = ctx.currentTime + at
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = 'sine'
  o.frequency.value = s.hz(midiHz(midi))
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(gain * s.gain, t + 0.6)
  g.gain.setValueAtTime(gain * s.gain, t + dur - 0.6)
  g.gain.linearRampToValueAtTime(0, t + dur)
  o.connect(g)
  s.route(g, { wet: 0 })
  o.start(t); o.stop(t + dur + 0.05)
}

/** Book bar `bar` of the bed, starting `at` seconds from now. */
export function lanternBar(s: Synth, bar: number, at: number) {
  const [root, voicing] = chordOf(bar)
  if (bar % 2 === 0) {
    rhodes(s, voicing, at, { dur: BAR * 1.8, attack: 0.3, gain: 0.05, wet: 0.2 })
    held(s, root, at, BAR * 2, 0.03)
  }
  for (let i = 0; i < 5; i++) hiss(s, { at: at + hash(bar * 7 + i) * BAR, dur: 0.003, filter: 'highpass', freq: 2500, gain: 0.012 })
  const beat = Math.floor(bar / 8) % 2 === 1
  if (beat) {
    kick(s, at, 0.09)
    if (bar % 2 && hash(bar) > 0.2) kick(s, at + 10 * S, 0.07)
    rim(s, at + 8 * S, 0.03)
    for (let e = 0; e < 8; e++) hat(s, at + e * 2 * S + (e % 2 ? 0.05 : 0), false, 0.012 * (0.7 + hash(bar * 8 + e) * 0.5), 0.2)
  } else [4, 12].forEach(k => hiss(s, { at: at + k * S, dur: 0.04, filter: 'highpass', freq: 6000, attack: 0.015, gain: 0.008 }))
}

/** Book section `i` (eight bars) from `at`: for the bed tool. */
export function lanternSection(s: Synth, i: number, at: number) {
  for (let b = 0; b < 8; b++) lanternBar(s, i * 8 + b, at + b * BAR)
}

export const LANTERN_EVENTS = ['flare', 'scratch', 'siren', 'vox', 'glitch', 'riser', 'toll', 'musicBox'] as const
export type LanternEvent = typeof LANTERN_EVENTS[number]
const WEIGHTS: Record<LanternEvent, number> = { flare: 0.25, scratch: 0.12, siren: 0.1, vox: 0.13, glitch: 0.1, riser: 0.12, toll: 0.1, musicBox: 0.08 }

/** An event for a random 0..1. */
export const pickEvent = (r: number): LanternEvent => {
  let acc = 0
  for (const e of LANTERN_EVENTS) { acc += WEIGHTS[e]; if (r < acc) return e }
  return LANTERN_EVENTS[LANTERN_EVENTS.length - 1]
}

/** Book an event at `at` (a bar line) on bar `bar`'s chord; `far` is the quieter synth for a ring. */
export function lanternEvent(s: Synth, far: Synth, kind: LanternEvent, at: number, r = 0.5, bar = 0) {
  const pan = r * 1.4 - 0.7
  const [, voicing] = chordOf(bar)
  if (kind === 'flare') {
    if (at > 0) return   // a ring plays now: callers book flares at 0
    ring(far, DC_CORPS[Math.floor(r * DC_CORPS.length) % DC_CORPS.length])
  } else if (kind === 'scratch') scratch(s, at, { dur: 0.25, gain: 0.02, pan })
  else if (kind === 'siren') {
    const { ctx } = s, t = ctx.currentTime + at
    const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain()
    o.frequency.value = 800; lfo.frequency.value = 0.4; lg.gain.value = 100
    lfo.connect(lg).connect(o.frequency)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.006 * s.gain, t + 1.5); g.gain.linearRampToValueAtTime(0, t + 4)
    o.connect(g); s.route(g, { pan, wet: 0.4 })
    o.start(t); lfo.start(t); o.stop(t + 4.05); lfo.stop(t + 4.05)
  } else if (kind === 'vox') vox(s, [r < 0.5 ? N.G4 : N.D5], at, { dur: 0.4, gain: 0.05, pan, wet: 0.35 })
  else if (kind === 'glitch') glitch(s, voicing, at, { dur: 0.3, gain: 0.02 })
  // the graveyard down the road: a bell tolling twice, or a music box playing the chord's top notes
  else if (kind === 'toll') [0, BAR].forEach((t, i) => crypt(s, 'tubBell', N.G3, at + t, 0.05 - i * 0.015, { pan, wet: 0.6 }))
  else if (kind === 'musicBox') [voicing[2], voicing[1], voicing[0], voicing[1]].forEach((m, i) => crypt(s, 'musicBox', m + 24, at + i * 2 * S, 0.03, { pan, wet: 0.5 }))
  else { riser(s, N.G3, at, 2, { gain: 0.015, ticks: false }); osc(s, { m: voicing[2] + 12, dur: 0.6, gain: 0.015, at: at + 2, wet: 0.4 }) }
}

/** The bed's own buses: a dry and a wet gain (so stopping fades out what is booked) through one low-pass (the wall). */
export function bedSynths(s0: Synth) {
  const { ctx } = s0
  const wall = ctx.createBiquadFilter(), wet = ctx.createGain()
  wall.type = 'lowpass'; wall.frequency.value = 1600; wall.Q.value = 0.5
  const dry = ctx.createGain()
  dry.connect(wall).connect(s0.out)
  if (s0.send) wet.connect(s0.send)
  const s = new Synth(ctx, dry, s0.gain, 0, s0.send ? wet : undefined, s0.space)
  const far = new Synth(ctx, dry, s0.gain * 0.25, 0, s0.send ? wet : undefined, s0.space)
  s.tag = far.tag = 'bed'
  return { s, far, dry, wet }
}

/** The live bed: bars booked a second ahead on the audio clock, an event every 12 to 20 s, a 1.2 s fade when it stops. */
export const lanternBed: AmbienceFn = s0 => {
  const { ctx } = s0
  const { s, far, dry, wet } = bedSynths(s0)
  const t0 = ctx.currentTime + 0.5
  let bar = 0, nextEvent = 12 + Math.random() * 8
  const book = () => {
    const now = ctx.currentTime
    while (t0 + bar * BAR < now + 1) {
      const at = t0 + bar * BAR - now
      if (at > -0.05 && !document.hidden) {
        lanternBar(s, bar, Math.max(0, at))
        if (bar * BAR >= nextEvent) {
          const kind = pickEvent(Math.random()), b = bar
          if (kind === 'flare') window.setTimeout(() => lanternEvent(s, far, kind, 0, Math.random(), b), Math.max(0, at) * 1000)
          else lanternEvent(s, far, kind, Math.max(0, at), Math.random(), b)
          nextEvent = bar * BAR + 12 + Math.random() * 8
        }
      }
      bar++
    }
  }
  book()
  const timer = window.setInterval(book, 500)
  return () => {
    window.clearInterval(timer)
    const t = ctx.currentTime
    for (const g of [dry.gain, wet.gain]) { g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 1.2) }
    window.setTimeout(() => { try { dry.disconnect(); wet.disconnect() } catch { /* gone already */ } }, 1400)
  }
}
