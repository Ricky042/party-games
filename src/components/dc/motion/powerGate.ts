// The Power count waits for its tags: a play beat holds back the Power it is carrying (the +N POWER tag, the hero's
// bonus tag) until each lands on the count, so the number never rolls before the tag gets there. A fixed delay on the
// number drifted from the beat's own clock (and from a bonus arriving later).
import { useSyncExternalStore } from 'react'

let held = 0
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

export const powerGate = {
  /** n Power is on its way to the count: show the count without it */
  hold(n: number) { held += n; emit() },
  /** it landed */
  release(n: number) { held = Math.max(0, held - n); emit() },
  /** nothing is travelling (every beat done or skipped) */
  clear() { if (held) { held = 0; emit() } },
}

/** The Power to show: the real count less whatever is still travelling to it. */
export function useShownPower(value: number) {
  const h = useSyncExternalStore(subscribe, () => held, () => 0)
  return Math.max(0, value - h)
}
