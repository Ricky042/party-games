// The ear: renders sound cues offline, as the app would play them (the real pack, the real room reverb and limiter), so
// Claude can judge a sound without hearing it. For each cue it writes a WAV, a spectrogram over a waveform (PNG, through
// ffmpeg) and numbers: loudness, how much of the cue is sustained vs plucked, how often new notes strike, how fast notes
// die away, and how much of the energy falls outside the game's key.
//
//   npm run ear -- dc "ring:*" set:wol --key G-lydian
//   npm run ear -- duel tap --out A:/claude-work/ear
//
// Output: <out>/<pack>/<cue>.wav, .png, and summary.md + metrics.json for the whole run.

import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { OfflineAudioContext } from 'node-web-audio-api'
import { Synth } from '../../src/audio/synth'
import { buildRoom } from '../../src/audio/engine'
import type { SoundPack } from '../../src/audio/types'
import { setSampleFetcher } from '../../src/audio/sampler'

const SR = 44100

const PACKS: Record<string, () => Promise<SoundPack>> = {
  dc: async () => (await import('../../src/audio/packs/dc')).default,
  duel: async () => (await import('../../src/audio/packs/duel')).default,
  duelMusic: async () => (await import('../../src/audio/packs/duelMusic')).musicPack,
  tend: async () => (await import('../../src/audio/packs/tend')).default,
  tendMusic: async () => (await import('../../src/audio/packs/tendMusic')).musicPack,
  tendFlow: async () => (await import('../../src/audio/packs/tendFlow')).flowPack,
  shared: async () => (await import('../../src/audio/packs/shared')).sharedPack,
  home: async () => (await import('../../src/audio/packs/home')).default,
  heat: async () => (await import('../../src/audio/packs/heat')).default,
  harmonies: async () => (await import('../../src/audio/packs/harmonies')).default,
  wingspan: async () => (await import('../../src/audio/packs/wingspan')).default,
  voices: async () => {
    const v = await import('../../src/audio/voices')
    const G = 196, B = 246.94, D = 293.66, Cs = 277.18, A = 220
    const oath = [G, A, B, Cs, D]
    return {
      id: 'voices',
      cues: {
        bowed: s => { oath.forEach((f, i) => v.bowed(s, f, { at: i * 0.45, dur: 0.55, attack: 0.12 })) ; v.bowed(s, G / 2, { dur: 2.6, attack: 0.5, gain: 0.08 }) },
        ensemble: s => { v.ensemble(s, [G, B, D, 369.99], { dur: 2.5 }) },
        synthPad: s => { v.synthPad(s, [G / 2, D, B * 2], { dur: 3 }) },
        clarinet: s => { oath.forEach((f, i) => v.reed(s, f, { at: i * 0.35, dur: 0.4, kind: 'clarinet' })) },
        oboe: s => { oath.forEach((f, i) => v.reed(s, f * 2, { at: i * 0.35, dur: 0.4, kind: 'oboe' })) },
        flute: s => { oath.forEach((f, i) => v.reed(s, f * 2, { at: i * 0.35, dur: 0.4, kind: 'flute' })) },
        choirAhOh: s => { v.formantChoir(s, [G, D, B * 2], { dur: 2.5, vowel: 'a', to: 'o' }) },
        marimba: s => { oath.forEach((f, i) => v.marimba(s, f * 2, { at: i * 0.2 })) },
        steelDrum: s => { oath.forEach((f, i) => v.steelDrum(s, f * 2, { at: i * 0.22 })) },
        epiano: s => { [G, B, D].forEach((f, i) => v.epiano(s, f, { at: i * 0.05 })) },
        lead: s => { v.lead(s, D * 2, { from: G * 2, dur: 1 }) },
      },
    } as SoundPack
  },
}

/** Pitch classes in each key the packs use (0 = C). */
const KEYS: Record<string, number[]> = {
  'G-lydian': [7, 9, 11, 1, 2, 4, 6],
  'Bb-major': [10, 0, 2, 3, 5, 7, 9],
  'C-phrygian': [0, 1, 3, 5, 7, 8, 10],
  'E-whole': [4, 6, 8, 10, 0, 2],
  'D-phrygdom': [2, 3, 6, 7, 9, 10, 0],
  'A-minor': [9, 11, 0, 2, 4, 5, 7],
  'Ab-major': [8, 10, 0, 1, 3, 5, 7],
  'D-minor': [2, 4, 5, 7, 9, 10, 0],
  'C-major': [0, 2, 4, 5, 7, 9, 11],
  'F-major': [5, 7, 9, 10, 0, 2, 4],
  'E-mixo': [4, 6, 8, 9, 11, 1, 2],
  'C-penta': [0, 2, 4, 7, 9],
  'C-lydian': [0, 2, 4, 6, 7, 9, 11],
  'D-penta': [2, 4, 6, 9, 11],
}

