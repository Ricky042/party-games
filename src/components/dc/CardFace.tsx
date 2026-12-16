import React from 'react';
import type { CardFaceData, Stamp } from './types';
import { color, dcSkin, dcWord, font, night, size, radius, border, shadow, typeLabel, typeTint } from './tokens';
import { TypeMark } from './marks';
import { CardArt } from './CardArt';
import { Flourish, LevelBadgeMark, TransformReadyMark } from './jldMarks';
import { useDcNight } from './night';
import { HauntMark, LanternRingMark, MadnessMark, RiseMark, SurveilMark, TwoSidesMark, WhenDiscardedMark } from './bnMarks';
import { BatteryMark, ConstructPips, DelveMark, DeliriumMark, EmberMark, EntombMark, FallenMark, RebornMark, RecallMark, StaysMark, MillMark, WillMark, WolSetMark } from './wlMarks';
import { wlPoolKey } from '../../utils/dc/wolPatch';
import { BONE, SALT_GOLD, WL_TAG, corpsLook } from './wlLook';
import { AlignMark, CacheMark, HOUSE_PATH, HouseMark, LegendMark, MirageMark, OfferMark, SR_TAG, SaltSetMark, TrailMark } from './srMarks';

/** Blackest Night's Black Lantern side: the 2 px lantern keyline inside its picture (SPEC §2). */
function Keyline() {
  return <div aria-hidden style={{ position: 'absolute', inset: 0, boxShadow: 'inset 0 0 0 2px ' + color.lantern, pointerEvents: 'none' }} />;
}

/** A mini card's name: shrinks (to a floor) until its longest word fits the card's width, so 'VULNERABILITY' is never
 *  cut to 'VULNERABILITI'; longer than that, the card's edge clips it. Measured, so any card width works. */
function MiniName({ name, base, style }: { name: string; base: number; style: React.CSSProperties }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || style.fontSize !== undefined) return;
    let fs = base;
    el.style.fontSize = fs + 'px';
    while (fs > 7 && el.scrollWidth > el.clientWidth + 0.5) { fs -= 0.5; el.style.fontSize = fs + 'px'; }
  });
  return <div ref={ref} style={{ fontSize: base, ...style, minWidth: 0 }}>{name}</div>;
}

/** A two-sided card's mark in its type line: "2 sides" on a front, "BL side" on a Black Lantern side. */
/** The foot's "2 sides" words: not on War of Light's cards. */
const hasSides = (card: CardFaceData) => !!card.bl && !card.id.startsWith('wl');
function Sides({ card, ink }: { card: CardFaceData; ink: string }) {
  if (!card.bl || !hasSides(card)) return null;
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, flex: 'none' }}><TwoSidesMark size={11} color={ink} />{card.bl.side === 'back' ? 'BL side' : '2 sides'}</span>;
}

const hasRise = (card: CardFaceData) => (card.id.startsWith('bn') || card.id.startsWith('wl') || !!card.revised?.rise) && /\bRise\./.test(card.text);
/** War of Light's Undying (#306, in Rise's place): it takes Rise's lantern tag and band, with its own word. */
const hasUndying = (card: CardFaceData) => card.id.startsWith('wl') && /\bUndying\.$/.test(card.text);

/** Blackest Night's revised base set (our own mark, the user's ask, #270): a lantern-violet corner folded down at the
 *  top right of the text, an ink crease, no words (tiles, rows, minis). */
export function RevisedFold({ size = 13 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 14 14" style={{ position: 'absolute', top: 0, right: 0, zIndex: 1, pointerEvents: 'none' }}>
      <path d="M0 0H14V14Z" fill={color.lantern} />
      <path d="M0 0L14 14" stroke={color.ink} strokeWidth={1.6} />
    </svg>
  );
}

/** The full cover's REVISED sticker: lantern violet, Bangers, an ink border and shadow, tilted, across the picture's
 *  foot at the right (#270). */
export function RevisedSticker() {
  return (
    <div aria-hidden style={{ position: 'absolute', right: 10, top: -15, zIndex: 1, transform: 'rotate(-4deg)', background: color.lantern, color: color.white,
      border: '1.5px solid ' + color.ink, boxShadow: '2px 2px 0 ' + color.ink, padding: '3px 8px 1px', fontFamily: font.display, fontSize: 15, letterSpacing: '.07em', lineHeight: 1, pointerEvents: 'none' }}>REVISED</div>
  );
}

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
  /** full cover in a short space: the picture gives up its height first, then the words scroll */
  scrollText?: boolean;
  /** Full: extra block under the text (First Appearance band). */
  footer?: React.ReactNode;
  onPress?: () => void;
  /** sound cue (data-sfx) for a press of the card itself; default cardOpen (the card opens) */
  tapSfx?: string;
  /** Tile: a READ button in the corner opens the card in full (choosing: tapping the card itself picks it). */
  onRead?: () => void;
  style?: React.CSSProperties;
  /** data-dc anchor name, so motion can find this card (hand:<key>, lineUp:<i>, justBought). */
  anchor?: string;
  /** Full: show the picture's sound-effect word (default). The reveal turns it off: it slams its own. */
  sfx?: boolean;
  /** Mini: Blackest Night's RISE band above the name on a Rise card (default); off in the Crypt pickers. */
  riseBand?: boolean;
  /** Row: Blackest Night's RISE button (54, lantern, "pay 1 card"); dashed when there's no card to pay with. */
  rise?: { ready: boolean; onPress: () => void; word?: string; note?: string; off?: string };
  /** Row, War of Light's pile sheet: an ON strip (always on while it's in your pile, also an ON pill: W6c). */
  onStrip?: boolean;
  /** Mini: the name's size, for a mini smaller than 70 wide (the pile sheet's 50, W6c). */
  nameSize?: number;
  /** Row, read-only: on a narrow phone the name takes its own line and the text may run to two (the row must be taller). */
  wrap?: boolean;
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

/** Tags on a Justice League Dark card's type line. */
const tagsOf = (card: CardFaceData) => (card.transforms ? ' · ✦ Transforms' : '') + (card.banner ? ' · ⦿ On Seal' : '') + (card.tags ? ' · ' + card.tags : '');

