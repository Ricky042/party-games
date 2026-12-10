// The Crowd mute switch (decision 639), saved on this phone: the eye-chip sheet and DC's TABLE TALK both set it.
import { useCallback, useEffect, useState } from 'react'

export const CROWD_KEY = 'pg_crowd'
const EVENT = 'pg-crowd-change'

export function crowdOn(): boolean {
  try { return localStorage.getItem(CROWD_KEY) !== 'off' } catch { return true }
}
export function setCrowdOn(on: boolean): void {
  try { if (on) localStorage.removeItem(CROWD_KEY); else localStorage.setItem(CROWD_KEY, 'off') } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENT))
}
/** The switch and a setter, kept in step across every place that shows it. */
export function useCrowdOn(): [boolean, (on: boolean) => void] {
  const [on, set] = useState(crowdOn)
  useEffect(() => {
    const f = () => set(crowdOn())
    window.addEventListener(EVENT, f)
    return () => window.removeEventListener(EVENT, f)
  }, [])
  return [on, useCallback((v: boolean) => setCrowdOn(v), [])]
}
