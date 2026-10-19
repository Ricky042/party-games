import React from 'react';
import type { CardFaceData, Stamp } from './types';
import { color, font, size, radius, border, shadow, typeLabel } from './tokens';
import { TypeMark } from './marks';
import { CardArt } from './CardArt';
import { Shimmer } from './motion/pieces';

export type CardFaceVariant = 'tile' | 'row' | 'mini' | 'full';

export interface CardFaceProps {
  card: CardFaceData;
  variant: CardFaceVariant;
  /** Gold edge (zoomed from, just drawn). */
  highlight?: boolean;
  /** Choice state: shows a tick circle; selected fills it and adds the stamp. */
  selectable?: boolean;
  selected?: boolean;
  stamp?: Stamp;
  /** Row: show BUY (affordable) or +N NEEDED (need > 0). Omit both for read-only. */
  buy?: boolean;
  need?: number;
  /** Row: the BUY strip buys (the rest of the row is onPress, which reads the card). */
  onBuy?: () => void;
  /** Mini: a +N tag (played) or xN tag (piles). */
  powerTag?: number;
  countTag?: number;
  /** Full: header label override, e.g. 'Super-Villain · 6 VP'. */
  headLabel?: string;
  /** Full: extra block under the text (First Appearance band). */
  footer?: React.ReactNode;
  onPress?: () => void;
  /** Tile: a READ button in the corner opens the card in full (choosing: tapping the card itself picks it). */
  onRead?: () => void;
  style?: React.CSSProperties;
  /** data-dc anchor name, so motion can find this card (hand:<key>, lineUp:<i>, justBought). */
  anchor?: string;
  /** Full: show the picture's sound-effect word (default). The reveal turns it off: it slams its own. */
  sfx?: boolean;
}

const costBox = (w: number | string, h: number | string, fs: number | string, bw: number): React.CSSProperties => ({
  width: w, height: h, flex: 'none', background: color.white, borderRight: bw + 'px solid ' + color.ink,
  display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: fs, color: color.ink,
});

function StampMark({ text }: { text: Stamp }) {
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(246,238,219,.55)', pointerEvents: 'none' }}>
      <div style={{ transform: 'rotate(-10deg)', border: '3px solid ' + color.stamp, color: color.stamp, background: color.card, fontFamily: font.display, fontSize: 26, letterSpacing: '.06em', padding: '3px 10px 1px' }}>{text}</div>
    </div>
  );
}

function Tick({ on }: { on: boolean }) {
  return (
    <div aria-hidden style={{ position: 'absolute', top: 5, right: 5, width: 20, height: 20, borderRadius: '50%', border: '2px solid ' + color.ink, background: on ? color.gold : color.white,
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 13 }}>{on ? '✓' : ''}</div>
  );
}

/** READ, in a tile's corner: opens the card in full without picking it. */
function ReadButton({ name, onRead }: { name: string; onRead: () => void }) {
  return (
    <div role="button" aria-label={'Read ' + name} onClick={ev => { ev.stopPropagation(); onRead(); }}
      style={{ position: 'absolute', right: 0, bottom: 0, zIndex: 2, minWidth: 48, height: 30, padding: '0 8px', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: color.ink, color: color.card, borderTopLeftRadius: radius.tile, fontFamily: font.display, fontSize: 15, letterSpacing: '.05em', cursor: 'pointer' }}>READ</div>
  );
}

const clamp = (lines: number): React.CSSProperties => ({ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines, overflow: 'hidden' });

/** Full-cover text size: assumption, see HANDOFF §11 Q9. */
const fullTextSize = (t: string) => (t.length <= 60 ? size.rulesFull : t.length <= 100 ? 17 : 15);

