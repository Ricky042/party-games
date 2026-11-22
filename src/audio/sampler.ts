// The sampler: plays a game's recorded instruments (a bank, see bank.ts) with the same calls a cue makes to the Synth.
// A note picks the zone nearest its pitch, shifts it with playbackRate, loops a held note past the end of its recording,
// shapes it with an envelope and a velocity filter, and goes through the Synth's route (pan and the shared room).
// Nothing waits on a download: until an instrument is decoded, a synthesized voice of the same role plays instead, and
// the first ask starts its download. Core instruments start downloading as soon as sound is unlocked (wantBank).

import type { BankInstrument, BankManifest, Zone } from './bank'
import { onAudioContext } from './engine'
import type { Place, Synth } from './synth'
import { bowed, ensemble, formantChoir, lead, marimba, reed } from './voices'

/** The most sample voices sounding at once; past it the oldest fades out quickly. */
export const MAX_SAMPLE_VOICES = 24

export const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

export interface NoteOpts extends Place {
  /** Seconds the note is held (a one-shot rings for its recording unless this is shorter). */
  dur?: number
  /** Seconds to swell in (default: the recording's own attack, a few ms). */
  attack?: number
  /** Seconds to fade after `dur`. */
  release?: number
  /** 0..1 how hard it is played: louder and brighter (default 0.7). */
  vel?: number
}

/** Which zone plays `midi`: one whose range holds it, else the nearest; among round-robin takes, the `turn`th. */
export function pickZone(zones: readonly Zone[], midi: number, turn = 0): Zone | undefined {
  if (!zones.length) return undefined
  let fit = zones.filter(z => midi >= z.lo && midi <= z.hi)
  if (!fit.length) {
    const dist = (z: Zone) => (midi < z.lo ? z.lo - midi : midi - z.hi)
    const best = Math.min(...zones.map(dist))
    fit = zones.filter(z => dist(z) === best)
  }
  // takes of the same note share a root; prefer the root nearest the note, then rotate between its takes
  const near = Math.min(...fit.map(z => Math.abs(z.root - midi)))
  const takes = fit.filter(z => Math.abs(z.root - midi) - near < 0.75).sort((a, b) => (a.rr ?? 1) - (b.rr ?? 1))
  return takes[turn % takes.length]
}

type Fetcher = (url: string) => Promise<ArrayBuffer>
let fetcher: Fetcher = async url => {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r.arrayBuffer()
}
/** The offline renderer (tools/audio/ear) reads the files from disk instead. */
export function setSampleFetcher(f: Fetcher) {
  fetcher = f
}

/** Sounding sample voices, oldest first. */
const sounding: { start: number; end: number; peak: number; low: boolean; amp: GainNode; src: AudioBufferSourceNode; ctx: BaseAudioContext }[] = []

/** Every recorded note played while logging is on (tests and the ear measure voice counts from it). */
export interface LoggedNote { name: string; midi: number; start: number; end: number; bed: boolean }
let noteLog: LoggedNote[] | null = null
/** Start (true) or stop logging notes; returns the log so far. */
export function recordSampleNotes(on: boolean): LoggedNote[] {
  const was = noteLog ?? []
  noteLog = on ? [] : null
  return was
}
/** The most notes of a log that sound at once. */
export function peakVoices(log: readonly LoggedNote[]): number {
  let best = 0
  for (const a of log) best = Math.max(best, log.filter(b => b.start <= a.start && b.end > a.start).length)
  return best
}

export class SampleBank {
  private buffers = new Map<string, AudioBuffer>()
  private loading = new Map<string, Promise<void>>()
  private turns = new Map<string, number>()

  constructor(readonly manifest: BankManifest) {}

  get id() { return this.manifest.id }

  instrument(name: string): BankInstrument | undefined {
    return this.manifest.instruments[name]
  }

  /** Whether every zone of an instrument is decoded. */
  ready(name: string): boolean {
    const inst = this.instrument(name)
    return !!inst && inst.zones.every(z => this.buffers.has(z.file))
  }

  /** Download and decode instruments (all of them if no names): resolves when done; a failed file leaves its stand-in. */
  load(ctx: BaseAudioContext, names: string[] = Object.keys(this.manifest.instruments)): Promise<void> {
    return Promise.all(names.map(n => {
      let p = this.loading.get(n)
      if (!p) {
        const inst = this.instrument(n)
        p = Promise.all((inst?.zones ?? []).map(async z => {
          try {
            const data = await fetcher(this.manifest.base + z.file)
            this.buffers.set(z.file, await ctx.decodeAudioData(data))
          } catch { /* the stand-in keeps playing */ }
        })).then(() => {})
        this.loading.set(n, p)
      }
      return p
    })).then(() => {})
  }

