// Sample preparation tool: turns the downloaded sample libraries into a bank of small AAC files plus the manifest the
// sampler plays from (src/audio/bank.ts types). Today it builds one bank, War of Light (dc/wol).
//
//   npm run prep:samples                     build the whole bank
//   node tools/audio/prep.mjs --probe        only measure pitches and print them (no files written)
//   node tools/audio/prep.mjs --only horn,harp   probe/build only those instruments (the manifest is then partial)
//
// Needs ffmpeg and ffprobe on the PATH. No npm dependencies. Sources are read as data only (decoded by ffmpeg); the
// one program run from the tools folder is FluidSynth, which renders the choir notes from the MuseScore soundfont.
//
// Steps per file: measure the real pitch (YIN, or the strongest partial for percussion), find the onset, cut 5 ms
// before it, trim to length, fade 80 ms, bake a loop for sustains (equal-power crossfade, power-compensated by how
// correlated the two ends are), normalise loudness (LUFS and true peak), encode mono AAC-LC .m4a with the content hash
// in the name. Then zones are laid out from the measured roots, budgets enforced, and the manifest written.

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SRC = process.env.SAMPLE_SRC || 'A:/claude-work/samples/src'
const WORK = process.env.SAMPLE_WORK || 'A:/claude-work/samples/work'
const FLUID_DIR = process.env.FLUIDSYNTH_DIR || 'A:/claude-work/tools/fluidsynth/fluidsynth-v2.6.2-win10-x64-cpp11'
const FLUID = path.join(FLUID_DIR, 'bin', 'fluidsynth.exe')
const SF3 = `${SRC}/musescore/MuseScore_General.sf3`
const SF3_LICENSE = `${SRC}/musescore/MuseScore_General_License.md`
const OUT_DIR = path.join(REPO, 'public', 'audio', 'dc', 'wol')
const MANIFEST = path.join(REPO, 'src', 'audio', 'banks', 'dcWol.ts')
const CREDITS_MD = path.join(REPO, 'public', 'audio', 'CREDITS.md')
const SR = 44100
const PITCH_VERSION = 'p4'

const args = process.argv.slice(2)
const PROBE = args.includes('--probe')
const onlyArg = args.indexOf('--only')
const ONLY = onlyArg >= 0 ? new Set(args[onlyArg + 1].split(',')) : null

const BUDGET = { bytes: 3_000_000, seconds: 200, coreSeconds: 100 }
const MAX_GAP = 7 // semitones between neighbouring roots after thinning (so no note moves more than 3.5)
const MAX_STEP = 3.5 // furthest a note is ever shifted from its zone's root

// ---------------------------------------------------------------- helpers

const NOTE_NAMES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B']
const NOTE_IDX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const noteName = m => NOTE_NAMES[((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1)
const midiToHz = m => 440 * 2 ** ((m - 69) / 12)
const hzToMidi = f => 69 + 12 * Math.log2(f / 440)
const fmt = n => (Math.round(n * 100) / 100).toString()

/** MIDI number from a note name in a file name (C4 = 60), or null. */
function parseNote(base) {
  const m = base.match(/_([A-G])(#?)(-?\d)(?=[_.])/)
  if (!m) return null
  return 12 * (Number(m[3]) + 1) + NOTE_IDX[m[1]] + (m[2] ? 1 : 0)
}

function run(cmd, argv, opts = {}) {
  const r = spawnSync(cmd, argv, { maxBuffer: 1 << 30, ...opts })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`${cmd} ${argv.slice(0, 6).join(' ')} failed: ${String(r.stderr).slice(-400)}`)
  return r
}

function decode(file) {
  const b = run('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(SR), '-']).stdout
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
}

function walk(dir, re) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(e => e.isFile() && re.test(e.name))
    .map(e => path.join(dir, e.name))
    .sort()
}

// ---------------------------------------------------------------- pitch

function fft(re, im) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]] }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len
    const wr = Math.cos(ang), wi = Math.sin(ang)
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr
        re[b] = re[a] - tr; im[b] = im[a] - ti
        re[a] += tr; im[a] += ti
        const nr = cr * wr - ci * wi
        ci = cr * wi + ci * wr; cr = nr
      }
    }
  }
}

/** Spectral peaks between fLo and fHi (Hz) in x[start, start+len), strongest first, with parabolic refinement. */
function peakList(x, start, len, fLo, fHi, count = 12) {
  let n = 1
  while (n < len * 2) n <<= 1
  const re = new Float64Array(n), im = new Float64Array(n)
  for (let i = 0; i < len; i++) re[i] = (x[start + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (len - 1)))
  fft(re, im)
  const mag = k => Math.hypot(re[k], im[k])
  const kLo = Math.max(2, Math.floor((fLo * n) / SR)), kHi = Math.min(n / 2 - 2, Math.ceil((fHi * n) / SR))
  const found = []
  for (let k = kLo; k <= kHi; k++) {
    if (mag(k) > mag(k - 1) && mag(k) >= mag(k + 1)) {
      const a = Math.log(mag(k - 1) + 1e-12), b = Math.log(mag(k) + 1e-12), c = Math.log(mag(k + 1) + 1e-12)
      const d = a - 2 * b + c
      const off = d === 0 ? 0 : (0.5 * (a - c)) / d
      found.push({ f: ((k + off) * SR) / n, m: mag(k) })
    }
  }
  found.sort((p, q) => q.m - p.m)
  return found.slice(0, count)
}

