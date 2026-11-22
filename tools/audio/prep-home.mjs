// Home's recorded instruments: the sound of the lamplit games room (Home, All games, Join, Open rooms). A vibraphone and a
// celesta for the chimes, an upright bass for the floor, and wood (a high and a low woodblock, claves) and a brush for
// the taps, rendered note by note from the MuseScore_General soundfont (MIT) with FluidSynth, softened, trimmed, faded,
// normalised and encoded as mono AAC with the content hash in the name. Writes public/audio/home/ and the manifest
// src/audio/banks/home.ts. Each instrument's synth stand-in plays until its file has decoded.
//
//   node tools/audio/prep-home.mjs
//
// Needs ffmpeg on the PATH, and FluidSynth (A:/claude-work/tools/fluidsynth, a tool and not shipped).

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SRC = process.env.SAMPLE_SRC || 'A:/claude-work/samples/src'
const WORK = process.env.SAMPLE_WORK || 'A:/claude-work/samples/work/home'
const FLUID = path.join(process.env.FLUIDSYNTH_DIR || 'A:/claude-work/tools/fluidsynth/fluidsynth-v2.6.2-win10-x64-cpp11', 'bin', 'fluidsynth.exe')
const SF3 = `${SRC}/musescore/MuseScore_General.sf3`
const OUT = path.join(REPO, 'public', 'audio', 'home')
const MANIFEST = path.join(REPO, 'src', 'audio', 'banks', 'home.ts')
const SR = 44100

/** GM drum kits (bank 128): Standard 0, Brush 40. */
const STANDARD = 0, BRUSH = 40
/** Wood and brush: id, kit, key, velocities (one round-robin take each), seconds kept. */
const DRUMS = [
  { id: 'blockHi', kit: STANDARD, key: 76, vels: [70, 90, 105], keep: 0.25, fallback: 'rim' },
  { id: 'blockLo', kit: STANDARD, key: 77, vels: [75, 100], keep: 0.3, fallback: 'rim' },
  { id: 'claves', kit: STANDARD, key: 75, vels: [80, 100], keep: 0.25, fallback: 'rim' },
  { id: 'brush', kit: BRUSH, key: 38, vels: [60, 85], keep: 0.5, fallback: 'snare' },
]
/** Pitched: id, GM program, first and last note, step, velocity, seconds held, seconds kept, low-pass Hz. */
const MELODIC = [
  { id: 'vibes', program: 11, lo: 53, hi: 89, step: 3, vel: 72, hold: 2.5, keep: 3.2, lp: 7000, fallback: 'marimba' },
  { id: 'celesta', program: 8, lo: 65, hi: 96, step: 4, vel: 70, hold: 1.5, keep: 2.0, lp: 9000, fallback: 'bell' },
  { id: 'bass', program: 32, lo: 28, hi: 52, step: 4, vel: 85, hold: 1.4, keep: 1.8, lp: 3000, fallback: 'string' },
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

/** Render one note, trim the leading silence (a tap must land on the touch), keep `keep` s faded over its last third, and
 *  peak-normalise to -1 dBFS (wood) or loudness-match (pitched, so the notes of one instrument even out). */
function render(name, ch, program, key, vel, hold, keep, lp, pitched) {
  const base = path.join(WORK, name)
  fs.writeFileSync(`${base}.mid`, midiNote(ch, program, key, vel, hold))
  run(FLUID, ['-ni', '-q', '-R', '0', '-C', '0', '-g', '1', '-r', String(SR), '-F', `${base}.wav`, SF3, `${base}.mid`])
  const cut = `silenceremove=start_periods=1:start_threshold=-60dB,atrim=0:${keep},afade=t=out:st=${(keep * 0.67).toFixed(3)}:d=${(keep * 0.33).toFixed(3)},highpass=f=30,lowpass=f=${lp}`
  const det = run('ffmpeg', ['-v', 'info', '-i', `${base}.wav`, '-af', `${cut},volumedetect`, '-f', 'null', '-']).stderr.toString()
  const max = Number((det.match(/max_volume: (-?[\d.]+) dB/) || [])[1])
  if (!Number.isFinite(max) || max < -70) return null
  const level = pitched ? `,loudnorm=I=-24:TP=-2:LRA=7` : `,volume=${(-1 - max).toFixed(2)}dB`
  const tmp = `${base}.m4a`
  run('ffmpeg', ['-y', '-v', 'error', '-i', `${base}.wav`, '-af', `${cut}${level}`, '-ac', '1', '-ar', String(SR), '-c:a', 'aac', '-b:a', '56k', '-movflags', '+faststart', tmp])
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
    const buf = render(`${d.id}_${v}`, 9, d.kit, d.key, v, 0.2, d.keep, 14000, false)
    if (!buf) return
    seconds += d.keep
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
    const buf = render(`${inst.id}_${m}`, 0, inst.program, m, inst.vel, inst.hold, inst.keep, inst.lp, true)
    if (!buf) continue
    seconds += inst.keep
    zones.push({ file: save(inst.id, noteName(m), buf), root: m, lo: m === inst.lo ? m - 5 : m - Math.floor(inst.step / 2), hi: m === notes.at(-1) ? m + 5 : m + Math.ceil(inst.step / 2) - 1, seconds: inst.keep })
  }
  instruments[inst.id] = { kind: 'oneshot', zones, fallback: inst.fallback, core: true, gain: 1 }
}

const credit = 'Vibraphone, celesta, upright bass, woodblocks, claves and brush: MuseScore_General soundfont, MIT licence (FluidR3 by Frank Wen, FluidR3Mono by Michael Cowgill, MuseScore_General by S. Christian Collins), rendered with FluidSynth (LGPL, a tool and not shipped)'
const manifest = { id: 'home', base: '/audio/home/', instruments, credits: [credit] }
const ts = `// Home's bank: the lamplit games room's vibraphone, celesta, upright bass, wood and brush. Written by tools/audio/prep-home.mjs; do not edit by hand.
import type { BankManifest } from '../bank'

export const HOME_BANK: BankManifest = ${JSON.stringify(manifest, null, 2).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'")}
`
fs.writeFileSync(MANIFEST, ts)
fs.writeFileSync(path.join(REPO, 'public', 'audio', 'CREDITS-home.md'), `# Home sound credits\n\nVibraphone, celesta, upright bass, woodblocks, claves and brush: rendered from MuseScore_General.sf3 (MIT licence; FluidR3 © 2000-02 Frank Wen, FluidR3Mono © 2014-17 Michael Cowgill, MuseScore_General © 2018-19 S. Christian Collins) with FluidSynth (LGPL; a tool, not shipped).\n`)
console.log(`${Object.keys(instruments).length} instruments, ${fs.readdirSync(OUT).length} files, ${(bytes / 1024).toFixed(0)} KB, ${seconds.toFixed(1)} s`)
