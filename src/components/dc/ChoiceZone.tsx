// Round A 6 (final_A/dc-pass, design/dcp-a.js s6*): a choice a card asks. The drop zone across the top (the picked
// cards land in it with ↩ BACK, the empty places dashed, the count, the card that asked on its corner, tap to read),
// red and torn when the cards are destroyed; under it the cards to pick from, three across, portrait, a picked card
// leaving a dashed ghost (IN THE PILE ↑, TORN ↑) so the hand never reflows under your thumb.
import type React from 'react'
import type { CardFaceData } from './types'
import { CardArt } from './CardArt'
import { CardFace } from './CardFace'
import { RaysLayer } from './Frame'
import { color, font, radius, typeColor } from './tokens'
import { viewH } from '../../design/simulate'

const TORN = 'polygon(0 0,100% 0,100% 92%,94% 100%,88% 93%,81% 100%,74% 92%,67% 100%,60% 93%,53% 100%,46% 92%,39% 100%,32% 93%,25% 100%,18% 92%,11% 100%,5% 93%,0 100%)'

/** Where the picked cards go, in the zone's words. */
export function zoneWords(verb: string, limit: number, may: boolean): string {
  const v = verb.toUpperCase()
  if (v.startsWith('DISCARD')) return 'INTO YOUR DISCARD PILE'
  if (v.startsWith('DESTROY')) return (may ? 'DESTROY UP TO ' : 'DESTROY ') + limit + ' · GONE FOR GOOD'
  if (v.includes('TOP')) return 'BACK ON TOP OF YOUR DECK'
  if (v.includes('HAND')) return 'INTO YOUR HAND'
  return v
}

export function DropZone({ source, verb, words, picked, limit, onBack, onReadSource, destroy }: {
  source: CardFaceData; verb: string; words: string; picked: { key: string; card: CardFaceData }[]; limit: number
  onBack: (key: string) => void; onReadSource?: () => void; destroy: boolean
}) {
  const tight = viewH() < 700
  const w = tight ? 70 : 84, h = tight ? 100 : 118
  const empty = Math.max(0, Math.min(limit, 3) - picked.length)
  const mini = (card: CardFaceData, st?: React.CSSProperties) => <CardFace card={card} variant="mini" riseBand={false} nameSize={12.5} style={{ width: w, height: h, boxShadow: '3px 3px 0 #000', ...st }} />
  return (
    <div style={{ flex: 'none', position: 'relative', overflow: 'hidden', margin: '0 -12px', padding: destroy ? '12px 12px 20px' : '12px 12px 16px', display: 'flex', alignItems: 'center', gap: 12,
      background: destroy ? color.alarm : color.ink, color: color.card, ...(destroy ? { clipPath: TORN } : {}) }}>
      <RaysLayer a={destroy ? '#c51f1c' : '#2b2119'} b={destroy ? '#d8392f' : '#3a2e24'} />
      <div style={{ position: 'relative', display: 'flex', gap: 6, flex: 'none' }}>
        {picked.slice(-3).map((c, i) => (
          <div key={c.key} style={{ position: 'relative', transform: `rotate(${[-4, 3, -2][i]}deg)` }}>
            {mini(c.card)}
            {destroy ? <span aria-hidden style={{ position: 'absolute', left: '50%', top: '42%', transform: 'translate(-50%,-50%) rotate(-12deg)', fontFamily: font.display, fontSize: 24, color: color.gold, WebkitTextStroke: '1.5px ' + color.ink, letterSpacing: '.03em', whiteSpace: 'nowrap' }}>RRRIP!</span> : null}
            <button onClick={() => onBack(c.key)} style={{ position: 'absolute', left: '50%', bottom: -8, transform: 'translateX(-50%)', height: 26, padding: '0 9px', borderRadius: 13, border: '2px solid ' + color.ink, background: color.card, color: color.ink, fontFamily: font.display, fontSize: 13, letterSpacing: '.04em', whiteSpace: 'nowrap', cursor: 'pointer' }}>↩ BACK</button>
          </div>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <div key={'e' + i} style={{ width: w, height: h, flex: 'none', border: '2.5px dashed ' + color.mutedOnInk, borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, color: color.mutedOnInk, fontFamily: font.body, fontWeight: 700, fontSize: 12, lineHeight: 1.25, textAlign: 'center', padding: 4, boxSizing: 'border-box' }}>
            <span style={{ width: 28, height: 28, borderRadius: '50%', border: '2px dashed currentColor', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 17 }}>{picked.length + i + 1}</span>
            {i === 0 ? 'Tap a card in your hand' : null}
          </div>
        ))}
      </div>
      <div style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, lineHeight: 1.25, letterSpacing: '.04em', color: destroy ? color.card : color.mutedOnInk }}>{words}</span>
        <span style={{ fontFamily: font.display, fontSize: tight ? 26 : 30, lineHeight: 1, letterSpacing: '.03em', color: color.gold }}>{picked.length} OF {limit}</span>
        <span className="sr-only">{verb}</span>
      </div>
      <div role={onReadSource ? 'button' : undefined} aria-label={'Read ' + source.name} onClick={onReadSource}
        style={{ position: 'relative', flex: 'none', transform: 'rotate(4deg)', cursor: onReadSource ? 'pointer' : undefined }}>
        {mini(source, { width: tight ? 62 : 70, height: tight ? 88 : 98 })}
        {onReadSource ? <span style={{ position: 'absolute', left: '50%', bottom: -8, transform: 'translateX(-50%)', height: 24, padding: '0 8px', borderRadius: 12, border: '2px solid ' + color.ink, background: color.ink, color: color.card, display: 'flex', alignItems: 'center', fontFamily: font.display, fontSize: 12, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>TAP TO READ</span> : null}
      </div>
    </div>
  )
}

