import React, { useLayoutEffect, useRef } from 'react';
import type { HeroId } from './types';
import { HeroDisc } from './marks';
import { color, font, night } from './tokens';
import { useDcNight } from './night';
import { SealMark } from './jldMarks';
import { viewW } from '../../design/simulate';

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
  /** Justice League Dark: how many cards are in their score pile (every seat shows it) */
  sealed?: number;
  /** Justice League Dark: a Location of theirs is borrowed this turn (their seat is dashed) */
  lending?: boolean;
}

/** The score-pile count on a seat: the seal mark and the number, mystic. */
function SealCount({ n }: { n: number }) {
  return (
    <span aria-label={n + ' Sealed'} style={{ position: 'absolute', right: -6, bottom: -4, minWidth: 18, height: 16, padding: '0 3px', borderRadius: 8, background: night.mysticDeep, color: color.white,
      border: '1.5px solid ' + night.mystic, fontFamily: font.display, fontSize: 11.5, lineHeight: '14px', textAlign: 'center', boxSizing: 'border-box' }}>⦿{n}</span>
  );
}

export interface PlayerStripProps {
  seats: Seat[];
  /** Right side when it isn't your turn, e.g. "You're next". */
  note?: string;
  onSeatPress?: (id: string) => void;
  /** Your hero's name and disc (right, on your turn): tapping reads its ability. */
  onHeroPress?: () => void;
  /** Opens the log of what has happened. */
  onLog?: () => void;
}

/** How narrow a name's letters may be squeezed (of their width). */
const SQUEEZE = 0.6;

/** A name in the seats' row, condensed to the room it's given: drawn at `size`, its type shrinks down to `min`, then
 *  its letters are squeezed narrower (to SQUEEZE of their width); only a name too long even for that is cut. Measured
 *  after every render, from `size` each time, so it grows back when there's room. */
