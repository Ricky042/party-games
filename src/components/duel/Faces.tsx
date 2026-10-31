// 7 Wonders Duel, round 2: the card at the sizes the new screens use (HANDOFF_SEVENWONDERS.md §4).
//   FrontCard  an accessible card in the front row (96–124 wide): colour + mark, one big effect, the cost FOR YOU.
//              No name, no chain, no Age: they're on the lifted card.
//   MapCard    a slot in the tree: all its colour, and in the strip that stays showing what it does, in that colour's ink; its Age's back if face down.
//   LiftedCard the card lifted to the middle of the screen (190–230 wide): everything.
// A painted plaster face; the colour band is the card's colour with its type mark, so colour is never alone.

import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Age, Card } from '../../types/duel'
import type { CostView } from './view'
import { COLOURS, BACKS, CHAINS } from './art'
import { Glyph, Effects, MonoEffects, CostBadge, PrintedCost, ChainTab, effectWords, costLabel, LABEL_FONT } from './glyphs'
import { useSkin } from './Scene'
import { TYPE } from './skin'

export const FRONT_RATIO = 1.36
export const AGE_NUMERAL: Record<Age, string> = { 1: 'I', 2: 'II', 3: 'III' }

export function FrontCard({ card, cost, width, onClick, selected, className, style, dim, cover }: {
  card: Card; cost?: CostView; width: number; onClick?: () => void; selected?: boolean; className?: string; style?: CSSProperties
  /** the card is waiting (it's not your turn): no badge glow, a little dimmer */
  dim?: boolean
  /** how many face-down cards taking it would uncover (a small "reveals 1" tab) */
  cover?: number
}) {
  const skin = useSkin()
  const a = COLOURS[card.colour]
  const h = Math.round(width * FRONT_RATIO)
  const band = Math.round(h * 0.19)
  // "coins per … and points" (Age III's yellow cards) is too wide for one line: two lines, a little smaller
  const twoLines = card.effects.length > 1 && card.effects.some(e => e.kind === 'coinsPer')
  const glyph = Math.round(width * (twoLines ? 0.29 : 0.34))
  const label = `${card.name}, ${a.name}. ${card.effects.map(effectWords).join('. ')}.${cost ? ' ' + costLabel(cost) + '.' : ''}`
  const inner = (
    <span style={{ position: 'absolute', inset: 0, borderRadius: skin.card.radius, overflow: 'hidden', background: skin.card.face, display: 'flex', flexDirection: 'column' }}>
      <span style={{ height: band, flex: 'none', background: a.band, boxShadow: `inset 0 -3px 0 ${a.edge}`, display: 'flex', alignItems: 'center', gap: 5, padding: '0 8px' }}>
        <Glyph d={a.mark} size={Math.round(band * 0.66)} color={a.on} sw={2.2} />
        {width >= 84 && <span style={{ ...LABEL_FONT, fontSize: TYPE.small, lineHeight: 1, fontWeight: 700, color: a.on, whiteSpace: 'nowrap', overflow: 'hidden' }}>{a.short}</span>}
      </span>
      <span style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>
        <Effects effects={card.effects} size={glyph} compact gap={4} wrap style={{ maxWidth: '100%', rowGap: 4 }} />
      </span>
      {cost && <span style={{ flex: 'none', display: 'flex', justifyContent: 'center', paddingBottom: Math.round(h * 0.06) }}>
        <CostBadge cost={cost} size={Math.max(30, Math.round(width * 0.29))} />
      </span>}
      {dim && <span aria-hidden style={{ position: 'absolute', inset: 0, background: 'rgba(15,10,10,.22)' }} />}
    </span>
  )
  const box: CSSProperties = {
    position: 'relative', width, height: h, flex: 'none', padding: 0, border: 'none', background: 'transparent', borderRadius: skin.card.radius,
    boxShadow: selected ? `0 0 0 3px ${skin.ink}, 0 14px 26px rgba(0,0,0,.5)`
      : skin.id === 'carved' ? `0 0 0 1.5px ${skin.card.edge}, inset 0 2px 0 rgba(255,255,255,.4), 0 3px 0 #6E644F, 0 8px 14px rgba(0,0,0,.5)`
      : skin.id === 'plans' ? `0 0 0 1px ${skin.card.ink}, 4px 4px 0 rgba(234,242,255,.18)`
      : `0 0 0 1.5px ${skin.card.edge}, 0 10px 20px rgba(0,0,0,.42)`, ...style,
  }
  const tab = cover ? <span aria-hidden style={{ position: 'absolute', left: '50%', top: -11, transform: 'translateX(-50%)', ...LABEL_FONT, fontSize: TYPE.small, lineHeight: '20px', fontWeight: 700, padding: '0 8px', borderRadius: 999, background: skin.plate, color: skin.plateInk, boxShadow: `0 0 0 1px ${skin.plateEdge}`, whiteSpace: 'nowrap' }}>reveals {cover}</span> : null
  return onClick
    ? <button type="button" className={`pg-focus ${className ?? ''}`} aria-label={label} onClick={onClick} style={{ ...box, cursor: 'pointer', touchAction: 'manipulation' }}>{inner}{tab}</button>
    : <span role="img" aria-label={label} className={className} style={{ ...box, display: 'block' }}>{inner}{tab}</span>
}

