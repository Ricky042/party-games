// The wider synthesized range: instruments that hold, swell and breathe, built on the Synth's envelope helpers. They are
// what synthesis does well (pads, ensembles, reeds, a vowel choir, mallets, electric piano, leads) and the stand-ins the
// sampler plays while a game's recorded instruments are still loading. Every voice takes Hz (the cue's pitch option is
// applied here), schedules `at` seconds from now, and goes through the Synth's route (pan and the shared room).

import type { Envelope, Place, Synth } from './synth'

export interface VoiceOpts extends Place {
  dur?: number
  attack?: number
  release?: number
  /** 0..1: how far the tone's filter opens. */
  bright?: number
}

const cents = (c: number) => c

/** Where a voice's notes end, so its oscillators can be stopped. */
const endOf = (t: number, dur: number, e: Envelope) => t + Math.max(e.a + e.d, dur) + e.r

/** A bowed string section from synthesis: three detuned saws and a quiet square, a filter that opens as the bow bites,
 *  two body resonances, and vibrato that arrives a moment in. Long notes swell instead of plucking. */
export function bowed(s: Synth, freq: number, o: VoiceOpts & { vib?: boolean } = {}) {
  const { ctx } = s
  const t = ctx.currentTime + (o.at ?? 0)
  const dur = o.dur ?? 1.5
  const e: Envelope = { a: o.attack ?? 0.25, d: 0.25, s: 0.85, r: o.release ?? 0.35 }
  const end = endOf(t, dur, e)
  const f = s.hz(freq)
  const mix = ctx.createGain()
  mix.gain.value = 0.3
  const oscs: OscillatorNode[] = []
  for (const [type, det, lvl] of [['sawtooth', -7, 1], ['sawtooth', 0, 1], ['sawtooth', 7, 1], ['square', 0, 0.15]] as const) {
    const osc = ctx.createOscillator(), g = ctx.createGain()
    osc.type = type; osc.frequency.value = f; osc.detune.value = cents(det) * s.vary(0.3)
    g.gain.value = lvl
    osc.connect(g).connect(mix)
    oscs.push(osc)
  }
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'; lp.Q.value = 0.7
  s.filterEnv(lp.frequency, t, 350, 350 + 1850 * (o.bright ?? 1), { a: e.a, d: 0.5, s: 0.7, r: e.r }, dur)
  const body1 = ctx.createBiquadFilter(), body2 = ctx.createBiquadFilter()
  body1.type = 'peaking'; body1.frequency.value = 300; body1.Q.value = 1.2; body1.gain.value = 4
  body2.type = 'peaking'; body2.frequency.value = 2500; body2.Q.value = 1.5; body2.gain.value = 3
  const amp = ctx.createGain()
  s.adsr(amp.gain, t, (o.gain ?? 0.12) * s.gain, e, dur)
  mix.connect(lp).connect(body1).connect(body2).connect(amp)
  s.route(amp, o)
  if (o.vib !== false) s.delayedVibrato(oscs.map(x => x.detune), t, end, { cents: 12, rate: 5.4, delay: 0.3 })
  oscs.forEach(x => { x.start(t); x.stop(end + 0.05) })
}

/** A wide, warm pad: several detuned saws per note through a slow filter, a chorus, and the room. */
export function ensemble(s: Synth, freqs: number[], o: VoiceOpts & { voices?: number; spread?: number } = {}) {
  const { ctx } = s
  const t = ctx.currentTime + (o.at ?? 0)
  const dur = o.dur ?? 2
  const e: Envelope = { a: o.attack ?? 0.6, d: 0.4, s: 0.9, r: o.release ?? 0.8 }
  const end = endOf(t, dur, e)
  const n = o.voices ?? 4, spread = o.spread ?? 14
  const ch = s.chorus(end)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'; lp.Q.value = 0.5
  s.filterEnv(lp.frequency, t, 400, 400 + 3000 * (o.bright ?? 0.6), { a: e.a * 1.5, d: 0.6, s: 0.6, r: e.r }, dur)
  const amp = ctx.createGain()
  s.adsr(amp.gain, t, ((o.gain ?? 0.1) * s.gain) / Math.sqrt(freqs.length * n), e, dur)
  for (const freq of freqs) {
    for (let k = 0; k < n; k++) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'; osc.frequency.value = s.hz(freq)
      const d = n === 1 ? 0 : -spread + (2 * spread * k) / (n - 1)
      osc.detune.setValueAtTime(d * s.vary(0.2), t)
      osc.detune.linearRampToValueAtTime(d * 0.6, end)
      osc.connect(lp)
      osc.start(t); osc.stop(end + 0.05)
    }
  }
  lp.connect(amp).connect(ch.input)
  s.route(ch.output, o)
}

/** A synth pad: the ensemble, wider and slower, with a darker filter. */
export const synthPad = (s: Synth, freqs: number[], o: VoiceOpts = {}) =>
  ensemble(s, freqs, { voices: 5, spread: 22, attack: 1.2, bright: 0.4, release: 1.4, ...o })