/** YIN pitch of one frame; returns { f, conf } (conf = aperiodicity, lower is better). */
function yinFrame(x, start, W, tauMin, tauMax) {
  const d = new Float64Array(tauMax + 1)
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0
    for (let j = 0; j < W; j++) { const v = x[start + j] - x[start + j + tau]; s += v * v }
    d[tau] = s
  }
  const cm = new Float64Array(tauMax + 1)
  cm[0] = 1
  let run = 0
  for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; cm[tau] = run === 0 ? 1 : (d[tau] * tau) / run }
  let tau = -1
  for (let t = Math.max(2, tauMin); t < tauMax; t++) {
    if (cm[t] < 0.12) { while (t + 1 < tauMax && cm[t + 1] < cm[t]) t++; tau = t; break }
  }
  if (tau < 0) { tau = Math.max(2, tauMin); for (let t = tau; t < tauMax; t++) if (cm[t] < cm[tau]) tau = t }
  const a = cm[tau - 1], b = cm[tau], c = cm[tau + 1]
  const dd = a - 2 * b + c
  const off = dd === 0 ? 0 : (0.5 * (a - c)) / dd
  return { f: SR / (tau + off), conf: b }
}

/** Pitch (Hz) of x over the window [t0, t1] seconds from the onset: median over frames. */
function yinHz(x, onset, t0, t1, nameHz, span = 2.6) {
  const fMin = nameHz ? nameHz / span : 30, fMax = nameHz ? nameHz * span : 2000
  const tauMax = Math.min(Math.floor(SR / fMin), 3000), tauMin = Math.max(2, Math.floor(SR / fMax))
  const W = Math.max(2048, Math.min(4096, tauMax * 2))
  const a = onset + Math.floor(t0 * SR), b = Math.min(x.length - W - tauMax - 1, onset + Math.floor(t1 * SR))
  const hop = Math.max(512, Math.floor((b - a) / 6))
  const got = []
  for (let s = a; s <= b; s += hop) got.push(yinFrame(x, s, W, tauMin, tauMax))
  if (!got.length) return null
  const good = got.filter(g => g.conf < 0.25)
  const use = (good.length ? good : got).map(g => g.f).sort((p, q) => p - q)
  return use[Math.floor(use.length / 2)]
}

// ---------------------------------------------------------------- audio processing

const ONSET_THRESH = 10 ** (-50 / 20)
function onsetIndex(x) {
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > ONSET_THRESH) return i
  return 0
}

function fadeOut(y, sec) {
  const n = Math.min(y.length, Math.round(sec * SR))
  for (let i = 0; i < n; i++) {
    const g = Math.cos((i / n) * (Math.PI / 2)) ** 2
    y[y.length - n + i] *= g
  }
}

/** Cut from 5 ms before the onset to `len` seconds, then fade the last 80 ms. */
function trim(x, len) {
  const on = onsetIndex(x)
  const start = Math.max(0, on - Math.round(0.005 * SR))
  const end = Math.min(x.length, start + Math.round(len * SR))
  const y = Float32Array.from(x.subarray(start, end))
  fadeOut(y, 0.08)
  return { y, onset: on - start }
}

/**
 * Bake a loop into a sustain. Picks a start s and end e (rising zero crossings, about 1 s apart, inside 0.8 to 2.3 s)
 * whose waveforms continue alike, then replaces the X seconds before e with an equal-power crossfade from the original
 * tail into the X seconds before s, so that e flows straight into s. When the two stretches are correlated an equal-power
 * mix would swell, so the pair is power-compensated (divided by sqrt(a^2 + b^2 + 2ab*rho)).
 */
function bakeLoop(y) {
  const dur = y.length / SR
  let sMin = 0.8
  const eMax = Math.min(2.3, dur - 0.12)
  if (eMax - sMin < 0.7) sMin = Math.max(0.35, eMax - 0.8)
  if (eMax - sMin < 0.45) return null
  const X = Math.round(0.12 * SR)
  const crossings = []
  const lo = Math.round(sMin * SR), hi = Math.round(eMax * SR)
  for (let i = Math.max(1, lo - 8000); i < hi && i < y.length; i++) if (y[i - 1] < 0 && y[i] >= 0) crossings.push(i)
  const sCand = crossings.filter(i => i >= lo && i <= lo + Math.round(0.4 * SR))
  const stride = n => Math.max(1, Math.floor(n / 150))
  const sPick = sCand.filter((_, i) => i % stride(sCand.length) === 0)
  const WIN = 1024
  const energy = (a) => { let s = 0; for (let k = 0; k < WIN; k += 4) s += y[a + k] * y[a + k]; return s + 1e-9 }
  let best = null
  for (const s of sPick) {
    const eC = crossings.filter(i => i >= s + Math.round(0.8 * SR) && i <= Math.min(hi, s + Math.round(1.25 * SR)) && i + WIN < y.length)
    const ePick = eC.filter((_, i) => i % stride(eC.length) === 0)
    for (const e of ePick) {
      let diff = 0
      for (let k = 0; k < WIN; k += 4) { const v = y[s + k] - y[e + k]; diff += v * v }
      const score = diff / (energy(s) + energy(e)) + 0.15 * Math.abs((e - s) / SR - 1)
      if (!best || score < best.score) best = { s, e, score }
    }
  }
  if (!best) return null
  const { s, e } = best
  if (s - X < 0 || e - X <= s) return null
  // correlation between the stretch before e and the stretch before s
  let sxy = 0, sxx = 0, syy = 0
  for (let i = 0; i < X; i++) { const t = y[e - X + i], h = y[s - X + i]; sxy += t * h; sxx += t * t; syy += h * h }
  const rho = Math.min(1, Math.max(0, sxy / Math.sqrt(sxx * syy + 1e-18)))
  const out = Float32Array.from(y)
  for (let i = 0; i < X; i++) {
    const th = ((i + 0.5) / X) * (Math.PI / 2)
    const a = Math.cos(th), b = Math.sin(th)
    const norm = 1 / Math.sqrt(a * a + b * b + 2 * a * b * rho)
    out[e - X + i] = (y[e - X + i] * a + y[s - X + i] * b) * norm
  }
  // seam quality: the jump from the last looped sample to the first, against a typical sample step
  let step = 0
  for (let i = s; i < s + 400; i++) step += Math.abs(y[i + 1] - y[i])
  step = step / 400 + 1e-9
  const seam = Math.abs(out[e - 1] - y[s]) / step
  return { y: out, loop: [s / SR, e / SR], rho, seam }
}

