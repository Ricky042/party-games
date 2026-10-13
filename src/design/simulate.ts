// Simulate a smaller phone on this one (Development tools › "Simulate iPhone 14 size"). For checking layouts on a
// bigger phone: the whole app runs in an iPhone 14-sized area (390 × 844) at the top of the screen, with the iPhone
// 14's notch and home indicator (47 and 34 px) as its safe areas, until it's turned off. Remembered on this phone.
//
// How: #root becomes that size and gets a transform, so every `position: fixed` screen, sheet and overlay is placed
// inside it rather than on the real screen; --pg-safe-top / --pg-safe-bottom give the insets (every safe-area read in
// the app falls back from them to env()); --pg-app-h is the simulated height (appHeight.ts); and code that measured
// the window uses viewW() / viewH() instead. CSS media queries still see the real screen.

export interface SimDevice { id: string; name: string; w: number; h: number; top: number; bottom: number }

export const IPHONE_14: SimDevice = { id: 'iphone14', name: 'iPhone 14', w: 390, h: 844, top: 47, bottom: 34 }

const KEY = 'pg-simulate'

function read(): SimDevice | null {
  if (typeof window === 'undefined') return null
  // not inside the phone-size preview's frames, which set their own size
  if (window.self !== window.top) return null
  try { return localStorage.getItem(KEY) === IPHONE_14.id ? IPHONE_14 : null } catch { return null }
}

const active = read()

/** The phone being simulated, or null. */
export const simulated = (): SimDevice | null => active

/** Turn the simulation on or off. The app reloads to lay itself out again. */
export function setSimulated(on: boolean) {
  try { if (on) localStorage.setItem(KEY, IPHONE_14.id); else localStorage.removeItem(KEY) } catch { /* storage blocked */ }
  window.location.reload()
}

/** The width and height the app should lay out for (the simulated phone's, or the window's). */
export const viewW = (): number => active?.w ?? window.innerWidth
export const viewH = (): number => active?.h ?? window.innerHeight

/** Shrink the app to the simulated phone. Run once, before the app renders. */
export function applySimulation() {
  if (!active) return
  const root = document.getElementById('root')
  if (!root) return
  const html = document.documentElement
  html.style.setProperty('--pg-safe-top', `${active.top}px`)
  html.style.setProperty('--pg-safe-bottom', `${active.bottom}px`)
  document.body.style.background = '#000'
  document.body.style.overflow = 'hidden'
  Object.assign(root.style, {
    position: 'relative', width: `${active.w}px`, height: `${active.h}px`, margin: '0 auto', overflow: 'hidden',
    transform: 'translateZ(0)', boxShadow: '0 0 0 1px rgba(255,255,255,.35)', borderRadius: '0 0 28px 28px',
  })
  // the simulated phone's home indicator, and a reminder under the frame
  const left = `calc(50% - ${active.w / 2}px)`
  const indicator = document.createElement('div')
  indicator.setAttribute('aria-hidden', 'true')
  indicator.style.cssText = `position:fixed;left:calc(50% - 67px);top:${active.h - 13}px;width:134px;height:5px;border-radius:3px;background:rgba(255,255,255,.85);mix-blend-mode:difference;pointer-events:none;z-index:2147483647`
  const label = document.createElement('div')
  label.style.cssText = `position:fixed;left:${left};width:${active.w}px;top:${active.h + 10}px;text-align:center;color:#CDBFA6;font:600 13px system-ui,sans-serif;pointer-events:none`
  label.textContent = `Simulating ${active.name} (${active.w} × ${active.h}). Turn it off in Development tools.`
  document.body.append(indicator, label)
}
