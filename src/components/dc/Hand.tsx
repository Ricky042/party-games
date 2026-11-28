import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CardFaceData, Stamp } from './types';
import { CardFace } from './CardFace';
import { color, font, space } from './tokens';

export interface HandCard {
  card: CardFaceData;
  /** Stable key (instance id). Two Punches need two keys. */
  key: string;
  highlight?: boolean;
  selectable?: boolean;
  selected?: boolean;
  stamp?: Stamp;
}

export interface HandProps {
  cards: HandCard[];
  /** 'end' for your turn (cards sit above the bar); 'start' in choice grids. */
  align?: 'start' | 'end';
  /** Row height bounds: 58-118 in the hand, 58-112 in choices. */
  maxRow?: number;
  /** Fill the space: at least three rows, each an equal share of the height (the hand on your turn). */
  fill?: boolean;
  /** Choosing: the rows share the height, up to this tall each, shrinking (to 58) as cards are added; the grid sits
   *  in the middle, and an odd last card is centred. */
  fit?: number;
  onCardPress?: (key: string) => void;
  /** a READ button on each card (choosing), opening it in full */
  onCardRead?: (key: string) => void;
  style?: React.CSSProperties;
}

/** Whole hand at once: two columns, gap 7, no scrolling at 5-7 cards. Give it flex: 1 1 0 and min-height 0. */
export function Hand({ cards, align = 'end', maxRow = 118, fill = false, fit, onCardPress, onCardRead, style }: HandProps) {
  if (fit) {
    const rows = Math.ceil(cards.length / 2);
    return (
      // The scroller is a flex column and the grid centres itself with auto margins: unlike `align-content: center`,
      // a grid taller than a short phone then starts at the top and scrolls, instead of losing its first rows above the screen.
      <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', ...style }}>
        <div style={{ flex: 'none', margin: 'auto 0', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: space.grid,
          gridTemplateRows: 'repeat(' + rows + ', minmax(58px, ' + fit + 'px))' }}>
          {cards.map((c, i) => (
            <CardFace key={c.key} anchor={'hand:' + c.key} card={c.card} variant="tile" highlight={c.highlight} selectable={c.selectable} selected={c.selected} stamp={c.stamp}
              style={i === cards.length - 1 && cards.length % 2 ? { gridColumn: '1 / -1', justifySelf: 'center', width: 'calc(50% - ' + space.grid / 2 + 'px)' } : undefined}
              onPress={onCardPress ? () => onCardPress(c.key) : undefined} onRead={onCardRead ? () => onCardRead(c.key) : undefined} />
          ))}
        </div>
      </div>
    );
  }
  // Filling: at least three rows, so a short hand doesn't become two giant cards. Empty cells go first, so the
  // cards sit at the bottom, next to the button.
  const rows = Math.max(3, Math.ceil(cards.length / 2));
  const pad = fill ? rows * 2 - cards.length - (cards.length % 2) : 0;
  const sizing: React.CSSProperties = fill
    ? { gridTemplateRows: 'repeat(' + rows + ', minmax(58px, 1fr))', alignContent: 'stretch' }
    : { gridAutoRows: 'minmax(58px,' + maxRow + 'px)', alignContent: align };
  const Box = fill ? Scrolling : 'div';
  return (
    <Box style={{ flex: '1 1 0', minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: space.grid, ...sizing, ...style }}>
      {Array.from({ length: pad }, (_, i) => <div key={'pad' + i} aria-hidden />)}
      {cards.map(c => (
        <CardFace key={c.key} anchor={'hand:' + c.key} card={c.card} variant="tile" highlight={c.highlight} selectable={c.selectable} selected={c.selected} stamp={c.stamp}
          onPress={onCardPress ? () => onCardPress(c.key) : undefined} onRead={onCardRead ? () => onCardRead(c.key) : undefined} />
      ))}
    </Box>
  );
}

/** The filled hand. More cards than fit at 58 each (a short phone, a big hand, the Champion hint taking its strip):
 *  it scrolls rather than lying over the buttons, and says how many cards are below. The padding, taken back by the
 *  margin, keeps the cards' shadows unclipped. */
function Scrolling({ style, children }: { style: React.CSSProperties; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [below, setBelow] = useState(0);
  const count = () => {
    const el = box.current;
    if (!el) return;
    // offsets, not screen positions: a card still flying in counts where it will sit
    const floor = el.scrollTop + el.clientHeight;
    setBelow([...el.querySelectorAll<HTMLElement>(':scope > [data-dc^="hand:"]')].filter(c => c.offsetTop + c.offsetHeight / 2 > floor).length);
  };
  useLayoutEffect(count);
  useEffect(() => {
    if (!box.current || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(count);
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  return (
    <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <div ref={box} onScroll={count} style={{ ...style, position: 'relative', overflowY: 'auto', overscrollBehavior: 'contain', touchAction: 'pan-y', margin: -6, padding: 6 }}>{children}</div>
      {below ? (
        <button type="button" onClick={() => box.current?.scrollBy({ top: box.current.clientHeight, behavior: 'smooth' })}
          style={{ position: 'absolute', left: '50%', bottom: -7, transform: 'translateX(-50%)', zIndex: 2, whiteSpace: 'nowrap', padding: '4px 12px 3px', background: color.ink, color: color.card,
            border: '2px solid ' + color.card, borderRadius: 12, fontFamily: font.display, fontSize: 15, letterSpacing: '.05em', lineHeight: 1, cursor: 'pointer' }}>{below} MORE ▾</button>
      ) : null}
    </div>
  );
}
