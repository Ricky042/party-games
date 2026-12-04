// Lantern Ages (docs/games/wol-ages.md): the Age's structure in the rack's Line-Up place. Our own design in War of
// Light's newsprint look (no handoff): a header (the Age, the cards left, the turn's takes, the Super-Villain as a
// compact tile), then the pyramid, centred in the height left. Rows overlap like 7 Wonders Duel's: each lower row is
// drawn over the one above, half a card across. An uncovered card is the Corps' colour, its name, a cost disc, a gold
// ring when it can be bought now and a +N chip when it can't; a face-up covered card is dimmed; a face-down one is an
// ink back with the Age's numeral. The next card to erode hangs a dashed NEXT OUT tab while nothing has been taken.
import React, { useLayoutEffect, useRef, useState } from 'react'
import type { CardFaceData } from '../types'
import type { LineUpProps } from '../LineUp'
import { CardArt } from '../CardArt'
import { LongPress } from '../Rulings'
import { Shimmer } from '../motion/pieces'
import { color, font, onGround, radius, shadow } from '../tokens'
import { corpsLook } from '../wlLook'

export interface AgesCell {
  slot: number
  row: number
  /** across a span of 6 cards, in cards */
  x: number
  card: CardFaceData
  /** open: uncovered, can be bought; up: face up but covered; down: face down */
  state: 'open' | 'up' | 'down'
  affordable?: boolean
  need?: number
  nextOut?: boolean
  /** how many cards still cover it */
  under?: number
}

export interface AgesView {
  age: 1 | 2 | 3
  rows: number
  left: number
  takes: number
  takesMax: number
  /** the Age began this turn (the gold AGE II BEGINS pill) */
  fresh?: boolean
  cells: AgesCell[]
  /** a covered face-up card tapped: read it */
  onOpenCovered?: (slot: number) => void
}

const ROMAN = ['I', 'II', 'III'] as const
const GAP = 4
const HEAD = 44

