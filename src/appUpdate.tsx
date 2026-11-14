import { useCallback, useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { C, T, CINZEL_T, CLOCKTOWER } from './design/tokens'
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
const CHECK_CAP_MS = 8000
const DOWNLOAD_CAP_MS = 60000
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
        .then(() => {
          if (gate !== 'checking') return
          // A worker already downloading or waiting means a new version is on its way: keep the screen up for it.
          if (registration.installing || registration.waiting) setGate('updating', DOWNLOAD_CAP_MS)
          else setGate('done')
        })
        .catch(() => setGate('done'))
    }
    const check = () => { if (navigator.onLine) registration.update().catch(() => { /* offline or mid-deploy: next time */ }) }
    window.setInterval(check, CHECK_EVERY_MS)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
    window.addEventListener('online', check)
  },
})

// A fixed scatter of stars (no randomness, so it doesn't jump between renders).
const STARS = Array.from({ length: 60 }, (_, i) => ({
  x: (i * 37 + 11) % 100, y: (i * 53 + 7) % 100, r: i % 7 === 0 ? 3 : 2, d: (i % 9) * 0.45, t: 2.4 + (i % 5) * 0.7,
}))
  .filter(s => !(s.x > 12 && s.x < 88 && s.y > 18 && s.y < 84)) // none over the clock or the text
const LAUNCH_CSS = `
.pg-launch-star{position:absolute;border-radius:50%;background:#F3F0E7;opacity:.15;animation:pg-launch-twinkle 3s ease-in-out infinite}
.pg-launch-glow{position:absolute;inset:-36px;border-radius:50%;background:radial-gradient(circle,rgba(234,204,122,.22),rgba(234,204,122,0) 65%);animation:pg-launch-glow 3.6s ease-in-out infinite}
@keyframes pg-launch-twinkle{0%,100%{opacity:.12}50%{opacity:.85}}
@keyframes pg-launch-glow{0%,100%{opacity:.55;transform:scale(.96)}50%{opacity:1;transform:scale(1.04)}}
@media (prefers-reduced-motion: reduce){.pg-launch-star,.pg-launch-glow{animation:none}}
`

/**
 * The launch loading screen. The browser doesn't report how far a service worker's download has got, so the bar
 * is an estimate: it eases towards 90% while the check or download runs, and fills to 100% when it's done.
 */
export function LaunchScreen({ ready, preview }: { ready: boolean; preview?: boolean }) {
  const [phase, setPhase] = useState<Gate>(preview ? 'checking' : gate)
  const [pct, setPct] = useState(0)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (preview) return // the preview at /#/launch just loops the bar
    const on = () => setPhase(gate)
    gateListeners.add(on)
    on()
    return () => { gateListeners.delete(on) }
  }, [preview])
  const finished = phase === 'done' || ready
  useEffect(() => {
    if (finished) {
      setPct(100)
      if (ready) return // the app reloads into the new version from here
      const t = window.setTimeout(() => setGone(true), 350)
      return () => window.clearTimeout(t)
    }
    if (preview) { const t = window.setInterval(() => setPct(p => (p >= 99.5 ? 0 : p + (100 - p) * 0.04 + 0.4)), 100); return () => window.clearInterval(t) }
    const speed = phase === 'updating' ? 0.03 : 0.08
    const t = window.setInterval(() => setPct(p => p + (90 - p) * speed), 100)
    return () => window.clearInterval(t)
  }, [finished, ready, phase, preview])
  if (phase === 'off' || gone) return null
  const text = finished && ready ? 'Opening the new version' : phase === 'updating' ? 'Downloading the latest version' : 'Checking for updates'
  const fading = finished && !ready
  const shown = Math.round(pct)
  return (
    <div role="alertdialog" aria-live="polite" aria-label={text}
      style={{ position: 'fixed', inset: 0, zIndex: 101, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 32, boxSizing: 'border-box', overflow: 'hidden', background: CLOCKTOWER.SKY.night.css, opacity: fading ? 0 : 1, transition: 'opacity 300ms ease .05s', pointerEvents: fading ? 'none' : 'auto' }}>
      <style>{LAUNCH_CSS}</style>
      {STARS.map((s, i) => (
        <span key={i} className="pg-launch-star" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.r, height: s.r, animationDelay: `${s.d}s`, animationDuration: `${s.t}s` }} />
      ))}
      <div style={{ position: 'relative', width: 264, height: 264 }}>
        <div className="pg-launch-glow" />
        <svg viewBox="0 0 232 232" width="264" height="264" style={{ position: 'relative', display: 'block' }} aria-hidden="true">
          <circle cx="116" cy="116" r="108" fill="rgba(10,6,20,.55)" stroke={CLOCKTOWER.brassHair} strokeWidth="1.5" />
          <circle cx="116" cy="116" r="100" fill="none" stroke="rgba(194,163,94,.16)" strokeWidth="6" />
          <circle cx="116" cy="116" r="100" fill="none" stroke={CLOCKTOWER.gold} strokeWidth="6" strokeLinecap="round" pathLength={100}
            strokeDasharray={`${Math.max(pct, 0.01)} 100`} transform="rotate(-90 116 116)" style={{ transition: 'stroke-dasharray 150ms linear', filter: 'drop-shadow(0 0 6px rgba(234,204,122,.55))' }} />
          {Array.from({ length: 60 }, (_, i) => {
            const a = (i * 6 * Math.PI) / 180
            const big = i % 5 === 0
            const r1 = big ? 76 : 81, r2 = 86
            return <line key={i} x1={116 + Math.sin(a) * r1} y1={116 - Math.cos(a) * r1} x2={116 + Math.sin(a) * r2} y2={116 - Math.cos(a) * r2}
              stroke={CLOCKTOWER.brass} strokeOpacity={big ? 0.95 : 0.4} strokeWidth={big ? 2 : 1} strokeLinecap="round" />
          })}
          <circle cx="116" cy="116" r="64" fill="none" stroke="rgba(194,163,94,.22)" strokeWidth="1" />
          {/* the blood drip, from the app icon */}
          <path d="M116 140 Q108 156 116 168 Q124 156 116 140Z" fill="#8B1A1A" opacity=".9" />
          <g style={{ transform: `rotate(${pct * 3.6}deg)`, transformOrigin: '116px 116px', transition: 'transform 150ms linear' }}>
            <line x1="116" y1="124" x2="116" y2="60" stroke={CLOCKTOWER.gold} strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="116" cy="58" r="4" fill={CLOCKTOWER.gold} />
          </g>
          <circle cx="116" cy="116" r="6" fill={CLOCKTOWER.gold} stroke={C.ink} strokeWidth="2" />
        </svg>
      </div>
      <p style={{ ...CINZEL_T.heading, color: C.chalk, margin: '28px 0 0', textAlign: 'center', letterSpacing: '.04em' }}>Party Games</p>
      <p style={{ ...T.small, margin: '8px 0 0', color: 'rgba(243,240,231,.78)', textAlign: 'center', letterSpacing: '.14em', textTransform: 'uppercase' }}>{text}</p>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={shown} aria-label={text}
        style={{ width: '100%', maxWidth: 240, height: 4, borderRadius: 2, marginTop: 20, background: 'rgba(243,240,231,.12)', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', borderRadius: 2, background: `linear-gradient(90deg, ${CLOCKTOWER.brass}, ${CLOCKTOWER.gold})`, transition: 'width 150ms linear' }} />
      </div>
      <p style={{ ...T.lead, color: CLOCKTOWER.gold, margin: '10px 0 0', fontVariantNumeric: 'tabular-nums' }}>{shown}%</p>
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
