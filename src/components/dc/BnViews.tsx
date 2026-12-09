// Blackest Night's parts on the game's screens (design_handoff_blackest_night SPEC §2–3, frames 3a–3e): the pile rail
// under the table (the discard gauge against the Threshold line, the Crypt count), the discard pile opened as a sheet
// with its Rise cards first, and the pay step for Rise.
import type React from 'react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { OUT, SNAP, play, useFlip } from './bnMotion'
import type { CardFaceData, CardType } from './types'
import type { HandCard } from './Hand'
import { CardFace, CardText, ReadButton, WholeLines } from './CardFace'
import { CardArt } from './CardArt'
import { Hand } from './Hand'
import { BottomBar, PrimaryButton, SecondaryButton, WaitingButton } from './BottomBar'
import { DcFrame, RaysLayer, Shout } from './Frame'
import { EdChoiceBand, EdDots, EdKicker, isEd } from './edGround'
import { ChoicePills } from './Views'
import { CryptMark, DiscardPileMark, HauntMark, RiseMark, SurveilMark, TwoSidesMark } from './bnMarks'
import { WillMark } from './wlMarks'
import { WL_TAG } from './wlLook'
import { revisedView } from '../../data/dcBnRevised'
import { PowerBurst, TypeMark } from './marks'
import { color, font, radius, space, typeLabel } from './tokens'
import { viewH, viewW } from '../../design/simulate'
import { useMountCue } from './useMountCue'

/** The pips against the line: one 9 × 16 pip per card up to the line, filled per card; the line (2 ink, labelled);
 *  +N past it. */
export function Pips({ n, line, small, live, t = 0 }: { n: number; line: number; small?: boolean
  /** animate changes (SPEC §5): a pip that fills pops (1.35, 160 Snap); emptied ones empty right to left, 40 apart */
  live?: boolean; t?: number }) {
  const w = small ? 7 : 9
  const h = small ? 12 : 16
  const box = useRef<HTMLSpanElement>(null)
  const was = useRef(n)
  useLayoutEffect(() => {
    const from = was.current
    was.current = n
    const pips = box.current ? [...box.current.querySelectorAll<HTMLElement>('[data-pip]')] : []
    if (!live || from === n || !pips.length) return
    if (n > from) {
      for (let i = from; i < Math.min(n, line); i++) {
        play(pips[i], [{ scale: '1' }, { scale: '1.35' }, { scale: '1' }], { d: 160, t: t + (i - from) * 60, ease: SNAP })
        play(pips[i], [{ background: color.white }, { background: color.white, offset: 0.01 }, { background: color.ink }], { d: 1, t: t + (i - from) * 60, fade: 'in' })
      }
    } else {
      for (let i = Math.min(from, line) - 1, k = 0; i >= n; i--, k++) play(pips[i], [{ background: color.ink }, { background: color.ink }], { d: 1, t: t + k * 40 })
    }
  }, [n, line, live, t])
  // War of Light's line is the deck's size plus one (it can be 25 and more): until design draws its gauge, past ten
  // pips only the count shows (docs/briefs/wl-design.md)
  if (line > 10) {
    return <span aria-label={`${n} of ${line} for Threshold`} style={{ fontFamily: font.display, fontSize: small ? 14 : 17, lineHeight: 1, flex: 'none' }}>{n}/{line}</span>
  }
  return (
    <span ref={box} aria-label={`${n} of ${line} for Threshold`} style={{ display: 'inline-flex', alignItems: 'flex-end', gap: 2, flex: 'none' }}>
      {Array.from({ length: line }, (_, i) => (
        <span key={i} data-pip style={{ width: w, height: h, boxSizing: 'border-box', border: '1.5px solid ' + color.ink, borderRadius: 1.5, background: i < n ? color.ink : color.white }} />
      ))}
      <span style={{ position: 'relative', width: 2, height: h + 4, background: color.ink, marginLeft: 2 }}>
        <span style={{ position: 'absolute', top: 1, left: 4, fontFamily: font.body, fontWeight: 700, fontSize: 9.5, lineHeight: 1 }}>{line}</span>
      </span>
      {n > line ? <span style={{ fontFamily: font.display, fontSize: 14, lineHeight: 1, marginLeft: 3 }}>+{n - line}</span> : null}
    </span>
  )
}

/** The words beside the pips: n MORE FOR THRESHOLD, or THRESHOLD ON. */
const status = (n: number, line: number) => (n >= line ? ['THRESHOLD', 'ON'] : [`${line - n} MORE FOR`, 'THRESHOLD'])

/** The seven card types, in the Delirium gauge's order (README_ROUND_W.md W6). */
export const PILE_TYPES: CardType[] = ['hero', 'villain', 'superPower', 'equipment', 'location', 'starter', 'weakness']
/** Delirium's words: how many types the pile and Crypt hold (each card names its own X). */
export const deliriumWords = (k: number) => `${k} TYPE${k === 1 ? '' : 'S'} FOR DELIRIUM`

/** War of Light's RISE N › badge on the discard gauge (W6, as Round B's): violet, opening the pile; RISE 0 dashed. */
function RiseBadge({ n, word = 'RISE', stacked }: { n: number; word?: string
  /** a narrow phone: the word over its count, with no mark, so both fit beside the gauge */
  stacked?: boolean }) {
  return (
    <span data-dc="riseBadge" style={{ marginLeft: 'auto', flex: 'none', height: stacked ? 34 : 30, display: 'inline-flex', alignItems: 'center', gap: 3, padding: stacked ? '0 4px' : '0 7px', borderRadius: stacked ? 8 : 15, fontFamily: font.display, fontSize: stacked ? 13 : 14, letterSpacing: '.04em', whiteSpace: 'nowrap',
      ...(stacked ? { flexDirection: 'column' as const, justifyContent: 'center', gap: 1, lineHeight: 1 } : {}),
      ...(n ? { background: color.lantern, color: color.white, border: '2px solid ' + color.ink, boxShadow: '2px 2px 0 ' + color.ink } : { background: 'transparent', color: color.muted, border: '2px dashed ' + color.ink }) }}>
      {stacked ? <><span>{word}</span><span>{n ? `${n} ›` : '0'}</span></> : <><RiseMark size={12} color={n ? color.white : color.muted} />{n ? `${word} ${n} ›` : `${word} 0`}</>}</span>
  )
}

