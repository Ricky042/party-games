// The audio engine: one AudioContext for the whole app, made on the first tap (a phone allows sound only after one).
// Cues go through a throttle, a voice cap, the mute and the volume, a shared room (reverb and echo), a limiter, and
// nothing plays while the page is hidden. Ambience beds run on their own bus and volume.

import { getAudioSettings, subscribeAudioSettings } from './settings'
import { haptic } from './haptics'
import { Synth } from './synth'
import type { CueOpts, SoundPack } from './types'

const MAX_VOICES = 10
const DEFAULT_THROTTLE_MS = 40

let ctx: AudioContext | null = null
let master: GainNode | null = null
let room: GainNode | null = null
let ambBus: GainNode | null = null
let sceneBus: GainNode | null = null
let sceneSend: GainNode | null = null
let armed = false
const packs = new Map<string, SoundPack>()
const lastPlayed = new Map<string, number>()
const voices: number[] = []
const heard = new Set<(e: CueEvent) => void>()

export interface CueEvent { pack: string; cue: string; at: number; played: boolean }

type AudioSessionNav = Navigator & { audioSession?: { type: string } }

/** A stereo impulse that rings out like a stone hall: noise with an exponential fall and a darkening tail. */
export function impulse(c: BaseAudioContext, seconds = 2.4): AudioBuffer {
  const len = Math.floor(c.sampleRate * seconds)
  const buf = c.createBuffer(2, len, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < len; i++) {
      const t = i / len
      const k = 0.85 - t * 0.7
      lp += k * ((Math.random() * 2 - 1) - lp)
      d[i] = lp * Math.pow(1 - t, 2.6)
    }
  }
  return buf
}

/** The shared room (a stone-hall reverb and a soft echo). Exported so the offline renderer (tools/audio/ear) hears the same room. */
export function buildRoom(c: BaseAudioContext, into: AudioNode): GainNode {
  const input = c.createGain()
  try {
    const conv = c.createConvolver()
    conv.buffer = impulse(c)
    const wet = c.createGain()
    wet.gain.value = 0.9
    input.connect(conv).connect(wet).connect(into)
    // a soft echo that repeats a little darker each time
    const delay = c.createDelay(1)
    delay.delayTime.value = 0.31
    const fb = c.createGain()
    fb.gain.value = 0.28
    const tone = c.createBiquadFilter()
    tone.type = 'lowpass'
    tone.frequency.value = 2400
    const echo = c.createGain()
    echo.gain.value = 0.35
    input.connect(delay)
    delay.connect(tone).connect(fb).connect(delay)
    tone.connect(echo).connect(into)
  } catch { /* a phone without convolver: dry sound only */ }
  return input
}

function unlock() {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      ctx = new AC()
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -10
      limiter.ratio.value = 12
      master = ctx.createGain()
      master.connect(limiter)
      ambBus = ctx.createGain()
      ambBus.connect(limiter)
      limiter.connect(ctx.destination)
      room = buildRoom(ctx, master)
      sceneBus = ctx.createGain()
      sceneBus.connect(master)
      sceneSend = ctx.createGain()
      sceneSend.connect(room)
      applyVolumes()
      // iOS 17+: obey the silent switch and mix with the player's own music instead of stopping it.
      const nav = navigator as AudioSessionNav
      if (nav.audioSession) nav.audioSession.type = 'ambient'
      const c = ctx
      ctxWaiters.splice(0).forEach(fn => { try { fn(c) } catch { /* a loader's problem stays its own */ } })
    }
    if (ctx.state !== 'running') void ctx.resume()
  } catch { /* no sound on this phone */ }
}

const ctxWaiters: ((c: AudioContext) => void)[] = []
/** Run `fn` with the audio context once there is one (now, or on the first tap): the sampler starts downloads here. */
export function onAudioContext(fn: (c: AudioContext) => void) {
  if (ctx) fn(ctx)
  else ctxWaiters.push(fn)
}

function applyVolumes() {
  const s = getAudioSettings()
  if (master) master.gain.value = s.muted ? 0 : s.sfx
  if (ambBus) ambBus.gain.value = s.muted ? 0 : s.ambience
  syncBeds()
}

/** A slider at 0 is off, not just quiet: nothing is drawn or scheduled for that part. */
export function soundOff(): boolean {
  const s = getAudioSettings()
  return s.muted || s.sfx <= 0
}
export function ambienceOff(): boolean {
  const s = getAudioSettings()
  return s.muted || s.ambience <= 0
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
  subscribeAudioSettings(applyVolumes)
}

export function registerPack(pack: SoundPack) {
  packs.set(pack.id, pack)
}

export function hasPack(id: string) {
  return packs.has(id)
}

/** Games that have a pack of their own (packs/index.ts names them): they never borrow a shared sound, not even while their
 *  pack is still loading. No two games share a sound; only a game with no pack at all falls back to the shared one. */
const ownPacks = new Set<string>()
export function claimOwnPack(id: string) {
  ownPacks.add(id)
}

/** Watch every cue as it is asked for (the sound lab's live log). Returns the unsubscribe. */
export function onCue(fn: (e: CueEvent) => void) {
  heard.add(fn)
  return () => { heard.delete(fn) }
}

/** Whether a cue would make a sound right now (the context is running, not muted, volume above 0, page visible). */
export function canPlay(): boolean {
  return !!ctx && ctx.state === 'running' && !document.hidden && !soundOff()
}

