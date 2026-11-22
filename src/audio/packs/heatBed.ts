// Heat's ambience bed ("trackside"): a race going on around the table. A field of engines that never stops, cars flying
// past with a doppler drop (alone or in packs), tyres squealing into the far corners, the grandstand cheering (voices, not
// noise: cheer in heatKit), a roar under it, and the PA's ding-dong and echoing call. It follows the race (setTrackTime,
// from the screen): idling before the start, flat out while racing, frantic on the final lap (cars every second or two,
// a cheer every few seconds, and a low pulse at 138 bpm under it all), and a cool-down lap with one big cheer at the end.
// No applause recording: the soundfont's crackled like rain (#435).
// It plays in stretches with breathers between them: in a breather the crowd settles and the PA stops, but the cars keep
// coming, fewer of them; on the final lap the breathers nearly vanish.
//
// Timed on the audio clock (ctx.currentTime); a 400 ms timer books events up to 1.2 s ahead, and books nothing while
// the page is hidden, sound is muted or the ambience volume is 0. The bed has its own gains (stopping fades them out)
// and its Synth is tagged 'bed', so a cue takes its recorded voices first.

import type { AmbienceFn } from '../types'
import type { RaceTier } from '../derive/heatCues'
import { Synth } from '../synth'
import { getAudioSettings } from '../settings'
import { HEAT, cheer, engine, flyby, pa, squeal } from './heatKit'

type Every = [number, number] | null
export interface TierMix {
  /** The crowd's roar, 0..1. */
  crowd: number
  /** Seconds between cars flying past, cheers, far tyre squeals, PA calls (min, max; null: none). */
  passEvery: Every
  cheerEvery: Every
  squealEvery: Every
  paEvery: Every
  /** The share of passes that are a pack of two to four cars. */
  pack: number
  /** The field of engines droning round the far side (its level, 0 for none). */
  drone: number
  /** A low pulse under the race (the final lap). */
  pulse: boolean
  /** Seconds the track is busy, then seconds of breather. */
  playSec: [number, number]
  restSec: [number, number]
}

export const TIERS: Record<RaceTier, TierMix> = {
  0: { crowd: 0.25, passEvery: [14, 28], cheerEvery: [35, 60], squealEvery: null, paEvery: [25, 45], pack: 0, drone: 0.3, pulse: false, playSec: [50, 80], restSec: [20, 35] },
  1: { crowd: 0.4, passEvery: [2.5, 6], cheerEvery: [12, 24], squealEvery: [8, 18], paEvery: [45, 90], pack: 0.35, drone: 0.7, pulse: false, playSec: [60, 90], restSec: [12, 20] },
  2: { crowd: 0.6, passEvery: [1, 3], cheerEvery: [5, 10], squealEvery: [4, 9], paEvery: [60, 90], pack: 0.5, drone: 1, pulse: true, playSec: [90, 120], restSec: [5, 9] },
  3: { crowd: 0.2, passEvery: [10, 20], cheerEvery: [25, 45], squealEvery: null, paEvery: [40, 70], pack: 0, drone: 0.25, pulse: false, playSec: [20, 30], restSec: [50, 80] },
}
export const tierMix = (t: RaceTier) => TIERS[t]
/** The roar during a breather, as a share of the tier's level. */
export const REST_LEVEL = 0.35
/** Cars still come in a breather, at this share of the rate. */
export const REST_PASSES = 0.4
/** The final lap's pulse: one bar of four beats. */
export const PULSE_BPM = 138
export const BAR = (60 / PULSE_BPM) * 4
/** How long one drone engine sounds; a new one starts every DRONE_EVERY seconds so they overlap. */
const DRONE_LEN = 7
const DRONE_EVERY = 4

const AHEAD = 1.2
const TICK_MS = 400
const FADE_OUT = 1.8
const RAMP = 2.5

// the race's moment, set by the screen (HeatAudio); the bed reads it each tick
let tier: RaceTier = 0
let tierSeq = 0
export function setTrackTime(t: RaceTier) {
  if (t === tier) return
  tier = t
  tierSeq++
}
export const trackTime = () => tier

interface Live { ctx: BaseAudioContext; out: GainNode }
let live: Live | null = null
/** Lower the bed under a big moment (1 is normal), over `sec`; restored by calling it again. No-op with no bed. */
export function duckBed(level: number, sec: number) {
  if (!live) return
  const g = live.out.gain, t = live.ctx.currentTime
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(level, t + Math.max(0.01, sec))
}

