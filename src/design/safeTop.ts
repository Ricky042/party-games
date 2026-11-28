/**
 * A floor under the notch inset on an iPhone home-screen app.
 *
 * With the see-through status bar the page runs under the clock and the island, and the app keeps clear of them with
 * env(safe-area-inset-top). Some iOS versions report that inset as 0 (at launch, or after the app comes back), and
 * then every screen's top sits under the status bar's blur (the user, 2026-11-28: War of Light under the "frosted
 * glass", a Black Lantern's band behind the island). When the reported inset is too small for a phone that has a
 * notch or an island, --pg-safe-top gets the height it should have; every safe-area read in the app takes that first.
 */
import { simulated } from './simulate'

/** The top inset an iPhone of this screen height (portrait, CSS px) has. */
export function expectedTop(height: number): number {
  if (height >= 852) return 59 // Dynamic Island: 14 Pro and later (852, 874, 932, 956)
  if (height >= 812) return 47 // notch: X to 14 (812, 844, 896, 926)
  return 20 // home button (667, 736): the status bar alone
}

/** What the phone reports, or 0. */
function reportedTop(): number {
  const el = document.createElement('div')
  el.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px)'
  document.body.appendChild(el)
  const v = parseFloat(getComputedStyle(el).paddingTop) || 0
  el.remove()
  return v
}

export function guardSafeTop() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const iPhone = /iPhone/.test(navigator.userAgent)
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  // only the see-through status bar puts the page under the clock (index.html now uses "default", 2026-11-29)
  const seeThrough = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.getAttribute('content') === 'black-translucent'
  if (!iPhone || !standalone || !seeThrough) return
  const html = document.documentElement
  const check = () => {
    // a preview or the iPhone 14 simulation sets the insets itself
    if (simulated() || new URLSearchParams(window.location.search).has('safe')) return
    const portrait = window.matchMedia?.('(orientation: portrait)').matches ?? window.innerHeight >= window.innerWidth
    const want = portrait ? expectedTop(Math.max(window.screen.width, window.screen.height)) : 0
    const got = reportedTop()
    if (portrait && got < want) html.style.setProperty('--pg-safe-top', want + 'px')
    else html.style.removeProperty('--pg-safe-top')
  }
  check()
  window.setTimeout(check, 250)
  window.setTimeout(check, 1000)
  window.addEventListener('orientationchange', () => window.setTimeout(check, 300))
  window.addEventListener('pageshow', check)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) window.setTimeout(check, 100) })
}
