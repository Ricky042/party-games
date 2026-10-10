import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { C, T } from './design/tokens'

// The app is installed on phones and stays open for hours, and a service worker only looks for a new
// version when the page loads. So an open app kept playing an old build until it had been closed and
// opened a couple of times. Here the app asks for the new version itself: when it comes to the front,
// and every few minutes while open. When one has downloaded, UpdateNotice says so and reloads into it.
// A reload mid-game is safe: the room and seat are remembered (see "Rooms" in HANDOFF.md).

const CHECK_EVERY_MS = 5 * 60 * 1000
/** How long the notice is shown before the reload, so it reads as an update and not a crash. */
const NOTICE_MS = 2500
/** If the new version hasn't taken over by then, reload anyway. */
const GIVE_UP_MS = 6000

let updateReady = false
const listeners = new Set<() => void>()

const applyUpdate = registerSW({
  immediate: true,
  onNeedRefresh() {
    updateReady = true
    listeners.forEach(l => l())
  },
  onRegisteredSW(_url, registration) {
    if (!registration) return
    const check = () => { if (navigator.onLine) registration.update().catch(() => { /* offline or mid-deploy: next time */ }) }
    window.setInterval(check, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
    window.addEventListener('online', check)
  },
})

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
    const go = window.setTimeout(() => { applyUpdate(true).catch(() => window.location.reload()) }, NOTICE_MS)
    const giveUp = window.setTimeout(() => window.location.reload(), NOTICE_MS + GIVE_UP_MS)
    return () => { window.clearTimeout(go); window.clearTimeout(giveUp) }
  }, [ready])
  if (!ready) return null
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
