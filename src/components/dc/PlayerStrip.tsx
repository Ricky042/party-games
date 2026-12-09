import { CryptMark } from './bnMarks';
import { CommanderMark } from './wlMarks';
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import type { HeroId } from './types';
import { HeroDisc, VpMark } from './marks';
import { WL_TAG } from './wlLook';
import { color, dcWord, font, night } from './tokens';
import { LegendMark, VowBadge } from './srMarks';
import { useDcNight } from './night';
import { SealMark } from './jldMarks';
import { viewW } from '../../design/simulate';
import { useStripTalk } from './emotes/useTableTalk';
import { DC_EMOTE_COOLDOWN_MS } from '../../types/dc';

// ── Table talk on the strip (final_A/dc-chat §1) ──

/** A muted player's mark on their disc: a slashed speech balloon. */
function MuteMark() {
  return (
    <i aria-label="muted" style={{ position: 'absolute', right: -5, bottom: -5, width: 17, height: 17, borderRadius: '50%', background: color.ink, border: '1.5px solid ' + color.card, boxSizing: 'border-box',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2 }}>
      <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden><path d="M2,2.5 H10 V8 H6 L3.5,10 V8 H2Z" fill="none" stroke={color.card} strokeWidth="1.4" strokeLinejoin="round" /><path d="M1,11 L11,1" stroke={color.card} strokeWidth="1.5" strokeLinecap="round" /></svg>
    </i>
  );
}

/** The ring on your disc: filling as you hold (400 linear), sweeping the cooldown away. */
function YouRing({ state, disc, coolLeft, dark }: { state: string; disc: number; coolLeft: number; dark: boolean }) {
  if (state !== 'press' && state !== 'cool') return null;
  const s = disc + 8, r = s / 2 - 2, c = dark ? night.mystic : color.gold;
  const ring = { fill: 'none', pathLength: 100, strokeDasharray: '100 100', transform: 'rotate(-90 ' + s / 2 + ' ' + s / 2 + ')' };
  return (
    <svg aria-hidden width={s} height={s} viewBox={'0 0 ' + s + ' ' + s} style={{ position: 'absolute', left: -4, top: -4, pointerEvents: 'none', overflow: 'visible' }}>
      {state === 'press' ? (
        <circle cx={s / 2} cy={s / 2} r={r} {...ring} stroke={c} strokeWidth={3.5} strokeLinecap="round" style={{ animation: 'dcTalkHold 400ms linear forwards' }} />
      ) : (
        <>
          <circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke="rgba(246,238,219,.25)" strokeWidth={2.5} />
          <circle cx={s / 2} cy={s / 2} r={r} {...ring} stroke={c} strokeWidth={2.5}
            style={{ animation: 'dcTalkCool ' + DC_EMOTE_COOLDOWN_MS + 'ms linear forwards', animationDelay: -(DC_EMOTE_COOLDOWN_MS - coolLeft) + 'ms' }} />
        </>
      )}
    </svg>
  );
}

