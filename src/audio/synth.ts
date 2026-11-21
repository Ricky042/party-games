// The sound building blocks a cue draws with. All of it is Web Audio: no files. Each call schedules a sound `at`
// seconds from now on the bus the engine gave this Synth.

export interface ToneOpts {
  type?: OscillatorType
  /** Hz. */
  freq: number
  /** Seconds from now. */
  at?: number
  /** Length of the whole note, seconds. */
  dur?: number
  /** Attack, seconds. */
  attack?: number
  gain?: number
  /** Glide to this Hz over the note. */
  to?: number
  /** Vibrato: depth in Hz and rate in Hz. */
  vibrato?: [depth: number, rate: number]
  detune?: number
}

export interface NoiseOpts {
  at?: number
  dur?: number
  gain?: number
  attack?: number
  /** Filter type and the Hz it sits at (and glides to). */
  filter?: BiquadFilterType
  freq?: number
  to?: number
  q?: number
}

export class Synth {
  /** A tiny seeded random, so repeats of one cue vary a little (±3%) without sounding random. */
  private seed = 1

  constructor(readonly ctx: BaseAudioContext, readonly out: AudioNode, readonly gain = 1, readonly pitch = 0) {}

  /** A varying factor near 1, in the range 1±amount. */
  vary(amount = 0.03): number {
    this.seed = (this.seed * 16807 + Math.floor(this.ctx.currentTime * 1000)) % 2147483647
    return 1 + ((this.seed / 2147483647) * 2 - 1) * amount
  }

  /** Semitone shift applied to a frequency, using this cue's pitch option. */
  hz(f: number): number {
    return f * Math.pow(2, this.pitch / 12)
  }

  tone(o: ToneOpts) {
    const { ctx } = this
    const t = ctx.currentTime + (o.at ?? 0)
    const dur = o.dur ?? 0.3
    const attack = o.attack ?? 0.008
    const peak = (o.gain ?? 0.2) * this.gain
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = o.type ?? 'triangle'
    osc.frequency.setValueAtTime(this.hz(o.freq), t)
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, this.hz(o.to)), t + dur)
    if (o.detune) osc.detune.value = o.detune
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(peak, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    if (o.vibrato) {
      const lfo = ctx.createOscillator()
      const lg = ctx.createGain()
      lfo.frequency.value = o.vibrato[1]
      lg.gain.value = o.vibrato[0]
      lfo.connect(lg).connect(osc.frequency)
      lfo.start(t)
      lfo.stop(t + dur + 0.05)
    }
    osc.connect(g).connect(this.out)
    osc.start(t)
    osc.stop(t + dur + 0.05)
  }

  /** Notes one after another: freqs[i] at i*step seconds. */
  run(freqs: number[], step: number, o: Omit<ToneOpts, 'freq' | 'at'>) {
    freqs.forEach((f, i) => this.tone({ ...o, freq: f, at: i * step }))
  }

  /** Several notes at once. */
  chord(freqs: number[], o: Omit<ToneOpts, 'freq'>) {
    freqs.forEach(f => this.tone({ ...o, freq: f, gain: (o.gain ?? 0.2) / Math.sqrt(freqs.length) }))
  }

  /** A struck-bell tone: two inharmonic partners over a decaying fundamental (FM-ish). */
  bell(freq: number, o: { at?: number; dur?: number; gain?: number } = {}) {
    const dur = o.dur ?? 1.2
    const g = o.gain ?? 0.18
    this.tone({ freq, type: 'sine', dur, gain: g, at: o.at, attack: 0.004 })
    this.tone({ freq: freq * 2.76, type: 'sine', dur: dur * 0.55, gain: g * 0.45, at: o.at, attack: 0.002 })
    this.tone({ freq: freq * 5.4, type: 'sine', dur: dur * 0.25, gain: g * 0.2, at: o.at, attack: 0.002 })
  }

  /** A plucked string: a short triangle with a fast filter-like fall, plus a noise click. */
  pluck(freq: number, o: { at?: number; dur?: number; gain?: number } = {}) {
    const dur = o.dur ?? 0.55
    this.tone({ freq, type: 'triangle', dur, gain: o.gain ?? 0.22, at: o.at, attack: 0.002 })
    this.tone({ freq: freq * 2, type: 'sine', dur: dur * 0.4, gain: (o.gain ?? 0.22) * 0.35, at: o.at, attack: 0.002 })
    this.noise({ at: o.at, dur: 0.03, gain: (o.gain ?? 0.22) * 0.25, filter: 'highpass', freq: 3000 })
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
    const peak = (o.gain ?? 0.2) * this.gain
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(peak, t + (o.attack ?? 0.004))
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f).connect(g).connect(this.out)
    src.start(t)
    src.stop(t + dur + 0.02)
  }
}