export function AgesStructure(p: LineUpProps & { ages: AgesView }) {
  const a = p.ages
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 360, h: 420 })
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // the card: as wide as six fit across (84 at most), 1.32 tall, shorter when the rows wouldn't fit a third of each
  // showing; the rows step down by what the height allows, so a tall phone shows more of every covered card
  const byW = Math.floor((size.w - 5 * GAP) / 6)
  const byH = Math.floor(size.h / (1 + 0.34 * (a.rows - 1)) / 1.32)
  const w = Math.max(40, Math.min(84, byW, byH))
  const h = Math.round(w * 1.32)
  const avail = Math.max(h, size.h)
  const step = a.rows > 1 ? Math.max(0.34 * h, Math.min(h + GAP, (avail - h) / (a.rows - 1))) : 0
  const width = 6 * w + 5 * GAP
  const height = (a.rows - 1) * step + h
  const left0 = Math.max(0, (size.w - width) / 2)
  const top0 = Math.max(0, (size.h - height) / 2)
  const canBuy = a.takes < a.takesMax
  const sv = p.superVillain
  // lower rows over upper ones (they cover them)
  const cells = [...a.cells].sort((x, y) => x.row - y.row || x.x - y.x)
  return (
    <div data-dc="agesStructure" style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ flex: 'none', height: HEAD, display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontFamily: font.display, fontSize: 24, lineHeight: 1, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>AGE {ROMAN[a.age - 1]}</span>
            {a.fresh ? <span data-dc="ageBegins" className="dc-anim dc-slam dc-ease-snap" style={{ background: color.gold, color: color.ink, border: '2px solid ' + color.ink, borderRadius: 12, padding: '2px 7px 1px', fontFamily: font.display, fontSize: 11.5, letterSpacing: '.05em', whiteSpace: 'nowrap' }}>BEGINS</span> : null}
          </div>
          <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11.5, lineHeight: 1, color: onGround.muted, whiteSpace: 'nowrap' }}>
            {a.left} left · Takes <b style={{ color: canBuy || p.readOnly ? 'inherit' : color.alarm }}>{a.takes}/{a.takesMax}</b>
          </span>
        </div>
        <div style={{ flex: 1 }} />
        {sv ? <SvChip sv={sv} readOnly={!!p.readOnly} onOpen={() => p.onOpen?.('superVillain')} onBuy={() => p.onBuy?.('superVillain')} /> : (
          <div style={{ height: HEAD, minWidth: 120, border: '2px dashed ' + onGround.dash, borderRadius: radius.tile, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: onGround.muted }}>No Super-Villains left</div>
        )}
      </div>
      <div ref={box} style={{ flex: '1 1 0', minHeight: 0, position: 'relative' }}>
        {cells.map(c => {
          const left = left0 + c.x * (w + GAP)
          const top = top0 + c.row * step
          const pos: React.CSSProperties = { position: 'absolute', left, top, width: w, height: h, boxSizing: 'border-box' }
          if (c.state === 'down') return (
            <div key={c.slot} aria-label="Face down" style={{ ...pos, background: color.ink, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: '2px 2px 0 rgba(0,0,0,.35)',
              backgroundImage: 'radial-gradient(circle, rgba(244,205,75,.28) 1.2px, transparent 1.6px)', backgroundSize: '6px 6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ minWidth: Math.round(w * 0.42), height: Math.round(w * 0.42), boxSizing: 'border-box', padding: '0 3px', borderRadius: 999, border: '2px solid ' + color.gold, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: font.body, fontWeight: 800, fontSize: Math.round(w * 0.2), lineHeight: 1, letterSpacing: '.02em', color: color.gold }}>{ROMAN[a.age - 1]}</span>
            </div>
          )
          const look = corpsLook(c.card)
          const open = c.state === 'open'
          const ring = open && !p.readOnly && canBuy && c.affordable
          // no takes left this turn: the open cards dim too
          const spent = open && !p.readOnly && !canBuy
          const nameSize = Math.max(9, Math.round(w * (c.card.name.length > 14 ? 0.128 : 0.15)))
          // a covered card shows its name in its top band (its lower part is under the next row)
          const covered = !open
          return (
            <LongPress key={c.slot} onLong={open && p.onLongOpen ? () => p.onLongOpen!(c.slot) : undefined}>
              <div role="button" data-sfx="cardOpen" {...(open ? { 'data-dc': 'lineUp:' + c.slot } : {})}
                aria-label={c.card.name + ', cost ' + c.card.cost + (open ? (ring ? ', you can buy it' : '') : ', covered')}
                onClick={() => (open ? p.onOpen?.(c.slot) : a.onOpenCovered?.(c.slot))}
                style={{ ...pos, display: 'flex', flexDirection: 'column', overflow: 'visible', cursor: 'pointer', color: color.ink,
                  background: look?.ground ?? color.card, border: '2px solid ' + color.ink, borderRadius: radius.tile,
                  boxShadow: ring ? `0 0 0 2.5px ${color.gold}, 0 0 0 4.5px ${color.ink}, 2px 3px 0 rgba(0,0,0,.4)` : open ? '2px 2px 0 rgba(0,0,0,.4)' : 'none',
                  filter: covered ? 'saturate(.45) brightness(.72)' : spent ? 'saturate(.5) brightness(.85)' : undefined, zIndex: ring ? 2 : undefined }}>
                <div style={{ flex: 'none', height: Math.round(h * 0.2), background: look?.bar ?? color.card, borderBottom: '2px solid ' + color.ink, borderRadius: `${radius.tile - 2}px ${radius.tile - 2}px 0 0`, position: 'relative', boxShadow: look?.rule }}>
                  <span style={{ position: 'absolute', left: -6, top: -6, width: 22, height: 22, borderRadius: 11, boxSizing: 'border-box', background: ring ? color.gold : color.white, border: '2px solid ' + color.ink,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 14, lineHeight: 1, zIndex: 1 }}>{c.card.cost}</span>
                  {open && !p.readOnly && !c.affordable && (c.need ?? 0) > 0 ? (
                    <span style={{ position: 'absolute', right: -4, top: -7, background: color.ink, color: color.card, borderRadius: 3, padding: '2px 4px 1px', fontFamily: font.display, fontSize: 11, lineHeight: 1 }}>+{c.need}</span>
                  ) : null}
                  {covered ? (
                    <span style={{ position: 'absolute', left: 16, right: 1, top: 1, bottom: 1, display: 'flex', alignItems: 'center', padding: '0 2px', borderRadius: 2, background: 'rgba(255,255,255,.88)', color: color.ink,
                      fontFamily: font.display, fontSize: Math.max(8.5, Math.round(w * 0.12)), lineHeight: 1, letterSpacing: '-.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.card.name}</span>
                  ) : null}
                </div>
                <CardArt cardId={c.card.id} type={c.card.type} iconSize={Math.round(w * 0.42)} fit focus="center 30%" style={{ flex: '1 1 0', minHeight: 0 }} />
                {covered ? null : <div style={{ flex: 'none', borderTop: '2px solid ' + color.ink, background: look?.light ?? color.card, padding: '2px 3px 2px', fontFamily: font.display, fontSize: nameSize, lineHeight: 1.02,
                  letterSpacing: '.01em', textAlign: 'center', overflow: 'hidden', maxHeight: Math.ceil(nameSize * 1.02 * 2) + 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', borderRadius: `0 0 ${radius.tile - 2}px ${radius.tile - 2}px`, wordBreak: 'break-word' }}>{c.card.name}</div>}
                {c.nextOut ? (
                  <span data-dc="nextOut" style={{ position: 'absolute', left: '50%', top: '42%', transform: 'translateX(-50%)', zIndex: 3, height: 16, display: 'inline-flex', alignItems: 'center', padding: '0 4px', borderRadius: 3,
                    background: color.card, color: color.ink, border: '2px dashed ' + color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 8.5, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>NEXT OUT</span>
                ) : null}
              </div>
            </LongPress>
          )
        })}
      </div>
    </div>
  )
}

/** The Super-Villain as a compact tile beside the Age's header: its price, its name, BUY or what's needed. */
function SvChip({ sv, readOnly, onOpen, onBuy }: { sv: NonNullable<LineUpProps['superVillain']>; readOnly: boolean; onOpen: () => void; onBuy: () => void }) {
  const down = sv.faceDown || !sv.card
  return (
    <div role="button" data-sfx="cardOpen" data-dc="superVillain" aria-label={down ? 'Next Super-Villain, face down' : sv.card!.name + ', Super-Villain, cost ' + sv.card!.cost}
      onClick={() => (!down ? onOpen() : undefined)}
      style={{ flex: '0 1 auto', minWidth: 0, maxWidth: 210, height: HEAD, background: color.ink, color: color.card, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.stack, display: 'flex', alignItems: 'stretch', overflow: 'hidden',
        opacity: !readOnly && !sv.affordable && !sv.strike && (sv.need ?? 0) > 0 ? 0.7 : 1 }}>
      <div style={{ width: 28, flex: 'none', background: color.white, color: color.ink, borderRight: '2px solid ' + color.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 19, lineHeight: 1 }}>
        {down ? '?' : sv.card!.cost}
        {sv.surcharge && !down ? <span style={{ fontSize: 10, background: color.gold, border: '1.5px solid ' + color.ink, borderRadius: 3, padding: '1px 2px 0', marginTop: 1 }}>+{sv.surcharge}</span> : null}
      </div>
      <div style={{ flex: 1, minWidth: 0, padding: '3px 6px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2 }}>
        <div style={{ fontFamily: font.display, fontSize: 13.5, lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{down ? 'NEXT VILLAIN' : sv.card!.name.toUpperCase()}</div>
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10, lineHeight: 1, color: color.mutedOnInk, whiteSpace: 'nowrap' }}>{down ? sv.count + ' left' : sv.card!.vp + ' VP · ' + (sv.count - 1) + ' more'}</div>
      </div>
      {!readOnly && !down ? (sv.affordable
        ? <div role="button" data-sfx="press" aria-label={'Defeat ' + sv.card!.name} onClick={ev => { ev.stopPropagation(); onBuy() }} style={{ width: 38, flex: 'none', background: color.gold, color: color.ink, borderLeft: '2px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 13, position: 'relative', overflow: 'hidden', cursor: 'pointer' }}>BUY<Shimmer /></div>
        : <div style={{ width: 38, flex: 'none', borderLeft: '2px dashed ' + color.card, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
            <span style={{ fontFamily: font.display, fontSize: 14, lineHeight: 1 }}>+{sv.need}</span>
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 8.5, lineHeight: 1 }}>{sv.strike ? 'STRIKE' : 'NEEDED'}</span>
          </div>) : null}
    </div>
  )
}
