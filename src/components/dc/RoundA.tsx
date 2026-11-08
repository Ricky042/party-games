// Round A's shared parts (final_A/dc-pass, Round A, design/dcp-a.js): the result tag (a word with an arrow, never
// colour alone), the news line (the card it happened to, whose card did it, the sentence, the result), a count chip,
// and the stamp. The news sheet, the recap, the log and the choices draw with these.
import type React from 'react'
import type { CardFaceData, HeroId } from './types'
import type { ResultTag } from './view'
import { CardFace } from './CardFace'
import { HeroDisc } from './marks'
import { color, font } from './tokens'

const BLUE = '#1c7abb'

/** A result tag (24): loss red, gain gold, neutral white, no effect blue. */
export function ResultTagView({ tag, small }: { tag: ResultTag; small?: boolean }) {
  const [word, look] = tag
  const bg = look === 'loss' ? color.alarm : look === 'gain' ? color.gold : look === 'ok' ? BLUE : color.white
  const fg = look === 'loss' || look === 'ok' ? color.white : color.ink
  return (
    <span style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 3, height: small ? 22 : 24, padding: small ? '0 5px' : '0 7px', boxSizing: 'border-box', borderRadius: 3,
      border: '2px solid ' + color.ink, background: bg, color: fg, fontFamily: font.body, fontWeight: 700, fontSize: small ? 10.5 : 11, lineHeight: 1, letterSpacing: '.05em', whiteSpace: 'nowrap' }}>{word}</span>
  )
}

/** A small card (the news line's 46 × 64, the log's 34 × 48). */
export function Thumb({ card, w = 46, h = 64, style }: { card: CardFaceData; w?: number; h?: number; style?: React.CSSProperties }) {
  return <CardFace card={card} variant="mini" riseBand={false} nameSize={w < 40 ? 9 : w < 56 ? 10.5 : w < 70 ? 12.5 : 15} style={{ width: w, height: h, boxShadow: '2px 2px 0 ' + color.ink, ...style }} />
}

/** A news line: the card, whose card did it (their disc), what happened, the result tag. `small` for the log. */
export function NewsLine({ card, hero, source, text, tag, small, onPress }: {
  card?: CardFaceData; hero?: HeroId | string; source: string; text: string; tag?: ResultTag; small?: boolean; onPress?: () => void
}) {
  const w = small ? 34 : 46, h = small ? 48 : 64
  return (
    <div role={onPress ? 'button' : undefined} onClick={onPress} style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', gap: small ? 8 : 10, alignItems: 'center', color: color.ink, cursor: onPress ? 'pointer' : undefined,
      ...(small ? { padding: '5px 2px 5px 0', borderBottom: '1.5px solid #cbbd9f' } : { background: color.card, border: '2px solid ' + color.ink, borderRadius: 5, boxShadow: '2px 2px 0 ' + color.ink, padding: '6px 8px 6px 6px' }) }}>
      {card ? <Thumb card={card} w={w} h={h} /> : <div style={{ width: w, height: h, borderRadius: 4, border: '2px solid ' + color.ink, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'repeating-conic-gradient(from -4deg, #2b2119 0 8deg, #3a2e24 8deg 16deg)', color: color.gold, fontFamily: font.display, fontSize: 22 }}>?</div>}
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontFamily: font.display, fontSize: small ? 13 : 15, letterSpacing: '.03em', lineHeight: 1, color: color.muted, whiteSpace: 'nowrap', overflow: 'hidden' }}>
          {hero ? <span style={{ display: 'inline-flex', flex: 'none' }}><HeroDisc hero={hero as HeroId} size={small ? 16 : 18} /></span> : null}{source.toUpperCase()}
        </div>
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: small ? 13 : 14.5, lineHeight: 1.28, marginTop: small ? 2 : 4, textWrap: 'pretty' } as React.CSSProperties}>{text}</div>
      </div>
      {tag ? <ResultTagView tag={tag} small={small} /> : <span />}
    </div>
  )
}

/** A count chip (32): Hand 4, Deck 6; `loss` red (▼ Weakness 1). */
export function StatChip({ children, loss, icon }: { children: React.ReactNode; loss?: boolean; icon?: React.ReactNode }) {
  return (
    <span style={{ height: 32, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 10px', boxSizing: 'border-box', borderRadius: 16, border: '2px solid ' + color.ink, whiteSpace: 'nowrap',
      background: loss ? color.alarm : color.card, color: loss ? color.white : color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 12 }}>{icon}{children}</span>
  )
}

/** A stamp over a card (DISCARDED!, ✓ AVOIDED): the display face in a box, turned. `ok` blue. */
export function Stamp({ children, ok, style }: { children: React.ReactNode; ok?: boolean; style?: React.CSSProperties }) {
  return (
    <span style={{ position: 'absolute', zIndex: 5, fontFamily: font.display, fontSize: 24, letterSpacing: '.05em', lineHeight: 1, color: ok ? BLUE : '#b30006', border: '3px solid currentColor', padding: '3px 8px 0',
      background: 'rgba(246,238,219,.94)', whiteSpace: 'nowrap', left: '50%', top: '40%', transform: 'translate(-50%, -50%) rotate(-14deg)', ...style }}>{children}</span>
  )
}

/** A label row: the display words, a note on the right. */
export function SectionLabel({ children, note, light }: { children: React.ReactNode; note?: React.ReactNode; light?: boolean }) {
  return (
    <div style={{ flex: 'none', height: 22, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <span style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', whiteSpace: 'nowrap', color: light ? color.card : color.ink }}>{children}</span>
      {note ? <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: light ? color.mutedOnInk : color.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{note}</span> : null}
    </div>
  )
}
