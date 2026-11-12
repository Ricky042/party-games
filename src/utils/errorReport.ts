// Crash reporting with no third party: an uncaught error, a failed promise or a screen that threw is written to
// `errors/<id>` in our own database (free, write-only from the app; read it in the Firebase console or the weekly export).
import { ref, push, serverTimestamp } from 'firebase/database'
import { db, currentUid } from '../firebase'

declare const __BUILD_HASH__: string

const MAX_PER_SESSION = 5
let sent = 0
const seen = new Set<string>()

export interface ErrorReport {
  message: string
  stack?: string
  where: 'window' | 'promise' | 'screen'
}

/** What gets stored: short strings only, and nothing about the player but their account id. */
export function buildErrorEntry(e: ErrorReport, build: string, uid: string | null, hash: string, ua: string) {
  return {
    message: e.message.slice(0, 300),
    ...(e.stack ? { stack: e.stack.slice(0, 2000) } : {}),
    where: e.where,
    build: build.slice(0, 16),
    ...(uid ? { uid } : {}),
    page: hash.replace(/[?].*$/, '').slice(0, 80),
    ua: ua.slice(0, 160),
    at: serverTimestamp(),
  }
}

/** Fire-and-forget: reporting must never throw, never repeat itself, and never send more than a handful per visit. */
export function reportError(e: ErrorReport) {
  try {
    const key = `${e.where}:${e.message}`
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
