// Heat's one sound helper (Home's tap pattern and Tend's mount gate). Screens play a moment with heatCue(name); every
// other tap plays the nearest button's `data-sfx`, else 'tap'. A tap whose handler already played a moment (a gear, a
// card, Lock in) stays quiet: a capture listener opens each click, React's handlers run, and a bubble listener on the
// document plays the tap only if nothing claimed the click. Sounds a screen plays as it appears go through heatAuto: once
// per key, and never in the first 1200 ms after mount (a reload). Nothing here throws: sound is never worth a broken
// screen. The pack is audio/packs/heat.ts; the cue names are audio/derive/heatCues.ts. docs/audio.md, docs/games/heat.md

import { useEffect, useSyncExternalStore } from 'react'
import { cue } from '../../audio/useSound'
import { onAudioContext } from '../../audio/engine'
import { sfxCueFor } from '../../audio/tapSfx'
import type { CueOpts } from '../../audio/types'
import { HEAT_CUES, type FxCue, type HeatCue } from '../../audio/derive/heatCues'

const NAMES = new Set<string>(HEAT_CUES)
let claimed = false
let fired = 0

// the engine's cue, replaceable by tests
let play: typeof cue = cue
export const setHeatPlayer = (fn: typeof cue | null) => { play = fn ?? cue }
export const heatCuesFired = () => fired

/** Play one of Heat's sounds (and keep this click's generic tap quiet). */
export function heatCue(name: HeatCue, opts?: CueOpts) {
  claimed = true
  fired++
  try { return play('heat', name, opts) } catch { return undefined }
}

export const openClick = () => { claimed = false }
export const closeClick = (e: { target: EventTarget | null }) => {
  if (claimed) { claimed = false; return }
  const name = sfxCueFor(e.target as Element | null)
  if (name && NAMES.has(name)) { try { play('heat', name) } catch { /* no audio */ } }
}

let taps = 0
/** The document's tap pair, while a Heat screen is up (mount-counted; Home's own pair is not mounted then). */
export function useHeatTaps() {
  useEffect(() => {
    claimed = false
    if (taps++ === 0) {
      document.addEventListener('click', openClick, true)
      document.addEventListener('click', closeClick, false)
    }
    return () => {
      if (--taps === 0) {
        document.removeEventListener('click', openClick, true)
        document.removeEventListener('click', closeClick, false)
      }
    }
  }, [])
}

// ── the mount gate ──
let mountedAt = 0
let mounts = 0
const autoKeys = new Set<string>()

export function markHeatMounted() {
  if (mounts++ === 0) { mountedAt = Date.now(); autoKeys.clear() }
  return () => { if (--mounts <= 0) { mounts = 0; mountedAt = 0; autoKeys.clear(); lobbySeen.clear(); sawRace.clear() } }
}
/** A new race in the same room (Race again, back to the lobby): every once-per-key sound starts over. */
export const resetHeatKeys = () => { autoKeys.clear() }
export const heatReady = () => mountedAt > 0 && Date.now() - mountedAt >= 1200

/** A sound a screen plays as it appears: dropped in the first 1200 ms after mount (a reload), and once per `key`. */
export function heatAuto(name: HeatCue, key: string, opts?: CueOpts) {
  if (!heatReady() || autoKeys.has(key)) return false
  autoKeys.add(key)
  heatCue(name, opts)
  return true
}

/** Rooms whose lobby this phone watched (the start lights play only for a phone that was there). */
export const lobbySeen = new Set<string>()
/** Rooms whose race this phone watched (the podium's music plays only then, never on a reload into the results). */
export const sawRace = new Set<string>()

/** Fetch the recorded instruments: the kit, the guitar and the brass first, then the rest. */
export function wantHeatBank() {
  try {
    onAudioContext(() => { void import('../../audio/packs/heat').then(m => m.wantHeat()).catch(() => {}) })
  } catch { /* no audio */ }
}

/** Play a replay event's sounds (fxCues) on the director's clock: the first now, the rest on timers. Returns the
 *  canceller, which the director calls when the event ends or is skipped, so a skipped reveal stops its ticks. */
export function playFxCues(list: FxCue[], speed: number): () => void {
  const timers: number[] = []
  for (const c of list) {
    const opts: CueOpts = {}
    if (c.gain !== undefined) opts.gain = c.gain
    if (c.pitch !== undefined) opts.pitch = c.pitch
    const go = () => { try { play('heat', c.cue, opts) } catch { /* no audio */ } }
    if (c.at <= 0) go()
    else timers.push(window.setTimeout(go, c.at / Math.max(0.05, speed)))
  }
  return () => timers.forEach(t => window.clearTimeout(t))
}

// ── who plays the race music (the key keeps its old name, crowd): the host's phone and solo test by default; anyone else can turn it on ──
export const HEAT_CROWD_KEY = 'pg-heat-crowd'
export type HeatCrowdPref = 'on' | 'off' | null

export function getHeatCrowdPref(): HeatCrowdPref {
  try {
    const v = localStorage.getItem(HEAT_CROWD_KEY)
    return v === 'on' || v === 'off' ? v : null
  } catch { return null }
}
const listeners = new Set<() => void>()
let memo: HeatCrowdPref | undefined
export function setHeatCrowdPref(v: 'on' | 'off') {
  try { localStorage.setItem(HEAT_CROWD_KEY, v) } catch { /* private window */ }
  memo = v
  listeners.forEach(l => l())
}
const snapshot = (): HeatCrowdPref => getHeatCrowdPref() ?? (memo === undefined ? null : memo)
const subscribe = (l: () => void) => {
  listeners.add(l)
  window.addEventListener('storage', l)
  return () => { listeners.delete(l); window.removeEventListener('storage', l) }
}
export const useHeatCrowdPref = (): HeatCrowdPref => useSyncExternalStore(subscribe, snapshot, () => null)
export const heatCrowdOn = (pref: HeatCrowdPref, isHostOrSolo: boolean) => (isHostOrSolo ? pref !== 'off' : pref === 'on')
