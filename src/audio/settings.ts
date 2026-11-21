// Sound and haptics settings: one set per phone, kept in localStorage, read with useAudioSettings().

import { useSyncExternalStore } from 'react'
import { DEFAULT_AUDIO_SETTINGS, type AudioSettings } from './types'

const KEY = 'pg-audio'
const clamp01 = (n: unknown, fallback: number) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback)

/** Turn whatever was stored into valid settings (anything missing or wrong falls back to the default). */
export function parseSettings(raw: string | null): AudioSettings {
  const d = DEFAULT_AUDIO_SETTINGS
  if (!raw) return d
  try {
    const o = JSON.parse(raw) as Partial<AudioSettings> | null
    if (!o || typeof o !== 'object') return d
    return {
      muted: typeof o.muted === 'boolean' ? o.muted : d.muted,
      sfx: clamp01(o.sfx, d.sfx),
      ambience: clamp01(o.ambience, d.ambience),
      ui: clamp01(o.ui, d.ui),
      play: clamp01(o.play, d.play),
      score: clamp01(o.score, d.score),
      haptics: typeof o.haptics === 'boolean' ? o.haptics : d.haptics,
    }
  } catch {
    return d
  }
}

let current: AudioSettings = DEFAULT_AUDIO_SETTINGS
let loaded = false
const listeners = new Set<() => void>()

function load() {
  if (loaded) return
  loaded = true
  try {
    current = parseSettings(typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY))
  } catch { /* storage blocked: defaults */ }
}

export function getAudioSettings(): AudioSettings {
  load()
  return current
}

export function setAudioSettings(patch: Partial<AudioSettings>) {
  load()
  current = parseSettings(JSON.stringify({ ...current, ...patch }))
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* not saved */ }
  listeners.forEach(l => l())
}

/** Run `l` whenever the settings change (the engine applies the volumes). */
export function subscribeAudioSettings(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

export function useAudioSettings(): AudioSettings {
  return useSyncExternalStore(subscribe, getAudioSettings, getAudioSettings)
}

/** Test hook: forget what was loaded. */
export function resetAudioSettingsForTest() {
  loaded = false
  current = DEFAULT_AUDIO_SETTINGS
  listeners.clear()
}