  /** The core instruments: the ones the set's cues lean on. */
  core(): string[] {
    return Object.entries(this.manifest.instruments).filter(([, i]) => i.core).map(([n]) => n)
  }

  /** The zone and its decoded buffer for a note, if it has loaded. Rotates round-robin takes. */
  take(name: string, midi: number): { zone: Zone; buffer: AudioBuffer } | undefined {
    const inst = this.instrument(name)
    if (!inst) return undefined
    const key = `${name}:${Math.round(midi)}`
    const turn = this.turns.get(key) ?? 0
    this.turns.set(key, turn + 1)
    const zone = pickZone(inst.zones, midi, turn)
    const buffer = zone && this.buffers.get(zone.file)
    return zone && buffer ? { zone, buffer } : undefined
  }

  /** Test hook: pretend a file has decoded. */
  setBufferForTest(file: string, buf: AudioBuffer) {
    this.buffers.set(file, buf)
  }
}

/** Start downloading a bank's core instruments as soon as sound is unlocked (a game calls this when its set is chosen). */
export function wantBank(bank: SampleBank) {
  onAudioContext(ctx => { void bank.load(ctx, bank.core()) })
}

/** Fetch the rest of a bank too, once its core is in (big scores use the other instruments). */
export function wantWholeBank(bank: SampleBank) {
  onAudioContext(ctx => { void bank.load(ctx, bank.core()).then(() => bank.load(ctx)) })
}

/** The synthesized stand-in for an instrument that has not loaded yet, by the manifest's `fallback` name. */
function standIn(s: Synth, fallback: string, midi: number, o: NoteOpts) {
  const f = midiHz(midi)
  const dur = o.dur ?? 1
  const gain = (o.gain ?? 0.5) * 0.25
  const v = { at: o.at, pan: o.pan, wet: o.wet, dur, gain, attack: o.attack, release: o.release }
  switch (fallback) {
    case 'ensemble': return ensemble(s, [f], v)
    case 'bowed': return bowed(s, f, v)
    case 'formantChoir': return formantChoir(s, [f], { ...v, gain: gain * 0.6 })
    case 'reed': return reed(s, f, { ...v, kind: midi >= 72 ? 'flute' : 'clarinet' })
    case 'horn': return s.horn(f, { at: o.at, pan: o.pan, wet: o.wet, dur, gain, attack: o.attack })
    case 'string': return s.string(f, { at: o.at, pan: o.pan, wet: o.wet, dur: Math.max(dur, 0.6), gain })
    case 'timp': return s.timp(f, { at: o.at, pan: o.pan, wet: o.wet, dur: Math.max(dur, 0.9), gain: gain * 1.4 })
    case 'bell': return s.bell(f, { at: o.at, pan: o.pan, wet: o.wet, dur: Math.max(dur, 1.2), gain })
    case 'marimba': return marimba(s, f, v)
    case 'lead': return lead(s, f, v)
    default: return s.fm(f, { at: o.at, pan: o.pan, wet: o.wet, dur: Math.max(dur, 0.8), gain, ratio: 1, index: 0.8, attack: o.attack ?? 0.05, decayIndex: false })
  }
}

