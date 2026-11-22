// Plays a list of steps at their times. finish() runs every step that hasn't run yet, at once, so the screen lands in
// its end state (a tap skips). A new batch arriving while one plays queues after it (if what's left is short), rather
// than cutting it off: cutting every running motion off at its end state was what made busy moments jerk. Steps
// marked `now` (hiding what a ghost will land on) run at once either way. Steps at 0 run before the browser paints.
import { useCallback, useEffect, useRef, useState } from 'react'
import { monitor } from './monitor'
import { powerGate, sealGate } from './powerGate'

export interface Step {
  at: number; run: () => void; now?: boolean
  /** a sound: a skip (finish) drops it rather than playing every one at once */
  sfx?: true
}

/** What a skip runs: every step not yet run, in order, except the sounds. */
export const skipSteps = (pending: Step[]): Step[] => [...pending].sort((a, b) => a.at - b.at).filter(s => !s.sfx)

/** A batch arriving with more than this left of the running one finishes it instead of waiting (ms). */
const QUEUE_MAX = 1600

export function useSequencer(onSkip: () => void) {
  const timers = useRef<number[]>([])
  const pending = useRef<Step[]>([])
  const skipRef = useRef(onSkip)
  skipRef.current = onSkip
  const [busy, setBusy] = useState(false)
  const [locked, setLocked] = useState(false)
  const endsAt = useRef(0)

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  const runSafe = (s: Step) => { try { s.run() } catch (e) { console.error('[dc-motion]', e) } }

  const finish = useCallback(() => {
    if (!pending.current.length && !timers.current.length) return
    clear()
    const rest = skipSteps(pending.current)
    pending.current = []
    rest.forEach(runSafe)
    powerGate.clear()
    sealGate.clear()
    skipRef.current()
    setBusy(false); setLocked(false)
  }, [])

  /** total: when the last piece is gone. lockUntil: input is blocked until then (0 = never). overlap: starts now, beside
   *  what's playing, neither cutting it short nor waiting for it (Play All's cards, one close behind another). */
  const play = useCallback((steps: Step[], total: number, lockUntil: number, overlap = false) => {
    let offset = 0
    if (!overlap && (pending.current.length || timers.current.length)) {
      const left = endsAt.current - Date.now()
      if (left > 0 && left <= QUEUE_MAX) { offset = left; monitor.overlap('queued', left) }
      else { if (left > 0) monitor.overlap('cut'); finish() }
    }
    steps.filter(s => s.now).forEach(runSafe)
    const rest = steps.filter(s => !s.now).map(s => ({ ...s, at: s.at + offset }))
    rest.filter(s => s.at <= 0).forEach(runSafe)
    const later = rest.filter(s => s.at > 0)
    pending.current = [...pending.current, ...later]
    for (const s of later) timers.current.push(window.setTimeout(() => { pending.current = pending.current.filter(x => x !== s); runSafe(s) }, s.at))
    endsAt.current = Math.max(endsAt.current, Date.now() + total + offset)
    timers.current.push(window.setTimeout(() => {
      if (Date.now() < endsAt.current - 5) return                 // a later batch is still playing
      timers.current = []; pending.current = []; setBusy(false); setLocked(false)
      powerGate.clear()
      sealGate.clear()
    }, total + offset))
    if (lockUntil > 0) { setLocked(true); timers.current.push(window.setTimeout(() => setLocked(false), lockUntil + offset)) }
    setBusy(true)
  }, [finish])

  /** how long what's playing has left (ms) */
  const timeLeft = useCallback(() => (pending.current.length || timers.current.length ? Math.max(0, endsAt.current - Date.now()) : 0), [])

  useEffect(() => () => clear(), [])
  return { play, finish, busy, locked, timeLeft }
}
