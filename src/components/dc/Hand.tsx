import React from 'react';
import type { CardFaceData, Stamp } from './types';
import { CardFace } from './CardFace';
import { space } from './tokens';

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
  onCardPress?: (key: string) => void;
  /** a READ button on each card (choosing), opening it in full */
  onCardRead?: (key: string) => void;
  style?: React.CSSProperties;
}

/** Whole hand at once: two columns, gap 7, no scrolling at 5-7 cards. Give it flex: 1 1 0 and min-height 0. */
export function Hand({ cards, align = 'end', maxRow = 118, fill = false, onCardPress, onCardRead, style }: HandProps) {
  // Filling: at least three rows, so a short hand doesn't become two giant cards. Empty cells go first, so the
  // cards sit at the bottom, next to the button.
  const rows = Math.max(3, Math.ceil(cards.length / 2));
  const pad = fill ? rows * 2 - cards.length - (cards.length % 2) : 0;
  const sizing: React.CSSProperties = fill
    ? { gridTemplateRows: 'repeat(' + rows + ', minmax(58px, 1fr))', alignContent: 'stretch' }
    : { gridAutoRows: 'minmax(58px,' + maxRow + 'px)', alignContent: align };
  return (
    <div style={{ flex: '1 1 0', minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: space.grid, ...sizing, ...style }}>
      {Array.from({ length: pad }, (_, i) => <div key={'pad' + i} aria-hidden />)}
      {cards.map(c => (
        <CardFace key={c.key} anchor={'hand:' + c.key} card={c.card} variant="tile" highlight={c.highlight} selectable={c.selectable} selected={c.selected} stamp={c.stamp}
          onPress={onCardPress ? () => onCardPress(c.key) : undefined} onRead={onCardRead ? () => onCardRead(c.key) : undefined} />
      ))}
    </div>
  );
}