const noCallout = { userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' } as React.CSSProperties;

export interface Seat {
  id: string;
  name: string;
  initial: string;
  /** Emerald Dawn, before a commander is called: the colours of their cards, biggest first (the ring on their disc) */
  spectrum?: { colour: string; n: number }[];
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
  /** Blackest Night: how many cards are in their Crypt (every seat shows it) */
  crypt?: number;
  /** War of Light: how many Victory Point cards they have bought */
  vp?: number;
  /** War of Light: their commander's crown on their token (W3), filled in its Corps colour in play, dashed waiting */
  cmd?: { hex: string; light: boolean; inPlay: boolean; name: string };
  /** War of Light Balanced: their Will (0-10), a green chip on the token's upper left */
  /** War of Light Balanced: their Will as ten notches under the disc */
  willBar?: number;
  /** Emerald Dawn: their Crypt, a number on the plinth under the disc (Resurrect makes it matter) */
  cryptN?: number;
  /** Saltroad: their Legend (in the Victory Points' place) */
  legend?: number;
  /** Saltroad: their Master's Vow (in the crown's place): the House, kept or locked, its progress */
  vow?: { house: 'wardens' | 'runners' | 'embers' | 'ledgers'; kept: boolean; at: number; n: number };
  /** the Champion hints' win-chance bar: their share of the game as the room's Champion net guesses it (0 to 1) */
  odds?: number;
}

/** "45% to win" for a seat's label, when the win-chance bar is on. */
const oddsWords = (s: Seat) => (s.odds === undefined ? '' : ', ' + (s.odds > 0 && s.odds < 0.01 ? 'under 1' : Math.round(s.odds * 100)) + '% to win');

/** The win-chance bar on a seat: a 3px meter in the hint blue under its disc, its length the seat's share. Every seat's
 *  track is the same width (oddsW), under the disc whether the seat is a disc, the turn's pill or yours, so a bar never
 *  grows or shrinks because whose turn it is changed (the user, 2026-12-04). `onInk`: on an ink ground. */
function OddsMeter({ odds, onInk, style }: { odds: number; onInk?: boolean; style: React.CSSProperties }) {
  const w = Math.max(0, Math.min(1, odds));
  return (
    <span aria-hidden data-dc="oddsMeter" style={{ position: 'absolute', height: 3, borderRadius: 2, overflow: 'hidden', pointerEvents: 'none', zIndex: 1,
      background: onInk ? 'rgba(246,238,219,.3)' : 'rgba(43,33,25,.3)', ...style }}>
      <span style={{ display: 'block', height: '100%', width: (w * 100).toFixed(1) + '%', minWidth: w > 0 ? 2 : 0, borderRadius: 2, background: color.hint,
        transition: 'width .6s cubic-bezier(.2,.8,.2,1)' }} />
    </span>
  );
}

/** War of Light Balanced: a seat's Will, ten notches under its disc (public), in the Crypt and Will chips' place. */
function WillTicks({ n, crypt, onInk, style }: { n: number; crypt?: number; onInk?: boolean; style: React.CSSProperties }) {
  // Emerald Dawn's plinth (the user, 2026-12-09: "crypt numbers on players ... at a glance"): the Crypt's headstone and number
  // on the left, the Will as a ten-notch fill on the right, one 11 px strip under the disc
  const ink = onInk ? color.card : color.ink
  const track = onInk ? 'rgba(246,238,219,.3)' : 'rgba(43,33,25,.22)'
  const notches = `repeating-linear-gradient(90deg, transparent 0 calc(10% - 1px), ${onInk ? color.ink : color.card} calc(10% - 1px) 10%)`
  return (
    <span data-dc="willCount" aria-label={(crypt !== undefined ? crypt + ' in Crypt, ' : '') + n + ' Will'} style={{ position: 'absolute', height: crypt !== undefined ? 13 : 7, display: 'flex', gap: 2, alignItems: 'stretch', pointerEvents: 'none', zIndex: 3, padding: 1, borderRadius: 2, background: n >= 10 ? color.gold : onInk ? color.ink : color.card, ...style }}>
      {crypt !== undefined ? (
        <span data-dc="cryptN" style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 1, color: n >= 10 ? color.ink : ink, fontFamily: font.display, fontSize: 11, lineHeight: 1, letterSpacing: 0 }}>
          <svg width="7" height="9" viewBox="0 0 12 16" aria-hidden><path d="M1 15V6a5 5 0 0 1 10 0v9z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /></svg>{crypt}
        </span>
      ) : null}
      <span style={{ flex: 1, minWidth: 0, position: 'relative', background: track, overflow: 'hidden' }}>
        <span style={{ position: 'absolute', inset: 0, width: Math.min(100, n * 10) + '%', background: WL_TAG.will }} />
        <span style={{ position: 'absolute', inset: 0, background: notches }} />
      </span>
    </span>
  );
}

/** War of Light: a foe's commander as a 17 crown badge on the token's lower right (W3). */
function CmdCrown({ c, up }: { c: NonNullable<Seat['cmd']>;
  /** a Will bar is under the disc: the crown sits above it */
  up?: boolean }) {
  return (
    <span key={c.inPlay ? 'in' : 'wait'} className="dc-anim dc-pop dc-ease-snap" data-dc="cmdb" aria-label={c.name + (c.inPlay ? ' in play' : ' waiting')} style={{ ['--d' as string]: '160ms', position: 'absolute', right: -5, bottom: up ? 1 : -5, width: 17, height: 17, borderRadius: '50%', boxSizing: 'border-box',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2, background: c.inPlay ? c.hex : color.card, border: '1.5px ' + (c.inPlay ? 'solid' : 'dashed') + ' ' + color.ink }}>
      <CommanderMark size={10} fill={c.inPlay ? color.white : 'transparent'} />
    </span>
  );
}

