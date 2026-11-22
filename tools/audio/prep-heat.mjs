// Heat's recorded instruments: race day at the touge. A distortion guitar for the power chords, a brass section for the
// fanfares, a tubular bell for the last-lap bell and the PA's ding-dong, a Power-kit kick, snare, clap and crash, the
// marshal's whistle, applause for the grandstand and a reverse cymbal for the slipstream's rush. Rendered note by note
// from the MuseScore_General soundfont (MIT) with FluidSynth, trimmed, faded, normalised and encoded as mono AAC with the
// content hash in the name. Writes public/audio/heat/ and the manifest src/audio/banks/heat.ts. Engines, tyres, steam
// and the announcer are synthesized (the soundfont has no cars); every instrument here has a synth stand-in until decoded.
//
//   node tools/audio/prep-heat.mjs
//
// Needs ffmpeg on the PATH, and FluidSynth (A:/claude-work/tools/fluidsynth, a tool and not shipped).

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SRC = process.env.SAMPLE_SRC || 'A:/claude-work/samples/src'
const WORK = process.env.SAMPLE_WORK || 'A:/claude-work/samples/work/heat'
const FLUID = path.join(process.env.FLUIDSYNTH_DIR || 'A:/claude-work/tools/fluidsynth/fluidsynth-v2.6.2-win10-x64-cpp11', 'bin', 'fluidsynth.exe')
const SF3 = `${SRC}/musescore/MuseScore_General.sf3`
const OUT = path.join(REPO, 'public', 'audio', 'heat')
const MANIFEST = path.join(REPO, 'src', 'audio', 'banks', 'heat.ts')
const SR = 44100

/** GM drum kits (bank 128): Standard 0, Power 16. */
const STANDARD = 0, POWER = 16
/** Drums: id, kit, key, velocities (one round-robin take each), seconds kept. */
const DRUMS = [
  { id: 'kick', kit: POWER, key: 36, vels: [85, 112], keep: 0.5, fallback: 'kick', core: true },
  { id: 'snare', kit: POWER, key: 38, vels: [85, 112], keep: 0.5, fallback: 'snare', core: true },
  { id: 'clap', kit: POWER, key: 39, vels: [95], keep: 0.4, fallback: 'snare' },
  { id: 'crash', kit: POWER, key: 49, vels: [105], keep: 2.0, fallback: 'cymbal', core: true },
  { id: 'whistle', kit: STANDARD, key: 72, vels: [95], keep: 0.8, fallback: 'flute' },
]
/** Pitched: id, GM program, first and last note, step, velocity, seconds held, seconds kept, low-pass Hz. */
const MELODIC = [
  { id: 'guitar', program: 30, lo: 40, hi: 64, step: 3, vel: 100, hold: 1.2, keep: 1.6, lp: 6000, fallback: 'string', core: true },
  { id: 'brass', program: 61, lo: 57, hi: 79, step: 3, vel: 95, hold: 1.5, keep: 2.0, lp: 8000, fallback: 'horn', core: true },
  { id: 'bell', program: 14, lo: 64, hi: 80, step: 4, vel: 90, hold: 2.5, keep: 3.0, lp: 9000, fallback: 'bell' },
]
/** Unpitched one-shots from the soundfont's effects: id, program, key, velocities (takes), held, kept, low-pass, fades. */
const SFX = [
  { id: 'crowd', program: 126, key: 60, vels: [80, 110], hold: 6, keep: 6, lp: 6000, fadeIn: 0.25, fallback: 'noise' },
  { id: 'whoosh', program: 119, key: 60, vels: [100], hold: 2.2, keep: 2.2, lp: 12000, fade: false, fallback: 'noise' },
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

/** Render one note, trim the leading silence (a hit must land on the touch), keep `keep` s faded over its last third
 *  (or only its last 50 ms, for the reverse cymbal whose peak is its end), and peak-normalise to -1 dBFS (drums and
 *  effects) or loudness-match (pitched, so the notes of one instrument even out). */
function render(name, ch, program, key, vel, hold, keep, lp, pitched, o = {}) {
  const base = path.join(WORK, name)
  fs.writeFileSync(`${base}.mid`, midiNote(ch, program, key, vel, hold))
  run(FLUID, ['-ni', '-q', '-R', '0', '-C', '0', '-g', '1', '-r', String(SR), '-F', `${base}.wav`, SF3, `${base}.mid`])
  const fadeIn = o.fadeIn ? `,afade=t=in:st=0:d=${o.fadeIn}` : ''
  const fadeOut = o.fade === false ? `,afade=t=out:st=${(keep - 0.05).toFixed(3)}:d=0.05` : `,afade=t=out:st=${(keep * 0.67).toFixed(3)}:d=${(keep * 0.33).toFixed(3)}`
  const cut = `silenceremove=start_periods=1:start_threshold=-60dB,atrim=0:${keep}${fadeIn}${fadeOut},highpass=f=30,lowpass=f=${lp}`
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
  if (zones.length) instruments[d.id] = { kind: 'oneshot', zones, fallback: d.fallback, core: !!d.core, gain: 1 }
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
  instruments[inst.id] = { kind: 'oneshot', zones, fallback: inst.fallback, core: !!inst.core, gain: 1 }
}

for (const x of SFX) {
  const zones = []
  x.vels.forEach((v, i) => {
    const buf = render(`${x.id}_${v}`, 0, x.program, x.key, v, x.hold, x.keep, x.lp, false, x)
    if (!buf) return
    seconds += x.keep
    zones.push({ file: save(x.id, String(i + 1), buf), root: x.key, lo: 0, hi: 127, rr: i + 1, seconds: x.keep })
  })
  if (zones.length) instruments[x.id] = { kind: 'oneshot', zones, fallback: x.fallback, gain: 1 }
  else console.warn(`${x.id}: silent in this soundfont, left out (the synth plays it)`)
}

const credit = 'Distortion guitar, brass section, tubular bells, Power-kit kick, snare, clap and crash, whistle, applause and reverse cymbal: MuseScore_General soundfont, MIT licence (FluidR3 by Frank Wen, FluidR3Mono by Michael Cowgill, MuseScore_General by S. Christian Collins), rendered with FluidSynth (LGPL, a tool and not shipped)'
const manifest = { id: 'heat', base: '/audio/heat/', instruments, credits: [credit] }
const ts = `// Heat's bank: race day's guitar, brass, bell, kit, whistle, crowd and whoosh. Written by tools/audio/prep-heat.mjs; do not edit by hand.
import type { BankManifest } from '../bank'

export const HEAT_BANK: BankManifest = ${JSON.stringify(manifest, null, 2).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'")}
`
fs.writeFileSync(MANIFEST, ts)
fs.writeFileSync(path.join(REPO, 'public', 'audio', 'CREDITS-heat.md'), `# Heat sound credits\n\nDistortion guitar, brass section, tubular bells, Power-kit kick, snare, clap and crash, whistle, applause (the grandstand) and reverse cymbal (the slipstream): rendered from MuseScore_General.sf3 (MIT licence; FluidR3 © 2000-02 Frank Wen, FluidR3Mono © 2014-17 Michael Cowgill, MuseScore_General © 2018-19 S. Christian Collins) with FluidSynth (LGPL; a tool, not shipped).\n\nEngines, tyres, steam, the start lights and the announcer are synthesized in the browser (no recordings).\n`)
console.log(`${Object.keys(instruments).length} instruments, ${fs.readdirSync(OUT).length} files, ${(bytes / 1024).toFixed(0)} KB, ${seconds.toFixed(1)} s`)
