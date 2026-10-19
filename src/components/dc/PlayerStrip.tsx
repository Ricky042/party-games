import React from 'react';
import type { HeroId } from './types';
import { HeroDisc } from './marks';
import { color, font } from './tokens';

export interface Seat {
  id: string;
  name: string;
  initial: string;
  hero?: HeroId;
  heroName?: string;
  isYou?: boolean;
  isTurn?: boolean;
  away?: boolean;
  /** Captain Cold: hero turned face down (proposed). */
  heroFaceDown?: boolean;
}

export interface PlayerStripProps {
  seats: Seat[];
  /** Right side when it isn't your turn, e.g. "You're next". */
  note?: string;
  onSeatPress?: (id: string) => void;
  /** Your hero's name and disc (right, on your turn): tapping reads its ability. */
  onHeroPress?: () => void;
}

/** Whose turn = ▶ + name in a gold pill. Your seat always says YOU. Never colour alone. */
export function PlayerStrip({ seats, note, onSeatPress, onHeroPress }: PlayerStripProps) {
  const you = seats.find(s => s.isYou);
  const yourTurn = !!you?.isTurn;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none', minHeight: 36 }}>
      {seats.map(s => {
        const press = onSeatPress ? () => onSeatPress(s.id) : undefined;
        const hit: React.CSSProperties = { minHeight: 44, display: 'flex', alignItems: 'center', margin: '-4px 0', cursor: press ? 'pointer' : undefined };
        if (s.isYou) {
          return (
            <div key={s.id} data-dc={'seat:' + s.id} style={hit} onClick={press} aria-label={'You' + (s.isTurn ? ', your turn' : '') + ': menu'}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, background: color.ink, color: color.card, borderRadius: 20, padding: '3px 12px 3px 3px' }}>
                <div style={{ width: 30, height: 30, borderRadius: '50%', background: color.gold, color: color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 18 }}>{s.initial}</div>
                <div style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.04em' }}>{s.isTurn ? '▶ YOU' : 'YOU'}</div>
                {/* the menu (room code, your cards, your hero, leave) is behind YOU */}
                <div aria-hidden style={{ fontSize: 14, lineHeight: 1, opacity: 0.85 }}>☰</div>
              </div>
            </div>
          );
        }
        if (s.isTurn) {
          return (
            <div key={s.id} data-dc={'seat:' + s.id} style={hit} onClick={press} aria-label={s.name + "'s turn"}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: color.gold, border: '2px solid ' + color.ink, borderRadius: 20, padding: '1px 10px 1px 1px' }}>
                <span data-dc={'disc:' + s.id} style={{ display: 'inline-flex' }}><HeroDisc hero={s.hero} size={30} faceDown={s.heroFaceDown} away={s.away} /></span>
                <div style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.04em' }}>▶ {s.name.toUpperCase()}</div>
              </div>
            </div>
          );
        }
        return (
          <div key={s.id} data-dc={'seat:' + s.id} style={{ ...hit, width: 44, justifyContent: 'center', margin: '-4px -5px' }} onClick={press} aria-label={s.name + (s.heroName ? ', ' + s.heroName : '') + (s.away ? ', away' : '')}>
            <span data-dc={'disc:' + s.id} style={{ display: 'inline-flex' }}><HeroDisc hero={s.hero} size={34} faceDown={s.heroFaceDown} away={s.away} /></span>
          </div>
        );
      })}
      {yourTurn && you ? (
        <button onClick={onHeroPress} data-dc="hero" aria-label={'Your hero, ' + (you.heroName ?? '') + ': read its ability'}
          style={{ marginLeft: 'auto', minHeight: 44, margin: '-4px 0 -4px auto', padding: 0, background: 'transparent', border: 0, color: 'inherit', display: 'flex', alignItems: 'center', gap: 6, cursor: onHeroPress ? 'pointer' : undefined }}>
          <div style={{ fontFamily: font.display, fontSize: 19, letterSpacing: '.04em' }}>{you.heroFaceDown ? 'FROZEN' : (you.heroName ?? '').toUpperCase()}</div>
          <span data-dc={'disc:' + you.id} style={{ display: 'inline-flex' }}><HeroDisc hero={you.hero} size={30} faceDown={you.heroFaceDown} /></span>
        </button>
      ) : note ? (
        <div style={{ marginLeft: 'auto', fontFamily: font.body, fontWeight: 700, fontSize: 12, lineHeight: 1.1, textAlign: 'right', maxWidth: 70 }}>{note}</div>
      ) : null}
    </div>
  );
}