/** War of Light Balanced: your Will out of ten. A new cell pops as it's gained; a full bar gets a gold rim. */
function WillBox({ n, tight }: { n: number; tight: boolean }) {
  const full = n >= 10
  return (
    <div data-dc="willBox" role="meter" aria-label="Will" aria-valuenow={n} aria-valuemin={0} aria-valuemax={10}
      style={{ flex: 'none', height: 46, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4, padding: '0 6px', border: '2px solid ' + color.ink, borderRadius: 5,
        background: full ? color.gold : color.card, boxShadow: '2px 2px 0 ' + color.ink, color: color.ink }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.08em', lineHeight: 1 }}><WillMark size={11} color={WL_TAG.will} />WILL</span>
        <span style={{ fontFamily: font.display, fontSize: 18, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{n}<small style={{ fontSize: 11, opacity: 0.6 }}>/10</small></span>
      </span>
      <span aria-hidden style={{ display: 'flex', gap: 1.5 }}>
        {Array.from({ length: 10 }, (_, i) => {
          const on = i < n
          return <span key={i + (on ? '+' : '-')} className={on ? 'dc-anim dc-pop dc-ease-snap' : undefined}
            style={{ ['--d' as string]: 100 + i * 30 + 'ms', width: tight ? 6 : 7, height: 11, boxSizing: 'border-box', borderRadius: 1.5, border: '1.5px solid ' + color.ink, background: on ? WL_TAG.will : 'transparent' } as React.CSSProperties} />
        })}
      </span>
    </div>
  )
}

/** The pile rail (46): the discard gauge (tap: the discard pile) and the Crypt count (tap: Your cards › Crypt).
 *  `delirium`: War of Light's gauge in Threshold's place: the seven card types, filled for each type in your pile,
 *  with its words above them and RISE N › beside them (README_ROUND_W.md W6). */
export function PileRail(props: { discard: number; line: number; rise: number; crypt: number; onPile: () => void; onCrypt: () => void; delirium?: CardType[]
  /** War of Light (#306): the badge's word, UNDYING in Rise's place */
  riseWord?: string
  /** War of Light Balanced: no Threshold or Delirium gauge, just the count and the badge */
  plain?: boolean
  /** Round B 17a: The Unburied in your pile: a gold UNBURIED › on the gauge (it opens the pile, where TAKE › is) */
  unburied?: boolean
  /** Round B 15a: the Haunts in your Crypt: a ghost badge, N HAUNTS, which opens their list */
  haunts?: number; onHaunts?: () => void
  /** War of Light: what the cards in your Crypt cost in all, which Tithe N cards are checked against (the user, 2026-11-14) */
  tithe?: number
  /** War of Light Balanced: your Will, a ten-cell bar in the Tithe's old place */
  will?: number }) {
  const types = props.delirium
  const p = { ...props, ...(types ? { discard: types.length, line: 4 } : {}), cards: props.discard }
  const on = !p.plain && p.discard >= p.line
  const [a, b] = types ? [deliriumWords(types.length), ''] : p.plain ? ['', ''] : status(p.discard, p.line)
  const box: React.CSSProperties = { height: 46, display: 'flex', alignItems: 'center', gap: 6, padding: '0 7px', border: '2px solid ' + color.ink, borderRadius: 5,
    boxShadow: '2px 2px 0 ' + color.ink, color: color.ink, cursor: 'pointer', textAlign: 'left', minWidth: 0 }
  // a narrow or short phone: smaller pips, so the words beside them keep their room
  const tight = viewH() < 700 || viewW() < 420
  // War of Light on a narrow phone: shorter words, smaller marks and a stacked badge, so UNDYING and its count both fit
  const narrow = !!types && viewW() < 420
  // Threshold on (SPEC §5): the line's pip pops, gold floods left to right, THRESHOLD ON slams. Off: the pips empty
  // right to left, then the gold drains the same way. `flip` counts the changes, so each one replays.
  const was = useRef({ on, n: p.discard })
  const [flip, setFlip] = useState<{ on: boolean; k: number; drain: number } | null>(null)
  useLayoutEffect(() => {
    const w = was.current
    was.current = { on, n: p.discard }
    if (w.on !== on) setFlip(f => ({ on, k: (f?.k ?? 0) + 1, drain: Math.min(w.n, p.line) * 40 }))
  }, [on, p.discard, p.line])
  const gold = on || flip?.on === false
  return (
    <div style={{ flex: 'none', display: 'flex', gap: 8 }}>
      <button type="button" data-sfx="sheetOpen" onClick={p.onPile} data-dc="discard" aria-label={`Your discard pile, ${p.cards} cards.${p.plain ? '' : ` ${a} ${b}.`}${p.rise ? ` ${p.rise} can Rise.` : ''}`}
        style={{ ...box, flex: 1, background: color.card, position: 'relative', isolation: 'isolate', overflow: 'hidden', ...(narrow ? { gap: 4, padding: '0 5px' } : {}) }}>
        {gold ? <span key={flip?.k ?? 0} aria-hidden className={flip ? `dc-anim ${flip.on ? 'dc-flood dc-ease-out' : 'dc-ebb dc-ease-in dc-fwd'}` : undefined}
          onAnimationEnd={() => { if (flip && !flip.on) setFlip(null) }}
          style={{ position: 'absolute', inset: 0, zIndex: -1, background: color.gold,
            ['--d' as string]: flip?.on ? '280ms' : '240ms', ['--t' as string]: flip?.on ? '160ms' : flip?.drain + 'ms' } as React.CSSProperties} /> : null}
        {types ? null : <DiscardPileMark size={20} />}
        <span style={{ display: 'flex', flexDirection: 'column', flex: 'none' }}>
          <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.08em', lineHeight: 1 }}>DISCARD</span>
          <span style={{ fontFamily: font.display, fontSize: 24, lineHeight: 1 }}>{p.cards}</span>
        </span>
        {types ? (
          <>
            <span style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
              <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, lineHeight: 1, letterSpacing: '.03em', whiteSpace: 'nowrap' }}>{narrow ? `DELIRIUM ${types.length}` : a}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {PILE_TYPES.map(t => <span key={t + (types.includes(t) ? '+' : '-')} data-dc={'type:' + t} className={types.includes(t) ? 'dc-anim dc-pop dc-ease-snap' : undefined} style={{ display: 'inline-flex', ['--d' as string]: '160ms' } as React.CSSProperties}><TypeMark type={t} size={narrow ? 10 : 13} missing={!types.includes(t)} /></span>)}
              </span>
            </span>
            <RiseBadge n={p.rise} stacked={narrow} {...(p.riseWord ? { word: p.riseWord } : {})} />
          </>
        ) : p.plain ? null : <Pips n={p.discard} line={p.line} small={tight} live />}
        <span key={on && flip?.on ? 'on' + flip.k : 'still'} className={on && flip?.on ? 'dc-anim dc-slam dc-ease-snap' : undefined}
          style={{ ['--d' as string]: '180ms', ['--t' as string]: '440ms', ['--k' as string]: 1.6, flex: 1, minWidth: 0, ...(p.unburied ? { visibility: 'hidden' as const } : {}), fontFamily: font.body, fontWeight: 700, fontSize: 9.5, lineHeight: 1.1, letterSpacing: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginLeft: 4, ...(types ? { display: 'none' } : {}) }}>{a}<br />{b}</span>
        {p.plain && p.riseWord ? <RiseBadge n={p.rise} word={p.riseWord} stacked={viewW() < 390} /> : p.rise && !types ? (
          <span style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 3, background: color.lantern, color: color.white, border: '1.5px solid ' + color.ink, borderRadius: 12,
            padding: '2px 6px', fontFamily: font.display, fontSize: 16, lineHeight: 1 }}><RiseMark size={11} />{p.rise}</span>
        ) : null}
        {p.unburied ? <span style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', height: 30, padding: '0 8px', background: color.gold, color: color.ink, border: '2px solid ' + color.ink, borderRadius: 5, boxShadow: '2px 2px 0 ' + color.ink, fontFamily: font.display, fontSize: 14, letterSpacing: '.03em', whiteSpace: 'nowrap' }}>UNBURIED ›</span> : null}
      </button>
      <button type="button" data-sfx={p.haunts && p.onHaunts ? 'sheetOpen' : 'cryptOpen'} onClick={p.haunts && p.onHaunts ? p.onHaunts : p.onCrypt} data-dc="crypt" aria-label={`Your Crypt, ${p.crypt} cards${p.haunts ? `, ${p.haunts} Haunts` : ''}`} style={{ ...box, flex: 'none', background: color.card }}>
        <CryptMark size={22} />
        <span style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.08em', lineHeight: 1 }}>CRYPT</span>
          <span style={{ fontFamily: font.display, fontSize: 24, lineHeight: 1 }}>{p.crypt}</span>
        </span>
        {p.tithe !== undefined ? (
          <span key={p.tithe} className="dc-anim dc-pop dc-ease-snap" data-dc="tithe" aria-label={`Tithe: your Crypt’s cards cost ${p.tithe} in all`} style={{ ['--d' as string]: '160ms', display: 'flex', flexDirection: 'column', paddingLeft: tight ? 5 : 7, borderLeft: '2px solid ' + color.ink }}>
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.08em', lineHeight: 1 }}>TITHE</span>
            <span style={{ fontFamily: font.display, fontSize: tight ? 20 : 24, lineHeight: 1 }}>{p.tithe}</span>
          </span>
        ) : null}
        {p.haunts ? <span key={p.haunts} className="dc-anim dc-pop dc-ease-snap" data-dc="haunts" style={{ ['--d' as string]: '160ms', flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 3, height: 26, padding: '0 8px', background: color.lanternLight, color: color.ink, border: '2px solid ' + color.lantern, borderRadius: 13, fontFamily: font.display, fontSize: 14, letterSpacing: '.03em', whiteSpace: 'nowrap' }}><HauntMark size={13} />{p.haunts} HAUNT{p.haunts > 1 ? 'S' : ''}</span> : null}
      </button>
      {p.will !== undefined ? <WillBox n={p.will} tight={tight} /> : null}
    </div>
  )
}

export interface PileCard { key: string; card: CardFaceData }

/** The discard pile opened over the hand (frame 3b): its Rise cards first, each with RISE (your turn only), then the
 *  rest, top card last. */
