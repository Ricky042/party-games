// Tend's one sound helper (modelled on dc/sound.ts). Nothing here throws: sound is never worth a broken screen.
// Sound waits for the first tap; nothing plays on first render or reload (tendAuto's start-up gate).

import { useSyncExternalStore } from 'react'
import { cue } from '../../audio/useSound'
import { onAudioContext } from '../../audio/engine'
import { TEND } from '../../audio/packs/tendMusic'
import type { CueOpts } from '../../audio/types'

let mountedAt = 0
let mounts = 0
let fired = 0
const autoKeys = new Set<string>()

// the engine's cue, replaceable by tests
let play: typeof cue = cue
export const setTendPlayer = (fn: typeof cue | null) => { play = fn ?? cue }

/** How many cues tendCue has played so far: the tap listener compares it before and after a click. */
export const tendCuesFired = () => fired

/** Play a Tend cue and note that a cue fired, so the click's default tap is dropped. */
export function tendCue(name: string, opts?: CueOpts) {
  fired++
  try { return play('tend', name, opts) } catch { return undefined }
}

/** TendAudio calls this on mount: tendAuto stays quiet for the first moments. The key set clears when the last one unmounts. */
export function markTendMounted() {
  if (mounts++ === 0) { mountedAt = Date.now(); autoKeys.clear() }
  return () => { if (--mounts <= 0) { mounts = 0; mountedAt = 0; autoKeys.clear(); lobbySeen.clear() } }
}

/** A new game in the same room (Play again) keeps its room code and start time, so every once-per-key sound starts over. */
export const resetTendKeys = () => { autoKeys.clear() }

export const tendReady = () => mountedAt > 0 && Date.now() - mountedAt >= 1200

/** A sound a screen plays as it appears: dropped in the first 1200 ms after mount (a reload), and once per `key`. */
export function tendAuto(name: string, key: string, opts?: CueOpts) {
  if (!tendReady() || autoKeys.has(key)) return false
  autoKeys.add(key)
  tendCue(name, opts)
  return true
}

/** Rooms whose lobby this phone watched (the opening plays only for a phone that was there). */
export const lobbySeen = new Set<string>()

/** Fetch the recorded instruments the music needs (the hang drum and aria first, then the piano), once sound is unlocked. */
export function wantTendBank() {
  try {
    onAudioContext(ctx => { void TEND.load(ctx, ['hang', 'aria']).then(() => TEND.load(ctx, ['piano'])).catch(() => {}) })
  } catch { /* no audio */ }
}

// ── music preference ─────────────────────────────────────────────────────────
export const TEND_MUSIC_KEY = 'pg-tend-music'
export type TendMusicPref = 'on' | 'off' | null

export function getTendMusicPref(): TendMusicPref {
  try {
    const v = localStorage.getItem(TEND_MUSIC_KEY)
    return v === 'on' || v === 'off' ? v : null
  } catch { return null }
}

const listeners = new Set<() => void>()
export function setTendMusicPref(v: 'on' | 'off') {
  try { localStorage.setItem(TEND_MUSIC_KEY, v) } catch { /* private window */ }
  memo = v
  listeners.forEach(l => l())
}
// storage can be unavailable, so the last value set is kept too
let memo: TendMusicPref | undefined
const snapshot = (): TendMusicPref => {
  const s = getTendMusicPref()
  return s ?? (memo === undefined ? null : memo)
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  window.addEventListener('storage', l)
  return () => { listeners.delete(l); window.removeEventListener('storage', l) }
}

/** The stored music preference ('on' | 'off' | null for never chosen), live. */
export function useTendMusicPref(): TendMusicPref {
  return useSyncExternalStore(subscribe, snapshot, () => null)
}

/** The host (and solo test) hear the music unless they turned it off; everyone else only if they turned it on. */
export const tendMusicOn = (pref: TendMusicPref, isHostOrSolo: boolean) => isHostOrSolo ? pref !== 'off' : pref === 'on'
