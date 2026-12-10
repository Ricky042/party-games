// Crash reporting with no third party: an uncaught error, a failed promise or a screen that threw is written to
// `errors/<id>` in our own database (free, write-only from the app; read it in the Firebase console or the weekly export).
import { ref, push } from 'firebase/database'
import { db, currentUid } from '../firebase'
import { buildErrorEntry } from './errorEntry'
import type { ErrorReport } from './errorEntry'

declare const __BUILD_HASH__: string

const MAX_PER_SESSION = 5
let sent = 0
const seen = new Set<string>()
const recent: string[] = []

/** The last few errors this visit, short, for an issue report's context. */
export function recentErrors(): string[] { return [...recent] }

/** Fire-and-forget: reporting must never throw, never repeat itself, and never send more than a handful per visit. */
export function reportError(e: ErrorReport) {
  try {
    const key = `${e.where}:${e.message}`
    recent.push(e.message.slice(0, 120)); if (recent.length > 3) recent.shift()
    if (sent >= MAX_PER_SESSION || seen.has(key)) return
    seen.add(key)
    sent++
    void push(ref(db, 'errors'), buildErrorEntry(e, __BUILD_HASH__, currentUid(), window.location.hash, navigator.userAgent)).catch(() => {})
  } catch { /* nothing more to do */ }
}

/** Called once at startup. */
export function installErrorReporting() {
  window.addEventListener('error', ev => {
    reportError({ message: ev.message || 'Error', stack: ev.error instanceof Error ? ev.error.stack : undefined, where: 'window' })
  })
  window.addEventListener('unhandledrejection', ev => {
    const r = ev.reason
    reportError({ message: r instanceof Error ? r.message : String(r), stack: r instanceof Error ? r.stack : undefined, where: 'promise' })
  })
}