export function DiscardSheet(p: {
  cards: PileCard[]; line: number; mine: boolean; canRise: boolean; handCount: number
  /** War of Light (README_ROUND_W.md W6c): the card types in the pile, counted toward Delirium in Threshold's place;
   *  then the cards that work from the pile (WORKS FROM HERE), CAN RISE, and the rest grouped by type */
  types?: CardType[]
  /** Emerald Dawn: no Threshold or Delirium here; a line on what plays from the pile instead */
  plain?: boolean
  /** War of Light: a card that's always on while it's in your pile (Sapphire Crystal) */
  works?: (key: string) => boolean
  /** Round B 17b: a card that works from the pile with a button (The Unburied): TAKE › · pay 1 card */
  takes?: Record<string, { ready: boolean; onPress: () => void }>
  /** War of Light Balanced: a card with Recall, listed on its own (you may take one back at your end-of-turn draw) */
  recall?: (key: string) => boolean
  /** a card that rises without a discard (Gentleman Ghost, #276) */
  free?: (key: string) => boolean
  /** a card that can rise (its own Rise, or Central Power Battery's, #279); by default, the card's text */
  rises?: (key: string) => boolean
  /** War of Light (#306): the cards are Undying, not Rise: free to play, `left` more this turn */
  undying?: { left: number
    /** none can be played this turn (Krona's clock), in these words */
    locked?: string }
  onRise: (key: string) => void; onRead: (key: string) => void; onClose: () => void; onUndo?: () => void
}) {
  const rise = p.cards.filter(c => (p.rises ? p.rises(c.key) : /\bRise\./.test(c.card.text) && (c.card.id.startsWith('bn') || c.card.id.startsWith('wl') || !!c.card.revised?.rise)))
  const works = p.cards.filter(c => !rise.includes(c) && ((p.types && p.works?.(c.key)) || !!p.takes?.[c.key]))
  const recalls = p.cards.filter(c => !rise.includes(c) && !works.includes(c) && !!p.recall?.(c.key))
  const rest = p.cards.filter(c => !rise.includes(c) && !works.includes(c) && !recalls.includes(c))
  const n = p.cards.length
  const line = p.line
  const on = n >= line
  const k = p.types?.length ?? 0
  const rowH = p.types ? 58 : 64
  const label = (t: string, note?: string, lantern?: boolean) => (
    <div style={{ flex: 'none', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', color: lantern ? color.lantern : color.ink }}>
        {lantern ? <RiseMark size={14} color={color.lantern} /> : null}{t}</span>
      {note ? <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.muted, textAlign: 'right' }}>{note}</span> : null}
    </div>
  )
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 46 }}>
      <div data-sfx="sheetClose" onClick={p.onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(43,33,25,.55)' }} />
      <div className="dc-anim dc-rise dc-ease-out" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: Math.min(262, Math.round(viewH() * 0.3)), display: 'flex', flexDirection: 'column' }}>
        <DcFrame on="none" style={{ height: '100%', background: color.card, borderTop: '2.5px solid ' + color.ink, borderRadius: radius.sheet + 'px ' + radius.sheet + 'px 0 0', paddingTop: 14 }}>
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, minHeight: 30 }}>
            <DiscardPileMark size={22} />
            <div style={{ flex: 1, fontFamily: font.display, fontSize: 26, letterSpacing: '.03em', lineHeight: 1 }}>{p.mine ? 'YOUR DISCARD PILE' : 'THE DISCARD PILE'} · {n}</div>
            <button data-sfx="sheetClose" onClick={p.onClose} aria-label="Close" style={{ width: 44, height: 44, flex: 'none', border: 0, background: 'transparent', fontFamily: font.body, fontWeight: 700, fontSize: 22, color: color.ink, cursor: 'pointer' }}>✕</button>
          </div>
          {p.plain ? (
            <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.3 }}>Undying cards play from here once a turn, one more for each card you discard. Recall cards come back to your hand.</div>
          ) : p.types ? (
            // War of Light: the seven card types, filled for each in the pile, and how far Delirium is
            <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, fontFamily: font.body, fontWeight: 700, fontSize: 12 }}>
              <span style={{ display: 'flex', gap: 3 }}>{PILE_TYPES.map(t => <TypeMark key={t} type={t} size={17} missing={!p.types!.includes(t)} />)}</span>
              <span>{`${k} type${k === 1 ? '' : 's'} for Delirium`}</span>
            </div>
          ) : (
            <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, fontFamily: font.body, fontWeight: 700, fontSize: 12.5 }}>
              <Pips n={n} line={line} />
              <span>{on ? 'Threshold is on' : `${line - n} more card${line - n === 1 ? '' : 's'} for Threshold`}</span>
            </div>
          )}
          <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {works.length ? <>
              {label(`WORKS FROM HERE · ${works.length}`, works.some(c => p.takes?.[c.key]) ? 'Discard a card: to your hand, surveil 2' : 'Always on while it’s in your pile')}
              {works.map(c => {
                const t = p.takes?.[c.key]
                return (
                  <div key={c.key} data-hint={'pile:' + c.key} style={{ height: rowH, flex: 'none', display: 'flex' }}>
                    <CardFace card={c.card} variant="row" onPress={() => p.onRead(c.key)} style={{ flex: 1, ...(t ? { borderTopRightRadius: 0, borderBottomRightRadius: 0 } : {}) }} onStrip={!t} />
                    {t ? <button data-sfx="press" onClick={t.ready ? t.onPress : undefined} disabled={!t.ready} style={{ width: 62, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, cursor: t.ready ? 'pointer' : 'default',
                      background: t.ready ? color.gold : '#ddd2bb', color: color.ink, border: '2px solid ' + color.ink, borderLeft: '2px dashed ' + color.ink, borderRadius: '0 6px 6px 0', boxShadow: '2px 2px 0 ' + color.ink, opacity: t.ready ? 1 : 0.6 }}>
                      <span style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.03em', lineHeight: 1 }}>TAKE ›</span>
                      <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 9.5 }}>{t.ready ? 'pay 1 card' : 'used'}</span>
                    </button> : null}
                  </div>
                )
              })}
            </> : null}
            {rise.length && p.undying ? <>
              {label(`UNDYING · ${rise.length}`, p.undying.locked ?? (p.undying.left === Infinity ? 'Play any of them this turn' : p.undying.left > 0 ? `Play ${p.undying.left === 1 ? 'one' : p.undying.left} this turn, as if from your hand` : 'Played this turn · again next turn'))}
              {rise.map(c => (
                <div key={c.key} data-hint={'pile:' + c.key} style={{ height: rowH, flex: 'none', display: 'flex' }}>
                  <CardFace card={c.card} variant="row" onPress={() => p.onRead(c.key)} style={{ flex: 1 }}
                    {...(p.canRise ? { rise: { ready: !p.undying!.locked && p.undying!.left > 0, onPress: () => p.onRise(c.key), word: 'PLAY', note: 'free', off: p.undying!.locked ? 'locked' : 'used' } } : {})} />
                </div>
              ))}
            </> : rise.length ? <>
              {label(`CAN RISE · ${rise.length}`, p.types ? 'Discard a card from your hand to play it' : 'Costs a card from your hand, not Power', !p.types)}
              {rise.map(c => (
                <div key={c.key} data-hint={'pile:' + c.key} style={{ height: rowH, flex: 'none', display: 'flex' }}>
                  <CardFace card={c.card} variant="row" onPress={() => p.onRead(c.key)} style={{ flex: 1 }}
                    {...(p.canRise ? { rise: { ready: p.handCount > 0 || !!p.free?.(c.key), onPress: () => p.onRise(c.key) } } : {})} />
                </div>
              ))}
            </> : null}
            {recalls.length ? <>
              {label(`RECALL · ${recalls.length}`, 'At your end-of-turn draw you may take one back')}
              <div data-dc="recallList" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {recalls.map(c => <CardFace key={c.key} card={c.card} variant="mini" riseBand={false} nameSize={9} onPress={() => p.onRead(c.key)} style={{ width: 50, height: 66, cursor: 'pointer' }} />)}
              </div>
            </> : null}
            {label(p.types ? `THE REST, BY TYPE · ${rest.length}` : `THE REST · ${rest.length}`, p.types ? 'Top card last' : 'Top card last · tap to read')}
            {p.types && rest.length ? PILE_TYPES.filter(t => rest.some(c => c.card.type === t)).map(t => {
              const cs = rest.filter(c => c.card.type === t)
              // each type its own line: its mark and count, then its cards (W6c)
              return (
                <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 96, flex: 'none', display: 'flex', alignItems: 'center', gap: 5, fontFamily: font.display, fontSize: 15, letterSpacing: '.04em' }}>
                    <TypeMark type={t} size={14} />{typeLabel[t].toUpperCase()} · {cs.length}</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, minWidth: 0 }}>
                    {cs.map(c => <CardFace key={c.key} card={c.card} variant="mini" riseBand={false} nameSize={9} onPress={() => p.onRead(c.key)} style={{ width: 50, height: 66, cursor: 'pointer' }} />)}
                  </div>
                </div>
              )
            }) : rest.length ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {rest.map(c => <CardFace key={c.key} card={c.card} variant="mini" riseBand={false} onPress={() => p.onRead(c.key)} style={{ width: 80, height: 96, cursor: 'pointer' }} />)}
              </div>
            ) : <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, color: color.muted }}>{n ? 'Nothing else.' : 'Nothing in it yet.'}</div>}
          </div>
          <BottomBar>
            {p.onUndo ? <SecondaryButton sfx="undo" onPress={p.onUndo}>↶</SecondaryButton> : null}
            <button data-sfx="sheetClose" data-hint="pileClose" onClick={p.onClose} style={{ flex: 1, minWidth: 0, height: 52, border: '2.5px solid ' + color.card, background: color.card, borderRadius: radius.button,
              fontFamily: font.display, fontSize: 22, letterSpacing: '.05em', color: color.ink, cursor: 'pointer' }}>BACK TO YOUR HAND</button>
          </BottomBar>
        </DcFrame>
      </div>
    </div>
  )
}

/** A Madness card's effect, for its gold tag (#279; the base set's Arkham inmates only while the game plays it revised). */
export const whenDiscarded = (id: string): string | undefined => (!id.startsWith('bn') && !revisedView() ? undefined
  : ({ bnBlackMask: '+3 POWER', bnSpectralChill: 'DRAW 2', bnCountVertigo: 'EACH FOE DISCARDS', bnMadHatter: 'PLAY YOUR TOP CARD', harleyQuinn: 'GAIN A VILLAIN',
    scarecrow: '+2 · EACH FOE A WEAKNESS', riddler: 'GAIN THE MAIN DECK\'S TOP' } as Record<string, string>)[id])

/** Paying for Rise (frame 3c, the S5 choice layout): the Rise card and what it will do, the price and what it does to
 *  the pile, then your hand to pick the card that pays. A When-discarded card shows its effect in gold first. */
