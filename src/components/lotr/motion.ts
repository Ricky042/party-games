// Duel for Middle-earth, round 2: the motion toolkit (final_A/lotr/v2/motion/beats.js `kit`). Every beat animates
// transforms, opacity and clip-path with the Web Animations API, at design's durations, delays and easings. Under
// reduced motion each animation is a 120 ms fade to its end state and ambient life stops; catching up (M41) plays
// everything faster through `setSpeed`.
import { useEffect, useRef } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'
import { createElement } from 'react'

export const EASE = {
  settle: 'cubic-bezier(.2,.8,.2,1)', slide: 'cubic-bezier(.65,0,.35,1)', land: 'cubic-bezier(.3,1.4,.5,1)',
  in: 'cubic-bezier(.4,0,1,1)', sine: 'cubic-bezier(.37,0,.63,1)', linear: 'linear',
} as const
export type Ease = keyof typeof EASE

export const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

let speed = 1
/** Catching up (M41, Watch) plays at 2.5×; everything else at 1×. */
export const setSpeed = (s: number) => { speed = s }
export const getSpeed = () => speed
/** A duration or delay at the current speed (120 at most under reduced motion). */
export const T = (ms: number) => (reduced() ? Math.min(ms, 120) : ms / speed)

export interface AnOpts { loop?: boolean; alt?: boolean; ambient?: boolean; keep?: boolean; iterations?: number }

/**
 * One animation on an element (design's `an`). Fills both ways so it holds its start before its delay and its end
 * after. Reduced motion: a 120 ms fade to the last frame (or out, if the last frame is invisible); ambient: nothing.
 */
export function an(el: Element | null | undefined, kf: Keyframe[], dur: number, delay = 0, ease: Ease | string = 'settle', o: AnOpts = {}): Animation | null {
  if (!el || !(el as HTMLElement).animate) return null
  const easing = (EASE as Record<string, string>)[ease] ?? ease
  if (reduced()) {
    if (o.ambient || o.loop) return null
    const last = { ...kf[kf.length - 1] }
    if (last.opacity === 0 && !o.keep) return (el as HTMLElement).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'both' })
    const end = { ...last, opacity: last.opacity ?? 1 }
    return (el as HTMLElement).animate([{ ...end, opacity: 0 }, end], { duration: 120, fill: 'both' })
  }
  return (el as HTMLElement).animate(kf, {
    duration: o.loop || o.ambient ? dur : dur / speed, delay: o.loop || o.ambient ? delay : delay / speed, easing, fill: 'both',
    iterations: o.loop ? Infinity : o.iterations ?? 1, direction: o.alt ? 'alternate' : 'normal',
  })
}

/** Drops an animation once it has played, so its fill doesn't hold the element over its own style (or in its own layer). */
export function transient(a: Animation | null) {
  a?.finished.then(() => a.cancel()).catch(() => {})
}

/** An element's box in the root's px. */
export function boxIn(root: HTMLElement | null, el: Element | null | undefined) {
  if (!root || !el) return null
  const a = root.getBoundingClientRect(), r = el.getBoundingClientRect()
  const x = r.left - a.left, y = r.top - a.top
  return { x, y, w: r.width, h: r.height, cx: x + r.width / 2, cy: y + r.height / 2 }
}
export type Box = NonNullable<ReturnType<typeof boxIn>>

/**
 * An element's laid-out box in the root's px, ignoring transforms on it and its parents (a pressed card's 0.96, a
 * glide in progress): where it rests, not where it is drawn this frame.
 */
export function layoutBoxIn(root: HTMLElement | null, el: Element | null | undefined): Box | null {
  if (!root || !(el instanceof HTMLElement)) return null
  let x = 0, y = 0
  let e: HTMLElement | null = el
  while (e && e !== root) { x += e.offsetLeft; y += e.offsetTop; const parent = e.offsetParent as HTMLElement | null; if (!parent || !root.contains(parent) && parent !== root) break; e = parent }
  if (e !== root) { const b = boxIn(root, el); return b }
  const w = el.offsetWidth, h = el.offsetHeight
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 }
}

/** An arc from a to b with its apex `lift` px above the straight line (design's coin and card flights). */
export function arc(dx: number, dy: number, lift: number, s0 = 1, s1 = 1, n = 8, extra = ''): Keyframe[] {
  const out: Keyframe[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const x = dx * t, y = dy * t - lift * Math.sin(Math.PI * t)
    out.push({ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(s0 + (s1 - s0) * t).toFixed(3)})${extra}`, offset: t })
  }
  return out
}

/**
 * A piece of a beat drawn over the table at (x, y): it runs its animations once it is in the page (`play` receives
 * the element), and the beat removes it when its time is up.
 */
export function Fx({ x, y, z = 30, children, play, style }: { x: number; y: number; z?: number; children: ReactNode; play: (el: HTMLElement) => void; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (ref.current) play(ref.current) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return createElement('div', { ref, className: 'abs', style: { left: x, top: y, zIndex: z, pointerEvents: 'none', ...style } }, children)
}

/** Runs `f` when `value` changes (not on mount): for animations on a state change (M11, M40, M9 …). */
export function useOnChange<V>(value: V, f: (prev: V, el: HTMLElement | null) => void, ref?: RefObject<HTMLElement>) {
  const prev = useRef(value)
  useEffect(() => {
    if (prev.current !== value) { const p = prev.current; prev.current = value; f(p, ref?.current ?? null) }
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
}
