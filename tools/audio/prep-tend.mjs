// Tend's recorded instruments: a soft piano and a Rhodes-style electric piano, rendered note by note from the MuseScore_General
// soundfont (MIT) with FluidSynth, softened (low-pass, gentle velocity), trimmed, normalised and encoded as mono AAC with the
// content hash in the name. Writes public/audio/tend/ and the manifest src/audio/banks/tend.ts.
//
//   node tools/audio/prep-tend.mjs
//
// Needs ffmpeg and ffprobe on the PATH, and FluidSynth (A:/claude-work/tools/fluidsynth, a tool and not shipped).

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SRC = process.env.SAMPLE_SRC || 'A:/claude-work/samples/src'
const WORK = process.env.SAMPLE_WORK || 'A:/claude-work/samples/work/tend'
const FLUID = path.join(process.env.FLUIDSYNTH_DIR || 'A:/claude-work/tools/fluidsynth/fluidsynth-v2.6.2-win10-x64-cpp11', 'bin', 'fluidsynth.exe')
const SF3 = `${SRC}/musescore/MuseScore_General.sf3`
const OUT = path.join(REPO, 'public', 'audio', 'tend')
const MANIFEST = path.join(REPO, 'src', 'audio', 'banks', 'tend.ts')
const SR = 44100

/** id, GM program, first and last note, step in semitones, velocity, seconds kept, low-pass Hz, loudness. */
const INST = [
  { id: 'piano', program: 0, lo: 36, hi: 96, step: 4, vel: 52, hold: 5, keep: 6.5, lp: 4200, gain: 1, fallback: 'marimba' },
  { id: 'rhodes', program: 4, lo: 36, hi: 84, step: 4, vel: 60, hold: 3.5, keep: 5, lp: 5000, gain: 1, fallback: 'fm' },
]

function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { maxBuffer: 1 << 30 })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`${cmd} failed: ${String(r.stderr).slice(-400)}`)
  return r
}
const vlq = n => { const o = [n & 0x7f]; while ((n >>= 7) > 0) o.unshift((n & 0x7f) | 0x80); return o }
function midiNote(program, note, vel, hold) {
  const tpq = 480, tps = 960, ev = []
  ev.push(0, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20, 0, 0xc0, program, 0, 0x90, note, vel)
  ev.push(...vlq(Math.round(hold * tps)), 0x80, note, 0, ...vlq(tps * 2), 0xff, 0x2f, 0x00)
  const head = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, tpq >> 8, tpq & 255])
  const l = ev.length
  return Buffer.concat([head, Buffer.from([0x4d, 0x54, 0x72, 0x6b, (l >>> 24) & 255, (l >>> 16) & 255, (l >>> 8) & 255, l & 255, ...ev])])
}
const NAMES = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B']
const noteName = m => NAMES[m % 12] + (Math.floor(m / 12) - 1)

fs.mkdirSync(WORK, { recursive: true })
fs.mkdirSync(OUT, { recursive: true })
for (const f of fs.readdirSync(OUT)) fs.unlinkSync(path.join(OUT, f))
const manifest = {}
let bytes = 0, seconds = 0
for (const inst of INST) {
  const zones = []
  const notes = []
  for (let m = inst.lo; m <= inst.hi; m += inst.step) notes.push(m)
  for (const m of notes) {
    const base = path.join(WORK, `${inst.id}_${m}`)
    fs.writeFileSync(`${base}.mid`, midiNote(inst.program, m, inst.vel, inst.hold))
    run(FLUID, ['-ni', '-q', '-R', '0', '-C', '0', '-g', '1', '-r', String(SR), '-F', `${base}.wav`, SF3, `${base}.mid`])
    const tmp = `${base}.m4a`
    // soften, trim to the tail we keep, fade it out, normalise (notes of one instrument share a target, so the keys even out)
    const af = `highpass=f=35,lowpass=f=${inst.lp},atrim=0:${inst.keep},afade=t=out:st=${inst.keep - 1.2}:d=1.2,loudnorm=I=-26:TP=-3:LRA=7`
    run('ffmpeg', ['-y', '-v', 'error', '-i', `${base}.wav`, '-af', af, '-ac', '1', '-ar', String(SR), '-c:a', 'aac', '-b:a', '56k', '-movflags', '+faststart', tmp])
    const buf = fs.readFileSync(tmp)
    const hash = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8)
    const file = `${inst.id}-${noteName(m)}-${hash}.m4a`
    fs.writeFileSync(path.join(OUT, file), buf)
    bytes += buf.length; seconds += inst.keep
    zones.push({ file, root: m, lo: m === inst.lo ? m - 2 : m - Math.floor(inst.step / 2), hi: m === notes.at(-1) ? m + 2 : m + Math.ceil(inst.step / 2) - 1, seconds: inst.keep })
  }
  manifest[inst.id] = { kind: 'oneshot', zones, fallback: inst.fallback, core: true, gain: inst.gain }
}