export function RisePayView(p: {
  source: CardFaceData; does: string; pile: number; hand: HandCard[]; selected: string | null
  onToggle: (key: string) => void; onPay: () => void; onBack: () => void; onRead: (key: string) => void
}) {
  useMountCue('risePay')
  const tight = viewH() < 740
  const cards = p.hand.map(h => {
    const sel = p.selected === h.key
    const wd = sel ? whenDiscarded(h.card.id) : undefined
    return { ...h, selectable: true, selected: sel, stamp: 'DISCARD', card: wd ? { ...h.card, foot: { text: 'MADNESS · ' + wd, tone: 'gold' as const } } : h.card }
  })
  const name = p.source.name.toUpperCase()
  return (
    <div data-dc="page" data-tut="risePay" style={{ position: 'fixed', inset: 0, zIndex: 47 }}>
      <DcFrame>
        {isEd() ? (() => { const sel = p.hand.find(h => h.key === p.selected); return <EdChoiceBand verb="RISE" words={p.does + ' · pile stays at ' + p.pile} source={p.source} picked={sel ? [{ key: sel.key, card: sel.card }] : []} limit={1} onBack={p.onToggle} /> })() : null}
        {isEd() ? null : <div style={{ flex: 'none', display: 'flex', gap: 10, alignItems: 'center', minHeight: 58 }}>
          <CardArt cardId={p.source.id} type={p.source.type} iconSize={50} style={{ width: 58, height: 58, flex: 'none', border: '2px solid ' + color.ink, borderRadius: radius.tile }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, background: color.lantern, color: color.white, borderRadius: 3, padding: '2px 5px 2px 3px', fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.05em' }}><RiseMark size={10} />RISE</span>
              <span style={{ fontFamily: font.display, fontSize: 24, letterSpacing: '.03em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
            </div>
            <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.25, marginTop: 3 }}>{p.does}</div>
          </div>
        </div>}
        {/* Round B 11 step 2: a violet banner, PAY FOR RISE */}
        {isEd() ? null : <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12, minHeight: 55, margin: '0 -12px', padding: '6px 12px', background: color.lantern, color: color.white, borderTop: '2px solid ' + color.ink, borderBottom: '2px solid ' + color.ink }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: font.display, fontSize: 22, letterSpacing: '.05em', lineHeight: 1 }}><RiseMark size={16} color={color.white} />PAY FOR RISE · DISCARD 1</div>
            <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, lineHeight: 1.2, marginTop: 2 }}>Pile stays at {p.pile}: {p.source.name} leaves, this card goes in</div>
          </div>
          <div style={{ fontFamily: font.display, fontSize: 26, color: color.gold }}>{p.selected ? 1 : 0} / 1</div>
        </div>}
        <Hand fit={tight ? 150 : Math.round(Math.max(190, viewH() * 0.26))} cards={cards} onCardPress={p.onToggle} onCardRead={p.onRead} />
        <BottomBar>
          <SecondaryButton sfx="back" onPress={p.onBack}>Back</SecondaryButton>
          {p.selected ? <PrimaryButton sfx="confirm" anchor="confirm" onPress={p.onPay}>PAY · RISE {name}</PrimaryButton> : <WaitingButton>PICK A CARD TO DISCARD</WaitingButton>}
        </BottomBar>
      </DcFrame>
    </div>
  )
}

/** One card of Surveil's row (frame 4a): a small cover (cost, mark, art, name, text in 3 lines), its order disc
 *  (1 = top), and ◀ ▶ under it. Tap it to drop it into the pile. */
