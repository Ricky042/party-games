// War of Light's comic bank: the recorded half of the set's Spider-Verse sound (the user found the all-synth version "super
// synthy"). A punchy drum kit, a brass section and a trumpet for stabs and the hook, an orchestra hit, and an electric
// piano for the bed, rendered note by note from the MuseScore_General soundfont (MIT) with FluidSynth, trimmed, faded,
// peak-normalised and encoded as mono AAC with the content hash in the name. Writes public/audio/dc/comic/ and the
// manifest src/audio/banks/dcComic.ts. The synthesized kit (dcWolKit.ts) plays each part until its file has decoded.
//
//   node tools/audio/prep-comic.mjs
//
// Needs ffmpeg and ffprobe on the PATH, and FluidSynth (A:/claude-work/tools/fluidsynth, a tool and not shipped).

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SRC = process.env.SAMPLE_SRC || 'A:/claude-work/samples/src'
const WORK = process.env.SAMPLE_WORK || 'A:/claude-work/samples/work/comic'
const FLUID = path.join(process.env.FLUIDSYNTH_DIR || 'A:/claude-work/tools/fluidsynth/fluidsynth-v2.6.2-win10-x64-cpp11', 'bin', 'fluidsynth.exe')
const SF3 = `${SRC}/musescore/MuseScore_General.sf3`
const OUT = path.join(REPO, 'public', 'audio', 'dc', 'comic')
const MANIFEST = path.join(REPO, 'src', 'audio', 'banks', 'dcComic.ts')
const SR = 44100

/** GM drum kits (bank 128): Standard 0, Room 8, Power 16, Electronic 24, TR-808 25. */
const POWER = 16, STANDARD = 0
/**
 * Drums: id, kit, key, velocities (one round-robin take each), seconds kept.
 * Melodic: id, GM program, first and last note, step, velocity, seconds held, seconds kept, low-pass.
 */
const DRUMS = [
  { id: 'kick', kit: POWER, key: 36, vels: [112, 127], keep: 0.6, fallback: 'kick' },
  { id: 'snare', kit: POWER, key: 38, vels: [108, 127], keep: 0.6, fallback: 'snare' },
  { id: 'clap', kit: STANDARD, key: 39, vels: [110, 127], keep: 0.5, fallback: 'clap' },
  { id: 'hatC', kit: STANDARD, key: 42, vels: [80, 100, 115], keep: 0.15, fallback: 'hat' },
  { id: 'hatO', kit: STANDARD, key: 46, vels: [100], keep: 0.7, fallback: 'hat' },
  { id: 'rim', kit: STANDARD, key: 37, vels: [100, 120], keep: 0.25, fallback: 'rim' },
  { id: 'crash', kit: POWER, key: 49, vels: [120], keep: 2.8, fallback: 'crash' },
  { id: 'scratchIn', kit: STANDARD, key: 29, vels: [120], keep: 0.6, fallback: 'scratch' },
  { id: 'scratchOut', kit: STANDARD, key: 30, vels: [120], keep: 0.6, fallback: 'scratch' },
]
const MELODIC = [
  { id: 'brass', program: 61, lo: 43, hi: 83, step: 4, vel: 115, hold: 0.3, keep: 1.2, lp: 9000, fallback: 'horn' },
  { id: 'trumpet', program: 56, lo: 55, hi: 87, step: 4, vel: 110, hold: 0.35, keep: 1.0, lp: 9000, fallback: 'lead' },
  { id: 'orchHit', program: 55, lo: 43, hi: 79, step: 4, vel: 120, hold: 0.4, keep: 1.4, lp: 12000, fallback: 'horn' },
  { id: 'keys', program: 4, lo: 43, hi: 79, step: 4, vel: 80, hold: 3, keep: 3.5, lp: 5000, fallback: 'fm' },
]

function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { maxBuffer: 1 << 30 })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`${cmd} failed: ${String(r.stderr).slice(-400)}`)
  return r
}
const vlq = n => { const o = [n & 0x7f]; while ((n >>= 7) > 0) o.unshift((n & 0x7f) | 0x80); return o }
/** A one-note MIDI file on channel `ch` (9 = drums): program change, note held `hold` s, two seconds of silence. */
function midiNote(ch, program, note, vel, hold) {
  const tpq = 480, tps = 960, ev = []
  ev.push(0, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20, 0, 0xc0 | ch, program, 0, 0x90 | ch, note, vel)
  ev.push(...vlq(Math.round(hold * tps)), 0x80 | ch, note, 0, ...vlq(tps * 2), 0xff, 0x2f, 0x00)
  const head = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, tpq >> 8, tpq & 255])
  const l = ev.length
  return Buffer.concat([head, Buffer.from([0x4d, 0x54, 0x72, 0x6b, (l >>> 24) & 255, (l >>> 16) & 255, (l >>> 8) & 255, l & 255, ...ev])])
}
const NAMES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B']
const noteName = m => NAMES[m % 12] + (Math.floor(m / 12) - 1)

