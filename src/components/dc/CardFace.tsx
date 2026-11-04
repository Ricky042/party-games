import React from 'react';
import type { CardFaceData, Stamp } from './types';
import { color, font, night, size, radius, border, shadow, typeLabel, typeTint } from './tokens';
import { TypeMark } from './marks';
import { CardArt } from './CardArt';
import { Flourish, LevelBadgeMark, TransformReadyMark } from './jldMarks';
import { useDcNight } from './night';
import { RwFace } from './rework/cards';

/** Justice League Dark (README §1): card names are always one line, from the drawn size down to a floor, then an
 *  ellipsis. Bangers is about .45em a letter; `width` is the room the name has. */
const oneLine = (name: string, width: string, max: number, min: number): React.CSSProperties => ({
  fontSize: `max(${min}px, min(${max}px, calc((${width}) / ${(0.45 * Math.max(1, name.length)).toFixed(2)})))`,
  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block',
});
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
  /** Row, Justice League Dark's Seal mode: this row reads SEAL (tap to pick it); `on` once picked. */
  seal?: { on: boolean; onPress: () => void };
  /** Row: faded (not one of the cards a choice can pick). */
  dim?: boolean;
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

const costBox = (w: number | string, h: number | string, fs: number | string, bw: number, tf = false): React.CSSProperties => ({
  width: w, height: h, flex: 'none', background: tf ? night.mysticDeep : color.white, borderRight: bw + 'px solid ' + (tf ? night.mystic : color.ink),
  display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: fs, color: tf ? color.white : color.ink,
});

/** A Transformed card (Justice League Dark) is dark with a mystic edge at every size (final_A/dc-jld/README.md §2). */
function look(card: CardFaceData) {
  const tf = !!card.transformed;
  return { tf, ground: tf ? night.tfCard : typeTint[card.type], ink: tf ? color.card : color.ink, edge: tf ? night.mystic : color.ink, meta: tf ? night.mystic : color.muted };
}

/** Tags on a Justice League Dark card's type line; the Rework's source, pips, counters and Mods. */
const tagsOf = (card: CardFaceData) => (card.transforms ? ' · ✦ Transforms' : '') + (card.banner ? ' · ⦿ On Seal' : '') + (card.tags ? ' · ' + card.tags : '');

/** The strip across the foot of a tile: ready to Transform (mystic), or a Weakness you can return. */
function FootStrip({ foot }: { foot: NonNullable<CardFaceData['foot']> }) {
  const mystic = foot.tone === 'mystic';
  return (
    <div style={{ flex: 'none', height: 23, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, background: mystic ? night.mysticDeep : color.muted,
      color: mystic ? color.white : color.card, borderTop: '2px solid ' + color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>{mystic ? <TransformReadyMark size={13} /> : null}{foot.text}</div>
  );
}

/** A Nemesis's level: the design's badge (svg/level-N.svg). */
export function LevelBadge({ level }: { level: number }) {
  return <LevelBadgeMark level={level} />;
}

/** The blue banner, in full or on one line. */
function Banner({ text, small }: { text: string; small?: boolean }) {
  return (
    <div style={{ background: night.mysticDeep, color: color.white, border: '1.5px solid ' + color.ink, borderRadius: 3, padding: small ? '2px 6px' : '7px 9px',
      fontFamily: font.body, fontWeight: 700, fontSize: small ? 11.5 : 14, lineHeight: 1.2, ...(small ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : {}) }}>
      ⦿ {small ? text.replace(/^After you [^,]*, /, 'After Sealed: ') : text}
    </div>
  );
}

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

/** The words that open an ability ("Attack:", "Defense:", "Transform:", "Ongoing:"…): set in the display face so
 *  each ability reads as its own block. */
const KEYWORD = /^((?:UNAVOIDABLE )?First Appearance — Attack|Attack|Defense|Transform|Revert|Ongoing|Reward|Otherwise|Once per (?:your )?turns?|Discard [^:]{1,40}|Ongoing: Defense)(:|,)/

/** A card's text as printed: each line its own paragraph with a gap between, the Power line first (the user asked for
 *  "+2 Power" apart from "Attack: …"), an ability's opening word set off. */
export function CardText({ text, gap = '0.45em', style }: { text: string; gap?: string; style?: React.CSSProperties }) {
  const lines = text.split('\n').filter(Boolean)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap, ...style }}>
      {lines.map((line, i) => {
        const m = KEYWORD.exec(line)
        return (
          <div key={i}>
            {m ? <><span style={{ fontFamily: font.display, fontWeight: 400, letterSpacing: '.04em' }}>{m[1]}{m[2]}</span>{line.slice(m[0].length)}</> : line}
          </div>
        )
      })}
    </div>
  )
}