/** The strip across the foot of a tile: ready to Transform (mystic), or a Weakness you can return. */
function FootStrip({ foot }: { foot: NonNullable<CardFaceData['foot']> }) {
  const mystic = foot.tone === 'mystic';
  // Blackest Night: a When-discarded card chosen to be discarded says what it will do before you confirm (gold);
  // War of Light: a card the Super-Villain's passive changes says what playing it does (the same, without the mark)
  const gold = foot.tone === 'gold' || foot.tone === 'passive';
  return (
    // (on a tile too short for its picture, the passive's strip takes all the room under the name)
    <div className={foot.tone === 'passive' ? '[@container_(max-height:84px)]:!h-auto [@container_(max-height:84px)]:!flex-1 [@container_(max-height:84px)]:!border-t-0' : undefined}
      style={{ flex: 'none', height: 23, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, background: mystic ? night.mysticDeep : gold ? color.gold : color.muted,
      color: mystic ? color.white : gold ? color.ink : color.card, borderTop: '2px solid ' + color.ink, fontFamily: gold ? font.display : font.body, fontWeight: gold ? 400 : 700, fontSize: gold ? 13 : 11,
      letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden' }}>{mystic ? <TransformReadyMark size={13} /> : foot.tone === 'gold' ? <WhenDiscardedMark size={12} /> : null}<span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', padding: '0 3px' }}>{foot.text}</span></div>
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
export function ReadButton({ name, onRead, small, top }: { name: string; onRead: () => void; small?: boolean
  /** sit this far from the top (over a tile's picture) instead of in the bottom corner, where the name and text are */
  top?: number }) {
  return (
    <div role="button" data-sfx="read" aria-label={'Read ' + name} onClick={ev => { ev.stopPropagation(); onRead(); }}
      style={{ position: 'absolute', right: 0, ...(top === undefined ? { bottom: 0 } : { top }), zIndex: 2, minWidth: small ? 36 : 48, height: small ? 24 : 30, padding: small ? '0 5px' : '0 8px', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: color.ink, color: color.card, ...(top === undefined ? { borderTopLeftRadius: radius.tile } : { borderBottomLeftRadius: radius.tile }), fontFamily: font.display, fontSize: small ? 13 : 15, letterSpacing: '.05em', cursor: 'pointer' }}>READ</div>
  );
}

const clamp = (lines: number): React.CSSProperties => ({ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines, overflow: 'hidden' });

/** The words that open an ability ("Attack:", "Defense:", "Transform:", "Ongoing:"…): set in the display face so
 *  each ability reads as its own block. */
const KEYWORD = /^((?:UNAVOIDABLE )?First Appearance — Attack|Attack|Defense|Transform|Revert|Ongoing|Reward|Otherwise|Once per (?:your )?turns?|Discard [^:]{1,40}|Ongoing: Defense)(:|,)/

/** A tile's rules box that shows whole lines only: whatever doesn't fit is hidden, and the last paragraph that is cut
 *  keeps the lines that fit and ends in an ellipsis (no sliver of a further line). */
export function WholeLines({ style, children }: { style: React.CSSProperties; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const fit = () => {
      const paras = Array.from((box.firstElementChild?.children ?? []) as HTMLCollectionOf<HTMLElement>);
      for (const p of paras) { p.style.display = ''; p.style.webkitLineClamp = ''; p.style.webkitBoxOrient = ''; p.style.overflow = ''; }
      const H = box.clientHeight; const top0 = box.getBoundingClientRect().top; const topOf = (p: HTMLElement) => p.getBoundingClientRect().top - top0;
      const lh = parseFloat(getComputedStyle(box).lineHeight) || 14;
      if (!H || box.scrollHeight <= H + 0.5) return;
      let cut = false;
      let prev: HTMLElement | null = null;
      for (const p of paras) {
        if (cut) { p.style.display = 'none'; continue; }
        if (topOf(p) + p.offsetHeight <= H + 0.5) { prev = p; continue; }
        cut = true;
        const lines = Math.floor((H - topOf(p) + 0.5) / lh);
        if (lines >= 1) { clampTo(p, lines); }
        else { p.style.display = 'none'; if (prev) { const n = Math.round(prev.offsetHeight / lh); if (n > 1) clampTo(prev, n - 1); else clampTo(prev, 1); } }
      }
    };
    const clampTo = (p: HTMLElement, n: number) => { p.style.display = '-webkit-box'; p.style.webkitBoxOrient = 'vertical'; p.style.webkitLineClamp = String(n); p.style.overflow = 'hidden'; };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  });
  return <div ref={ref} style={style}>{children}</div>;
}

/** A card's text as printed: each line its own paragraph with a gap between, the Power line first (the user asked for
 *  "+2 Power" apart from "Attack: …"), an ability's opening word set off. Blackest Night's keywords are tags
 *  (keywordTags). */
/** set while a CardText with `icons` renders: its keyword tags show the mark and the number, never the name */
let ICON_ONLY = false
export function CardText({ text, gap = '0.45em', style, threshold, met, stays, compact, icons }: {
  /** keyword tags as icons: the choice tiles, where the name is only noise */
  icons?: boolean
  /** a small face: a Delve ladder is one line of inline rungs, which can be clamped like any other */
  compact?: boolean
  text: string; gap?: string; style?: React.CSSProperties; threshold?: CardFaceData['threshold']
  /** War of Light: Mill and Delirium met on your own hand (gold ✓) */
  met?: CardFaceData['wlMet']
  /** the stays-in-play sentence (and its "Ongoing:") becomes the STAYS tag: War of Light's and Blackest Night's cards */
  stays?: boolean | 'construct'
}) {
  const lines = (stays ? withStays(text) : text).split('\n').filter(Boolean)
  ICON_ONLY = !!icons
  const out = (
    <div style={{ display: 'flex', flexDirection: 'column', gap, ...style }}>
      {lines.map((line, i) => {
        const steps = delveSteps(line)
        if (steps) return <DelveLadder key={i} or={steps.or} steps={steps.steps} compact={compact} />
        const once = /^Or play it — (.+)$/.exec(line)
        if (once) return <div key={i}><OrWord /><span style={{ display: 'inline-block', background: color.ink, color: color.card, borderRadius: 3, padding: '1px 4px', fontSize: '.8em', letterSpacing: '.05em', whiteSpace: 'nowrap' }}>PLAY IT</span> {keywordTags(once[1], threshold, met)}</div>
        const will = /^Or (spend \d+ Will — )(.+)$/.exec(line)
        if (will) return <div key={i}><OrWord />{keywordTags(will[1].trim(), threshold, met)} <b style={{ fontWeight: 800 }}>{keywordTags(will[2].replace(/ Power\b/g, ' Power'), threshold, met)}</b></div>
        const m = KEYWORD.exec(line)
        return (
          <div key={i}>
            {m ? <><span style={{ fontFamily: font.display, fontWeight: 400, letterSpacing: '.04em' }}>{m[1]}{m[2]}</span>{keywordTags(line.slice(m[0].length), threshold, met, stays === 'construct')}</> : keywordTags(line, threshold, met, stays === 'construct')}
          </div>
        )
      })}
    </div>
  )
  ICON_ONLY = false
  return out
}

/** War of Light Balanced: a "Delve — 3+: X; 6+: Y." line as its steps, or null for any other line. */
export function delveSteps(line: string): { or: boolean; steps: { need: number; text: string }[] } | null {
  const m = /^(Or )?Delve — (.+)$/.exec(line)
  if (!m) return null
  const parts = m[2].split(/;\s*/).map(p => /^(\d+)\+: (.+?)\.?$/.exec(p))
  if (parts.some(p => !p)) return null
  return { or: !!m[1], steps: parts.map(p => ({ need: Number(p![1]), text: p![2] })) }
}

/** A rung's words on a small face: the number says Power by itself. */
const shortStep = (t: string) => t.replace(/ Power\b/g, '').replace(/ and draw a card/, ', +1 card').replace(/ and draw two cards/, ', +2 cards').replace(/^draw a card$/, '+1 card').replace(/^draw two cards$/, '+2 cards')

const OrWord = () => <span style={{ fontSize: '.8em', fontWeight: 800, letterSpacing: '.08em', opacity: 0.6, marginRight: 4 }}>OR</span>

/** The DELVE tag, then a rung for each step: the total cost to destroy in a red block, what it gives beside it. */
function DelveLadder({ or, steps, compact }: { or: boolean; steps: { need: number; text: string }[]; compact?: boolean }) {
  if (compact) return (
    <div data-dc="delveLadder">
      <span aria-label="Delve" style={{ display: 'inline-flex', verticalAlign: 'middle', background: WL_TAG.delve, color: color.white, borderRadius: 3, padding: 1 }}><DelveMark size={11} /></span>
      {steps.map(s => <span key={s.need}> <span style={{ background: WL_TAG.delve, color: color.white, borderRadius: 3, padding: '0 3px', fontFamily: font.display, fontWeight: 400, whiteSpace: 'nowrap' }}>{s.need}+</span>{' '}{keywordTags(shortStep(s.text))}</span>)}
    </div>
  )
  return (
    <div data-dc="delveLadder" style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', width: 'fit-content', maxWidth: '100%', gap: '0.2em' }}>
      <div>{or ? <OrWord /> : null}{keywordTags('Delve —')}</div>
      {steps.map(s => (
        <div key={s.need} style={{ display: 'flex', alignItems: 'stretch', maxWidth: '100%', border: '1.5px solid ' + WL_TAG.delve, borderRadius: 4, overflow: 'hidden' }}>
          <span style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '2.1em', padding: '0 3px', background: WL_TAG.delve, color: color.white, fontFamily: font.display, fontWeight: 400, fontVariantNumeric: 'tabular-nums' }}>{s.need}+</span>
          <span style={{ minWidth: 0, padding: '1px 5px' }}>{keywordTags(s.text)}</span>
        </div>
      ))}
    </div>
  )
}