function FitName({ children, size, min, style }: { children: React.ReactNode; size: number; min: number; style: React.CSSProperties }) {
  const box = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const b = box.current, t = text.current;
      if (!b || !t) return;
      b.style.fontSize = size + 'px';
      t.style.transform = '';
      // a few goes: a smaller name can change the room the row gives it
      for (let i = 0, s = size; i < 3 && s > min && t.offsetWidth > b.clientWidth + 0.5; i++) {
        s = Math.max(min, Math.floor((s * b.clientWidth) / t.offsetWidth * 0.98 * 10) / 10);
        b.style.fontSize = s + 'px';
      }
      if (t.offsetWidth > b.clientWidth + 0.5) t.style.transform = `scaleX(${Math.max(SQUEEZE, b.clientWidth / t.offsetWidth)})`;
    };
    fit();
    // measured again once the comic font is in (before it, the name is measured in the fallback font)
    let live = true;
    document.fonts?.ready.then(() => { if (live) fit(); });
    return () => { live = false; };
  });
  return (
    <span ref={box} style={{ ...style, display: 'block', minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden' }}>
      <span ref={text} style={{ display: 'inline-block', transformOrigin: 'left center' }}>{children}</span>
    </span>
  );
}

/** LOG, at the end of the seats' row: drawn 32 high, with a 44 hit area. */
function LogButton({ onPress, dark }: { onPress: () => void; dark: boolean }) {
  return (
    <button onClick={onPress} aria-label="What has happened: open the log" data-dc="logButton"
      style={{ flex: 'none', minHeight: 44, margin: '-4px 0', padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
      <span style={{ height: 30, padding: '0 5px', display: 'flex', alignItems: 'center', borderRadius: 6, border: '2px solid ' + (dark ? night.mystic : color.ink), color: dark ? night.mystic : color.ink,
        fontFamily: font.display, fontSize: 13.5, letterSpacing: '.03em' }}>LOG</span>
    </button>
  );
}

/** Whose turn = ▶ + name in a gold pill. Your seat always says YOU. Never colour alone. */
/** Justice League Dark's seats: every player a pill sharing the width (H 36, radius 18): disc 26, name over the
 *  score-pile count; whose turn has a light border on the night band; your name is gold; a lender's seat is dashed. */
function NightSeats({ seats, onSeatPress, onLog }: PlayerStripProps) {
  const narrow = viewW() < 375;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 'none', minHeight: 36 }}>
      {seats.map(s => (
        <div key={s.id} data-dc={'seat:' + s.id} role={onSeatPress ? 'button' : undefined} onClick={onSeatPress ? () => onSeatPress(s.id) : undefined}
          aria-label={(s.isYou ? 'You' : s.name) + (s.isTurn ? ', whose turn it is' : '') + (s.sealed !== undefined ? ', ' + s.sealed + ' Sealed' : '') + (s.isYou ? ': menu' : '')}
          style={{ flex: '1 1 0', minWidth: 0, minHeight: 44, display: 'flex', alignItems: 'center', margin: '-4px 0', cursor: onSeatPress ? 'pointer' : undefined }}>
          <div style={{ flex: 1, minWidth: 0, height: 36, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: narrow ? 3 : 5, padding: narrow ? '0 4px 0 2px' : '0 6px 0 3px', borderRadius: 18, overflow: 'hidden',
            border: '2px ' + (s.lending ? 'dashed' : 'solid') + ' ' + (s.isTurn ? color.card : 'rgba(246,238,219,.25)'), background: s.isTurn ? night.band : 'transparent' }}>
            <span data-dc={'disc:' + s.id} style={{ display: 'inline-flex', flex: 'none' }}><HeroDisc hero={s.hero} size={narrow ? 22 : 26} faceDown={s.heroFaceDown} away={s.away} /></span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
              {/* the ▶ only on a wider phone: the turn's seat has its light border, and the name needs the room */}
              <FitName size={14} min={11} style={{ fontFamily: font.display, lineHeight: 1, letterSpacing: '.03em',
                color: s.isYou ? color.gold : color.card }}>{s.isTurn && viewW() >= 400 ? '▶ ' : ''}{s.isYou ? 'YOU' : s.name.toUpperCase()}</FitName>
              {s.sealed !== undefined ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 2, fontFamily: font.body, fontWeight: 700, fontSize: 11, lineHeight: 1, color: night.mystic, whiteSpace: 'nowrap' }}>
                  <SealMark size={11} />{s.sealed}
                </span>
              ) : null}
            </span>
          </div>
        </div>
      ))}
      {onLog ? <LogButton onPress={onLog} dark /> : null}
    </div>
  );
}

export function PlayerStrip(props: PlayerStripProps) {
  const dark = useDcNight();
  return dark ? <NightSeats {...props} /> : <DayStrip {...props} />;
}

