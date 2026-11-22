// The sound building blocks a cue draws with. All of it is Web Audio: no files. Every call schedules a sound `at` seconds
// from now. The instruments are small physical models: a plucked string (Karplus-Strong), a drum skin, bronze and bells
// (inharmonic partials), a breathy flute, a brass horn, a pad. Each voice can sit in the shared room (`wet`) and in the
// stereo field (`pan`).

export interface Place {
  /** Seconds from now. */
  at?: number
  gain?: number
  /** -1 (left) .. 1 (right). */
  pan?: number
  /** Send to the shared room reverb, 0..1 (default: the pack's own). */
  wet?: number
}

export interface ToneOpts extends Place {
  type?: OscillatorType
  /** Hz. */
  freq: number
  /** Length of the whole note, seconds. */
  dur?: number
  /** Attack, seconds. */
  attack?: number
  /** Glide to this Hz over the note. */
  to?: number
  /** Vibrato: depth in Hz and rate in Hz. */
  vibrato?: [depth: number, rate: number]
  detune?: number
}

export interface NoiseOpts extends Place {
  dur?: number
  attack?: number
  /** Filter type and the Hz it sits at (and glides to). */
  filter?: BiquadFilterType
  freq?: number
  to?: number
  q?: number
}

/** An attack-decay-sustain-release shape: seconds, seconds, sustain level 0..1 of the peak, seconds. */
export interface Envelope { a: number; d: number; s: number; r: number }

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
/** Bronze gong: partial ratios and how long each rings (relative). */
const GONG: [number, number][] = [[1, 1], [1.47, 0.85], [2.09, 0.7], [2.57, 0.55], [3.6, 0.4], [4.9, 0.3], [6.3, 0.2]]
const BELL: [number, number][] = [[1, 1], [2.76, 0.55], [5.4, 0.3], [8.93, 0.15]]

export class Synth {
  /** 'bed' marks an ambience bed's synth: its recorded notes are the first to go when voices run out (sampler.ts). */
  tag?: string
  /** A tiny seeded random, so repeats of one cue vary a little (±3%) without sounding random. */
  private seed = 1

  constructor(
    readonly ctx: BaseAudioContext,
    readonly out: AudioNode,
    readonly gain = 1,
    readonly pitch = 0,
    /** The shared room (reverb and echo) input, if there is one. */
    readonly send?: AudioNode,
    /** The default wet level for this pack. */
    readonly space = 0.25,
  ) {}

  /** A varying factor near 1, in the range 1±amount. */
  vary(amount = 0.03): number {
    this.seed = (this.seed * 16807 + Math.floor(this.ctx.currentTime * 1000) + 7) % 2147483647
    return 1 + ((this.seed / 2147483647) * 2 - 1) * amount
  }

  /** Semitone shift applied to a frequency, using this cue's pitch option. */
  hz(f: number): number {
    return f * Math.pow(2, this.pitch / 12)
  }

  /** Join a voice to the dry output (panned) and to the room. */
  route(src: AudioNode, o: Place = {}) {
    let tail: AudioNode = src
    if (o.pan && typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner()
      p.pan.value = clamp(o.pan, -1, 1)
      src.connect(p)
      tail = p
    }
    tail.connect(this.out)
    const wet = o.wet ?? this.space
    if (this.send && wet > 0) {
      const w = this.ctx.createGain()
      w.gain.value = wet
      tail.connect(w)
      w.connect(this.send)
    }
  }

  /** Attack, decay, sustain, release on a gain: up to `peak` over `a`, down to `s`×peak over `d`, held until `dur`, then
   *  gone over `r`. Returns when the sound ends (stop the source then). The body that makes a note flow, not pluck. */
  adsr(p: AudioParam, t: number, peak: number, e: Envelope, dur: number): number {
    const top = Math.max(0.0001, peak)
    const hold = Math.max(0.0001, top * e.s)
    const held = Math.max(e.a + e.d, dur)
    p.setValueAtTime(0.0001, t)
    p.linearRampToValueAtTime(top, t + e.a)
    p.exponentialRampToValueAtTime(hold, t + e.a + e.d)
    p.setValueAtTime(hold, t + held)
    p.exponentialRampToValueAtTime(0.0001, t + held + e.r)
    return t + held + e.r
  }