const REED_HARMONICS: Record<'clarinet' | 'oboe' | 'flute', number[]> = {
  // amplitude of harmonics 1, 2, 3, … : clarinet odd only, oboe a strong 2nd to 5th, flute almost a sine
  clarinet: [1, 0, 0.45, 0, 0.25, 0, 0.12, 0, 0.06],
  oboe: [0.5, 1, 0.8, 0.6, 0.35, 0.2, 0.12, 0.08],
  flute: [1, 0.25, 0.1, 0.04],
}
const waves = new WeakMap<BaseAudioContext, Map<string, PeriodicWave>>()
function reedWave(ctx: BaseAudioContext, kind: keyof typeof REED_HARMONICS): PeriodicWave {
  let m = waves.get(ctx)
  if (!m) { m = new Map(); waves.set(ctx, m) }
  let w = m.get(kind)
  if (!w) {
    const h = REED_HARMONICS[kind]
    const real = new Float32Array(h.length + 1), imag = new Float32Array(h.length + 1)
    h.forEach((a, i) => { imag[i + 1] = a })
    w = ctx.createPeriodicWave(real, imag)
    m.set(kind, w)
  }
  return w
}

/** A woodwind from synthesis (clarinet, oboe or flute): its harmonic recipe, a quick tongued attack with a slight bloom,
 *  and late vibrato. */
export function reed(s: Synth, freq: number, o: VoiceOpts & { kind?: 'clarinet' | 'oboe' | 'flute' } = {}) {
  const { ctx } = s
  const t = ctx.currentTime + (o.at ?? 0)
  const dur = o.dur ?? 0.8
  const e: Envelope = { a: o.attack ?? 0.04, d: 0.08, s: 0.8, r: o.release ?? 0.12 }
  const end = endOf(t, dur, e)
  const osc = ctx.createOscillator()
  osc.setPeriodicWave(reedWave(ctx, o.kind ?? 'clarinet'))
  osc.frequency.value = s.hz(freq)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'; lp.frequency.value = Math.min(12000, s.hz(freq) * (4 + 6 * (o.bright ?? 0.6)))
  const amp = ctx.createGain()
  s.adsr(amp.gain, t, (o.gain ?? 0.12) * s.gain, e, dur)
  osc.connect(lp).connect(amp)
  s.route(amp, o)
  s.delayedVibrato(osc.detune, t, end, { cents: 8, rate: 5, delay: 0.25 })
  osc.start(t); osc.stop(end + 0.05)
}

/** Vowel formants: Hz and level of the first three. */
const VOWELS: Record<'a' | 'e' | 'o' | 'u', [number, number][]> = {
  a: [[800, 1], [1150, 0.5], [2900, 0.1]],
  e: [[400, 1], [1600, 0.35], [2700, 0.12]],
  o: [[450, 1], [800, 0.5], [2830, 0.1]],
  u: [[325, 1], [700, 0.3], [2530, 0.08]],
}

/** A choir from synthesis: three slightly detuned saws per note through the vowel's three formants, with a singer's
 *  vibrato. `to` morphs the vowel across the note ("ah" opening to "oh"). */
export function formantChoir(s: Synth, freqs: number[], o: VoiceOpts & { vowel?: keyof typeof VOWELS; to?: keyof typeof VOWELS } = {}) {
  const { ctx } = s
  const t = ctx.currentTime + (o.at ?? 0)
  const dur = o.dur ?? 2
  const e: Envelope = { a: o.attack ?? 0.5, d: 0.3, s: 0.9, r: o.release ?? 0.7 }
  const end = endOf(t, dur, e)
  const src = ctx.createGain()
  src.gain.value = 1 / Math.sqrt(freqs.length * 3)
  const dets: AudioParam[] = []
  for (const freq of freqs) for (const d of [-9, 0, 9]) {
    const osc = ctx.createOscillator()
    osc.type = 'sawtooth'; osc.frequency.value = s.hz(freq); osc.detune.value = d * s.vary(0.3)
    osc.connect(src)
    dets.push(osc.detune)
    osc.start(t); osc.stop(end + 0.05)
  }
  const amp = ctx.createGain()
  s.adsr(amp.gain, t, (o.gain ?? 0.1) * s.gain * 4, e, dur)
  const from = VOWELS[o.vowel ?? 'a'], to = o.to ? VOWELS[o.to] : null
  from.forEach(([hz, lvl], i) => {
    const bp = ctx.createBiquadFilter(), g = ctx.createGain()
    bp.type = 'bandpass'; bp.Q.value = 8 + i * 2
    bp.frequency.setValueAtTime(hz, t)
    if (to) bp.frequency.linearRampToValueAtTime(to[i][0], t + dur)
    g.gain.value = lvl
    src.connect(bp).connect(g).connect(amp)
  })
  s.route(amp, o)
  s.delayedVibrato(dets, t, end, { cents: 18, rate: 4.8 * s.vary(0.1), delay: 0.2, rampIn: 0.5 })
}