function DayStrip({ seats, note, onSeatPress, onHeroPress, onLog }: PlayerStripProps) {
  const you = seats.find(s => s.isYou);
  const yourTurn = !!you?.isTurn;
  // on a narrow phone with a full table, your hero's name gives way to its disc
  const roomForName = viewW() - 24 - (98 + 44 * (seats.length - 1) + (onLog ? 52 : 0) + 8 * seats.length) >= 110;
  // five players, or a narrow phone: every seat a little smaller, so LOG stays on the screen
  const tight = seats.length >= 5 || viewW() < 375;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: tight ? 5 : 8, flex: 'none', minHeight: 36, minWidth: 0 }}>
      {seats.map(s => {
        const press = onSeatPress ? () => onSeatPress(s.id) : undefined;
        const hit: React.CSSProperties = { minHeight: 44, display: 'flex', alignItems: 'center', margin: '-4px 0', cursor: press ? 'pointer' : undefined };
        if (s.isYou) {
          return (
            <div key={s.id} data-dc={'seat:' + s.id} style={hit} onClick={press} aria-label={'You' + (s.isTurn ? ', your turn' : '') + ': menu'}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, background: color.ink, color: color.card, borderRadius: 20, padding: '3px 12px 3px 3px', border: s.lending ? '2px dashed ' + night.mystic : undefined }}>
                <div style={{ position: 'relative', width: 30, height: 30, borderRadius: '50%', background: color.gold, color: color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 18 }}>{s.initial}{s.sealed !== undefined ? <SealCount n={s.sealed} /> : null}</div>
                <div style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.04em' }}>{s.isTurn ? '▶ YOU' : 'YOU'}</div>
                {/* the menu (room code, your cards, your hero, leave) is behind YOU */}
                {tight && seats.length >= 5 ? null : <div aria-hidden style={{ fontSize: 14, lineHeight: 1, opacity: 0.85 }}>☰</div>}
              </div>
            </div>
          );
        }
        if (s.isTurn) {
          // the one seat that gives way: a long name ends in … rather than pushing "You're next" and LOG off the screen
          return (
            <div key={s.id} data-dc={'seat:' + s.id} style={{ ...hit, flex: '0 1 auto', minWidth: 0 }} onClick={press} aria-label={s.name + "'s turn"}>
              <div style={{ minWidth: 0, color: color.ink, display: 'flex', alignItems: 'center', gap: 6, background: color.gold, border: '2px ' + (s.lending ? 'dashed' : 'solid') + ' ' + color.ink, borderRadius: 20, padding: '1px 10px 1px 1px' }}>
                <span data-dc={'disc:' + s.id} style={{ position: 'relative', display: 'inline-flex', flex: 'none' }}><HeroDisc hero={s.hero} size={30} faceDown={s.heroFaceDown} away={s.away} />{s.sealed !== undefined ? <SealCount n={s.sealed} /> : null}</span>
                <FitName size={17} min={12} style={{ fontFamily: font.display, letterSpacing: '.04em' }}>▶ {s.name.toUpperCase()}</FitName>
              </div>
            </div>
          );
        }
        return (
          <div key={s.id} data-dc={'seat:' + s.id} style={{ ...hit, width: seats.length >= 5 ? 32 : 44, justifyContent: 'center', margin: seats.length >= 5 ? '-4px 0' : '-4px -5px' }} onClick={press} aria-label={s.name + (s.heroName ? ', ' + s.heroName : '') + (s.away ? ', away' : '')}>
            <span data-dc={'disc:' + s.id} style={{ position: 'relative', display: 'inline-flex', borderRadius: '50%', outline: s.lending ? '2px dashed ' + night.mystic : undefined, outlineOffset: 1 }}><HeroDisc hero={s.hero} size={seats.length >= 5 ? 30 : 34} faceDown={s.heroFaceDown} away={s.away} />{s.sealed !== undefined ? <SealCount n={s.sealed} /> : null}</span>
          </div>
        );
      })}
      {yourTurn && you ? (
        <button onClick={onHeroPress} data-dc="hero" aria-label={'Your hero, ' + (you.heroName ?? '') + ': read its ability'}
          style={{ marginLeft: 'auto', minHeight: 44, margin: '-4px 0 -4px auto', padding: 0, background: 'transparent', border: 0, color: 'inherit', display: 'flex', alignItems: 'center', gap: 6, cursor: onHeroPress ? 'pointer' : undefined }}>
          {roomForName ? <div style={{ fontFamily: font.display, fontSize: 19, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>{you.heroFaceDown ? 'FROZEN' : (you.heroName ?? '').toUpperCase()}</div> : null}
          <span data-dc={'disc:' + you.id} style={{ display: 'inline-flex' }}><HeroDisc hero={you.hero} size={30} faceDown={you.heroFaceDown} /></span>
        </button>
      ) : note ? (
        <div style={{ flex: 'none', width: 'min-content', marginLeft: 'auto', fontFamily: font.body, fontWeight: 700, fontSize: 12, lineHeight: 1.1, textAlign: 'right' }}>{note}</div>
      ) : null}
      {onLog ? <LogButton onPress={onLog} dark={false} /> : null}
    </div>
  );
}
