// War of Light's ambience bed ("lantern"), graveyard after dark (the user's pick, 2026-11-23, round 13: "let's roll
// graveyard music"): a quiet lo-fi beat heard from the next room at the set's 100 BPM, with the cemetery over the wall.
// Bars of 2.4 s, booked on the audio clock (a beat cannot ride timer jitter), in sections of eight bars over Gm9, C9,
// Fmaj9, Gm9 (two bars each). Every other section is the beat: a rhodes chord, a low sine on the root, a kick, a rim on
// three, swung hats. The sections between are the graveyard: a soft church organ struck each bar with a slow swell, the
// root an octave down, a shaker tick. A far bell opens every section, a choir hums the top of the last chord, and the
// record crackle never stops. Every 10 to 18 seconds, on a bar line, something far off: a bell tolling, a music box,
// a choir sigh, wind through the stones, a Lantern ring, a soft scratch or a riser to a bell. Everything goes through one
// low-pass (the wall), so it never tires the ear. The organ, bell, choir and music box are the crypt bank's.
//
// Bars and events are pure functions of a Synth and a time, so the bed tool (tools/audio/bed.ts) renders it offline.

import type { AmbienceFn } from '../types'
import { Synth } from '../synth'
import { DC_CORPS } from '../derive/dcCues'
import { N, S, hat, hiss, kick, midiHz, rhodes, rim, riser, scratch, vox } from './dcWolKit'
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
  const beat = Math.floor(bar / 8) % 2 === 1
  for (let i = 0; i < 5; i++) hiss(s, { at: at + hash(bar * 7 + i) * BAR, dur: 0.003, filter: 'highpass', freq: 2500, gain: 0.012 })
  if (beat) {
    if (bar % 2 === 0) {
      rhodes(s, voicing, at, { dur: BAR * 1.8, attack: 0.3, gain: 0.05, wet: 0.2 })
      held(s, root, at, BAR * 2, 0.03)
    }
    kick(s, at, 0.09)
    if (bar % 2 && hash(bar) > 0.2) kick(s, at + 10 * S, 0.07)
    rim(s, at + 8 * S, 0.03)
    for (let e = 0; e < 8; e++) hat(s, at + e * 2 * S + (e % 2 ? 0.05 : 0), false, 0.012 * (0.7 + hash(bar * 8 + e) * 0.5), 0.2)
  } else {
    // the organ, struck softly every bar (its sample lasts 2.6 s), the root an octave down underneath
    voicing.forEach((m, i) => crypt(s, 'organ', m, at + i * 0.01, 0.05, { dur: BAR * 0.95, attack: 0.5, release: 0.8, pan: (i - 1) * 0.3, wet: 0.45 }))
    crypt(s, 'organ', root, at, 0.04, { dur: BAR * 0.95, attack: 0.6, release: 0.8, wet: 0.3 })
    ;[4, 12].forEach(k => hiss(s, { at: at + k * S, dur: 0.04, filter: 'highpass', freq: 6000, attack: 0.015, gain: 0.008 }))
  }
  if (bar % 8 === 0) crypt(s, 'tubBell', N.G3, at, 0.035, { wet: 0.65, pan: -0.4 })
  if (bar % 8 === 6) crypt(s, 'choirOo', voicing[2], at + 0.2, 0.05, { dur: BAR * 1.6, attack: 0.8, release: 1, wet: 0.6 })
}

/** Book section `i` (eight bars) from `at`: for the bed tool. */
export function lanternSection(s: Synth, i: number, at: number) {
  for (let b = 0; b < 8; b++) lanternBar(s, i * 8 + b, at + b * BAR)
}

export const LANTERN_EVENTS = ['flare', 'toll', 'musicBox', 'choir', 'wind', 'scratch', 'riser'] as const
export type LanternEvent = typeof LANTERN_EVENTS[number]
const WEIGHTS: Record<LanternEvent, number> = { flare: 0.18, toll: 0.2, musicBox: 0.17, choir: 0.13, wind: 0.14, scratch: 0.08, riser: 0.1 }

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
  } else if (kind === 'toll') [0, BAR, 2 * BAR].forEach((t, i) => crypt(s, 'tubBell', N.G3, at + t, 0.05 - i * 0.012, { pan, wet: 0.65 }))
  else if (kind === 'musicBox') [voicing[2], voicing[1], voicing[0], voicing[1], voicing[2]].forEach((m, i) => crypt(s, 'musicBox', m + 24, at + i * 2 * S, 0.03 - i * 0.003, { pan, wet: 0.55 }))
  else if (kind === 'choir') {
    crypt(s, 'choirAh', voicing[2], at, 0.04, { dur: 1.8, attack: 0.6, release: 1, pan, wet: 0.6 })
    vox(s, [voicing[1]], at + 0.3, { dur: 1.2, vowel: 'u', gain: 0.02, pan: -pan, wet: 0.5 })
  } else if (kind === 'wind') hiss(s, { at, dur: 4, filter: 'bandpass', freq: 500, to: 1400, q: 3, attack: 1.5, release: 2, gain: 0.03, pan: -0.6, panTo: 0.6, wet: 0.4 })
  else if (kind === 'scratch') scratch(s, at, { dur: 0.25, gain: 0.02, pan })
  else { riser(s, N.G3, at, 2, { gain: 0.015, ticks: false }); crypt(s, 'tubBell', voicing[2], at + 2, 0.03, { wet: 0.6 }) }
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

/** The live bed: bars booked a second ahead on the audio clock, an event every 10 to 18 s, a 1.2 s fade when it stops. */
export const lanternBed: AmbienceFn = s0 => {
  const { ctx } = s0
  const { s, far, dry, wet } = bedSynths(s0)
  const t0 = ctx.currentTime + 0.5
  let bar = 0, nextEvent = 10 + Math.random() * 8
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
          nextEvent = bar * BAR + 10 + Math.random() * 8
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
