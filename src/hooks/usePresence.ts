// Who is on the app right now: each open, visible phone keeps `presence/<uid> = true` and Firebase removes it when the
// link drops (onDisconnect). Home counts the children. A phone in the background takes its mark off, so the number is
// people looking at the app, not tabs left open.
import { useEffect, useState } from 'react'
import { onDisconnect, onValue, ref, remove, set } from 'firebase/database'
import { db, ensureSignedIn } from '../firebase'

/** Mount once (App). Marks this phone present while the app is visible and connected. */
export function usePresence(): void {
  useEffect(() => {
    let uid: string | null = null
    let connected = false
    let on = false
    let dead = false
    const sync = () => {
      if (!uid) return
      const r = ref(db, `presence/${uid}`)
      const want = connected && document.visibilityState !== 'hidden'
      if (want && !on) {
        on = true
        onDisconnect(r).remove().then(() => { if (on) return set(r, true) }).catch(() => { on = false })
      } else if (!want && on) {
        on = false
        remove(r).catch(() => {})
      }
    }
    ensureSignedIn().then(u => { if (!dead) { uid = u; sync() } })
    const off = onValue(ref(db, '.info/connected'), snap => {
      connected = snap.val() === true
      if (!connected) on = false // the server already dropped the mark; mark again on return
      sync()
    })
    document.addEventListener('visibilitychange', sync)
    return () => {
      dead = true
      off()
      document.removeEventListener('visibilitychange', sync)
      if (uid && on) remove(ref(db, `presence/${uid}`)).catch(() => {})
    }
  }, [])
}

/** How many phones are on the app right now (null until the first answer). */
export function useOnlineCount(): number | null {
  const [n, setN] = useState<number | null>(null)
  useEffect(() => onValue(ref(db, 'presence'), snap => setN(snap.exists() ? Object.keys(snap.val() as object).length : 0), () => setN(null)), [])
  return n
}