function SurveilCard(p: { card: CardFaceData; n: number; h: number; left: boolean; right: boolean; arrows: boolean; onTap: () => void; onLeft: () => void; onRight: () => void
  /** READ in the corner: the card in full, without moving it */
  onRead: () => void
  /** SPEC §5: opening, its place in the deal (it comes off the deck turning face up, its disc pops); leaving, its
   *  place in the slide back into the deck */
  deal?: number; leave?: number
  /** data-hint name (hintAnchors.ts) */
  hint?: string }) {
  const arrow = (on: boolean, earlier: boolean, go: () => void) => (
    <button type="button" data-sfx="select" disabled={!on} onClick={go} aria-label={earlier ? 'Move earlier' : 'Move later'} style={{ flex: 1, height: 44, border: '2px solid ' + (on ? color.ink : '#b9ad9a'), borderRadius: 5, background: color.card,
      color: on ? color.ink : '#b9ad9a', boxShadow: on ? '2px 2px 0 ' + color.ink : 'none', fontFamily: font.body, fontWeight: 700, fontSize: 17, cursor: on ? 'pointer' : 'default' }}>{earlier ? '◀' : '▶'}</button>
  )
  const deal = p.deal !== undefined
  const motion = p.leave !== undefined
    ? { className: 'dc-anim dc-sink dc-ease-in', style: { ['--d' as string]: '300ms', ['--t' as string]: p.leave * 80 + 'ms', ['--y' as string]: '-90px' } }
    : deal ? { className: 'dc-anim dc-flip-b dc-ease-out', style: { ['--d' as string]: '360ms', ['--t' as string]: p.deal! * 110 + 'ms' } } : { className: undefined, style: {} }
  return (
    <div data-hint={p.hint} className={motion.className} style={{ position: 'relative', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, ...motion.style } as React.CSSProperties}>
      {/* the order disc pops as it's dealt, and again when its number changes */}
      <span key={p.n} aria-hidden className="dc-anim dc-pop dc-ease-snap" style={{ position: 'absolute', top: -12, ...(isEd() ? { right: -8 } : { left: -8 }), zIndex: 4, width: 38, height: 38, borderRadius: '50%', background: color.gold, border: '2.5px solid ' + color.ink,
        boxShadow: '2px 2px 0 ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 24, lineHeight: 1, color: color.ink,
        ['--d' as string]: '160ms', ['--t' as string]: (deal ? 360 + p.deal! * 110 + p.deal! * 60 : 300) + 'ms', ['--kp' as string]: 1.3 } as React.CSSProperties}>{p.n}</span>
      <button type="button" data-sfx="toPile" onClick={p.onTap} aria-label={`${p.card.name}, ${p.n === 1 ? 'top of your deck' : 'number ' + p.n}: tap to put it into your discard pile`}
        style={{ height: p.h, padding: 0, display: 'flex', flexDirection: 'column', textAlign: 'left', background: color.card, color: color.ink, border: '2.5px solid ' + color.ink, borderRadius: radius.tile,
          boxShadow: '4px 4px 0 #000', overflow: 'hidden', cursor: 'pointer' }}>
        <div style={{ alignSelf: 'stretch', flex: 'none', height: 30, display: 'flex', alignItems: 'stretch', borderBottom: '2.5px solid ' + color.ink }}>
          <div style={{ width: 30, background: color.white, borderRight: '2.5px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 20 }}>{p.card.cost}</div>
          <div style={{ marginLeft: 'auto', paddingRight: 6, display: 'flex', alignItems: 'center' }}><TypeMark type={p.card.type} size={16} /></div>
        </div>
        <div style={{ position: 'relative', alignSelf: 'stretch', flex: '1 1 0', minHeight: 46, borderBottom: '2.5px solid ' + color.ink, overflow: 'hidden' }}>
          <CardArt cardId={p.card.id} type={p.card.type} iconSize={40} dot={3} fit style={{ position: 'absolute', inset: 0 }} />
        </div>
        <div style={{ alignSelf: 'stretch', flex: 'none', padding: '6px 8px 2px', fontFamily: font.display, fontSize: 17, lineHeight: 1, letterSpacing: '.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.card.name.toUpperCase()}</div>
        <div style={{ alignSelf: 'stretch', flex: '0 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', padding: '0 8px 8px', fontFamily: font.body, fontWeight: 700, fontSize: 12, lineHeight: 1.28, overflow: 'hidden' }}>
          <WholeLines style={{ flex: '0 1 auto', minHeight: 0, overflow: 'hidden' }}><CardText text={p.card.text} gap="0" /></WholeLines>
        </div>
      </button>
      {/* READ over the card's corner (tapping the card moves it, so reading is its own button, as in any choice) */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: p.h, borderRadius: radius.tile, overflow: 'hidden', pointerEvents: 'none', zIndex: 3 }}>
        <div style={{ pointerEvents: 'auto' }}><ReadButton name={p.card.name} onRead={p.onRead} small={p.h < 200} top={33} /></div>
      </div>
      {p.arrows ? <div style={{ display: 'flex', gap: 4 }}>{arrow(p.left, true, p.onLeft)}{arrow(p.right, false, p.onRight)}</div> : null}
    </div>
  )
}

/** Surveil (frames 4a, 4b): the top cards dealt out in a numbered row (1 = top), the ink tray below is your discard
 *  pile; tap a card to move it between them, ◀ ▶ to set the order. The payoff (Ganthet, Scar, The Atom) counts up. */
export function SurveilView(p: {
  source: CardFaceData; n: number; cards: PileCard[]; top: string[]; binned: string[]
  pile: number; line: number; per: number; payLabel?: string
  /** no Threshold in this game (War of Light): no gauge beside the pile's count */
  noGauge?: boolean
  onMove: (key: string) => void; onSwap: (i: number, j: number) => void; onDone: () => void; onRead: (key: string) => void
  /** step out to the table, as from any choice; the pill at the bottom brings you back with your moves kept */
  onLook?: () => void
}) {
  const tight = viewH() < 740
  const cardH = tight ? 180 : 226
  const trayW = tight ? 56 : 74, trayH = tight ? 82 : 108
  const byKey = (k: string) => p.cards.find(c => c.key === k)!.card
  const cols = Math.max(3, p.n)
  const pay = p.per * p.binned.length
  const after = p.pile + p.binned.length
  const crosses = !p.noGauge && p.pile < p.line && after >= p.line
  // SPEC §5: the deal plays once on opening; a move arcs (420, in and out) and lands with a squash, a reorder arcs
  // over (380 Out); DONE slides the top cards into the deck and drops the tray's into the pile, then answers
  useMountCue('surveil')
  const [dealing, setDealing] = useState(true)
  const [leaving, setLeaving] = useState(false)
  const lastMove = useRef<'move' | 'swap'>('move')
  const page = useRef<HTMLDivElement>(null)
  useEffect(() => { const id = window.setTimeout(() => setDealing(false), 360 + 110 * p.n + 200); return () => window.clearTimeout(id) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useFlip(page, () => (lastMove.current === 'swap' ? { d: 380, ease: OUT, lift: 46 } : { d: 420, ease: 'ease-in-out', lift: 70, squash: true }))
  const move = (k: string) => { if (leaving) return; lastMove.current = 'move'; p.onMove(k) }
  const swap = (i: number, j: number) => { if (leaving) return; lastMove.current = 'swap'; p.onSwap(i, j) }
  const done = () => {
    if (leaving) return
    setLeaving(true)
    window.setTimeout(p.onDone, 300 + 80 * Math.max(0, p.top.length - 1) + 60)
  }
  return (
    <div ref={page} data-dc="page" style={{ position: 'fixed', inset: 0, zIndex: 45 }}>
      <DcFrame>
        {leaving ? null : <ChoicePills onLook={p.onLook} />}
        <div style={{ flex: 'none', display: isEd() && viewH() < 700 ? 'none' : 'flex', gap: 10, alignItems: 'center', minHeight: 58 }}>
          <button type="button" data-sfx="read" onClick={() => p.onRead('source')} aria-label={'Read ' + p.source.name} style={{ padding: 0, border: 0, background: 'none', flex: 'none', cursor: 'pointer' }}>
            <CardArt cardId={p.source.id} type={p.source.type} iconSize={50} style={{ width: 58, height: 58, border: '2px solid ' + color.ink, borderRadius: radius.tile }} />
          </button>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: font.display, fontSize: 24, letterSpacing: '.03em', lineHeight: 1 }}>{p.source.name.toUpperCase()}</div>
            <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.25, marginTop: 3 }}><CardText text={p.source.text.split('\n').join(' ')} gap="0" /></div>
          </div>
        </div>
        {/* the eye band: SURVEIL N, the hint, the payoff */}
        <div style={{ flex: 'none', position: 'relative', overflow: 'hidden', height: isEd() ? (viewH() < 700 ? 74 : 86) : 56, display: 'flex', alignItems: 'center', gap: 10, background: isEd() ? '#1a2350' : color.ink, color: color.card, borderRadius: 6, padding: '6px 12px 6px 8px' }}>
          <RaysLayer a={isEd() ? '#1a2350' : color.ink} b={isEd() ? '#33407a' : '#3d3127'} spin={isEd()} style={{ opacity: isEd() ? 1 : 0.5 }} />
          {isEd() ? <EdDots /> : null}
          {isEd() ? <EdKicker label="Surveil" /> : null}
          <span style={{ position: 'relative', display: 'flex', ...(isEd() ? { marginTop: 8 } : {}) }}><SurveilMark size={isEd() ? 52 : 38} /></span>
          <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
            {isEd() ? <div className="dc-anim dc-slam dc-ease-snap" style={{ ['--d' as string]: '380ms', ['--k' as string]: 1.8, ['--ra' as string]: '-8deg', ['--rb' as string]: '-2deg', transformOrigin: '0 60%', marginTop: 8 } as React.CSSProperties}><Shout size={42} style={{ color: '#d8d4ff' }}>SURVEIL {p.n}!</Shout></div> : <Shout size={30}>SURVEIL {p.n}</Shout>}
            <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: isEd() ? 12 : 11.5, color: isEd() ? '#d8d4ff' : color.mutedOnInk, marginTop: 2 }}>{p.n > 1 ? 'Tap a card to move it · ◀ ▶ sets the order' : 'Tap the card to move it'}</div>
          </div>
          {p.per ? <span key={pay} className={dealing ? undefined : 'dc-anim dc-pop dc-ease-snap'} style={{ position: 'relative', ['--d' as string]: '200ms', ['--t' as string]: '560ms', ['--kp' as string]: 1.2 } as React.CSSProperties}>
            <PowerBurst value={'+' + pay} size={52} noTag once /></span> : null}
        </div>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: font.display, fontSize: 18, letterSpacing: '.04em' }}><DiscardPileMark size={18} />BACK ON TOP · {p.top.length}</span>
          <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.muted }}>1 is the top of your deck</span>
        </div>
        <div style={{ flex: 'none', display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 12, paddingTop: 8 }}>
          {p.top.map((k, i) => (
            <div key={k} data-flip={k} style={{ minWidth: 0, position: 'relative', zIndex: 2, perspective: 700 }}>
              <SurveilCard hint={'hand:' + k} card={byKey(k)} n={i + 1} h={cardH} arrows={p.n > 1} left={i > 0} right={i < p.top.length - 1}
                {...(dealing ? { deal: i } : {})} {...(leaving ? { leave: i } : {})}
                onTap={() => move(k)} onRead={() => p.onRead(k)} onLeft={() => swap(i, i - 1)} onRight={() => swap(i, i + 1)} />
            </div>
          ))}
          {Array.from({ length: cols - p.top.length }, (_, i) => (
            <div key={'slot' + i} style={{ height: cardH, border: '2.5px dashed ' + color.muted, borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4,
              fontFamily: font.body, fontWeight: 700, fontSize: 11.5, lineHeight: 1.25, color: color.muted, textAlign: 'center', padding: 6 }}>
              {p.binned.length ? <><RiseMark size={20} color={color.muted} />Tap a card in the pile to put it back on top</> : null}
            </div>
          ))}
        </div>
        {/* the tray: your discard pile, full bleed, with its lip */}
        <div style={{ flex: '1 1 0', minHeight: 110, margin: `0 -12px -${space.block}px`, position: 'relative', overflowX: 'clip', overflowY: 'visible', background: color.ink, color: color.card, borderRadius: '8px 8px 0 0',
          padding: '10px 12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', color: color.gold }}><TrayMark />INTO YOUR DISCARD PILE · {p.binned.length}</span>
            {p.payLabel ? <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, color: color.gold, whiteSpace: 'nowrap' }}>+{pay} POWER · {p.payLabel}</span> : null}
          </div>
          <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', gap: 16 }}>
            {p.binned.map((k, i) => (
              <div key={k} data-flip={k} style={{ position: 'relative', zIndex: 2, flex: 'none', transform: `rotate(${i % 2 ? 4 : -6}deg)` }}>
                <div className={leaving ? 'dc-anim dc-sink dc-ease-in' : undefined} style={{ ['--d' as string]: '300ms', ['--y' as string]: '70px' } as React.CSSProperties}>
                <CardFace card={byKey(k)} variant="mini" riseBand={false} tapSfx="select" onPress={() => move(k)} style={{ width: trayW, height: trayH, cursor: 'pointer' }} />
                </div>
                {p.per ? <span style={{ position: 'absolute', right: -2, top: 22, background: color.gold, color: color.ink, border: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 15, padding: '2px 5px 1px' }}>+{p.per}</span> : null}
              </div>
            ))}
            {p.binned.length < p.n ? <div aria-hidden style={{ width: trayW, height: trayH, flex: 'none', border: '2px dashed #5a4a3a', borderRadius: 4, transform: 'rotate(4deg)' }} /> : null}
            <div style={{ marginLeft: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, fontFamily: font.body, fontWeight: 700, fontSize: 12, lineHeight: 1.25, textAlign: 'right' }}>
              {p.noGauge ? null : <span style={{ background: color.card, padding: '4px 6px 2px', borderRadius: 4 }}><Pips n={after} line={p.line} small live t={560} /></span>}
              Pile after: {after}
              {crosses ? <span style={{ color: color.gold }}>Threshold switches on</span> : null}
            </div>
          </div>
          <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 8, background: 'repeating-linear-gradient(90deg,#3d3127 0 10px,#2b2119 10px 20px)' }} />
        </div>
        <BottomBar>
          <PrimaryButton sfx="confirm" anchor="confirm" onPress={done}>DONE · {p.top.length} ON TOP, {p.binned.length} DISCARDED</PrimaryButton>
        </BottomBar>
      </DcFrame>
    </div>
  )
}

/** The When-discarded mark drawn in gold on ink, for the tray's label. */
function TrayMark() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color.gold} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="7" y="2" width="10" height="11" rx="1.5" fill={color.ink} />
      <path d="M12 13v5M9 15.5l3 3 3-3M3.5 21.5h17" />
    </svg>
  )
}

export interface CryptStone { id: string; name: string; you: boolean; cards: PileCard[] }

/** Choosing from Crypts (frames 5a, 5b): a night yard of headstones, one per player, yours first and outlined
 *  heavier, each Crypt fanned inside its stone. A card that can't be chosen says why across it; the chosen one lifts
 *  out of its stone on a violet beam with a gold ring. */