/** A card to pick, stood up (the choice's hcd): cost and name, the picture, the text unless compact, READ. */
function PickTile({ card, compact, anchor, onPress, onRead }: { card: CardFaceData; compact: boolean; anchor: string; onPress: () => void; onRead?: () => void }) {
  const a = typeColor[card.type] ?? color.card
  return (
    // data-dc: the motion's anchor (a card turned over lands here, a discard flies from here), as the hand's tiles
    <div role="button" aria-label={card.name} onClick={onPress} data-dc={anchor} style={{ position: 'relative', minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', cursor: 'pointer',
      background: color.card, color: color.ink, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: '3px 3px 0 #000' }}>
      <div style={{ flex: 'none', height: compact ? 22 : 26, display: 'flex', alignItems: 'center', gap: 4, paddingRight: 4, borderBottom: '2px solid ' + color.ink, background: `color-mix(in oklch, ${a} 40%, ${color.card})` }}>
        <span style={{ width: compact ? 20 : 24, height: '100%', flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRight: '2px solid ' + color.ink, background: color.white, fontFamily: font.display, fontSize: compact ? 15 : 17 }}>{card.cost}</span>
        <span style={{ flex: 1, minWidth: 0, fontFamily: font.display, fontSize: compact ? 12 : 14, letterSpacing: '.02em', lineHeight: 0.9, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{card.name.toUpperCase()}</span>
      </div>
      <CardArt cardId={card.id} type={card.type} iconSize={34} style={{ flex: '1 1 0', minHeight: 24, borderBottom: compact ? 0 : '2px solid ' + color.ink }} />
      {compact ? null : <div style={{ flex: 'none', maxHeight: 68, overflow: 'hidden', padding: '4px 5px 30px', fontFamily: font.body, fontWeight: 700, fontSize: 11.5, lineHeight: 1.25 }}>{card.text || '(No effect)'}</div>}
      {onRead ? <button onClick={e => { e.stopPropagation(); onRead() }} style={{ position: 'absolute', right: -2, bottom: -2, width: compact ? 44 : 48, height: compact ? 26 : 28, zIndex: 3, border: 0, borderRadius: '6px 0 4px 0', background: color.ink, color: color.card, fontFamily: font.display, fontSize: compact ? 13 : 14, letterSpacing: '.04em', cursor: 'pointer' }}>READ</button> : null}
    </div>
  )
}

/** The cards to pick from: three across with their text up to six, three across compact up to nine, four across
 *  after; a picked card leaves its ghost. */
export function PickGrid({ cards, selected, ghost, onToggle, onRead }: {
  cards: { key: string; card: CardFaceData }[]; selected: string[]; ghost: string; onToggle: (key: string) => void; onRead?: (key: string) => void
}) {
  const n = cards.length
  const cols = n >= 10 ? 4 : 3
  const compact = n > 6
  const tight = viewH() < 700
  const rowMin = compact ? (tight ? 100 : 118) : tight ? 150 : 200
  return (
    <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: `minmax(${rowMin}px, ${Math.round(rowMin * 1.15)}px)`, gap: 8, alignContent: 'start', padding: '2px 2px 6px' }}>
      {cards.map(c => selected.includes(c.key)
        ? <div key={c.key} style={{ border: '2.5px dashed #b9ad9a', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 12, color: color.muted, cursor: 'pointer' }} onClick={() => onToggle(c.key)}>{ghost}</div>
        : <PickTile key={c.key} anchor={'hand:' + c.key} card={c.card} compact={compact} onPress={() => onToggle(c.key)} {...(onRead ? { onRead: () => onRead(c.key) } : {})} />)}
    </div>
  )
}
