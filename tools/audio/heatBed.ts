// The ear for Heat's trackside song: renders it offline, with the real room, limiter and bank, through the race's moods
// in turn: the lobby (intro), racing (groove and riff), the final lap (drive) and the flag (outro). Each moment starts on
// the next bar line, as the live bed does.
//
//   npx tsx tools/audio/heatBed.ts [--lobby 20] [--race 75] [--final 50] [--end 14] [--level 0.4] [--tag x]
//
// Output: A:/claude-work/ear/heatBed/bed_trackside[.tag].wav and .mp3, loudness per moment and clipping.

import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { OfflineAudioContext } from 'node-web-audio-api'
import { Synth } from '../../src/audio/synth'
import { buildRoom } from '../../src/audio/engine'
import { setSampleFetcher } from '../../src/audio/sampler'
import { HEAT } from '../../src/audio/packs/heatKit'
import { nextBar, planStretch, playEvent } from '../../src/audio/packs/heatBed'
import type { RaceTier } from '../../src/audio/derive/heatCues'

const SR = 44100
const args = process.argv.slice(2)
const opt = (k: string, d: string) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1] }
const parts: [RaceTier, number][] = [[0, Number(opt('--lobby', '20'))], [1, Number(opt('--race', '75'))], [2, Number(opt('--final', '50'))], [3, Number(opt('--end', '14'))]]
const seconds = parts.reduce((t, [, s]) => t + s, 0) + 8
const level = Number(opt('--level', '0.4'))
const tag = opt('--tag', '')
const out = path.join(opt('--out', 'A:/claude-work/ear'), 'heatBed')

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
  await HEAT.load(new OfflineAudioContext(1, SR, SR) as unknown as BaseAudioContext)
  const ctx = new OfflineAudioContext(2, Math.round(SR * seconds), SR)
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -10; limiter.ratio.value = 12
  const master = ctx.createGain()
  master.gain.value = 0.8 * level
  master.connect(limiter as unknown as AudioNode)
  limiter.connect(ctx.destination)
  const c = ctx as unknown as BaseAudioContext
  const room = buildRoom(c, master as unknown as AudioNode)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'; lp.frequency.value = 7000; lp.Q.value = 0.5
  lp.connect(master as unknown as AudioNode)
  const s = new Synth(c, lp as unknown as AudioNode, 1, 0, room, 0.35)
  s.tag = 'bed'

  const marks: [RaceTier, number, number][] = []
  let base = 0.3
  for (const [tier, secs] of parts) {
    const start = nextBar(0.3, base)
    const plan = planStretch(tier, secs, tier !== 0)
    for (const e of plan) playEvent(s, e, start + e.at)
    const counts: Record<string, number> = {}
    for (const e of plan) counts[e.part] = (counts[e.part] ?? 0) + 1
    console.log(`${start.toFixed(1)}s tier ${tier}: ${JSON.stringify(counts)}`)
    marks.push([tier, start, start + secs])
    base = start + secs
  }
  const rendered = await ctx.startRendering()
  fs.mkdirSync(out, { recursive: true })
  const file = path.join(out, 'bed_trackside' + (tag ? '.' + tag : ''))
  const L = rendered.getChannelData(0), R = rendered.getChannelData(1)
  writeWav(file + '.wav', [L, R])
  let peak = 0, sum = 0, clipped = 0
  for (const ch of [L, R]) for (let i = 0; i < ch.length; i++) { const v = Math.abs(ch[i]); peak = Math.max(peak, v); sum += v * v; if (v >= 0.999) clipped++ }
  const db = (x: number) => (20 * Math.log10(Math.max(1e-9, x))).toFixed(1)
  console.log(`peak ${db(peak)} dB · rms ${db(Math.sqrt(sum / (L.length * 2)))} dB · clipped ${clipped}`)
  for (const [tier, a, z] of marks) {
    let q = 0, k = 0
    for (const ch of [L, R]) for (let i = Math.floor(a * SR); i < Math.min(ch.length, z * SR); i++) { q += ch[i] * ch[i]; k++ }
    console.log(`  tier ${tier}: rms ${db(Math.sqrt(q / Math.max(1, k)))} dB`)
  }
  try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file + '.wav', '-b:a', '128k', file + '.mp3']) } catch { console.log('(no ffmpeg: wav only)') }
  console.log('→', file + '.wav')
}

void main()