/** STAYS replaces "When you play this card, leave it in front of you for the rest of the game." and the "Ongoing:"
 *  after it (or a leading "Ongoing:"), so the card's lines go to its effect (README_ROUND_W.md W2, W12). */
/** War of Light Balanced: an Ongoing card that is not a Location or a commander is a Construct (it sits in the Battery). */
/** Emerald Dawn's Undying: one a turn, and one more for each card you discarded (wolUndyingPlayable). */
const UNDYING_ED = 'once each turn, play one Undying card from your discard pile; each card you discarded this turn lets you play one more. Each card once a turn; a Construct may return to your Battery.'
export const constructFace = (card: CardFaceData) => wlPoolKey() === 'balanced' && card.id.startsWith('wl') && !card.id.startsWith('wlc') && !card.id.startsWith('wlh') && card.type !== 'location' && /leave it in front|^Ongoing:/m.test(card.text)
const STAYS_TOKEN = '§ST§'
export const withStays = (text: string) => text
  .replace(/When you play this card, leave it in front of you for the rest of the game\.\s*(?:Ongoing:\s*)?/g, STAYS_TOKEN)
  .replace(/^Ongoing:\s*/, STAYS_TOKEN)

/** Blackest Night's keywords in a line of card text (design_handoff_blackest_night SPEC §2): Rise. a lantern tag,
 *  Threshold — an ink tag (gold with a tick while on, on your own hand; with the line when it isn't 7), Surveil N bold
 *  with the eye, "When you discard this from your hand," a white tag. An ability's word after one ("Threshold —
 *  Attack:") is set off as at a line's start. */
