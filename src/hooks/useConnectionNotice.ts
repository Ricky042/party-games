// What a player sees about their own connection while they're in a room (docs/decisions.md): nothing for a blip
// shorter than LOST_AFTER_MS, "Reconnecting…" while the link is down, and a short "Reconnected" when it returns.
import { useEffect, useState } from 'react'
import { onValue, ref } from 'firebase/database'
import { db } from '../firebase'

export type ConnNotice = 'ok' | 'lost' | 'back'
export const LOST_AFTER_MS = 3000
export const BACK_FOR_MS = 2500

/** The next notice after a change in the link. `back` only follows `lost` (a blip nobody saw is not announced). */
export function nextNotice(now: ConnNotice, online: boolean, after: 'timer' | 'change'): ConnNotice {
  if (after === 'change') return online ? (now === 'lost' ? 'back' : 'ok') : now
  return online ? now : 'lost'
}

export function useConnectionNotice(inRoom: boolean): ConnNotice {
  const [notice, setNotice] = useState<ConnNotice>('ok')
  useEffect(() => {
    if (!inRoom) { setNotice('ok'); return }
    let lostTimer: ReturnType<typeof setTimeout> | undefined
    let backTimer: ReturnType<typeof setTimeout> | undefined
    let seenOnline = false
    const off = onValue(ref(db, '.info/connected'), snap => {
      const online = snap.val() === true
      clearTimeout(lostTimer); clearTimeout(backTimer)
      if (online) {
        seenOnline = true
        setNotice(n => nextNotice(n, true, 'change'))
        backTimer = setTimeout(() => setNotice(n => (n === 'back' ? 'ok' : n)), BACK_FOR_MS)
      } else if (seenOnline) {
        lostTimer = setTimeout(() => setNotice(n => nextNotice(n, false, 'timer')), LOST_AFTER_MS)
      }
    })
    return () => { off(); clearTimeout(lostTimer); clearTimeout(backTimer) }
  }, [inRoom])
  return notice
}
