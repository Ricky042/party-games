// Plays a list of steps at their times. finish() runs every step that hasn't run yet, at once, so the screen lands in
// its end state (a tap, or a new event arriving). Steps at 0 run synchronously, before the browser paints.
import { useCallback, useEffect, useRef, useState } from 'react'

export interface Step { at: number; run: () => void }

export function useSequencer(onSkip: () => void) {
  const timers = useRef<number[]>([])
  const pending = useRef<Step[]>([])
  const skipRef = useRef(onSkip)
  skipRef.current = onSkip
  const [busy, setBusy] = useState(false)
  const [locked, setLocked] = useState(false)

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  const runSafe = (s: Step) => { try { s.run() } catch (e) { console.error('[dc-motion]', e) } }

  const finish = useCallback(() => {
    if (!pending.current.length && !timers.current.length) return
    clear()
    const rest = pending.current.sort((a, b) => a.at - b.at)
    pending.current = []
    rest.forEach(runSafe)
    skipRef.current()
    setBusy(false); setLocked(false)
  }, [])

  /** total: when the last piece is gone. lockUntil: input is blocked until then (0 = never). */
  const play = useCallback((steps: Step[], total: number, lockUntil: number) => {
    finish()
    const now = steps.filter(s => s.at <= 0), later = steps.filter(s => s.at > 0)
    now.forEach(runSafe)
    pending.current = later.slice()
    for (const s of later) timers.current.push(window.setTimeout(() => { pending.current = pending.current.filter(x => x !== s); runSafe(s) }, s.at))
    timers.current.push(window.setTimeout(() => { timers.current = []; pending.current = []; setBusy(false); setLocked(false) }, total))
    if (lockUntil > 0) { setLocked(true); timers.current.push(window.setTimeout(() => setLocked(false), lockUntil)) }
    setBusy(true)
  }, [finish])

  useEffect(() => () => clear(), [])
  return { play, finish, busy, locked }
}