  /** A filter that opens from `base` Hz to `peak` Hz over the attack, settles at `s` of the way, and closes on release. */
  filterEnv(p: AudioParam, t: number, base: number, peak: number, e: Envelope, dur: number) {
    const held = Math.max(e.a + e.d, dur)
    const sus = base + (peak - base) * e.s
    p.setValueAtTime(base, t)
    p.linearRampToValueAtTime(peak, t + e.a)
    p.linearRampToValueAtTime(sus, t + e.a + e.d)
    p.setValueAtTime(sus, t + held)
    p.linearRampToValueAtTime(base, t + held + e.r)
  }

  /** Vibrato in cents on a `detune` param that only arrives after `delay` and fades in over `rampIn`, as a player's does. */
  delayedVibrato(detune: AudioParam | AudioParam[], t: number, end: number, o: { cents?: number; rate?: number; delay?: number; rampIn?: number } = {}) {
    const { ctx } = this
    const lfo = ctx.createOscillator(), depth = ctx.createGain()
    lfo.frequency.value = (o.rate ?? 5.4) * this.vary(0.06)
    const start = t + (o.delay ?? 0.3)
    depth.gain.setValueAtTime(0, t)
    depth.gain.setValueAtTime(0, start)
    depth.gain.linearRampToValueAtTime(o.cents ?? 12, start + (o.rampIn ?? 0.4))
    lfo.connect(depth)
    for (const p of Array.isArray(detune) ? detune : [detune]) depth.connect(p)
    lfo.start(t)
    lfo.stop(end + 0.05)
  }

  /** A stereo chorus: the input dry, plus two short delays (12 and 19 ms) wobbling slowly, left and right. Returns the
   *  input to feed and the output to route; it runs until `end`. Warmth and width for pads and ensembles. */
  chorus(end: number): { input: GainNode; output: GainNode } {
    const { ctx } = this
    const input = ctx.createGain(), output = ctx.createGain()
    input.connect(output)
    const t = ctx.currentTime
    for (const [ms, side, rate] of [[12, -0.6, 0.31], [19, 0.6, 0.23]] as const) {
      const d = ctx.createDelay(0.05)
      d.delayTime.value = ms / 1000
      const lfo = ctx.createOscillator(), lg = ctx.createGain()
      lfo.frequency.value = rate
      lg.gain.value = 0.0025
      lfo.connect(lg).connect(d.delayTime)
      lfo.start(t)
      lfo.stop(end + 0.05)
      const lvl = ctx.createGain()
      lvl.gain.value = 0.7
      input.connect(d).connect(lvl)
      if (typeof ctx.createStereoPanner === 'function') {
        const p = ctx.createStereoPanner()
        p.pan.value = side
        lvl.connect(p).connect(output)
      } else lvl.connect(output)
    }
    return { input, output }
  }