/** A card's effects at the strip's size, drawn smaller when they'd be wider than the mini (Age III's yellow cards, the Guilds). */
function FitEffects({ card, size, color, maxW, maxH }: { card: Card; size: number; color: string; maxW: number; maxH: number }) {
  const el = useRef<HTMLSpanElement>(null)
  const [k, setK] = useState(1)
  useLayoutEffect(() => {
    if (el.current) setK(Math.min(1, maxW / el.current.offsetWidth, maxH / el.current.offsetHeight))
  }, [card.id, size, maxW, maxH])
  return (
    <span ref={el} style={{ display: 'inline-flex', flex: 'none', width: 'max-content', transform: k < 1 ? `scale(${k})` : undefined }}>
      <MonoEffects effects={card.effects} size={size} color={color} />
    </span>
  )
}

/** A slot in the tree. `state`: 'open' (you can take it), 'up' (face up, covered), 'down', 'gone'. What it does sits in
 *  its top `band` px, the strip that shows when the row below lies over it. */
export function MapCard({ card, age, guild, width, height, band, state, mark, className, style }: {
  card?: Card; age: Age; guild?: boolean; width: number; height: number; band: number; state: 'open' | 'up' | 'down' | 'gone'
  /** 'reveal': this face-down card would turn over if the lifted card is taken; 'lifted': the lifted card's slot */
  mark?: 'reveal' | 'lifted'
  className?: string; style?: CSSProperties
}) {
  const skin = useSkin()
  const h = height
  const r = Math.max(3, Math.round(width * 0.1))
  if (state === 'gone') return <span aria-hidden style={{ position: 'absolute', width, height: h, borderRadius: r, boxShadow: `inset 0 0 0 1px ${skin.inkSoft}33`, ...style }} />
  const b = BACKS[guild ? 'guild' : age]
  const a = card ? COLOURS[card.colour] : null
  const body = state === 'down' || !a
    ? <span style={{ position: 'absolute', inset: 0, borderRadius: r, background: b.ground, boxShadow: `inset 0 0 0 1.5px ${b.ink}88`, color: b.ink, fontFamily: "'Forum', Georgia, serif" }}>
        <span style={{ position: 'absolute', left: 0, right: 0, top: 0, height: band, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.max(9, band - 5), lineHeight: 1 }}>{guild ? '★' : AGE_NUMERAL[age]}</span>
      </span>
    : <span style={{ position: 'absolute', inset: 0, borderRadius: r, background: a.band, boxShadow: `inset 0 0 0 1.5px ${a.edge}` }}>
        {card && <span style={{ position: 'absolute', left: 0, right: 0, top: 0, height: band, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <FitEffects card={card} size={Math.max(8, band - 4)} color={a.on} maxW={width - 5} maxH={band - 2} />
        </span>}
      </span>
  return (
    <span aria-hidden className={className} style={{ position: 'absolute', width, height: h, borderRadius: r, ...style,
      boxShadow: state === 'open' ? `0 0 0 2px ${skin.ink}` : mark === 'lifted' ? `0 0 0 2px ${skin.you.colour}` : undefined }}>
      {body}
      {mark === 'reveal' && <span style={{ position: 'absolute', inset: -3, borderRadius: r + 3, boxShadow: `0 0 0 2px ${skin.you.colour}`, borderStyle: 'dashed' }} />}
    </span>
  )
}

/** The card lifted: name, type, Age, printed cost, chains, effect in glyphs and words. */
export function LiftedCard({ card, width = 210, className, style }: { card: Card; width?: number; className?: string; style?: CSSProperties }) {
  const skin = useSkin()
  const a = COLOURS[card.colour]
  const k = width / 210
  const h = Math.round(width * 1.3)
  return (
    <div className={className} role="img" aria-label={`${card.name}, ${a.name}, Age ${card.age}. ${card.effects.map(effectWords).join('. ')}.`}
      style={{ position: 'relative', width, height: h, borderRadius: skin.card.radius + 2, background: skin.card.face, overflow: 'hidden', flex: 'none',
        boxShadow: `0 0 0 1.5px ${skin.card.edge}, 0 24px 48px rgba(0,0,0,.55)`, display: 'flex', flexDirection: 'column', ...style }}>
      <div style={{ height: 44 * k, background: a.band, boxShadow: `inset 0 -3px 0 ${a.edge}`, display: 'flex', alignItems: 'center', gap: 8, padding: `0 ${12 * k}px` }}>
        <Glyph d={a.mark} size={26 * k} color={a.on} sw={2} />
        <span style={{ ...LABEL_FONT, fontSize: Math.max(14, 15 * k), fontWeight: 700, color: a.on, flex: 1 }}>{a.name}</span>
        <span style={{ ...skin.display, fontSize: 20 * k, color: a.on }}>{AGE_NUMERAL[card.age]}</span>
      </div>
      <div style={{ ...skin.display, fontSize: Math.max(22, 27 * k), lineHeight: 1.1, color: skin.card.ink, padding: `${10 * k}px ${12 * k}px 0` }}>{card.name}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: `${6 * k}px ${12 * k}px 0`, minHeight: 24 }}>
        <PrintedCost cost={card.cost} size={20 * k} gap={3} />
        {card.chainFrom && <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, ...LABEL_FONT, fontSize: TYPE.small, color: skin.card.inkSoft }}>free with <ChainTab chain={card.chainFrom} size={16} /></span>}
      </div>
      <div style={{ flex: 1, margin: `${10 * k}px ${12 * k}px`, borderRadius: 10, background: `${a.band}1A`, boxShadow: `inset 0 0 0 1px ${a.band}44`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 8 }}>
        <Effects effects={card.effects} size={40 * k} gap={6} wrap />
        <span style={{ ...LABEL_FONT, fontSize: 15, lineHeight: '19px', textAlign: 'center', color: skin.card.ink }}>{card.effects.map(effectWords).join('. ')}.</span>
      </div>
      {card.chainTo && <div style={{ position: 'absolute', right: 10 * k, top: 52 * k, display: 'flex', alignItems: 'center', gap: 4, ...LABEL_FONT, fontSize: TYPE.small, color: skin.card.inkSoft }}>
        gives <ChainTab chain={card.chainTo} gives size={16} /><span style={{ position: 'absolute', width: 0, height: 0 }} title={CHAINS[card.chainTo]?.name} />
      </div>}
    </div>
  )
}

