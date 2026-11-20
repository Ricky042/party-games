// 7 Wonders Duel: a card read from the tree. It pops out of its place (a takeable one's in the front row) to the middle
// of the screen, and closes back there; a card with others over it goes back the way Middle-earth's does (docs/decisions.md #205–209): it flies to rest
// clear above them, then slides down behind a still edge along their tops.

import { useLayoutEffect, useRef, useState } from 'react'
import type { Age, Card } from '../../types/duel'
import type { SlotView } from './view'
import { AGE_SHAPES } from './shapes'
import { FrontCard, LiftedCard, MapCard, liftedHeight } from './Faces'
import { Btn, useSkin } from './Scene'
import { TYPE } from './skin'
import { LABEL_FONT } from './glyphs'
import { useTableGeo } from './Play'
import { MiniTile } from './nile/TableTab'
import { miniPlan, treeWidth } from './Pieces'
import { EASE, an, boxIn, ringOf, tuckPath } from '../lotr/motion'
import type { Box, Cover } from '../lotr/motion'


/** The tree's minis over one of its slots, rings and corners included, in that slot's px. */
function coversOf(root: HTMLElement, age: Age, slots: SlotView[], i: number): Cover[] {
  const tile = (j: number) => root.querySelector<HTMLElement>(`[data-tile="${j}"]`)
  const a = tile(i)?.getBoundingClientRect()
  if (!a) return []
  const shape = AGE_SHAPES[age]
  const out: Cover[] = []
  slots.forEach((s, j) => {
    const el = s.taken || shape[j].row <= shape[i].row ? null : tile(j)
    if (!el) return
    const b = el.getBoundingClientRect()
    const look = el.firstElementChild ? getComputedStyle(el.firstElementChild) : null
    const ring = look ? ringOf(look.boxShadow) : 0
    const x0 = b.left - ring - a.left, x1 = b.right + ring - a.left, y = b.top - ring - a.top
    if (x0 < a.width && x1 > 0 && y < a.height) out.push({ x0, x1, y, r: (parseFloat(look?.borderTopLeftRadius ?? '') || 0) + ring })
  })
  return out
}

