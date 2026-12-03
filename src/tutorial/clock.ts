// Time stands still in a tutorial. Host-run clocks (night timers, vote deadlines, turn timers) hold a wall-clock
// deadline in the state (a key ending EndsAt or DeadlineAt). The tutorial keeps them frozen as "ms left" (a small
// number) and thaws them to now + left only for the screen to read, so a countdown never reaches 0 while the player
// reads. "Time runs out" is a scripted bot move in a watch step.

/** a deadline key: nightTimerEndsAt, voteDeadlineAt, timerEndsAt ... */
export const isDeadline = (key: string): boolean => /EndsAt$|DeadlineAt$/.test(key)

/** at or above this a number is a wall-clock time; below it, a frozen "ms left" */
export const CLOCK_EPOCH = 1e11

function walk(v: unknown, f: (key: string, n: number) => number): unknown {
  if (Array.isArray(v)) return v.map(x => walk(x, f))
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      out[k] = typeof x === 'number' && isDeadline(k) ? f(k, x) : walk(x, f)
    }
    return out
  }
  return v
}

/** every wall-clock deadline becomes the ms left from now (floor 0); already-frozen ones stay */
export function freeze<T>(st: T, now: number = Date.now()): T {
  return walk(st, (_k, d) => (d >= CLOCK_EPOCH ? Math.max(0, d - now) : d)) as T
}

/** every frozen deadline becomes now + its ms left */
export function thaw<T>(st: T, now: number): T {
  return walk(st, (_k, d) => (d < CLOCK_EPOCH ? now + d : d)) as T
}

/** run a rules function on the thawed table and freeze what it makes (null stays null) */
export function onClock<S>(st: S, f: (thawed: S) => S | null): S | null {
  const n = f(thaw(st, Date.now()))
  return n == null ? null : freeze(n)
}
