import React from 'react';
import type { CardFaceData } from './types';
import { CardFace } from './CardFace';
import { CardArt } from './CardArt';
import { RollingNumber } from './motion/RollingNumber';
import { STAR_PATH, Shimmer } from './motion/pieces';
import { color, font, night, onGround, radius, shadow, space } from './tokens';

export type LineUpSlot =
  | { kind: 'card'; card: CardFaceData; affordable?: boolean; need?: number }
  | { kind: 'gap'; note?: string };

export interface StackInfo { count: number; cost?: number; affordable?: boolean; need?: number }

export interface LineUpProps {
  slots: LineUpSlot[];
  /** Read-only when watching someone else's turn. */
  readOnly?: boolean;
  kick: StackInfo;
  /** null when the stack is empty (the game ends). faceDown while the next one waits. */
  superVillain: (StackInfo & { card?: CardFaceData; faceDown?: boolean }) | null;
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
  /** Tapping a card (a row, the Kick or the Super-Villain) reads it in full; only its BUY strip buys. */
  onOpen?: (target: number | 'kick' | 'superVillain') => void;
  onBuy?: (target: number | 'kick' | 'superVillain') => void;
}

const dashed: React.CSSProperties = { border: '2px dashed ' + onGround.dash, borderRadius: radius.tile, display: 'flex', alignItems: 'center', justifyContent: 'center',
  fontFamily: font.body, fontWeight: 600, fontSize: 13, color: onGround.muted, textAlign: 'center' };

