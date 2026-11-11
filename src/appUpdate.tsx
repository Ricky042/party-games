import { useCallback, useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { C, T } from './design/tokens'
import { Toast } from './design/components'

// The app is installed on phones and stays open for hours, and a service worker only looks for a new
// version when the page loads. So an open app kept playing an old build until it had been closed and
// opened a couple of times. Here the app asks for the new version itself: when it comes to the front,
// and every few minutes while open. When one has downloaded, UpdateNotice says so and reloads into it.
// A reload mid-game is safe: the room and seat are remembered (see docs/rooms.md).
// After the reload a toast confirms it with the new build number, so an update can be seen to have worked, and one
// line on what came in (__BUILD_NOTE__: the commit's first line, vite.config.ts).

const CHECK_EVERY_MS = 5 * 60 * 1000
/** How long the notice is shown before the reload, so it reads as an update and not a crash. */
const NOTICE_MS = 2500
/** If the new version hasn't taken over by then, reload anyway. */
const GIVE_UP_MS = 6000
/** How long the "Updated" toast stays after the reload. */
const UPDATED_MS = 5000

// The build this tab was on when it reloaded for an update (sessionStorage survives the reload).
const UPDATED_FROM_KEY = 'pg-updated-from'

function markUpdating() {
  try { sessionStorage.setItem(UPDATED_FROM_KEY, __BUILD_HASH__) } catch { /* no toast afterwards, that's all */ }
}

/** True once, on the first load after an update that really changed the build. */
function takeJustUpdated(): boolean {
  try {
    const from = sessionStorage.getItem(UPDATED_FROM_KEY)
    sessionStorage.removeItem(UPDATED_FROM_KEY)
    return !!from && from !== __BUILD_HASH__
  } catch { return false }
}
const justUpdated = takeJustUpdated()

let updateReady = false
const listeners = new Set<() => void>()

// The launch check. An installed app opens at once from the cached (old) build and only learns of a new one
// after it has downloaded, which can take ~20s, and people tap around in a build about to be replaced. So on
// a launch (not the first install, not right after an update, not offline) a loading screen covers the app
// while it asks for the new version. Nothing new: it lifts in under a second, never later than CHECK_CAP_MS.
// A new version found: it stays while that downloads (at most DOWNLOAD_CAP_MS), then the app reloads into it.
const CHECK_CAP_MS = 4000
const DOWNLOAD_CAP_MS = 25000
type Gate = 'off' | 'checking' | 'updating' | 'done'
let gate: Gate = (!import.meta.env.DEV && !justUpdated && typeof navigator !== 'undefined' && navigator.onLine
  && 'serviceWorker' in navigator && !!navigator.serviceWorker.controller) ? 'checking' : 'off'
const gateWasShown = gate !== 'off'
let gateTimer = 0
const gateListeners = new Set<() => void>()
function setGate(next: Gate, capMs = 0) {
  if (gate === 'off' || gate === 'done') return
  gate = next
  window.clearTimeout(gateTimer)
  if (capMs) gateTimer = window.setTimeout(() => setGate('done'), capMs)
  gateListeners.forEach(l => l())
}
if (gate === 'checking') gateTimer = window.setTimeout(() => setGate('done'), CHECK_CAP_MS)

const applyUpdate = registerSW({
  immediate: true,
  onNeedRefresh() {
    updateReady = true
    listeners.forEach(l => l())
  },
  onRegisteredSW(_url, registration) {
    if (!registration) { setGate('done'); return }
    if (gate === 'checking') {
      registration.addEventListener('updatefound', () => setGate('updating', DOWNLOAD_CAP_MS))
      registration.update()
        .then(() => { if (gate === 'checking' && !registration.installing && !registration.waiting) setGate('done') })
        .catch(() => setGate('done'))
    }
    const check = () => { if (navigator.onLine) registration.update().catch(() => { /* offline or mid-deploy: next time */ }) }
    window.setInterval(check, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
    window.addEventListener('online', check)
  },
})

/**
 * The launch loading screen. The browser doesn't report how far a service worker's download has got, so the bar
 * is an estimate: it eases towards 90% while the check or download runs, and fills to 100% when it's done.
 */
function LaunchScreen({ ready }: { ready: boolean }) {
  const [phase, setPhase] = useState<Gate>(gate)
  const [pct, setPct] = useState(0)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    const on = () => setPhase(gate)
    gateListeners.add(on)
    on()
    return () => { gateListeners.delete(on) }
  }, [])
  const finished = phase === 'done' || ready
  useEffect(() => {
    if (finished) {
      setPct(100)
      if (ready) return // the app reloads into the new version from here
      const t = window.setTimeout(() => setGone(true), 350)
      return () => window.clearTimeout(t)
    }
    const speed = phase === 'updating' ? 0.03 : 0.08
    const t = window.setInterval(() => setPct(p => p + (90 - p) * speed), 100)
    return () => window.clearInterval(t)
  }, [finished, ready, phase])
  if (phase === 'off' || gone) return null
  const text = finished && ready ? 'Opening the new version' : phase === 'updating' ? 'Downloading the latest version' : 'Checking for updates'
  return (
    <div role="alertdialog" aria-live="polite" aria-label={text}
      style={{ position: 'fixed', inset: 0, zIndex: 101, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 32, background: C.house, opacity: finished && !ready ? 0 : 1, transition: 'opacity 300ms ease .05s', pointerEvents: finished && !ready ? 'none' : 'auto' }}>
      <p style={{ ...T.lead, color: C.chalk, margin: 0, textAlign: 'center' }}>{text}</p>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}
        style={{ width: '100%', maxWidth: 260, height: 8, borderRadius: 4, marginTop: 18, background: 'rgba(243,240,231,.14)', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', borderRadius: 4, background: C.highlighter, transition: 'width 150ms linear' }} />
      </div>
      <p style={{ ...T.small, color: C.smoke, margin: '10px 0 0', fontVariantNumeric: 'tabular-nums' }}>{Math.round(pct)}%</p>
    </div>
  )
}

/** "Your game is out of date": shown over everything for a moment, then the app reloads into the new version. */
export function UpdateNotice() {
  const [ready, setReady] = useState(updateReady)
  useEffect(() => {
    const on = () => setReady(true)
    listeners.add(on)
    if (updateReady) on()
    return () => { listeners.delete(on) }
  }, [])
  useEffect(() => {
    if (!ready) return
    const wait = gateWasShown && gate !== 'done' ? 400 : NOTICE_MS // the launch screen already said so
    const go = window.setTimeout(() => { markUpdating(); applyUpdate(true).catch(() => window.location.reload()) }, wait)
    const giveUp = window.setTimeout(() => window.location.reload(), wait + GIVE_UP_MS)
    return () => { window.clearTimeout(go); window.clearTimeout(giveUp) }
  }, [ready])
  const [updated, setUpdated] = useState(justUpdated)
  const clearUpdated = useCallback(() => setUpdated(false), [])
  if (gateWasShown && !(ready && gate === 'done')) return <LaunchScreen ready={ready} />
  if (!ready) {
    if (!updated) return null
    return (
      <div style={{ position: 'fixed', top: 'calc(56px + var(--pg-safe-top, env(safe-area-inset-top, 0px)))', left: 0, right: 0, zIndex: 100, display: 'flex', justifyContent: 'center', padding: '0 12px', pointerEvents: 'none' }}>
        <Toast icon="check" message={`Updated to build ${__BUILD_HASH__}`} detail={__BUILD_NOTE__ || undefined} onDone={clearUpdated} duration={UPDATED_MS} />
      </div>
    )
  }
  return (
    <div role="alertdialog" aria-live="assertive" aria-label="Updating the game"
      style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'rgba(10,8,6,.7)' }}>
      <div style={{ width: '100%', maxWidth: 320, boxSizing: 'border-box', padding: 20, borderRadius: 14, background: 'var(--pg-raised)', boxShadow: '0 8px 10px rgba(10,8,6,.55)', textAlign: 'center' }}>
        <p style={{ ...T.lead, color: C.chalk, margin: 0 }}>Your game is out of date</p>
        <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>Updating to the latest version. You’ll be back where you were in a moment.</p>
      </div>
    </div>
  )
}
