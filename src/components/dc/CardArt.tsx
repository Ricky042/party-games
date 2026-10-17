import React from 'react';
import type { CardArtData, CardType } from './types';
import { cardArt } from './art';
import { color, font, typeColor, rays, halftone } from './tokens';
import { ArtShapes, TypeMark } from './marks';

export interface CardArtProps {
  cardId: string;
  type: CardType;
  /** Silhouette box size in px. */
  iconSize: number;
  /** Halftone dot pitch: 4 tiles and rows, 5 mini, 6 full. */
  dot?: number;
  /** Show the sound-effect word (full covers only). */
  showSfx?: boolean;
  /** Override the art lookup. */
  art?: CardArtData;
  /** Keep the ray layer turning while the card is shown in full (dc-spin-loop). */
  spinRays?: boolean;
  style?: React.CSSProperties;
}

/** Art panel. Never put text over it except the sound effect. Falls back to type rays + type mark when no art exists. */
export function CardArt({ cardId, type, iconSize, dot = 4, showSfx = false, art, spinRays = false, style }: CardArtProps) {
  const a = art ?? cardArt[cardId];
  const base = typeColor[type];
  const bg = a ? rays(a.rays[0], a.rays[1]) : rays(base, base);
  return (
    <div style={{ position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', ...style }}>
      <div className={spinRays ? 'dc-spin-loop' : undefined}
        style={{ position: 'absolute', inset: spinRays ? '-60%' : 0, background: bg }} />
      <div style={{ position: 'absolute', inset: 0, ...halftone(dot) }} />
      {a ? <ArtShapes art={a} size={iconSize} /> : <div style={{ position: 'relative', opacity: 0.9 }}><TypeMark type={type} size={iconSize * 0.7} outline={1.4} /></div>}
      {showSfx && a?.sfx ? (
        <div className="dc-anim dc-slam dc-ease-snap"
          style={{ position: 'absolute', right: 8, top: 8, transform: 'rotate(-8deg)', fontFamily: font.display, fontSize: 30, lineHeight: 1, letterSpacing: '.04em',
            color: a.sfxColor ?? color.gold, WebkitTextStroke: '1.5px ' + color.ink, textShadow: '3px 3px 0 ' + color.ink,
            ['--d' as string]: '200ms', ['--t' as string]: '220ms', ['--k' as string]: 1.8, ['--ra' as string]: '-20deg', ['--rb' as string]: '-8deg' }}>
          {a.sfx}
        </div>
      ) : null}
    </div>
  );
}