/** Integrated loudness (LUFS) and true peak (dBTP) of a mono float buffer, by ffmpeg ebur128. */
function loudness(y) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-af', 'ebur128=peak=true', '-f', 'null', '-'],
    { input: Buffer.from(y.buffer, y.byteOffset, y.byteLength), maxBuffer: 1 << 28 })
  const err = String(r.stderr)
  const tail = err.slice(err.lastIndexOf('Summary:'))
  const I = Number((tail.match(/I:\s+(-?[\d.]+|-inf)\s+LUFS/) || [])[1])
  const P = Number((tail.match(/Peak:\s+(-?[\d.]+|-inf)\s+dBFS/) || [])[1])
  return { I, tp: P }
}

function normalise(y, targetLufs) {
  const { I, tp } = loudness(y)
  if (!Number.isFinite(I)) return { y, db: 0, limited: false, I, tp }
  let db = targetLufs - I
  let limited = false
  if (tp + db > -1.5) { db = -1.5 - tp; limited = true } // leaves room for the encoder's overshoot
  const g = 10 ** (db / 20)
  const out = new Float32Array(y.length)
  for (let i = 0; i < y.length; i++) out[i] = y[i] * g
  return { y: out, db, limited, I, tp }
}

function encode(y, bitrate) {
  fs.mkdirSync(WORK, { recursive: true })
  const tmp = path.join(WORK, `enc-${process.pid}-${Math.random().toString(36).slice(2)}.m4a`)
  run('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', `${bitrate}k`, '-ar', String(SR), '-ac', '1', '-movflags', '+faststart', tmp],
    { input: Buffer.from(y.buffer, y.byteOffset, y.byteLength) })
  const bytes = fs.readFileSync(tmp)
  fs.unlinkSync(tmp)
  return bytes
}

// ---------------------------------------------------------------- choir (FluidSynth)

function vlq(n) {
  const out = [n & 0x7f]
  while ((n >>= 7) > 0) out.unshift((n & 0x7f) | 0x80)
  return out
}

/** A one-note MIDI file: program change, note on at velocity `vel`, held `hold` seconds, then a second of silence. */
function midiNote(program, note, vel, hold) {
  const tpq = 480, ticksPerSec = 960 // 500000 us per quarter note
  const ev = []
  ev.push(0, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20)
  ev.push(0, 0xc0, program)
  ev.push(0, 0x90, note, vel)
  ev.push(...vlq(Math.round(hold * ticksPerSec)), 0x80, note, 0)
  ev.push(...vlq(ticksPerSec), 0xff, 0x2f, 0x00)
  const head = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, tpq >> 8, tpq & 255])
  const len = ev.length
  const trk = Buffer.from([0x4d, 0x54, 0x72, 0x6b, (len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255, ...ev])
  return Buffer.concat([head, trk])
}

function renderChoir(program, note) {
  const dir = path.join(WORK, 'choir')
  fs.mkdirSync(dir, { recursive: true })
  const base = path.join(dir, `p${program}_n${note}`)
  const wav = `${base}.wav`
  if (!fs.existsSync(wav)) {
    if (!fs.existsSync(FLUID)) throw new Error(`FluidSynth not found at ${FLUID}`)
    fs.writeFileSync(`${base}.mid`, midiNote(program, note, 90, 3))
    run(FLUID, ['-ni', '-q', '-R', '0', '-C', '0', '-g', '1', '-r', String(SR), '-F', wav, SF3, `${base}.mid`])
  }
  return wav
}

// ---------------------------------------------------------------- instrument definitions

const VSCO = `${SRC}/VSCO-2-CE`
const VCSL = `${SRC}/VCSL/Idiophones`

/**
 * Each instrument: where its files are, how to measure them, how to cut them and the loudness target.
 * pitch: 'yin' (default); { peak: [fLoHz, fHiHz], sub } the strongest partial in a band (sub: prefer the mode 1/sub below it, for
 * timpani); { sieve: { shift } } bells, whose heard pitch is the missing fundamental of partials at 2f, 3f, 4f.
 * win: seconds after the onset where the pitch is measured.
 */
