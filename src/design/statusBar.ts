/**
 * The iPhone status bar's colour, from the screen that's up.
 *
 * The home-screen app keeps its page out from under the status bar ("default" style in index.html), and iOS paints the
 * bar in theme-color, choosing dark or light clock text to suit. With the old see-through bar, iOS shaded the top of any
 * light screen dark to keep its white clock legible (the user, 2026-11-29: the "frosted glass" over War of Light).
 * A screen that wants the bar in its own ground calls useStatusBarColor; when the last one goes, the app's colour is back.
 */
import { useEffect } from 'react'

/** The app's own colour (index.html, the manifest's theme_color). */
export const APP_BAR = '#2E2924'

const stack: { id: number; color: string }[] = []
let nextId = 1

function meta(): HTMLMetaElement | null {
  return typeof document === 'undefined' ? null : document.querySelector('meta[name="theme-color"]')
}

/** 'var(--x, #hex)' → the custom property's value now, else the fallback; a plain colour as it is. */
export function resolveColor(c: string, read: (name: string) => string = name =>
  getComputedStyle(document.documentElement).getPropertyValue(name)): string {
  const m = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(c.trim())
  if (!m) return c
  const v = read(m[1]).trim()
  return v || (m[2] ? resolveColor(m[2], read) : APP_BAR)
}

function apply() {
  const el = meta()
  if (el) el.setAttribute('content', stack.length ? stack[stack.length - 1].color : APP_BAR)
}

/** Paints the status bar this colour while the calling screen is up (the newest caller wins). */
export function useStatusBarColor(color: string | null) {
  useEffect(() => {
    if (!color) return
    const id = nextId++
    stack.push({ id, color: resolveColor(color) })
    apply()
    return () => {
      const i = stack.findIndex(s => s.id === id)
      if (i >= 0) stack.splice(i, 1)
      apply()
    }
  }, [color])
}
