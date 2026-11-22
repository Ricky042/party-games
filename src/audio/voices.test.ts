import { describe, expect, it } from 'vitest'
import { Synth } from './synth'
import { CHORD_VOICES, VOICES } from './voices'

const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} })
const node = (): Record<string, unknown> => ({ connect: (x: unknown) => x, start() {}, stop() {}, setPeriodicWave() {}, gain: param(), frequency: param(), Q: { value: 0 }, detune: param(), pan: { value: 0 }, delayTime: param() })
const ctx = { currentTime: 0, sampleRate: 8000, createOscillator: node, createGain: node, createBiquadFilter: node, createStereoPanner: node, createDelay: node, createPeriodicWave: () => ({}) } as unknown as BaseAudioContext
const synth = (pitch = 0) => { const out = node() as unknown as AudioNode; return new Synth(ctx, out, 1, pitch, out, 0.25) }

describe('the synthesized voices', () => {
  it('every voice and chord voice runs on a stand-in context, short or long, at any pitch shift', () => {
    const failed: string[] = []
    for (const [name, fn] of Object.entries(VOICES)) {
      try { fn(synth(), 196, {}); fn(synth(3), 392, { dur: 3, at: 0.5, gain: 0.05, pan: -0.4 }) } catch (e) { failed.push(name + ': ' + String(e)) }
    }
    for (const [name, fn] of Object.entries(CHORD_VOICES)) {
      try { fn(synth(), [196, 246.94, 293.66], {}); fn(synth(-2), [98], { dur: 0.1 }) } catch (e) { failed.push(name + ': ' + String(e)) }
    }
    expect(failed).toEqual([])
  })
  it('the ADSR ends when the note plus its release ends, and never before the attack and decay', () => {
    const s = synth()
    expect(s.adsr(param() as unknown as AudioParam, 1, 0.2, { a: 0.1, d: 0.2, s: 0.8, r: 0.5 }, 2)).toBeCloseTo(3.5)
    expect(s.adsr(param() as unknown as AudioParam, 0, 0.2, { a: 0.1, d: 0.2, s: 0.8, r: 0.5 }, 0.05)).toBeCloseTo(0.8)
  })
})