/** Render one note, then trim, fade and peak-normalise it to -1 dBFS; returns the encoded file's bytes, or null if silent. */
function render(name, ch, program, key, vel, hold, keep, lp) {
  const base = path.join(WORK, name)
  fs.writeFileSync(`${base}.mid`, midiNote(ch, program, key, vel, hold))
  run(FLUID, ['-ni', '-q', '-R', '0', '-C', '0', '-g', '1', '-r', String(SR), '-F', `${base}.wav`, SF3, `${base}.mid`])
  // the leading silence goes (a hit must land on its beat), then the length we keep, faded over its last third
  const cut = `silenceremove=start_periods=1:start_threshold=-60dB,atrim=0:${keep},afade=t=out:st=${(keep * 0.67).toFixed(3)}:d=${(keep * 0.33).toFixed(3)},highpass=f=25,lowpass=f=${lp}`
  const det = run('ffmpeg', ['-v', 'info', '-i', `${base}.wav`, '-af', `${cut},volumedetect`, '-f', 'null', '-']).stderr.toString()
  const max = Number((det.match(/max_volume: (-?[\d.]+) dB/) || [])[1])
  if (!Number.isFinite(max) || max < -70) return null
  const tmp = `${base}.m4a`
  run('ffmpeg', ['-y', '-v', 'error', '-i', `${base}.wav`, '-af', `${cut},volume=${(-1 - max).toFixed(2)}dB`, '-ac', '1', '-ar', String(SR), '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', tmp])
  return fs.readFileSync(tmp)
}

fs.mkdirSync(WORK, { recursive: true })
fs.mkdirSync(OUT, { recursive: true })
for (const f of fs.readdirSync(OUT)) fs.unlinkSync(path.join(OUT, f))
const instruments = {}
let bytes = 0, seconds = 0
const save = (id, label, buf) => {
  const file = `${id}-${label}-${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8)}.m4a`
  fs.writeFileSync(path.join(OUT, file), buf)
  bytes += buf.length
  return file
}

for (const d of DRUMS) {
  const zones = []
  d.vels.forEach((v, i) => {
    const buf = render(`${d.id}_${v}`, 9, d.kit, d.key, v, 0.2, d.keep, 16000)
    if (!buf) return
    seconds += d.keep
    // a drum plays at its own pitch; the kit may tune it a fifth either way (a lower kick, a higher snare)
    zones.push({ file: save(d.id, String(i + 1), buf), root: d.key, lo: d.key - 7, hi: d.key + 7, rr: i + 1, seconds: d.keep })
  })
  if (zones.length) instruments[d.id] = { kind: 'oneshot', zones, fallback: d.fallback, core: true, gain: 1 }
  else console.warn(`${d.id}: silent in this soundfont, left out (the synth plays it)`)
}

for (const inst of MELODIC) {
  const notes = []
  for (let m = inst.lo; m <= inst.hi; m += inst.step) notes.push(m)
  const zones = []
  for (const m of notes) {
    const buf = render(`${inst.id}_${m}`, 0, inst.program, m, inst.vel, inst.hold, inst.keep, inst.lp)
    if (!buf) continue
    seconds += inst.keep
    zones.push({ file: save(inst.id, noteName(m), buf), root: m, lo: m === inst.lo ? m - 5 : m - Math.floor(inst.step / 2), hi: m === notes.at(-1) ? m + 5 : m + Math.ceil(inst.step / 2) - 1, seconds: inst.keep })
  }
  instruments[inst.id] = { kind: 'oneshot', zones, fallback: inst.fallback, core: true, gain: 1 }
}

const manifest = {
  id: 'dc-comic', base: '/audio/dc/comic/', instruments,
  credits: ['Drums, brass, trumpet, orchestra hit and electric piano: MuseScore_General soundfont, MIT licence (FluidR3 by Frank Wen, FluidR3Mono by Michael Cowgill, MuseScore_General by S. Christian Collins), rendered with FluidSynth (LGPL, a tool and not shipped)'],
}
const ts = `// War of Light's comic bank: recorded drums, brass, trumpet, an orchestra hit and an electric piano. Written by tools/audio/prep-comic.mjs; do not edit by hand.
import type { BankManifest } from '../bank'

export const DC_COMIC_BANK: BankManifest = ${JSON.stringify(manifest, null, 2).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'")}
`
fs.writeFileSync(MANIFEST, ts)
console.log(`${Object.keys(instruments).length} instruments, ${fs.readdirSync(OUT).length} files, ${(bytes / 1024).toFixed(0)} KB, ${seconds.toFixed(1)} s`)
