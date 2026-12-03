import { useEffect, useRef, useState } from 'react'
import { color, font } from './tokens'

/** Play several (the user, 2026-12-03): the hand in pick mode. Over each picked card a gold frame and its number (1
 *  plays first), in the style of the numbered places of a pick whose order matters (ChoiceZone); over a card that can't
 *  be played (a Justice League Dark Weakness, a card Krona's clock locks), an ink veil. It lies over whatever draws the
 *  hand (the base set's grid, Justice League Dark's swiped row), finding each card by its motion anchor (`hand:<key>`),
 *  and follows it as the row scrolls or a card moves; a card scrolled out of its row is left unmarked. Taps go through. */
export function PickMarks({ order, off }: { order: string[]; off: string[] }) {
  const layer = useRef<HTMLDivElement>(null)
  const [boxes, setBoxes] = useState<{ key: string; x: number; y: number; w: number; h: number }[]>([])
  const keys = [...order, ...off].join('|')
  useEffect(() => {
    let raf = 0
    let last = ''
    const measure = () => {
      raf = requestAnimationFrame(measure)
      const el = layer.current
      if (!el) return
      const o = el.getBoundingClientRect()
      const out: typeof boxes = []
      for (const key of keys ? keys.split('|') : []) {
        const card = el.parentElement?.querySelector<HTMLElement>('[data-dc="hand:' + CSS.escape(key) + '"]')
        if (!card) continue
        const r = card.getBoundingClientRect()
        // scrolled out of the row (or the grid): no mark
        const box = card.parentElement?.getBoundingClientRect()
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2
        if (box && (cx < box.left || cx > box.right || cy < box.top || cy > box.bottom)) continue
        out.push({ key, x: Math.round(r.left - o.left), y: Math.round(r.top - o.top), w: Math.round(r.width), h: Math.round(r.height) })
      }
      const sig = JSON.stringify(out)
      if (sig !== last) { last = sig; setBoxes(out) }
    }
    measure()
    return () => cancelAnimationFrame(raf)
  }, [keys])
  const size = 30
  return (
    <div ref={layer} aria-hidden data-dc="pickMarks" style={{ position: 'absolute', inset: 0, zIndex: 5, pointerEvents: 'none' }}>
      {boxes.map(b => {
        const n = order.indexOf(b.key)
        if (n < 0) return (
          <div key={b.key} style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: 6, background: 'rgba(20,14,10,.62)',
            display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ padding: '3px 7px 1px', background: color.ink, color: color.card, border: '1.5px solid ' + color.card, borderRadius: 4,
              fontFamily: font.display, fontSize: 14, letterSpacing: '.04em', lineHeight: 1.1, whiteSpace: 'nowrap' }}>CAN’T PLAY</span>
          </div>
        )
        return (
          <div key={b.key} style={{ position: 'absolute', left: b.x - 3, top: b.y - 3, width: b.w + 6, height: b.h + 6, boxSizing: 'border-box',
            border: '3px solid ' + color.gold, borderRadius: 8, boxShadow: '0 0 0 1.5px ' + color.ink + ', inset 0 0 0 1.5px ' + color.ink }}>
            <span style={{ position: 'absolute', left: -9, top: -9, width: size, height: size, boxSizing: 'border-box', borderRadius: '50%', border: '2.5px solid ' + color.ink,
              background: color.gold, color: color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 19, lineHeight: 1,
              paddingTop: 2, boxShadow: '2px 2px 0 ' + color.ink }}>{n + 1}</span>
          </div>
        )
      })}
    </div>
  )
}
