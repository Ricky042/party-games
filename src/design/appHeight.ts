/**
 * Keeps `--pg-app-h` on <html> set to the real screen height, so no screen relies on the browser's viewport size.
 *
 * On an iPhone home-screen app (with the see-through status bar), the viewport comes up short when the app opens:
 * 100vh / 100dvh, window.innerHeight and even a box pinned to all four edges (position: fixed, inset: 0) all miss
 * the strip at the bottom until the page is scrolled. The app always fills the whole screen there, so on iOS in
 * home-screen mode we use the screen's own height. Everywhere else we take the tallest of the usual measures.
 */
import { simulated } from './simulate'

const EVENT = 'pg-app-height'
let current = 0

/** The app's height in CSS px (0 before trackAppHeight has run). */
export function getAppHeight(): number {
  return current
}

/** Re-run `on` whenever the app height changes. Returns the unsubscribe. */
export function onAppHeight(on: () => void): () => void {
  window.addEventListener(EVENT, on)
  return () => window.removeEventListener(EVENT, on)
}

/** iOS home-screen app (navigator.standalone exists only on iOS Safari). */
function iosStandalone(): boolean {
  return (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export function trackAppHeight() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const probe = document.createElement('div')
  probe.setAttribute('aria-hidden', 'true')
  probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;z-index:-1'
  document.body.appendChild(probe)

  const update = () => {
    // simulating a smaller phone: its height, whatever this screen is
    const sim = simulated()
    if (sim) {
      if (current !== sim.h) {
        current = sim.h
        document.documentElement.style.setProperty('--pg-app-h', sim.h + 'px')
        window.dispatchEvent(new Event(EVENT))
      }
      return
    }
    const sizes = [probe.clientHeight, window.innerHeight, window.visualViewport?.height ?? 0]
    if (iosStandalone()) {
      // the whole screen, the right way up
      const portrait = window.matchMedia?.('(orientation: portrait)').matches ?? window.innerHeight >= window.innerWidth
      const { width, height } = window.screen
      sizes.push(portrait ? Math.max(width, height) : Math.min(width, height))
    }
    // Android (Samsung Internet, Chrome): the tallest measure can be the viewport with the toolbar or navigation bar
    // folded away, which pushes the bottom of the screen (pass turn, play all...) out of sight. innerHeight is what's visible.
    const android = /Android/i.test(navigator.userAgent)
    const h = Math.round(android && window.innerHeight ? window.innerHeight : Math.max(...sizes))
    if (h && h !== current) {
      current = h
      document.documentElement.style.setProperty('--pg-app-h', `${h}px`)
      window.dispatchEvent(new Event(EVENT))
    }
  }
  update()
  // the first moments after launch are when iOS settles the size; look again as it does
  requestAnimationFrame(update)
  window.setTimeout(update, 250)
  window.setTimeout(update, 1000)
  window.addEventListener('resize', update)
  window.addEventListener('orientationchange', () => window.setTimeout(update, 300))
  window.addEventListener('pageshow', update)
  window.visualViewport?.addEventListener('resize', update)
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(update).observe(probe)
}
