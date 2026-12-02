// Harmonies: animal cards and their parts (final_A/harmonies/HANDOFF_HARMONIES.md §7.3–7.5).
//
//   PatternDiagram   a habitat drawn with the board's own stacks, on the card's plate; any of six turns
//   AnimalGlyph      an animal's line drawing (24 grid, stroke only)
//   Ladder           the score ladder: cubes still on the card, uncovered values, the score showing
//   AnimalCard       size 'large' (the card sheet, 240 × 336), 'mini' (the row, 64 × 92), 'held' (your cards, 64 × 88)
//   SpiritCard       a Nature's Spirit (variant): night blue, a rule instead of a ladder
//   FinishedPile     your finished cards, fanned, with what they score
//
// Cards are printed on Bone with ink type (C.bone / C.ink): the system's "face of a card". Nothing is gold or
// Highlighter on a card; a card you can use now is marked on the lamp around it (an accent ring), not on its face.

import type { CSSProperties, ReactNode } from 'react'
import type { AnimalCard as Card, PatternSpace, SpiritCard as Spirit } from '../../types/harmonies'
import { C, T, CARD_EDGE, chalkA } from '../../design/tokens'
import { useGameTheme } from '../../design/theme'
import { ANIMAL_GLYPHS, CARD, TOKENS } from './art'
import { isExtraCard } from '../../data/harmoniesCards'
import { axialToPixel, hexPath, rotateAxial } from './hexGrid'
import { StackGlyph, Cube } from './TokenStack'

const SQ3 = Math.sqrt(3)

/** The small star on our own cards (#127): an ink disc with a bone star, at a card's top-right corner. */
export function NewMark({ size = 13, inside }: { size?: number; inside?: boolean }) {
  return (
    <span aria-hidden style={{ position: 'absolute', top: inside ? 4 : -5, right: inside ? 4 : -5, width: size, height: size, borderRadius: '50%',
      background: CARD.ink, boxShadow: `0 0 0 1.5px ${CARD.face}`, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', zIndex: 1 }}>
      <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 24 24" aria-hidden style={{ display: 'block' }}>
        <path d="M12 2.5l2.8 6.4 6.9.6-5.2 4.6 1.6 6.8L12 17.3l-6.1 3.6 1.6-6.8-5.2-4.6 6.9-.6z" fill={CARD.face} />
      </svg>
    </span>
  )
}

export function AnimalGlyph({ glyph, size = 24, color = CARD.ink, sw }: { glyph: string; size?: number; color?: string; sw?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw ?? (size <= 16 ? 2.1 : size <= 20 ? 1.9 : 1.75)}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ display: 'block', flex: 'none' }}>
      <path d={ANIMAL_GLYPHS[glyph] ?? ANIMAL_GLYPHS.fox} />
    </svg>
  )
}

/** The hex size (at most maxS) that fits a pattern turned `turns` into w × h, and each space's centre. */
export function patternFit(pattern: PatternSpace[], turns: number, w: number, h: number, maxS = 30) {
  const pts = pattern.map(p => { const [q, r] = rotateAxial(p.dq, p.dr, turns); return axialToPixel(q, r, 1) })
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1])
  const spanX = Math.max(...xs) - Math.min(...xs) + 2, spanY = Math.max(...ys) - Math.min(...ys) + SQ3
  const s = Math.min(maxS, w / spanX, h / spanY)
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2
  return { s, pts: pts.map(([x, y]) => [w / 2 + (x - cx) * s, h / 2 + (y - cy) * s] as [number, number]) }
}

