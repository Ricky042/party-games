// Heat's ambience bed ("trackside"): the race heard from the grandstand across the valley. A murmur of crowd that never
// quite stops, swells of cheering, cars passing far off on the other side of the track (sometimes a pack of two or three),
// and the PA's ding-dong and an announcer echoing off the hills. It follows the race (setTrackTime, from the screen):
// settling before the start, busy while racing, roaring on the final lap, one big cheer when it ends and then quiet.
// It plays in stretches with rests between them, so the table is never wallpapered with noise; on the final lap the
// rests nearly vanish.
//
// Timed on the audio clock (ctx.currentTime); a 400 ms timer books events up to 1.2 s ahead, and books nothing while
// the page is hidden, sound is muted or the ambience volume is 0. The bed has its own gains (stopping fades them out)
// and its Synth is tagged 'bed', so a cue takes its recorded voices first.

import type { AmbienceFn } from '../types'
import type { RaceTier } from '../derive/heatCues'
import { Synth } from '../synth'
import { getAudioSettings } from '../settings'
import { HEAT, crowd, crowdSynth, engine, pa } from './heatKit'

export interface TierMix {
  /** The murmur's level, 0..1. */
  crowd: number
  /** Seconds between cheers, between far cars, between PA calls (min, max). */
  swellEvery: [number, number]
  passEvery: [number, number]
  paEvery: [number, number]
  /** Seconds the track is busy, then seconds of rest (only the low murmur). */
  playSec: [number, number]
  restSec: [number, number]
}

export const TIERS: Record<RaceTier, TierMix> = {
  0: { crowd: 0.35, swellEvery: [20, 35], passEvery: [40, 80], paEvery: [25, 45], playSec: [50, 80], restSec: [25, 45] },
  1: { crowd: 0.5, swellEvery: [12, 25], passEvery: [8, 20], paEvery: [45, 90], playSec: [60, 90], restSec: [30, 60] },
  2: { crowd: 0.9, swellEvery: [5, 10], passEvery: [4, 9], paEvery: [60, 90], playSec: [90, 120], restSec: [8, 15] },
  3: { crowd: 0.2, swellEvery: [60, 90], passEvery: [999, 999], paEvery: [50, 80], playSec: [20, 30], restSec: [60, 90] },
}
export const tierMix = (t: RaceTier) => TIERS[t]
/** The murmur during a rest, as a share of the tier's level. */
export const REST_LEVEL = 0.12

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

export type BedEvent = { k: 'swell' | 'pass' | 'pa' | 'cheer' | 'rest' | 'play'; at: number; cars?: number }

/** What the bed books over `seconds` of one tier, from t=0 (pure, the same rules as the live bed): cheers, far cars and
 *  PA calls on their own clocks, none during a rest (a far car now and then excepted), and a cheer and a call to open the
 *  final lap or the end. */
export function planStretch(t: RaceTier, rng: () => number, seconds: number, entering = true): BedEvent[] {
  const m = TIERS[t]
  const out: BedEvent[] = []
  let playing = true
  let flip = within(m.playSec, rng)
  let swell = within(m.swellEvery, rng) * (entering && t >= 2 ? 0 : 0.5)
  let pass = within(m.passEvery, rng) * 0.4
  let call = entering && t >= 2 ? 0.8 : within(m.paEvery, rng) * 0.5
  if (entering && t === 3) out.push({ k: 'cheer', at: 0 })
  for (let now = 0; now < seconds; now += 0.4) {
    if (now >= flip) { playing = !playing; out.push({ k: playing ? 'play' : 'rest', at: now }); flip = now + within(playing ? m.playSec : m.restSec, rng) }
    if (now >= swell) { if (playing && t !== 3) out.push({ k: 'swell', at: now }); swell = now + within(m.swellEvery, rng) }
    if (now >= pass) { if (playing || rng() < 0.15) out.push({ k: 'pass', at: now, cars: rng() < 0.35 ? 2 + Math.floor(rng() * 2) : 1 }); pass = now + within(m.passEvery, rng) }
    if (now >= call) { if (playing || t === 3) out.push({ k: 'pa', at: now }); call = now + within(m.paEvery, rng) }
  }
  return out
}

/** Play one bed event `at` seconds from now. */
export function playEvent(s: Synth, e: BedEvent, at: number, rng: () => number) {
  if (e.k === 'rest' || e.k === 'play') return
  if (e.k === 'swell') crowd(s, { at, gain: 0.22 + rng() * 0.12, dur: 3, swell: true, pan: rng() - 0.5 })
  else if (e.k === 'cheer') { crowd(s, { at, gain: 0.5, dur: 6, swell: true }); crowdSynth(s, { at: at + 0.5, gain: 0.35, dur: 8, swell: true }) }
  else if (e.k === 'pa') pa(s, { at, gain: 0.22, words: 7 + Math.floor(rng() * 6), pan: rng() * 0.6 - 0.3 })
  else {
    const dir = rng() < 0.5 ? -1 : 1
    for (let i = 0; i < (e.cars ?? 1); i++) {
      engine(s, { at: at + i * 0.3, dur: 1.6, from: 125 + rng() * 15, to: 85, gain: 0.12 + rng() * 0.06, pan: -0.7 * dir, panTo: 0.7 * dir, attack: 0.6, release: 0.4, lp: 0.45, rasp: 0.15, wet: 0.35 })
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
  if (typeof (ctx as { decodeAudioData?: unknown }).decodeAudioData === 'function') void HEAT.load(ctx, ['crowd', 'bell']).catch(() => {})

  // the murmur: three bands of crowd noise, never quite still
  const murmur = ctx.createGain()
  murmur.gain.value = 0
  murmur.connect(dry)
  const ms = new Synth(ctx, murmur, s0.gain, 0, s0.send ? wet : undefined, 0.35)
  const loops = [
    ms.loopNoise({ filter: 'lowpass', freq: 450, gain: 0.06, pan: -0.4, lfo: { rate: 0.05, depth: 0.4 } }),
    ms.loopNoise({ filter: 'bandpass', freq: 900, q: 1, gain: 0.05, pan: 0.1, lfo: { rate: 0.07, depth: 0.5 } }),
    ms.loopNoise({ filter: 'bandpass', freq: 2200, q: 1.5, gain: 0.012, pan: 0.5, lfo: { rate: 0.11, depth: 0.6 } }),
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
      playEvent(s, e, Math.max(0, at - now), rng)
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
