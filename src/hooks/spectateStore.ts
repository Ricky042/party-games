// Watching a game (docs/spectate-leaderboards-plan.md): reading and writing `spectate/<code>` (database.rules.json).
// `view` is the public view the host's phone writes (utils/spectate/publicView.ts); `watchers/<uid>` is each watcher's
// own mark, removed by Firebase when their phone drops. A watcher never reads `games/<code>` beyond its phase and the
// host's watching switch. Best-effort throughout: watching never gets in the way of a room.
import { useEffect, useState } from 'react'
import { ref, onValue, set, get, onDisconnect } from 'firebase/database'
import { db, ensureSignedIn } from '../firebase'
import type { SpectateView } from '../utils/spectate/publicView'

/** The most phones that can watch one room (checked on the watcher's phone). */
export const MAX_WATCHERS = 8
/** Where this phone remembers the room it is watching, so a reload goes back to it. */
const WATCH_KEY = 'pg_watch_room'

const viewRef = (code: string) => ref(db, `spectate/${code}/view`)
const watchersRef = (code: string) => ref(db, `spectate/${code}/watchers`)

export function getWatchedRoom(): string {
  try { return sessionStorage.getItem(WATCH_KEY) ?? '' } catch { return '' }
}
export function storeWatchedRoom(code: string): void {
  try { if (code) sessionStorage.setItem(WATCH_KEY, code); else sessionStorage.removeItem(WATCH_KEY) } catch { /* private mode */ }
}

// ── The host's side ─────────────────────────────────────────────────────────

/** The host's phone writes the view. JSON round trip: nothing `undefined` reaches Firebase. */
export function writeSpectateView(code: string, view: SpectateView): void {
  set(viewRef(code), JSON.parse(JSON.stringify(view))).catch(() => {})
}
/** If the host's phone drops, the view goes with it (a watcher is told the host is away, not shown a stale table). */
export function dropViewOnDisconnect(code: string): void {
  onDisconnect(viewRef(code)).remove().catch(() => {})
}
export function clearSpectateView(code: string): void {
  onDisconnect(viewRef(code)).cancel().catch(() => {})
  set(viewRef(code), null).catch(() => {})
}
/** Stop a view being removed when this phone drops: it is no longer this phone's to remove (another phone hosts now). */
export function keepViewOnDisconnect(code: string): void {
  onDisconnect(viewRef(code)).cancel().catch(() => {})
}
/** The view as it stands, live (the host's phone watches its own, to put it back if something else removes or replaces it). */
export function onSpectateView(code: string, heard: (view: unknown) => void): () => void {
  return onValue(viewRef(code), snap => heard(snap.val()), () => {})
}

/** How many phones are watching this room (0 while `on` is false, or when it can't be read). */
export function useWatcherCount(code: string, on: boolean): number {
  const [n, setN] = useState(0)
  useEffect(() => {
    setN(0)
    if (!on || !code) return
    return onValue(watchersRef(code), snap => setN(snap.exists() ? Object.keys(snap.val() as object).length : 0), () => setN(0))
  }, [code, on])
  return n
}

// ── The watcher's side ──────────────────────────────────────────────────────

/** Whether a room can be watched right now, from its phase and the host's switch alone. */
export type WatchCheck = 'ok' | 'lobby' | 'off' | 'gone'
export async function checkWatchable(code: string): Promise<WatchCheck | null> {
  try {
    const [phase, watch] = await Promise.all([get(ref(db, `games/${code}/phase`)), get(ref(db, `games/${code}/watch`))])
    if (!phase.exists()) return 'gone'
    if (watch.val() === false) return 'off'
    return phase.val() === 'lobby' ? 'lobby' : 'ok'
  } catch { return null }
}

/**
 * What the watcher's screen is showing:
 * `connecting` (nothing heard yet), `live` (a view), `waiting` (the room is there but its host's phone isn't sending:
 * away, or still in the lobby), `off` (the host turned watching off), `gone` (the room closed), `full` (8 already
 * watching), `error` (it can't be read: offline, or this phone isn't signed in).
 */
