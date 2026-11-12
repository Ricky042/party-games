// The shape of a crash report. Kept apart from errorReport.ts so tests can use it without a Firebase connection.
import { serverTimestamp } from 'firebase/database'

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