/** The score-pile count on a seat: the seal mark and the number, mystic. */
/** Blackest Night: a seat's Crypt count, a headstone and the number on the disc's lower left. */
function CryptCount({ n }: { n: number }) {
  return (
    <span aria-label={n + ' in their ' + dcWord('Crypt')} style={{ position: 'absolute', left: -6, bottom: -4, height: 16, padding: '0 3px 0 2px', borderRadius: 8, background: color.card, color: color.ink,
      border: '1.5px solid ' + color.ink, display: 'inline-flex', alignItems: 'center', gap: 1, fontFamily: font.display, fontSize: 11.5, lineHeight: 1, boxSizing: 'border-box' }}><CryptMark size={10} />{n}</span>
  );
}

/** War of Light: the Victory Point cards a seat has bought, a gold star and the number on the disc's upper right. */
function VpCount({ n }: { n: number }) {
  return (
    <span key={n} className="dc-anim dc-pop dc-ease-snap" data-dc="vpCount" aria-label={n + ' Victory Points bought'} style={{ ['--d' as string]: '160ms', position: 'absolute', right: -7, top: -3, minWidth: 18, height: 16, padding: '0 3px 0 2px', borderRadius: 8, background: color.gold, color: color.ink,
      border: '1.5px solid ' + color.ink, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 1, fontFamily: font.display, fontSize: 11.5, lineHeight: 1, boxSizing: 'border-box', zIndex: 2 }}><VpMark size={10} />{n}</span>
  );
}

/** Saltroad: a seat's Legend, a sun-disc and the number on the disc's upper right (the Victory Points' place). */
function LegendCount({ n }: { n: number }) {
  return (
    <span key={n} className="dc-anim dc-pop dc-ease-snap" data-dc="legendCount" aria-label={n + ' Legend'} style={{ ['--d' as string]: '160ms', position: 'absolute', right: -7, top: -3, minWidth: 18, height: 16, padding: '0 3px 0 2px', borderRadius: 8, background: color.gold, color: color.ink,
      border: '1.5px solid ' + color.ink, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 1, fontFamily: font.display, fontSize: 11.5, lineHeight: 1, boxSizing: 'border-box', zIndex: 2 }}><LegendMark size={10} color={color.card} />{n}</span>
  );
}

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
  /** A seat being looked at (a watcher browsing): an underline under it, whoever's turn it is. Unset, nothing is drawn. */
  selected?: string;
}

