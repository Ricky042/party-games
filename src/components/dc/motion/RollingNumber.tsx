// A number that rolls to its new value instead of jumping: one step at a time (old value rises out, new rises in),
// up to 8 steps, then straight to the end. Used for Power, deck / discard / hand counts, stack counts and end VP.
import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import { useSkipCount } from './MotionRoot'
import { ms, prefersReduced } from './timing'

export function RollingNumber({ value, step = 60, delay = 0, flash = false, once = false }: {
  value: number
  /** one roll straight to the new value, however far (the Power count: it lands with the tag that brought it, and a +5
   *  counting up one by one finished after the tag had landed) */
  once?: boolean
  /** ms per step at 1× */
  step?: number
  /** wait before rolling (the burst rolls when the played card lands: 480) */
  delay?: number
  /** a gold sheet fades behind the number when it changes */
  flash?: boolean
}) {
  const [shown, setShown] = useState(value)
  const [prev, setPrev] = useState<number | null>(null)
  const [dir, setDir] = useState(1)
  const [flashN, setFlashN] = useState(0)
  const timers = useRef<number[]>([])
  const skips = useSkipCount()
  const cur = useRef(value)
  cur.current = shown
  /** a roll's timers are still pending (so `shown` may differ from `value`) */
  const rolling = useRef(false)

  useEffect(() => {
    timers.current.forEach(clearTimeout); timers.current = []; rolling.current = false
    const from = cur.current
    if (from === value) return
    if (prefersReduced()) { setPrev(null); setShown(value); return }
    const d = value > from ? 1 : -1
    const n = Math.abs(value - from)
    const path = once ? [value] : n <= 8 ? Array.from({ length: n }, (_, i) => from + d * (i + 1)) : [from + d, value]
    setDir(d)
    path.forEach((v, i) => timers.current.push(window.setTimeout(() => {
      setPrev(path[i - 1] ?? from); setShown(v)
      if (i === path.length - 1) { rolling.current = false; if (flash) setFlashN(f => f + 1) }
    }, ms(delay + step * i))))
    rolling.current = true
    return () => { timers.current.forEach(clearTimeout); timers.current = []; rolling.current = false }
  }, [value, step, delay, flash, once])

  // A skip lands on the value now.
  useEffect(() => { if (!skips) return; timers.current.forEach(clearTimeout); timers.current = []; rolling.current = false; setPrev(null); setShown(value) }, [skips]) // eslint-disable-line react-hooks/exhaustive-deps

  // Whatever cleared the roll's timers (a skip, a re-render in the middle of a big jump such as a reshuffle), the number
  // never stays on an old value once nothing is rolling it any more.
  useEffect(() => { if (!rolling.current && shown !== value) { setPrev(null); setShown(value) } }, [value, shown])

  // Counting down rolls the other way: the pair is flipped, so roll-in still rises.
  // (--t: 0, or it takes the delay of a wrapper's own animation, and the number comes that much late)
  const roll = { '--d': step * 1.6 + 'ms', '--t': '0ms', ...(dir < 0 ? { scale: '1 -1' } : {}) } as React.CSSProperties
  const face = dir < 0 ? { scale: '1 -1', display: 'inline-block' } as React.CSSProperties : undefined
  return (
    // The clip box is padded (and pulled back by the same margin, so layout doesn't move): Bangers' glyphs rise above and
    // lean past a 1-line box, and a tight clip cut the tops and right edges off.
    <span style={{ position: 'relative', display: 'inline-grid', verticalAlign: 'baseline', overflow: 'hidden', isolation: 'isolate',
      padding: '0.18em 0.12em', margin: '-0.18em -0.12em' }}>
      {flash && flashN ? <span key={'f' + flashN} aria-hidden className="dc-anim dc-flash dc-ease-out dc-fwd"
        style={{ position: 'absolute', inset: '-2px -4px', background: '#f4cd4b', zIndex: -1, opacity: 0, ['--d' as string]: '400ms' }} /> : null}
      {prev !== null ? <span key={'o' + shown} aria-hidden className="dc-anim dc-roll-out dc-ease-out dc-fwd" style={{ gridArea: '1 / 1', ...roll }}><span style={face}>{prev}</span></span> : null}
      <span key={'n' + shown} className={prev !== null ? 'dc-anim dc-roll-in dc-ease-out' : undefined} style={{ gridArea: '1 / 1', ...roll }}><span style={face}>{shown}</span></span>
    </span>
  )
}
