// Heat's ambience bed ("trackside"): a racing instrumental that follows the race, in E Mixolydian at 148 bpm like the
// rest of the pack (#437; it replaced a crowd-and-cars soundscape the user wanted to be "a song… an electric guitar
// thing"). The overdriven guitar from the bank plays the power chords (E5 E5 D5 A5 | E5 E5 D5 B5) and the lead, the
// Power kit plays kick, snare and crash, and the hi-hat and the bass are synthesized.
//
// The song is a run of bars, each in one part:
//   intro  (lobby and draft): palm-muted chugs on E, kick and hat, no snare
//   groove (racing): the full band, an open chord on each downbeat and chugs after it
//   riff   (racing): the groove with a guitar riff an octave up
//   drive  (the final lap): four on the floor, the lead melody, a crash every four bars and a snare fill
//   break  (a breather): kick on one, a chord left ringing, the bass held; the song's quiet stretch
//   outro  (the flag): one big ringing chord and a crash, then...
//   glow / tacet (after the race): a soft chord now and then, and silence
// It changes part only on a bar line: a new moment of the race starts on the next bar, so the beat never stumbles.
//
// Timed on the audio clock (ctx.currentTime); a 400 ms timer books bars up to 1.2 s ahead, and books nothing while
// the page is hidden, sound is muted or the ambience volume is 0 (the song's clock runs on, so it comes back in time).
// The bed has its own gains (stopping fades them out) and its Synth is tagged 'bed', so a cue takes its recorded voices
// first.

import type { AmbienceFn } from '../types'
import type { RaceTier } from '../derive/heatCues'
import { Synth } from '../synth'
import { getAudioSettings } from '../settings'
import { HEAT, M, gtr, hit, power } from './heatKit'

export const BPM = 148
export const BEAT = 60 / BPM
export const BAR = BEAT * 4
const EIGHTH = BEAT / 2

export type Part = 'intro' | 'groove' | 'riff' | 'drive' | 'break' | 'outro' | 'glow' | 'tacet'
/** The eight-bar progression's power-chord roots: E5 E5 D5 A5 | E5 E5 D5 B5. */
export const ROOTS = [M.E2, M.E2, M.D2, M.A2, M.E2, M.E2, M.D2, M.B2] as const
const GLOW = [M.E2, M.D2, M.A2, M.E2] as const

/** Each moment of the race as a cycle of [part, bars]; `entering` is what it opens with when the race arrives there. */
export interface TierSong { cycle: [Part, number][]; entering?: [Part, number][]; level: number }
export const TIERS: Record<RaceTier, TierSong> = {
  0: { cycle: [['intro', 16], ['break', 8]], level: 0.6 },
  1: { cycle: [['groove', 16], ['riff', 16], ['groove', 8], ['break', 8]], level: 0.85 },
  2: { cycle: [['drive', 48], ['break', 2]], level: 1 },
  3: { cycle: [['tacet', 8], ['glow', 16], ['tacet', 24]], entering: [['outro', 1], ['tacet', 3]], level: 0.6 },
}
export const tierSong = (t: RaceTier) => TIERS[t]

export interface BedEvent { k: 'bar'; at: number; part: Part; i: number; level: number }

/** The bars of `seconds` of one moment of the race, from t=0 (pure, the same plan the live bed follows): its opening if
 *  it is just arriving, then its cycle round and round. `i` counts bars within the part, from 0. */
export function planStretch(t: RaceTier, seconds: number, entering = true): BedEvent[] {
  const m = TIERS[t]
  const out: BedEvent[] = []
  const opening = entering && m.entering ? m.entering : []
  let at = 0
  for (let c = 0; at < seconds; c++) {
    const [part, bars] = c < opening.length ? opening[c] : m.cycle[(c - opening.length) % m.cycle.length]
    for (let i = 0; i < bars && at < seconds; i++, at += BAR) out.push({ k: 'bar', at, part, i, level: m.level })
  }
  return out
}