// War of Light's tags (README_ROUND_W.md W2): MILL N, DELIRIUM and STAYS, each a mark and a word; Mill and Delirium turn
// gold with ✓ when met on your own hand. The whole-set rework's (#310, our own, no design round): DEVOUR N (Fallen's
// mark), RESURRECT N (Reborn's), DREDGE N, TITHE N (gold with ✓ when met) and EVOLVE N on a Black Lantern side.
const BN_TOKEN = /(When you discard this from your hand,|Threshold —|Madness —|Haunt —|\bRise\.|\bUndying\.(?=\n|$)|Black Lantern\.|[Ss]urveil \d\.?|\b(?:Attack|Defense|Ongoing):|Devour \d —|Resurrect [\dX]\.?|Dredge \d\.|Tithe \d+ —|Evolves: \d|Mill \d —|Delirium \d —|Battery —|Delve —|Ember —|Entomb \d\.?|Recall \d\.?|spend \d+ Will —|§ST§)/
// Saltroad's keywords (docs/games/dc-saltroad.md "Keywords"), tags only while its skin is on screen: ALIGN N, TRAIL,
// OFFER N, MIRAGE N and CACHE N, each a mark and a word (srMarks.tsx)
const SR_TOKEN = new RegExp('(' + BN_TOKEN.source.slice(1, -1) + '|Align \\d —|Trail —|Offer \\d —|Mirage \\d\\b|Cache \\d\\b)')
function keywordTags(line: string, th?: CardFaceData['threshold'], met?: CardFaceData['wlMet'], construct?: boolean): React.ReactNode {
  const tokens = dcSkin() === 'salt' ? SR_TOKEN : BN_TOKEN
  // Emerald Dawn (the user, 2026-12-16): its keyword marks a little larger, Surveil a box of its own, Resurrect the sprout
  const ed = wlPoolKey() === 'balanced'
  const ic = ed ? 14 : 11
  if (!tokens.test(line)) return line
  const tag = (bg: string, fg: string, extra: React.CSSProperties = {}): React.CSSProperties => ({
    // centred on the line's capitals, whatever the tag starts with (an icon used to set its baseline, #277)
    display: 'inline-flex', alignItems: 'center', gap: 3, verticalAlign: 'middle', position: 'relative', top: '-0.08em', fontFamily: font.body, fontWeight: 700, fontSize: '.82em', lineHeight: 1,
    letterSpacing: '.05em', padding: '2px 5px 2px 3px', borderRadius: 3, whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', boxSizing: 'border-box', background: bg, color: fg, ...extra,
  })
  return line.split(tokens).map((part, i) => {
    if (i % 2 === 0) return part || null
    if (part.startsWith('When you discard')) return <span key={i} style={tag(color.white, color.ink, { boxShadow: 'inset 0 0 0 1.5px ' + color.ink })}><WhenDiscardedMark size={ic} /><span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{ICON_ONLY ? '' : 'WHEN DISCARDED'}</span></span>
    if (part === 'Threshold —') {
      const on = !!th?.on
      const n = th?.line && th.line !== 7 ? ' ' + th.line : ''
      if (on && th?.flash !== undefined) {
        return <span key={i} className="dc-anim dc-pop dc-ease-snap" style={{ ...tag(color.gold, color.ink, { boxShadow: 'inset 0 0 0 1.5px ' + color.ink, position: 'relative' }), ['--d' as string]: '160ms', ['--t' as string]: th.flash + 'ms', ['--kp' as string]: 1.25 } as React.CSSProperties}>
          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>✓ THRESHOLD{n}</span>
          {/* the ink it was, fading off as it pops */}
          <span aria-hidden className="dc-anim dc-fade-out dc-fwd" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 5px 0 3px', background: color.ink, color: color.card,
            ['--d' as string]: '150ms', ['--t' as string]: th.flash + 'ms' } as React.CSSProperties}>THRESHOLD{n}</span></span>
      }
      return <span key={i} style={on ? tag(color.gold, color.ink, { boxShadow: 'inset 0 0 0 1.5px ' + color.ink }) : tag(color.ink, color.card)}><span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{on ? '✓ ' : ''}THRESHOLD{n}</span></span>
    }
    // #279: Madness takes When discarded's tag (it replaces it); Haunt is an ink tag with the Crypt's mark
    // Round B (final_A/dc-pass, 14, 15): Madness a crimson tag with its mask, Haunt a lantern-light tag with its ghost
    if (part === 'Madness —') return <span key={i} style={tag(color.madness, color.white)}><MadnessMark size={ic} /><span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{ICON_ONLY ? '' : 'MADNESS'}</span></span>
    if (part === 'Haunt —') return <span key={i} style={tag(color.lanternLight, color.ink, { boxShadow: 'inset 0 0 0 1.5px ' + color.ink })}><HauntMark size={ic} /><span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{ICON_ONLY ? '' : 'HAUNT'}</span></span>
    if (part === 'Rise.') return <span key={i} style={tag(color.lantern, color.white)}><RiseMark size={ed ? 13 : 10} />{ICON_ONLY ? null : 'RISE'}</span>
    if (part === 'Black Lantern.') return <span key={i} style={tag(color.ink, color.lanternLight, { boxShadow: 'inset 0 0 0 1.5px ' + color.lantern })}><LanternRingMark size={ic} /><span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{ICON_ONLY ? '' : 'BLACK LANTERN'}</span></span>
    if (part === 'Undying.') return <span key={i} style={tag(color.lantern, color.white)}><RiseMark size={ed ? 13 : 10} />{ICON_ONLY ? null : 'UNDYING'}</span>
    const word = (w: string) => <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{ICON_ONLY ? w.replace(/^\D+/, '') : w}</span>
    const gold = tag(color.gold, color.ink, { boxShadow: 'inset 0 0 0 1.5px ' + color.ink })
    if (/^Devour \d —$/.test(part)) return <span key={i} style={tag(color.ink, color.white)}><FallenMark size={ic} />{word('DEVOUR ' + part.slice(7, 8))}</span>
    // (no mark, tight letters: RESURRECT N is the longest tag and has to fit a tile's text column at 375 wide)
    if (/^Resurrect [\dX]\.?$/.test(part)) return <span key={i} style={tag(color.white, color.ink, { boxShadow: 'inset 0 0 0 1.5px ' + color.ink, letterSpacing: 0, padding: '2px 4px' })}>{ed && ICON_ONLY ? <RebornMark size={ic} /> : null}{word('RESURRECT ' + part.slice(10, 11))}</span>
    // Lantern Forge: the line a card works by while it is charged in a Battery
    if (part === 'Battery —') return <span key={i} style={tag(WL_TAG.battery, color.white)}><BatteryMark size={ic} />{word('BATTERY')}</span>
    if (/^Dredge \d\.$/.test(part)) return <span key={i} style={tag(WL_TAG.dredge, color.white)}>{word('DREDGE ' + part.slice(7, 8))}</span>
    if (/^Evolves: \d$/.test(part)) return <span key={i} style={tag(color.lantern, color.white)}>{word('EVOLVE ' + part.slice(9))}</span>
    if (/^Tithe \d+ —$/.test(part)) {
      const n = Number(/\d+/.exec(part)![0])
      const on = !!met && met.tithe >= n
      return <span key={i} style={on ? gold : tag(WL_TAG.tithe, color.white)}>{on ? '✓ ' : ''}{word('TITHE ' + n)}</span>
    }
    // Saltroad's tags
    if (/^Align \d —$/.test(part)) return <span key={i} style={tag(SR_TAG.align, color.white)}><AlignMark size={ic} />{word('ALIGN ' + part.slice(6, 7))}</span>
    if (part === 'Trail —') return <span key={i} style={tag(SR_TAG.trail, color.white)}><TrailMark size={ic} />{word('TRAIL')}</span>
    if (/^Offer \d —$/.test(part)) return <span key={i} style={tag(SR_TAG.offer, color.white)}><OfferMark size={ic} />{word('OFFER ' + part.slice(6, 7))}</span>
    if (/^Mirage \d$/.test(part)) return <span key={i} style={tag(SR_TAG.mirage, color.white)}><MirageMark size={ic} />{word('MIRAGE ' + part.slice(7, 8))}</span>
    if (/^Cache \d$/.test(part)) return <span key={i} style={tag(SR_TAG.cache, color.white)}><CacheMark size={ic} />{word('CACHE ' + part.slice(6, 7))}</span>
    // War of Light Balanced's keywords (docs/games/dc-war-of-light-rework.md)
    if (part === 'Delve —') return <span key={i} style={tag(WL_TAG.delve, color.white)}><DelveMark size={ic} />{word('DELVE')}</span>
    if (part === 'Ember —') return <span key={i} style={tag(WL_TAG.ember, color.ink)}><EmberMark size={ic} />{word('EMBER')}</span>
    if (/^Entomb \d\.?$/.test(part)) return <span key={i} style={tag(WL_TAG.entomb, color.white)}><EntombMark size={ic} />{word('ENTOMB ' + part.slice(7, 8))}</span>
    if (/^Recall \d\.?$/.test(part)) return <span key={i} style={tag(WL_TAG.recall, color.white)}><RecallMark size={ic} />{word('RECALL ' + part.slice(7, 8))}</span>
    if (/^spend \d+ Will —$/.test(part)) return <span key={i} style={tag(WL_TAG.will, color.white)}><WillMark size={ic} color={color.white} />{word('WILL ' + /\d+/.exec(part)![0])}</span>
    // a Construct stays in your Battery: its band, three pips (one lit)
    if (part === STAYS_TOKEN && construct) return <span key={i}><span data-dc="constructTag" style={tag(WL_TAG.will, color.white)}><ConstructPips on={1} size={6} lit={color.white} off="rgba(255,255,255,.5)" />{word('CONSTRUCT')}</span> </span>
    if (part === STAYS_TOKEN) return <span key={i}><span style={tag(WL_TAG.stays, color.card)}><StaysMark size={ic} />{word('STAYS')}</span> </span>
    if (/^Mill \d —$/.test(part)) {
      const n = Number(part.slice(5, 6))
      const on = !!met && met.mill >= n
      return <span key={i + (on ? 'met' : '')} className={on ? 'dc-anim dc-pop dc-ease-snap' : undefined} style={on ? { ...gold, ['--d' as string]: '160ms' } as React.CSSProperties : tag(WL_TAG.mill, color.white)}>{on ? '✓ ' : ''}<MillMark size={ic} color={on ? color.ink : color.white} />{word('MILL ' + n)}</span>
    }
    if (/^Delirium \d —$/.test(part)) {
      const n = Number(part.slice(9, 10))
      const on = !!met && met.delirium >= n
      return <span key={i} style={on ? gold : tag(WL_TAG.delirium, color.white)}>{on ? '✓ ' : ''}<DeliriumMark size={ic} color={on ? color.ink : color.white} />{word('DELIRIUM ' + n)}</span>
    }
    // the words on the line's baseline, the eye centred beside them (inline-flex set the line by the icon, #277)
    if (ed && /urveil \d/.test(part)) return <span key={i} style={tag(WL_TAG.surveil, color.white)}><SurveilMark size={ic} />{word('SURVEIL ' + /\d/.exec(part)![0])}</span>
    if (/urveil \d/.test(part)) return <span key={i} style={{ fontWeight: 700, whiteSpace: 'nowrap' }}><span style={{ display: 'inline-flex', verticalAlign: 'middle', position: 'relative', top: '-0.08em', marginRight: 2 }}><SurveilMark size={12} /></span>{part}</span>
    return <span key={i} style={{ fontFamily: font.display, fontWeight: 400, letterSpacing: '.04em' }}>{part}</span>
  })
}

