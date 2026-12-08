import React from 'react';
import type { CardFaceData } from './types';
import { viewW } from '../../design/simulate';
import { CardFace } from './CardFace';
import { CardArt } from './CardArt';
import { RollingNumber } from './motion/RollingNumber';
import { STAR_PATH, Shimmer } from './motion/pieces';
import { color, dcSkin, dcWord, font, night, onGround, radius, shadow, space, typeTint } from './tokens';
import { SrFitName } from './srMarks';
import { SealMark } from './jldMarks';
import { LongPress } from './Rulings';
import { AgesStructure, type AgesView } from './ages/AgesStructure';

export type LineUpSlot =
  | { kind: 'card'; card: CardFaceData; affordable?: boolean; need?: number
      /** War of Light (W8): the card that has been there longest (NEXT OUT, dashed) or just came in (NEW) */
      tab?: 'NEXT OUT' | 'NEW' }
  | { kind: 'gap'; note?: string };

export interface StackInfo { count: number; cost?: number; affordable?: boolean; need?: number }

export interface LineUpProps {
  slots: LineUpSlot[];
  /** Read-only when watching someone else's turn. */
  readOnly?: boolean;
  kick: StackInfo;
  /** null when the stack is empty (the game ends). faceDown while the next one waits. */
  superVillain: (StackInfo & { card?: CardFaceData; faceDown?: boolean
    /** War of Light: kept as a trophy it's worth the card's VP, as a weapon this */
    weaponVp?: number
    /** War of Light: what the price includes because the player on turn has beaten the most */
    surcharge?: number
    /** War of Light Balanced: the Menace on the price (it falls a turn at a time), beside the surcharge */
    menace?: number
    /** War of Light: what the Super-Villain's passive is counting (Krona's CLOCK 7/12, a POSSESSED seat) */
    chips?: { text: string; warn?: boolean }[]
    /** War of Light, the Anti-Monitor: short of his price but he can be struck; not greyed, STRIKE in place of NEEDED */
    strike?: boolean }) | null;
  /** Justice League Dark: the Mystic Ritual stack in the Kick's place (its name, picture, line and empty note) */
  kickCard?: { id: string; name: string; text: string; empty: string };
  /** Justice League Dark: the Transformation Zone, opened to read (never bought) */
  zone?: { count: number; onOpen: () => void };
  /** Justice League Dark: the rows only (the stacks are in their own row above, or not shown when watching) */
  rowsOnly?: boolean;
  /** Justice League Dark's Seal mode (README 06): the rows a card lets you Seal read SEAL, the others fade */
  seal?: { eligible: number[]; picked: number[]; onToggle: (slot: number) => void };
  weaknessCount: number;
  mainDeckCount: number;
  /** War of Light (W8): a line over the rows saying what happens if nothing leaves the Line-Up this turn */
  note?: string;
  /** Tapping a card (a row, the Kick or the Super-Villain) reads it in full; only its BUY strip buys. */
  onOpen?: (target: number | 'kick' | 'superVillain') => void;
  onBuy?: (target: number | 'kick' | 'superVillain') => void;
  /** A press held on a card opens it in full with its rulings up (the card lookup). */
  onLongOpen?: (target: number | 'kick' | 'superVillain') => void;
  /** Lantern Ages: the Age's structure in the rows' place (its uncovered cards are the slots, by index) */
  ages?: AgesView;
}

const dashed: React.CSSProperties = { border: '2px dashed ' + onGround.dash, borderRadius: radius.tile, display: 'flex', alignItems: 'center', justifyContent: 'center',
  fontFamily: font.body, fontWeight: 600, fontSize: 13, color: onGround.muted, textAlign: 'center' };