/** The lead melody over the eight bars, in eighths (null rests), on the guitar an octave and more above the chords. */
const LEAD: (number | null)[][] = [
  [64, null, 62, 64, null, 59, null, 62],
  [64, null, 66, 68, null, 66, 64, null],
  [62, null, 61, 62, null, 57, null, 61],
  [57, null, 59, 61, 64, null, 61, null],
  [64, null, 62, 64, null, 59, null, 62],
  [64, null, 66, 68, null, 69, 68, 66],
  [62, null, 64, 66, null, 62, null, 61],
  [59, null, 61, 62, 64, 66, null, null],
]
/** The riff: a two-bar figure on the chord's root an octave up, its ninth and its fifth (all four chords keep those in E Mixolydian). */
const RIFF = [[12, null, 12, 14, null, 7, 12, null], [12, null, 14, 12, 7, null, 7, null]]

/** The whole song's level under the cues: about -44 dB racing and -41 dB on the final lap at the default ambience. */
const MIX = 0.36

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

/** Play one bar `at` seconds from now. */
export function playEvent(s: Synth, e: BedEvent, at: number) {
  const { part, i } = e
  const lv = e.level * MIX
  if (part === 'tacet') return
  const root = ROOTS[i % 8]
  const b = (n: number) => at + n * BEAT
  const eighth = (n: number) => at + n * EIGHTH
  const kick = (when: number, g = 0.5) => hit(s, 'kick', { at: when, dur: 0.3, gain: g * lv, wet: 0.05 })
  const snare = (when: number, g = 0.42) => hit(s, 'snare', { at: when, dur: 0.22, gain: g * lv, wet: 0.12 })
  const hat = (when: number, g = 0.05) => s.noise({ at: when, dur: 0.035, gain: g * lv, filter: 'highpass', freq: 7500, q: 0.5, attack: 0.001, pan: 0.25, wet: 0.05 })
  const bass = (when: number, dur: number, m = root, g = 0.2) => {
    s.tone({ at: when, freq: hz(m), type: 'triangle', dur, gain: g * lv, attack: 0.005, wet: 0 })
    s.tone({ at: when, freq: hz(m), type: 'sawtooth', dur: dur * 0.8, gain: g * 0.22 * lv, attack: 0.005, wet: 0 })
  }
  const chug = (when: number, g = 0.16) => power(s, root, { at: when, dur: EIGHTH * 0.6, gain: g * lv, vel: 0.5, wet: 0.08 })
  const ring = (when: number, dur: number, g = 0.24, m = root) => power(s, m, { at: when, dur, gain: g * lv, vel: 0.75, wet: 0.18 })

  switch (part) {
    case 'intro': {
      // the garage: muted chugs on E, kick on one and three, the hat on the eighths
      for (let n = 0; n < 8; n++) { chug(eighth(n), n % 2 ? 0.1 : 0.13); hat(eighth(n), n % 2 ? 0.035 : 0.025) }
      kick(b(0), 0.42); kick(b(2), 0.36)
      bass(b(0), BEAT * 1.8, M.E2, 0.16); bass(b(2), BEAT * 1.8, M.E2, 0.16)
      return
    }
    case 'groove': case 'riff': {
      if (i % 8 === 0) hit(s, 'crash', { at: b(0), gain: 0.22 * lv })
      ring(b(0), BEAT * 1.4)
      for (let n = 3; n < 8; n++) chug(eighth(n))
      kick(b(0)); kick(eighth(3), 0.4); kick(b(2))
      snare(b(1)); snare(b(3))
      for (let n = 0; n < 8; n++) { hat(eighth(n), n % 2 ? 0.06 : 0.04); bass(eighth(n), EIGHTH * 0.85) }
      if (part === 'riff') RIFF[i % 2].forEach((d, n) => { if (d !== null) gtr(s, root + 12 + d, { at: eighth(n), dur: EIGHTH * 0.9, gain: 0.13 * lv, vel: 0.65, pan: 0.3, wet: 0.15 }) })
      if (i % 8 === 7) { snare(b(3) + EIGHTH, 0.3); snare(b(3) + EIGHTH * 1.5, 0.34) }
      return
    }
    case 'drive': {
      // the final lap: four on the floor, sixteenth hats, the lead on top, a fill to close every eight bars
      if (i % 4 === 0) hit(s, 'crash', { at: b(0), gain: 0.26 * lv })
      ring(b(0), BEAT * 0.9, 0.24)
      ring(b(2), BEAT * 0.9, 0.2)
      for (const n of [2, 3, 6, 7]) chug(eighth(n), 0.14)
      for (let n = 0; n < 4; n++) kick(b(n), 0.5)
      snare(b(1), 0.45); snare(b(3), 0.45)
      for (let n = 0; n < 16; n++) hat(at + n * EIGHTH / 2, n % 2 ? 0.035 : 0.06)
      for (let n = 0; n < 8; n++) bass(eighth(n), EIGHTH * 0.8, root, 0.22)
      LEAD[i % 8].forEach((m, n) => { if (m !== null) gtr(s, m, { at: eighth(n), dur: EIGHTH * 1.6, gain: 0.16 * lv, vel: 0.75, pan: -0.25, wet: 0.2 }) })
      if (i % 8 === 7) for (let n = 0; n < 4; n++) snare(b(3) + n * EIGHTH / 2, 0.22 + n * 0.06)
      return
    }
    case 'break': {
      // a breather: kick on one, the chord left ringing, the bass held, a quiet hat on the beat
      kick(b(0), 0.36)
      if (i % 2 === 0) ring(b(0), 1.6, 0.13)
      bass(b(0), BAR * 0.9, root, 0.12)
      for (let n = 0; n < 4; n++) hat(b(n), 0.025)
      return
    }
    case 'outro': {
      // the flag: one big chord left to ring out under a crash
      hit(s, 'crash', { at: b(0), gain: 0.32 * lv }); kick(b(0), 0.55)
      ring(b(0), 1.6, 0.32, M.E2)
      bass(b(0), BAR * 1.5, M.E2, 0.2)
      return
    }
    case 'glow': {
      // after the race: a soft chord every other bar, round the progression
      if (i % 2 === 0) ring(b(0), 1.6, 0.11, GLOW[(i / 2) % 4])
      return
    }
  }
}

