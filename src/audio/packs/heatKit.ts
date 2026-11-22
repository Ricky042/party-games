// Heat's kit: the bank, the notes of race day, and the voices the Heat pack and its trackside bed play (see heat.ts).
// Recorded (banks/heat.ts): a distortion guitar, a brass section, a tubular bell, a Power-kit kick, snare, clap and crash,
// the marshal's whistle, applause and a reverse cymbal; each plays a synth stand-in until its file has decoded.
// Synthesized (no recording would fit a phone, and the soundfont has no cars): the engines, tyres, steam, Heat's sizzle,
// cards, cockpit switches, the start lamps and the PA announcer. Key: E Mixolydian (E F# G# A B C# D), power chords on E,
// A and D. Engines and tyres sit outside any key on purpose.

import type { Synth } from '../synth'
import { SampleBank, note, wantBank } from '../sampler'
import { HEAT_BANK } from '../banks/heat'

/** The Heat bank: its core (kick, snare, crash, guitar, brass) fetched once the race screens are up and sound is unlocked. */
export const HEAT = new SampleBank(HEAT_BANK)
export const wantHeat = () => wantBank(HEAT)

/** MIDI numbers for E Mixolydian, the notes race day uses. */
export const M = {
  E1: 28, B1: 35, D2: 38, E2: 40, Fs2: 42, A2: 45, B2: 47, D3: 50, E3: 52, Fs3: 54, Gs3: 56, A3: 57, B3: 59,
  Cs4: 61, D4: 62, E4: 64, Fs4: 66, Gs4: 68, A4: 69, B4: 71, Cs5: 73, D5: 74, E5: 76, Fs5: 78, Gs5: 80, A5: 81, B5: 83, E6: 88,
} as const

/** The pitch classes of E Mixolydian (for the tests). */
export const E_MIXO = new Set([4, 6, 8, 9, 11, 1, 2])

export interface O { at?: number; gain?: number; pan?: number; wet?: number; vel?: number; dur?: number }

// ── recorded voices, each with a stand-in ──

type Hit = 'kick' | 'snare' | 'clap' | 'crash' | 'whistle'
const HIT_KEY: Record<Hit, number> = { kick: 36, snare: 38, clap: 39, crash: 49, whistle: 72 }

/** A drum or the whistle at its own pitch (the cue's pitch option is cancelled); a synth stand-in until decoded. */
export function hit(s: Synth, name: Hit, o: O = {}) {
  if (HEAT.ready(name)) { note(s, HEAT, name, HIT_KEY[name] - s.pitch, { vel: 0.7, wet: 0.08, ...o }); return }
  void HEAT.load(s.ctx, [name]).catch(() => {})
  const g = o.gain ?? 0.5
  const p = { at: o.at, pan: o.pan, wet: 0.08 }
  const un = Math.pow(2, -s.pitch / 12)
  switch (name) {
    case 'kick': s.drum({ ...p, freq: 62, dur: 0.35, gain: g * 0.9, skin: 'deep' }); break
    case 'snare':
      s.noise({ ...p, dur: 0.18, gain: g * 0.35, filter: 'bandpass', freq: 2200, q: 0.6 })
      s.tone({ ...p, freq: 190 * un, type: 'triangle', dur: 0.09, gain: g * 0.25, attack: 0.001 })
      break
    case 'clap': for (let i = 0; i < 3; i++) s.noise({ at: (o.at ?? 0) + i * 0.012, pan: o.pan, dur: 0.05, gain: g * 0.3, filter: 'bandpass', freq: 1400, q: 1.2 }); break
    case 'crash': s.noise({ ...p, dur: 1.4, gain: g * 0.18, filter: 'highpass', freq: 5500, q: 0.4, attack: 0.002 }); break
    case 'whistle': s.tone({ ...p, freq: 2800 * un, type: 'sine', dur: 0.7, gain: g * 0.12, attack: 0.02, vibrato: [60, 28] }); break
  }
}

/** The grandstand: a warm, low roar from noise. No recording: the soundfont's applause crackled like rain (#435). */
export function crowd(s: Synth, o: O & { swell?: boolean } = {}) {
  crowdSynth(s, { ...o, dur: o.dur ?? 2.5 })
}