export function LineUp(p: LineUpProps) {
  if (p.ages) return <AgesStructure {...p} ages={p.ages} />;
  const sv = p.superVillain;
  const long = (t: number | 'kick' | 'superVillain') => (p.onLongOpen ? () => p.onLongOpen!(t) : undefined);
  return (
    // Justice League Dark's Surges can make 6–8 rows: on a short phone they keep 44 and the list scrolls inside its frame
    <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: space.row, overflowY: 'auto', overflowX: 'hidden', scrollbarWidth: 'none' }}>
      {p.note ? <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 11.5, lineHeight: 1.25, color: onGround.muted }}>{p.note}</div> : null}
      {p.slots.map((s, i) => s.kind === 'gap' ? (
        <div key={'g' + i} data-dc={'lineUp:' + i} style={{ ...dashed, flex: '1 1 0', minHeight: 44, ...(p.readOnly ? { maxHeight: 84 } : {}) }}>{s.note ?? 'Refills at end of turn'}</div>
      ) : (
        <LongPress key={s.card.id + i} onLong={long(i)}>{p.seal ? (
          <CardFace anchor={'lineUp:' + i} card={s.card} variant="row" onPress={() => p.onOpen?.(i)}
            {...(p.seal.eligible.includes(i) ? { seal: { on: p.seal.picked.includes(i), onPress: () => p.seal!.onToggle(i) } } : { dim: true, need: 0, buy: false })} />
        ) : (
        s.tab ? (
          // W8: a tab hanging from the row's top edge (18 tall, 10.5 px 700): NEXT OUT dashed, NEW gold
          <div style={{ flex: '1 1 0', minHeight: 44, position: 'relative', display: 'flex', marginTop: 8 }}>
            <span style={{ position: 'absolute', right: 70, top: -10, zIndex: 3, height: 18, display: 'inline-flex', alignItems: 'center', padding: '0 7px', borderRadius: 3, fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.06em', whiteSpace: 'nowrap',
              ...(s.tab === 'NEW' ? { background: color.gold, color: color.ink, border: '2px solid ' + color.ink } : { background: color.card, color: color.ink, border: '2px dashed ' + color.ink }) }}>{s.tab === 'NEXT OUT' ? 'NEXT OUT ↓' : 'NEW'}</span>
            <CardFace anchor={'lineUp:' + i} card={s.card} variant="row" style={{ flex: 1 }}
              buy={p.readOnly ? undefined : !!s.affordable} need={p.readOnly || s.affordable ? undefined : s.need}
              onPress={() => p.onOpen?.(i)} onBuy={!p.readOnly && s.affordable && p.onBuy ? () => p.onBuy!(i) : undefined} />
          </div>
        ) :
        <CardFace anchor={'lineUp:' + i} card={s.card} variant="row"
          buy={p.readOnly ? undefined : !!s.affordable} need={p.readOnly || s.affordable ? undefined : s.need}
          onPress={() => p.onOpen?.(i)} onBuy={!p.readOnly && s.affordable && p.onBuy ? () => p.onBuy!(i) : undefined} />
        )}</LongPress>
      ))}
      {p.rowsOnly ? null : <>
      <div style={{ flex: 'none', display: 'grid', gridTemplateColumns: '1fr 2fr', gap: space.row, marginTop: 4 }}>
        {p.kick.count > 0 ? (
          <LongPress onLong={long('kick')}><div role="button" data-sfx="cardOpen" data-dc="kick" aria-label={(p.kickCard?.name ?? 'Kick') + ', cost ' + (p.kick.cost ?? 3) + ', ' + p.kick.count + ' left'} onClick={() => p.onOpen?.('kick')}
            // dimmed when you can't afford one, as the Super-Villain is
            style={{ color: color.ink, height: 66, background: color.card, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.stack, display: 'flex', flexDirection: 'column', overflow: 'hidden', opacity: !p.readOnly && !p.kick.affordable && (p.kick.need ?? 0) > 0 ? 0.6 : 1 }}>
            <div style={{ flex: 'none', display: 'flex', alignItems: 'stretch', borderBottom: '2px solid ' + color.ink }}>
              <div style={{ color: color.ink, width: 24, flex: 'none', background: color.white, borderRight: '2px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 17 }}>{p.kick.cost ?? 3}</div>
              <div style={{ flex: 1, minWidth: 0, padding: '3px 5px 2px', fontFamily: font.display, fontSize: (p.kickCard?.name ?? 'Kick').length > 7 ? (viewW() < 380 ? 12 : 13) : 15, lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{(p.kickCard?.name ?? 'Kick').toUpperCase()}</div>
              {!p.readOnly && p.kick.affordable ? <div role="button" data-sfx="press" aria-label={'Buy a ' + (p.kickCard?.name ?? 'Kick')} onClick={ev => { ev.stopPropagation(); p.onBuy?.('kick'); }} style={{ color: color.ink, background: color.gold, borderLeft: '2px solid ' + color.ink, padding: '3px 6px 2px', fontFamily: font.display, fontSize: 13, cursor: 'pointer', position: 'relative', overflow: 'hidden' }}>BUY<Shimmer /></div> : null}
            </div>
            <div style={{ flex: 1, display: 'flex' }}>
              <CardArt cardId={p.kickCard?.id ?? 'kick'} type="superPower" iconSize={36} style={{ width: 40, flex: 'none', borderRight: '2px solid ' + color.ink }} />
              <div style={{ flex: 1, minWidth: 0, padding: '3px 5px', fontFamily: font.body, fontWeight: 700, fontSize: p.kickCard?.text.includes('·') ? 10.5 : 11.5, lineHeight: p.kickCard?.text.includes('·') ? 1.12 : 1.2 }}>{p.kickCard?.text ?? '+2 Power'}{p.kickCard?.text.includes('·') ? ' · ' : <br />}<RollingNumber value={p.kick.count} /> left</div>
            </div>
          </div></LongPress>
        ) : (
          <div style={{ ...dashed, height: 66 }}>{p.kickCard?.empty ?? 'No Kicks left'}</div>
        )}
        {sv ? (
          <div style={{ position: 'relative', minWidth: 0 }}>
          <LongPress onLong={sv.card && !sv.faceDown ? long('superVillain') : undefined}><div role="button" data-sfx="cardOpen" data-dc="superVillain" aria-label={sv.faceDown || !sv.card ? 'Next Super-Villain, face down' : sv.card.name + ', Super-Villain, cost ' + sv.card.cost}
            onClick={() => (sv.card && !sv.faceDown ? p.onOpen?.('superVillain') : undefined)}
            style={{ height: 66, background: color.ink, color: color.card, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.stack, display: 'flex', alignItems: 'stretch', overflow: 'hidden', opacity: !p.readOnly && !sv.affordable && !sv.strike && (sv.need ?? 0) > 0 ? 0.6 : 1 }}>
            <div style={{ width: 32, flex: 'none', background: color.white, color: color.ink, borderRight: '2px solid ' + color.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, fontFamily: font.display, fontSize: 23, lineHeight: 1 }}>{sv.faceDown || !sv.card ? '?' : sv.card.cost}
              {sv.surcharge && sv.card && !sv.faceDown ? <span aria-label={'Includes ' + sv.surcharge + ' extra'} style={{ background: color.gold, border: '1.5px solid ' + color.ink, borderRadius: 3, padding: '1px 3px 0', fontSize: 12, lineHeight: 1 }}>+{sv.surcharge}</span> : null}
              {sv.menace && sv.card && !sv.faceDown ? <span data-dc="menace" aria-label={'Includes ' + sv.menace + ' Menace'} style={{ background: color.alarm, color: color.white, border: '1.5px solid ' + color.ink, borderRadius: 3, padding: '1px 3px 0', fontSize: 12, lineHeight: 1 }}>+{sv.menace}</span> : null}
            </div>
            {sv.card && !sv.faceDown ? <CardArt cardId={sv.card.id} type="villain" iconSize={58} style={{ width: viewW() < 375 ? 44 : 66, flex: 'none', borderRight: '2px solid ' + color.ink }} /> : <div style={{ width: viewW() < 375 ? 44 : 66, flex: 'none', borderRight: '2px solid ' + color.ink, backgroundImage: 'radial-gradient(circle, rgba(244,205,75,.4) 1.4px, transparent 1.8px)', backgroundSize: '6px 6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg viewBox="0 0 24 24" aria-hidden style={{ width: 34, height: 34 }}><path d={STAR_PATH} fill={color.gold} stroke={color.card} strokeWidth={1.2} strokeLinejoin="round" /></svg>
            </div>}
            <div style={{ flex: 1, minWidth: 0, padding: '5px 7px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, position: 'relative' }}>
              <div style={{ fontFamily: font.display, fontSize: sv.card && !sv.faceDown && svName(sv.card.name).length > 20 ? 14 : 17, lineHeight: 1.02, whiteSpace: viewW() < 375 && !(sv.faceDown || !sv.card) ? 'nowrap' : undefined, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', ...(sv.chips?.length ? { paddingTop: 11 } : {}) }}>{sv.faceDown || !sv.card ? dcWord('NEXT SUPER-VILLAIN') : svName(sv.card.name).toUpperCase()}</div>
              <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, lineHeight: 1.15, color: color.mutedOnInk, overflow: 'hidden' }}>{sv.faceDown || !sv.card ? 'Face down · ' + sv.count + ' left' : sv.weaponVp !== undefined ? (dcWord('VP') === 'VP' ? 'Trophy ' + sv.card.vp + ' VP · ' : sv.card.vp + ' Legend · ') + (sv.count > 1 ? (sv.count - 1) + ' more' : 'the last') : (sv.card.level ? 'Level ' + sv.card.level + ' of 4 · ' : dcWord('Super-Villain') + ' · ') + sv.card.vp + ' ' + dcWord('VP') + ' · ' + (sv.count - 1) + ' more'}</div>
            </div>
            {!p.readOnly && sv.card && !sv.faceDown ? (sv.affordable
              ? <div role="button" data-sfx="press" aria-label={'Defeat ' + sv.card.name} onClick={ev => { ev.stopPropagation(); p.onBuy?.('superVillain'); }} style={{ width: 42, flex: 'none', background: color.gold, color: color.ink, borderLeft: '2px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 15, cursor: 'pointer', position: 'relative', overflow: 'hidden' }}>BUY<Shimmer /></div>
              : sv.strike
              ? <div role="button" data-sfx="press" data-dc="svStrike" aria-label={'Strike ' + sv.card.name} onClick={ev => { ev.stopPropagation(); p.onOpen?.('superVillain'); }} style={{ width: 46, flex: 'none', background: color.gold, color: color.ink, borderLeft: '2px solid ' + color.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, textAlign: 'center', cursor: 'pointer' }}><div style={{ fontFamily: font.display, fontSize: 13, lineHeight: 1 }}>STRIKE</div><div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10, lineHeight: 1 }}>+{sv.need} to beat</div></div>
              : <div style={{ width: 46, flex: 'none', borderLeft: '2px dashed ' + color.card, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, textAlign: 'center' }}><div style={{ fontFamily: font.display, fontSize: 16, lineHeight: 1 }}>+{sv.need}</div><div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, lineHeight: 1 }}>NEEDED</div></div>) : null}
          </div></LongPress>
          {/* what his passive is counting: one line over the tile (so a dimmed tile doesn't fade it), from after the price to before BUY / NEEDED */}
          {sv.chips?.length && sv.card && !sv.faceDown ? <div style={{ position: 'absolute', top: 4, left: 37, right: p.readOnly ? 6 : sv.affordable ? 48 : 52, display: 'flex', justifyContent: 'flex-end', gap: 3, pointerEvents: 'none' }}>{sv.chips.map(ch => <span key={ch.text} data-dc="passiveChip" style={{ minWidth: 0, maxWidth: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', background: ch.warn ? color.alarm : color.gold, color: ch.warn ? color.white : color.ink, border: '1.5px solid ' + color.ink, borderRadius: 3, padding: '1px 3px 0', fontFamily: font.display, fontSize: 10, lineHeight: 1.1, letterSpacing: 0.3 }}>{ch.text}</span>)}</div> : null}
          </div>
        ) : <div style={{ ...dashed, height: 66 }}>No Super-Villains left</div>}
      </div>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1, color: onGround.muted, padding: '2px 2px 0' }}>
        <span style={{ flex: 1 }}>{p.weaknessCount > 0 ? <span data-dc="weakness">{dcWord('Weakness')} <RollingNumber value={p.weaknessCount} /></span> : dcWord('No Weaknesses left')} · <span data-dc="mainDeck">{dcWord('Main deck')} <RollingNumber value={p.mainDeckCount} /></span></span>
        {p.zone ? (
          <button onClick={p.zone.onOpen} data-sfx="sheetOpen" aria-label="The Transformation Zone: look"
            style={{ flex: 'none', minHeight: 44, margin: '-12px 0', padding: '0 2px', background: 'transparent', border: 0, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, height: 28, padding: '0 10px', borderRadius: 14, background: night.tfCard, border: '2px solid ' + night.mystic, color: night.mystic,
              fontFamily: font.display, fontSize: 14, letterSpacing: '.04em', whiteSpace: 'nowrap' }}>✦ TRANSFORMATION ZONE · {p.zone.count} · LOOK</span>
          </button>
        ) : null}
      </div>
      </>}
    </div>
  );
}

/** A Super-Villain's name on its tile: a long one on a phone under 420 wide keeps its first part (Saltroad's "The
 *  Sleeping Sphinx of Amaru" is "The Sleeping Sphinx"; the card's sheet has the whole name). */
function svName(name: string): string {
  if (name.length <= 20 || viewW() >= 420) return name;
  return name.split(/,| of | the /i)[0].trim() || name;
}

/**
 * Justice League Dark's Line-Up as a grid (round 3 §2, §3): 2 columns, gap 6, every row an equal share of the height
 * (r = ceil(n / 2) rows), scrolling only past 12. A tile: the picture filling it with the cost on its corner (gold
 * when you can afford it), the name and the first line of text, a SURGED tag; in Seal mode a SEAL strip at its foot.
 * Tapping a tile reads it in full (BUY, or SEAL IT, there). An empty place is a dashed tile. Read-only when watching.
 */
export function LineUpGrid(p: LineUpProps) {
  const long = (t: number) => (p.onLongOpen ? () => p.onLongOpen!(t) : undefined);
  const rows = Math.max(1, Math.ceil(p.slots.length / 2));
  return (
    <div data-dc="lineUpGrid" style={{ flex: '1 1 0', minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 6,
      gridTemplateRows: 'repeat(' + rows + ', minmax(' + (p.slots.length > 12 ? 64 : 40) + 'px, 1fr))', ...(p.slots.length > 12 ? { overflowY: 'auto' } : {}) }}>
      {p.slots.map((s, i) => s.kind === 'gap' ? (
        <div key={'g' + i} data-dc={'lineUp:' + i} style={{ minHeight: 0, boxSizing: 'border-box', border: '2px dashed rgba(143,211,208,.6)', borderRadius: 6, display: 'flex', alignItems: 'center',
          justifyContent: 'center', textAlign: 'center', padding: 6, fontFamily: font.body, fontWeight: 600, fontSize: 11.5, lineHeight: 1.25, color: night.mystic }}>{s.note ?? 'Bought · refills at the end of the turn'}</div>
      ) : (() => {
        const eligible = p.seal ? p.seal.eligible.includes(i) : false;
        const picked = p.seal ? p.seal.picked.includes(i) : false;
        const ok = !p.readOnly && !p.seal && !!s.affordable;
        // on your rack, a card you can't afford is greyed out (still tappable, to read)
        const grey = !p.readOnly && !p.seal && !s.affordable;
        const first = s.card.text.split('\n')[0] ?? '';
        return (
          <LongPress key={s.card.id + i} onLong={long(i)}><div data-dc={'lineUp:' + i} data-sfx="cardOpen" role="button" aria-label={s.card.name + ', cost ' + s.card.cost + (ok ? ', you can afford it' : '')} onClick={() => p.onOpen?.(i)}
            style={{ position: 'relative', minHeight: 0, boxSizing: 'border-box', border: '2px solid ' + color.ink, borderRadius: 6, boxShadow: '2px 2px 0 #000', overflow: 'hidden',
              display: 'flex', flexDirection: 'column', color: color.ink, background: typeTint[s.card.type], cursor: 'pointer', opacity: p.seal && !eligible ? 0.45 : grey ? 0.5 : 1, filter: grey ? 'grayscale(.85)' : undefined }}>
            <div style={{ flex: '1 1 0', minHeight: 0, position: 'relative', borderBottom: '2px solid ' + color.ink }}>
              <CardArt cardId={s.card.id} type={s.card.type} iconSize={40} fit focus="center 30%" style={{ position: 'absolute', inset: 0 }} />
              <span style={{ position: 'absolute', left: 0, top: 0, minWidth: 24, height: 24, boxSizing: 'border-box', background: ok ? color.gold : color.white, borderStyle: 'solid', borderColor: color.ink,
                borderWidth: '0 2px 2px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 17 }}>{s.card.cost}</span>
              {s.card.surged ? <span style={{ position: 'absolute', right: 3, top: 3, background: night.mysticDeep, color: color.white, padding: '2px 5px 1px', borderRadius: 3, fontFamily: font.body, fontWeight: 700, fontSize: 9.5, lineHeight: 1, letterSpacing: '.07em' }}>SURGED</span> : null}
            </div>
            {/* Saltroad: a long Bazaar name shrinks to fit before it is cut short (Caravanserai Gate at 375) */}
            {dcSkin() === 'salt' ? <SrFitName text={s.card.name} base={15} min={10} style={{ flex: 'none', padding: '3px 6px 1px', fontFamily: font.display, lineHeight: 1.05, letterSpacing: '.02em' }} />
              : <div style={{ flex: 'none', padding: '3px 6px 1px', fontFamily: font.display, fontSize: 15, lineHeight: 1.05, letterSpacing: '.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.card.name}</div>}
            <div style={{ flex: 'none', padding: '0 6px 4px', fontFamily: font.body, fontWeight: 600, fontSize: 10.5, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{first}</div>
            {p.seal && eligible ? (
              <div role="button" data-sfx={picked ? 'unselect' : 'select'} aria-label={(picked ? 'Picked to Seal: ' : 'Seal ') + s.card.name} aria-pressed={picked} onClick={ev => { ev.stopPropagation(); p.seal!.onToggle(i); }}
                style={{ flex: 'none', height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, background: picked ? color.gold : night.mysticDeep, color: picked ? color.ink : color.white,
                  borderTop: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 15, letterSpacing: '.05em', cursor: 'pointer' }}>
                <SealMark size={14} tone={picked ? color.ink : undefined} />{picked ? '✓ SEAL' : 'SEAL'}
              </div>
            ) : null}
          </div></LongPress>
        );
      })())}
    </div>
  );
}