export function CryptPickerView(p: {
  source: CardFaceData; rule: string; max: number; stones: CryptStone[]; can: (key: string) => boolean; why: string
  selected: string[]; onToggle: (key: string) => void; onPlay: () => void; onRead: () => void; waiting: string
  /** READ on each card: that card in full (the card asking is onRead) */
  onReadCard: (key: string) => void
  /** step out to the table, as from any choice */
  onLook?: () => void
  /** take back the card that asks */
  onUndo?: () => void
  /** War of Light's Resurrect (#310): the button's verb in PLAY's place, and a way to take nothing (it's "may") */
  verb?: string
  onSkip?: () => void
}) {
  // the cards fill their stone (the user: "take up more of the crypt"): sized from the room a stone's fan has, measured
  useMountCue('cryptOpen')
  const yard = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState({ w: 0, h: 0 })
  const [ground, setGround] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const y = yard.current
    const el = y?.querySelector<HTMLElement>('[data-fan]')
    if (!y || !el) return
    const measure = () => {
      setRoom(r => (r.w === el.clientWidth && r.h === el.clientHeight ? r : { w: el.clientWidth, h: el.clientHeight }))
      setGround(r => (r.w === y.clientWidth && r.h === y.clientHeight ? r : { w: y.clientWidth, h: y.clientHeight }))
    }
    measure()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    ro?.observe(el); ro?.observe(y)
    return () => ro?.disconnect()
  }, [])
  // each Crypt's cards side by side in rows, as big as its stone allows (no overlap, so every card and its READ
  // shows): the columns that give the biggest card win
  const GAP = 8
  const fit = (n: number, W: number, H: number) => {
    let best = { c: 1, w: 70 }
    if (W <= 0) return best
    for (let c = 1; c <= Math.max(1, n); c++) {
      const r = Math.ceil(n / c)
      const w = Math.floor(Math.min((W - (c - 1) * GAP) / c, ((H - (r - 1) * GAP) / r) * 0.69))
      if (c === 1 || w > best.w) best = { c, w }
    }
    return { c: best.c, w: Math.max(20, best.w) }
  }
  // Every Crypt on one screen (the user, #277: no scrolling, and never sideways): the number of stones across that
  // gives the biggest cards wins, every stone the same size. Only when cards would be under MIN does the yard scroll,
  // down only, each stone whole and its cards small (STACK wide) so a long Crypt stays short.
  // Tight, a stone's heading goes on one line (name and count), which leaves its cards about 40 px more; still too
  // small, the yard scrolls and snaps a stone to the top, so a Crypt is never cut in half where you stop.
  const MIN = 60, MIN_TIGHT = 46, STACK = 72, HEAD = 86, HEAD_TIGHT = 44, PAD = 22
  const S = Math.max(1, p.stones.length)
  const across = (cols: number, head: number) => {
    const rows = Math.ceil(S / cols)
    const sw = (ground.w - (cols - 1) * 10) / cols - PAD
    const sh = (ground.h - 14 - (rows - 1) * 12) / rows - head
    return Math.min(...p.stones.map(st => fit(Math.max(1, st.cards.length), sw - 8, sh).w))
  }
  const options = Array.from({ length: Math.min(3, S) }, (_, i) => i + 1)
  const bestCols = (head: number) => options.reduce((a, b) => (across(b, head) > across(a, head) ? b : a))
  const measured = ground.w > 0
  const roomy = !measured || across(bestCols(HEAD), HEAD) >= MIN
  const tight = !roomy
  const cols = !measured ? Math.min(2, S) : bestCols(roomy ? HEAD : HEAD_TIGHT)
  const stacked = measured && tight && across(cols, HEAD_TIGHT) < MIN_TIGHT
  const layout = (n: number) => {
    if (stacked) { const c = Math.max(1, Math.min(n, Math.floor((ground.w - PAD + GAP) / (STACK + GAP)))); return { c, w: STACK } }
    return room.w ? fit(n, room.w - 8, room.h - 16) : { c: 1, w: 70 }
  }
  // the same card more than once (three Punches) lies as one stack marked ×3 (the user, 2026-12-08); a tap takes one
  type Stack = { key: string; card: CardFaceData; keys: string[] }
  const stackOf = (cards: PileCard[]): Stack[] => {
    const out: Stack[] = [], at = new Map<string, Stack>()
    for (const c of cards) {
      const id = c.card.name + '\n' + c.card.text + (p.can(c.key) ? '' : '\n-')
      const s = at.get(id)
      if (s) s.keys.push(c.key)
      else { const n = { key: c.key, card: c.card, keys: [c.key] }; at.set(id, n); out.push(n) }
    }
    return out
  }
  const onOf = (s: Stack) => s.keys.find(k => p.selected.includes(k))
  const tapStack = (s: Stack) => {
    const k = onOf(s) ?? s.keys.find(x => !p.selected.includes(x))
    if (k) p.onToggle(k)
  }
  const count = (n: number, small?: boolean) => n > 1 ? (
    <span aria-hidden style={{ position: 'absolute', right: -8, top: '46%', zIndex: 4, padding: small ? '1px 4px' : '2px 6px', borderRadius: 10, background: color.ink, color: color.card,
      border: '2px solid ' + color.card, fontFamily: font.body, fontWeight: 700, fontSize: small ? 10 : 12, lineHeight: 1.1 }}>×{n}</span>
  ) : null
  // a stack shows the cards under it as edges peeking out behind
  const under = (n: number) => n > 1 ? '3px 3px 0 ' + color.ink + ', 4px 4px 0 ' + color.card + (n > 2 ? ', 7px 7px 0 ' + color.ink + ', 8px 8px 0 ' + color.card : '') : undefined
  const chosen = p.stones.flatMap(s => s.cards.filter(c => p.selected.includes(c.key)).map(c => ({ c, s })))
  // design 12: on a short phone the yard becomes shelves
  const shelves = viewH() < 700
  const verb = p.verb ?? 'PLAY'
  const go = chosen.length === 1
    ? `${verb} ${chosen[0].c.card.name.toUpperCase()} · ${chosen[0].s.you ? 'YOUR' : chosen[0].s.name.toUpperCase() + '’S'} CRYPT`
    : chosen.length === 2 && (chosen[0].c.card.name + chosen[1].c.card.name).length <= 22 ? `${verb} ${chosen[0].c.card.name.toUpperCase()} + ${chosen[1].c.card.name.toUpperCase()}` : `${verb} ${chosen.length} CARDS`
  // SPEC §5: PLAY sends the chosen cards up to your table (420 In), then answers
  const [leaving, setLeaving] = useState(false)
  const playNow = () => {
    if (leaving) return
    setLeaving(true)
    window.setTimeout(p.onPlay, 440)
  }
  return (
    <div data-dc="page" style={{ position: 'fixed', inset: 0, zIndex: 45, overflow: 'hidden', background: isEd() ? '#1c1e24' : color.ink }}>
      <RaysLayer a={isEd() ? '#1c1e24' : color.ink} b={isEd() ? '#3c3f4a' : '#2f2433'} spin={isEd()} />
      {isEd() ? <EdDots /> : null}
      {isEd() ? <EdKicker label={p.verb ?? 'Resurrect'} /> : null}
      <div aria-hidden style={{ position: 'absolute', left: '50%', top: '58%', width: 520, height: 520, margin: '-260px 0 0 -260px', borderRadius: '50%', background: isEd() ? 'radial-gradient(circle, rgba(255,255,255,.34), transparent 62%)' : 'radial-gradient(circle, rgba(185,166,240,.42), transparent 62%)', pointerEvents: 'none' }} />
      <DcFrame on="none" style={{ color: color.card }}>
        {leaving ? null : <ChoicePills dark onLook={p.onLook} onUndo={p.onUndo} />}
        {/* Round A's choice banner (design 12): what to do, the count, the rule; the card that asks on the corner */}
        <div style={{ flex: 'none', position: 'relative', display: 'flex', flexDirection: 'column', gap: 3, padding: '10px 96px 10px 0', minHeight: shelves ? 84 : 100, justifyContent: 'center' }}>
          <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, letterSpacing: '.05em' }}>{p.verb ? `${p.verb} 1 FROM A CRYPT · INTO YOUR HAND` : p.max > 1 ? `PLAY UP TO ${p.max} FROM ANY CRYPT` : 'PLAY 1 FROM ANY CRYPT'}</span>
          {isEd() ? <div className="dc-anim dc-slam dc-ease-snap" style={{ ['--d' as string]: '380ms', ['--k' as string]: 1.8, ['--ra' as string]: '-8deg', ['--rb' as string]: '-2deg', transformOrigin: '0 60%' } as React.CSSProperties}><Shout size={shelves ? 34 : 42} style={{ color: '#ffffff' }}>{(p.verb ?? 'RESURRECT').toUpperCase()}!</Shout></div> : null}
          <span style={{ fontFamily: font.display, fontSize: shelves ? 28 : 34, lineHeight: 1, letterSpacing: '.03em', color: color.gold }}>{p.selected.length} OF {p.max}</span>
          <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.mutedOnInk }}>{p.rule}{p.verb ? '' : ` · ${p.max > 1 ? 'they go' : 'it goes'} back after`}</span>
          <button type="button" onClick={p.onRead} aria-label={'Read ' + p.source.name} style={{ position: 'absolute', right: 2, top: 4, padding: 0, border: 0, background: 'none', cursor: 'pointer', transform: 'rotate(4deg)' }}>
            <CardFace card={p.source} variant="mini" riseBand={false} nameSize={12.5} style={{ width: shelves ? 62 : 72, height: shelves ? 80 : 94, boxShadow: '3px 3px 0 #000' }} />
          </button>
        </div>
        {shelves ? (
          // a short phone (design 12): a shelf a Crypt, the headstone cap on the left, its cards in a row
          <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 8 }}>
            {p.stones.map(st => {
              const empty = !st.cards.length
              const cw = p.stones.length >= 5 ? 40 : 46, ch = Math.round(cw * 1.42)
              return (
                <div key={st.id} style={{ flex: 'none', display: 'flex', minHeight: p.stones.length >= 5 ? 70 : 82, borderRadius: 8, overflow: 'hidden',
                  ...(empty ? { border: '2px dashed ' + color.mutedOnInk, color: color.mutedOnInk } : { background: color.card, color: color.ink, border: (st.you ? 3 : 2) + 'px solid ' + color.ink, boxShadow: '3px 3px 0 #000' }) }}>
                  <div style={{ flex: 'none', width: 64, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, borderRight: '2px ' + (empty ? 'dashed ' + color.mutedOnInk : 'solid ' + color.ink),
                    background: empty ? 'transparent' : '#e3d6bb', borderRadius: '28px 0 0 0' }}>
                    {empty ? null : <CryptMark size={13} fill="#c5bdb0" />}
                    <span style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.03em', lineHeight: 1 }}>{st.you ? 'YOU' : st.name.toUpperCase()}</span>
                    <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.06em' }}>{empty ? 'EMPTY' : 'CRYPT · ' + st.cards.length}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', gap: 6, padding: 6 }}>
                    {empty ? <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12 }}>Nothing here yet</span> : stackOf(st.cards).map(c => {
                      const ok = p.can(c.key), on = !!onOf(c)
                      return (
                        <div key={c.key} data-hint={'hand:' + c.key} data-sfx={ok ? (on ? 'unselect' : 'select') : 'error'} role={ok ? 'button' : undefined} aria-pressed={ok ? on : undefined} aria-label={c.card.name + (c.keys.length > 1 ? ', ' + c.keys.length + ' of them' : '') + (ok ? '' : ': ' + p.why)} onClick={ok ? () => tapStack(c) : undefined}
                          style={{ position: 'relative', flex: 'none', cursor: ok ? 'pointer' : 'default', opacity: ok ? 1 : 0.45, borderRadius: radius.mini, boxShadow: on ? '0 0 0 3px ' + color.gold : under(c.keys.length), transform: on ? 'translateY(-3px)' : undefined }}>
                          <CardFace card={c.card} variant="mini" riseBand={false} nameSize={8} style={{ width: cw, height: ch }} />
                          {count(c.keys.length, true)}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        ) : null}
        {/* the yard (flex): headstones on the ground */}
        <div ref={yard} style={{ flex: '1 1 0', minHeight: 0, position: 'relative', display: shelves ? 'none' : 'grid', gridTemplateColumns: stacked ? 'minmax(0, 1fr)' : `repeat(${cols}, minmax(0, 1fr))`,
          gridAutoRows: stacked ? 'auto' : '1fr', gap: '12px 10px', paddingBottom: 14, overflowX: 'clip', ...(stacked ? { overflowY: 'auto', overscrollBehavior: 'contain', touchAction: 'pan-y', scrollSnapType: 'y proximity', margin: '0 -4px', padding: '6px 4px 14px' } : {}) }}>
          {p.stones.map((s, si) => {
            const empty = !s.cards.length
            const rot = (i: number, n: number) => (n <= 1 ? 0 : [-4, 3, -2, 4, -3, 2][i % 6])
            const stacks = stackOf(s.cards)
            const { c: per, w: mw } = layout(stacks.length)
            const mh = Math.round(mw / 0.69)
            const small = mw < 80
            const lit = s.cards.some(c => p.selected.includes(c.key))
            return (
              <div key={s.id} className="dc-anim dc-rise dc-ease-out" style={{ ['--d' as string]: '320ms', ['--t' as string]: si * 90 + 'ms', ['--y' as string]: '70px', position: 'relative', minHeight: stacked ? 'auto' : 0, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: tight ? '6px 6px 8px' : '12px 6px 8px', scrollSnapAlign: 'start',
                background: empty ? 'transparent' : color.card, color: empty ? color.mutedOnInk : color.ink, border: (s.you ? 3 : 2.5) + 'px ' + (empty ? 'dashed' : 'solid') + ' ' + (empty ? color.mutedOnInk : color.ink),
                borderRadius: tight ? '40px 40px 6px 6px / 22px 22px 6px 6px' : '70px 70px 6px 6px / 46px 46px 6px 6px', boxShadow: empty ? 'none' : '4px 4px 0 #000' }}>
                {lit ? <div aria-hidden className="dc-anim dc-beam dc-ease-out" style={{ ['--d' as string]: '300ms', position: 'absolute', left: '50%', bottom: 20, width: 90, marginLeft: -45, height: 220, background: 'linear-gradient(to top, rgba(185,166,240,.55), rgba(185,166,240,0))',
                  clipPath: 'polygon(30% 100%, 70% 100%, 100% 0, 0 0)', pointerEvents: 'none', zIndex: 1 }} /> : null}
                {tight ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, lineHeight: 1 }}>
                    <CryptMark size={14} fill={empty ? 'transparent' : '#c5bdb0'} />
                    <span style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.04em' }}>{s.you ? 'YOU' : s.name.toUpperCase()}</span>
                    <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: empty ? color.mutedOnInk : color.muted }}>· {empty ? 'EMPTY' : `CRYPT ${s.cards.length}`}</span>
                  </div>
                ) : <>
                <CryptMark size={18} fill={empty ? 'transparent' : '#c5bdb0'} />
                <div style={{ fontFamily: font.display, fontSize: 22, letterSpacing: '.04em', lineHeight: 1 }}>{s.you ? 'YOU' : s.name.toUpperCase()}</div>
                <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: empty ? color.mutedOnInk : color.muted }}>{empty ? 'EMPTY' : `CRYPT · ${s.cards.length}`}{s.you ? ' · YOU' : ''}</div>
                </>}
                <div data-fan style={{ alignSelf: 'stretch', flex: stacked ? 'none' : 1, minHeight: 0, display: empty ? 'flex' : 'grid', gridTemplateColumns: `repeat(${per}, ${mw}px)`, gap: GAP,
                  justifyContent: 'center', alignContent: 'end', alignItems: 'flex-end', paddingTop: 8, zIndex: 2 }}>
                  {empty ? <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, lineHeight: 1.3, textAlign: 'center', padding: '0 8px 10px' }}>Nothing here yet</span>
                    : stacks.map((c, i) => {
                      const ok = p.can(c.key)
                      const on = !!onOf(c)
                      return (
                        <div key={c.key} data-hint={'hand:' + c.key} data-sfx={ok ? (on ? 'unselect' : 'select') : 'error'} role={ok ? 'button' : undefined} aria-pressed={ok ? on : undefined} aria-label={c.card.name + (c.keys.length > 1 ? ', ' + c.keys.length + ' of them' : '') + (ok ? '' : ': ' + p.why)} onClick={ok ? () => tapStack(c) : undefined}
                          style={{ position: 'relative', transform: on ? 'translateY(-12px)' : `rotate(${rot(i, stacks.length)}deg)`,
                            transition: 'transform 240ms cubic-bezier(.2,.9,.3,1.25), opacity 150ms linear', zIndex: on ? 3 : 1, cursor: ok ? 'pointer' : 'default',
                            opacity: !ok ? 0.45 : !on && chosen.length ? 0.6 : 1, borderRadius: radius.mini }}>
                          {/* fans in as the yard opens; leaves upward on PLAY */}
                          <div className={on && leaving ? 'dc-anim dc-sink dc-ease-in' : 'dc-anim dc-fly dc-ease-snap'} style={{ position: 'relative', borderRadius: radius.mini,
                            boxShadow: on ? '0 0 0 3px ' + color.gold + ', 0 0 24px ' + color.lanternLight : under(c.keys.length),
                            ...(on && leaving ? { ['--d' as string]: '420ms', ['--y' as string]: '-' + Math.round(viewH() * 0.6) + 'px' }
                              : { ['--d' as string]: '160ms', ['--t' as string]: 320 + si * 90 + i * 40 + 'ms', ['--k0' as string]: 0.6, ['--o0' as string]: 0, ['--r1' as string]: '0deg' }) } as React.CSSProperties}>
                          <CardFace card={c.card} variant="mini" riseBand={false} style={{ width: mw, height: mh }} />
                          {leaving ? null : <ReadButton name={c.card.name} onRead={() => p.onReadCard(c.key)} small={small} top={small ? 22 : 24} />}
                          {count(c.keys.length, small)}
                          {on ? <span aria-hidden style={{ position: 'absolute', top: -8, right: -8, width: 22, height: 22, borderRadius: '50%', background: color.gold, border: '2px solid ' + color.ink,
                            display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 13, color: color.ink }}>✓</span> : null}
                          {ok ? null : <span style={{ position: 'absolute', left: -2, right: -2, top: '34%', background: color.card, border: '2px solid ' + color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 10.5,
                            textAlign: 'center', padding: '2px 0', letterSpacing: '.03em', color: color.ink, zIndex: 3 }}>{p.why}</span>}
                          </div>
                        </div>
                      )
                    })}
                </div>
              </div>
            )
          })}
          {/* the ground under the stones; not in a yard that scrolls, where an absolute strip is drawn at the yard's
              first screen height and scrolls with the stones, a line through the middle of a Crypt (the user, 2026-11-14) */}
          {stacked ? null : <div aria-hidden style={{ position: 'absolute', left: -12, right: -12, bottom: -6, height: 10, background: 'radial-gradient(rgba(246,238,219,.18) 1px, transparent 1.4px) 0 0/5px 5px, #1b140f', borderTop: '2px solid #000' }} />}
        </div>
        <BottomBar>
          {chosen.length ? <PrimaryButton sfx="confirm" anchor="confirm" onPress={playNow}>{go}</PrimaryButton> : p.onSkip ? <SecondaryButton sfx="skip" anchor="skip" onPress={p.onSkip}>{p.waiting}</SecondaryButton> : <WaitingButton>{p.waiting}</WaitingButton>}
        </BottomBar>
      </DcFrame>
    </div>
  )
}