export interface EarMetrics {
  cue: string
  seconds: number
  peakDb: number
  rmsDb: number
  crestDb: number
  /** Share of the cue's 50 ms frames within 20 dB of its loudest frame: near 0 plucky, near 1 sustained. */
  sustain: number
  /** New note attacks per second. */
  onsetsPerSec: number
  /** Median seconds for a struck note to fall 12 dB: the "plucky" index (short = plucky). */
  decay12: number
  /** Longest stretch of near-silence inside the cue, seconds. */
  longestGap: number
  /** Share of pitched energy outside the key, 0..1 (only with --key). */
  outOfKey?: number
  clipped: number
}

function writeWav(file: string, chans: Float32Array[]) {
  const n = chans[0].length, nc = chans.length
  const buf = Buffer.alloc(44 + n * nc * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * nc * 2, 4); buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(nc, 22); buf.writeUInt32LE(SR, 24)
  buf.writeUInt32LE(SR * nc * 2, 28); buf.writeUInt16LE(nc * 2, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(n * nc * 2, 40)
  let o = 44
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, chans[c][i])) * 32767), o); o += 2 }
  fs.writeFileSync(file, buf)
}

const db = (x: number) => 20 * Math.log10(Math.max(1e-9, x))

/** Goertzel power of one frequency over a frame. */
function goertzel(x: Float32Array, start: number, len: number, f: number) {
  const k = 2 * Math.cos((2 * Math.PI * f) / SR)
  let s1 = 0, s2 = 0
  for (let i = 0; i < len; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / len); const s0 = x[start + i] * w + k * s1 - s2; s2 = s1; s1 = s0 }
  return s1 * s1 + s2 * s2 - k * s1 * s2
}

export function measure(cue: string, mono: Float32Array, key?: number[]): EarMetrics {
  const frame = Math.round(SR * 0.05)
  const frames: number[] = []
  for (let i = 0; i + frame <= mono.length; i += frame) {
    let e = 0
    for (let j = 0; j < frame; j++) e += mono[i + j] * mono[i + j]
    frames.push(Math.sqrt(e / frame))
  }
  let peak = 0, sum = 0, clipped = 0
  for (const v of mono) { const a = Math.abs(v); if (a > peak) peak = a; sum += v * v; if (a >= 0.999) clipped++ }
  const maxF = Math.max(...frames, 1e-9)
  const floor = maxF * Math.pow(10, -60 / 20)
  const first = frames.findIndex(f => f > floor), last = frames.length - 1 - [...frames].reverse().findIndex(f => f > floor)
  const span = frames.slice(Math.max(0, first), last + 1)
  const sustain = span.filter(f => f >= maxF * 0.1).length / Math.max(1, span.length)
  // onsets: a frame 6 dB or more over the one before, and over -40 dB of the loudest
  const onsets: number[] = []
  for (let i = 1; i < frames.length; i++) if (frames[i] > maxF * 0.01 && db(frames[i]) - db(frames[i - 1]) >= 6) onsets.push(i)
  const decays = onsets.map(i => {
    let p = i
    while (p + 1 < frames.length && frames[p + 1] >= frames[p]) p++
    let j = p
    while (j < frames.length && db(frames[j]) > db(frames[p]) - 12) j++
    return (j - p) * 0.05
  }).sort((a, b) => a - b)
  let gap = 0, run = 0
  for (const f of span) { if (f < maxF * 0.01) { run++; gap = Math.max(gap, run) } else run = 0 }
  let outOfKey: number | undefined
  if (key) {
    const pc = new Array(12).fill(0)
    const step = 4096
    for (let s = 0; s + step <= mono.length; s += step) {
      for (let m = 36; m <= 96; m++) pc[m % 12] += goertzel(mono, s, step, 440 * Math.pow(2, (m - 69) / 12))
    }
    const tot = pc.reduce((a, b) => a + b, 0) || 1
    outOfKey = pc.reduce((a, v, i) => (key.includes(i) ? a : a + v), 0) / tot
  }
  const secs = (last - Math.max(0, first) + 1) * 0.05
  return {
    cue, seconds: +secs.toFixed(2), peakDb: +db(peak).toFixed(1), rmsDb: +db(Math.sqrt(sum / mono.length)).toFixed(1),
    crestDb: +(db(peak) - db(Math.sqrt(sum / mono.length))).toFixed(1), sustain: +sustain.toFixed(2),
    onsetsPerSec: +(onsets.length / Math.max(0.05, secs)).toFixed(1), decay12: +(decays[Math.floor(decays.length / 2)] ?? 0).toFixed(2),
    longestGap: +(gap * 0.05).toFixed(2), ...(outOfKey !== undefined ? { outOfKey: +outOfKey.toFixed(2) } : {}), clipped,
  }
}