/** The rush of air: a reverse cymbal, or rising noise until it has decoded. `dur` cuts it short (its peak is its end). */
export function whoosh(s: Synth, o: O = {}) {
  const dur = o.dur ?? 0.8
  if (HEAT.ready('whoosh')) {
    // the recording builds for 2.2 s to its peak: played faster (and so higher) its peak lands at `dur`
    const up = Math.max(0, Math.min(24, 12 * Math.log2(2.2 / dur)))
    note(s, HEAT, 'whoosh', 60 + up - s.pitch, { vel: 0.6, wet: 0.2, ...o, dur: undefined })
    return
  }
  void HEAT.load(s.ctx, ['whoosh']).catch(() => {})
  s.noise({ at: o.at, pan: o.pan, wet: 0.15, dur, gain: (o.gain ?? 0.5) * 0.22, filter: 'bandpass', freq: 500, to: 3800, q: 1.1, attack: dur * 0.7 })
}

export const gtr = (s: Synth, m: number, o: O = {}) => note(s, HEAT, 'guitar', m, { vel: 0.7, wet: 0.12, ...o })
export const brass = (s: Synth, m: number, o: O = {}) => note(s, HEAT, 'brass', m, { vel: 0.7, wet: 0.2, ...o })
export const bell = (s: Synth, m: number, o: O = {}) => note(s, HEAT, 'bell', m, { vel: 0.6, wet: 0.3, ...o })

/** A power chord on the distortion guitar: root, fifth, octave. */
export function power(s: Synth, root: number, o: O = {}) {
  const g = (o.gain ?? 0.4) / Math.sqrt(3)
  ;[root, root + 7, root + 12].forEach((m, i) => gtr(s, m, { ...o, gain: g, pan: (o.pan ?? 0) + (i - 1) * 0.15 }))
}
/** Brass in a chord. */
export function brassChord(s: Synth, ms: readonly number[], o: O = {}) {
  const g = (o.gain ?? 0.4) / Math.sqrt(ms.length)
  ms.forEach((m, i) => brass(s, m, { ...o, gain: g, pan: (o.pan ?? 0) + (i / Math.max(1, ms.length - 1) - 0.5) * 0.4 }))
}

// ── synthesized voices: engines and tyres ──

/** A voice made of raw nodes: its own gain, panned (and swept, with `panTo`) into the pack's room. */
function voiceOut(s: Synth, t: number, o: { pan?: number; panTo?: number; wet?: number; end: number }): GainNode {
  const { ctx } = s
  const g = ctx.createGain()
  g.gain.value = 0
  if (o.panTo !== undefined && typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner()
    p.pan.setValueAtTime(Math.max(-1, Math.min(1, o.pan ?? 0)), t)
    p.pan.linearRampToValueAtTime(Math.max(-1, Math.min(1, o.panTo)), o.end)
    g.connect(p)
    s.route(p, { wet: o.wet })
  } else s.route(g, { pan: o.pan, wet: o.wet })
  return g
}

export interface EngineOpts { at?: number; dur?: number; from: number; to: number; gain?: number; pan?: number; panTo?: number; rasp?: number; wet?: number; lp?: number; attack?: number; release?: number }

/** An engine: two detuned sawtooths and a square sub, firing (an amplitude flutter at half the note), through a low-pass
 *  that opens with the revs, with a rasp of noise on top. `from` and `to` are the note in Hz (45 idle to 160 redline);
 *  the cue's pitch option raises it (a gear's step). */
