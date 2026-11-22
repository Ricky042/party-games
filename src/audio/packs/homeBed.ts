// Home's ambience bed ("lamplight"): a late-evening lounge trio playing quietly in the corner of the games room, under
// every Home view. Upright bass, vibraphone comping and, on the second time round, a sparse vibes melody with brushes; a
// celesta twinkle every fourth bar. Sixteen bars (the eight-bar round twice), a closing Fmaj9, then a long quiet (40 to
// 75 s) before it plays again, so Home is never wallpapered with music.
//
// Timed on the audio clock (ctx.currentTime), which the engine suspends while the page is hidden. One bar at a time is
// booked from a 400 ms timer, up to 1.2 s ahead; a bar that arrives late moves the song forward instead of being skipped.
// The bed has its own dry and wet gains (stopping fades out what is already booked) and its Synth is tagged 'bed', so the
// cues take its sampler voices first.

import type { AmbienceFn } from '../types'
import { Synth } from '../synth'
import { getAudioSettings } from '../settings'
import { CHORDS, HOME, M, bass, brush, cel, roll, vibe } from './homeKit'

/** 75 BPM, four beats a bar. */
export const BEAT = 0.8
export const BAR = BEAT * 4
/** The round: eight bars, played twice. */
export const ROUND: (keyof typeof CHORDS)[] = ['Fmaj9', 'Dm9', 'Bbmaj9', 'C9sus', 'Fmaj9', 'Am7', 'Bbmaj9', 'C9sus']
export const SONG_BARS = ROUND.length * 2
/** Seconds before the first song, the quiet between songs, the booking window, and the fade when Home goes away. */
export const FIRST_DELAY = 2.5
export const REST_MIN = 40
export const REST_MAX = 75
const AHEAD = 1.2
const TICK_MS = 400
const LATE = 0.08
const FADE_OUT = 1.8

/** A small seeded random, so a song varies but a test can pin it. */
export function seeded(seed: number) {
  let x = seed >>> 0 || 1
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296 }
}

/** The melody's notes over each chord: chord tones and F major pentatonic, the fifth octave. */
const TUNE: Record<keyof typeof CHORDS, number[]> = {
  Fmaj9: [M.A4, M.C5, M.E5, M.G5, M.F5],
  Dm9: [M.F5, M.A4, M.C5, M.E5, M.D5],
  Bbmaj9: [M.D5, M.F5, M.A4, M.C5],
  C9sus: [M.D5, M.F5, M.G5, M.Bb4, M.C5],
  Am7: [M.E5, M.G5, M.C5, M.A4],
}

/** Book one bar of the song, `at` seconds from now. */
export function playBar(s: Synth, bar: number, rng: () => number, at: number) {
  const name = ROUND[bar % ROUND.length]
  const ch = CHORDS[name]
  const second = bar >= ROUND.length
  // the bass: the root, and the fifth on beat three about half the time
  bass(s, ch.bass, { at, gain: 0.26, vel: 0.5, dur: BEAT * 1.8 })
  if (rng() < 0.55) bass(s, ch.bass + 7, { at: at + BEAT * 2, gain: 0.2, vel: 0.42, dur: BEAT * 1.6 })
  // vibes comping: the chord rolled on one, and sometimes pushed on the and-of-two
  roll(s, ch.vibes, { at: at + 0.02, gain: 0.28, vel: 0.3, roll: 0.05, dur: BAR * 0.9 })
  if (rng() < 0.35) roll(s, ch.vibes.slice(1), { at: at + BEAT * 1.5, gain: 0.16, vel: 0.24, roll: 0.03, dur: BEAT * 1.4 })
  if (second) {
    // brushes on two and four, and a sparse melody: one to three notes from the bar's tune
    brush(s, { at: at + BEAT, gain: 0.14, vel: 0.3 })
    brush(s, { at: at + BEAT * 3, gain: 0.14, vel: 0.3 })
    const tune = TUNE[name]
    const slots = [1.5, 2, 2.5, 3, 3.5].filter(() => rng() < 0.4).slice(0, 3)
    slots.forEach(b => vibe(s, tune[Math.floor(rng() * tune.length)], { at: at + BEAT * b, gain: 0.2, vel: 0.42, dur: BEAT * 1.5, pan: 0.2 }))
  }
  // a celesta twinkle on the fourth bar of each four
  if (bar % 4 === 3) cel(s, rng() < 0.5 ? M.C6 : M.F6, { at: at + BEAT * 3.5, gain: 0.09, vel: 0.35, dur: 1.2, pan: -0.3 })
}

/** The song's close: Fmaj9 rung out with the celesta's top F. */
export function playEnd(s: Synth, at: number) {
  bass(s, M.F2, { at, gain: 0.26, vel: 0.5, dur: BAR })
  roll(s, CHORDS.Fmaj9.vibes, { at, gain: 0.3, vel: 0.32, roll: 0.09, dur: BAR * 1.2 })
  cel(s, M.F6, { at: at + 0.5, gain: 0.08, vel: 0.32, dur: 1.6 })
}

export const lamplightBed: AmbienceFn = s0 => {
  const { ctx } = s0
  const dry = ctx.createGain(), wet = ctx.createGain()
  dry.connect(s0.out)
  if (s0.send) wet.connect(s0.send)
  const s = new Synth(ctx, dry, s0.gain, 0, s0.send ? wet : undefined, s0.space)
  s.tag = 'bed'
  if (typeof (ctx as { decodeAudioData?: unknown }).decodeAudioData === 'function') void HOME.load(ctx, ['bass', 'vibes', 'celesta', 'brush']).catch(() => {})

  let startAt = ctx.currentTime + FIRST_DELAY
  let song: { anchor: number; bar: number; rng: () => number } | null = null

  const tick = () => {
    const st = getAudioSettings()
    if (document.hidden || st.muted || st.ambience <= 0) return
    const now = ctx.currentTime
    if (!song) {
      if (now < startAt) return
      song = { anchor: now + LATE, bar: 0, rng: seeded(Math.floor(Math.random() * 1e9)) }
    }
    const g = song
    while (g.bar < SONG_BARS) {
      let at = g.anchor + g.bar * BAR
      if (at >= now + AHEAD) return
      if (at < now - LATE) { g.anchor += now + LATE - at; at = now + LATE }
      playBar(s, g.bar, g.rng, Math.max(0, at - now))
      g.bar++
    }
    const endAt = g.anchor + SONG_BARS * BAR
    if (endAt >= now + AHEAD) return
    playEnd(s, Math.max(0, endAt - now))
    startAt = Math.max(endAt, now) + BAR * 1.5 + REST_MIN + Math.random() * (REST_MAX - REST_MIN)
    song = null
  }
  tick()
  const timer = setInterval(tick, TICK_MS)

  return () => {
    clearInterval(timer)
    const t = ctx.currentTime
    for (const gn of [dry.gain, wet.gain]) { gn.cancelScheduledValues(t); gn.setValueAtTime(gn.value, t); gn.linearRampToValueAtTime(0, t + FADE_OUT) }
    setTimeout(() => { try { dry.disconnect(); wet.disconnect() } catch { /* gone already */ } }, (FADE_OUT + 0.2) * 1000)
  }
}
