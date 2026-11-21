// The audio engine: one AudioContext for the whole app, made on the first tap (a phone allows sound only after one).
// Cues go through a throttle, a voice cap, the mute and the volume, a limiter, and nothing plays while the page is hidden.

import { getAudioSettings } from './settings'
import { haptic } from './haptics'
import { Synth } from './synth'
import type { CueOpts, SoundPack } from './types'

const MAX_VOICES = 8
const DEFAULT_THROTTLE_MS = 80

let ctx: AudioContext | null = null
let master: GainNode | null = null
let limiter: DynamicsCompressorNode | null = null
let armed = false
const packs = new Map<string, SoundPack>()
const lastPlayed = new Map<string, number>()
const voices: number[] = []

type AudioSessionNav = Navigator & { audioSession?: { type: string } }

function unlock() {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      ctx = new AC()
      limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -10
      limiter.ratio.value = 12
      master = ctx.createGain()
      master.connect(limiter)
      limiter.connect(ctx.destination)
      // iOS 17+: obey the silent switch and mix with the player's own music instead of stopping it.
      const nav = navigator as AudioSessionNav
      if (nav.audioSession) nav.audioSession.type = 'ambient'
    }
    if (ctx.state !== 'running') void ctx.resume()
  } catch { /* no sound on this phone */ }
}

/** Listen for the taps that let sound play. Safe to call many times. */
export function armAudio() {
  if (armed || typeof window === 'undefined') return
  armed = true
  for (const ev of ['pointerdown', 'touchend', 'keydown'] as const) window.addEventListener(ev, unlock, { passive: true })
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return
    if (document.hidden) void ctx.suspend().catch(() => {})
    else void ctx.resume().catch(() => {})
  })
}

export function registerPack(pack: SoundPack) {
  packs.set(pack.id, pack)
}

export function hasPack(id: string) {
  return packs.has(id)
}

/** Whether a cue would make a sound right now (the context is running, not muted, page visible). */
export function canPlay(): boolean {
  return !!ctx && ctx.state === 'running' && !document.hidden && !getAudioSettings().muted
}

/** Play `cue` from `packId` (falling back to the shared pack). Returns true if it made a sound. */
export function playCue(packId: string, cue: string, opts: CueOpts = {}): boolean {
  const pack = packs.get(packId)
  const shared = packs.get('shared')
  const owner = pack?.cues[cue] ? pack : shared?.cues[cue] ? shared : undefined
  if (!owner) return false
  const settings = getAudioSettings()
  // The haptic is separate from the sound: it still buzzes when sound is muted, as long as haptics are on.
  const h = owner.haptic?.[cue]
  if (h && !document.hidden) haptic(h)
  if (!ctx || !master || !canPlay()) return false

  const now = performance.now()
  const key = `${owner.id}:${cue}`
  if (now - (lastPlayed.get(key) ?? -1e9) < DEFAULT_THROTTLE_MS) return false
  lastPlayed.set(key, now)
  while (voices.length && voices[0] < now) voices.shift()
  if (voices.length >= MAX_VOICES) return false
  voices.push(now + 600)

  master.gain.value = settings.sfx
  try {
    owner.cues[cue](new Synth(ctx, master, opts.gain ?? 1, opts.pitch ?? 0), opts)
  } catch { /* a bad cue never breaks the game */ }
  return true
}

/** Test hook. */
export function resetEngineForTest() {
  ctx = null
  master = null
  limiter = null
  armed = false
  packs.clear()
  lastPlayed.clear()
  voices.length = 0
}

/** Test hook: put a stand-in context in, so cues can run without a browser. */
export function setEngineForTest(fake: AudioContext, out: GainNode) {
  ctx = fake
  master = out
}