/** Emerald Dawn's Line-Up rows (the user, 2026-12-16: "use the shortened symbol versions of the keywords… so we can read more
 *  without tapping"): keyword tags as marks with their numbers, "+2 Power" as +2, a drawn card as +1 card, on two lines. */
const edRow = (card: CardFaceData) => wlPoolKey() === 'balanced' && card.id.startsWith('wl')
const shortRow = (t: string) => t.replace(/\+(\d+) Power\b/g, '+$1').replace(/\bdraw a card\b/g, '+1 card').replace(/\bdraw two cards\b/g, '+2 cards').replace(/\bdraw three cards\b/g, '+3 cards').replace(/,? then discard a card\b/g, ', discard 1').replace(/\.$/, '')
function rowText(card: CardFaceData, stays: boolean): React.ReactNode {
  const ed = edRow(card)
  const text = (stays ? withStays(card.text) : card.text).split('\n').map(l => { const d = delveSteps(l); return d ? 'Delve — ' + d.steps.map(x => x.need + '+ ' + shortStep(x.text)).join(' / ') : ed ? shortRow(l) : l }).join(ed ? ' · ' : '  ·  ')
  ICON_ONLY = ed
  const out = keywordTags(text, card.threshold, card.wlMet, constructFace(card))
  ICON_ONLY = false
  return out
}

/** The full cover's reminders (Blackest Night only, never on tiles, rows or minis): a dashed rule, then one line per
 *  keyword the card has. */