export function engine(s: Synth, o: EngineOpts) {
  const { ctx } = s
  const t = ctx.currentTime + (o.at ?? 0)
  const dur = Math.max(0.08, o.dur ?? 0.6)
  const end = t + dur
  const f0 = s.hz(o.from) * s.vary(0.02), f1 = s.hz(o.to) * s.vary(0.02)
  const out = voiceOut(s, t, { pan: o.pan, panTo: o.panTo, wet: o.wet ?? 0.1, end })
  const peak = (o.gain ?? 0.4) * 0.22 * s.gain
  const stop = s.adsr(out.gain, t, peak, { a: o.attack ?? 0.03, d: 0.1, s: 0.85, r: o.release ?? 0.12 }, dur)

  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'; lp.Q.value = 2
  lp.frequency.setValueAtTime(Math.min(8000, f0 * 5 * (o.lp ?? 1)), t)
  lp.frequency.exponentialRampToValueAtTime(Math.min(9000, f1 * 7 * (o.lp ?? 1)), end)
  const body = ctx.createGain()
  body.gain.value = 1
  lp.connect(body).connect(out)

  // the firing: the body's level wobbles at half the note
  const fire = ctx.createOscillator(), depth = ctx.createGain()
  fire.type = 'triangle'
  fire.frequency.setValueAtTime(f0 / 2, t); fire.frequency.exponentialRampToValueAtTime(f1 / 2, end)
  depth.gain.value = 0.35
  fire.connect(depth).connect(body.gain)
  fire.start(t); fire.stop(stop + 0.05)

  const oscs: [OscillatorType, number, number][] = [['sawtooth', 1, -7], ['sawtooth', 1, 7], ['square', 0.5, 0]]
  for (const [type, mult, cents] of oscs) {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.detune.value = cents
    osc.frequency.setValueAtTime(f0 * mult, t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(10, f1 * mult), end)
    const lvl = ctx.createGain()
    lvl.gain.value = type === 'square' ? 0.5 : 0.45
    osc.connect(lvl).connect(lp)
    osc.start(t); osc.stop(stop + 0.05)
  }
  const rasp = o.rasp ?? 0.3
  if (rasp > 0) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * Math.min(3.5, dur + 0.3)))
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buf
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'; bp.Q.value = 3
    bp.frequency.setValueAtTime(f0 * 4, t); bp.frequency.exponentialRampToValueAtTime(f1 * 4, end)
    const lvl = ctx.createGain()
    lvl.gain.value = rasp * 0.6
    src.connect(bp).connect(lvl).connect(out)
    src.start(t); src.stop(stop + 0.05)
  }
}

/** The start horn: a stadium air horn, two reeds a major third apart (E4 and G sharp 4, over E3 for body) that scoop up
 *  into the note and blare through a horn's bandpass, with a breath of air at the bell. */
export function airHorn(s: Synth, o: { at?: number; gain?: number; dur?: number; pan?: number } = {}) {
  const { ctx } = s
  const t = ctx.currentTime + (o.at ?? 0)
  const dur = Math.max(0.2, o.dur ?? 1.1)
  const end = t + dur
  const out = voiceOut(s, t, { pan: o.pan, wet: 0.3, end })
  const peak = (o.gain ?? 0.4) * 0.3 * s.gain
  const stop = s.adsr(out.gain, t, peak, { a: 0.025, d: 0.2, s: 0.8, r: 0.2 }, dur)
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.7
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'; lp.frequency.value = 4200; lp.Q.value = 0.7
  const body = ctx.createGain()
  body.gain.value = 1
  bp.connect(lp).connect(body).connect(out)
  const hz = (m: number) => s.hz(440 * Math.pow(2, (m - 69) / 12))
  const reeds: [number, OscillatorType, number, number][] = [
    [M.E4, 'sawtooth', -6, 0.42], [M.E4, 'sawtooth', 6, 0.42], [M.Gs4, 'sawtooth', -5, 0.36], [M.Gs4, 'square', 5, 0.24], [M.E3, 'sawtooth', 0, 0.3],
  ]
  for (const [m, type, cents, lvl] of reeds) {
    const f = hz(m)
    const osc = ctx.createOscillator()
    osc.type = type
    osc.detune.value = cents
    osc.frequency.setValueAtTime(f * 0.93, t)
    osc.frequency.exponentialRampToValueAtTime(f, t + 0.07)
    const g = ctx.createGain()
    g.gain.value = lvl
    osc.connect(g).connect(bp)
    osc.start(t); osc.stop(stop + 0.05)
  }
  s.noise({ at: o.at, pan: o.pan, dur: Math.min(0.5, dur), gain: (o.gain ?? 0.4) * 0.08, filter: 'bandpass', freq: 2600, q: 1, attack: 0.01, wet: 0.2 })
}

/** Up a gear: the revs climb toward the redline, a clutch dip, then they settle on the new gear's pull. */
export function upshift(s: Synth, o: { at?: number; gain?: number } = {}) {
  const at = o.at ?? 0, g = o.gain ?? 0.4
  engine(s, { at, dur: 0.28, from: 70, to: 118, gain: g, rasp: 0.35, release: 0.04 })
  engine(s, { at: at + 0.31, dur: 0.45, from: 82, to: 96, gain: g * 0.85, rasp: 0.25, attack: 0.02 })
}
/** Down a gear: a throttle blip, then the revs drop with a pop from the exhaust. */
export function downshift(s: Synth, o: { at?: number; gain?: number } = {}) {
  const at = o.at ?? 0, g = o.gain ?? 0.4
  engine(s, { at, dur: 0.16, from: 80, to: 120, gain: g * 0.9, rasp: 0.3, release: 0.03 })
  engine(s, { at: at + 0.17, dur: 0.45, from: 110, to: 72, gain: g * 0.8, rasp: 0.2 })
  s.noise({ at: at + 0.2, dur: 0.04, gain: g * 0.3, filter: 'lowpass', freq: 900, q: 0.7, wet: 0.1 })
}