export function LineUp(p: LineUpProps) {
  const sv = p.superVillain;
  return (
    // Justice League Dark's Surges can make 6–8 rows: on a short phone they keep 44 and the list scrolls inside its frame
    <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: space.row, ...(p.slots.length > 5 ? { overflowY: 'auto' } : {}) }}>
      {p.slots.map((s, i) => s.kind === 'gap' ? (
        <div key={'g' + i} data-dc={'lineUp:' + i} style={{ ...dashed, flex: '1 1 0', minHeight: 44, ...(p.readOnly ? { maxHeight: 60 } : {}) }}>{s.note ?? 'Refills at end of turn'}</div>
      ) : (
        p.seal ? (
          <CardFace key={s.card.id + i} anchor={'lineUp:' + i} card={s.card} variant="row" onPress={() => p.onOpen?.(i)}
            {...(p.seal.eligible.includes(i) ? { seal: { on: p.seal.picked.includes(i), onPress: () => p.seal!.onToggle(i) } } : { dim: true, need: 0, buy: false })} />
        ) : (
        <CardFace key={s.card.id + i} anchor={'lineUp:' + i} card={s.card} variant="row"
          buy={p.readOnly ? undefined : !!s.affordable} need={p.readOnly || s.affordable ? undefined : s.need}
          onPress={() => p.onOpen?.(i)} onBuy={!p.readOnly && s.affordable && p.onBuy ? () => p.onBuy!(i) : undefined} />
        )
      ))}
      {p.rowsOnly ? null : <>
      <div style={{ flex: 'none', display: 'grid', gridTemplateColumns: '1fr 2fr', gap: space.row, marginTop: 4 }}>
        {p.kick.count > 0 ? (
          <div role="button" data-dc="kick" aria-label={(p.kickCard?.name ?? 'Kick') + ', cost ' + (p.kick.cost ?? 3) + ', ' + p.kick.count + ' left'} onClick={() => p.onOpen?.('kick')}
            // dimmed when you can't afford one, as the Super-Villain is
            style={{ color: color.ink, height: 66, background: color.card, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.stack, display: 'flex', flexDirection: 'column', overflow: 'hidden', opacity: !p.readOnly && !p.kick.affordable && (p.kick.need ?? 0) > 0 ? 0.6 : 1 }}>
            <div style={{ flex: 'none', display: 'flex', alignItems: 'stretch', borderBottom: '2px solid ' + color.ink }}>
              <div style={{ color: color.ink, width: 24, flex: 'none', background: color.white, borderRight: '2px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 17 }}>{p.kick.cost ?? 3}</div>
              <div style={{ flex: 1, minWidth: 0, padding: '3px 5px 2px', fontFamily: font.display, fontSize: 15, lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{(p.kickCard?.name ?? 'Kick').toUpperCase()}</div>
              {!p.readOnly && p.kick.affordable ? <div role="button" aria-label={'Buy a ' + (p.kickCard?.name ?? 'Kick')} onClick={ev => { ev.stopPropagation(); p.onBuy?.('kick'); }} style={{ color: color.ink, background: color.gold, borderLeft: '2px solid ' + color.ink, padding: '3px 6px 2px', fontFamily: font.display, fontSize: 13, cursor: 'pointer', position: 'relative', overflow: 'hidden' }}>BUY<Shimmer /></div> : null}
            </div>
            <div style={{ flex: 1, display: 'flex' }}>
              <CardArt cardId={p.kickCard?.id ?? 'kick'} type="superPower" iconSize={36} style={{ width: 40, flex: 'none', borderRight: '2px solid ' + color.ink }} />
              <div style={{ flex: 1, padding: '4px 6px', fontFamily: font.body, fontWeight: 700, fontSize: 11.5, lineHeight: 1.2 }}>{p.kickCard?.text ?? '+2 Power'}<br /><RollingNumber value={p.kick.count} /> left</div>
            </div>
          </div>
        ) : (
          <div style={{ ...dashed, height: 66 }}>{p.kickCard?.empty ?? 'No Kicks left'}</div>
        )}
        {sv ? (
          <div role="button" data-dc="superVillain" aria-label={sv.faceDown || !sv.card ? 'Next Super-Villain, face down' : sv.card.name + ', Super-Villain, cost ' + sv.card.cost}
            onClick={() => (sv.card && !sv.faceDown ? p.onOpen?.('superVillain') : undefined)}
            style={{ height: 66, background: color.ink, color: color.card, border: '2px solid ' + color.ink, borderRadius: radius.tile, boxShadow: shadow.stack, display: 'flex', alignItems: 'stretch', overflow: 'hidden', opacity: !p.readOnly && !sv.affordable && (sv.need ?? 0) > 0 ? 0.6 : 1 }}>
            <div style={{ width: 32, flex: 'none', background: color.white, color: color.ink, borderRight: '2px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 23 }}>{sv.faceDown || !sv.card ? '?' : sv.card.cost}</div>
            {sv.card && !sv.faceDown ? <CardArt cardId={sv.card.id} type="villain" iconSize={58} style={{ width: 66, flex: 'none', borderRight: '2px solid ' + color.ink }} /> : <div style={{ width: 66, flex: 'none', borderRight: '2px solid ' + color.ink, backgroundImage: 'radial-gradient(circle, rgba(244,205,75,.4) 1.4px, transparent 1.8px)', backgroundSize: '6px 6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg viewBox="0 0 24 24" aria-hidden style={{ width: 34, height: 34 }}><path d={STAR_PATH} fill={color.gold} stroke={color.card} strokeWidth={1.2} strokeLinejoin="round" /></svg>
            </div>}
            <div style={{ flex: 1, minWidth: 0, padding: '5px 7px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3 }}>
              <div style={{ fontFamily: font.display, fontSize: 17, lineHeight: 1 }}>{sv.faceDown || !sv.card ? 'NEXT SUPER-VILLAIN' : sv.card.name.toUpperCase()}</div>
              <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, lineHeight: 1.15, color: color.mutedOnInk }}>{sv.faceDown || !sv.card ? 'Face down · ' + sv.count + ' left' : (sv.card.level ? 'Level ' + sv.card.level + ' of 4 · ' : 'Super-Villain · ') + sv.card.vp + ' VP · ' + (sv.count - 1) + ' more'}</div>
            </div>
            {!p.readOnly && sv.card && !sv.faceDown ? (sv.affordable
              ? <div role="button" aria-label={'Defeat ' + sv.card.name} onClick={ev => { ev.stopPropagation(); p.onBuy?.('superVillain'); }} style={{ width: 42, flex: 'none', background: color.gold, color: color.ink, borderLeft: '2px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 15, cursor: 'pointer', position: 'relative', overflow: 'hidden' }}>BUY<Shimmer /></div>
              : <div style={{ width: 46, flex: 'none', borderLeft: '2px dashed ' + color.card, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, textAlign: 'center' }}><div style={{ fontFamily: font.display, fontSize: 16, lineHeight: 1 }}>+{sv.need}</div><div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, lineHeight: 1 }}>NEEDED</div></div>) : null}
          </div>
        ) : <div style={{ ...dashed, height: 66 }}>No Super-Villains left</div>}
      </div>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1, color: onGround.muted, padding: '2px 2px 0' }}>
        <span style={{ flex: 1 }}>{p.weaknessCount > 0 ? <span data-dc="weakness">Weakness <RollingNumber value={p.weaknessCount} /></span> : 'No Weaknesses left'} · <span data-dc="mainDeck">Main deck <RollingNumber value={p.mainDeckCount} /></span></span>
        {p.zone ? (
          <button onClick={p.zone.onOpen} aria-label="The Transformation Zone: look"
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