/** Full-cover text size: assumption, see HANDOFF §11 Q9. */
const fullTextSize = (t: string) => (t.length <= 60 ? size.rulesFull : t.length <= 100 ? 17 : 15);

export function CardFace(p: CardFaceProps) {
  const { card, variant } = p;
  // the night edition's one-line names; the tile's cost moves onto its picture so the name has the full width
  const dark = useDcNight();
  const label = card.name + ', ' + typeLabel[card.type] + ', cost ' + card.cost + '. ' + card.text;
  const common = { role: p.onPress ? 'button' : undefined, 'aria-label': label, 'aria-pressed': p.selectable ? !!p.selected : undefined, onClick: p.onPress, 'data-dc': p.anchor } as const;

  // the Rework: Direct Edition at every size (rework/cards.tsx)
  if (card.rw) {
    return (
      <div {...common} style={{ position: 'relative', ...p.style }}>
        <RwFace card={card} variant={variant} style={{ width: '100%', height: '100%' }} />
      </div>
    );
  }

  const L = look(card);
  if (variant === 'tile') {
    return (
      // Grows with its grid cell (the hand fills the screen): type and art scale with the tile's height (cqh), never
      // below the sizes drawn for a 118 tile.
      <div {...common} style={{ position: 'relative', minWidth: 0, minHeight: 0, containerType: 'size', background: L.ground, border: (p.highlight ? 2.5 : border.tile) + 'px solid ' + (p.highlight ? color.gold : L.edge),
        borderRadius: radius.tile, boxShadow: shadow.tile, display: 'flex', flexDirection: 'column', overflow: 'hidden', cursor: p.onPress ? 'pointer' : undefined, ...p.style }}>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'stretch', borderBottom: '2px solid ' + L.edge, minHeight: 30 }}>
          {dark ? null : <div style={costBox('clamp(30px, 17cqh, 42px)', 'auto', 'clamp(' + size.costTile + 'px, 14cqh, 30px)', 2, L.tf)}>{card.cost}</div>}
          {dark
            ? <div style={{ flex: 1, minWidth: 0, padding: '5px 7px 3px', fontFamily: font.display, lineHeight: 1.05, letterSpacing: '.02em', color: L.ink, ...oneLine(card.name, '100cqw - 16px', 27, 12) }}>{card.name}</div>
            : <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', padding: '3px 6px 2px', fontFamily: font.display, fontSize: 'clamp(' + size.tileName + 'px, 13cqh, 27px)', lineHeight: 1, letterSpacing: '.02em', color: L.ink, ...clamp(2) }}>{card.name}</div>}
        </div>
        <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
          <div style={{ position: 'relative', height: '100%', aspectRatio: '1 / 1', minWidth: 54, maxWidth: '45%', flex: 'none', borderRight: '2px solid ' + L.edge }}>
            <CardArt cardId={card.id} type={card.type} iconSize={48} fit style={{ position: 'absolute', inset: 0 }} />
            {dark ? <div style={{ ...costBox(26, 26, 18, 2, L.tf), position: 'absolute', left: 0, top: 0, borderBottom: '2px solid ' + L.edge }}>{card.cost}</div> : null}
          </div>
          <div style={{ flex: 1, minWidth: 0, padding: '5px 7px', display: 'flex', flexDirection: 'column', gap: 3, overflow: 'hidden' }}>
            <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 'clamp(' + size.rulesTile + 'px, 9cqh, 19px)', lineHeight: 1.15, color: L.ink, minHeight: 0, overflow: 'hidden' }}><CardText text={card.text} gap="0.35em" /></div>
            <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.body, fontWeight: 600, fontSize: 'clamp(' + size.meta + 'px, 7cqh, 14px)', lineHeight: 1, color: L.meta, whiteSpace: 'nowrap', overflow: 'hidden' }}>
              <TypeMark type={card.type} />{L.tf ? 'Transformed · ' : ''}{typeLabel[card.type]}{tagsOf(card)}
            </div>
          </div>
        </div>
        {card.foot ? <FootStrip foot={card.foot} /> : null}
        {p.selectable ? <Tick on={!!p.selected} /> : null}
        {p.selected && p.stamp ? <StampMark text={p.stamp} /> : null}
        {p.onRead ? <ReadButton name={card.name} onRead={p.onRead} /> : null}
      </div>
    );
  }

  if (variant === 'row') {
    // a row in Seal mode isn't read-only: it takes its share of the rack like the rest
    const readOnly = p.buy === undefined && p.need === undefined && !p.seal;
    return (
      // On the rack a row takes its share of the screen (no cap); read-only rows keep 46-60 (two lines: name 19 + text 14
      // + padding and borders). Type and art scale with the row's height (cqh), never below the drawn sizes.
      <div {...common} style={{ flex: '1 1 0', minHeight: readOnly ? 46 : 44, ...(readOnly ? { maxHeight: 84 } : {}), containerType: 'size', display: 'flex', alignItems: 'stretch', background: L.ground,
        border: '2px solid ' + L.edge, borderRadius: radius.tile, boxShadow: shadow.tile, overflow: 'hidden', opacity: p.dim || (p.need && p.need > 0 && !p.seal) ? 0.6 : 1, ...p.style }}>
        <div style={costBox('clamp(38px, 42cqh, 50px)', 'auto', 'clamp(' + size.costRow + 'px, 30cqh, 34px)', 2, L.tf)}>{card.cost}</div>
        <CardArt cardId={card.id} type={card.type} iconSize={52} fit style={{ height: '100%', aspectRatio: '1 / 1', minWidth: 66, maxWidth: '30%', flex: 'none', borderRight: '2px solid ' + L.edge }} />
        <div style={{ flex: 1, minWidth: 0, padding: readOnly ? '3px 8px' : '4px 8px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, overflow: 'hidden', color: L.ink }}>
          {readOnly ? (
            // Read-only rows (watching another turn) are 42-60 high: three lines were cut off at the bottom, so the type
            // and VP sit beside the name and the ability has the second line.
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0 }}>
              <div style={{ flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 'clamp(' + size.rowName + 'px, 24cqh, 27px)', lineHeight: 1, letterSpacing: '.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</div>
              <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 3, fontFamily: font.body, fontWeight: 600, fontSize: size.meta, lineHeight: 1, color: L.meta }}>
                <TypeMark type={card.type} />{card.vp} VP{card.tags ? ' · ' + card.tags : ''}
              </div>
            </div>
          ) : <div style={{ fontFamily: font.display, fontSize: 'clamp(' + size.rowName + 'px, 24cqh, 27px)', lineHeight: 1, letterSpacing: '.02em', ...(dark ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : {}) }}>{card.name}</div>}
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 'clamp(12.5px, 14cqh, 16px)', lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.text.split('\n').join('  ·  ')}</div>
          {readOnly ? null : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.body, fontWeight: 600, fontSize: size.meta, lineHeight: 1, color: L.meta, whiteSpace: 'nowrap', overflow: 'hidden' }}>
              {card.surged ? <span style={{ background: night.mysticDeep, color: color.white, padding: '2px 5px 1px', borderRadius: 3, fontWeight: 700, fontSize: 9.5, letterSpacing: '.07em', flex: 'none' }}>SURGED</span> : null}
              <TypeMark type={card.type} />{L.tf ? 'Transformed · ' : ''}{typeLabel[card.type] || 'No type'} · {card.vp} VP{tagsOf(card)}
            </div>
          )}
        </div>
        {p.seal ? (
          <div role="button" aria-label={(p.seal.on ? 'Picked to Seal: ' : 'Seal ') + card.name} aria-pressed={p.seal.on} onClick={ev => { ev.stopPropagation(); p.seal!.onPress(); }}
            style={{ width: 62, flex: 'none', background: p.seal.on ? color.gold : night.mysticDeep, color: p.seal.on ? color.ink : color.white, borderLeft: '2px solid ' + color.ink,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', cursor: 'pointer' }}>{p.seal.on ? '✓ SEAL' : 'SEAL'}</div>
        ) : p.buy ? (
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
      <div {...common} style={{ position: 'relative', flex: 'none', width: 70, height: 104, background: L.ground, border: '2px solid ' + L.edge, borderRadius: radius.mini,
        boxShadow: '2px 3px 0 rgba(0,0,0,.35)', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', ...p.style }}>
        <div style={{ flex: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid ' + L.edge }}>
          <div style={{ ...costBox(20, 20, 15, 2, L.tf), minWidth: 20, width: 'auto' }}>{card.cost}</div>
          <div style={{ paddingRight: 3, display: 'flex' }}><TypeMark type={card.type} size={14} outline={2} /></div>
        </div>
        <CardArt cardId={card.id} type={card.type} iconSize={56} dot={5} style={{ flex: 1, minHeight: 0 }} />
        <div style={{ flex: 'none', borderTop: '2px solid ' + L.edge, padding: '3px 4px', fontFamily: font.display, fontSize: size.miniName, lineHeight: 0.98, color: L.ink, ...(dark ? oneLine(card.name, '62px', size.miniName, 9) : {}) }}>{card.name}</div>
        {p.powerTag !== undefined ? <div style={{ color: color.ink, position: 'absolute', right: -2, top: 22, background: color.gold, border: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 15, padding: '2px 5px 1px' }}>+{p.powerTag}</div> : null}
        {p.countTag && p.countTag > 1 ? <div style={{ color: color.ink, position: 'absolute', right: -1, top: 24, background: color.gold, border: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 16, padding: '2px 6px 1px' }}>×{p.countTag}</div> : null}
      </div>
    );
  }

  return (
    <div {...common} style={{ width: 300, background: L.ground, border: border.cover + 'px solid ' + L.edge, borderRadius: radius.cover, display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', ...p.style }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'stretch', borderBottom: '3px solid ' + L.edge }}>
        <div style={costBox(46, 46, size.costFull, 3, L.tf)}>{card.cost}</div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px', fontFamily: font.body, fontWeight: 700, fontSize: 13, letterSpacing: '.08em', textTransform: 'uppercase', color: L.tf ? night.mystic : color.ink }}>
          {card.level ? <LevelBadge level={card.level} /> : null}
          {L.tf && !p.headLabel ? <Flourish size={11} /> : null}
          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.headLabel ?? (card.character ? 'Character' : L.tf ? 'Transformed' + (card.from ? ' · from ' + card.from : '') : card.superVillain ? 'Super-Villain · ' + card.vp + ' VP' : typeLabel[card.type] || 'No card type')}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', paddingRight: 9 }}><TypeMark type={card.type} size={26} outline={1.8} /></div>
      </div>
      {/* Square at the card's width (pass a wider style.width on a bigger phone), so a square picture is never cropped
          at the sides; it gives up height first when the screen is short. */}
      <CardArt cardId={card.id} type={card.type} iconSize={170} dot={6} showSfx={p.sfx !== false} spinRays hiRes style={{ flex: '0 1 auto', aspectRatio: '1 / 1', minHeight: 60, borderBottom: '3px solid ' + L.edge }} />
      <div style={{ flex: 'none', padding: '8px 11px 10px', display: 'flex', flexDirection: 'column', gap: 5, color: L.ink }}>
        <div style={{ fontFamily: font.display, fontSize: card.name.length > 18 ? 28 : size.fullName, lineHeight: 0.9, letterSpacing: '.03em', ...(dark ? oneLine(card.name, '280px', 30, 16) : {}) }}>{card.name}</div>
        {card.banner ? <Banner text={card.banner} /> : null}
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: fullTextSize(card.text), lineHeight: 1.2, ...(L.tf ? { background: night.tfBox, border: '1.5px solid ' + night.mystic, borderRadius: 4, padding: '8px 10px 9px' } : {}) }}><CardText text={card.text} /></div>
        {p.footer}
        {card.character ? null : <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1, color: L.meta }}>{card.vp} VP{tagsOf(card)}</div>}
      </div>
    </div>
  );
}