/** A habitat: hexes on the plate, each with the stack it needs; the animal's space carries the dashed cube. */
export function PatternDiagram({ pattern, w, h, turns = 0, maxS = 30, plate = true, dark, label }: {
  pattern: PatternSpace[]; w: number; h: number; turns?: number; maxS?: number; plate?: boolean
  /** on the lamp instead of on Bone (the "how this card works" sheet) */
  dark?: boolean
  label?: string
}) {
  const { s, pts } = patternFit(pattern, turns, w - 4, h - 4, maxS)
  return (
    <svg width={w} height={h} viewBox={`-2 -2 ${w} ${h}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ display: 'block', overflow: 'visible', flex: 'none' }}>
      {plate && !dark && <rect x={-2} y={-2} width={w} height={h} rx={6} fill={CARD.plate} />}
      {pattern.map((_, i) => (
        <path key={`h${i}`} d={hexPath(s, Math.max(0.8, s * 0.05))} transform={`translate(${pts[i][0]} ${pts[i][1]})`}
          fill={dark ? '#2C3218' : CARD.rung} stroke={pattern[i].animal ? (dark ? CARD.spiritInk : CARD.ink) : dark ? 'rgba(243,240,231,.25)' : CARD.hexLine}
          strokeWidth={pattern[i].animal ? Math.max(1.5, s * 0.09) : 1} />
      ))}
      {pattern.map((p, i) => (
        <StackGlyph key={`t${i}`} stack={p.stack} s={s} x={pts[i][0]} y={pts[i][1]} cube={p.animal} rim={0.7} full />
      ))}
    </svg>
  )
}

/** The ladder. `cubesLeft` undefined = a card in the row (all its values shown, every cube still on it). */
export function Ladder({ scores, cubesLeft, cell = 16, gap = 3, font = 12, showValuesUnderCubes }: {
  scores: number[]; cubesLeft?: number; cell?: number; gap?: number; font?: number; showValuesUnderCubes?: boolean
}) {
  const placed = cubesLeft == null ? 0 : scores.length - cubesLeft
  return (
    <div aria-hidden style={{ display: 'flex', gap, alignItems: 'flex-end' }}>
      {scores.map((v, i) => {
        const uncovered = cubesLeft != null && i < placed
        const current = uncovered && i === placed - 1
        const covered = cubesLeft != null && !uncovered
        return (
          <span key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
            <span style={{
              width: cell, height: cell, borderRadius: 3, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: current ? CARD.ink : covered ? 'transparent' : CARD.rung, boxShadow: covered ? 'none' : `inset 0 0 0 1px ${CARD.hexLine}`,
              fontFamily: T.label.fontFamily, fontVariationSettings: T.label.fontVariationSettings, fontWeight: 760, fontSize: font, lineHeight: 1,
              color: current ? CARD.face : CARD.ink,
            }}>
              {covered
                ? <svg width={cell} height={cell} viewBox={`${-cell / 2} ${-cell / 2} ${cell} ${cell}`} style={{ display: 'block', overflow: 'visible' }}><Cube cx={0} cy={cell * 0.05} e={cell * 0.42} /></svg>
                : v}
            </span>
            {covered && showValuesUnderCubes && <span style={{ ...T.small, fontSize: 12, lineHeight: '14px', fontWeight: 650, color: CARD.inkSoft }}>{v}</span>}
          </span>
        )
      })}
    </div>
  )
}

export type CardSize = 'large' | 'mini' | 'held' | 'compact' | 'chip'
const CARD_W: Record<CardSize, number> = { large: 240, mini: 64, held: 64, compact: 64, chip: 64 }
const CARD_H: Record<CardSize, number> = { large: 336, mini: 92, held: 88, compact: 72, chip: 48 }
export const cardSize = (size: CardSize) => ({ w: CARD_W[size], h: CARD_H[size] })

/** The token the animal's cube stands on: the top of the stack on the habitat's outlined space. */
export function cardGround(card: Card) {
  const stack = card.pattern.find(p => p.animal)?.stack ?? []
  return stack[stack.length - 1]
}
/** Width of the coloured strip down a card's left edge, which shows that token's colour (as on the printed cards). */
const stripWidth = (size: CardSize) => (size === 'large' ? 12 : 5)

/** What the screen reader hears for a card. */
export function cardLabel(card: Card, cubesLeft?: number): string {
  const hab = card.pattern.map(p => p.stack.length === 1 ? p.stack[0] : `${p.stack.join(' on ')}`).join(', ')
  const placed = cubesLeft == null ? null : card.scores.length - cubesLeft
  const ground = cardGround(card)
  return `${card.name}: ${hab}. ${ground ? `Its cube goes on ${TOKENS[ground].name.toLowerCase()}. ` : ''}Scores ${card.scores.join(', ')}.` + (placed == null ? '' : ` ${placed} of ${card.scores.length} placed.`)
}

/** An animal card. On the lamp it's a Bone card with its thickness; `ring` draws the accent ring round it (a card
 *  you can place a cube from, or the one you picked). The strip down its left edge is the colour of the token its
 *  cube goes on, so a hand can be read at a glance (three blue strips = three cards competing for water). */
export function AnimalCard({ card, size, cubesLeft, ring, dim, onClick, style, children, turns = 0, hook }: {
  card: Card; size: CardSize; cubesLeft?: number; ring?: 'match' | 'picked'; dim?: boolean
  /** a tutorial's guide finds the card by this (data-hm) */ hook?: string
  onClick?: () => void; style?: CSSProperties; children?: ReactNode; turns?: number
}) {
  const { lamp } = useGameTheme()
  const { w, h } = cardSize(size)
  const ground = cardGround(card)
  const strip = ground ? stripWidth(size) : 0
  const radius = size === 'large' ? 14 : 7
  const ringShadow = ring ? `0 0 0 2px ${lamp.table}, 0 0 0 ${ring === 'match' ? 4.5 : 4}px ${ring === 'match' ? lamp.accent : C.chalk}, ` : ''
  const face: CSSProperties = {
    position: 'relative', width: w, height: h, borderRadius: radius, background: CARD.face, color: CARD.ink, padding: `0 0 0 ${strip}px`,
    boxShadow: `${ringShadow}${CARD_EDGE}, 0 2px 0 rgba(31,26,21,.35)`, boxSizing: 'border-box', flex: 'none', overflow: 'visible',
    display: 'flex', flexDirection: 'column', opacity: dim ? 0.45 : 1, textAlign: 'left',
  }
  const inner = size === 'large' ? (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px 0' }}>
        <span style={{ width: 40, height: 40, borderRadius: '50%', background: CARD.plate, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
          <AnimalGlyph glyph={card.glyph} size={28} />
        </span>
        <span style={{ ...T.heading, ...(card.name.length > 10 ? { fontSize: 20, lineHeight: '24px' } : {}), color: CARD.ink, flex: 1, minWidth: 0 }}>{card.name}</span>
      </div>
      <div style={{ margin: '12px 16px 0' }}><PatternDiagram pattern={card.pattern} w={208 - strip} h={150} turns={turns} maxS={34} /></div>
      <div style={{ ...T.small, color: CARD.inkSoft, margin: '8px 16px 0' }}>Habitat, turned any way. The animal’s cube goes on the outlined space.</div>
      <div style={{ flex: 1 }} />
      <div style={{ padding: '0 16px 14px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
        <Ladder scores={card.scores} cubesLeft={cubesLeft} cell={34} gap={6} font={18} showValuesUnderCubes />
      </div>
    </>
  ) : size === 'compact' ? (
    <>
      <div style={{ margin: '4px 3px 0', display: 'flex', justifyContent: 'center' }}>
        <PatternDiagram pattern={card.pattern} w={w - 6 - strip} h={40} turns={turns} maxS={15} plate={false} />
      </div>
      <div style={{ flex: 1 }} />
      <div style={{ padding: '0 3px 5px 4px', display: 'flex', alignItems: 'center', gap: 2 }}>
        <AnimalGlyph glyph={card.glyph} size={14} />
        <span style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}><Ladder scores={card.scores} cubesLeft={cubesLeft} cell={11} gap={1} font={10} /></span>
      </div>
    </>
  ) : size === 'chip' ? (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '5px 5px 0' }}>
        <AnimalGlyph glyph={card.glyph} size={18} />
        <span style={{ fontFamily: T.label.fontFamily, fontVariationSettings: T.label.fontVariationSettings, fontWeight: 760, fontSize: 13, lineHeight: '16px', color: CARD.ink }}>
          {cubesLeft == null ? card.scores[card.scores.length - 1] : card.scores.length - cubesLeft > 0 ? card.scores[card.scores.length - cubesLeft - 1] : '–'}
        </span>
      </div>
      <div style={{ flex: 1 }} />
      <div style={{ padding: '0 3px 5px', display: 'flex', justifyContent: 'center' }}>
        <Ladder scores={card.scores} cubesLeft={cubesLeft} cell={12} gap={1} font={10} />
      </div>
    </>
  ) : (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '5px 5px 0' }}>
        <AnimalGlyph glyph={card.glyph} size={16} />
        <span style={{ fontFamily: T.label.fontFamily, fontVariationSettings: T.label.fontVariationSettings, fontWeight: 760, fontSize: 12, lineHeight: '14px', color: CARD.inkSoft }}>
          {card.scores[card.scores.length - 1]}
        </span>
      </div>
      <div style={{ margin: '2px 3px 0', display: 'flex', justifyContent: 'center' }}>
        <PatternDiagram pattern={card.pattern} w={w - 6 - strip} h={46} turns={turns} maxS={17} plate={false} />
      </div>
      <div style={{ flex: 1 }} />
      <div style={{ padding: '0 3px 5px', display: 'flex', justifyContent: 'center' }}>
        <Ladder scores={card.scores} cubesLeft={cubesLeft} cell={13} gap={card.scores.length > 3 ? 1 : 2} font={card.scores.length > 3 ? 11 : 12} />
      </div>
    </>
  )
  const extra = isExtraCard(card.id)
  const label = cardLabel(card, cubesLeft) + (ring === 'match' ? ' Your board has this habitat.' : '') + (extra ? ' One of our own cards.' : '')
  const mark = extra && <NewMark size={size === 'large' ? 20 : 13} />
  const band = ground && (
    <span aria-hidden style={{
      position: 'absolute', left: 0, top: 0, bottom: 0, width: strip, borderRadius: `${radius}px 0 0 ${radius}px`,
      background: TOKENS[ground].top, boxShadow: `inset -1px 0 0 ${TOKENS[ground].side}`, pointerEvents: 'none',
    }} />
  )
  return onClick
    ? <button type="button" data-hm={hook} className="pg-focus pg-press" onClick={onClick} aria-label={label} style={{ ...face, touchAction: 'manipulation', ...style }}>{band}{inner}{mark}{children}</button>
    : <div role="img" data-hm={hook} aria-label={label} style={{ ...face, ...style }}>{band}{inner}{mark}{children}</div>
}

/** A Nature's Spirit: printed on night blue with bone type, a sunburst of leaves behind the glyph, a rule. */
export function SpiritCard({ spirit, size, onClick, picked, style }: { spirit: Spirit; size: 'large' | 'held'; onClick?: () => void; picked?: boolean; style?: CSSProperties }) {
  const large = size === 'large'
  const w = large ? 240 : 72, h = large ? 336 : 92
  const rays = (r0: number, r1: number) => Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180
    return `M${(Math.cos(a) * r0).toFixed(1)} ${(Math.sin(a) * r0).toFixed(1)}L${(Math.cos(a) * r1).toFixed(1)} ${(Math.sin(a) * r1).toFixed(1)}`
  }).join('')
  const face: CSSProperties = {
    position: 'relative', width: w, height: h, borderRadius: large ? 14 : 7, background: CARD.spirit, color: CARD.spiritInk, flex: 'none',
    boxShadow: `${picked ? `0 0 0 2px #1E2430, 0 0 0 4px ${C.chalk}, ` : ''}0 2px 0 #151829, 0 2px 0 rgba(31,26,21,.35)`, boxSizing: 'border-box',
    display: 'flex', flexDirection: 'column', alignItems: 'center', overflow: 'hidden', textAlign: 'center', padding: 0,
  }
  const g = large ? 44 : 22
  const inner = (
    <>
      <svg width={large ? 120 : 52} height={large ? 120 : 52} viewBox="-60 -60 120 120" aria-hidden style={{ position: 'absolute', top: large ? 6 : -2, left: '50%', marginLeft: large ? -60 : -26 }}>
        <path d={rays(30, 58)} stroke={CARD.spiritInk} strokeOpacity={0.22} strokeWidth={3} strokeLinecap="round" />
        <circle r={27} fill="none" stroke={CARD.spiritInk} strokeOpacity={0.35} strokeWidth={1.5} />
      </svg>
      <div style={{ position: 'relative', marginTop: large ? 44 : 13 }}><AnimalGlyph glyph={spirit.glyph} size={g} color={CARD.spiritInk} /></div>
      {large ? (
        <>
          <div style={{ ...T.heading, fontSize: 22, color: CARD.spiritInk, marginTop: 18, padding: '0 14px' }}>{spirit.name}</div>
          <div style={{ marginTop: 10 }}><PatternDiagram pattern={spirit.pattern} w={170} h={84} maxS={26} dark /></div>
          <div style={{ ...T.body, color: CARD.spiritInk, margin: '8px 16px 0' }}>{spirit.rule}</div>
          <div style={{ ...T.lead, color: CARD.spiritInk, marginTop: 'auto', marginBottom: 14 }}>{spirit.badge ?? `${spirit.points} each`}</div>
        </>
      ) : (
        <>
          <div style={{ marginTop: 8 }}><PatternDiagram pattern={spirit.pattern} w={64} h={30} maxS={12} dark /></div>
          <div style={{ fontFamily: T.label.fontFamily, fontWeight: 760, fontSize: 12, lineHeight: '14px', marginTop: 'auto', marginBottom: 5, whiteSpace: 'nowrap' }}>{spirit.badge ?? `${spirit.points} each`}</div>
        </>
      )}
    </>
  )
  const label = `Nature's Spirit, ${spirit.name}: ${spirit.rule}`
  return onClick
    ? <button type="button" className="pg-focus pg-press" onClick={onClick} aria-label={label} aria-pressed={picked} style={{ ...face, ...style }}>{inner}{isExtraCard(spirit.id) && <NewMark size={large ? 18 : 12} inside />}</button>
    : <div role="img" aria-label={label} style={{ ...face, ...style }}>{inner}{isExtraCard(spirit.id) && <NewMark size={large ? 18 : 12} inside />}</div>
}

/** Finished cards: up to three glyph cards fanned, and their total ("3 · 28"). */
export function FinishedPile({ cards, total, onClick, small }: { cards: Card[]; total: number; onClick?: () => void; small?: boolean }) {
  const shown = cards.slice(small ? -1 : -3)
  const body = (
    <>
      <span style={{ position: 'relative', width: small ? 40 : 46, height: small ? 28 : 56, display: 'block', overflow: small ? 'hidden' : undefined }}>
        {shown.length === 0 && <span style={{ position: 'absolute', inset: 0, borderRadius: 6, border: `1.5px dashed ${chalkA(0.3)}` }} />}
        {shown.map((c, i) => (
          <span key={c.id} style={{ position: 'absolute', left: i * 5, top: (shown.length - 1 - i) * 3, width: 36, height: 48, borderRadius: 5, background: CARD.face, boxShadow: `${CARD_EDGE}, 0 1px 0 rgba(0,0,0,.4)`, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `rotate(${(i - 1) * 4}deg)` }}>
            <AnimalGlyph glyph={c.glyph} size={20} />
          </span>
        ))}
      </span>
      <span style={{ ...T.small, fontSize: 12, lineHeight: '14px', color: chalkA(0.75), marginTop: 4, textAlign: 'center', maxWidth: 58 }}>{cards.length ? `${cards.length} done · ${total}` : 'None done'}</span>
    </>
  )
  const label = cards.length ? `${cards.length} finished ${cards.length === 1 ? 'card' : 'cards'}, ${total} points` : 'No finished cards yet'
  return onClick
    ? <button type="button" className="pg-focus" onClick={onClick} aria-label={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 54, minHeight: 44, padding: '2px 0', background: 'transparent' }}>{body}</button>
    : <div role="img" aria-label={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 54 }}>{body}</div>
}

/** The empty slot where a fourth card could go (dashed, Bone outline). */
export function EmptyCardSlot({ size = 'held', note }: { size?: CardSize; note?: string }) {
  const { w, h } = cardSize(size)
  return (
    <div aria-hidden style={{ width: w, height: h, borderRadius: 7, border: `1.5px dashed ${chalkA(0.28)}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', ...T.small, fontSize: 12, color: chalkA(0.55), textAlign: 'center', padding: 4 }}>
      {note}
    </div>
  )
}

