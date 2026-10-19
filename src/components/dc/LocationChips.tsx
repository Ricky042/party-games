import type { CardFaceData } from './types';
import { CardArt } from './CardArt';
import { TypeMark } from './marks';
import { color, font } from './tokens';

/** One Location as a pill: its picture in a disc, its name, the house mark. The chip row draws these, and the motion
 *  flies one into the row when a Location is played. */
export function LocationPill({ card }: { card: CardFaceData }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 6, background: color.card, border: '2px solid ' + color.ink, borderRadius: 18, boxShadow: '2px 2px 0 ' + color.ink, padding: '2px 10px 2px 2px', whiteSpace: 'nowrap' }}>
      <CardArt cardId={card.id} type="location" iconSize={26} dot={3} style={{ width: 30, height: 30, flex: 'none', borderRadius: '50%', border: '1.5px solid ' + color.ink }} />
      <span style={{ fontFamily: font.display, fontSize: 15, letterSpacing: '.03em', color: color.ink }}>{card.name.toUpperCase()}</span>
      <TypeMark type="location" size={12} outline={2.2} />
    </span>
  );
}

/** Your Locations, under the player strip on your turn (Addendum A5). Render nothing when empty. */
export function LocationChips({ locations, onOpen }: { locations: CardFaceData[]; onOpen?: (id: string) => void }) {
  if (!locations.length) return null;
  return (
    <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, margin: '-4px 0', overflowX: 'auto' }}>
      <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, lineHeight: 1.1, letterSpacing: '.08em', flex: 'none' }}>YOUR<br />LOCATIONS</div>
      {locations.map(l => (
        <button key={l.id} data-dc={'location:' + l.id} onClick={() => onOpen?.(l.id)} aria-label={l.name + ', Location. ' + l.text}
          style={{ flex: 'none', minHeight: 44, display: 'flex', alignItems: 'center', background: 'transparent', border: 0, padding: 0, cursor: 'pointer' }}>
          <span data-dc={'locpill:' + l.id} style={{ display: 'flex' }}><LocationPill card={l} /></span>
        </button>
      ))}
    </div>
  );
}