/** Play `cue` from `packId`. Only a game with no pack of its own falls back to the shared pack. Returns true if it made a sound. */
export function playCue(packId: string, cue: string, opts: CueOpts = {}): boolean {
  const pack = packs.get(packId)
  const shared = packs.get('shared')
  const borrow = packId === 'shared' || (!pack && !ownPacks.has(packId))
  const owner = pack?.cues[cue] ? pack : borrow && shared?.cues[cue] ? shared : undefined
  const tell = (played: boolean) => { if (heard.size) heard.forEach(f => f({ pack: owner?.id ?? packId, cue, at: Date.now(), played })) }
  if (!owner) { tell(false); return false }
  // The haptic is separate from the sound: it still buzzes when sound is muted, as long as haptics are on.
  // a set's version of a cue (name@set) buzzes like the cue it stands for
  const h = owner.haptic?.[cue] ?? owner.haptic?.[cue.split('@')[0]]
  if (h && !document.hidden) haptic(h)
  if (!ctx || !master || !canPlay()) { tell(false); return false }
  // a category slider at 0 is off: nothing is drawn, and the cue takes no voice
  const mix = getAudioSettings()[owner.categories?.[cue] ?? 'play']
  if (mix <= 0) { tell(false); return false }

  const now = performance.now()
  const key = `${owner.id}:${cue}`
  if (now - (lastPlayed.get(key) ?? -1e9) < DEFAULT_THROTTLE_MS) { tell(false); return false }
  lastPlayed.set(key, now)
  while (voices.length && voices[0] < now) voices.shift()
  if (voices.length >= MAX_VOICES) { tell(false); return false }
  voices.push(now + 500)

  const trim = (owner.trim?.[cue] ?? 1) * mix
  const scene = !!owner.scenes?.includes(cue) && !!sceneBus && !!sceneSend
  if (scene) { sceneBus!.gain.cancelScheduledValues(ctx.currentTime); sceneBus!.gain.setValueAtTime(1, ctx.currentTime); sceneSend!.gain.cancelScheduledValues(ctx.currentTime); sceneSend!.gain.setValueAtTime(1, ctx.currentTime) }
  try {
    owner.cues[cue](new Synth(ctx, scene ? sceneBus! : master, (opts.gain ?? 1) * trim, opts.pitch ?? 0, scene ? sceneSend! : room ?? undefined, owner.space ?? 0.25), opts)
  } catch { /* a bad cue never breaks the game */ }
  tell(true)
  return true
}

/** Fade out whatever scene is playing (a cinematic's score) over `sec`: the screen calls this as the scene starts to leave. */
export function fadeScene(sec = 0.4) {
  if (!ctx || !sceneBus || !sceneSend) return
  const t = ctx.currentTime
  for (const g of [sceneBus, sceneSend]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + sec) }
}

const beds = new Map<string, () => void>()
/** Beds a screen has asked for. A bed only runs while the ambience is on: at 0 (or muted) it is stopped, so it schedules
 *  nothing, and it starts again from the top when the slider comes back up. */
const wanted = new Map<string, { packId: string; name: string }>()

function runBed(key: string, packId: string, name: string): boolean {
  const fn = packs.get(packId)?.ambience?.[name]
  if (!fn || beds.has(key) || !ctx || !ambBus || ctx.state !== 'running' || ambienceOff()) return false
  try {
    const stop = fn(new Synth(ctx, ambBus, 1, 0, room ?? undefined, packs.get(packId)?.space ?? 0.25))
    beds.set(key, stop)
    return true
  } catch { return false }
}

function haltBed(key: string) {
  const stop = beds.get(key)
  if (!stop) return
  beds.delete(key)
  try { stop() } catch { /* already stopped */ }
}

/** Stop every bed while the ambience is off; start the wanted ones again once it is back on. */
function syncBeds() {
  if (ambienceOff()) { for (const key of [...beds.keys()]) haltBed(key); return }
  for (const [key, b] of wanted) runBed(key, b.packId, b.name)
}

/** Start a looping bed (once); it plays on the ambience volume until `stopAmbience`. With the ambience at 0 (or muted)
 *  it waits, silent and unscheduled, and starts when the slider comes up. */
export function startAmbience(packId: string, name: string): boolean {
  const key = `${packId}:${name}`
  if (!packs.get(packId)?.ambience?.[name]) return false
  wanted.set(key, { packId, name })
  return runBed(key, packId, name)
}

export function stopAmbience(packId: string, name: string) {
  const key = `${packId}:${name}`
  wanted.delete(key)
  haltBed(key)
}

/** Whether a bed is on (asked for; it makes no sound while the ambience is at 0). */
export function ambienceOn(packId: string, name: string) {
  return wanted.has(`${packId}:${name}`)
}

/** Whether a bed is actually running (drawing sound) right now. */
export function ambienceRunning(packId: string, name: string) {
  return beds.has(`${packId}:${name}`)
}

/** Whether the audio context is running (an ambience bed needs it: the first tap starts it). */
export function audioRunning() {
  return !!ctx && ctx.state === 'running'
}

/** Whether `packId`'s pack has `cue` (a game's own variant of a sound is tried before the plain one). */
export function hasCue(packId: string, cue: string) {
  return !!packs.get(packId)?.cues[cue]
}

/** Test hook. */
export function resetEngineForTest() {
  ctx = null
  master = null
  room = null
  ambBus = null
  sceneBus = null
  sceneSend = null
  armed = false
  packs.clear()
  lastPlayed.clear()
  voices.length = 0
  beds.clear()
  wanted.clear()
  heard.clear()
  ctxWaiters.length = 0
}

/** Test hook: put a stand-in context in, so cues can run without a browser. */
export function setEngineForTest(fake: AudioContext, out: GainNode, amb?: GainNode) {
  ctx = fake
  master = out
  if (amb) { ambBus = amb; subscribeAudioSettings(applyVolumes) }
}