/** The Black Lantern flip on the owner's phone (frame 6a, SPEC §5): a takeover on black-and-violet rays; the front
 *  turns over to its Black Lantern side, BLACK LANTERN! slams, the two tags say what it was and where it's gone. It
 *  stays until TO YOUR HAND is pressed (the user's call: design had it close itself after 3.4 s). */
export function BlackLanternView(p: { front: CardFaceData; back: CardFaceData; caption: string; onDone: () => void; toPile?: boolean }) {
  useMountCue('blackLantern', { fade: 0.5 })
  const w = Math.min(290, viewW() - 64)
  const pill = (bg: string, fg: string): React.CSSProperties => ({ display: 'inline-flex', alignItems: 'center', gap: 5, height: 30, padding: '0 12px', borderRadius: 15,
    background: bg, color: fg, border: '2px solid ' + color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 12.5, whiteSpace: 'nowrap' })
  return (
    <div role="dialog" aria-label={'Black Lantern: ' + p.back.name} style={{ position: 'fixed', inset: 0, zIndex: 60, overflow: 'hidden', background: color.ink }}>
      <div className="dc-anim dc-fade-in dc-ease-out" style={{ position: 'absolute', inset: 0, ['--d' as string]: '380ms', ['--t' as string]: '160ms' }}>
        <RaysLayer a={color.ink} b={color.lanternDeep} spin={false} />
      </div>
      <DcFrame on="none" style={{ color: color.card }}>
        <div style={{ flex: 'none', textAlign: 'center' }}>
          <Shout size={54} className="dc-anim dc-slam dc-ease-snap" style={{ ['--d' as string]: '220ms', ['--t' as string]: '980ms', ['--k' as string]: 2.2 } as React.CSSProperties}>BLACK LANTERN!</Shout>
        </div>
        <div className="dc-anim dc-rise dc-ease-out" style={{ flex: 'none', background: color.card, color: color.ink, padding: '8px 12px', textAlign: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 13.5, lineHeight: 1.3,
          ['--d' as string]: '200ms', ['--t' as string]: '1100ms' } as React.CSSProperties}>{p.caption}</div>
        {/* the cover turns: the front out, the Black Lantern side in */}
        <div style={{ flex: '1 1 0', minHeight: 0, position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', perspective: 900 }}>
          <div className="dc-anim dc-flip-a dc-ease-in dc-fwd" style={{ position: 'absolute', display: 'flex', maxHeight: '100%', ['--d' as string]: '200ms', ['--t' as string]: '560ms' } as React.CSSProperties}>
            <CardFace card={p.front} variant="full" sfx={false} style={{ width: w, maxHeight: '100%', boxShadow: '6px 6px 0 #000' }} />
          </div>
          <div className="dc-anim dc-flip-b dc-ease-out" style={{ position: 'relative', display: 'flex', maxHeight: '100%', height: '100%', alignItems: 'center', ['--d' as string]: '220ms', ['--t' as string]: '760ms',
            filter: 'drop-shadow(0 0 18px ' + color.lanternLight + ')' } as React.CSSProperties}>
            <CardFace card={p.back} variant="full" sfx={false} style={{ width: w, maxHeight: '100%', boxShadow: '6px 6px 0 #000', transform: 'rotate(-2deg)' }} />
          </div>
        </div>
        <div style={{ flex: 'none', display: 'flex', justifyContent: 'center', gap: 8 }}>
          <span className="dc-anim dc-rise dc-ease-out" style={{ ...pill(color.card, color.ink), ['--d' as string]: '200ms', ['--t' as string]: '1160ms' } as React.CSSProperties}>
            <TypeMark type={p.front.type} size={13} />WAS · {p.front.name}, {p.front.type === 'hero' ? 'Hero' : 'Villain'}</span>
          <span className="dc-anim dc-rise dc-ease-out" style={{ ...pill(color.lantern, color.white), ['--d' as string]: '200ms', ['--t' as string]: '1220ms' } as React.CSSProperties}>
            <TwoSidesMark size={13} color={color.white} />NOW · in your {p.toPile ? 'discard pile' : 'hand'}</span>
        </div>
        <BottomBar><PrimaryButton sfx="ok" onPress={p.onDone}>{p.toPile ? 'TO YOUR DISCARD PILE' : 'TO YOUR HAND'}</PrimaryButton></BottomBar>
      </DcFrame>
    </div>
  )
}

/** The flip on every other phone (frame 6b): a lantern band drops under the strip with the Black Lantern side, whose
 *  card it was, what destroyed it and where it is now; holds and slides back up (SPEC §5, ≈ 3.1 s). */
export function RoseBand(p: { back: CardFaceData; title: string; line: string; onDone: () => void }) {
  useMountCue('restored')
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const e = el.current
    const reduced = !!e?.closest('[data-dc-reduced]') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    // drops −30 → 0 (240 Out, at 300), holds 2.4 s, then lifts 30 and fades (260 In) where it sat; reduced: fades in
    // and out. It used to slide up its whole height, which read as a jump up behind the phone's island (the user,
    // 2026-11-30)
    if (e) {
      e.animate(reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: reduced ? 150 : 240, delay: 300, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' })
      e.animate(reduced ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-30px)', opacity: 0 }],
        { duration: reduced ? 150 : 260, delay: 2940, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' })
    }
    const t = window.setTimeout(p.onDone, 3240)
    return () => window.clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={el} role="status" style={{ position: 'fixed', left: 0, right: 0, top: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 55px)', zIndex: 58,
      display: 'flex', alignItems: 'center', gap: 10, padding: '8px max(12px, env(safe-area-inset-right, 0px)) 8px max(12px, env(safe-area-inset-left, 0px))', background: color.lantern, color: color.white,
      borderTop: '2.5px solid ' + color.ink, borderBottom: '2.5px solid ' + color.ink }}>
      <div className="dc-anim dc-flip-b dc-ease-out" style={{ flex: 'none', ['--d' as string]: '280ms', ['--t' as string]: '420ms' } as React.CSSProperties}>
        <CardFace card={p.back} variant="mini" riseBand={false} style={{ width: 48, height: 68 }} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: font.display, fontSize: 22, letterSpacing: '.04em', lineHeight: 1 }}>{p.title}</div>
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.25, marginTop: 2 }}>{p.line}</div>
      </div>
    </div>
  )
}

