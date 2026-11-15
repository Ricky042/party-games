import { initializeApp } from 'firebase/app'
import { getDatabase } from 'firebase/database'
import { getAuth, signInAnonymously } from 'firebase/auth'

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  // Under Vitest only: a placeholder project when no .env is present (CI has none), so importing this file never throws.
  databaseURL:       import.meta.env.VITE_FIREBASE_DATABASE_URL || (import.meta.env.MODE === 'test' ? 'https://demo-test-default-rtdb.firebaseio.com' : undefined),
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
}

const app = initializeApp(firebaseConfig)
export const db = (() => { try { return getDatabase(app) } catch (e) { throw new Error('DIAG url=' + JSON.stringify(firebaseConfig.databaseURL) + ' mode=' + import.meta.env.MODE + ' :: ' + String(e)) } })()

// ── Silent sign-in ──────────────────────────────────────────────────────────────────────────────────────────────────
// Every phone gets an anonymous Firebase account the first time it opens the app; there is no login screen. The account
// id (uid) is kept in the browser's IndexedDB, so it survives restarts and updates and only goes if site data is cleared.
// The database rules ask for a signed-in user, so the app waits for this (AuthGate in main.tsx) before it listens to anything.
export const auth = getAuth(app)

/** The uid of this phone's anonymous account, or null if sign-in has not happened (offline first launch, Anonymous sign-in not switched on). */
export function currentUid(): string | null {
  return auth.currentUser?.uid ?? null
}

let signingIn: Promise<string | null> | null = null

/** Resolves once the stored account is restored or a new anonymous one is made. Never rejects: the app still opens without one. */
export function ensureSignedIn(): Promise<string | null> {
  if (!signingIn) {
    signingIn = (async () => {
      try {
        await auth.authStateReady()
        if (!auth.currentUser) await signInAnonymously(auth)
      } catch (e) {
        console.warn('Anonymous sign-in failed:', e)
      }
      return currentUid()
    })()
  }
  return signingIn
}