/** A small seeded random, so a test can pin a stretch. */
export function seeded(seed: number) {
  let x = seed >>> 0 || 1
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296 }
}
const within = (r: [number, number], rng: () => number) => r[0] + rng() * (r[1] - r[0])

export type BedEvent =
  | { k: 'rest' | 'play' | 'pa' | 'squeal' | 'drone' | 'pulse'; at: number }
  | { k: 'pass'; at: number; cars: number }
  | { k: 'cheer'; at: number; big?: boolean }

/** What the bed books over `seconds` of one tier, from t=0 (pure, the same rules as the live bed). Each sound runs on its
 *  own clock; in a breather only cars (fewer) and the drone go on. The final lap and the end open with a cheer and a PA
 *  call (the end's cheer a big one), and the final lap's pulse books one event per bar, on the beat. */
export function planStretch(t: RaceTier, rng: () => number, seconds: number, entering = true): BedEvent[] {
  const m = TIERS[t]
  const out: BedEvent[] = []
  const next = (e: Every, first = 1) => (e ? within(e, rng) * first : Infinity)
  let playing = true
  let flip = within(m.playSec, rng)
  let pass = next(m.passEvery, 0.3)
  let cheerAt = entering && t >= 2 ? 0 : next(m.cheerEvery, 0.6)
  let squealAt = next(m.squealEvery, 0.5)
  let call = entering && t >= 2 ? 0.8 : next(m.paEvery, 0.5)
  let drone = m.drone > 0 ? 0 : Infinity
  let bar = m.pulse ? 0 : Infinity
  for (let now = 0; now < seconds; now += 0.4) {
    if (now >= flip) { playing = !playing; out.push({ k: playing ? 'play' : 'rest', at: now }); flip = now + within(playing ? m.playSec : m.restSec, rng) }
    while (bar < now + 0.4 && bar < seconds) { out.push({ k: 'pulse', at: bar }); bar += BAR }
    if (now >= drone) { out.push({ k: 'drone', at: now }); drone = now + DRONE_EVERY }
    if (now >= pass) {
      if (playing || rng() < REST_PASSES) out.push({ k: 'pass', at: now, cars: playing && rng() < m.pack ? 2 + Math.floor(rng() * 3) : 1 })
      pass = now + next(m.passEvery)
    }
    if (now >= cheerAt) { if (playing) out.push(now === 0 && t === 3 ? { k: 'cheer', at: now, big: true } : { k: 'cheer', at: now }); cheerAt = now + next(m.cheerEvery) }
    if (now >= squealAt) { if (playing) out.push({ k: 'squeal', at: now }); squealAt = now + next(m.squealEvery) }
    if (now >= call) { if (playing || t === 3) out.push({ k: 'pa', at: now }); call = now + next(m.paEvery) }
  }
  return out
}

/** Play one bed event `at` seconds from now, at tier `t`'s strength. */
export function playEvent(s: Synth, e: BedEvent, at: number, rng: () => number, t: RaceTier = 1) {
  const m = TIERS[t]
  switch (e.k) {
    case 'rest': case 'play': return
    case 'pa': pa(s, { at, gain: 0.22, words: 7 + Math.floor(rng() * 6), pan: rng() * 0.6 - 0.3 }); return
    case 'pass': {
      // a car (or a pack) flying past, nearer some laps than others; a pack bunched nose to tail
      const dir = rng() < 0.5 ? -1 : 1, near = rng()
      const f = (t === 3 ? 95 : 130) + rng() * 25, dur = (t === 3 ? 3.2 : 2.2) + (1 - near) * 0.6
      for (let i = 0; i < e.cars; i++) {
        flyby(s, { at: at + i * (0.22 + rng() * 0.35), dur, f: f * (1 + (rng() - 0.5) * 0.08), gain: (t === 3 ? 0.2 : 0.3) + near * 0.18, dir, near: Math.max(0, near - i * 0.1) })
      }
      if (near > 0.75 && t !== 3 && rng() < 0.5) cheer(s, { at: at + dur * 0.5, gain: 0.16 + 0.1 * m.crowd, dur: 1.6, voices: 8, pan: rng() - 0.5, wet: 0.55 })
      return
    }
    case 'cheer':
      cheer(s, e.big
        ? { at, gain: 0.45, dur: 4, swell: true, voices: 20, wet: 0.5 }
        : { at, gain: 0.15 + 0.25 * m.crowd * (0.7 + rng() * 0.6), dur: 1.4 + rng() * 1.8, swell: rng() < 0.4, voices: 8 + Math.floor(rng() * 8), pan: rng() * 1.2 - 0.6, wet: 0.55 })
      return
    case 'squeal': {
      // tyres into a far corner: thin and wet, panned off to one side
      const p = (rng() < 0.5 ? -1 : 1) * (0.4 + rng() * 0.5)
      squeal(s, { at, dur: 0.35 + rng() * 0.5, f: 1500 + rng() * 700, to: 1300 + rng() * 400, gain: 0.12 + rng() * 0.08, pan: p, panTo: p * 0.7, wobble: 0.6 })
      return
    }
    case 'drone':
      // the field round the far side: an engine held for seconds, dark and far, wandering in pitch; they overlap
      engine(s, { at, dur: DRONE_LEN, from: 95 + rng() * 40, to: 95 + rng() * 40, gain: 0.1 * m.drone, pan: rng() * 1.4 - 0.7, rasp: 0.1, lp: 0.28, attack: 2.2, release: 2.2, wet: 0.6 })
      return
    case 'pulse': {
      // the final lap's heartbeat: a soft sub kick on every beat, a tick on the off-beats
      const beat = 60 / PULSE_BPM
      for (let i = 0; i < 4; i++) {
        s.tone({ at: at + i * beat, freq: 95, to: 50, type: 'sine', dur: 0.16, gain: 0.13, attack: 0.003, wet: 0.05 })
        s.noise({ at: at + i * beat + beat / 2, dur: 0.04, gain: 0.025, filter: 'highpass', freq: 6000, q: 0.5, attack: 0.002, pan: i % 2 ? 0.3 : -0.3, wet: 0.1 })
      }
    }
  }
}