const AHEAD = 1.2
const TICK_MS = 400
const FADE_OUT = 1.8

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

/** The first bar line at or after `t` on a song whose bar 0 was at `base`. */
export const nextBar = (base: number, t: number) => base + Math.max(0, Math.ceil((t - base) / BAR - 1e-6)) * BAR

export const tracksideBed: AmbienceFn = s0 => {
  const { ctx } = s0
  const out = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain()
  out.connect(s0.out)
  dry.connect(out)
  if (s0.send) wet.connect(s0.send)
  const s = new Synth(ctx, dry, s0.gain, 0, s0.send ? wet : undefined, 0.3)
  s.tag = 'bed'
  live = { ctx, out }
  if (typeof (ctx as { decodeAudioData?: unknown }).decodeAudioData === 'function') void HEAT.load(ctx, ['guitar', 'kick', 'snare', 'crash']).catch(() => {})

  let seq = -1
  let plan: BedEvent[] = []
  let base = -1
  let song = -1

  const tick = () => {
    const st = getAudioSettings()
    const now = ctx.currentTime
    if (document.hidden || st.muted || st.ambience <= 0) return
    if (seq !== tierSeq) {
      // a new moment of the race: it starts on the song's next bar line (the first one starts the song)
      const first = song < 0
      seq = tierSeq
      song = first ? now + 0.3 : song
      base = nextBar(song, now + 0.3)
      plan = planStretch(tier, 600, !first)
    }
    while (plan.length && base + plan[0].at < now + AHEAD) {
      const e = plan.shift()!
      const at = base + e.at
      if (at < now - 0.05) continue
      playEvent(s, e, Math.max(0, at - now))
    }
    if (!plan.length) { base = nextBar(song, now + AHEAD); plan = planStretch(tier, 600, false) }
  }
  tick()
  const timer = setInterval(tick, TICK_MS)

  return () => {
    clearInterval(timer)
    if (live?.out === out) live = null
    const t = ctx.currentTime
    for (const g of [out.gain, wet.gain]) { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + FADE_OUT) }
    setTimeout(() => { try { out.disconnect(); wet.disconnect() } catch { /* gone already */ } }, (FADE_OUT + 0.2) * 1000)
  }
}
