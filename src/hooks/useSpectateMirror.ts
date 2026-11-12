// The host's phone keeps the public view of the game at `spectate/<code>/view` for watchers
// (docs/spectate-leaderboards-plan.md). Only while someone is watching, and never when the host has turned watching off.
import { useEffect, useRef } from 'react'
import { ref, onValue } from 'firebase/database'
import { db } from '../firebase'
import type { GameKey, GameStates } from './gameDefs'
import { publicView, viewKey } from '../utils/spectate/publicView'
import { clearSpectate, clearSpectateView, dropViewOnDisconnect, writeSpectateView } from './spectateStore'

/** Changes are gathered for this long before the view is written (ms): a turn's burst of writes goes out as one. */
export const MIRROR_DEBOUNCE_MS = 300

/**
 * `isHost`: this phone runs the room (the host's seat, or a solo test room's one phone). `off`: the host turned
 * watching off (`watch: false` on the room). `watchers`: how many phones are watching (useWatcherCount).
 */
export function useSpectateMirror(roomCode: string, isHost: boolean, gameKey: GameKey | null, states: GameStates, off: boolean, watchers: number): void {
  const mirroring = !!roomCode && isHost && !!gameKey && !off && watchers > 0

  // the timer reads the latest state through a ref, never its closure
  const latest = useRef({ gameKey, states })
  latest.current = { gameKey, states }
  /** the view last written, without its time: an unchanged view isn't written again */
  const sent = useRef('')
  const timer = useRef<number | null>(null)
  const codeRef = useRef(roomCode)
  codeRef.current = roomCode

  const flush = useRef(() => {})
  flush.current = () => {
    timer.current = null
    const { gameKey: key, states: all } = latest.current
    const code = codeRef.current
    if (!key || !code) return
    const view = publicView(key, all[key], Date.now())
    if (!view) return
    const k = viewKey(view)
    if (k === sent.current) return
    sent.current = k
    writeSpectateView(code, view)
  }
  const schedule = useRef(() => {})
  schedule.current = () => {
    // one already waiting will read the latest state: a steady stream of changes still writes every 300 ms
    if (timer.current !== null) return
    timer.current = window.setTimeout(() => flush.current(), MIRROR_DEBOUNCE_MS)
  }

  // Watching turned off: everything at spectate/<code> goes, once.
  useEffect(() => {
    if (roomCode && isHost && off) clearSpectate(roomCode)
  }, [roomCode, isHost, off])

  // While someone watches: the view is written afresh whenever the connection comes back (Firebase removes it when the
  // host's phone drops), and cleared when the last watcher leaves.
  useEffect(() => {
    if (!mirroring) return
    sent.current = ''
    const unsub = onValue(ref(db, '.info/connected'), snap => {
      if (snap.val() !== true) return
      dropViewOnDisconnect(roomCode)
      sent.current = ''
      schedule.current()
    })
    return () => {
      unsub()
      if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null }
      if (sent.current) clearSpectateView(roomCode)
      sent.current = ''
    }
  }, [mirroring, roomCode])

  // Every change to the game: write the view, debounced.
  useEffect(() => {
    if (mirroring) schedule.current()
  }, [mirroring, states])
}
