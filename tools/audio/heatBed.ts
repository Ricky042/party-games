// The ear for Heat's trackside bed: renders the crowd across the valley offline, with the real room and limiter, through the
// race's moods in turn: racing, the final lap (louder and busier, opening with a cheer and the PA), and the flag. The live bed
// books its events on a 400 ms tick, which an offline render has none of, so each stretch is planned whole (planStretch, the
// same plan the live bed follows) and its murmur level written as automation.
//
//   npx tsx tools/audio/heatBed.ts [--race 75] [--final 50] [--end 14] [--level 0.4] [--seed 5] [--tag x]
//
// Output: A:/claude-work/ear/heatBed/bed_trackside[.tag].wav and .mp3, and loudness and clipping.

import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { OfflineAudioContext } from 'node-web-audio-api'
import { Synth } from '../../src/audio/synth'
import { buildRoom } from '../../src/audio/engine'
import { setSampleFetcher } from '../../src/audio/sampler'
import { HEAT } from '../../src/audio/packs/heatKit'
import { REST_LEVEL, TIERS, planStretch, playEvent, seeded } from '../../src/audio/packs/heatBed'
import type { RaceTier } from '../../src/audio/derive/heatCues'

const SR = 44100
const args = process.argv.slice(2)
const opt = (k: string, d: string) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1] }
const parts: [RaceTier, number][] = [[1, Number(opt('--race', '75'))], [2, Number(opt('--final', '50'))], [3, Number(opt('--end', '14'))]]
const seconds = parts.reduce((t, [, s]) => t + s, 0)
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

  // the murmur, as the live bed builds it
  const murmur = ctx.createGain()
  murmur.gain.value = 0
  murmur.connect(lp)
  const ms = new Synth(c, murmur as unknown as AudioNode, 1, 0, room, 0.35)
  ms.loopNoise({ filter: 'lowpass', freq: 450, gain: 0.06, pan: -0.4, lfo: { rate: 0.05, depth: 0.4 } })
  ms.loopNoise({ filter: 'bandpass', freq: 900, q: 1, gain: 0.05, pan: 0.1, lfo: { rate: 0.07, depth: 0.5 } })
  ms.loopNoise({ filter: 'bandpass', freq: 2200, q: 1.5, gain: 0.012, pan: 0.5, lfo: { rate: 0.11, depth: 0.6 } })

  const rng = seeded(Number(opt('--seed', '5')))
  let base = 0
  const g = murmur.gain
  for (const [tier, secs] of parts) {
    const plan = planStretch(tier, rng, secs, true)
    let playing = true
    g.linearRampToValueAtTime(TIERS[tier].crowd, base + 1.2)
    for (const e of plan) {
      const at = base + e.at
      if (e.k === 'rest' || e.k === 'play') {
        playing = e.k === 'play'
        g.setValueAtTime(g.value, at); g.linearRampToValueAtTime(TIERS[tier].crowd * (playing ? 1 : REST_LEVEL), at + 1.2)
        continue
      }
      playEvent(s, e, at, rng)
    }
    console.log(`${base.toFixed(0)}s tier ${tier}: ${plan.filter(e => e.k !== 'rest' && e.k !== 'play').map(e => e.k).join(' ')}`)
    base += secs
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
  try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file + '.wav', '-b:a', '128k', file + '.mp3']) } catch { console.log('(no ffmpeg: wav only)') }
  console.log('→', file + '.wav')
}

void main()
