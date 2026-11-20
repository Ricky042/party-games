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
import { COLOURS, BACKS } from './art'
import { MonoEffects, effectWords, costLabel, LABEL_FONT } from './glyphs'
import { useSkin } from './Scene'
import { TYPE } from './skin'
import { viewW } from '../../design/simulate'
import { CardFace, NILE_RATIO } from './nile/CardFace'

export const FRONT_RATIO = NILE_RATIO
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
  const label = `${card.name}, ${a.name}. ${card.effects.map(effectWords).join('. ')}.${cost ? ' ' + costLabel(cost) + '.' : ''}`
  const inner = (
    <span style={{ position: 'absolute', inset: 0, borderRadius: skin.card.radius }}>
      <CardFace card={card} cost={cost} width={width} cover={cover} />
      {dim && <span aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: skin.card.radius, background: 'rgba(15,10,10,.22)' }} />}
    </span>
  )
  const box: CSSProperties = {
    position: 'relative', width, height: h, flex: 'none', padding: 0, border: 'none', background: 'transparent', borderRadius: skin.card.radius,
    boxShadow: selected ? `0 0 0 3px ${skin.ink}, 0 14px 26px rgba(0,0,0,.5)`
      : skin.id === 'carved' ? `0 0 0 1.5px ${skin.card.edge}, inset 0 2px 0 rgba(255,255,255,.4), 0 3px 0 #6E644F, 0 8px 14px rgba(0,0,0,.5)`
      : skin.id === 'plans' ? `0 0 0 1px ${skin.card.ink}, 4px 4px 0 rgba(234,242,255,.18)`
      : `0 0 0 1.5px ${skin.card.edge}, 0 10px 20px rgba(0,0,0,.42)`, ...style,
  }
  const tab = null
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
  if (state === 'gone') return null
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

/** Under a lifted card: its name and what it does in words. */
export const LIFT_CAPTION = 64
/** A lifted card's height: the Nile face, then the caption. */
export const liftedHeight = (width: number) => Math.round(width * NILE_RATIO) + LIFT_CAPTION

/** The card lifted: the Nile face drawn big (art, strip, printed price, chain marks), its name and what it does in words below. */
export function LiftedCard({ card, cost, width = 196, className, style }: { card: Card; cost?: CostView; width?: number; className?: string; style?: CSSProperties }) {
  const skin = useSkin()
  const a = COLOURS[card.colour]
  return (
    <div className={className} role="img" aria-label={`${card.name}, ${a.name}, Age ${card.age}. ${card.effects.map(effectWords).join('. ')}.`}
      style={{ position: 'relative', width, height: liftedHeight(width), flex: 'none', ...style }}>
      <div style={{ filter: 'drop-shadow(0 18px 26px rgba(0,0,0,.55))' }}>
        <CardFace card={card} cost={cost} width={width} logical={180} />
      </div>
      {/* wider than the card (a small card still has room for its name), one line each: nothing wraps into the price below */}
      <div style={{ position: 'absolute', left: '50%', width: Math.min(Math.max(width, 300), viewW() - 32), transform: 'translateX(-50%)', top: Math.round(width * NILE_RATIO) + 6, textAlign: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 8, whiteSpace: 'nowrap', color: skin.ink }}>
          <span style={{ ...skin.display, fontSize: 20, lineHeight: '24px', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{card.name}</span>
          <span style={{ ...LABEL_FONT, fontSize: TYPE.small, color: skin.inkSoft, flex: 'none' }}>{a.short} · Age {AGE_NUMERAL[card.age]}</span>
        </div>
        <div style={{ ...LABEL_FONT, fontSize: TYPE.small, lineHeight: '16px', color: skin.inkSoft, marginTop: 2, textWrap: 'balance' as CSSProperties['textWrap'] }}>{card.effects.map(effectWords).join('. ')}.</div>
      </div>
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
