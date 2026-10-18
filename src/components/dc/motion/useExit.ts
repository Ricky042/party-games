// Keeps a takeover on screen for its exit after the state has moved on (the attack screen after BLOCK or TAKE IT).
import { useEffect, useRef, useState } from 'react'
import { ms } from './timing'

export function useExit<P, K extends string>() {
  const [exiting, setExiting] = useState<{ props: P; kind: K; detail?: string } | null>(null)
  const timer = useRef<number>()
  useEffect(() => () => clearTimeout(timer.current), [])
  return {
    exiting,
    /** keep `props` drawn, playing exit `kind`, for `dur` ms at 1× */
    start(props: P, kind: K, dur: number, detail?: string) {
      clearTimeout(timer.current)
      setExiting({ props, kind, detail })
      timer.current = window.setTimeout(() => setExiting(null), ms(dur))
    },
    stop() { clearTimeout(timer.current); setExiting(null) },
  }
}

/** How long each takeover exit lasts (1×). */
export const EXIT = { blocked: 1080, taken: 800 } as const
