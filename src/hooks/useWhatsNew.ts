// The app-wide What's new on Home: reads two localStorage keys once, decides with whatsNewOnHome, writes back.
//   pg-whatsnew-seen  newest release id this phone was shown (the pop-up)
//   pg-whatsnew-read  newest release id this phone acknowledged (the dot)
// Every storage call is wrapped: private windows and blocked storage must leave Home working.
// The decision is made in a lazy state initialiser (pure: it only reads), and the writes happen in an effect, so
// StrictMode's double render sees the same storage both times and the pop-up isn't lost.
import { useCallback, useEffect, useState } from 'react'
import { RELEASES } from '../data/whatsNew'
import type { Release } from '../data/whatsNew'
import { parseId, releasesSince, whatsNewOnHome } from '../utils/whatsNew'
import type { WhatsNewDecision, WhatsNewStored } from '../utils/whatsNew'

const SEEN = 'pg-whatsnew-seen'
const READ = 'pg-whatsnew-read'

function readStored(): WhatsNewStored {
  try {
    return { seen: parseId(localStorage.getItem(SEEN)), read: parseId(localStorage.getItem(READ)), available: true }
  } catch { return { seen: null, read: null, available: false } }
}
function write(key: string, n: number) { try { localStorage.setItem(key, String(n)) } catch { /* storage blocked */ } }

export function useWhatsNew(releases: Release[] = RELEASES) {
  const newest = releases.length ? Math.max(...releases.map(r => r.id)) : null
  const [first] = useState(() => {
    const stored = readStored()
    const d = whatsNewOnHome(stored, newest)
    return { d, popupReleases: d.popup && stored.seen != null ? releasesSince(releases, stored.seen) : [] }
  })
  const [popupDone, setPopupDone] = useState(false)
  const [unread, setUnread] = useState(first.d.unread)

  // The pop-up records `seen` as it is decided, so it shows once even if the app is killed. Idempotent.
  useEffect(() => {
    const w: WhatsNewDecision['write'] = first.d.write
    if (w.seen != null) write(SEEN, w.seen)
    if (w.read != null) write(READ, w.read)
  }, [first])

  /** "Got it", "See all updates" and opening the history all mark everything read. */
  const markRead = useCallback(() => {
    if (newest != null) { write(READ, newest); write(SEEN, newest) }
    setUnread(false)
  }, [newest])
  const dismissPopup = useCallback(() => setPopupDone(true), [])

  return { releases, popupReleases: popupDone ? [] : first.popupReleases, unread, markRead, dismissPopup }
}