export type SpectateStatus = 'connecting' | 'live' | 'waiting' | 'off' | 'gone' | 'full' | 'error'

/** How long without a view before the watcher asks why (ms), and how often it asks again while there is none. */
const QUIET_MS = 2500
const RECHECK_MS = 8000

function isView(v: unknown): v is SpectateView {
  const x = v as Partial<SpectateView> | null
  return !!x && typeof x === 'object' && x.v === 1 && typeof x.game === 'string' && typeof x.phase === 'string'
    && typeof x.status === 'string' && !!x.seats && typeof x.seats === 'object' && Array.isArray(x.order)
}

/** Follow a room as a watcher: marks this phone as watching (removed when it leaves or drops) and reads only the view. */
export function useSpectate(code: string): { view: SpectateView | null; status: SpectateStatus; watchers: number } {
  const [view, setView] = useState<SpectateView | null>(null)
  const [status, setStatus] = useState<SpectateStatus>('connecting')
  const [watchers, setWatchers] = useState(0)

  useEffect(() => {
    setView(null); setStatus('connecting'); setWatchers(0)
    if (!code) return
    let live = true
    let hasView = false
    let quiet: number | null = null
    let recheck: number | null = null
    let unsubs: (() => void)[] = []
    let mine: ReturnType<typeof ref> | null = null
    /** the view can't be read (refused, or the listener was dropped): say so, and listen again at the next recheck */
    let broken = false
    let unsubView: (() => void) | null = null

    const mark = () => {
      if (!mine) return
      onDisconnect(mine).remove().catch(() => {})
      set(mine, Date.now()).catch(() => {})
    }
    // No view: find out why, from the room's phase and switch alone, and keep asking while there is none.
    const ask = async () => {
      const why = await checkWatchable(code)
      if (!live || hasView) return
      if (why === 'gone' || why === 'off') { setStatus(why); return }
      if (broken || why === null) { setStatus('error'); return }
      // the room is there and can be watched: make sure the host's phone still counts this one (the mark is lost if
      // the node was cleared), then wait for it
      mark()
      setStatus('waiting')
    }
    const listen = () => {
      unsubView?.()
      unsubView = onValue(viewRef(code), snap => {
        const v: unknown = snap.val()
        broken = false
        if (isView(v)) {
          hasView = true
          if (quiet !== null) { window.clearTimeout(quiet); quiet = null }
          setView({ ...v, seats: v.seats ?? {}, order: v.order ?? [] })
          setStatus('live')
          return
        }
        hasView = false
        if (quiet === null) quiet = window.setTimeout(() => { quiet = null; void ask() }, QUIET_MS)
      }, () => { hasView = false; broken = true; if (live) setStatus('error') })
    }

    void (async () => {
      const uid = await ensureSignedIn()
      if (!live) return
      if (!uid) { setStatus('error'); return }
      try {
        const there = await get(watchersRef(code))
        if (!live) return
        const ids = Object.keys((there.val() as object | null) ?? {})
        if (!ids.includes(uid) && ids.length >= MAX_WATCHERS) { setStatus('full'); return }
      } catch { /* the listener below reports it */ }

      mine = ref(db, `spectate/${code}/watchers/${uid}`)
      // marked again whenever the connection comes back, since Firebase removes the mark when this phone drops
      unsubs.push(onValue(ref(db, '.info/connected'), snap => { if (snap.val() === true) mark() }))
      unsubs.push(onValue(watchersRef(code), snap => setWatchers(snap.exists() ? Object.keys(snap.val() as object).length : 0), () => {}))
      listen()
      recheck = window.setInterval(() => {
        if (hasView) return
        if (broken) listen()
        void ask()
      }, RECHECK_MS)
    })()

    return () => {
      live = false
      unsubs.forEach(u => u()); unsubs = []
      unsubView?.()
      if (quiet !== null) window.clearTimeout(quiet)
      if (recheck !== null) window.clearInterval(recheck)
      if (mine) { onDisconnect(mine).cancel().catch(() => {}); set(mine, null).catch(() => {}) }
    }
  }, [code])

  return { view, status, watchers }
}