  private env(g: GainNode, t: number, peak: number, attack: number, dur: number) {
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(Math.max(0.0001, peak), t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  }

  tone(o: ToneOpts) {
    const { ctx } = this
    const t = ctx.currentTime + (o.at ?? 0)
    const dur = o.dur ?? 0.3
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = o.type ?? 'triangle'
    osc.frequency.setValueAtTime(this.hz(o.freq), t)
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, this.hz(o.to)), t + dur)
    if (o.detune) osc.detune.value = o.detune
    this.env(g, t, (o.gain ?? 0.2) * this.gain, o.attack ?? 0.008, dur)
    if (o.vibrato) {
      const lfo = ctx.createOscillator()
      const lg = ctx.createGain()
      lfo.frequency.value = o.vibrato[1]
      lg.gain.value = o.vibrato[0]
      lfo.connect(lg).connect(osc.frequency)
      lfo.start(t)
      lfo.stop(t + dur + 0.05)
    }
    osc.connect(g)
    this.route(g, o)
    osc.start(t)
    osc.stop(t + dur + 0.05)
  }

  /** Notes one after another: freqs[i] at i*step seconds. */
  run(freqs: number[], step: number, o: Omit<ToneOpts, 'freq'>) {
    freqs.forEach((f, i) => this.tone({ ...o, freq: f, at: (o.at ?? 0) + i * step }))
  }

  /** Several notes at once. */
  chord(freqs: number[], o: Omit<ToneOpts, 'freq'>) {
    freqs.forEach(f => this.tone({ ...o, freq: f, gain: (o.gain ?? 0.2) / Math.sqrt(freqs.length) }))
  }

  /** Inharmonic partials, each ringing for its own share of `dur`: bells, gongs, cymbals, a struck bronze. */
  metal(freq: number, o: Place & { dur?: number; partials?: [number, number][]; attack?: number } = {}) {
    const dur = o.dur ?? 1.4
    const parts = o.partials ?? BELL
    const norm = parts.reduce((n, [, a]) => n + a, 0)
    parts.forEach(([ratio, ring], i) => {
      this.tone({ freq: freq * ratio, type: 'sine', dur: Math.max(0.05, dur * ring * (i ? 0.7 : 1)), gain: ((o.gain ?? 0.18) * (1 / (1 + i * 0.35))) / Math.sqrt(norm), at: o.at, pan: o.pan, wet: o.wet, attack: o.attack ?? 0.002 })
    })
  }

  bell(freq: number, o: Place & { dur?: number } = {}) {
    this.metal(freq, { ...o, partials: BELL })
  }

  /** A struck bronze or gong: a thump under a long shimmering ring. */
  gong(freq: number, o: Place & { dur?: number } = {}) {
    this.metal(freq, { ...o, dur: o.dur ?? 3, partials: GONG, attack: 0.01 })
    this.drum({ freq: freq / 2, at: o.at, gain: (o.gain ?? 0.18) * 1.4, dur: 0.5, pan: o.pan, wet: o.wet })
  }

  /** A real plucked string (Karplus-Strong): a lyre, a harp, an oud. `bright` 0..1 is how hard it is plucked. */
  string(freq: number, o: Place & { dur?: number; bright?: number } = {}) {
    const { ctx } = this
    const f = Math.max(40, this.hz(freq))
    const sr = ctx.sampleRate
    const dur = clamp(o.dur ?? 1.2, 0.1, 3)
    const n = Math.max(2, Math.round(sr / f))
    const len = Math.max(8, Math.floor(sr * dur))
    const buf = ctx.createBuffer(1, len, sr)
    const out = buf.getChannelData(0)
    const line = new Float32Array(n)
    const k = 0.15 + (o.bright ?? 0.6) * 0.8
    let prev = 0
    for (let i = 0; i < n; i++) { prev += k * ((Math.random() * 2 - 1) - prev); line[i] = prev }
    const decay = Math.pow(0.001, 1 / Math.max(1, dur * f))
    let idx = 0
    for (let i = 0; i < len; i++) {
      const a = line[idx], b = line[(idx + 1) % n]
      out[i] = a
      line[idx] = (a + b) * 0.5 * decay
      idx = (idx + 1) % n
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    const g = ctx.createGain()
    const t = ctx.currentTime + (o.at ?? 0)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime((o.gain ?? 0.3) * this.gain * 2.4, t + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(g)
    this.route(g, o)
    src.start(t)
    src.stop(t + dur + 0.02)
  }

  /** The old name: a short pluck. */
  pluck(freq: number, o: Place & { dur?: number } = {}) {
    this.string(freq, { dur: o.dur ?? 0.8, ...o })
  }

  /** A drum skin: a thump that falls in pitch, a second mode, and a slap of noise. `skin`: deep (dum), tek (high rim), slap. */
  drum(o: Place & { freq?: number; dur?: number; skin?: 'deep' | 'tek' | 'slap' } = {}) {
    const f = o.freq ?? 100
    const gain = o.gain ?? 0.4
    const skin = o.skin ?? 'deep'
    if (skin === 'deep') {
      this.tone({ freq: f * 2.2, to: f, type: 'sine', dur: o.dur ?? 0.4, gain, at: o.at, attack: 0.002, pan: o.pan, wet: o.wet })
      this.tone({ freq: f * 3.4, to: f * 1.58, type: 'sine', dur: (o.dur ?? 0.4) * 0.5, gain: gain * 0.35, at: o.at, attack: 0.002, pan: o.pan, wet: o.wet })
      this.noise({ at: o.at, dur: 0.07, gain: gain * 0.4, filter: 'lowpass', freq: 500, pan: o.pan, wet: o.wet })
    } else if (skin === 'tek') {
      this.tone({ freq: f * 3, to: f * 2, type: 'triangle', dur: 0.1, gain: gain * 0.6, at: o.at, attack: 0.001, pan: o.pan, wet: o.wet })
      this.tone({ freq: f * 5, to: f * 3.5, type: 'sine', dur: 0.05, gain: gain * 0.4, at: o.at, attack: 0.001, pan: o.pan, wet: o.wet })
    } else {
      this.tone({ freq: f * 4, to: f * 1.5, type: 'triangle', dur: 0.1, gain: gain * 0.6, at: o.at, attack: 0.001, pan: o.pan, wet: o.wet })
      this.tone({ freq: f * 2, to: f, type: 'sine', dur: 0.12, gain: gain * 0.3, at: o.at, pan: o.pan, wet: o.wet })
    }
  }

  /** A breathy reed flute (a ney): a soft attack, a slow vibrato that arrives late, and air. */
  flute(freq: number, o: Place & { dur?: number; breath?: number } = {}) {
    const dur = o.dur ?? 1
    const peak = o.gain ?? 0.16
    this.tone({ freq, type: 'sine', dur, gain: peak, at: o.at, attack: Math.min(0.12, dur * 0.3), vibrato: [freq * 0.007, 5.2], pan: o.pan, wet: o.wet })
    this.tone({ freq: freq * 2, type: 'sine', dur: dur * 0.9, gain: peak * 0.18, at: o.at, attack: 0.1, pan: o.pan, wet: o.wet })
    this.noise({ at: o.at, dur, gain: peak * (o.breath ?? 0.12), attack: Math.min(0.1, dur * 0.3), filter: 'bandpass', freq: this.hz(freq) * 2.2, q: 2.5, pan: o.pan, wet: o.wet })
  }

  /** A brass or ram horn: a saw that opens up as it swells, with a small scoop up to pitch. */
  horn(freq: number, o: Place & { dur?: number; attack?: number } = {}) {
    const { ctx } = this
    const t = ctx.currentTime + (o.at ?? 0)
    const dur = o.dur ?? 1.2
    const f = this.hz(freq)
    const osc = ctx.createOscillator(), osc2 = ctx.createOscillator()
    const lp = ctx.createBiquadFilter(), g = ctx.createGain()
    osc.type = 'sawtooth'; osc2.type = 'sawtooth'
    osc.frequency.setValueAtTime(f * 0.94, t); osc.frequency.exponentialRampToValueAtTime(f, t + 0.12)
    osc2.frequency.setValueAtTime(f * 0.94, t); osc2.frequency.exponentialRampToValueAtTime(f, t + 0.12)
    osc2.detune.value = 9
    lp.type = 'lowpass'; lp.Q.value = 1.2
    lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(2200, t + dur * 0.45)
    this.env(g, t, (o.gain ?? 0.16) * this.gain, o.attack ?? dur * 0.3, dur)
    osc.connect(lp); osc2.connect(lp); lp.connect(g)
    this.route(g, o)
    osc.start(t); osc2.start(t); osc.stop(t + dur + 0.05); osc2.stop(t + dur + 0.05)
  }

  /** A slow pad of detuned saws through a soft low-pass: strings, a choir, a held chord. */
  pad(freqs: number[], o: Place & { dur?: number; attack?: number; bright?: number } = {}) {
    const { ctx } = this
    const t = ctx.currentTime + (o.at ?? 0)
    const dur = o.dur ?? 3
    const lp = ctx.createBiquadFilter(), g = ctx.createGain()
    lp.type = 'lowpass'; lp.frequency.value = 500 + (o.bright ?? 0.4) * 2500; lp.Q.value = 0.5
    this.env(g, t, (o.gain ?? 0.14) * this.gain, o.attack ?? dur * 0.4, dur)
    lp.connect(g)
    const oscs: OscillatorNode[] = []
    for (const f of freqs) for (const d of [-7, 7]) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = this.hz(f)
      osc.detune.value = d
      const og = ctx.createGain(); og.gain.value = 1 / Math.sqrt(freqs.length * 2)
      osc.connect(og).connect(lp)
      osc.start(t); osc.stop(t + dur + 0.05)
      oscs.push(osc)
    }
    this.route(g, o)
  }

  /** A shaken metal rattle (a sistrum, jingles): a quick run of high inharmonic ticks. */
  rattle(o: Place & { dur?: number; count?: number; freq?: number } = {}) {
    const dur = o.dur ?? 0.5, count = o.count ?? 9
    for (let i = 0; i < count; i++) {
      const at = (o.at ?? 0) + (i / count) * dur + Math.random() * 0.01
      const f = (o.freq ?? 4200) * (0.9 + Math.random() * 0.4)
      this.tone({ freq: f, type: 'sine', dur: 0.09, gain: (o.gain ?? 0.07) * (1 - i / (count * 1.4)), at, attack: 0.001, pan: o.pan, wet: o.wet })
      this.tone({ freq: f * 1.51, type: 'sine', dur: 0.06, gain: (o.gain ?? 0.07) * 0.5 * (1 - i / (count * 1.4)), at, attack: 0.001, pan: o.pan, wet: o.wet })
    }
  }

  noise(o: NoiseOpts = {}) {
    const { ctx } = this
    const t = ctx.currentTime + (o.at ?? 0)
    const dur = o.dur ?? 0.15
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur))
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buf
    const f = ctx.createBiquadFilter()
    f.type = o.filter ?? 'bandpass'
    f.frequency.setValueAtTime(o.freq ?? 1500, t)
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur)
    f.Q.value = o.q ?? 0.8
    const g = ctx.createGain()
    this.env(g, t, (o.gain ?? 0.2) * this.gain, o.attack ?? 0.004, dur)
    src.connect(f).connect(g)
    this.route(g, o)
    src.start(t)
    src.stop(t + dur + 0.02)
  }

  /** A loop of filtered noise that runs until stopped (wind, water, a crowd): the ambience beds' voice. */
  loopNoise(o: { filter?: BiquadFilterType; freq?: number; q?: number; gain?: number; pan?: number; wet?: number; lfo?: { rate: number; depth: number } }): { stop: () => void; gain: GainNode } {
    const { ctx } = this
    const len = ctx.sampleRate * 4
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) { last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; data[i] = last }
    const src = ctx.createBufferSource()
    src.buffer = buf; src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = o.filter ?? 'lowpass'; f.frequency.value = o.freq ?? 600; f.Q.value = o.q ?? 0.7
    const g = ctx.createGain()
    g.gain.value = (o.gain ?? 0.1) * this.gain
    src.connect(f).connect(g)
    const stops: (() => void)[] = []
    if (o.lfo) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain()
      lfo.frequency.value = o.lfo.rate; lg.gain.value = (o.gain ?? 0.1) * this.gain * o.lfo.depth
      lfo.connect(lg).connect(g.gain)
      lfo.start(); stops.push(() => { try { lfo.stop() } catch { /* stopped */ } })
    }
    this.route(g, o)
    src.start()
    return { gain: g, stop: () => { stops.forEach(s => s()); try { src.stop() } catch { /* stopped */ } } }
  }

  /** Two-operator FM: a sine carrier bent by a sine modulator at freq*ratio (depth index*freq). The index decays by
   *  default: glockenspiel, vibraphone, zaps, bleeps. `to` glides the carrier. */
  fm(freq: number, o: Place & { ratio?: number; index?: number; dur?: number; attack?: number; to?: number; decayIndex?: boolean } = {}) {
    const { ctx } = this
    const t = ctx.currentTime + (o.at ?? 0)
    const dur = o.dur ?? 0.6
    const f = this.hz(freq)
    const ratio = o.ratio ?? 2
    const index = o.index ?? 1.5
    const car = ctx.createOscillator(), mod = ctx.createOscillator()
    const mg = ctx.createGain(), g = ctx.createGain()
    car.type = 'sine'; mod.type = 'sine'
    car.frequency.setValueAtTime(f, t)
    mod.frequency.setValueAtTime(f * ratio, t)
    if (o.to) {
      const f2 = Math.max(1, this.hz(o.to))
      car.frequency.exponentialRampToValueAtTime(f2, t + dur)
      mod.frequency.exponentialRampToValueAtTime(f2 * ratio, t + dur)
    }
    const depth = Math.max(0.0001, index * f)
    mg.gain.setValueAtTime(depth, t)
    if (o.decayIndex !== false) mg.gain.exponentialRampToValueAtTime(Math.max(0.0001, depth * 0.04), t + dur)
    mod.connect(mg).connect(car.frequency)
    this.env(g, t, (o.gain ?? 0.16) * this.gain, o.attack ?? 0.004, dur)
    car.connect(g)
    this.route(g, o)
    car.start(t); mod.start(t)
    car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05)
  }

  /** A pitched whoosh, zap or rip: an oscillator through a resonant band-pass that glides from -> to (no noise). */
  swept(o: Place & { from: number; to: number; dur?: number; type?: 'sawtooth' | 'square' | 'triangle'; freq?: number; q?: number; attack?: number }) {
    const { ctx } = this
    const t = ctx.currentTime + (o.at ?? 0)
    const dur = o.dur ?? 0.4
    const osc = ctx.createOscillator(), bp = ctx.createBiquadFilter(), g = ctx.createGain()
    osc.type = o.type ?? 'sawtooth'
    osc.frequency.value = this.hz(o.freq ?? 110)
    bp.type = 'bandpass'; bp.Q.value = o.q ?? 7
    bp.frequency.setValueAtTime(Math.max(20, this.hz(o.from)), t)
    bp.frequency.exponentialRampToValueAtTime(Math.max(20, this.hz(o.to)), t + dur)
    this.env(g, t, (o.gain ?? 0.2) * this.gain, o.attack ?? Math.min(0.03, dur * 0.2), dur)
    osc.connect(bp).connect(g)
    this.route(g, o)
    osc.start(t); osc.stop(t + dur + 0.05)
  }

  /** A timpani: a quick pitch drop onto the note plus a few short inharmonic modes, all sines. */
  timp(freq: number, o: Place & { dur?: number } = {}) {
    const dur = o.dur ?? 0.9
    const g = o.gain ?? 0.34
    const base = { at: o.at, pan: o.pan, wet: o.wet, type: 'sine' as const, attack: 0.002 }
    this.tone({ ...base, freq: freq * 1.06, to: freq, dur, gain: g })
    ;([[1.5, 0.45, 0.3], [1.99, 0.3, 0.2], [2.44, 0.2, 0.12]] as const).forEach(([r, d, a]) => {
      this.tone({ ...base, freq: freq * r, dur: dur * d, gain: g * a })
    })
  }

  /** A drawbar organ: sines at harmonics 1,2,3,4,6,8 for each note, with an optional slow tremolo. */
  organ(freqs: number[], o: Place & { dur?: number; attack?: number; drawbars?: number[]; tremolo?: number } = {}) {
    const { ctx } = this
    const t = ctx.currentTime + (o.at ?? 0)
    const dur = o.dur ?? 2
    const bars = o.drawbars ?? [1, 0.7, 0.5, 0.35, 0.2, 0.12]
    const harm = [1, 2, 3, 4, 6, 8]
    const g = ctx.createGain()
    this.env(g, t, (o.gain ?? 0.14) * this.gain, o.attack ?? Math.min(0.08, dur * 0.2), dur)
    const sum = bars.reduce((n, b) => n + b, 0) * Math.max(1, freqs.length)
    const stops: OscillatorNode[] = []
    freqs.forEach(f => harm.forEach((h, i) => {
      const a = bars[i] ?? 0
      if (!a) return
      const osc = ctx.createOscillator(), og = ctx.createGain()
      osc.type = 'sine'; osc.frequency.value = this.hz(f) * h
      og.gain.value = a / sum
      osc.connect(og).connect(g)
      osc.start(t); osc.stop(t + dur + 0.05)
      stops.push(osc)
    }))
    if (o.tremolo) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain()
      lfo.frequency.value = 6; lg.gain.value = o.tremolo * (o.gain ?? 0.14) * this.gain * 0.5
      lfo.connect(lg).connect(g.gain)
      lfo.start(t); lfo.stop(t + dur + 0.05)
    }
    this.route(g, o)
  }

  /** A steady oscillator that runs until stopped (an insect chorus, a drone). */
  loopTone(o: { freq: number; type?: OscillatorType; gain?: number; pan?: number; wet?: number; am?: { rate: number; depth: number } }): { stop: () => void; gain: GainNode } {
    const { ctx } = this
    const osc = ctx.createOscillator(), g = ctx.createGain()
    osc.type = o.type ?? 'sine'; osc.frequency.value = this.hz(o.freq)
    g.gain.value = (o.gain ?? 0.05) * this.gain
    osc.connect(g)
    const stops: (() => void)[] = []
    if (o.am) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain()
      lfo.type = 'square'; lfo.frequency.value = o.am.rate; lg.gain.value = (o.gain ?? 0.05) * this.gain * o.am.depth
      lfo.connect(lg).connect(g.gain)
      lfo.start(); stops.push(() => { try { lfo.stop() } catch { /* stopped */ } })
    }
    this.route(g, o)
    osc.start()
    return { gain: g, stop: () => { stops.forEach(s => s()); try { osc.stop() } catch { /* stopped */ } } }
  }
}
