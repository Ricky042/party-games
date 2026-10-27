// Duel for Middle-earth, round 2: a number that rolls when it changes (M40): the old one slides up and out, the new
// one slides up in (160 land); a coin pops 1 → 1.14 → 1 (200 land). Under reduced motion the number swaps.
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { an } from './motion'

export function Roll({ value, style, popEl }: { value: number | string; style?: CSSProperties; popEl?: () => HTMLElement | null }) {
  const [old, setOld] = useState<number | string | null>(null)
  const prev = useRef(value)
  const nu = useRef<HTMLSpanElement>(null)
  const ol = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (prev.current === value) return
    setOld(prev.current)
    prev.current = value
  }, [value])
  useLayoutEffect(() => {
    if (old == null) return
    const down = typeof value === 'number' && typeof old === 'number' && value < old
    const dir = down ? -1 : 1
    an(nu.current, [{ transform: `translateY(${70 * dir}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 160, 0, 'land')
    const a = an(ol.current, [{ transform: 'none', opacity: 1 }, { transform: `translateY(${-70 * dir}%)`, opacity: 0 }], 160, 0, 'land')
    const pop = popEl?.()
    if (pop) an(pop, [{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], 200, 0, 'land')
    const t = window.setTimeout(() => setOld(null), 200)
    if (!a) setOld(null)
    return () => clearTimeout(t)
  }, [old]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span style={{ position: 'relative', display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', ...style }}>
      <span ref={nu} style={{ display: 'inline-block' }}>{value}</span>
      {old != null && <span ref={ol} aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, textAlign: 'center' }}>{old}</span>}
    </span>
  )
}

/** A coin whose number rolls (the bars' coins, M12 and M40). */
export function RollCoin({ n, size }: { n: number; size: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  return (
    <span ref={ref} className="coin" style={{ '--s': `${size}px` } as CSSProperties}>
      <Roll value={n} popEl={() => ref.current} />
    </span>
  )
}
