// The card lookup (every set): RULINGS under a card read in full opens a cream sheet with what its keywords mean and
// the rulings this app plays it by (data/dcRulings.ts); a long press on a card in the Line-Up or the log opens the card
// with the sheet already up. Not from a design round: built from the Newsstand's sheet, pill and type parts.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { CardFaceData } from './types'
import { CardArt } from './CardArt'
import { mo } from './Frame'
import { color, dcWord, font, radius, typeColor, typeLabel } from './tokens'
import { hasRulings, rulingsFor, type CardRulings, type DcRulesSet } from '../../data/dcRulings'

/** Over the card view (44), the log sheets (63, 64) and the full log (46, 47). */
const Z = 90
/** How long after opening a tap can't close the sheet (the lift of the long press that opened it). */
const GRACE = 350

/** RULINGS › in a card's footer slot, and the sheet it opens. Nothing when the card has no keyword or ruling.
 *  Controlled (`open`, `onOpen`, `onClose`) or not (it keeps its own; `startOpen` opens it at once). */
export function RulingsButton({ card, set, open, onOpen, onClose, startOpen }: {
  card: CardFaceData
  /** the table's set: it picks a keyword's wording */
  set?: DcRulesSet
  open?: boolean
  onOpen?: () => void
  onClose?: () => void
  startOpen?: boolean
}) {
  const [own, setOwn] = useState(!!startOpen)
  const r = rulingsFor(card, set)
  if (!hasRulings(r)) return null
  const shown = open ?? own
  const terms = r.keywords.map(k => dcWord(k.term))
  return (
    <>
      <button type="button" data-sfx="sheetOpen" data-dc="rulings" aria-label={'Rulings for ' + card.name} aria-expanded={shown}
        onClick={ev => { ev.stopPropagation(); if (open === undefined) setOwn(true); onOpen?.() }}
        style={{ alignSelf: 'stretch', minHeight: 44, margin: '-6px 0 -4px', padding: 0, border: 0, background: 'transparent', color: 'inherit', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', textAlign: 'left' }}>
        <span style={{ flex: 'none', height: 30, display: 'inline-flex', alignItems: 'center', padding: '0 11px', borderRadius: radius.pill, border: '2px solid currentColor',
          fontFamily: font.display, fontSize: 16, letterSpacing: '.06em', lineHeight: 1, whiteSpace: 'nowrap' }}>RULINGS ›</span>
        {terms.length ? <span style={{ flex: 1, minWidth: 0, fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.2, opacity: 0.8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{terms.join(' · ')}</span> : null}
      </button>
      {shown ? <RulingsSheet card={card} rulings={r} onClose={() => { if (open === undefined) setOwn(false); onClose?.() }} /> : null}
    </>
  )
}

/** The sheet: the card's picture and name, its keywords (the term in the display face, then what it means), then the
 *  rulings as bullet lines. It scrolls; ✕ or the dark above it closes it. Drawn on the page's body so the card view's
 *  motion (a transform) doesn't hold it. */
export function RulingsSheet({ card, rulings, onClose: close }: { card: CardFaceData; rulings: CardRulings; onClose: () => void }) {
  // opened by a long press, the finger's lift still sends a click: the card it was on has gone (the zoom took its place),
  // so that click lands here. Closing is ignored until GRACE ms after the sheet is up.
  const openedAt = useRef<number | null>(null)
  useEffect(() => { openedAt.current = performance.now() }, [])
  const onClose = () => { const t = openedAt.current; if (t !== null && performance.now() - t >= GRACE) close() }
  // the dark only closes on a press that began on it (a press held past GRACE still lifts here)
  const pressed = useRef(false)
  const label = (text: string) => (
    <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11.5, letterSpacing: '.1em', color: color.muted, padding: '2px 0 6px' }}>{text}</div>
  )
  return createPortal(
    // a tap inside never reaches what's under it in the tree (the reading view's own tap-to-close)
    <div data-dc="rulingsSheet" onClick={ev => ev.stopPropagation()} onPointerDown={ev => { ev.stopPropagation(); pressed.current = true }} style={{ position: 'fixed', inset: 0, zIndex: Z }}>
      <div aria-hidden data-sfx="sheetClose" onClick={() => { if (pressed.current) onClose() }} style={{ position: 'absolute', inset: 0, background: 'rgba(43,33,25,.72)' }} />
      <div role="dialog" aria-label={'Rulings: ' + card.name} className="dc-anim dc-rise dc-ease-out"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: 'calc(100% - var(--pg-safe-top, env(safe-area-inset-top, 0px)) - 56px)', display: 'flex', flexDirection: 'column',
          background: color.card, color: color.ink, borderTop: '2.5px solid ' + color.ink, borderRadius: radius.sheet + 'px ' + radius.sheet + 'px 0 0', boxShadow: '0 -4px 0 rgba(43,33,25,.18)',
          ...mo({ '--d': '220ms', '--y': '60px' }) }}>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12, padding: '14px 14px 10px', borderBottom: '2px solid ' + color.ink }}>
          <CardArt cardId={card.id} type={card.type} iconSize={26} fit style={{ flex: 'none', width: 44, height: 44, border: '2px solid ' + color.ink, borderRadius: radius.tile, position: 'relative', overflow: 'hidden' }} />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: font.body, fontWeight: 700, fontSize: 11.5, letterSpacing: '.1em', color: color.muted }}>
              {typeLabel[card.type] ? <i aria-hidden style={{ width: 10, height: 10, borderRadius: 2, background: typeColor[card.type], border: '1.5px solid ' + color.ink, flex: 'none' }} /> : null}
              RULINGS{typeLabel[card.type] ? ' · ' + typeLabel[card.type].toUpperCase() : ''}
            </div>
            <div style={{ fontFamily: font.display, fontSize: card.name.length > 20 ? 24 : 28, lineHeight: 0.95, letterSpacing: '.03em', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</div>
          </div>
          <button type="button" onClick={onClose} data-sfx="sheetClose" aria-label="Close" style={{ width: 44, height: 44, flex: 'none', border: '2px solid ' + color.ink, borderRadius: '50%', background: 'transparent', fontFamily: font.body, fontWeight: 700, fontSize: 20, color: color.ink, cursor: 'pointer' }}>✕</button>
        </div>
        <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', touchAction: 'pan-y', padding: '12px 14px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 20px)', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {rulings.keywords.length ? (
            <section>
              {label('ON THIS CARD')}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {rulings.keywords.map(k => (
                  <div key={k.term} data-dc="rulingsTerm" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div style={{ fontFamily: font.display, fontSize: 21, lineHeight: 1, letterSpacing: '.04em' }}>{dcWord(k.term).toUpperCase()}</div>
                    <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 14.5, lineHeight: 1.3 }}>{k.text}</div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          {rulings.rulings.length ? (
            <section>
              {label('HOW IT PLAYS HERE')}
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {rulings.rulings.map(line => (
                  <li key={line} style={{ display: 'flex', gap: 8, fontFamily: font.body, fontWeight: 600, fontSize: 14.5, lineHeight: 1.3 }}>
                    <span aria-hidden style={{ flex: 'none', width: 7, height: 7, marginTop: 6, background: color.ink, transform: 'rotate(45deg)' }} />
                    <span style={{ flex: 1, minWidth: 0 }}>{line}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** A press held `ms` (450) on what it wraps calls `onLong`; moving more than 8 px or letting go first cancels it. The click
 *  that follows a long press is swallowed, and the phone's own long-press menu is kept off. Draws no box of its own. */
export function LongPress({ onLong, ms = 450, children }: { onLong?: () => void; ms?: number; children: React.ReactNode }) {
  const timer = useRef<number | null>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)
  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
    start.current = null
  }
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current) }, [])
  if (!onLong) return <>{children}</>
  return (
    <div style={{ display: 'contents', WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
      onPointerDown={ev => {
        if (ev.button !== 0) return
        fired.current = false
        clear()
        start.current = { x: ev.clientX, y: ev.clientY }
        timer.current = window.setTimeout(() => { timer.current = null; start.current = null; fired.current = true; onLong() }, ms)
      }}
      onPointerMove={ev => { const s = start.current; if (s && Math.hypot(ev.clientX - s.x, ev.clientY - s.y) > 8) clear() }}
      onPointerUp={clear} onPointerCancel={clear}
      onContextMenu={ev => ev.preventDefault()}
      onClickCapture={ev => { if (fired.current) { fired.current = false; ev.stopPropagation(); ev.preventDefault() } }}>
      {children}
    </div>
  )
}
