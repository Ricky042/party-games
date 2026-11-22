import type React from 'react';
import type { CardFaceData } from './types';
import { CardArt } from './CardArt';
import { TypeMark } from './marks';
import { color, font, night, typeTint } from './tokens';

/** One Location as a pill: its picture in a disc, its name, the house mark. The chip row draws these, and the motion
 *  flies one into the row when a Location is played. */
export function LocationPill({ card, note }: { card: CardFaceData; note?: string }) {
  return (
    <span style={{ color: color.ink, display: 'flex', alignItems: 'center', gap: 6, background: typeTint[card.type], border: '2px ' + (note ? 'dashed ' + night.mysticDeep : 'solid ' + color.ink), borderRadius: 18, boxShadow: '2px 2px 0 ' + color.ink, padding: '2px 10px 2px 2px', whiteSpace: 'nowrap' }}>
      <CardArt cardId={card.id} type={card.type} iconSize={26} dot={3} style={{ width: 30, height: 30, flex: 'none', borderRadius: '50%', border: '1.5px solid ' + color.ink }} />
      <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
        <span style={{ fontFamily: font.display, fontSize: 15, letterSpacing: '.03em', color: color.ink }}>{card.name.toUpperCase()}</span>
        {note ? <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, color: night.mysticDeep }}>{note}</span> : null}
      </span>
      <TypeMark type={card.type} size={12} outline={2.2} />
    </span>
  );
}

/** Your Locations, under the player strip on your turn (Addendum A5). Render nothing when empty. */
export function LocationChips({ locations, onOpen, label, borrowed = [], before }: {
  locations: CardFaceData[]; onOpen?: (id: string) => void
  /** Justice League Dark: "IN FRONT OF YOU" (Ongoing cards), and Locations taken for the turn, dashed with a note */
  label?: [string, string]; borrowed?: { card: CardFaceData; note: string }[]
  /** chips before the cards (your character's ability) */
  before?: React.ReactNode
}) {
  if (!locations.length && !borrowed.length && !before) return null;
  return (
    <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, margin: '-4px 0', overflowX: 'auto' }}>
      {before}
      {locations.length || borrowed.length ? <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, lineHeight: 1.1, letterSpacing: '.08em', flex: 'none' }}>{(label ?? ['YOUR', 'LOCATIONS'])[0]}<br />{(label ?? ['YOUR', 'LOCATIONS'])[1]}</div> : null}
      {locations.map(l => (
        <button key={l.id} data-sfx="cardOpen" data-dc={'location:' + l.id} onClick={() => onOpen?.(l.id)} aria-label={l.name + ', Location. ' + l.text}
          style={{ flex: 'none', minHeight: 44, display: 'flex', alignItems: 'center', background: 'transparent', border: 0, padding: 0, cursor: 'pointer' }}>
          <span data-dc={'locpill:' + l.id} style={{ display: 'flex' }}><LocationPill card={l} /></span>
        </button>
      ))}
      {borrowed.map(b => (
        <button key={'b' + b.card.id} data-sfx="cardOpen" onClick={() => onOpen?.(b.card.id)} aria-label={b.card.name + ', ' + b.note}
          style={{ flex: 'none', minHeight: 44, display: 'flex', alignItems: 'center', background: 'transparent', border: 0, padding: 0, cursor: 'pointer' }}>
          <LocationPill card={b.card} note={b.note} />
        </button>
      ))}
    </div>
  );
}
