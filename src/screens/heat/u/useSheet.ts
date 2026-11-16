import { useRef, useState, type PointerEvent } from 'react'

export const EASE = 'cubic-bezier(.25,.9,.3,1)'
export const HANDLE = 24

/** The sheet's height: three snaps, dragged with a pointer, remembered between visits. */
export function useSheet(snaps: number[], opts: { key?: string; start?: number; force?: number | null }) {
  const [idx, setIdx] = useState<number>(() => {
    if (opts.force != null) return opts.force
    if (opts.key) { try { const v = localStorage.getItem(opts.key); if (v !== null && +v >= 0 && +v < snaps.length) return +v } catch { /* private window */ } }
    return opts.start ?? 1
  })
  const [drag, setDrag] = useState<number | null>(null)
  const st = useRef<{ y: number; h: number; moved: boolean } | null>(null)
  const last = useRef(0)
  const i = Math.min(idx, snaps.length - 1)
  const lo = snaps[0], hi = snaps[snaps.length - 1]
  const commit = (n: number) => { setIdx(n); if (opts.key) { try { localStorage.setItem(opts.key, String(n)) } catch { /* ignore */ } } }
  const handlers = {
    onPointerDown: (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); st.current = { y: e.clientY, h: snaps[i], moved: false }; last.current = snaps[i] },
    onPointerMove: (e: PointerEvent) => {
      const s = st.current
      if (!s) return
      const dy = s.y - e.clientY
      if (Math.abs(dy) > 5) s.moved = true
      if (s.moved) { last.current = Math.max(lo, Math.min(hi, s.h + dy)); setDrag(last.current) }
    },
    onPointerUp: () => {
      const s = st.current
      st.current = null
      if (!s) return
      if (!s.moved) commit((i + 1) % snaps.length)
      else { let b = 0; snaps.forEach((v, k) => { if (Math.abs(v - last.current) < Math.abs(snaps[b] - last.current)) b = k }); commit(b) }
      setDrag(null)
    },
  }
  return { h: drag ?? snaps[i], idx: i, dragging: drag !== null, handlers, setIdx: commit }
}