const INSTRUMENTS = [
  { id: 'violins', kind: 'sustain', range: [55, 88], fallback: 'ensemble', core: true, len: 2.5, br: 64, win: [0.5, 1.5], files: () => walk(`${VSCO}/Strings/Violin Section/susVib`, /\.wav$/i) },
  { id: 'violas', kind: 'sustain', range: [48, 74], fallback: 'ensemble', len: 2.5, br: 64, win: [0.5, 1.5], files: () => walk(`${VSCO}/Strings/Viola Section/susvib`, /\.wav$/i) },
  { id: 'cellos', kind: 'sustain', range: [36, 62], fallback: 'bowed', core: true, len: 2.5, br: 64, win: [0.5, 1.5], files: () => walk(`${VSCO}/Strings/Cello Section/susvib`, /\.wav$/i) },
  {
    id: 'pizz', kind: 'oneshot', range: [36, 84], fallback: 'string', len: 0.8, br: 80, win: [0.02, 0.3], rr: true,
    // cello pizzicato below the violins; the crossover is 54/55
    files: () => [
      ...walk(`${VSCO}/Strings/Cello Section/pizzT`, /\.wav$/i).map(file => ({ file, side: 'low' })),
      ...walk(`${VSCO}/Strings/Violin Section/Pizz`, /\.wav$/i).map(file => ({ file, side: 'high' })),
    ],
    keep: (root, side) => (side === 'low' ? root <= 54.5 : root > 54.5),
  },
  { id: 'horn', kind: 'sustain', range: [41, 72], fallback: 'horn', core: true, len: 2.5, br: 64, win: [0.5, 1.5], files: () => walk(`${VSCO}/Brass/F Horn/sus`, /\.wav$/i) },
  { id: 'flute', kind: 'sustain', range: [62, 91], fallback: 'reed', len: 2.5, br: 64, win: [0.5, 1.5], files: () => walk(`${VSCO}/Woodwinds/Flute/susvib`, /\.wav$/i) },
  { id: 'clarinet', kind: 'sustain', range: [50, 82], fallback: 'reed', len: 2.5, br: 64, win: [0.5, 1.5], files: () => walk(`${VSCO}/Woodwinds/Clarinet/susLong`, /\.wav$/i) },
  {
    id: 'harp', kind: 'oneshot', range: [36, 96], fallback: 'string', core: true, len: 2, br: 80, win: [0.05, 0.6],
    files: () => {
      const all = walk(`${VSCO}/Strings/Harp`, /^KSHarp_.*\.wav$/i)
      const byNote = new Map()
      for (const f of all) {
        const n = parseNote(path.basename(f))
        const mf = /_mf\.wav$/i.test(f)
        if (!byNote.has(n) || (mf && !byNote.get(n).mf)) byNote.set(n, { f, mf })
      }
      return [...byNote.values()].map(v => v.f) // the mf take where there is one, else whatever exists (f, mp)
    },
  },
  { id: 'timp', kind: 'oneshot', range: [36, 55], fallback: 'timp', core: true, len: 1.5, br: 80, pitch: { peak: [40, 400], sub: 1.5 }, win: [0.12, 0.9], files: () => walk(`${VSCO}/Percussion/Timpani`, /_Hit_.*\.wav$/i) },
  { id: 'timpRoll', kind: 'sustain', noLoop: true, range: [36, 55], fallback: 'timp', len: 3, br: 80, pitch: { peak: [40, 400], sub: 1.5 }, win: [0.3, 1.5], files: () => walk(`${VSCO}/Percussion/Timpani/Rolls`, /_Roll_.*\.wav$/i) },
  { id: 'glock', kind: 'oneshot', range: [79, 108], fallback: 'bell', len: 1.2, br: 80, pitch: { peak: [300, 5000] }, win: [0.03, 0.5], files: () => walk(`${VSCO}/Percussion/Glock`, /\.wav$/i) },
  { id: 'glass', kind: 'sustain', range: [60, 80], fallback: 'fm', len: 3, br: 80, win: [0.8, 2.0], files: () => walk(`${VCSL}/Friction Idiophones/Wine Glasses/Sustains/Slow`, /\.wav$/i) },
  { id: 'vibesBowed', kind: 'sustain', range: [53, 89], fallback: 'fm', len: 2.5, br: 64, win: [0.5, 1.5], files: () => walk(`${VCSL}/Struck Idiophones/Vibraphone/Bowed`, /\.wav$/i) },
  { id: 'chimes', kind: 'oneshot', range: [60, 79], fallback: 'bell', len: 3, br: 80, pitch: { sieve: { shift: 12 } }, win: [0.05, 1.0], files: () => walk(`${VCSL}/Struck Idiophones/Tubular Bells 1`, /\.wav$/i) },
  {
    id: 'choirAh', kind: 'sustain', range: [48, 79], fallback: 'formantChoir', core: true, len: 2.5, br: 64, win: [0.5, 1.5],
    choir: { program: 52, notes: [48, 52, 56, 60, 64, 68, 72, 76] },
  },
  {
    id: 'choirOo', kind: 'sustain', range: [48, 76], fallback: 'formantChoir', len: 2.5, br: 64, win: [0.5, 1.5],
    choir: { program: 53, notes: [48, 52, 56, 60, 64, 68, 72, 76] },
  },
]