/** Tyre squeal: a sine and a triangle up in the 2 kHz range with a quick wobble, over a thin band of noise. Kept modest
 *  so it never masks the cues around it. `wobble` widens it (a spin), `to` slides it. */
export function squeal(s: Synth, o: { at?: number; dur?: number; f?: number; to?: number; gain?: number; pan?: number; panTo?: number; wobble?: number }) {
  const { ctx } = s
  const t = ctx.currentTime + (o.at ?? 0)
  const dur = o.dur ?? 0.5
  const end = t + dur
  const f = (o.f ?? 1900) * s.vary(0.03), f1 = (o.to ?? o.f ?? 1900) * s.vary(0.03)
  const out = voiceOut(s, t, { pan: o.pan, panTo: o.panTo, wet: 0.12, end })
  const stop = s.adsr(out.gain, t, (o.gain ?? 0.3) * 0.09 * s.gain, { a: Math.min(0.1, dur * 0.3), d: 0.05, s: 0.8, r: 0.12 }, dur)
  const lfo = ctx.createOscillator(), lg = ctx.createGain()
  lfo.frequency.value = 9 * s.vary(0.1)
  lg.gain.value = 35 * (o.wobble ?? 1)
  lfo.connect(lg)
  lfo.start(t); lfo.stop(stop + 0.05)
  ;(['sine', 'triangle'] as OscillatorType[]).forEach((type, i) => {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(f * (i ? 1.006 : 1), t)
    osc.frequency.linearRampToValueAtTime(f1 * (i ? 1.006 : 1), end)
    lg.connect(osc.frequency)
    const lvl = ctx.createGain()
    lvl.gain.value = i ? 0.5 : 0.8
    osc.connect(lvl).connect(out)
    osc.start(t); osc.stop(stop + 0.05)
  })
  s.noise({ at: o.at, pan: o.pan, dur, gain: (o.gain ?? 0.3) * 0.12, filter: 'bandpass', freq: 2200, to: Math.max(800, f1 * 1.1), q: 6, attack: Math.min(0.1, dur * 0.3), wet: 0.1 })
}

// ── synthesized voices: the car's cockpit and the cards ──

