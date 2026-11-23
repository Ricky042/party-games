// The bed's ear: renders minutes of War of Light's ambience bed (the beat and the graveyard, on the comic and crypt banks) offline, as the live bed
// would book it (eight-bar sections, an event on a bar line every 12 to 20 s, seeded so a run repeats), with the real
// room and limiter. The live bed books on window timers, which an offline render has none of, so this drives the bed's
// pure parts (lanternSection, lanternEvent) on the render's own clock, stopping the render at each booking time.
//
//   npx tsx tools/audio/bed.ts --seconds 90 --tag after [--level 0.4]
//
// Output: A:/claude-work/ear/dc/bed_lantern[.tag].wav and .mp3, and the list of what was booked when.

import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { OfflineAudioContext } from 'node-web-audio-api'
import { Synth } from '../../src/audio/synth'
import { buildRoom } from '../../src/audio/engine'
import { BAR, SECTION, bedSynths, lanternEvent, lanternSection, pickEvent } from '../../src/audio/packs/dcWolBed'
import { COMIC } from '../../src/audio/packs/dcWolKit'
import { CRYPT } from '../../src/audio/packs/dcWolKeywords'
import { setSampleFetcher } from '../../src/audio/sampler'

const SR = 44100
const args = process.argv.slice(2)
const opt = (k: string, d: string) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1] }
const seconds = Number(opt('--seconds', '90'))
const tag = opt('--tag', '')
const out = path.join(opt('--out', 'A:/claude-work/ear'), 'dc')
// the ambience slider's default (DEFAULT_AUDIO_SETTINGS.ambience)
const level = Number(opt('--level', '0.4'))

let seed = 7
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647

function writeWav(file: string, chans: Float32Array[]) {
  const n = chans[0].length, buf = Buffer.alloc(44 + n * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28)
  buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40)
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(chans[c][i] * 32767))), 44 + i * 4 + c * 2)
  fs.writeFileSync(file, buf)
}

async function main() {
  // the comic bank (recorded drums and keys), read from public/ and decoded before anything is booked
  setSampleFetcher(async url => { const b = fs.readFileSync(path.join('public', url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer })
  const dec = new OfflineAudioContext(1, SR, SR) as unknown as BaseAudioContext
  await COMIC.load(dec); await CRYPT.load(dec)
  const ctx = new OfflineAudioContext(2, Math.round(SR * seconds), SR)
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -10
  limiter.ratio.value = 12
  const master = ctx.createGain()
  master.gain.value = 0.8 * level
  master.connect(limiter as unknown as AudioNode)
  limiter.connect(ctx.destination)
  const c = ctx as unknown as BaseAudioContext
  const room = buildRoom(c, master as unknown as AudioNode)
  const { s, far } = bedSynths(new Synth(c, master as unknown as AudioNode, 1, 0, room, 0.22))
  // the bookings, grouped by time (a render can only stop once at a time)
  const book = new Map<number, { fns: (() => void)[]; what: string[] }>()
  const add = (t: number, fn: () => void, what: string) => {
    const q = Math.round(t * SR / 128) * 128 / SR   // suspend lands on a render quantum
    const b = book.get(q) ?? { fns: [], what: [] }
    b.fns.push(fn); b.what.push(what); book.set(q, b)
  }
  for (let i = 0; i * SECTION < seconds; i++) add(i * SECTION, () => lanternSection(s, i, 0.05), 'section ' + i)
  for (let t = 12 + rand() * 8; t < seconds - 4; t += 12 + rand() * 8) {
    const bar = Math.ceil(t / BAR), kind = pickEvent(rand()), r = rand()
    add(bar * BAR + 0.05, () => lanternEvent(s, far, kind, 0, r, bar), kind)
  }
  const times = [...book.keys()].sort((a, b) => a - b)
  for (const t of times) {
    const b = book.get(t)!
    if (t === 0) { b.fns.forEach(f => f()); continue }
    void ctx.suspend(t).then(() => { b.fns.forEach(f => f()); void ctx.resume() })
  }
  console.log(times.map(t => `${t.toFixed(1)}s ${book.get(t)!.what.join(', ')}`).join('\n'))
  const rendered = await ctx.startRendering()
  fs.mkdirSync(out, { recursive: true })
  const base = path.join(out, 'bed_lantern' + (tag ? '.' + tag : ''))
  writeWav(base + '.wav', [rendered.getChannelData(0), rendered.getChannelData(1)])
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', base + '.wav', '-codec:a', 'libmp3lame', '-b:a', '128k', base + '.mp3'])
  console.log(base + '.mp3')
}

main().catch(e => { console.error(e); process.exit(1) })
