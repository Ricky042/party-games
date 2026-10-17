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
  onCardPress?: (key: string) => void;
  style?: React.CSSProperties;
}

/** Whole hand at once: two columns, gap 7, no scrolling at 5-7 cards. Give it flex: 1 1 0 and min-height 0. */
export function Hand({ cards, align = 'end', maxRow = 118, onCardPress, style }: HandProps) {
  return (
    <div style={{ flex: '1 1 0', minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
      gridAutoRows: 'minmax(58px,' + maxRow + 'px)', alignContent: align, gap: space.grid, ...style }}>
      {cards.map(c => (
        <CardFace key={c.key} card={c.card} variant="tile" highlight={c.highlight} selectable={c.selectable} selected={c.selected} stamp={c.stamp}
          onPress={onCardPress ? () => onCardPress(c.key) : undefined} />
      ))}
    </div>
  );
}