/** Play one note of a recorded instrument (MIDI number; the cue's pitch option applies). */
export function note(s: Synth, bank: SampleBank, name: string, midi: number, o: NoteOpts = {}) {
  const inst = bank.instrument(name)
  if (!inst) return
  const m = midi + s.pitch
  const got = bank.take(name, m)
  if (!got) {
    void bank.load(s.ctx, [name])
    standIn(s, inst.fallback, midi, o)
    return
  }
  const { ctx } = s
  const { zone, buffer } = got
  const t = ctx.currentTime + (o.at ?? 0)
  const rate = Math.pow(2, (m - zone.root) / 12)
  // AAC adds a few ms of encoder padding at the start that some decoders keep: skip it, and shift the loop by it, so the
  // note starts on its onset and the loop lands on the seam the prep tool baked
  const pad = Math.min(0.06, Math.max(0, buffer.duration - zone.seconds))
  const natural = (buffer.duration - pad) / rate
  const loops = inst.kind === 'sustain' && !!zone.loop
  // a one-shot rings for its recording; a held note lasts `dur` (looping past the recording when it can)
  const dur = inst.kind === 'oneshot' ? Math.min(o.dur ?? natural, natural) : loops ? (o.dur ?? 1) : Math.min(o.dur ?? 1, natural)
  const release = Math.min(o.release ?? (inst.kind === 'oneshot' ? 0.08 : 0.35), inst.kind === 'oneshot' ? Math.max(0.02, natural - dur + 0.08) : 9)
  const vel = Math.min(1, Math.max(0.05, o.vel ?? 0.7))

  // The cap counts the voices that will be sounding when this one starts, not every note a cue has booked: a long cue
  // schedules all its notes up front, and counting those killed its own opening notes before they played. A bed's
  // voices (a Synth tagged 'bed') are the lowest: a cue steals them first, and a bed note never steals a cue's voice.
  const low = s.tag === 'bed'
  const now = ctx.currentTime
  for (let i = sounding.length - 1; i >= 0; i--) if (sounding[i].end < now || sounding[i].ctx !== ctx) sounding.splice(i, 1)
  const overlapping = () => sounding.filter(v => v.start <= t && v.end > t)
  for (let over = overlapping(); over.length >= MAX_SAMPLE_VOICES; over = overlapping()) {
    const pool = over.filter(v => v.low).length ? over.filter(v => v.low) : low ? [] : over
    if (!pool.length) return
    const old = pool.reduce((a, b) => (b.start < a.start ? b : a))
    sounding.splice(sounding.indexOf(old), 1)
    // fade it as this note starts (now, for a note played now); its level then is unknown ahead of time, so the fade
    // starts from a quiet floor rather than a jump
    const at = Math.max(now, t)
    try {
      old.amp.gain.cancelScheduledValues(at)
      old.amp.gain.setValueAtTime(at <= now ? old.amp.gain.value || 0.0001 : old.peak * 0.3, at)
      old.amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.04)
      old.src.stop(at + 0.06)
    } catch { /* already stopped */ }
  }

  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.playbackRate.value = rate
  if (loops && zone.loop) {
    src.loop = true
    src.loopStart = zone.loop[0] + pad
    src.loopEnd = zone.loop[1] + pad
  }
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = Math.min(18000, 900 + 15000 * vel * vel)
  const amp = ctx.createGain()
  const peak = (o.gain ?? 0.5) * s.gain * (zone.gain ?? 1) * (inst.gain ?? 1) * (0.35 + 0.65 * vel)
  const end = s.adsr(amp.gain, t, peak, { a: o.attack ?? 0.004, d: 0.05, s: 1, r: release }, dur)
  src.connect(lp).connect(amp)
  s.route(amp, o)
  src.start(t, pad)
  src.stop(end + 0.05)

  sounding.push({ start: t, end, peak, low, amp, src, ctx })
  noteLog?.push({ name, midi, start: t, end, bed: low })
}

/** Several notes at once (a chord), spread a little across the stereo field. */
export function chordOf(s: Synth, bank: SampleBank, name: string, midis: number[], o: NoteOpts & { spread?: number } = {}) {
  const spread = o.spread ?? 0.3
  midis.forEach((m, i) => {
    const pan = (o.pan ?? 0) + (midis.length > 1 ? (i / (midis.length - 1) - 0.5) * spread : 0)
    note(s, bank, name, m, { ...o, pan, gain: (o.gain ?? 0.5) / Math.sqrt(midis.length) })
  })
}

/** A legato phrase: each note `[midi, beats]` held into the next with a short overlap, so the line sings instead of
 *  stepping. `step` is seconds per beat; a midi of null is a rest. */
export function line(s: Synth, bank: SampleBank, name: string, notes: [number | null, number][], o: NoteOpts & { step?: number; overlap?: number } = {}) {
  const step = o.step ?? 0.3
  const overlap = o.overlap ?? 0.08
  let at = o.at ?? 0
  notes.forEach(([m, beats], i) => {
    const len = beats * step
    if (m !== null) {
      const last = i === notes.length - 1
      note(s, bank, name, m, {
        ...o,
        at,
        dur: last ? (o.dur ?? len) : len + overlap,
        attack: i === 0 ? o.attack : Math.max(o.attack ?? 0, 0.05),
        release: last ? o.release : Math.max(0.12, overlap * 1.5),
      })
    }
    at += len
  })
}

/** Test hook. */
export function resetSamplerForTest() {
  sounding.length = 0
  noteLog = null
}
