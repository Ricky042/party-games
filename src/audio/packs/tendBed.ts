// Tend's ambience bed ("valley"): the flowing handpan songs of tendFlow.ts played one after another as a quiet background,
// with a long rest between them. Which songs are in play follows the season of the game (the bands of seasonFor in
// utils/tend/tendValley.ts, hard-coded here so the audio bundle does not pull in the game's rules): spring and the lobby
// get the gentle ones, summer opens up, autumn and the end are the slow, wide ones. The first song of every bed is always
// blockwalk. 'current' (fast) and 'mumi-flow' (A flat, clashes with the rest of Tend's sound) are never in the rotation.
//
// Everything is timed on the audio clock (ctx.currentTime), which the engine suspends while the page is hidden, so hidden
// time does not count. One bar at a time is booked from a 500 ms timer, up to 1.5 s ahead, with one seeded generator a song;
// a bar that arrives late moves the song's start forward instead of being skipped. The bed has its own dry and wet gains
// (so stopping fades out what is already booked) and its Synth is tagged 'bed' so cues take its sampler voices first.

import type { AmbienceFn } from '../types'
import { Synth } from '../synth'
import { getAudioSettings } from '../settings'
import { TEND, seeded } from './tendMusic'
import { FLOWS, barSeconds, flowBar, flowEnd, flowPlan, type Flow } from './tendFlow'

/** The songs the valley may play, in no order. */
export const ROTATION = ['blockwalk', 'aria-flow', 'lantern', 'tide', 'starfield']
export const FIRST_SONG = 'blockwalk'

/** Seconds after the bed starts until the first song (5 to 8), and the longest it waits for the recorded instruments. */
export const FIRST_MIN = 5
export const FIRST_MAX = 8
export const LOAD_WAIT = 20
/** A song's closing home chord rings this long, and then comes the quiet (45 to 90 s). */
export const HOME_SEC = 8
export const REST_MIN = 45
export const REST_MAX = 90
/** Bars are booked this far ahead, on this timer; a bar later than LATE is moved to land LATE after now. */
export const AHEAD = 1.5
export const TICK_MS = 500
export const LATE = 0.1
export const FADE_OUT = 2.5

// the game's time, which the bed reads each time it picks a song
let valleyRound = 0
let valleyEnded = false
export function setValleyTime(round: number, ended: boolean) {
  valleyRound = round
  valleyEnded = ended
}

/** The songs for a point in the game: the lobby and rounds 1-5, 6-9, 10-13, and the end. */
export function poolFor(round: number, ended: boolean): string[] {
  if (ended) return ['starfield', 'tide']
  if (round < 6) return ['blockwalk', 'aria-flow']
  if (round < 10) return ['aria-flow', 'lantern', 'blockwalk']
  return ['tide', 'starfield', 'lantern']
}

/** A song from the pool, never the last one; if that leaves nothing, from the whole rotation (still never the last). */
export function pickSong(pool: string[], last: string | null, rng: () => number): string {
  let from = pool.filter(n => n !== last)
  if (!from.length) from = ROTATION.filter(n => n !== last)
  return from[Math.min(from.length - 1, Math.floor(rng() * from.length))]
}

const flowByName = (n: string): Flow => FLOWS.find(f => f.name === n)!

interface Live { ctx: BaseAudioContext; dry: GainNode; wet: GainNode; level: number }
let live: Live | null = null

/** Ramp the live bed to `level` (1 is normal) over `sec`: a cue that wants the room ducks it. No-op with no bed. */
export function duckBed(level: number, sec: number) {
  if (!live) return
  const t = live.ctx.currentTime
  live.level = level
  for (const g of [live.dry.gain, live.wet.gain]) { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(level, t + Math.max(0.01, sec)) }
}

function startBed(s0: Synth, choose: (last: string | null, first: boolean) => string, firstDelay: () => number): () => void {
  const { ctx } = s0
  const lp = ctx.createBiquadFilter(), dry = ctx.createGain(), wet = ctx.createGain()
  lp.type = 'lowpass'; lp.frequency.value = 7000; lp.Q.value = 0.5
  dry.connect(lp); lp.connect(s0.out)
  if (s0.send) wet.connect(s0.send)
  const s = new Synth(ctx, dry, s0.gain, 0, s0.send ? wet : undefined, s0.space)
  s.tag = 'bed'
  const me: Live = { ctx, dry, wet, level: 1 }
  live = me

  // the recorded instruments, hang first (the first song's roll), then aria, then the piano
  const loads = ['hang', 'aria', 'piano']
  const ready = () => loads.every(n => TEND.ready(n))
  if (typeof (ctx as { decodeAudioData?: unknown }).decodeAudioData === 'function') {
    let p: Promise<void> = Promise.resolve()
    for (const n of loads) p = p.then(() => TEND.load(ctx, [n]))
    p.catch(() => {})
  }

  const t0 = ctx.currentTime
  let startAt = t0 + firstDelay()
  let first = true, last: string | null = null
  let song: { f: Flow; plan: ReturnType<typeof flowPlan>; rng: ReturnType<typeof seeded>; anchor: number; bar: number; barSec: number } | null = null

  const tick = () => {
    const st = getAudioSettings()
    if (document.hidden || st.muted || st.ambience <= 0) return
    const now = ctx.currentTime
    if (!song) {
      if (now < startAt || (!ready() && now < t0 + LOAD_WAIT)) return
      const f = flowByName(choose(last, first))
      first = false; last = f.name
      song = { f, plan: flowPlan(f), rng: seeded(Math.floor(Math.random() * 1e9)), anchor: now + LATE, bar: 0, barSec: barSeconds(f) }
    }
    const g = song
    while (g.bar < g.plan.length) {
      let at = g.anchor + g.bar * g.barSec
      if (at >= now + AHEAD) return
      if (at < now - LATE) { g.anchor += now + LATE - at; at = now + LATE }
      flowBar(s, g.f, g.plan, g.bar, g.rng, Math.max(0, at - now))
      g.bar++
    }
    const endAt = g.anchor + g.plan.length * g.barSec
    if (endAt >= now + AHEAD) return
    flowEnd(s, g.f, g.rng, Math.max(0, endAt - now))
    startAt = Math.max(endAt, now) + HOME_SEC + REST_MIN + Math.random() * (REST_MAX - REST_MIN)
    song = null
  }
  tick()
  const timer = setInterval(tick, TICK_MS)

  return () => {
    clearInterval(timer)
    if (live === me) live = null
    const t = ctx.currentTime
    for (const g of [dry.gain, wet.gain]) { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + FADE_OUT) }
    setTimeout(() => { try { dry.disconnect(); wet.disconnect(); lp.disconnect() } catch { /* gone already */ } }, (FADE_OUT + 0.2) * 1000)
  }
}

/** The game's bed: blockwalk first, then songs from the season's pool, a long rest between. */
export const valleyBed: AmbienceFn = s0 =>
  startBed(s0, (last, first) => (first ? FIRST_SONG : pickSong(poolFor(valleyRound, valleyEnded), last, Math.random)), () => FIRST_MIN + Math.random() * (FIRST_MAX - FIRST_MIN))

/** One song, looped with the same rest: for the sound lab. */
const songBed = (name: string): AmbienceFn => s0 => startBed(s0, () => name, () => 1)



export const TEND_AMBIENCE: Record<string, AmbienceFn> = {
  valley: valleyBed,
  ...Object.fromEntries(FLOWS.map(f => [`song:${f.name}`, songBed(f.name)])),
}