/** A Heat card slapped onto the pile: a hiss and a hot FM blip (the pitch option climbs the pile). */
export function sizzle(s: Synth, o: O = {}) {
  const g = o.gain ?? 0.4
  s.noise({ at: o.at, pan: o.pan, dur: 0.09, gain: g * 0.22, filter: 'highpass', freq: 4200, q: 0.7, wet: 0.08 })
  s.fm(s.hz(1150), { at: o.at, pan: o.pan, dur: 0.12, gain: g * 0.14, ratio: 1.41, index: 3, attack: 0.002, wet: 0.08 })
}
/** Steam off the engine (cooling down): a falling hiss. */
export function steam(s: Synth, o: O = {}) {
  const g = o.gain ?? 0.4
  s.noise({ at: o.at, pan: o.pan, dur: o.dur ?? 0.5, gain: g * 0.2, filter: 'bandpass', freq: 3200, to: 1100, q: 1, attack: 0.02, wet: 0.15 })
}
/** A card flicked off the deck: a paper tick (pitch option lifts it). */
export function flick(s: Synth, o: O = {}) {
  const g = o.gain ?? 0.4
  s.noise({ at: o.at, pan: o.pan, dur: 0.03, gain: g * 0.25, filter: 'bandpass', freq: s.hz(2600), q: 1.2, wet: 0.05 })
  s.tone({ at: o.at, pan: o.pan, freq: s.hz(900), type: 'sine', dur: 0.018, gain: g * 0.12, attack: 0.001, wet: 0.05 })
}
/** A card slapped down on the table. */
export function slap(s: Synth, o: O = {}) {
  const g = o.gain ?? 0.4
  s.noise({ at: o.at, pan: o.pan, dur: 0.06, gain: g * 0.35, filter: 'bandpass', freq: s.hz(1500), q: 0.9, wet: 0.06 })
  s.tone({ at: o.at, pan: o.pan, freq: s.hz(320), type: 'triangle', dur: 0.05, gain: g * 0.2, attack: 0.001, wet: 0.05 })
}
/** A cockpit toggle switch. */
export function click(s: Synth, o: O = {}) {
  const g = o.gain ?? 0.4
  s.noise({ at: o.at, pan: o.pan, dur: 0.012, gain: g * 0.3, filter: 'highpass', freq: 3000, q: 0.7, wet: 0.04 })
  s.tone({ at: o.at, pan: o.pan, freq: s.hz(2400), type: 'sine', dur: 0.014, gain: g * 0.14, attack: 0.001, wet: 0.04 })
}
/** The gear knob's clunk. */
export function clunk(s: Synth, o: O = {}) {
  const g = o.gain ?? 0.4
  s.tone({ at: o.at, pan: o.pan, freq: s.hz(120), type: 'triangle', dur: 0.07, gain: g * 0.4, attack: 0.002, wet: 0.05 })
  s.noise({ at: o.at, pan: o.pan, dur: 0.05, gain: g * 0.22, filter: 'lowpass', freq: 800, q: 0.8, wet: 0.05 })
}
/** A start lamp or a dash warning: a short sine and square through a band-pass. */
export function beep(s: Synth, f: number, o: O = {}) {
  const g = o.gain ?? 0.4, dur = o.dur ?? 0.12
  s.tone({ at: o.at, pan: o.pan, freq: s.hz(f), type: 'sine', dur, gain: g * 0.2, attack: 0.004, wet: 0.15 })
  s.tone({ at: o.at, pan: o.pan, freq: s.hz(f), type: 'square', dur, gain: g * 0.04, attack: 0.004, wet: 0.15 })
}

// ── the grandstand and the PA ──

/** A crowd from noise: three bands (a low roar, voices, a little air), kept under 1.5 kHz so it never hisses, swelling together. */
export function crowdSynth(s: Synth, o: O & { swell?: boolean } = {}) {
  const dur = o.dur ?? 2.5, g = o.gain ?? 0.4
  const bands: [number, number, number][] = [[260, 0.9, 0.55], [620, 1.1, 0.4], [1300, 1.4, 0.1]]
  bands.forEach(([f, q, lvl], i) =>
    s.noise({ at: (o.at ?? 0) + i * 0.03, pan: (o.pan ?? 0) + (i - 1) * 0.4, dur, gain: g * lvl * 0.35, filter: 'bandpass', freq: f * s.vary(0.05), to: f * (o.swell ? 1.25 : 1.02), q, attack: o.swell ? dur * 0.45 : 0.15, wet: 0.3 }))
}

/** The PA: a ding-dong on the tubular bell, then an announcer's unintelligible voice, band-limited and echoing across the
 *  track. `words` is how many syllables (about 5 a second). */
export function pa(s: Synth, o: { at?: number; gain?: number; words?: number; pan?: number } = {}) {
  const at = o.at ?? 0, g = o.gain ?? 0.4
  bell(s, M.Gs4, { at, gain: g * 0.5, dur: 1.2, pan: o.pan })
  bell(s, M.E4, { at: at + 0.55, gain: g * 0.5, dur: 1.6, pan: o.pan })
  const n = o.words ?? 9
  let t = at + 1.4
  for (let i = 0; i < n; i++) {
    const len = 0.1 + ((i * 7) % 5) * 0.03
    const f = 150 + ((i * 37) % 7) * 12
    for (const echo of [0, 0.19, 0.34]) {
      const eg = echo === 0 ? 1 : echo < 0.3 ? 0.38 : 0.18
      s.tone({ at: t + echo, pan: o.pan, freq: s.hz(f), to: s.hz(f * (i % 3 === 2 ? 0.86 : 1.06)), type: 'sawtooth', dur: len, gain: g * 0.05 * eg, attack: 0.02, wet: 0.4 })
      s.noise({ at: t + echo, pan: o.pan, dur: len, gain: g * 0.07 * eg, filter: 'bandpass', freq: [700, 1100, 1800, 1300, 900][i % 5], q: 4, attack: 0.02, wet: 0.4 })
    }
    t += len + (i % 4 === 3 ? 0.22 : 0.05)
  }
}