export function CardFace(p: CardFaceProps) {
  const { card, variant } = p;
  const label = card.name + ', ' + typeLabel[card.type] + ', cost ' + card.cost + '. ' + card.text;
  const common = { role: p.onPress ? 'button' : undefined, 'aria-label': label, 'aria-pressed': p.selectable ? !!p.selected : undefined, onClick: p.onPress, 'data-dc': p.anchor } as const;

  if (variant === 'tile') {
    return (
      // Grows with its grid cell (the hand fills the screen): type and art scale with the tile's height (cqh), never
      // below the sizes drawn for a 118 tile.
      <div {...common} style={{ position: 'relative', minWidth: 0, minHeight: 0, containerType: 'size', background: color.card, border: (p.highlight ? 2.5 : border.tile) + 'px solid ' + (p.highlight ? color.gold : color.ink),
        borderRadius: radius.tile, boxShadow: shadow.tile, display: 'flex', flexDirection: 'column', overflow: 'hidden', cursor: p.onPress ? 'pointer' : undefined, ...p.style }}>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'stretch', borderBottom: '2px solid ' + color.ink, minHeight: 30 }}>
          <div style={costBox('clamp(30px, 17cqh, 42px)', 'auto', 'clamp(' + size.costTile + 'px, 14cqh, 30px)', 2)}>{card.cost}</div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', padding: '3px 6px 2px', fontFamily: font.display, fontSize: 'clamp(' + size.tileName + 'px, 13cqh, 27px)', lineHeight: 1, letterSpacing: '.02em', color: color.ink, ...clamp(2) }}>{card.name}</div>
        </div>
        <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
          <CardArt cardId={card.id} type={card.type} iconSize={48} fit style={{ height: '100%', aspectRatio: '1 / 1', minWidth: 54, maxWidth: '45%', flex: 'none', borderRight: '2px solid ' + color.ink }} />
          <div style={{ flex: 1, minWidth: 0, padding: '5px 7px', display: 'flex', flexDirection: 'column', gap: 3, overflow: 'hidden' }}>
            <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 'clamp(' + size.rulesTile + 'px, 9cqh, 19px)', lineHeight: 1.15, color: color.ink, minHeight: 0, overflow: 'hidden' }}>{card.text}</div>
            <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.body, fontWeight: 600, fontSize: 'clamp(' + size.meta + 'px, 7cqh, 14px)', lineHeight: 1, color: color.muted }}>
              <TypeMark type={card.type} />{typeLabel[card.type]}
            </div>
          </div>
        </div>
        {p.selectable ? <Tick on={!!p.selected} /> : null}
        {p.selected && p.stamp ? <StampMark text={p.stamp} /> : null}
        {p.onRead ? <ReadButton name={card.name} onRead={p.onRead} /> : null}
      </div>
    );
  }

  if (variant === 'row') {
    const readOnly = p.buy === undefined && p.need === undefined;
    return (
      // On the rack a row takes its share of the screen (no cap); read-only rows keep 46-60 (two lines: name 19 + text 14
      // + padding and borders). Type and art scale with the row's height (cqh), never below the drawn sizes.
      <div {...common} style={{ flex: '1 1 0', minHeight: readOnly ? 46 : 44, ...(readOnly ? { maxHeight: 60 } : {}), containerType: 'size', display: 'flex', alignItems: 'stretch', background: color.card,
        border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.tile, overflow: 'hidden', opacity: p.need && p.need > 0 ? 0.6 : 1, ...p.style }}>
        <div style={costBox('clamp(38px, 42cqh, 50px)', 'auto', 'clamp(' + size.costRow + 'px, 30cqh, 34px)', 2)}>{card.cost}</div>
        <CardArt cardId={card.id} type={card.type} iconSize={52} fit style={{ height: '100%', aspectRatio: '1 / 1', minWidth: 66, maxWidth: '30%', flex: 'none', borderRight: '2px solid ' + color.ink }} />
        <div style={{ flex: 1, minWidth: 0, padding: readOnly ? '3px 8px' : '4px 8px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, overflow: 'hidden', color: color.ink }}>
          {readOnly ? (
            // Read-only rows (watching another turn) are 42-60 high: three lines were cut off at the bottom, so the type
            // and VP sit beside the name and the ability has the second line.
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0 }}>
              <div style={{ flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 'clamp(' + size.rowName + 'px, 24cqh, 27px)', lineHeight: 1, letterSpacing: '.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</div>
              <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 3, fontFamily: font.body, fontWeight: 600, fontSize: size.meta, lineHeight: 1, color: color.muted }}>
                <TypeMark type={card.type} />{card.vp} VP
              </div>
            </div>
          ) : <div style={{ fontFamily: font.display, fontSize: 'clamp(' + size.rowName + 'px, 24cqh, 27px)', lineHeight: 1, letterSpacing: '.02em' }}>{card.name}</div>}
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 'clamp(12.5px, 14cqh, 16px)', lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.text}</div>
          {readOnly ? null : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.body, fontWeight: 600, fontSize: size.meta, lineHeight: 1, color: color.muted }}>
              <TypeMark type={card.type} />{typeLabel[card.type]} · {card.vp} VP
            </div>
          )}
        </div>
        {p.buy ? (
          <div role={p.onBuy ? 'button' : undefined} aria-label={p.onBuy ? 'Buy ' + card.name : undefined} onClick={p.onBuy ? ev => { ev.stopPropagation(); p.onBuy!(); } : undefined}
            style={{ width: 54, flex: 'none', background: color.gold, borderLeft: '2px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 20, letterSpacing: '.05em', color: color.ink, cursor: p.onBuy ? 'pointer' : undefined, position: 'relative', overflow: 'hidden' }}>BUY{p.onBuy ? <Shimmer /> : null}</div>
        ) : p.need && p.need > 0 ? (
          <div style={{ width: 54, flex: 'none', borderLeft: '2px dashed ' + color.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, textAlign: 'center', color: color.ink }}>
            <div style={{ fontFamily: font.display, fontSize: 18, lineHeight: 1 }}>+{p.need}</div>
            <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, lineHeight: 1 }}>NEEDED</div>
          </div>
        ) : null}
        {p.selected && p.stamp ? <StampMark text={p.stamp} /> : null}
      </div>
    );
  }

  if (variant === 'mini') {
    return (
      <div {...common} style={{ position: 'relative', flex: 'none', width: 70, height: 104, background: color.card, border: '2px solid ' + color.ink, borderRadius: radius.mini,
        boxShadow: '2px 3px 0 rgba(0,0,0,.35)', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', ...p.style }}>
        <div style={{ flex: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid ' + color.ink }}>
          <div style={{ ...costBox(20, 20, 15, 2), minWidth: 20, width: 'auto' }}>{card.cost}</div>
          <div style={{ paddingRight: 3, display: 'flex' }}><TypeMark type={card.type} size={14} outline={2} /></div>
        </div>
        <CardArt cardId={card.id} type={card.type} iconSize={56} dot={5} style={{ flex: 1, minHeight: 0 }} />
        <div style={{ flex: 'none', borderTop: '2px solid ' + color.ink, padding: '3px 4px', fontFamily: font.display, fontSize: size.miniName, lineHeight: 0.98, color: color.ink }}>{card.name}</div>
        {p.powerTag !== undefined ? <div style={{ position: 'absolute', right: -2, top: 22, background: color.gold, border: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 15, padding: '2px 5px 1px' }}>+{p.powerTag}</div> : null}
        {p.countTag && p.countTag > 1 ? <div style={{ position: 'absolute', right: -1, top: 24, background: color.gold, border: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 16, padding: '2px 6px 1px' }}>×{p.countTag}</div> : null}
      </div>
    );
  }

  return (
    <div {...common} style={{ width: 300, background: color.card, border: border.cover + 'px solid ' + color.ink, borderRadius: radius.cover, display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', ...p.style }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'stretch', borderBottom: '3px solid ' + color.ink }}>
        <div style={costBox(46, 46, size.costFull, 3)}>{card.cost}</div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', padding: '0 10px', fontFamily: font.body, fontWeight: 700, fontSize: 13, letterSpacing: '.08em', textTransform: 'uppercase', color: color.ink }}>{p.headLabel ?? (card.superVillain ? 'Super-Villain · ' + card.vp + ' VP' : typeLabel[card.type])}</div>
        <div style={{ display: 'flex', alignItems: 'center', paddingRight: 9 }}><TypeMark type={card.type} size={26} outline={1.8} /></div>
      </div>
      {/* Square at the card's width (pass a wider style.width on a bigger phone), so a square picture is never cropped
          at the sides; it gives up height first when the screen is short. */}
      <CardArt cardId={card.id} type={card.type} iconSize={170} dot={6} showSfx={p.sfx !== false} spinRays hiRes style={{ flex: '0 1 auto', aspectRatio: '1 / 1', minHeight: 60, borderBottom: '3px solid ' + color.ink }} />
      <div style={{ flex: 'none', padding: '8px 11px 10px', display: 'flex', flexDirection: 'column', gap: 5, color: color.ink }}>
        <div style={{ fontFamily: font.display, fontSize: size.fullName, lineHeight: 0.9, letterSpacing: '.03em' }}>{card.name}</div>
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: fullTextSize(card.text), lineHeight: 1.2 }}>{card.text}</div>
        {p.footer}
        <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1, color: color.muted }}>{card.vp} VP</div>
      </div>
    </div>
  );
}