function Reminders({ card }: { card: CardFaceData }) {
  const wl = card.id.startsWith('wl')
  if (!card.id.startsWith('bn') && !card.revised && !wl) return null
  const t = card.text
  const lines: [string, string][] = []
  if (/[Ss]urveil/.test(t)) lines.push(['Surveil N:', 'look at the top N cards of your deck. Put any into your discard pile, the rest back on top in any order.'])
  if (/Threshold/.test(t)) lines.push(['Threshold:', wl ? 'if your discard pile has more cards than your deck, this also happens.' : `if your discard pile has ${card.threshold?.line ?? 7} or more cards, this also happens.`])
  if (/\bRise\./.test(t)) lines.push(['Rise:', 'on your turn, discard a card from your hand to play this from your discard pile. Then destroy it.'])
  if (/\bUndying\.(?=\n|$)/.test(t)) lines.push(['Undying:', wlPoolKey() === 'balanced' ? UNDYING_ED : 'once each turn, you may play one card with Undying from your discard pile, as if it were in your hand.'])
  if (/Madness —/.test(t)) lines.push(['Madness:', 'when this is discarded from your hand or the top of your deck during your turn, this happens.'])
  if (/Devour \d/.test(t)) lines.push(['Devour N:', 'you may destroy a card from your hand or discard pile. If it cost N or more, this happens.'])
  if (/Resurrect [\dX]/.test(t)) lines.push(['Resurrect N:', 'you may put a card costing N or less from any player’s Crypt into your hand. A foe’s card goes back to their Crypt at the end of the turn.'])
  if (/Dredge \d/.test(t)) lines.push(['Dredge N:', 'when you would draw a card, you may instead destroy the top N cards of your deck and put this card from your discard pile into your hand.'])
  if (/Tithe \d/.test(t)) lines.push(['Tithe N:', 'if the cards in your Crypt cost N or more in total, this also happens.'])
  // War of Light Balanced's keywords
  if (/Recall \d/.test(t)) lines.push(['Recall N:', 'at your end-of-turn draw, you may discard the top N cards of your deck instead of drawing one: this card comes from your discard pile into your hand. Once a turn.'])
  if (/Delve —/.test(t)) lines.push(['Delve:', 'play it plain, or destroy any cards costing 1 or more from your discard pile; the effect goes by their total cost, the top step met.'])
  if (/Entomb \d/.test(t)) lines.push(['Entomb N:', 'put a card costing N or less from the Line-Up into your Crypt. It counts as destroyed.'])
  if (/Ember —/.test(t)) lines.push(['Ember:', 'when this is destroyed, its effect happens. At a reshuffle you may shuffle it back from your Crypt.'])
  if (/\bWill\b/.test(t) && wlPoolKey() === 'balanced') lines.push(['Will:', 'gain 1 each time your cards are destroyed (up to 10). It stays from turn to turn; spend it for the bigger effect.'])
  if (constructFace(card)) lines.push(['Construct:', 'build it into your Battery (three slots; a fourth destroys one of the three), or, where it says so, play it once for the smaller effect.'])
  if (wl && card.bl?.side === 'front') lines.push(['Black Lantern:', 'destroyed, this card flips to its Black Lantern side and goes into your discard pile.'])
  if (wl && card.bl?.side === 'back') lines.push(['Evolve:', 'each time this side is destroyed it goes to the Crypt with an Evolve counter (up to 5). Resurrect brings it back with them.'])
  if (/Mill \d —/.test(t)) lines.push(['Mill N:', 'if N or more cards went from your deck or your hand into your discard pile this turn, this also happens.'])
  if (/Delirium \d —/.test(t)) lines.push(['Delirium X:', 'if your discard pile and Crypt together have cards of X or more types, this also happens.'])
  // the STAYS tag's reminder (W2), on War of Light's and Blackest Night's cards that stay in play
  if (/leave it in front of you|^Ongoing:/.test(t)) lines.push(['Stays:', 'when you play it, it stays in front of you for the rest of the game, and its Ongoing effect works from there.'])
  if (/Haunt —/.test(t)) lines.push(['Haunt:', 'while this is in your Crypt, you have this.'])
  if (/Crypt/.test(t)) lines.push(['Crypt:', 'the face-up cards each player has lost. They still count for VP.'])
  if (!lines.length) return null
  return (
    <div style={{ paddingTop: 6, borderTop: '1.5px dashed ' + color.ink, fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.3, color: color.muted, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {lines.map(([k, v]) => <div key={k}><b style={{ color: color.ink }}>{k}</b> {v}</div>)}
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
  const common = { role: p.onPress ? 'button' : undefined, 'aria-label': label, 'aria-pressed': p.selectable ? !!p.selected : undefined, onClick: p.onPress, 'data-dc': p.anchor, 'data-sfx': p.onPress ? (p.tapSfx ?? 'cardOpen') : undefined } as const;

  // Saltroad: a Calamity is night throughout, its words bone and its meta gold
  const salt = dcSkin() === 'salt';
  const L = salt && card.superVillain ? { ...look(card), ink: BONE, meta: SALT_GOLD } : look(card);
  // Saltroad: the House glyph in the full card's type-mark place (a Calamity's gold eye)
  const houseMark = !salt ? null : card.superVillain ? 'calamity' as const : card.corps && card.corps in HOUSE_PATH && card.corps !== 'none' ? card.corps as 'wardens' | 'runners' | 'embers' | 'ledgers' : null;
  // Blackest Night's Black Lantern side: an ink header (tile, full), name area (row) or name strip (mini)
  const back = card.bl?.side === 'back';
  // War of Light (option A): the name bar in the Corps shade, the ground a light tint of the card type
  const co = corpsLook(card);
  const ground = co ? co.ground : L.ground;
  const bar: React.CSSProperties = back ? { background: color.ink } : co ? { background: co.bar, ...(co.rule ? { boxShadow: co.rule } : {}) } : {};
  const barInk = back ? color.card : co ? co.barInk : L.ink;
  // Saltroad: a pair card's split bar puts a halo on the name; every face gets the gold frame (motion-dc.css)
  const nameHalo: React.CSSProperties = !back && co?.barShadow ? { textShadow: co.barShadow } : {};
  const saltFace = (v: string): Record<string, string> => (salt ? { 'data-dc-face': v } : {});
  const vpWord = salt ? 'Legend' : 'VP';
  // the stays-in-play sentence becomes the STAYS tag (W2, W12) on War of Light's and Blackest Night's cards
  const stays = card.id.startsWith('wl') || card.id.startsWith('bn');
  if (variant === 'tile') {
    return (
      // Grows with its grid cell (the hand fills the screen): type and art scale with the tile's height (cqh), never
      // below the sizes drawn for a 118 tile.
      <div {...common} {...saltFace('tile')} style={{ position: 'relative', minWidth: 0, minHeight: 0, containerType: 'size', background: ground, border: (p.highlight ? 2.5 : border.tile) + 'px solid ' + (p.highlight ? color.gold : L.edge),
        borderRadius: radius.tile, boxShadow: shadow.tile, display: 'flex', flexDirection: 'column', overflow: 'hidden', cursor: p.onPress ? 'pointer' : undefined, ...p.style }}>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'stretch', borderBottom: '2px solid ' + L.edge, minHeight: 30, ...bar }}>
          {dark ? null : <div style={costBox('clamp(30px, 17cqh, 42px)', 'auto', 'clamp(' + size.costTile + 'px, 14cqh, 30px)', 2, L.tf)}>{card.cost}</div>}
          {dark
            ? <div style={{ flex: 1, minWidth: 0, padding: '5px 7px 3px', fontFamily: font.display, lineHeight: 1.05, letterSpacing: '.02em', color: barInk, ...nameHalo, ...oneLine(card.name, '100cqw - 16px', 27, 12) }}>{card.name}</div>
            : <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', padding: '3px 6px 2px', fontFamily: font.display, fontSize: 'clamp(' + size.tileName + 'px, 13cqh, 27px)', lineHeight: 1, letterSpacing: '.02em', color: barInk, ...nameHalo, ...clamp(2) }}>{card.name}</div>}
        </div>
        <div className={card.foot?.tone === 'passive' ? '[@container_(max-height:84px)]:!hidden' : undefined} style={{ flex: 1, minHeight: 0, display: 'flex' }}>
          <div style={{ position: 'relative', height: '100%', aspectRatio: '1 / 1', minWidth: 54, maxWidth: '45%', flex: 'none', borderRight: '2px solid ' + L.edge }}>
            <CardArt cardId={card.id} type={card.type} iconSize={48} fit style={{ position: 'absolute', inset: 0 }} />
            {back ? <Keyline /> : null}
            {dark ? <div style={{ ...costBox(26, 26, 18, 2, L.tf), position: 'absolute', left: 0, top: 0, borderBottom: '2px solid ' + L.edge }}>{card.cost}</div> : null}
          </div>
          <div style={{ position: 'relative', flex: 1, minWidth: 0, padding: '5px 7px', display: 'flex', flexDirection: 'column', gap: 3, overflow: 'hidden' }}>
            {card.revised ? <RevisedFold /> : null}
            <WholeLines style={{ fontFamily: font.body, fontWeight: 700, fontSize: 'clamp(' + size.rulesTile + 'px, 9cqh, 19px)', lineHeight: 1.15, color: L.ink, minHeight: 0, overflow: 'hidden' }}><CardText compact text={card.text} gap="0.35em" threshold={card.threshold} met={card.wlMet} stays={constructFace(card) ? 'construct' : stays} /></WholeLines>
            <div style={{ flex: 'none', marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.body, fontWeight: 600, fontSize: 'clamp(' + size.meta + 'px, 7cqh, 14px)', lineHeight: 1, color: L.meta, whiteSpace: 'nowrap', overflow: 'hidden' }}>
              {houseMark ? <HouseMark house={houseMark} size={12} /> : <TypeMark type={card.type} />}
              {/* a two-sided card's tile has no room for both: its type mark says Hero or Villain, the words say ↻ 2 sides */}
              {/* Saltroad: the House line takes the room (the type is in its mark; the full card names both), so it fits at 375 */}
              {card.bl || (salt && co?.short) ? null : <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{L.tf ? 'Transformed · ' : ''}{typeLabel[card.type]}{tagsOf(card)}</span>}
              {card.bl ? <span style={{ marginLeft: 'auto', flex: 'none' }}><Sides card={card} ink={L.meta} /></span> : null}
              {/* War of Light: the Corps named in the foot, so colour is never the only sign (W1) */}
              {salt && co?.short ? <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 700, color: color.ink, ...(card.corps2 ? { letterSpacing: '-.01em' } : {}) }}>{co.short}</span>
                : co?.name ? <span style={{ marginLeft: card.bl ? 6 : 'auto', flex: 'none', fontWeight: 700, color: color.ink }}>{co.name}</span> : null}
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
    const readOnly = p.buy === undefined && p.need === undefined && !p.seal && !p.rise;
    return (
      // On the rack a row takes its share of the screen (no cap); read-only rows keep 46-60 (two lines: name 19 + text 14
      // + padding and borders). Type and art scale with the row's height (cqh), never below the drawn sizes.
      <div {...common} {...saltFace('row')} style={{ ...(salt ? { position: 'relative' as const } : {}), flex: '1 1 0', minHeight: readOnly ? 46 : 44, ...(readOnly ? { maxHeight: 84 } : {}), containerType: 'size', display: 'flex', alignItems: 'stretch', background: back ? color.ink : co ? co.light : L.ground,
        border: '2px solid ' + L.edge, borderRadius: radius.tile, boxShadow: shadow.tile, overflow: 'hidden', opacity: p.dim || (p.need && p.need > 0 && !p.seal) ? 0.6 : 1, ...p.style }}>
        <div style={costBox('clamp(38px, 42cqh, 50px)', 'auto', 'clamp(' + size.costRow + 'px, 30cqh, 34px)', 2, L.tf)}>{card.cost}</div>
        <div style={{ position: 'relative', height: '100%', aspectRatio: '1 / 1', minWidth: 66, maxWidth: '30%', flex: 'none', borderRight: '2px solid ' + L.edge }}>
          <CardArt cardId={card.id} type={card.type} iconSize={52} fit style={{ position: 'absolute', inset: 0 }} />
          {back ? <Keyline /> : null}
        </div>
        <div style={{ position: 'relative', flex: 1, minWidth: 0, padding: readOnly ? '3px 8px' : '4px 8px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, overflow: 'hidden', color: back ? color.card : L.ink }}>
          {card.revised ? <RevisedFold /> : null}
          {readOnly ? (
            // Read-only rows (watching another turn) are 42-60 high: three lines were cut off at the bottom, so the type
            // and VP sit beside the name and the ability has the second line.
            <div style={{ display: 'flex', alignItems: 'baseline', gap: p.wrap ? '3px 6px' : 6, minWidth: 0, ...(p.wrap ? { flexWrap: 'wrap' } : {}) }}>
              <div style={{ flex: p.wrap ? '1 0 auto' : 1, minWidth: 0, maxWidth: '100%', fontFamily: font.display, fontSize: p.wrap ? 'clamp(17px, 22cqh, 24px)' : 'clamp(' + size.rowName + 'px, 24cqh, 27px)', lineHeight: 1, letterSpacing: '.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</div>
              <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 3, fontFamily: font.body, fontWeight: 600, fontSize: size.meta, lineHeight: 1, color: back ? color.mutedOnInk : L.meta }}>
                {houseMark ? <HouseMark house={houseMark} size={12} /> : <TypeMark type={card.type} />}{card.vp} {vpWord}{card.tags ? ' · ' + card.tags : ''}{hasSides(card) ? ' · ' : ''}<Sides card={card} ink={back ? color.mutedOnInk : L.meta} />
                {co?.name ? <span style={{ fontWeight: 700, color: back ? color.card : color.ink }}>· {co.name}</span> : null}
              </div>
            </div>
          ) : <div style={{ fontFamily: font.display, fontSize: 'clamp(' + size.rowName + 'px, 24cqh, 27px)', lineHeight: 1, letterSpacing: '.02em', ...(dark ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : {}),
            // a Black Lantern side's long name keeps to one line, shrinking first
            ...(back ? oneLine(card.name, '100cqw - 190px', 27, 13) : {}) }}>{card.name}</div>}
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 'clamp(12.5px, 14cqh, 16px)', lineHeight: 1.2, ...(edRow(card) ? { minHeight: '1.2em' } : {}), ...(p.wrap || /Delve —/.test(card.text) || edRow(card) ? clamp(2) : { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }) }}>{rowText(card, !!stays)}</div>
          {readOnly ? null : (
            <div className="dc-row-meta" style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.body, fontWeight: 600, fontSize: size.meta, lineHeight: 1, color: back ? color.mutedOnInk : L.meta, whiteSpace: 'nowrap', overflow: 'hidden' }}>
              {card.surged ? <span style={{ background: night.mysticDeep, color: color.white, padding: '2px 5px 1px', borderRadius: 3, fontWeight: 700, fontSize: 9.5, letterSpacing: '.07em', flex: 'none' }}>SURGED</span> : null}
              {houseMark ? <HouseMark house={houseMark} size={12} /> : <TypeMark type={card.type} />}{L.tf ? 'Transformed · ' : ''}{typeLabel[card.type] || 'No type'} · {card.vp} {vpWord}{tagsOf(card)}{hasSides(card) ? ' · ' : ''}<Sides card={card} ink={back ? color.mutedOnInk : L.meta} />
              {co?.name ? <span style={{ fontWeight: 700, color: back ? color.card : color.ink }}>· {co.name}</span> : null}
            </div>
          )}
        </div>
        {p.onStrip ? (
          <div style={{ width: 54, flex: 'none', background: '#e7e0f7', borderLeft: '2px solid ' + color.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, lineHeight: 1, color: color.ink }}>
            <span style={{ fontFamily: font.display, fontSize: 15, letterSpacing: '.04em' }}>ON</span>
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10 }}>in ON bar</span>
          </div>
        ) : p.rise ? (
          <div role="button" data-dc="rise" data-sfx="press" aria-label={(p.rise.ready ? 'Rise ' : 'No card to pay with for ') + card.name} aria-disabled={!p.rise.ready}
            onClick={p.rise.ready ? ev => { ev.stopPropagation(); p.rise!.onPress(); } : undefined}
            style={{ width: 54, flex: 'none', background: p.rise.ready ? color.lantern : 'transparent', color: p.rise.ready ? color.white : color.ink,
              borderLeft: '2px ' + (p.rise.ready ? 'solid' : 'dashed') + ' ' + color.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1,
              cursor: p.rise.ready ? 'pointer' : 'default', textAlign: 'center' }}>
            <RiseMark size={13} color={p.rise.ready ? color.white : color.ink} />
            <span style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', lineHeight: 1 }}>{p.rise.word ?? 'RISE'}</span>
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9, lineHeight: 1.05 }}>{p.rise.ready ? (p.rise.note ?? 'pay 1 card') : (p.rise.off ?? 'No card to pay with')}</span>
          </div>
        ) : p.seal ? (
          <div role="button" data-sfx={p.seal.on ? 'unselect' : 'select'} aria-label={(p.seal.on ? 'Picked to Seal: ' : 'Seal ') + card.name} aria-pressed={p.seal.on} onClick={ev => { ev.stopPropagation(); p.seal!.onPress(); }}
            style={{ width: 62, flex: 'none', background: p.seal.on ? color.gold : night.mysticDeep, color: p.seal.on ? color.ink : color.white, borderLeft: '2px solid ' + color.ink,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', cursor: 'pointer' }}>{p.seal.on ? '✓ SEAL' : 'SEAL'}</div>
        ) : p.buy ? (
          <div role={p.onBuy ? 'button' : undefined} data-sfx="press" aria-label={p.onBuy ? 'Buy ' + card.name : undefined} onClick={p.onBuy ? ev => { ev.stopPropagation(); p.onBuy!(); } : undefined}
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
      <div {...common} {...saltFace('mini')} style={{ position: 'relative', flex: 'none', width: 70, height: 104, background: ground, border: '2px solid ' + L.edge, borderRadius: radius.mini,
        boxShadow: '2px 3px 0 rgba(0,0,0,.35)', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', ...p.style }}>
        <div style={{ flex: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid ' + L.edge, ...(co && !back ? bar : {}) }}>
          <div style={{ ...costBox(20, 20, 15, 2, L.tf), minWidth: 20, width: 'auto' }}>{card.cost}</div>
          <div style={{ paddingRight: 3, display: 'flex', alignItems: 'center', gap: 2 }}>{card.bl && !card.id.startsWith('wl') ? <TwoSidesMark size={11} /> : null}{houseMark ? <HouseMark house={houseMark} size={14} /> : <TypeMark type={card.type} size={14} outline={2} />}</div>
        </div>
        <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex' }}>
          <CardArt cardId={card.id} type={card.type} iconSize={56} dot={5} style={{ flex: 1, minHeight: 0 }} />
          {back ? <Keyline /> : null}
          {card.revised ? <RevisedFold size={11} /> : null}
        </div>
        {(hasRise(card) || hasUndying(card)) && p.riseBand !== false ? (
          <div style={{ flex: 'none', height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, background: color.lantern, color: color.white, borderTop: '2px solid ' + L.edge,
            fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.06em' }}><RiseMark size={9} />{hasUndying(card) ? 'UNDYING' : 'RISE'}</div>
        ) : null}
        <MiniName name={card.name} base={p.nameSize ?? size.miniName} style={{ flex: 'none', borderTop: '2px solid ' + L.edge, padding: '3px 4px', fontFamily: font.display, lineHeight: 0.98, color: back ? color.card : L.ink, ...(back ? { background: color.ink } : co ? { background: co.ground } : {}), ...(dark ? oneLine(card.name, '62px', size.miniName, 9) : {}) }} />
        {p.powerTag !== undefined ? <div style={{ color: color.ink, position: 'absolute', right: -2, top: 22, background: color.gold, border: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 15, padding: '2px 5px 1px' }}>+{p.powerTag}</div> : null}
        {p.countTag && p.countTag > 1 ? <div style={{ color: color.ink, position: 'absolute', right: -1, top: 24, background: color.gold, border: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 16, padding: '2px 6px 1px' }}>×{p.countTag}</div> : null}
      </div>
    );
  }

  return (
    <div {...common} {...saltFace('full')} style={{ ...(salt ? { position: 'relative' as const } : {}), width: 300, background: ground, border: border.cover + 'px solid ' + L.edge, borderRadius: radius.cover, display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', ...p.style }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'stretch', borderBottom: '3px solid ' + L.edge, ...bar }}>
        <div style={costBox(46, 46, size.costFull, 3, L.tf)}>{salt && card.commander ? <LegendMark size={28} /> : card.cost}</div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px', fontFamily: font.body, fontWeight: 700, fontSize: 13, letterSpacing: '.08em', textTransform: 'uppercase', color: L.tf ? night.mystic : barInk }}>
          {card.level ? <LevelBadge level={card.level} /> : null}
          {L.tf && !p.headLabel ? <Flourish size={11} /> : null}
          {salt && !p.headLabel && (card.head || (co?.name && !card.superVillain)) ? (
            // Saltroad: the type over the House (both of a pair card's), sized to the space, so it reads in full at 375;
            // a Master's Boon: the House and the Vow ("WARDENS · VOW 2 / 4")
            <span style={{ flex: 1, minWidth: 0, containerType: 'inline-size', ...nameHalo }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2, lineHeight: 1.1, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden', fontSize: 'min(12.5px, 7cqw)' }}>
                {card.head ? <span>{card.head}</span> : <><span>{card.commander ? 'Boon' : typeLabel[card.type] || 'No card type'}</span><span>{co?.both ?? co?.full}</span></>}
              </span>
            </span>
          ) : card.superVillain && co?.name && !p.headLabel ? (
            // War of Light's Super-Villain with its Corps: two lines, sized to the space, so both read in full
            <span style={{ flex: 1, minWidth: 0, containerType: 'inline-size' }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2, lineHeight: 1.1, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden', fontSize: 'min(12.5px, 7cqw)' }}>
                <span>{dcWord('Super-Villain')} · {card.vp} {dcWord('VP')}</span><span>{co.full}</span>
              </span>
            </span>
          ) : <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.headLabel ?? (card.character ? 'Character' : L.tf ? 'Transformed' + (card.from ? ' · from ' + card.from : '') : card.superVillain ? dcWord('Super-Villain') + ' · ' + card.vp + ' ' + dcWord('VP') : card.commander ? (salt ? 'Boon' : 'Commander') : typeLabel[card.type] || 'No card type')}{
            // War of Light: the Corps' full name (a commander's short one) after the type (W1c)
            co?.name && !p.headLabel ? ' · ' + (card.commander ? co.name : co.full) : ''}</span>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', paddingRight: 9 }}>{houseMark ? <HouseMark house={houseMark} size={26} /> : <TypeMark type={card.type} size={26} outline={1.8} />}</div>
      </div>
      {/* Square at the card's width (pass a wider style.width on a bigger phone), so a square picture is never cropped
          at the sides; it gives up height first when the screen is short. */}
      <div style={{ position: 'relative', flex: p.scrollText ? '0 1000 auto' : '0 1 auto', aspectRatio: '1 / 1', minHeight: salt && p.scrollText ? 112 : 60, overflow: 'hidden', borderBottom: (back ? 0 : 3) + 'px solid ' + L.edge }}>
        <CardArt cardId={card.id} type={card.type} iconSize={170} dot={6} showSfx={p.sfx !== false} spinRays hiRes style={{ position: 'absolute', inset: 0 }} />
        {back ? <Keyline /> : null}
      </div>
      {back ? (
        // the Black Lantern side: a BLACK LANTERN line and the name in an ink block
        <div style={{ flex: 'none', background: color.ink, padding: '7px 11px 8px', display: 'flex', flexDirection: 'column', gap: 3, borderBottom: '3px solid ' + L.edge }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: color.lanternLight, fontFamily: font.body, fontWeight: 700, fontSize: 12, letterSpacing: '.1em' }}><LanternRingMark size={14} />BLACK LANTERN</div>
          <div style={{ fontFamily: font.display, fontSize: card.name.length > 18 ? 28 : size.fullName, lineHeight: 0.9, letterSpacing: '.03em', color: color.card }}>{card.name}</div>
        </div>
      ) : null}
      <div data-dc={p.scrollText ? 'cardWords' : undefined} style={{ position: 'relative', flex: p.scrollText ? '0 1 auto' : 'none', ...(p.scrollText ? { minHeight: 0, overflowY: 'auto' as const, overscrollBehavior: 'contain' as const } : {}), padding: '8px 11px 10px', display: 'flex', flexDirection: 'column', gap: 5, color: L.ink }}>
        {card.revised ? <RevisedSticker /> : null}
        {back ? null : <div style={{ fontFamily: font.display, fontSize: card.name.length > 18 ? 28 : size.fullName, lineHeight: 0.9, letterSpacing: '.03em', ...(dark ? oneLine(card.name, '280px', 30, 16) : {}) }}>{card.name}</div>}
        {card.banner ? <Banner text={card.banner} /> : null}
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: fullTextSize(card.text), lineHeight: 1.2, ...(L.tf ? { background: night.tfBox, border: '1.5px solid ' + night.mystic, borderRadius: 4, padding: '8px 10px 9px' } : {}) }}><CardText text={card.text} threshold={card.threshold} met={card.wlMet} stays={constructFace(card) ? 'construct' : stays} /></div>
        <Reminders card={card} />
        {p.footer}
        {card.character ? null : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1, color: L.meta }}>
            <span>{card.vp} {vpWord}{tagsOf(card)}</span>
            {/* Blackest Night's set mark: full covers only */}
            {card.id.startsWith('bn') ? <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, fontSize: 11, letterSpacing: '.08em', color: color.ink }}><LanternRingMark size={12} />BLACKEST NIGHT</span> : null}
            {/* War of Light's set line: its mark, WAR OF LIGHT (W1c, W9) */}
            {card.id.startsWith('wl') ? <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, fontSize: 11, letterSpacing: '.08em', color: color.ink }}><WolSetMark size={12} />{wlPoolKey() === 'balanced' ? 'EMERALD DAWN' : 'WAR OF LIGHT'}</span> : null}
            {/* Saltroad's set line: its mark (a sun-disc over a dune), SALTROAD */}
            {card.id.startsWith('sr') ? <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, fontSize: 11, letterSpacing: '.08em', color: card.superVillain ? SALT_GOLD : color.ink }}><SaltSetMark size={12} onInk={!!card.superVillain} />SALTROAD</span> : null}
          </div>
        )}
      </div>
      {card.bl && !card.id.startsWith('wl') ? (
        // a two-sided card's foot strip: names the other side (ink on a front, cream on a Black Lantern side)
        <div style={{ flex: 'none', height: 30, marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px', borderTop: '3px solid ' + L.edge,
          background: back ? color.card : color.ink, color: back ? color.ink : color.card, fontFamily: font.body, fontWeight: 700, fontSize: 11.5, letterSpacing: '.07em', whiteSpace: 'nowrap' }}>
          <TwoSidesMark size={14} color={back ? color.ink : color.card} />
          {/* a Black Lantern side names its front alone ("FRONT" was too long, the user's call) */}
          {back ? null : <span>BLACK LANTERN BACK</span>}
          <span style={{ marginLeft: back ? 0 : 'auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', color: back ? color.lantern : color.lanternLight }}>{card.bl.otherName.toUpperCase()} ›</span>
        </div>
      ) : null}
    </div>
  );
}