export function TreeRead({ age, slots, i, card, line, onClosed }: { age: Age; slots: SlotView[]; i: number; card: Card; line: string; onClosed: () => void }) {
  const skin = useSkin()
  const P = useTableGeo()
  const root = useRef<HTMLDivElement>(null)
  const cardEl = useRef<HTMLDivElement>(null)
  const smallWindow = useRef<HTMLDivElement>(null)
  const smallEl = useRef<HTMLDivElement>(null)
  const [from, setFrom] = useState<Box | null>(null)
  const [closing, setClosing] = useState(false)
  const width = Math.min(236, P.W - 64)
  const height = liftedHeight(width)
  const to = { x: Math.round((P.W - width) / 2), y: Math.max(P.inset.top + 56, Math.round((P.H - height - 96) / 2)), w: width, h: height }
  const table = () => root.current?.parentElement ?? null
  const measure = () => boxIn(table(), table()?.querySelector(slots[i].accessible ? `[data-front="${i}"]` : `[data-tile="${i}"]`))
  const origin = { transformOrigin: '0 0' }
  const small = (b: Box) => `translate(${b.x - to.x}px,${b.y - to.y}px) scale(${b.w / to.w},${b.h / to.h})`

  useLayoutEffect(() => { setFrom(measure()) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // it travels from its place in the tree and grows (420 settle), as a Middle-earth card does
  useLayoutEffect(() => {
    if (from) an(cardEl.current, [{ transform: small(from), ...origin }, { transform: 'none', ...origin }], 420, 0, 'settle')
  }, [from]) // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    const el = cardEl.current, se = smallEl.current, t = table()
    if (!closing || !el || !se || !from || !t) return
    const big = `translate(${to.x - from.x}px,${to.y - from.y}px) scale(${to.w / from.w},${to.h / from.h})`
    const covers = coversOf(t, age, slots, i)
    const flights: (Animation | null)[] = []
    if (covers.length) {
      // up to rest clear above the minis over it (420), a fall to their top edge (70), then in (200); the window it
      // travels in closes to that edge while it's clear of them and stays still, so it can't show over them
      const lift = Math.max(0, from.h - Math.min(...covers.map(c => c.y)))
      const CLEAR = 20, TOTAL = 690
      const at = 420 / TOTAL, touch = 490 / TOTAL
      const above = (up: number) => `translate(${from.x - to.x}px,${from.y - up - to.y}px) scale(${from.w / to.w},${from.h / to.h})`
      flights.push(an(el, [{ transform: 'none', easing: EASE.slide, ...origin }, { transform: above(lift + CLEAR), easing: EASE.in, offset: at, ...origin },
        { transform: above(lift), easing: EASE.settle, offset: touch, ...origin }, { transform: small(from), ...origin }], TOTAL, 60, 'linear'))
      flights.push(an(el, [{ opacity: 1 }, { opacity: 1, offset: at * 0.55 }, { opacity: 0, offset: at * 0.85 }, { opacity: 0 }], TOTAL, 60, 'linear'))
      flights.push(an(se, [{ transform: big, easing: EASE.slide, ...origin }, { transform: `translateY(${-lift - CLEAR}px)`, easing: EASE.in, offset: at, ...origin },
        { transform: `translateY(${-lift}px)`, easing: EASE.settle, offset: touch, ...origin }, { transform: 'none', ...origin }], TOTAL, 60, 'linear'))
      flights.push(an(se, [{ opacity: 0 }, { opacity: 0, offset: at * 0.5 }, { opacity: 1, offset: at * 0.8 }, { opacity: 1 }], TOTAL, 60, 'linear'))
      const shut = (at + touch) / 2, cut = tuckPath(covers, from.w, from.h, lift + CLEAR)
      flights.push(an(smallWindow.current, [{ clipPath: 'none' }, { clipPath: 'none', offset: shut }, { clipPath: cut, offset: shut }, { clipPath: cut }], TOTAL, 60, 'linear'))
    } else {
      flights.push(an(el, [{ transform: 'none', ...origin }, { transform: small(from), ...origin }], 540, 60, 'settle'))
      flights.push(an(el, [{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0, offset: 0.6 }, { opacity: 0 }], 540, 60, 'linear'))
      flights.push(an(se, [{ transform: big, ...origin }, { transform: 'none', ...origin }], 540, 60, 'settle'))
      flights.push(an(se, [{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 1, offset: 0.55 }, { opacity: 1 }], 540, 60, 'linear'))
    }
    Promise.all(flights.map(a => a?.finished.catch(() => null))).then(onClosed)
  }, [closing]) // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => { if (from) setClosing(true); else onClosed() }
  const plan = P.mini ?? miniPlan(age, treeWidth(P.map.w), P.map.h)
  return (
    <div ref={root} style={{ position: 'absolute', inset: 0, zIndex: 35, visibility: from ? undefined : 'hidden' }}>
      <div onClick={closing ? undefined : close} className={closing ? 'pg-7w-fade-away' : 'pg-7w-scrim'} style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(10,6,8,.72) 55%, rgba(10,6,8,.94) 80%)' }} />
      <div ref={cardEl} style={{ position: 'absolute', left: to.x, top: to.y, width: to.w, height: to.h, pointerEvents: 'none' }}>
        <LiftedCard card={card} width={width} />
      </div>
      <div className={closing ? 'pg-7w-fade-away' : 'pg-7w-buttons'} style={{ position: 'absolute', left: 16, right: 16, top: to.y + height + 10, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, pointerEvents: closing ? 'none' : undefined }}>
        <div role="status" style={{ ...LABEL_FONT, fontSize: TYPE.lead, fontWeight: 650, color: skin.ink, textAlign: 'center' }}>{line}</div>
        <Btn kind="quiet" label="Put it back" onClick={close} />
      </div>
      {closing && from && (
        <div ref={smallWindow} style={{ position: 'absolute', left: from.x, top: from.y, width: from.w, height: from.h, pointerEvents: 'none' }}>
          <div ref={smallEl} style={{ position: 'absolute', left: 0, top: 0, width: from.w, height: from.h, opacity: 0 }}>
            {slots[i].accessible
              ? <FrontCard card={card} cost={slots[i].cost} width={from.w} dim cover={slots[i].cover} />
              : P.mini ? <MiniTile card={card} state="up" w={plan.w} h={plan.h} band={plan.band} />
              : <MapCard card={card} age={age} width={plan.w} height={plan.h} band={plan.band} state="up" style={{ left: 0, top: 0 }} />}
          </div>
        </div>
      )}
    </div>
  )
}