/** The underline under the seat being looked at. */
function SelectedBar({ dark }: { dark: boolean }) {
  return <span aria-hidden data-dc="seatSelected" style={{ position: 'absolute', left: 6, right: 6, bottom: 1, height: 3, borderRadius: 2, background: dark ? night.mystic : color.ink, pointerEvents: 'none' }} />;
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
  // the unread chat count (final_A/dc-chat §1): it pops, and LOG knocks, as each message raises it
  const talk = useStripTalk();
  const badge = talk?.badge ?? 0, kick = talk?.kick ?? 0;
  const box = useRef<HTMLSpanElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const kicked = useRef(kick);
  useEffect(() => {
    if (kick === kicked.current) return;
    kicked.current = kick;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    dot.current?.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1.25)' });
    box.current?.animate([{ translate: '0 0' }, { translate: '3px 0', offset: 0.25 }, { translate: '-2px 0', offset: 0.6 }, { translate: '0 0' }], { duration: 300, delay: 60, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }, [kick]);
  return (
    <button onClick={onPress} data-sfx="sheetOpen" aria-label={'What has happened: open the log' + (badge ? ', ' + badge + ' unread messages' : '')} data-dc="logButton"
      style={{ flex: 'none', minHeight: 44, margin: '-4px 0', padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
      <span ref={box} style={{ position: 'relative', height: 30, padding: '0 5px', display: 'flex', alignItems: 'center', borderRadius: 6, border: '2px solid ' + (dark ? night.mystic : color.ink), color: dark ? night.mystic : color.ink,
        fontFamily: font.display, fontSize: 13.5, letterSpacing: '.03em' }}>LOG
        {badge > 0 ? <span ref={dot} aria-hidden style={{ position: 'absolute', right: -8, top: -8, minWidth: 20, height: 20, padding: '0 5px', boxSizing: 'border-box', borderRadius: 10,
          background: color.alarm, color: color.white, border: '2px solid ' + (dark ? night.band : color.card), fontFamily: font.display, fontSize: 13, lineHeight: '16px', letterSpacing: '.02em', textAlign: 'center', zIndex: 2 }}>{badge > 9 ? '9+' : badge}</span> : null}
      </span>
    </button>
  );
}

/** Whose turn = ▶ + name in a gold pill. Your seat always says YOU. Never colour alone. */
/** Justice League Dark's seats: every player a pill sharing the width (H 36, radius 18): disc 26, name over the
 *  score-pile count; whose turn has a light border on the night band; your name is gold; a lender's seat is dashed. */
function NightSeats({ seats, onSeatPress, onLog, selected }: PlayerStripProps) {
  const narrow = viewW() < 375;
  const talk = useStripTalk();
  return (
    <div data-talk-strip style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 'none', minHeight: 36 }}>
      {seats.map(s => {
        const hold = s.isYou && onSeatPress && talk ? talk.hold : undefined;
        return (
        <div key={s.id} data-dc={'seat:' + s.id} data-sfx={s.isYou ? 'menuOpen' : 'seatTap'} role={onSeatPress ? 'button' : undefined} onClick={onSeatPress ? () => onSeatPress(s.id) : undefined} {...hold}
          aria-label={(s.isYou ? 'You' : s.name) + (s.isTurn ? ', whose turn it is' : '') + (s.sealed !== undefined ? ', ' + s.sealed + ' Sealed' : '') + (s.isYou ? ': menu' + (hold ? '; hold to react' : '') : '')}
          style={{ flex: '1 1 0', minWidth: 0, minHeight: 44, display: 'flex', alignItems: 'center', margin: '-4px 0', cursor: onSeatPress ? 'pointer' : undefined, ...(selected === s.id ? { position: 'relative' as const } : {}), ...(hold ? noCallout : {}) }}>
          <div style={{ flex: 1, minWidth: 0, height: 36, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: narrow ? 3 : 5, padding: narrow ? '0 4px 0 2px' : '0 6px 0 3px', borderRadius: 18,
            overflow: hold && talk?.you ? 'visible' : 'hidden', boxShadow: hold && talk?.you === 'open' ? '0 0 0 3px ' + night.mystic : undefined,
            border: '2px ' + (s.lending ? 'dashed' : 'solid') + ' ' + (s.isTurn ? color.card : 'rgba(246,238,219,.25)'), background: s.isTurn ? night.band : 'transparent' }}>
            <span data-dc={'disc:' + s.id} data-talk-disc={s.id} style={{ position: 'relative', display: 'inline-flex', flex: 'none' }}><HeroDisc hero={s.hero} initial={s.initial} spectrum={s.spectrum} size={narrow ? 22 : 26} faceDown={s.heroFaceDown} away={s.away} />
              {hold && talk ? <YouRing state={talk.you} disc={narrow ? 22 : 26} coolLeft={talk.coolLeft} dark /> : null}
              {!s.isYou && talk?.muted.has(s.id) ? <MuteMark /> : null}</span>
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
          {selected === s.id ? <SelectedBar dark /> : null}
        </div>
        );
      })}
      {onLog ? <LogButton onPress={onLog} dark /> : null}
    </div>
  );
}

export function PlayerStrip(props: PlayerStripProps) {
  const dark = useDcNight();
  return dark ? <NightSeats {...props} /> : <DayStrip {...props} />;
}

function DayStrip({ seats, note, onSeatPress, onLog, selected }: PlayerStripProps) {
  const talk = useStripTalk();
  // five players, or a narrow phone: every seat a little smaller, so LOG stays on the screen
  const tight = seats.length >= 5 || viewW() < 375;
  // the meter's one width, and its place: centred under a disc of `d` whose left edge is at `x`
  const oddsW = seats.length >= 5 ? 24 : 28;
  const under = (x: number, d: number, bottom: number): React.CSSProperties => ({ left: x + (d - oddsW) / 2, width: oddsW, bottom });
  return (
    <div data-talk-strip style={{ display: 'flex', alignItems: 'center', gap: tight ? 5 : 8, flex: 'none', minHeight: 36, minWidth: 0 }}>
      <style>{'@keyframes dc-turn-glow{0%,100%{box-shadow:0 0 0 0 rgba(255,200,40,.0)}50%{box-shadow:0 0 0 5px rgba(255,200,40,.55)}}@media (prefers-reduced-motion: reduce){[data-talk-strip] *{animation:none!important}}'}</style>
      {seats.map(s => {
        const press = onSeatPress ? () => onSeatPress(s.id) : undefined;
        const hit: React.CSSProperties = { ...(selected === s.id ? { position: 'relative' as const } : {}), minHeight: 44, display: 'flex', alignItems: 'center', margin: '-4px 0', cursor: press ? 'pointer' : undefined };
        if (s.isYou) {
          // hold for the emote picker (final_A/dc-chat §1); a tap still opens the menu
          const hold = press && talk ? talk.hold : undefined;
          return (
            <div key={s.id} data-dc={'seat:' + s.id} data-sfx={press ? 'menuOpen' : 'none'} style={{ ...hit, ...(hold ? noCallout : {}) }} onClick={press} {...hold} aria-label={'You' + (s.isTurn ? ', your turn' : '') + oddsWords(s) + ': menu' + (hold ? '; hold to react' : '')}>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 7, background: color.ink, color: color.card, borderRadius: 20, padding: '3px 12px 3px 3px', border: s.lending ? '2px dashed ' + night.mystic : undefined,
                boxShadow: hold && talk?.you === 'open' ? '0 0 0 3px ' + color.gold + ', 0 0 0 5px ' + color.ink : undefined }}>
                <div data-dc={'disc:' + s.id} data-talk-disc={s.id} style={{ position: 'relative', width: 30, height: 30, borderRadius: '50%', background: color.gold, color: color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 18 }}>{s.hero ? <HeroDisc hero={s.hero} initial={s.initial} spectrum={s.spectrum} size={30} faceDown={s.heroFaceDown} /> : s.initial}{s.sealed !== undefined ? <SealCount n={s.sealed} /> : null}{s.crypt !== undefined ? <CryptCount n={s.crypt} /> : null}{s.vp !== undefined && (s.vp > 0 || s.isYou) ? <VpCount n={s.vp} /> : null}{s.legend !== undefined ? <LegendCount n={s.legend} /> : null}{s.vow ? <VowBadge house={s.vow.house} kept={s.vow.kept} label={s.vow.kept ? 'Vow kept' : `Vow locked, ${s.vow.at} of ${s.vow.n}`} /> : null}{s.cmd ? <CmdCrown c={s.cmd} up={s.willBar !== undefined} /> : null}
                  {hold && talk ? <YouRing state={talk.you} disc={30} coolLeft={talk.coolLeft} dark={false} /> : null}</div>
                <div style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.04em' }}>{s.isTurn ? '▶ YOU' : 'YOU'}</div>
                {/* the menu (room code, your cards, your hero, leave) is behind YOU */}
                {tight && seats.length >= 5 ? null : <div aria-hidden style={{ fontSize: 14, lineHeight: 1, opacity: 0.85 }}>☰</div>}
                {s.odds !== undefined ? <OddsMeter odds={s.odds} style={under(3, 30, -6)} /> : null}
                {s.willBar !== undefined ? <WillTicks n={s.willBar} crypt={s.cryptN} onInk style={{ left: 3, width: 30, bottom: -3 }} /> : null}
              </div>
            </div>
          );
        }
        if (s.isTurn) {
          // the one seat that gives way: a long name ends in … rather than pushing "You're next" and LOG off the screen
          return (
            <div key={s.id} data-dc={'seat:' + s.id} data-sfx={press ? 'seatTap' : 'none'} style={{ ...hit, flex: '0 1 auto', minWidth: 0 }} onClick={press} aria-label={s.name + "'s turn" + oddsWords(s)}>
              <div style={{ position: 'relative', minWidth: 0, color: color.ink, display: 'flex', alignItems: 'center', gap: 6, background: color.gold, border: '2px ' + (s.lending ? 'dashed' : 'solid') + ' ' + color.ink, borderRadius: 20, padding: '1px 10px 1px 1px', animation: 'dc-turn-glow 2.4s ease-in-out infinite' }}>
                <span data-dc={'disc:' + s.id} data-talk-disc={s.id} style={{ position: 'relative', display: 'inline-flex', flex: 'none' }}><HeroDisc hero={s.hero} initial={s.initial} spectrum={s.spectrum} size={30} faceDown={s.heroFaceDown} away={s.away} />{s.sealed !== undefined ? <SealCount n={s.sealed} /> : null}{s.crypt !== undefined ? <CryptCount n={s.crypt} /> : null}{s.vp !== undefined && (s.vp > 0 || s.isYou) ? <VpCount n={s.vp} /> : null}{s.legend !== undefined ? <LegendCount n={s.legend} /> : null}{s.vow ? <VowBadge house={s.vow.house} kept={s.vow.kept} label={s.vow.kept ? 'Vow kept' : `Vow locked, ${s.vow.at} of ${s.vow.n}`} /> : null}{s.cmd && !s.isYou ? <CmdCrown c={s.cmd} up={s.willBar !== undefined} /> : null}{talk?.muted.has(s.id) ? <MuteMark /> : null}</span>
                <FitName size={17} min={12} style={{ fontFamily: font.display, letterSpacing: '.04em' }}>▶ {s.name.toUpperCase()}</FitName>
                {s.odds !== undefined ? <OddsMeter odds={s.odds} style={under(1, 30, -8)} /> : null}
                {s.willBar !== undefined ? <WillTicks n={s.willBar} crypt={s.cryptN} style={{ left: 1, width: 30, bottom: -4 }} /> : null}
              </div>
              {selected === s.id ? <SelectedBar dark={false} /> : null}
            </div>
          );
        }
        return (
          <div key={s.id} data-dc={'seat:' + s.id} data-sfx={press ? 'seatTap' : 'none'} style={{ ...hit, opacity: seats.some(x => x.isTurn) ? 0.72 : 1, width: seats.length >= 5 ? 32 : 44, justifyContent: 'center', margin: seats.length >= 5 ? '-4px 0' : '-4px -5px' }} onClick={press} aria-label={s.name + (s.willBar !== undefined ? `, ${s.willBar} Will` : '') + (s.heroName ? ', ' + s.heroName : '') + (s.away ? ', away' : '') + oddsWords(s)}>
            <span data-dc={'disc:' + s.id} style={{ position: 'relative', display: 'inline-flex', borderRadius: '50%', outline: s.lending ? '2px dashed ' + night.mystic : undefined, outlineOffset: 1 }} data-talk-disc={s.id}><HeroDisc hero={s.hero} initial={s.initial} spectrum={s.spectrum} size={seats.length >= 5 ? 30 : 34} faceDown={s.heroFaceDown} away={s.away} />{s.sealed !== undefined ? <SealCount n={s.sealed} /> : null}{s.crypt !== undefined ? <CryptCount n={s.crypt} /> : null}{s.vp !== undefined && (s.vp > 0 || s.isYou) ? <VpCount n={s.vp} /> : null}{s.legend !== undefined ? <LegendCount n={s.legend} /> : null}{s.vow ? <VowBadge house={s.vow.house} kept={s.vow.kept} label={s.vow.kept ? 'Vow kept' : `Vow locked, ${s.vow.at} of ${s.vow.n}`} /> : null}{s.cmd && !s.isYou ? <CmdCrown c={s.cmd} up={s.willBar !== undefined} /> : null}{talk?.muted.has(s.id) ? <MuteMark /> : null}
              {s.willBar !== undefined ? <WillTicks n={s.willBar} crypt={s.cryptN} style={{ left: 1, right: 1, bottom: -5 }} /> : null}
              {/* under the disc, clear of the corner chips; on a seat being looked at, the underline has that place and the meter rides the disc's edge */}
              {s.odds !== undefined ? <OddsMeter odds={s.odds} style={selected === s.id ? { ...under(0, seats.length >= 5 ? 30 : 34, 1), boxShadow: '0 0 0 1px ' + color.card } : under(0, seats.length >= 5 ? 30 : 34, seats.length >= 5 ? -9 : -7)} /> : null}</span>
            {selected === s.id ? <SelectedBar dark={false} /> : null}
          </div>
        );
      })}
      {note ? (
        <div style={{ flex: 'none', width: 'min-content', marginLeft: 'auto', fontFamily: font.body, fontWeight: 700, fontSize: 12, lineHeight: 1.1, textAlign: 'right' }}>{note}</div>
      ) : null}
      {onLog ? <LogButton onPress={onLog} dark={false} /> : null}
    </div>
  );
}