/** Render one cue as the engine would: master into a limiter, the room on the send, the pack's trim and space. */
export async function render(pack: SoundPack, cue: string, seconds: number): Promise<Float32Array[]> {
  const ctx = new OfflineAudioContext(2, Math.round(SR * seconds), SR)
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -10
  limiter.ratio.value = 12
  const master = ctx.createGain()
  master.gain.value = 0.8
  master.connect(limiter as unknown as AudioNode)
  limiter.connect(ctx.destination)
  const room = buildRoom(ctx as unknown as BaseAudioContext, master as unknown as AudioNode)
  const synth = new Synth(ctx as unknown as BaseAudioContext, master as unknown as AudioNode, pack.trim?.[cue] ?? 1, 0, room, pack.space ?? 0.25)
  pack.cues[cue](synth, {})
  const out = await ctx.startRendering()
  return [out.getChannelData(0), out.getChannelData(1)]
}

function trimTail(chans: Float32Array[]): Float32Array[] {
  let end = chans[0].length
  while (end > SR * 0.2 && Math.abs(chans[0][end - 1]) < 1e-4 && Math.abs(chans[1][end - 1]) < 1e-4) end--
  end = Math.min(chans[0].length, end + Math.round(SR * 0.1))
  return chans.map(c => c.slice(0, end))
}

const glob = (pat: string) => new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$')

async function main() {
  const args = process.argv.slice(2)
  const opt = (k: string) => { const i = args.indexOf(k); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v }
  const out = opt('--out') ?? 'A:/claude-work/ear'
  const keyName = opt('--key')
  const tag = opt('--tag') ?? ''
  const secondsArg = opt('--seconds')
  const [packId, ...pats] = args
  if (!packId || !PACKS[packId]) { console.log('usage: npm run ear -- <dc|duel|shared> <cue or glob>... [--key G-lydian] [--tag before]'); process.exit(1) }
  const pack = await PACKS[packId]()
  // recorded instruments: read the files from public/ and decode them all before anything renders
  setSampleFetcher(async url => { const b = fs.readFileSync(path.join('public', url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer })
  const decoder = new OfflineAudioContext(1, SR, SR)
  for (const bank of pack.banks ?? []) await bank.load(decoder as unknown as BaseAudioContext)
  const key = keyName ? KEYS[keyName] : undefined
  const names = Object.keys(pack.cues).filter(n => (pats.length ? pats : ['*']).some(p => glob(p).test(n)))
  const dir = path.join(out, packId)
  fs.mkdirSync(dir, { recursive: true })
  const rows: EarMetrics[] = []
  for (const name of names) {
    const safe = name.replace(/[:@]/g, '_') + (tag ? '.' + tag : '')
    const long = secondsArg ? Number(secondsArg) : pack.scenes?.includes(name) ? 14 : 6
    let chans: Float32Array[]
    try { chans = trimTail(await render(pack, name, long)) } catch (e) { console.log('FAIL', name, (e as Error).message); continue }
    const mono = chans[0].map((v, i) => (v + chans[1][i]) / 2)
    const wav = path.join(dir, safe + '.wav')
    writeWav(wav, chans)
    try {
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-filter_complex',
        '[0:a]showspectrumpic=s=1000x360:legend=0:scale=log:fscale=log:color=intensity[s];[0:a]showwavespic=s=1000x120:split_channels=0:colors=white:scale=sqrt[w];[s][w]vstack',
        '-frames:v', '1', path.join(dir, safe + '.png')])
    } catch { /* no picture: the numbers still stand */ }
    const m = measure(name, mono, key)
    rows.push(m)
    console.log(`${name.padEnd(22)} ${m.seconds}s  sustain ${m.sustain}  decay12 ${m.decay12}s  onsets/s ${m.onsetsPerSec}  peak ${m.peakDb}  rms ${m.rmsDb}${m.outOfKey !== undefined ? '  outOfKey ' + m.outOfKey : ''}${m.clipped ? '  CLIP ' + m.clipped : ''}`)
  }
  const head = '| cue | s | sustain | decay12 | onsets/s | peak dB | rms dB | out of key | flags |\n|---|---|---|---|---|---|---|---|---|\n'
  const body = rows.map(m => {
    const flags = [m.sustain < 0.35 ? 'plucky' : '', m.outOfKey !== undefined && m.outOfKey > 0.15 ? 'off-key' : '', m.clipped ? 'clips' : ''].filter(Boolean).join(', ')
    return `| ${m.cue} | ${m.seconds} | ${m.sustain} | ${m.decay12} | ${m.onsetsPerSec} | ${m.peakDb} | ${m.rmsDb} | ${m.outOfKey ?? ''} | ${flags} |`
  }).join('\n')
  fs.writeFileSync(path.join(dir, `summary${tag ? '.' + tag : ''}.md`), head + body + '\n')
  fs.writeFileSync(path.join(dir, `metrics${tag ? '.' + tag : ''}.json`), JSON.stringify(rows, null, 1))
  console.log(`\n${rows.length} cues → ${dir}`)
}

if (process.argv[1] && /ear\.ts$/.test(process.argv[1])) void main()