/** A face-down card at front-row size (an opponent's lifted card before it's turned, the deal). */
export function BackCard({ age, guild, width, className, style }: { age: Age; guild?: boolean; width: number; className?: string; style?: CSSProperties }) {
  const skin = useSkin()
  const b = BACKS[guild ? 'guild' : age]
  const h = Math.round(width * FRONT_RATIO)
  return (
    <span aria-hidden className={className} style={{ position: 'relative', display: 'block', width, height: h, borderRadius: skin.card.radius, background: `repeating-radial-gradient(circle at 50% 50%, ${b.ink}55 0 1.5px, transparent 1.5px 8px), ${b.ground}`,
      boxShadow: `inset 0 0 0 4px ${b.ground}, inset 0 0 0 5.5px ${b.ink}88, 0 10px 20px rgba(0,0,0,.42)`, ...style }}>
      <span style={{ position: 'absolute', left: '50%', top: '50%', width: width * 0.46, height: width * 0.46, marginLeft: -width * 0.23, marginTop: -width * 0.23, borderRadius: '50%', background: b.ground, boxShadow: `0 0 0 1.5px ${b.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Forum', Georgia, serif", fontSize: width * 0.22, color: b.ink }}>{guild ? '★' : AGE_NUMERAL[age]}</span>
    </span>
  )
}
