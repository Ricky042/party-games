// The ear for Tend's valley bed: renders minutes of the rotating handpan songs offline, with the real room and limiter, a short rest
// between songs (to hear the joins) and the bed's own picking (blockwalk first, then the season's pool, never the same song twice).
// The live bed books bar by bar on window timers, which an offline render has none of, so each song is booked whole at its start
// (the same notes: tendFlow.test.ts checks bar-by-bar and whole-song booking agree).
//
//   npx tsx tools/audio/tendBed.ts --seconds 300 --rest 6 --round 8 [--level 0.4] [--tag x]
//
// Output: A:/claude-work/ear/tendBed/bed_valley[.tag].wav and .mp3, and loudness and clipping.

import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { OfflineAudioContext } from 'node-web-audio-api'
import { Synth } from '../../src/audio/synth'
import { buildRoom } from '../../src/audio/engine'
import { setSampleFetcher } from '../../src/audio/sampler'
import { TEND, seeded } from '../../src/audio/packs/tendMusic'
import { FLOWS, barSeconds, flowBars, playFlow } from '../../src/audio/packs/tendFlow'
import { FIRST_SONG, HOME_SEC, pickSong, poolFor } from '../../src/audio/packs/tendBed'

const SR = 44100
const args = process.argv.slice(2)
const opt = (k: string, d: string) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1] }
const seconds = Number(opt('--seconds', '300'))
const rest = Number(opt('--rest', '6'))
const round = Number(opt('--round', '8'))
const tag = opt('--tag', '')
const out = path.join(opt('--out', 'A:/claude-work/ear'), 'tendBed')
const level = Number(opt('--level', '0.4'))

function writeWav(file: string, chans: Float32Array[]) {
  const n = chans[0].length, buf = Buffer.alloc(44 + n * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28)
  buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40)
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(chans[c][i] * 32767))), 44 + i * 4 + c * 2)
  fs.writeFileSync(file, buf)
}

async function main() {
  setSampleFetcher(async url => { const b = fs.readFileSync(path.join('public', url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer })
  await TEND.load(new OfflineAudioContext(1, SR, SR) as unknown as BaseAudioContext)
  const ctx = new OfflineAudioContext(2, Math.round(SR * seconds), SR)
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -10; limiter.ratio.value = 12
  const master = ctx.createGain()
  master.gain.value = 0.8 * level
  master.connect(limiter as unknown as AudioNode)
  limiter.connect(ctx.destination)
  const c = ctx as unknown as BaseAudioContext
  const room = buildRoom(c, master as unknown as AudioNode)
  // the bed's bus: a gentle 7 kHz low-pass into the master, as the live bed has
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'; lp.frequency.value = 7000; lp.Q.value = 0.5
  lp.connect(master as unknown as AudioNode)
  const s = new Synth(c, lp as unknown as AudioNode, 1, 0, room, 0.4)
  s.tag = 'bed'

  let seed = 11
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const plan: { t: number; name: string }[] = []
  let t = 5 + rand() * 3, last: string | null = null
  while (t < seconds - 10) {
    const name = last === null ? FIRST_SONG : pickSong(poolFor(round, false), last, rand)
    plan.push({ t, name }); last = name
    const f = FLOWS.find(x => x.name === name)!
    t += flowBars(f) * barSeconds(f) + HOME_SEC + rest
  }
  for (const { t: at, name } of plan) {
    const f = FLOWS.find(x => x.name === name)!
    const q = Math.round(at * SR / 128) * 128 / SR
    void ctx.suspend(q).catch(e => console.error("suspend", q, String(e))).then(() => { playFlow(s, f, seeded(Math.floor(rand() * 1e9)), 0.05); void ctx.resume() })
  }
  console.log(plan.map(p => `${p.t.toFixed(1)}s ${p.name}`).join('\n'))
  const rendered = await ctx.startRendering()
  fs.mkdirSync(out, { recursive: true })
  const base = path.join(out, 'bed_valley' + (tag ? '.' + tag : ''))
  const L = rendered.getChannelData(0), R = rendered.getChannelData(1)
  writeWav(base + '.wav', [L, R])
  let peak = 0, sum = 0, clipped = 0
  for (let i = 0; i < L.length; i++) for (const v of [L[i], R[i]]) { const a = Math.abs(v); if (a > peak) peak = a; sum += v * v; if (a >= 0.999) clipped++ }
  const db = (x: number) => 20 * Math.log10(Math.max(x, 1e-9))
  console.log(`peak ${db(peak).toFixed(1)} dBFS, rms ${db(Math.sqrt(sum / (2 * L.length))).toFixed(1)} dBFS${clipped ? `, CLIP ${clipped}` : ', no clipping'}`)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', base + '.wav', '-codec:a', 'libmp3lame', '-b:a', '128k', base + '.mp3'])
  console.log(base + '.mp3')
}

main().catch(e => { console.error(e); process.exit(1) })