export const tracksideBed: AmbienceFn = s0 => {
  const { ctx } = s0
  const out = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain()
  out.connect(s0.out)
  dry.connect(out)
  if (s0.send) wet.connect(s0.send)
  const s = new Synth(ctx, dry, s0.gain, 0, s0.send ? wet : undefined, 0.35)
  s.tag = 'bed'
  live = { ctx, out }
  if (typeof (ctx as { decodeAudioData?: unknown }).decodeAudioData === 'function') void HEAT.load(ctx, ['bell']).catch(() => {})

  // the roar: two bands of crowd noise, never quite still
  const murmur = ctx.createGain()
  murmur.gain.value = 0
  murmur.connect(dry)
  const ms = new Synth(ctx, murmur, s0.gain, 0, s0.send ? wet : undefined, 0.35)
  const loops = [
    ms.loopNoise({ filter: 'lowpass', freq: 450, gain: 0.06, pan: -0.4, lfo: { rate: 0.05, depth: 0.4 } }),
    ms.loopNoise({ filter: 'bandpass', freq: 900, q: 1, gain: 0.05, pan: 0.1, lfo: { rate: 0.07, depth: 0.5 } }),
  ]

  const rng = seeded(Math.floor(Math.random() * 1e9))
  let seq = -1
  let plan: BedEvent[] = []
  let base = 0
  let level = -1
  let playing = true

  const setLevel = (v: number) => {
    if (Math.abs(v - level) < 0.001) return
    level = v
    const t = ctx.currentTime
    murmur.gain.cancelScheduledValues(t); murmur.gain.setValueAtTime(murmur.gain.value, t); murmur.gain.linearRampToValueAtTime(v, t + RAMP)
  }

  const tick = () => {
    const st = getAudioSettings()
    const now = ctx.currentTime
    if (document.hidden || st.muted || st.ambience <= 0) { setLevel(0); return }
    if (seq !== tierSeq) {
      // a new moment of the race: plan the next ten minutes of it from here
      seq = tierSeq
      base = now + 0.3
      plan = planStretch(tier, rng, 600, true)
      playing = true
    }
    while (plan.length && base + plan[0].at < now + AHEAD) {
      const e = plan.shift()!
      const at = base + e.at
      if (e.k === 'rest' || e.k === 'play') { playing = e.k === 'play'; continue }
      if (at < now - 0.5) continue
      playEvent(s, e, Math.max(0, at - now), rng, tier)
    }
    setLevel(TIERS[tier].crowd * (playing ? 1 : REST_LEVEL))
    if (!plan.length) { base = now; plan = planStretch(tier, rng, 600, false) }
  }
  tick()
  const timer = setInterval(tick, TICK_MS)

  return () => {
    clearInterval(timer)
    if (live?.out === out) live = null
    const t = ctx.currentTime
    for (const g of [out.gain, wet.gain]) { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + FADE_OUT) }
    setTimeout(() => { loops.forEach(l => l.stop()); try { out.disconnect(); wet.disconnect() } catch { /* gone already */ } }, (FADE_OUT + 0.2) * 1000)
  }
}