/** Your Haunts (Round B 15b), from the Crypt count's badge: each Haunt with its state (READY this turn, WENT OFF ✓, or
 *  waiting for your turn), then the rest of your Crypt. */
export function HauntsSheet(p: { haunts: { key: string; card: CardFaceData; went: boolean }[]; rest: PileCard[]; myTurn: boolean; onRead: (key: string) => void; onClose: () => void }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 46 }}>
      <div data-sfx="sheetClose" onClick={p.onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(43,33,25,.55)' }} />
      <div className="dc-anim dc-rise dc-ease-out" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: Math.min(262, Math.round(viewH() * 0.3)), display: 'flex', flexDirection: 'column' }}>
        <DcFrame on="none" style={{ height: '100%', background: color.card, borderTop: '2.5px solid ' + color.ink, borderRadius: radius.sheet + 'px ' + radius.sheet + 'px 0 0', paddingTop: 14 }}>
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, minHeight: 30 }}>
            <HauntMark size={20} fill={color.lanternLight} />
            <div style={{ flex: 1, fontFamily: font.display, fontSize: 26, letterSpacing: '.03em', lineHeight: 1 }}>YOUR HAUNTS · {p.haunts.length}</div>
            <button data-sfx="sheetClose" onClick={p.onClose} aria-label="Close" style={{ width: 44, height: 44, flex: 'none', border: 0, background: 'transparent', fontFamily: font.body, fontWeight: 700, fontSize: 22, color: color.ink, cursor: 'pointer' }}>✕</button>
          </div>
          <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12.5, color: color.muted }}>While these are in your Crypt you have their Haunt. They never leave it.</div>
          <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {p.haunts.map(h => (
              <div key={h.key} style={{ height: 64, flex: 'none', display: 'flex' }}>
                <CardFace card={h.card} variant="row" onPress={() => p.onRead(h.key)} style={{ flex: 1, borderTopRightRadius: 0, borderBottomRightRadius: 0 }} />
                <div style={{ width: 62, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, border: '2px solid ' + color.ink, borderLeft: '2px dashed ' + color.ink, borderRadius: '0 6px 6px 0', boxShadow: '2px 2px 0 ' + color.ink,
                  background: h.went ? '#ddd2bb' : p.myTurn ? color.lanternLight : color.card, color: color.ink }}>
                  <span style={{ fontFamily: font.display, fontSize: 15, letterSpacing: '.03em', lineHeight: 1, textAlign: 'center' }}>{h.went ? 'WENT OFF ✓' : 'READY'}</span>
                  <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 9.5 }}>{h.went ? '' : p.myTurn ? 'this turn' : 'your turn'}</span>
                </div>
              </div>
            ))}
            <div style={{ flex: 'none', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em' }}><CryptMark size={14} />THE REST OF YOUR CRYPT · {p.rest.length}</span>
              <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.muted }}>No Haunt</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {p.rest.map(c => <CardFace key={c.key} card={c.card} variant="mini" riseBand={false} onPress={() => p.onRead(c.key)} style={{ width: 64, height: 88, cursor: 'pointer' }} />)}
            </div>
          </div>
          <BottomBar>
            <button data-sfx="sheetClose" data-hint="pileClose" onClick={p.onClose} style={{ flex: 1, minWidth: 0, height: 52, border: '2.5px solid ' + color.card, background: color.card, borderRadius: radius.button, fontFamily: font.display, fontSize: 22, letterSpacing: '.05em', color: color.ink, cursor: 'pointer' }}>BACK TO YOUR HAND</button>
          </BottomBar>
        </DcFrame>
      </div>
    </div>
  )
}