// ---------------------------------------------------------------- pitch measurement with cache

let cache = {}
const cachePath = path.join(WORK, 'pitch-cache.json')
function loadCache() { try { cache = JSON.parse(fs.readFileSync(cachePath, 'utf8')) } catch { cache = {} } }
function saveCache() { fs.mkdirSync(WORK, { recursive: true }); fs.writeFileSync(cachePath, JSON.stringify(cache)) }

/** First-pass pitch (fractional MIDI) of one source file; the mode comes from the instrument definition. */
function measureRaw(inst, samples, nameMidi) {
  const on = onsetIndex(samples)
  const [w0, w1] = inst.win
  const start = on + Math.floor(w0 * SR)
  const len = Math.min(Math.floor((w1 - w0) * SR), samples.length - start - 1)
  const mode = inst.pitch || 'yin'
  if (mode.sieve) {
    // struck bells: the pitch we hear is the missing fundamental of partials at 2f, 3f, 4f. Find the partial near 2f of
    // the named note (in the octave the folder really uses) and halve it.
    const f2 = 2 * midiToHz(nameMidi + mode.sieve.shift)
    return hzToMidi(peakList(samples, start, len, f2 * 0.96, f2 * 1.04, 3)[0].f / 2)
  }
  if (mode.peak) {
    const peaks = peakList(samples, start, len, mode.peak[0], mode.peak[1], 24)
    let pick = peaks[0]
    if (mode.sub) {
      // timpani: the strongest partial can be the second mode (1.5x the lowest); prefer the lowest mode when it is there
      const lowF = pick.f / mode.sub
      const low = peaks.filter(p => Math.abs(p.f / lowF - 1) < 0.04 && p.m >= pick.m * 10 ** (-12 / 20))
      if (low.length) pick = low.sort((p, q) => q.m - p.m)[0]
    }
    return hzToMidi(pick.f)
  }
  return hzToMidi(yinHz(samples, on, w0, w1, nameMidi != null ? midiToHz(nameMidi) : null))
}

/** Retry a pitch that disagrees with the name, looking only near the expected pitch. Returns a MIDI number or null. */
function remeasureNear(inst, samples, expected) {
  const on = onsetIndex(samples)
  for (const [t0, t1] of [inst.win, [0.02, 0.3], [0.05, 0.5], [0.1, 0.7], [0.2, 1.0]]) {
    const hz = yinHz(samples, on, t0, t1, midiToHz(expected), 1.25)
    if (!hz) continue
    const m = hzToMidi(hz)
    if (Math.abs(m - expected) <= 0.5) return m
  }
  return null
}

const median = a => { const b = [...a].sort((p, q) => p - q); return b[Math.floor(b.length / 2)] }

// ---------------------------------------------------------------- build

