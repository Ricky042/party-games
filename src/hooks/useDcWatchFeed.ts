// A watcher of a DC game reads the room itself (decision 637, which reverses decision 328's "a watcher never reads the
// room" for DC): `games/<code>`, normalised as the players' phones do, so the real DC screens can be drawn from it. The rules
// already let any signed-in phone read a room. If rooms are ever locked to their players, this is the one place that changes.
// It first reads only the host's `watchHands` switch; with the hands hidden the room itself is never subscribed to.
import { useEffect, useState } from 'react'
import { ref, onValue } from 'firebase/database'
import { db } from '../firebase'
import { normalizeDc } from '../utils/dcLogic'
import type { DcState } from '../types/dc'

/** `loading`: nothing heard yet · `ready`: `gs` is the room · `board`: the host hides hands, use the open board · `error`: can't read it, use the open board */
export interface DcWatchFeed { status: 'loading' | 'ready' | 'board' | 'error'; gs: DcState | null }

const LOADING_MS = 6000

export function useDcWatchFeed(code: string, on: boolean): DcWatchFeed {
  const [feed, setFeed] = useState<DcWatchFeed>({ status: 'loading', gs: null })
  useEffect(() => {
    setFeed({ status: 'loading', gs: null })
    if (!on || !code) return
    let unRoom: (() => void) | null = null
    // nothing heard in a while: the open board stands in (it keeps trying: a later answer replaces it)
    const slow = window.setTimeout(() => setFeed(f => (f.status === 'loading' ? { status: 'error', gs: null } : f)), LOADING_MS)
    const unHands = onValue(ref(db, `games/${code}/watchHands`), snap => {
      if (snap.val() === false) {
        unRoom?.(); unRoom = null
        setFeed({ status: 'board', gs: null })
        return
      }
      if (unRoom) return
      unRoom = onValue(ref(db, `games/${code}`), room => {
        const raw: unknown = room.val()
        if (!raw) { setFeed(f => ({ status: f.gs ? 'ready' : 'loading', gs: f.gs })); return }
        try { setFeed({ status: 'ready', gs: normalizeDc(raw) }) } catch { setFeed({ status: 'error', gs: null }) }
      }, () => setFeed({ status: 'error', gs: null }))
    }, () => setFeed({ status: 'error', gs: null }))
    return () => { window.clearTimeout(slow); unHands(); unRoom?.() }
  }, [code, on])
  return feed
}