// The hang drum: real recordings (FreePats, CC0), tuned to D minor. Only the notes of the instrument are played (its other notes
// ring in the background of each, so a shifted note would drag them off the scale): one zone per note (the music may shift one up to two semitones), four takes, natural ring.
const HANG = process.env.HANG_SRC || `${SRC}/freepats-hang/x/Hang-D-minor SFZ+FLAC-20220330/samples`
if (fs.existsSync(HANG)) {
  const roots = { A3: 57, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, Bb4: 70, C5: 72, D5: 74 }
  const zones = []
  for (const [name, root] of Object.entries(roots)) {
    for (let rr = 1; rr <= 4; rr++) {
      const src = path.join(HANG, `${name}_0${rr}.flac`)
      if (!fs.existsSync(src)) continue
      const tmp = path.join(WORK, `hang_${name}_${rr}.m4a`)
      run('ffmpeg', ['-y', '-v', 'error', '-i', src, '-af', 'loudnorm=I=-25:TP=-3:LRA=7', '-ac', '1', '-ar', String(SR), '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', tmp])
      const buf = fs.readFileSync(tmp)
      const hash = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8)
      const file = `hang-${name}-${rr}-${hash}.m4a`
      fs.writeFileSync(path.join(OUT, file), buf)
      const sec = Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', tmp]).stdout.toString().trim())
      bytes += buf.length; seconds += sec
      zones.push({ file, root, lo: root - 2, hi: root + 2, rr, seconds: +sec.toFixed(2) })
    }
  }
  manifest.hang = { kind: 'oneshot', zones, fallback: 'marimba', core: true, gain: 1 }
}

// Two handpans the user supplied (Downloads): Mumi sHP, eleven recorded notes kept at their own pitch (one zone per note, no gaps filled
// by more than a semitone), and the Aria Math Hand Pan soundfont, rendered with FluidSynth like the piano. Licences not yet confirmed.
const MUMI = `${SRC}/handpan2/mumi`
if (fs.existsSync(MUMI)) {
  const roots = { 'C#3': 49, 'D#3': 51, F3: 53, G3: 55, 'G#3': 56, C4: 60, 'D#4': 63, F4: 65, G4: 67, 'G#4': 68, C5: 72 }
  const zones = []
  for (const [name, root] of Object.entries(roots)) {
    const tmp = path.join(WORK, `mumi_${name.replace('#', 's')}.m4a`)
    run('ffmpeg', ['-y', '-v', 'error', '-i', path.join(MUMI, `${name}.wav`), '-af', 'loudnorm=I=-25:TP=-3:LRA=7', '-ac', '2', '-ar', String(SR), '-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart', tmp])
    const buf = fs.readFileSync(tmp)
    const file = `mumi-${name.replace('#', 's')}-${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8)}.m4a`
    fs.writeFileSync(path.join(OUT, file), buf)
    const sec = Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', tmp]).stdout.toString().trim())
    bytes += buf.length; seconds += sec
    zones.push({ file, root, lo: root - 1, hi: root + 1, seconds: +sec.toFixed(2) })
  }
  manifest.mumi = { kind: 'oneshot', zones, fallback: 'marimba', core: true, gain: 1 }
}
const ARIA = `${SRC}/handpan2/Aria_Math_Hand_Pan.sf2`
if (fs.existsSync(ARIA)) {
  const zones = []
  const notes = []
  for (let m = 45; m <= 84; m += 3) notes.push(m)
  for (const m of notes) {
    const base = path.join(WORK, `aria_${m}`)
    fs.writeFileSync(`${base}.mid`, midiNote(0, m, 100, 3))
    run(FLUID, ['-ni', '-q', '-R', '0', '-C', '0', '-g', '1', '-r', String(SR), '-F', `${base}.wav`, ARIA, `${base}.mid`])
    const tmp = `${base}.m4a`
    run('ffmpeg', ['-y', '-v', 'error', '-i', `${base}.wav`, '-af', 'atrim=0:8,afade=t=out:st=6.5:d=1.5,loudnorm=I=-25:TP=-3:LRA=7', '-ac', '2', '-ar', String(SR), '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', tmp])
    const buf = fs.readFileSync(tmp)
    const file = `aria-${noteName(m)}-${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8)}.m4a`
    fs.writeFileSync(path.join(OUT, file), buf)
    bytes += buf.length; seconds += 8
    zones.push({ file, root: m, lo: m === 45 ? 43 : m - 1, hi: m === 84 ? 86 : m + 1, seconds: 8 })
  }
  manifest.aria = { kind: 'oneshot', zones, fallback: 'marimba', core: true, gain: 1 }
}

const ts = `// Tend's recorded-instrument bank: a soft piano, a Rhodes-style electric piano and a recorded hang drum. Written by tools/audio/prep-tend.mjs; do not edit by hand.
import type { BankManifest } from '../bank'

export const TEND_BANK: BankManifest = ${JSON.stringify({ id: 'tend', base: '/audio/tend/', instruments: manifest, credits: ['Mumi sHP handpan and Aria Math Hand Pan soundfont (supplied by the user; licences to confirm before release). Hang drum: FreePats Hang (D minor), recorded 2017 by Gonzalo and Roberto, performed by Mar, CC0 1.0 public domain dedication. Piano and electric piano: MuseScore_General soundfont, MIT licence (FluidR3 by Frank Wen, FluidR3Mono by Michael Cowgill, MuseScore_General by S. Christian Collins), rendered with FluidSynth (LGPL, a tool and not shipped)'] }, null, 2).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'")}
`
fs.writeFileSync(MANIFEST, ts)
fs.writeFileSync(path.join(REPO, 'public', 'audio', 'CREDITS-tend.md'), `# Tend sound credits\n\nHang drum: FreePats 'Hang tuned in D minor' (freepats.zenvoid.org), recorded in July 2017 at Medialab-Prado, Madrid, by Gonzalo and Roberto, performed by Mar; CC0 1.0 public domain dedication.

Piano and electric piano: rendered from MuseScore_General.sf3 (MIT licence; FluidR3 © 2000-02 Frank Wen, FluidR3Mono © 2014-17 Michael Cowgill, MuseScore_General © 2018-19 S. Christian Collins) with FluidSynth (LGPL; a tool, not shipped).\n`)
console.log(`${Object.values(manifest).reduce((n, i) => n + i.zones.length, 0)} files, ${(bytes / 1e6).toFixed(2)} MB, ${seconds}s → ${OUT}`)