/** Lay out sources for one instrument: returns units [{ root, takes: [{ y (processed), file, rr }] }] sorted by root. */
function collect(inst, log) {
  const lufs = inst.kind === 'sustain' ? -18 : -16
  const sources = []
  if (inst.choir) {
    for (const n of inst.choir.notes) sources.push({ file: renderChoir(inst.choir.program, n), forced: n, rr: 1 })
  } else {
    for (const f of inst.files()) sources.push(typeof f === 'string' ? { file: f } : f)
  }
  // pass 1: decode and measure every file
  const items = sources.map(src => {
    const samples = decode(src.file)
    const nameMidi = src.forced != null ? src.forced : parseNote(path.basename(src.file))
    const st = fs.statSync(src.file)
    const key = `${PITCH_VERSION}|${inst.id}|${src.file}|${st.size}|${st.mtimeMs}`
    if (cache[key] == null) cache[key] = measureRaw(inst, samples, nameMidi == null ? null : nameMidi)
    return { s: src, samples, nameMidi, raw: cache[key] }
  })
  // The names of a folder follow one octave convention (VSCO and VCSL name notes an octave low for most instruments).
  // Take the folder's median octave offset from the measurements, apply it to every name, then flag files that are
  // still more than 50 cents from their name.
  const diffs = items.filter(it => it.nameMidi != null).map(it => 12 * Math.round((it.raw - it.nameMidi) / 12))
  const shift = inst.pitch && inst.pitch.sieve ? inst.pitch.sieve.shift : diffs.length ? median(diffs) : 0
  const raws = []
  for (const it of items) {
    const expected = it.nameMidi == null ? null : it.nameMidi + shift
    let root = it.raw, note = ''
    if (expected != null && Math.abs(root - expected) > 0.5 && !inst.pitch) {
      const again = remeasureNear(inst, it.samples, expected)
      if (again != null) { note = `  (first pass ${fmt(root)}: tracking glitch, re-measured near the name)`; root = again }
    }
    const cents = expected == null ? 0 : (root - expected) * 100
    const rc = { root, nameFixed: expected, octaveFix: shift, cents, flag: expected != null && Math.abs(cents) > 50 }
    const line = `${inst.id.padEnd(10)} ${path.basename(it.s.file).padEnd(36)} name ${expected == null ? '  -  ' : String(expected).padStart(5)} measured ${fmt(root).padStart(6)}  ${expected == null ? '' : `${Math.round(cents)} cents`}${note}`
    log.push({ line, flag: rc.flag, inst: inst.id, shift })
    if (PROBE) console.log(line + (rc.flag ? '   <-- FLAG' : ''))
    else raws.push({ s: it.s, samples: it.samples, rc })
  }
  if (PROBE) console.log(`  ${inst.id}: name octave offset ${shift / 12 >= 0 ? '+' : ''}${shift / 12}`)
  if (PROBE) return []
  // choose by side / pitch filter
  let kept = raws
  if (inst.keep) kept = raws.filter(r => inst.keep(r.rc.root, r.s.side))
  const [lo, hi] = inst.range
  kept = kept.filter(r => r.rc.root >= lo - 3 && r.rc.root <= hi + 3)
  // group takes (round robin) by note name
  const groups = new Map()
  for (const r of kept) {
    const rrMatch = path.basename(r.s.file).match(/rr(\d)/i)
    const key = `${r.s.side || ''}|${r.rc.nameFixed ?? Math.round(r.rc.root)}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push({ ...r, rr: rrMatch ? Number(rrMatch[1]) : 1 })
  }
  const units = []
  for (const takes of groups.values()) {
    takes.sort((a, b) => a.rr - b.rr)
    const use = inst.rr ? takes.slice(0, 2) : takes.slice(0, 1)
    const root = use.reduce((a, t) => a + t.rc.root, 0) / use.length
    const processed = use.map((t, i) => {
      const { y: cut } = trim(t.samples, inst.len)
      let y = cut, loop = null, rho = null, seam = null
      if (inst.kind === 'sustain' && !inst.noLoop) {
        const b = bakeLoop(cut)
        if (b) { y = b.y; loop = b.loop; rho = b.rho; seam = b.seam } else log.push({ line: `${inst.id} ${path.basename(t.s.file)}: no loop found`, flag: true, inst: inst.id })
      }
      const n = normalise(y, lufs)
      if (n.limited) log.push({ line: `${inst.id} ${path.basename(t.s.file)}: peak-limited (${fmt(n.db)} dB gain, was ${fmt(n.I)} LUFS)`, flag: false, inst: inst.id, info: true })
      return { y: n.y, loop, rho, seam, root: t.rc.root, file: t.s.file, rr: use.length > 1 ? i + 1 : undefined, seconds: n.y.length / SR }
    })
    units.push({ root, takes: processed })
  }
  units.sort((a, b) => a.root - b.root)
  return units
}

/** Zone ranges for a sorted list of units: nearest root wins; edges extend 3 semitones; clipped to the range. */
function layout(units, range) {
  const [lo, hi] = range
  const zones = []
  units.forEach((u, i) => {
    const prev = units[i - 1], next = units[i + 1]
    let zl = prev ? Math.floor((prev.root + u.root) / 2) + 1 : Math.round(u.root) - 3
    let zh = next ? Math.floor((u.root + next.root) / 2) : Math.round(u.root) + 3
    zl = Math.max(zl, lo); zh = Math.min(zh, hi)
    zl = Math.max(zl, Math.ceil(u.root - MAX_STEP)); zh = Math.min(zh, Math.floor(u.root + MAX_STEP))
    if (zl <= zh) zones.push({ unit: u, lo: zl, hi: zh })
  })
  return zones
}

function unitBytes(u, br) { return u.takes.reduce((a, t) => a + (t.seconds * br * 1000) / 8 * 1.04 + 900, 0) }
function unitSeconds(u) { return u.takes.reduce((a, t) => a + t.seconds, 0) }

function main() {
  loadCache()
  const log = []
  const insts = INSTRUMENTS.filter(i => !ONLY || ONLY.has(i.id))
  const built = []
  for (const inst of insts) {
    console.log(`-- ${inst.id}`)
    const units = collect(inst, log)
    built.push({ inst, units })
  }
  saveCache()
  if (PROBE) {
    const flags = log.filter(l => l.flag)
    console.log(`\n${flags.length} flagged`)
    return
  }

  // keep only units that make a non-empty zone; then enforce budgets by thinning interior units
  const dropped = []
  const state = built.map(b => ({ ...b, units: layout(b.units, b.inst.range).map(z => z.unit) }))
  const totals = () => {
    let seconds = 0, core = 0, bytes = 0
    for (const b of state) {
      const sec = b.units.reduce((a, u) => a + unitSeconds(u), 0)
      seconds += sec; if (b.inst.core) core += sec
      bytes += b.units.reduce((a, u) => a + unitBytes(u, b.inst.br), 0)
    }
    return { seconds, core, bytes }
  }
  const thinOne = pool => {
    let pick = null
    for (const b of pool) {
      for (let i = 1; i < b.units.length - 1; i++) {
        const gap = b.units[i + 1].root - b.units[i - 1].root
        if (gap > MAX_GAP) continue
        if (!pick || gap < pick.gap - 1e-9 || (Math.abs(gap - pick.gap) < 1e-9 && unitSeconds(b.units[i]) > pick.sec)) pick = { b, i, gap, sec: unitSeconds(b.units[i]) }
      }
    }
    if (!pick) return false
    const [u] = pick.b.units.splice(pick.i, 1)
    dropped.push(`${pick.b.inst.id} ${noteName(u.root)} (root ${fmt(u.root)})`)
    return true
  }
  // then, for the non-core instruments only: drop the end zone that covers the fewest notes (the range narrows)
  const thinEdge = pool => {
    let pick = null
    for (const b of pool) {
      if (b.units.length <= 3) continue
      const zs = layout(b.units, b.inst.range)
      if (zs.length <= 3) continue
      for (const [at, z] of [['first', zs[0]], ['last', zs[zs.length - 1]]]) {
        const loss = z.hi - z.lo + 1
        if (!pick || loss < pick.loss || (loss === pick.loss && unitSeconds(z.unit) > pick.sec)) pick = { b, at, z, loss, sec: unitSeconds(z.unit) }
      }
    }
    if (!pick) return false
    pick.b.units.splice(pick.b.units.indexOf(pick.z.unit), 1)
    dropped.push(`${pick.b.inst.id} ${noteName(pick.z.unit.root)} (an end zone, notes ${pick.z.lo}-${pick.z.hi}; the range narrows)`)
    return true
  }
  for (;;) {
    const t = totals()
    const core = state.filter(b => b.inst.core), non = state.filter(b => !b.inst.core)
    if (t.core > BUDGET.coreSeconds) { if (!thinOne(core)) { console.error('core budget cannot be met within MAX_GAP'); break }; continue }
    if (t.seconds > BUDGET.seconds || t.bytes > BUDGET.bytes * 0.97) {
      if (thinOne(non) || thinEdge(non) || thinOne(core)) continue
      console.error('budget cannot be met within MAX_GAP'); break
    }
    break
  }

  // write files
  fs.mkdirSync(OUT_DIR, { recursive: true })
  for (const f of fs.readdirSync(OUT_DIR)) if (/\.m4a$/i.test(f)) fs.unlinkSync(path.join(OUT_DIR, f))
  const instruments = {}
  const summary = []
  let totBytes = 0, totSec = 0, coreSec = 0
  const seams = []
  for (const b of state) {
    const zones = []
    let bytes = 0, secs = 0
    for (const z of layout(b.units, b.inst.range)) {
      for (const t of z.unit.takes) {
        const buf = encode(t.y, b.inst.br)
        const hash = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8)
        const file = `${b.inst.id}-${noteName(t.root)}${t.rr && t.rr > 1 ? `-rr${t.rr}` : ''}-${hash}.m4a`
        fs.writeFileSync(path.join(OUT_DIR, file), buf)
        const zone = { file, root: Math.round(t.root * 100) / 100, lo: z.lo, hi: z.hi }
        if (t.rr) zone.rr = t.rr
        if (t.loop) zone.loop = [Math.round(t.loop[0] * 10000) / 10000, Math.round(t.loop[1] * 10000) / 10000]
        zone.seconds = Math.round(t.seconds * 1000) / 1000
        zones.push(zone)
        bytes += buf.length; secs += t.seconds
        if (t.seam != null) seams.push({ id: `${b.inst.id} ${noteName(t.root)}`, seam: t.seam, rho: t.rho })
      }
    }
    zones.sort((a, c) => a.lo - c.lo || (a.rr || 0) - (c.rr || 0))
    instruments[b.inst.id] = { kind: b.inst.kind, zones, fallback: b.inst.fallback, ...(b.inst.core ? { core: true } : {}) }
    summary.push({ id: b.inst.id, zones: zones.length, seconds: secs, bytes, range: zones.length ? `${zones[0].lo}-${zones[zones.length - 1].hi}` : '-' })
    totBytes += bytes; totSec += secs; if (b.inst.core) coreSec += secs
  }

  // post-write check with ffprobe: encoded durations match what we computed
  for (const [id, inst] of Object.entries(instruments)) {
    for (const z of inst.zones) {
      const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(OUT_DIR, z.file)])
      const d = Number(String(r.stdout).trim())
      if (!Number.isFinite(d) || Math.abs(d - z.seconds) > 0.08) console.warn(`duration mismatch ${z.file}: ffprobe ${d}, computed ${z.seconds}`)
    }
  }

  writeManifest(instruments)
  writeCredits()

  console.log('\nPitch flags (more than 50 cents from the name after octave fix):')
  const flags = log.filter(l => l.flag && !l.info)
  if (!flags.length) console.log('  none')
  for (const f of flags) console.log('  ' + f.line)
  const shifts = new Map(log.filter(l => l.shift != null).map(l => [l.inst, l.shift / 12]))
  console.log("  Name octave offsets applied (median of each folder's measurements): " + [...shifts].map(([k, v]) => k + ' ' + (v >= 0 ? '+' : '') + v).join(', '))
  const glitches = log.filter(l => /glitch/.test(l.line))
  if (glitches.length) console.log('  ' + glitches.length + ' first-pass pitch tracking glitches were re-measured near the name (all within 50 cents afterwards)')
  const limited = log.filter(l => l.info)
  if (limited.length) {
    const per = {}
    for (const l of limited) per[l.inst] = (per[l.inst] || 0) + 1
    console.log('\n' + limited.length + ' files held below their loudness target by the -1.5 dBTP ceiling: ' + Object.entries(per).map(([k, v]) => k + ' ' + v).join(', '))
  }
  if (seams.length) {
    seams.sort((a, b) => b.seam - a.seam)
    const mean = seams.reduce((a, s) => a + s.seam, 0) / seams.length
    console.log(`\nLoop seams (jump at the loop point vs a typical sample step): mean ${fmt(mean)}, worst ${seams.slice(0, 3).map(s => `${s.id} ${fmt(s.seam)}`).join(', ')}`)
  }
  console.log('\nDropped for budget: ' + (dropped.length ? dropped.join('; ') : 'nothing'))
  console.log('\ninstrument   zones  range    seconds    bytes')
  for (const s of summary) console.log(`${s.id.padEnd(12)} ${String(s.zones).padStart(4)}  ${s.range.padEnd(7)} ${s.seconds.toFixed(1).padStart(8)} ${String(s.bytes).padStart(8)}`)
  console.log(`${'TOTAL'.padEnd(12)} ${String(summary.reduce((a, s) => a + s.zones, 0)).padStart(4)}  ${''.padEnd(7)} ${totSec.toFixed(1).padStart(8)} ${String(totBytes).padStart(8)}   core ${coreSec.toFixed(1)} s`)
  const over = totBytes > BUDGET.bytes || totSec > BUDGET.seconds || coreSec > BUDGET.coreSeconds
  if (over && !ONLY) { console.error('OVER BUDGET'); process.exitCode = 1 }
}

// ---------------------------------------------------------------- manifest and credits

const CREDITS = [
  'VSCO 2 Community Edition by Versilian Studios / Sam Gossner, CC0 1.0 (strings, horn, flute, clarinet, harp, timpani, glockenspiel)',
  'VCSL, the Versilian Community Sample Library, by Versilian Studios / Sam Gossner, CC0 1.0 (wine glasses, bowed vibraphone, tubular bells)',
  'Choir: MuseScore_General soundfont, MIT licence. FluidR3 by Frank Wen (c) 2000-02, FluidR3Mono by Michael Cowgill (c) 2014-17, MuseScore_General by S. Christian Collins (c) 2018-19 (rendered with FluidSynth, LGPL, a tool and not shipped)',
]

function lit(v, indent = 0) {
  const pad = '  '.repeat(indent), pad1 = '  '.repeat(indent + 1)
  if (Array.isArray(v)) {
    if (v.every(x => typeof x === 'number')) return `[${v.join(', ')}]`
    return `[\n${v.map(x => pad1 + lit(x, indent + 1)).join(',\n')},\n${pad}]`
  }
  if (v && typeof v === 'object') {
    const entries = Object.entries(v)
    const key = k => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : `'${k}'`)
    // zones stay on one line each
    if (entries.every(([, x]) => typeof x !== 'object' || (Array.isArray(x) && x.every(n => typeof n === 'number')))) {
      return `{ ${entries.map(([k, x]) => `${key(k)}: ${lit(x)}`).join(', ')} }`
    }
    return `{\n${entries.map(([k, x]) => `${pad1}${key(k)}: ${lit(x, indent + 1)}`).join(',\n')},\n${pad}}`
  }
  if (typeof v === 'string') return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
  return String(v)
}

function writeManifest(instruments) {
  fs.mkdirSync(path.dirname(MANIFEST), { recursive: true })
  const manifest = { id: 'dc-wol', base: '/audio/dc/wol/', instruments, credits: CREDITS }
  const text = `// War of Light's recorded-instrument bank. Written by tools/audio/prep.mjs (npm run prep:samples); do not edit by hand.\n` +
    `import type { BankManifest } from '../bank'\n\nexport const DC_WOL_BANK: BankManifest = ${lit(manifest)}\n`
  fs.writeFileSync(MANIFEST, text)
}

function writeCredits() {
  let lic = ''
  try { lic = fs.readFileSync(SF3_LICENSE, 'utf8').split(String.fromCharCode(13)).join('') } catch { /* leave empty; the warning below shows */ }
  if (!lic) console.warn('MuseScore licence file not found; CREDITS.md will lack the full notice')
  const cut = lic.indexOf('\nCOPYING\n---')
  const notice = lic.slice(lic.indexOf('FluidR3 (original'), lic.indexOf('\nThe COPYING and README'))
  const copying = cut >= 0 ? lic.slice(cut + '\nCOPYING\n---'.length).trim() : ''
  const text = `# Audio credits

The recorded instruments in this folder were prepared by \`tools/audio/prep.mjs\` from the sources below.

## VSCO 2 Community Edition

Versilian Studios Chamber Orchestra 2, Community Edition, by Versilian Studios / Sam Gossner. Released under CC0 1.0 Universal
(public domain dedication). Used for the strings, horn, flute, clarinet, harp, timpani and glockenspiel.

## VCSL

Versilian Community Sample Library by Versilian Studios / Sam Gossner. Released under CC0 1.0 Universal. Used for the wine
glasses, bowed vibraphone and tubular bells.

## MuseScore_General (choir)

The choir notes were rendered from MuseScore_General.sf3 (GM programs Choir Aahs and Voice Oohs) with FluidSynth (LGPL; a build
tool, not shipped). MuseScore_General is shared under the MIT licence. Its notice, which must accompany any derivative work:

${notice.trim()}

### MIT licence (from the FluidR3 COPYING file, as included in MuseScore_General)

${copying}
`
  fs.mkdirSync(path.dirname(CREDITS_MD), { recursive: true })
  fs.writeFileSync(CREDITS_MD, text)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
export { decode, onsetIndex, fft, hzToMidi, midiToHz, SR, SRC }