/** A struck bar or pan from a few sine modes, each `[ratio, level, decay share]`, with an optional pitch dip at the strike. */
export function modal(s: Synth, freq: number, partials: [number, number, number][], o: VoiceOpts & { dip?: number } = {}) {
  const { ctx } = s
  const t = ctx.currentTime + (o.at ?? 0)
  const dur = o.dur ?? 1.4
  const out = ctx.createGain()
  out.gain.value = (o.gain ?? 0.14) * s.gain
  const sum = partials.reduce((n, p) => n + p[1], 0)
  for (const [r, lvl, dec] of partials) {
    const osc = ctx.createOscillator(), g = ctx.createGain()
    osc.type = 'sine'
    const f = s.hz(freq) * r
    osc.frequency.setValueAtTime(o.dip ? f * Math.pow(2, -o.dip / 1200) : f, t)
    if (o.dip) osc.frequency.exponentialRampToValueAtTime(f, t + 0.03)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(lvl / sum, t + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.05, dur * dec))
    osc.connect(g).connect(out)
    osc.start(t); osc.stop(t + dur + 0.05)
  }
  s.route(out, o)
}

/** A marimba: the bar's tuned modes (1, 3.93, 9.2), the highs dying first, and a soft mallet click. */
export function marimba(s: Synth, freq: number, o: VoiceOpts = {}) {
  modal(s, freq, [[1, 1, 1], [3.93, 0.35, 0.25], [9.2, 0.12, 0.08]], { dur: 1.2, ...o })
  s.fm(freq * 4, { at: o.at, ratio: 3.1, index: 2, dur: 0.03, gain: (o.gain ?? 0.14) * 0.15, pan: o.pan, wet: o.wet })
}

/** A steel drum: harmonic modes, a small pitch dip at the strike, and an FM shimmer. */
export function steelDrum(s: Synth, freq: number, o: VoiceOpts = {}) {
  modal(s, freq, [[1, 1, 1], [2, 0.5, 0.6], [3.01, 0.3, 0.4]], { dur: 1.1, dip: 15, ...o })
  s.fm(freq, { at: o.at, ratio: 2, index: 0.8, dur: 0.6, gain: (o.gain ?? 0.14) * 0.3, pan: o.pan, wet: o.wet })
}

/** An electric piano: an FM body whose brightness falls away, and a short metallic tine. */
export function epiano(s: Synth, freq: number, o: VoiceOpts = {}) {
  const dur = o.dur ?? 1.6
  s.fm(freq, { at: o.at, ratio: 1, index: 2.5, dur, gain: o.gain ?? 0.12, pan: o.pan, wet: o.wet })
  s.fm(freq, { at: o.at, ratio: 14, index: 0.6, dur: 0.15, gain: (o.gain ?? 0.12) * 0.25, pan: o.pan, wet: o.wet })
}

/** A synth lead: unison saws (or squares) with a filter that opens and closes, gliding from `from` Hz if given. */
export function lead(s: Synth, freq: number, o: VoiceOpts & { wave?: 'sawtooth' | 'square'; from?: number; glide?: number; unison?: number } = {}) {
  const { ctx } = s
  const t = ctx.currentTime + (o.at ?? 0)
  const dur = o.dur ?? 0.8
  const e: Envelope = { a: o.attack ?? 0.02, d: 0.2, s: 0.7, r: o.release ?? 0.2 }
  const end = endOf(t, dur, e)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'; lp.Q.value = 4
  s.filterEnv(lp.frequency, t, 600, 600 + 3400 * (o.bright ?? 0.7), { a: 0.05, d: 0.3, s: 0.4, r: e.r }, dur)
  const amp = ctx.createGain()
  const u = o.unison ?? 3
  s.adsr(amp.gain, t, ((o.gain ?? 0.1) * s.gain) / Math.sqrt(u), e, dur)
  for (let k = 0; k < u; k++) {
    const osc = ctx.createOscillator()
    osc.type = o.wave ?? 'sawtooth'
    osc.detune.value = u === 1 ? 0 : -10 + (20 * k) / (u - 1)
    osc.frequency.setValueAtTime(s.hz(o.from ?? freq), t)
    if (o.from) osc.frequency.exponentialRampToValueAtTime(s.hz(freq), t + (o.glide ?? 0.08))
    osc.connect(lp)
    osc.start(t); osc.stop(end + 0.05)
  }
  lp.connect(amp)
  s.route(amp, o)
}

/** Every voice by name, for the sampler's stand-ins and the ear tool's instrument demos. Chord voices take a note list. */
export const VOICES = { bowed, reed, marimba, steelDrum, epiano, lead } as const
export const CHORD_VOICES = { ensemble, synthPad, formantChoir } as const
