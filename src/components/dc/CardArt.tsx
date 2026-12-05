import React from 'react';
import type { CardArtData, CardType } from './types';
import { cardArt, typeMarkPath } from './art';
import { artFile } from './artAliases';

/** A card's or hero's generated picture (tools/dc-art), or undefined while it has only its drawing. `hiRes`: the
 *  1024 px one, for art shown large (a card read in full, a reveal); the 512 px one is for everything smaller. */
export const artImageUrl = (id: string, hiRes = false): string | undefined =>
  (artFile(id) ? import.meta.env.BASE_URL + 'dc-art/' + artFile(id) + (hiRes ? '-1024' : '') + '.webp' : undefined);
import { color, font, typeColor, rays, halftone } from './tokens';
import { ArtShapes, TypeMark } from './marks';
import { dcSkin } from './tokens';
import { srArt } from './srMarks';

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
  /** Fill the panel: the drawing (or the type mark) scales with the panel instead of iconSize. */
  fit?: boolean;
  /** Where a picture is cropped from (object-position), e.g. 'center 30%'. */
  focus?: string;
  /** The panel is shown large: use the 1024 px picture (a phone screen needs ~3 device pixels a point). */
  hiRes?: boolean;
  style?: React.CSSProperties;
}

/** Art panel. Never put text over it except the sound effect. Falls back to type rays + type mark when no art exists. */
export function CardArt({ cardId, type, iconSize, dot = 4, showSfx = false, art, spinRays = false, fit = false, hiRes = false, focus, style }: CardArtProps) {
  const img = artImageUrl(cardId, hiRes);
  if (img) {
    // A picture fills the panel (cropped to it); the sound effect still slams over the full cover.
    return (
      <div style={{ position: 'relative', overflow: 'hidden', background: typeColor[type], ...style }}>
        {hiRes ? <img src={artImageUrl(cardId)} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
        <img src={img} alt="" draggable={false}
          className={spinRays ? 'dc-anim dc-fade-in' : undefined}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', ...(focus ? { objectPosition: focus } : {}), ['--d' as string]: '200ms' }} />
        {showSfx && cardArt[cardId]?.sfx ? (
          <div className="dc-anim dc-slam dc-ease-snap"
            style={{ position: 'absolute', right: 8, top: 8, transform: 'rotate(-8deg)', fontFamily: font.display, fontSize: 30, lineHeight: 1, letterSpacing: '.04em',
              color: cardArt[cardId]!.sfxColor ?? color.gold, WebkitTextStroke: '1.5px ' + color.ink, textShadow: '3px 3px 0 ' + color.ink,
              ['--d' as string]: '200ms', ['--t' as string]: '220ms', ['--k' as string]: 1.8, ['--ra' as string]: '-20deg', ['--rb' as string]: '-8deg' }}>
            {cardArt[cardId]!.sfx}
          </div>
        ) : null}
      </div>
    );
  }
  const a = art ?? cardArt[cardId];
  // Saltroad: a card with no picture takes its House's colours and glyph, never the card type's (a Calamity night and gold)
  const sr = !a && dcSkin() === 'salt' ? srArt(cardId) : null;
  if (sr) {
    return (
      <div style={{ position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', ...style }}>
        <div className={spinRays ? 'dc-spin-loop' : undefined} style={{ position: 'absolute', inset: spinRays ? '-60%' : 0, background: rays(sr.a, sr.b) }} />
        <div style={{ position: 'absolute', inset: 0, ...halftone(dot) }} />
        {sr.glyph ? (
          <svg viewBox="0 0 24 24" aria-hidden style={{ position: 'relative', width: fit ? '55%' : iconSize * 0.7, height: fit ? '55%' : iconSize * 0.7, maxWidth: '72%', maxHeight: '72%', filter: 'drop-shadow(1.5px 1.5px 0 rgba(20,16,34,.8))' }}>
            <path d={sr.glyph} fill={sr.fill} fillRule="evenodd" stroke={color.ink} strokeWidth={1.2} strokeLinejoin="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden style={{ position: 'relative', width: fit ? '55%' : iconSize * 0.7, height: fit ? '55%' : iconSize * 0.7, maxWidth: '72%', maxHeight: '72%', opacity: 0.85 }}>
            <path d={typeMarkPath[type]} fill={typeColor[type]} stroke={color.ink} strokeWidth={1.4} strokeLinejoin="round" />
          </svg>
        )}
      </div>
    );
  }
  const base = typeColor[type];
  const bg = a ? rays(a.rays[0], a.rays[1]) : rays(base, base);
  return (
    <div style={{ position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', ...style }}>
      <div className={spinRays ? 'dc-spin-loop' : undefined}
        style={{ position: 'absolute', inset: spinRays ? '-60%' : 0, background: bg }} />
      <div style={{ position: 'absolute', inset: 0, ...halftone(dot) }} />
      {a ? <ArtShapes art={a} size={fit ? '100%' : iconSize} />
        : fit ? (
          <svg viewBox="0 0 24 24" aria-hidden style={{ position: 'relative', width: '55%', height: '55%', opacity: 0.9 }}>
            <path d={typeMarkPath[type]} fill={typeColor[type]} stroke={color.ink} strokeWidth={1.4} strokeLinejoin="round" />
          </svg>
        ) : <div style={{ position: 'relative', opacity: 0.9 }}><TypeMark type={type} size={iconSize * 0.7} outline={1.4} /></div>}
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
