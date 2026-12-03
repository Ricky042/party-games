// Justice League Dark's own pieces for the DC screens (final_A/dc-jld/README.md "Ritual Circle"), as plain views: the
// characters dealt (keep one), the Transform / Revert takeover, the Sealed toast, the ability chips, the score-pile
// medal. Everything comes in as props; DcGameScreen decides. Built in the Newsstand parts and motion-dc.css classes.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type React from 'react'
import type { CardFaceData } from './types'
import type { Seat } from './PlayerStrip'
import { CardArt } from './CardArt'
import { CardFace, CardText } from './CardFace'
import { PlayerStrip } from './PlayerStrip'
import { LineUpGrid } from './LineUp'
import type { LineUpProps } from './LineUp'
import { BottomBar, PrimaryButton, WaitingButton } from './BottomBar'
import { DcFrame, RaysLayer, Shout, mo } from './Frame'
import { useDcNight } from './night'
import { color, font, night, radius, typeColor, typeLabel, typeTint } from './tokens'
import { PowerBurst, TypeMark } from './marks'
import { Flourish, SealMark, TransformReadyMark } from './jldMarks'
import { RollingNumber } from './motion/RollingNumber'
import { useSealsInFlight } from './motion/powerGate'
import { Cracks, FloatTag, Motes, Sfx, Shatter, Sigil, WhiteFlash } from './motion/pieces'
import { ms, prefersReduced } from './motion/timing'
export { SealMark }
import { viewH, viewW } from '../../design/simulate'
import { useMountCue } from './useMountCue'

// ── The chip row ────────────────────────────────────────────────────────────────────────────────────────────────

/** A score pile's count: yours leaves out the cards still flying to it. */
function useSealCount(count: number, mine: boolean) {
  const flying = useSealsInFlight()
  return mine ? Math.max(0, count - flying) : count
}

/** Your score pile: the seal medal with its count. Tap opens Your cards › Score pile. */
export function ScoreMedal({ count, onOpen, bare, anchor = 'scorePile', whose = 'Your' }: { count: number; onOpen: () => void
  /** the count alone (the LINE-UP line), no SEALED word */
  bare?: boolean
  /** the motion anchor: your score pile, or none for another player's */
  anchor?: string
  whose?: string }) {
  const shown = useSealCount(count, anchor === 'scorePile')
  return (
    <button data-sfx="sheetOpen" onClick={onOpen} data-dc={anchor || undefined} aria-label={whose + ' score pile: ' + count + ' Sealed'}
      style={{ flex: 'none', minHeight: 44, minWidth: 44, padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5, height: 34, padding: '0 10px 0 6px', borderRadius: 17, background: night.mysticDeep, border: '2.5px solid ' + night.mystic,
        boxShadow: '2px 2px 0 #000', color: color.white, whiteSpace: 'nowrap' }}>
        <SealMark size={20} />
        <span style={{ fontFamily: font.display, fontSize: 18, lineHeight: 1 }}>{shown}</span>
        {bare ? null : <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.06em', color: night.mysticSoft }}>SEALED</span>}
      </span>
    </button>
  )
}

export interface AbilityChipData { key: string; label: string; ready: boolean; paid?: boolean }

/** Your character's (or a Location's) ability you use: mystic USE while you can, dashed when you can't yet. */
export function AbilityChip({ a, onUse }: { a: AbilityChipData; onUse: (key: string) => void }) {
  const chip = useRef<HTMLSpanElement>(null)
  // by day (the Rework's Transform and Clear the Pack): ink on the newsprint, a gold USE like BUY
  const dark = useDcNight()
  const accent = dark ? night.mystic : color.ink
  const [paid, setPaid] = useState(0)
  const use = () => {
    const el = chip.current
    if (el && !(prefersReduced() || el.closest('[data-dc-reduced]'))) {
      el.animate([{ transform: 'scale(1)' }, { transform: 'scale(.92)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: ms(300), easing: 'cubic-bezier(.2,.9,.3,1.25)' })
      el.animate([{ boxShadow: '0 0 0 0 rgba(143,211,208,.9)' }, { boxShadow: '0 0 0 10px rgba(143,211,208,0)' }], { duration: ms(600), easing: 'cubic-bezier(.2,.8,.2,1)' })
    }
    if (a.paid) setPaid(x => x + 1)
    onUse(a.key)
  }
  return (
    <button data-sfx={a.ready ? 'press' : 'error'} data-dc={'ability:' + a.key} onClick={a.ready ? use : undefined} disabled={!a.ready} aria-label={a.label + (a.ready ? '' : ', not now')}
      style={{ flex: 'none', minHeight: 44, padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', cursor: a.ready ? 'pointer' : undefined, position: 'relative' }}>
      {paid ? <span key={paid} aria-hidden className="dc-anim dc-slam dc-ease-snap" style={{ position: 'absolute', right: -4, top: -2, zIndex: 3, background: color.card, color: color.stamp, border: '2px solid ' + color.stamp,
        fontFamily: font.display, fontSize: 12, letterSpacing: '.06em', padding: '1px 5px 0', transform: 'rotate(-8deg)', pointerEvents: 'none', ...mo({ '--d': '200ms', '--t': '520ms', '--k': 2 }) }}>PAID ×{paid}</span> : null}
      <span ref={chip} style={{ display: 'flex', alignItems: 'center', gap: 6, maxWidth: 230, minHeight: 34, padding: '2px 4px 2px 9px', borderRadius: 17, border: '2px ' + (a.ready ? 'solid' : 'dashed') + ' ' + accent,
        background: dark ? 'transparent' : color.card, color: dark ? color.card : color.ink, opacity: a.ready ? 1 : 0.65 }}>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11.5, lineHeight: 1.1, textAlign: 'left' }}>
          {a.paid ? <span style={{ display: 'block', fontSize: 9.5, letterSpacing: '.07em', color: night.mystic }}>PAY · ANY NUMBER OF TIMES</span> : null}
          {a.label}
        </span>
        <span style={{ flex: 'none', height: 26, padding: '0 9px', borderRadius: 13, background: a.ready ? (dark ? night.mystic : color.gold) : 'transparent', color: a.ready ? color.ink : accent,
          border: a.ready ? (dark ? 0 : '1.5px solid ' + color.ink) : '1.5px dashed ' + accent, display: 'flex', alignItems: 'center', fontFamily: font.display, fontSize: 14, letterSpacing: '.05em' }}>USE</span>
      </span>
    </button>
  )
}

/** A seal medal: its count, what it opens, whose; fill is its VP ÷ the biggest score pile's VP on the table (0–1). */
export interface MedalData { count: number; onOpen: () => void; label: string; fill?: number }

/** Round 3 §1: the medal's fill ring, an inner conic of mystic from 0 to --f (capped at 100%). */
export function MedalFill({ f }: { f: number }) {
  const turn = Math.max(0, Math.min(1, f))
  return (
    // full, it's a plain colour: a conic gradient that goes all the way round leaves a hairline where its ends meet, at the top
    <i aria-hidden data-dc="medalFill" style={{ position: 'absolute', inset: 0, borderRadius: '50%', pointerEvents: 'none', ['--f' as string]: turn,
      background: turn >= 1 ? 'rgba(143,211,208,.55)' : `conic-gradient(rgba(143,211,208,.55) 0 calc(var(--f) * 360deg), transparent calc(var(--f) * 360deg))` } as React.CSSProperties} />
  )
}

// ── The ritual circle (replaces the table band) ─────────────────────────────────────────────────────────────────

export interface CircleCard { key: string; card: CardFaceData; powerTag?: number; gone?: boolean
  /** where a gone card went, in words (Justice League Dark: Sealed; Blackest Night, War of Light: into the Crypt) */
  goneWord?: string }

/** Where played cards sit on the ring, by place (degrees, 0 = right, clockwise): first the design's three (upper left,
 *  lower left, upper right), then round the ring, keeping clear of the seal medal (lower right). */
const RING_AT = [-158, 152, -24, -112, 120, -66, 92, 180, -90, 60, -138, 136, -45, 168]
const RING_TILT = [-14, 8, 12, -6, 5, -10, 3, 9, -4, 7, -12, 6, 10, -8]

/**
 * README §2 "Ritual circle": full bleed, H 240, on the base set's dotted ink band (the user's call, #167); rings Ø 236 solid, Ø 196 dashed, Ø 130 glow; eight
 * nodes on R 118; the cards played this turn (58 × 86) on the ring; the Power in the middle; the seal medal on the edge;
 * a note line at the foot. Small (watching, and the hand on a short phone): H 150, R 66, cards 44 × 64, Power 58.
 * Keeps the table's motion anchors (table:<key> for each card, burst for the Power).
 */
export function RitualCircle({ cards, power, powerN = 0, small, note, medal, bought }: {
  cards: CircleCard[]; power: React.ReactNode; small: boolean; note?: string
  /** the Power as a number: the glow breathes faster at each tier (0–4, 5–9, 10+), and from 10 the dashed ring turns */
  powerN?: number
  /** the seal medal (your score pile, or the turn player's when watching); fill: this pile's VP ÷ the table's biggest */
  medal?: MedalData
  /** watching: what they just bought */
  bought?: CardFaceData | null
}) {
  // round 3 §1: one node lit per card played (up to 8); clean-up empties the table, so they all go out
  const lit = Math.min(8, cards.length)
  const sealCount = useSealCount(medal?.count ?? 0, medal?.label === 'yours')
  // drawn at 375 × 812 (320 high); a taller phone gets a bigger circle, everything in it scaled by k
  const k = small ? 1 : Math.max(1, Math.min(1.3, (viewH() * 0.4) / 320))
  const h = small ? 150 : Math.round(320 * k), R = small ? 66 : Math.round(138 * k), w = small ? 44 : Math.round(58 * k), ch = small ? 64 : Math.round(86 * k)
  // played cards sit on an ellipse that keeps them inside the band: the ring's width, the band's height
  const Ry = Math.min(R, (h - ch) / 2 - (small ? 4 : 8))
  const nodes = [0, 45, 90, 135, 180, 225, 270, 315]
  const ring = (d: number, style: React.CSSProperties, className?: string) => (
    <div aria-hidden className={className} style={{ position: 'absolute', left: '50%', top: '50%', width: d, height: d, borderRadius: '50%', transform: 'translate(-50%, -50%)', ...style }} />
  )
  // round 3 §5, AMBIENT: 4.2 s a breath at Power 0–4, 3.2 s at 5–9, 2.4 s at 10+, swelling more each tier
  const tier = powerN >= 10 ? 2 : powerN >= 5 ? 1 : 0
  return (
    // round 3 §1: no band of its own; the circle sits on the screen's ground
    <div data-dc="table" style={{ flex: 'none', position: 'relative', height: h, margin: '0 -12px', overflow: 'hidden' }}>
      {ring(2 * R, { border: '1.5px solid rgba(143,211,208,.35)' })}
      {ring(2 * R - (small ? 24 : 40), { border: '1.5px dashed rgba(143,211,208,.5)' }, tier === 2 ? 'dc-ring-turn' : undefined)}
      {tier === 2 ? (
        <div aria-hidden className="dc-orbit" style={{ position: 'absolute', left: '50%', top: '50%', width: 2 * R, height: 2 * R, pointerEvents: 'none' }}>
          <i style={{ position: 'absolute', left: '50%', top: -4, width: 8, height: 8, marginLeft: -4, borderRadius: '50%', background: '#fff', boxShadow: '0 0 8px 3px rgba(143,211,208,.9)' }} />
        </div>
      ) : null}
      {ring(small ? 80 : Math.round(130 * k), { background: 'radial-gradient(circle, rgba(143,211,208,' + [0.18, 0.26, 0.36][tier] + '), transparent 70%)',
        ['--d' as string]: [4200, 3200, 2400][tier] + 'ms', ['--kb' as string]: [1.08, 1.14, 1.22][tier] }, 'dc-breathe')}
      {nodes.map((a, i) => (
        <i key={a} aria-hidden data-dc={'node:' + i} style={{ position: 'absolute', width: 8, height: 8, boxSizing: 'border-box', borderRadius: '50%', border: '1.5px solid ' + night.mystic,
          background: i < lit ? night.mystic : color.ink, boxShadow: i < lit ? '0 0 6px 1px rgba(143,211,208,.8)' : 'none', transition: 'background .2s, box-shadow .2s',
          left: `calc(50% + ${Math.round(Math.cos(a * Math.PI / 180) * R) - 4}px)`, top: h / 2 + Math.round(Math.sin(a * Math.PI / 180) * R) - 4 }} />
      ))}
      {/* Full width with the text centred (a box shrunk to the number moved sideways as the digits rolled). The motion
          layer's pop animates the transform of the burst element, so the centring transform is on a wrapper: on the same
          element the pop replaced it and the number jumped off-centre while it played. */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', transform: 'translateY(-54%)', zIndex: 1, pointerEvents: 'none' }}>
        <div data-dc="burst" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Shout size={small ? 58 : Math.round(84 * k)} style={{ WebkitTextStroke: '2px ' + color.ink, textShadow: '4px 4px 0 ' + color.ink, textAlign: 'center' }}>{power}</Shout>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.1em', color: night.mystic, marginTop: -2 }}>POWER</div>
        </div>
      </div>
      {cards.map((c, i) => {
        const lap = Math.floor(i / RING_AT.length)
        const a = (RING_AT[i % RING_AT.length] + lap * 11) * Math.PI / 180
        return (
          // the motion layer flies it in (data-dc table:<key>) and squashes the inner div when it lands
          <div key={c.key} data-dc={'table:' + c.key} style={{ position: 'absolute', zIndex: 2 + i,
            left: `calc(50% + ${Math.round(Math.cos(a) * R - w / 2)}px)`, top: Math.round(h / 2 + Math.sin(a) * Ry - ch / 2),
            transform: `rotate(${RING_TILT[i % RING_TILT.length]}deg)` }}>
            {c.gone
              ? <div aria-label={c.card.name + ', ' + (c.goneWord ?? 'Sealed') + ' from here'} style={{ width: w, height: ch, boxSizing: 'border-box', border: '2px dashed rgba(143,211,208,.6)', borderRadius: 4 }} />
              : <div><CardFace card={c.card} variant="mini" powerTag={c.powerTag} style={{ width: w, height: ch }} /></div>}
          </div>
        )
      })}
      {cards.length === 0 && !note ? (
        <div style={{ position: 'absolute', left: 12, right: 12, bottom: 4, textAlign: 'center', fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.mutedOnInk }}>Tap a card to play it</div>
      ) : null}
      {bought ? (
        <div style={{ position: 'absolute', left: 8, top: 6, zIndex: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.06em', color: color.mutedOnInk }}>JUST BOUGHT</div>
          <CardFace card={bought} variant="mini" anchor="justBought" style={{ width: 44, height: 64 }} />
        </div>
      ) : null}
      {medal ? (
        <button data-sfx="sheetOpen" onClick={medal.onOpen} data-dc={medal.label === 'yours' ? 'scorePile' : undefined} aria-label={'Score pile: ' + medal.count + ' Sealed'}
          style={{ position: 'absolute', zIndex: 30, left: `calc(50% + ${small ? 62 : Math.round(112 * k)}px)`, top: small ? 78 : h / 2 + Math.round(24 * k), width: small ? 48 : Math.round(64 * k), height: small ? 48 : Math.round(64 * k), padding: 0,
            borderRadius: '50%', background: night.mysticDeep, border: '2.5px solid ' + night.mystic, boxShadow: '3px 3px 0 #000', color: color.white, cursor: 'pointer',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {/* the fill ring: how this score pile's VP stands against the table's biggest */}
          <MedalFill f={medal.fill ?? 0} />
          {/* a highlight runs round the rim every 6 s */}
          <i aria-hidden className="dc-shine" style={{ position: 'absolute', inset: 0, borderRadius: '50%', pointerEvents: 'none',
            background: 'conic-gradient(from 0deg, transparent 0 80%, rgba(255,255,255,.55) 88%, transparent 96%)' }} />
          <span style={{ position: 'relative', display: 'flex' }}><SealMark size={small ? 16 : Math.round(22 * k)} /></span>
          <span style={{ position: 'relative', fontFamily: font.display, fontSize: small ? 14 : Math.round(17 * k), lineHeight: 1, marginTop: 2 }}><RollingNumber value={sealCount} /></span>
        </button>
      ) : null}
      {note ? (
        <div style={{ position: 'absolute', left: 12, right: 12, bottom: 2, zIndex: 25, textAlign: 'center', fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.mutedOnInk,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{note}</div>
      ) : null}
    </div>
  )
}

// ── 03 · Your hand: a row you swipe ─────────────────────────────────────────────────────────────────────────────

/** One line, always (README §1): from the drawn size down to 12, then an ellipsis. Bangers is about .45em a letter. */
const fitName = (name: string, width: number, max = 19) => Math.max(12, Math.min(max, Math.floor(width / (0.45 * name.length))))

/** A card in the hand (README §2 "Hand card"): 156 wide, the picture full width with the cost on its corner, the name
 *  on one line, the blue banner, the text, and a foot line or strip (TRANSFORM READY, a Weakness to return). */
export function HandCardJ({ card, onPress, short, anchor, glow, width = 166, fill, picture }: { card: CardFaceData; onPress?: () => void; short: boolean; anchor: string; glow?: boolean; width?: number
  /** the picture's share of the card's height (47% in the hand) */
  picture?: string
  /** in the hand row: as tall as the row, as wide as that height makes it (a taller phone, a bigger card) */
  fill?: boolean }) {
  const tf = !!card.transformed
  const ink = tf ? color.card : color.ink
  const edge = tf ? night.mystic : color.ink
  return (
    <div role={onPress ? 'button' : undefined} {...(onPress ? { 'data-sfx': 'cardOpen' } : {})} data-dc={anchor || undefined} onClick={onPress} aria-label={card.name + '. ' + card.text}
      className={glow ? 'dc-anim dc-slam dc-ease-snap' : undefined}
      style={{ ...(glow ? mo({ '--d': '320ms', '--k': 1.25, '--ra': '4deg', '--rb': '0deg' }) : {}), flex: 'none', ...(fill ? { height: '100%', aspectRatio: '166 / 186', minWidth: width, ...(short ? { maxWidth: 190 } : {}) } : { width, height: '100%' }), scrollSnapAlign: 'start', background: tf ? night.tfCard : typeTint[card.type], color: ink, border: '2px solid ' + edge, borderRadius: 6,
        boxShadow: glow ? '0 0 0 3px ' + night.mystic + ', 0 0 26px rgba(143,211,208,.7)' : tf ? '0 0 0 2px ' + color.ink + ', 3px 3px 0 2px #000' : '3px 3px 0 #000', display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative', cursor: onPress ? 'pointer' : undefined }}>
      {/* round 3 §1: the picture is 47% of the card's height (a little less on a short phone, for the text) */}
      <div style={{ flex: 'none', height: picture ?? (short ? 'max(76px, 36%)' : '47%'), position: 'relative', borderBottom: '2px solid ' + edge }}>
        <CardArt cardId={card.id} type={card.type} iconSize={short ? 58 : 76} dot={4} fit style={{ position: 'absolute', inset: 0 }} />
        <span style={{ position: 'absolute', left: 0, top: 0, minWidth: 26, height: 26, padding: '0 4px', boxSizing: 'border-box', background: tf ? night.mysticDeep : color.white,
          color: tf ? color.white : color.ink, border: 'solid ' + edge, borderWidth: '0 2px 2px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 18 }}>{card.cost}</span>
      </div>
      <div style={{ flex: 'none', padding: '6px 8px 2px', fontFamily: font.display, fontSize: fitName(card.name, width - 16), lineHeight: 1, letterSpacing: '.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.name}</div>
      {card.banner ? (
        <div style={{ flex: 'none', margin: '0 8px 4px', display: 'flex', gap: 5, alignItems: 'center', background: night.mysticDeep, color: color.white, border: '1.5px solid ' + color.ink, borderRadius: 3,
          padding: '3px 6px', fontFamily: font.body, fontWeight: 700, fontSize: 11.5, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden' }}><SealMark size={12} />On Seal</div>
      ) : null}
      <p style={{ margin: 0, padding: '0 8px', flex: '1 1 0', minHeight: 0, overflow: 'hidden', fontFamily: font.body, fontWeight: 700, fontSize: 13, lineHeight: 1.2 }}><CardText text={card.text} gap="0.4em" /></p>
      {card.foot ? (
        <div style={{ flex: 'none', height: 23, display: 'flex', alignItems: 'center', gap: 5, padding: '1px 7px 0', borderTop: '2px solid ' + color.ink,
          background: card.foot.tone === 'mystic' ? night.mysticDeep : color.muted, color: card.foot.tone === 'mystic' ? color.white : color.card,
          fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden' }}>{card.foot.tone === 'mystic' ? <TransformReadyMark size={13} /> : null}{card.foot.text}</div>
      ) : (
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 4, padding: '5px 8px 7px', fontFamily: font.body, fontWeight: 600, fontSize: 11.5, lineHeight: 1,
          color: tf ? night.mystic : color.muted, whiteSpace: 'nowrap', overflow: 'hidden' }}>
          {tf ? <Flourish size={11} /> : <TypeMark type={card.type} size={12} />}{tf ? 'Transformed · ' : ''}{typeLabel[card.type] || 'No type'} · {card.vp} VP
        </div>
      )}
    </div>
  )
}

/** README §3 "Your hand": the cards in a row you swipe (gap 8), with page dots. No fade at the right edge (the user's call, #224). */
export function HandRow({ cards, onCard, short, gap, glow, scroll }: {
  cards: { key: string; card: CardFaceData }[]; onCard: (key: string) => void; short: boolean
  /** how far it's swiped, kept while the row is off screen (back from reading a card, you're where you were) */
  scroll?: React.MutableRefObject<number>
  /** a card was just Sealed from the hand: a dashed gap where it was (README 06), for as long as the toast */
  gap?: boolean
  /** a card just Transformed into the hand: it pops in with a glow */
  glow?: string
}) {
  const [page, setPage] = useState(0)
  // a dot per card; the lit one follows the swipe, from the first card to the last
  const dots = cards.length
  const row = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (row.current && scroll?.current) row.current.scrollLeft = scroll.current }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    if (scroll) scroll.current = el.scrollLeft
    const max = el.scrollWidth - el.clientWidth
    setPage(max > 0 ? Math.round((el.scrollLeft / max) * (dots - 1)) : 0)
  }
  return (
    <>
      {/* on a short phone every word on the card matters more than its shape: the row takes the height there is */}
      <div ref={row} onScroll={onScroll} style={{ flex: '1 1 0', minHeight: 0, ...(short ? {} : { maxHeight: Math.round(viewH() * 0.3) }), display: 'flex', gap: 8, margin: '0 -12px 0 0', paddingRight: 40, paddingBottom: 4, overflowX: 'auto', overflowY: 'hidden',
        scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none' }}>
        {gap ? <div aria-label="Sealed from your hand" style={{ flex: 'none', minWidth: 166, aspectRatio: '166 / 186', height: '100%', boxSizing: 'border-box', border: '2px dashed rgba(143,211,208,.6)', borderRadius: 6 }} /> : null}
        {cards.map(c => <HandCardJ key={c.key} card={c.card} anchor={'hand:' + c.key} short={short} glow={glow === c.key} fill onPress={() => onCard(c.key)} />)}
      </div>
      {dots > 1 ? (
        <div aria-hidden style={{ flex: 'none', display: 'flex', gap: 5, justifyContent: 'center', marginTop: -4 }}>
          {Array.from({ length: dots }, (_, i) => <i key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: i === Math.min(page, dots - 1) ? color.card : color.muted, display: 'block' }} />)}
        </div>
      ) : null}
    </>
  )
}

/** Round 3 §1: a tiny pile, 16 × 22 (a card back, or a card's picture), border 1.5 card colour, shadow 2px. An anchor
 *  for the motion layer (deck, discard, mainDeck, weakness). */
export function TinyPile({ anchor, back, face, empty, tone }: { anchor?: string; back?: boolean; face?: CardFaceData; empty?: boolean; tone?: string }) {
  return (
    <i aria-hidden data-dc={anchor} style={{ position: 'relative', display: 'inline-block', flex: 'none', width: 16, height: 22, boxSizing: 'border-box', borderRadius: 2, overflow: 'hidden',
      border: '1.5px ' + (empty ? 'dashed' : 'solid') + ' ' + color.card, boxShadow: empty ? 'none' : '2px 2px 0 #000', verticalAlign: 'middle',
      background: empty ? 'transparent' : tone ?? (back || !face ? 'repeating-conic-gradient(#2b2119 0 8deg, #3d3127 8deg 16deg)' : color.ink) }}>
      {!empty && face && !back ? <CardArt cardId={face.id} type={face.type} iconSize={12} fit style={{ position: 'absolute', inset: 0 }} /> : null}
    </i>
  )
}

/** Round 3 §2, §3: the LINE-UP line, 34 high: LINE-UP · n (Bangers) and an n SURGED tag, then the screen's own icons. */
export function LineUpLine({ count, surged, size = 18, short, children }: { count: number; surged?: number; size?: number
  /** the surge tag as the number alone (watching, where the icons need the room) */
  short?: boolean; children?: React.ReactNode }) {
  return (
    <div style={{ flex: 'none', height: 34, display: 'flex', alignItems: 'center', gap: 8 }}>
      <b data-dc="lineUpCount" style={{ fontFamily: font.display, fontWeight: 400, fontSize: size, letterSpacing: '.05em', whiteSpace: 'nowrap' }}>LINE-UP · <RollingNumber value={count} /></b>
      {surged ? <span style={{ flex: 'none', background: night.mysticDeep, color: color.white, padding: '2px 5px 1px', borderRadius: 3, fontFamily: font.body, fontWeight: 700, fontSize: 9.5, lineHeight: 1, letterSpacing: '.07em', whiteSpace: 'nowrap' }}>{short ? surged : surged + ' SURGED'}</span> : null}
      <span style={{ marginLeft: 'auto' }} />
      {children}
    </div>
  )
}

/** A tiny pile with its count beside it (Bangers 15), for the LINE-UP line. */
export function CountedPile({ anchor, count, back, tone, label }: { anchor: string; count: number; back?: boolean; tone?: string; label: string }) {
  return (
    <span aria-label={label + ': ' + count} style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
      <TinyPile anchor={anchor} back={back} tone={tone} />
      <em style={{ fontFamily: font.display, fontStyle: 'normal', fontSize: 15, color: color.card }}><RollingNumber value={count} /></em>
    </span>
  )
}

// ── 03 · The rack: the stacks row ───────────────────────────────────────────────────────────────────────────────

/** A pile: two backs behind a face, and a count pill below (README §2 "Stacks row"). */
function Pile({ face, count, zone }: { face?: CardFaceData; count: string; zone?: number }) {
  const back: React.CSSProperties = { position: 'absolute', inset: 0, borderRadius: 4, border: '2px solid ' + color.ink, background: '#1d1611', display: 'block' }
  return (
    <div style={{ position: 'relative', width: 52, height: 70, flex: 'none' }}>
      <i style={{ ...back, transform: 'translate(5px,-3px)' }} />
      <i style={{ ...back, transform: 'translate(2.5px,-1.5px)' }} />
      {zone !== undefined ? (
        <div style={{ position: 'absolute', inset: 0, borderRadius: 4, border: '2px solid ' + night.mystic, background: night.tfCard, color: night.mystic, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 2, boxShadow: '2px 2px 0 #000' }}>
          <Flourish size={13} /><span style={{ fontFamily: font.display, fontSize: 13 }}>{zone}</span>
        </div>
      ) : face ? (
        <div style={{ position: 'absolute', inset: 0, borderRadius: 4, border: '2px solid ' + color.ink, background: color.card, color: color.ink, display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '2px 2px 0 #000' }}>
          <div style={{ flex: 'none', height: 18, borderBottom: '2px solid ' + color.ink, background: color.white, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 14 }}>{face.cost}</div>
          <CardArt cardId={face.id} type={face.type} iconSize={30} dot={3} style={{ flex: 1, minHeight: 0 }} />
        </div>
      ) : (
        <div style={{ ...back, boxShadow: '2px 2px 0 #000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><SealMark size={20} tone={night.mystic} /></div>
      )}
      <span style={{ position: 'absolute', left: '50%', bottom: -8, transform: 'translateX(-50%)', background: color.ink, color: color.card, border: '1.5px solid ' + color.card, borderRadius: 9,
        padding: '1px 6px 0', fontFamily: font.display, fontSize: 13, whiteSpace: 'nowrap', zIndex: 2 }}>{count}</span>
    </div>
  )
}

/** The Super-Villain ring: the picture in a disc, four level pips on the upper rim (lit mystic), the cost box. */
function NemesisRing({ card, faceDown, cost, affordable }: { card?: CardFaceData; faceDown: boolean; cost: number | string; affordable: boolean }) {
  const level = card?.level ?? 0
  return (
    <div style={{ position: 'relative', width: 70, height: 70, flex: 'none' }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '1.5px solid rgba(143,211,208,.55)' }} />
      <div style={{ position: 'absolute', inset: 7, borderRadius: '50%', overflow: 'hidden', border: '2px solid ' + color.card, background: color.ink }}>
        {card && !faceDown ? <CardArt cardId={card.id} type="villain" iconSize={40} dot={3} fit style={{ position: 'absolute', inset: 0 }} />
          : <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 26, color: color.gold }}>?</div>}
      </div>
      {[1, 2, 3, 4].map(i => {
        const a = (-90 + (i - 2.5) * 34) * Math.PI / 180
        return <i key={i} style={{ position: 'absolute', width: 10, height: 10, borderRadius: '50%', border: '1.5px solid ' + night.mystic, background: i <= level && !faceDown ? night.mystic : night.ground,
          left: 35 + Math.cos(a) * 35, top: 35 + Math.sin(a) * 35, margin: '-5px 0 0 -5px', boxSizing: 'border-box' }} />
      })}
      <span style={{ position: 'absolute', right: -6, bottom: -2, minWidth: 24, height: 24, background: affordable ? color.gold : color.white, color: color.ink, border: '2px solid ' + color.ink,
        borderRadius: 4, fontFamily: font.display, fontSize: 17, display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>{faceDown ? '?' : cost}</span>
    </div>
  )
}

/** README §2 "Stacks row": H 104, four equal tiles: the Super-Villain, Mystic Ritual, the Transformation Zone (LOOK),
 *  the main deck. Tapping the Super-Villain or Mystic Ritual reads it in full (DEFEAT / BUY are there). */
export function StacksRow(p: {
  sv: { card?: CardFaceData; faceDown: boolean; cost: number | string; count: number; affordable: boolean } | null
  ritual: { face: CardFaceData; count: number; affordable: boolean } | null
  zone: number
  /** Power to spend: the gold star, as in the base set */
  power: number
  onOpen: (what: 'superVillain' | 'kick' | 'zone') => void
}) {
  const label = (name: string, line: string) => (
    <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 10.5, lineHeight: 1.15, color: color.mutedOnInk, textAlign: 'center', whiteSpace: 'nowrap', marginTop: 6, maxWidth: '100%', minHeight: 26, flex: 'none', overflow: 'hidden', textOverflow: 'ellipsis' }}>
      <b style={{ color: color.card, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase' }}>{name}</b><br />{line}
    </span>
  )
  // a stack you can't afford is greyed out (still tappable, to read)
  const tile = (key: string, body: React.ReactNode, onPress?: () => void, aria?: string, dim = false) => (
    <div key={key} data-dc={key} role={onPress ? 'button' : undefined} {...(onPress ? { 'data-sfx': 'cardOpen' } : {})} aria-label={aria} onClick={onPress}
      style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, paddingTop: 2, cursor: onPress ? 'pointer' : undefined,
        ...(dim ? { opacity: 0.45, filter: 'grayscale(.85)' } : {}) }}>{body}</div>
  )
  return (
    <div style={{ flex: 'none', display: 'flex', gap: 6, height: 104 }}>
      {p.sv ? tile('superVillain', <>
        <NemesisRing card={p.sv.card} faceDown={p.sv.faceDown} cost={p.sv.cost} affordable={p.sv.affordable} />
        {label(p.sv.faceDown || !p.sv.card ? 'Next villain' : p.sv.card.name, p.sv.faceDown || !p.sv.card ? `Face down · ${p.sv.count} left` : `Level ${p.sv.card.level ?? '?'} of 4`)}
      </>, p.sv.card && !p.sv.faceDown ? () => p.onOpen('superVillain') : undefined, 'The Super-Villain', !p.sv.affordable)
        : tile('superVillain', label('No villains', 'left'))}
      {p.ritual ? tile('kick', <><Pile face={p.ritual.face} count={'×' + p.ritual.count} />{label('Ritual', `${p.ritual.face.cost} · +2, Surge`)}</>, () => p.onOpen('kick'), 'Mystic Ritual', !p.ritual.affordable)
        : tile('kick', <><div style={{ width: 52, height: 70, border: '2px dashed rgba(143,211,208,.55)', borderRadius: 4 }} />{label('Ritual', 'None left')}</>)}
      {tile('zone', <><Pile count="LOOK" zone={p.zone} />{label('Transform', 'Look only')}</>, () => p.onOpen('zone'), 'The Transformation Zone: look')}
      <div data-dc="burst" style={{ flex: '1 1 0', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <PowerBurst value={p.power} label="TO SPEND" size={92} rollDelay={120} />
      </div>
    </div>
  )
}

/** The rack's bar: ← Hand, the Power pill (mystic border, gold number), END TURN. */
export function PowerPill({ children }: { children: React.ReactNode }) {
  return (
    <div data-dc="burst" style={{ flex: 'none', width: 76, height: 52, boxSizing: 'border-box', border: '2.5px solid ' + night.mystic, borderRadius: 6, display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: 1 }}>
      <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 26, lineHeight: 1, color: color.gold }}>{children}</b>
      <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.08em', color: night.mystic }}>POWER</span>
    </div>
  )
}

// ── 07 · Your score pile, read in full ──────────────────────────────────────────────────────────────────────────

export interface SealedRow { key: string; card: CardFaceData; how: string }

/** README 07 "Score pile": the score ring (a segment per card type in its colour, Super-Villains as Villains) with the
 *  count, the VP and the number of types beside it with a legend, the line, then a row per card (cost, mark, name over
 *  how it got here, VP). Empty: a dashed circle, "Nothing Sealed yet". */
export function ScorePileBody({ rows, vp, onCard }: { rows: SealedRow[]; vp: number; onCard: (key: string) => void }) {
  const kinds = new Map<CardFaceData['type'], number>()
  for (const r of rows) { const t = r.card.superVillain ? 'villain' : r.card.type; kinds.set(t, (kinds.get(t) ?? 0) + 1) }
  const types = [...kinds.keys()].filter(t => t !== 'none' && t !== 'weakness').length
  let at = 0
  const stops = [...kinds.entries()].map(([t, n]) => { const a = at; at += (n / Math.max(1, rows.length)) * 360; return `${typeColor[t]} ${a}deg ${at}deg` })
  return (
    <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 14, minHeight: 86 }}>
        {rows.length ? (
          <div aria-hidden style={{ position: 'relative', width: 86, height: 86, flex: 'none', borderRadius: '50%', background: `conic-gradient(${stops.join(', ')})`, border: '2px solid ' + color.ink }}>
            <div style={{ position: 'absolute', inset: 13, borderRadius: '50%', background: color.card, border: '2px solid ' + color.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontFamily: font.display, fontSize: 22, lineHeight: 1, color: color.ink }}>{rows.length}</span>
              <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 8.5, letterSpacing: '.08em', color: color.muted }}>SEALED</span>
            </div>
          </div>
        ) : (
          <div style={{ width: 86, height: 86, flex: 'none', borderRadius: '50%', border: '2px dashed ' + color.mutedOnInk, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
            fontFamily: font.body, fontWeight: 700, fontSize: 11, lineHeight: 1.15, color: color.mutedOnInk, padding: 8, boxSizing: 'border-box' }}>Nothing Sealed yet</div>
        )}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontFamily: font.display, fontSize: 30, lineHeight: 1, color: color.card }}>{vp} VP</span>
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, letterSpacing: '.08em', color: color.mutedOnInk }}>{types} TYPE{types === 1 ? '' : 'S'}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px 10px' }}>
            {[...kinds.entries()].map(([t, n]) => (
              <span key={t} style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.card }}>
                <i style={{ width: 10, height: 10, borderRadius: 2, background: typeColor[t], border: '1.5px solid ' + color.card, display: 'block' }} />{(typeLabel[t] || 'No type')} {n}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.3, color: color.mutedOnInk }}>
        Out of your deck for good. Counts at the end. Super-Villains count as Villains.
      </div>
      <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 6 }}>
        {rows.map(r => (
          <button key={r.key} data-sfx="cardOpen" onClick={() => onCard(r.key)} aria-label={r.card.name + ', ' + r.how}
            style={{ flex: 'none', minHeight: 46, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px 0 0', textAlign: 'left', cursor: 'pointer',
              background: r.card.transformed ? night.tfCard : typeTint[r.card.type], color: r.card.transformed ? color.card : color.ink,
              border: '2px solid ' + (r.card.transformed ? night.mystic : color.ink), borderRadius: radius.tile, overflow: 'hidden' }}>
            <span style={{ width: 28, alignSelf: 'stretch', flex: 'none', background: color.white, color: color.ink, borderRight: '2px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 17 }}>{r.card.cost}</span>
            <TypeMark type={r.card.type} size={16} />
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <span style={{ fontFamily: font.display, fontSize: 17, lineHeight: 1, letterSpacing: '.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.card.name}</span>
              <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 11.5, lineHeight: 1.1, opacity: 0.85 }}>{r.how}</span>
            </span>
            <span style={{ flex: 'none', fontFamily: font.display, fontSize: 17 }}>{r.card.vp} VP</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// ── 07 · The Transformation Zone ────────────────────────────────────────────────────────────────────────────────

export interface ZoneRow { key: string; card: CardFaceData; from: string; where: string }

/** README 07 "Transformation Zone": a night sheet on the black text box's ground with a mystic rule along its top; the
 *  title with the flourish, the intro, then a row per Transformed card: cost, mark, name over "from [base]", and where
 *  it is ("1 left", "You have it", "Sam has it"). No price, no BUY: tap a row to read it. */
export function ZoneSheet({ seats, rows, onCard, onClose }: { seats: Seat[]; rows: ZoneRow[]; onCard: (key: string) => void; onClose: () => void }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 43 }}>
      <DcFrame>
        <PlayerStrip seats={seats} />
        <div role="dialog" aria-label="The Transformation Zone" style={{ flex: '1 1 0', minHeight: 0, margin: '0 -12px', background: night.tfBox, borderTop: '2px solid ' + night.mystic,
          borderRadius: '18px 18px 0 0', padding: '12px 12px 0', display: 'flex', flexDirection: 'column', gap: 10, color: color.card }}>
          <div aria-hidden style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, background: 'rgba(143,211,208,.5)' }} />
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, minHeight: 44 }}>
            <Flourish size={16} />
            <div style={{ flex: 1, fontFamily: font.display, fontSize: 24, letterSpacing: '.04em', lineHeight: 1, color: night.mystic }}>TRANSFORMATION ZONE</div>
            <button data-sfx="sheetClose" onClick={onClose} style={{ minHeight: 44, padding: '0 6px', background: 'transparent', border: 0, color: color.card, fontFamily: font.body, fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>Close ✕</button>
          </div>
          <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.3, color: color.mutedOnInk }}>
            Shared, open to everyone, not for sale. A card comes out only when its other side Transforms.
          </div>
          <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 12 }}>
            {rows.map(r => (
              <button key={r.key} data-sfx="cardOpen" onClick={() => onCard(r.key)} aria-label={r.card.name + ', ' + r.where}
                style={{ flex: 'none', minHeight: 46, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px 0 0', textAlign: 'left', cursor: 'pointer',
                  background: night.tfCard, color: color.card, border: '2px solid ' + night.mystic, borderRadius: radius.tile, overflow: 'hidden' }}>
                <span style={{ width: 32, alignSelf: 'stretch', flex: 'none', background: night.mysticDeep, color: color.white, borderRight: '2px solid ' + night.mystic, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 19 }}>{r.card.cost}</span>
                <TypeMark type={r.card.type} size={16} />
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <span style={{ fontFamily: font.display, fontSize: 17, lineHeight: 1, letterSpacing: '.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.card.name}</span>
                  <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 11.5, lineHeight: 1.1, color: night.mystic, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>from {r.from}</span>
                </span>
                <span style={{ flex: 'none', maxWidth: 120, textAlign: 'right', fontFamily: font.body, fontWeight: 700, fontSize: 12, lineHeight: 1.15, color: color.mutedOnInk }}>{r.where}</span>
              </button>
            ))}
          </div>
        </div>
      </DcFrame>
    </div>
  )
}

// ── 02 · Characters dealt ───────────────────────────────────────────────────────────────────────────────────────

export interface CharacterChoice { id: string; name: string; text: string; paid?: string }

/** Two characters: tap one to keep it (a gold ring and a tick), then KEEP. After that, who's still choosing. */
export function CharactersView(p: {
  seats: Seat[]; choices: CharacterChoice[]; selected: string | null; onSelect: (id: string) => void; onKeep: () => void
  /** you've kept one: the names of those still choosing */
  waitingFor?: string[]; status: string
}) {
  const short = viewH() < 740
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 49, overflow: 'hidden', background: night.ground }}>
      <RaysLayer a={night.ground} b="#173b3f" spin={false} />
      <DcFrame on="none" style={{ color: color.card }}>
        <PlayerStrip seats={p.seats} />
        <div style={{ flex: 'none' }}>
          <Shout size={short ? 24 : 28} className="dc-anim dc-slam dc-ease-snap" style={mo({ '--d': '240ms', '--t': '200ms' })}>DEALT TWO · KEEP ONE</Shout>
          <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.25, color: color.mutedOnInk, marginTop: 4 }}>
            {p.waitingFor ? 'Kept. The other went back.' : 'Tap a character to choose it. The other goes back in the box.'}
          </div>
        </div>
        {/* the two stacked, each a wide card: the picture on the left at the card's full height, the words beside it */}
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'grid', gridTemplateRows: '1fr 1fr', gap: 12, alignItems: 'stretch' }}>
          {p.choices.map((c, i) => {
            const on = p.selected === c.id
            const gone = !!p.waitingFor && !on
            return (
              <button key={c.id} data-dc={'char:' + c.id} data-sfx={on ? 'unselect' : 'select'} onClick={p.waitingFor ? undefined : () => p.onSelect(c.id)} aria-pressed={on} aria-label={c.name + '. ' + c.text}
                className="dc-anim dc-rise dc-ease-out"
                style={{ position: 'relative', minHeight: 0, maxHeight: 300, alignSelf: 'center', height: '100%', display: 'flex', flexDirection: 'row', padding: 0, textAlign: 'left', background: color.card, color: color.ink,
                  border: (on ? 3.5 : 2.5) + 'px solid ' + (on ? color.gold : color.ink), borderRadius: radius.cover, boxShadow: on ? '0 0 0 3px ' + color.ink + ', 4px 4px 0 #000' : '4px 4px 0 #000',
                  overflow: 'hidden', opacity: gone ? 0.35 : 1, cursor: p.waitingFor ? undefined : 'pointer', ...mo({ '--d': '240ms', '--t': `${300 + 100 * i}ms` }) }}>
                <CardArt cardId={c.id} type="hero" iconSize={90} dot={5} fit style={{ flex: 'none', width: '42%', height: '100%', borderRight: '2.5px solid ' + color.ink }} />
                <div style={{ flex: 1, minWidth: 0, padding: short ? '7px 9px' : '10px 11px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: short ? 4 : 6, overflowY: 'auto' }}>
                  <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.08em', color: color.muted }}>CHARACTER</div>
                  <div style={{ fontFamily: font.display, fontSize: short ? 24 : 28, lineHeight: 0.95, letterSpacing: '.03em', paddingRight: on ? 26 : 0 }}>{c.name.toUpperCase()}</div>
                  {c.paid ? (
                    <div style={{ border: '2px solid ' + night.mysticDeep, background: '#e3efec', borderRadius: 4, padding: '3px 5px' }}>
                      <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.07em', color: night.mysticDeep }}>PAY · ANY NUMBER OF TIMES</div>
                      <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.2 }}>{c.paid}</div>
                    </div>
                  ) : null}
                  <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: short ? 13 : 14, lineHeight: 1.25 }}>{c.text}</div>
                </div>
                {on ? <div aria-hidden style={{ color: color.ink, position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: '50%', background: color.gold, border: '2px solid ' + color.ink,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 15 }}>✓</div> : null}
              </button>
            )
          })}
        </div>
        <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.2, color: color.mutedOnInk }}>{p.status}</div>
        <BottomBar>
          {p.waitingFor ? <WaitingButton>{p.waitingFor.length ? 'WAITING FOR ' + p.waitingFor.length : 'STARTING…'}</WaitingButton>
            : p.selected ? <PrimaryButton sfx="confirm" anchor="keep" onPress={p.onKeep}>KEEP {(p.choices.find(c => c.id === p.selected)?.name ?? '').toUpperCase()}</PrimaryButton>
            : <WaitingButton>PICK ONE</WaitingButton>}
        </BottomBar>
      </DcFrame>
    </div>
  )
}

// ── 05 · Transforming / Reverting ───────────────────────────────────────────────────────────────────────────────

/** The moment, over the hand: the old card dims and drops into your score pile; the new one rises, with its glow
 *  (Transform) or plain (Revert). Waits for the button. Reduced motion: motion-dc.css drops the travel. */
export function TransformView(p: { kind: 'transform' | 'revert'; from: CardFaceData; to: CardFaceData | null; captions: string[]; action: string; onDone: () => void
  /** your score pile's count, under the seal mark */
  sealed?: number
  /** the Rework: no score pile, so no seal medal */
  medal?: false }) {
  const tf = p.kind === 'transform'
  useMountCue(p.kind, { fade: 0.5 })
  const short = viewH() < 740
  // round 3 §5: the medal's count rolls as the old card goes in (Transform 7 → 8 at +1500); a Revert takes the card in
  // (7 → 8 at +1180) and lets the base card out again (→ 7 at +1250)
  const [count, setCount] = useState(p.sealed === undefined ? 0 : tf ? p.sealed - 1 : p.sealed)
  useEffect(() => {
    if (p.sealed === undefined) return
    const n = p.sealed
    // a Revert: Shazam! goes in (+1), then Billy comes out of the pile (−1) as he rises past it
    const ts = tf ? [window.setTimeout(() => setCount(n), ms(1500))] : [window.setTimeout(() => setCount(n + 1), ms(1180)), window.setTimeout(() => setCount(n), ms(1750))]
    return () => ts.forEach(clearTimeout)
    // once, when the takeover opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const tall = viewH() > 860
  const cw = short ? 96 : tall ? 136 : 116, chh = short ? 150 : tall ? 210 : 180
  return (
    <div role="alertdialog" data-dc="page" aria-label={(tf ? 'Transform: ' : 'Revert: ') + p.from.name} style={{ position: 'fixed', inset: 0, zIndex: 47, overflow: 'hidden', background: night.ground }}>
      <div className="dc-anim dc-fade-in" style={{ position: 'absolute', inset: 0, ...mo({ '--d': '200ms' }) }}>
        <div className="dc-anim dc-spin dc-ease-linear" style={{ position: 'absolute', inset: 0, ...mo({ '--d': '900ms', '--t': '200ms', '--rot': '30deg' }) }}>
          <RaysLayer a={night.ground} b={tf ? '#173b3f' : '#3d3127'} spin={false} />
        </div>
      </div>
      <DcFrame on="none" style={{ color: color.card }}>
        <div style={{ flex: 'none', textAlign: 'center', paddingTop: 6 }}>
          <Shout size={short ? 42 : 52} className="dc-anim dc-slam dc-ease-snap" style={{ ...(tf ? {} : { color: color.card }), ...mo({ '--d': '240ms', '--t': '120ms', '--k': 2 }) }}>{tf ? 'TRANSFORM!' : 'REVERT'}</Shout>
        </div>
        <div style={{ flex: '1 1 0', minHeight: 0, position: 'relative' }}>
          <div aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', width: 300, height: 300, margin: '-150px 0 0 -150px', borderRadius: '50%', border: '1.5px solid rgba(143,211,208,.35)' }} />
          <div aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', width: 250, height: 250, margin: '-125px 0 0 -125px', borderRadius: '50%', border: '1.5px dashed rgba(143,211,208,.5)' }} />
          {/* round 3 §5: a great sigil draws round the middle and keeps turning, a second counter-turning (Transform);
              the impact at +900: a white flash, KRA-KOOM!, motes (a Revert: KRRRK! at +760, no flash) */}
          <div aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, zIndex: 0 }}>
            {tf ? <>
              <Sigil at={{ x: 0, y: 0 }} size={330} delay={200} life={1800} />
              <Sigil at={{ x: 0, y: 0 }} size={250} delay={260} life={1700} turn />
            </> : null}
          </div>
          <div aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, zIndex: 5 }}>
            {tf ? <>
              <Motes at={{ x: 0, y: 0 }} n={16} spread={130} delay={900} dur={640} />
              <Sfx text="KRA-KOOM!" at={{ x: -40, y: -150 }} size={short ? 46 : 56} delay={900} rb={-10} out={900} />
            </> : <Sfx text="KRRRK!" at={{ x: -20, y: -100 }} size={short ? 34 : 40} delay={760} rb={6} out={600} />}
          </div>
          {/* README §5: the old card dims (+200) and drops away (+480); the new one rises from the circle's centre (+760,
              snap). Each card's place and tilt are on a wrapper, never on the element that animates: an animated transform
              replaces an inline one, which dropped the tilt mid-move and snapped it back after (the "skipped frames"). */}
          <div style={{ position: 'absolute', left: 4, top: '18%', transform: 'rotate(-13deg)', zIndex: 2 }}>
            {/* the whole card goes at the impact (gone in 1 ms), and its shards fly on into the medal */}
            <div className="dc-anim dc-fade-out dc-fwd" style={mo({ '--d': '1ms', '--t': tf ? '900ms' : '800ms' })}>
              <div className={'dc-anim ' + (tf ? 'dc-tremble dc-ease-linear' : 'dc-dim dc-ease-out')} style={mo(tf ? { '--d': '600ms', '--t': '300ms' } : { '--d': '500ms', '--t': '250ms' })}>
                <div style={{ position: 'relative' }}>
                  <CardFace card={p.from} variant="mini" style={{ width: cw, height: chh }} />
                  {tf ? null : <div aria-hidden className="dc-anim dc-flicker dc-fwd" style={{ position: 'absolute', inset: -3, border: '3px solid ' + night.mystic, borderRadius: 6, boxShadow: '0 0 14px rgba(143,211,208,.8)', pointerEvents: 'none', ...mo({ '--d': '420ms', '--t': '250ms' }) }} />}
                  <Cracks box={{ x: 0, y: 0, w: cw, h: chh }} delay={tf ? 300 : 500} tone={tf ? '#ffffff' : color.ink} />
                </div>
              </div>
            </div>
            <Shatter card={p.from} variant="mini" box={{ x: 0, y: 0, w: cw, h: chh }} delay={tf ? 900 : 800} toward={{ x: 40, y: chh + 200 }} dur={tf ? 760 : 420} />
          </div>
          {p.to ? (
            <div style={{ position: 'absolute', right: 0, top: '4%', bottom: '4%', display: 'flex', alignItems: 'center', transform: 'rotate(3deg)', zIndex: 2 }}>
              {/* Transform: the new card rises from the circle's centre; Revert: out of the seal medal (README §5) */}
              <div className={'dc-anim dc-fly ' + (tf ? 'dc-ease-snap' : 'dc-ease-out')} style={{ display: 'flex', maxHeight: '100%', ...mo(tf
                ? { '--d': '420ms', '--t': '920ms', '--k0': 0.6, '--o0': 0, '--dx': '-60px', '--dy': '40px' }
                : { '--d': '460ms', '--t': '1250ms', '--k0': 0.2, '--o0': 0.2, '--dx': '-210px', '--dy': '230px' }) }}>
                <CardFace card={p.to} variant="full" sfx={false} style={{ width: short ? 190 : tall ? 250 : 214, maxHeight: '100%',
                  boxShadow: tf ? '0 0 0 4px rgba(143,211,208,.35), 0 0 46px rgba(143,211,208,.55)' : '0 0 0 4px rgba(246,238,219,.25)' }} />
              </div>
            </div>
          ) : (
            <div style={{ position: 'absolute', right: 10, top: '35%', width: 180, fontFamily: font.display, fontSize: 22, lineHeight: 1.1, color: night.mystic, textAlign: 'center' }}>NOTHING TO GAIN: NONE LEFT</div>
          )}
          {/* the seal medal, hot: the old card drops into it (Transform), the base card rises out of it (Revert) */}
          <div aria-hidden style={{ position: 'absolute', left: 24, bottom: 4, zIndex: 3, ...(p.medal === false ? { display: 'none' } : {}) }}>
            <div className="dc-anim dc-pop dc-ease-snap" style={{ width: 64, height: 64, borderRadius: '50%', background: night.mysticDeep, border: '2.5px solid ' + night.mystic,
              boxShadow: '0 0 0 6px rgba(143,211,208,.25), 0 0 0 12px rgba(143,211,208,.1), 3px 3px 0 #000', display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexDirection: 'column', ...mo({ '--d': '360ms', '--t': tf ? '1500ms' : '1180ms', '--kp': 1.25 }) }}>
              <SealMark size={22} />
              {p.sealed !== undefined ? <span data-dc="tfCount" style={{ fontFamily: font.display, fontSize: 17, lineHeight: 1, marginTop: 2, color: color.white }}><RollingNumber value={count} /></span> : null}
            </div>
            {p.sealed !== undefined ? <>
              <FloatTag text="+1" at={{ x: 32, y: -4 }} delay={tf ? 1500 : 1180} />
              {tf ? null : <FloatTag text="−1" at={{ x: 32, y: -4 }} delay={1750} dark />}
            </> : null}
          </div>
        </div>
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
          {p.captions.map((c, i) => (
            <div key={i} className="dc-anim dc-rise dc-ease-out" style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13.5, lineHeight: 1.2, ...mo({ '--d': '200ms', '--t': `${(tf ? 1500 : 1800) + 60 * i}ms` }) }}>{c}</div>
          ))}
        </div>
        <BottomBar>
          <div className="dc-pulse" style={{ flex: 1, minWidth: 0, display: 'flex', ...mo({ '--t': tf ? '1950ms' : '1800ms' }) }}><PrimaryButton sfx="ok" onPress={p.onDone}>{p.action}</PrimaryButton></div>
        </BottomBar>
      </DcFrame>
      {tf ? <WhiteFlash delay={900} /> : null}
    </div>
  )
}

// ── 06 · Sealed ─────────────────────────────────────────────────────────────────────────────────────────────────

/** SEALED · CARD over the hand label, for 1.6 s from when the card lands in the score pile; several at once share one
 *  ("3 SEALED"). Not on your own turn, where the flight says it (#220): a Seal of yours on someone else's turn, a Defense's. */
export function SealToast({ title, line, onDone }: { title: string; line: string; onDone: () => void }) {
  const flying = useSealsInFlight() > 0
  useMountCue(flying ? null : 'sealToast')
  useEffect(() => {
    if (flying) return
    const t = window.setTimeout(onDone, 1600)
    return () => clearTimeout(t)
    // the moment it shows starts the clock
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flying])
  if (flying) return null
  return (
    <div role="status" className="dc-anim dc-rise dc-ease-out" style={{ position: 'absolute', left: 12, right: 12, top: 'min(396px, 48%)', zIndex: 35, display: 'flex', alignItems: 'center', gap: 10,
      background: night.mysticDeep, border: '2px solid ' + night.mystic, borderRadius: 8, boxShadow: '3px 3px 0 #000', padding: '8px 10px', color: color.white, pointerEvents: 'none',
      ...mo({ '--d': '200ms', '--y': '-14px' }) }}>
      <SealMark size={28} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: font.display, fontSize: 19, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</div>
        <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, lineHeight: 1.2, color: night.mysticSoft }}>{line}</div>
      </div>
    </div>
  )
}

// ── Round 3 §3 · Watching another turn (3c): their spell on a ribbon, the stacks as icons, the Line-Up as a grid ──

const RIBBON_TILT = [-6, 4, -3, 5, -2, 3, -4, 6]

/** A stack as a 24 × 24 icon with its count beside it (Bangers 14); a button with a 44 hit area. */
function StackIcon({ label, count, onPress, round, art, bg, border, anchor }: {
  label: string; count: string | number; onPress?: () => void; round?: boolean; art?: CardFaceData; bg?: string; border?: string; anchor?: string
}) {
  return (
    <button onClick={onPress} disabled={!onPress} aria-label={label + ': ' + count} data-dc={anchor}
      style={{ flex: 'none', minHeight: 44, margin: '-5px 0', padding: '0 1px', background: 'transparent', border: 0, display: 'flex', alignItems: 'center', gap: 3, color: color.card, cursor: onPress ? 'pointer' : undefined }}>
      <i style={{ position: 'relative', width: 24, height: 24, flex: 'none', boxSizing: 'border-box', overflow: 'hidden', borderRadius: round ? '50%' : 4, border: '1.5px solid ' + (border ?? color.card),
        background: bg ?? color.ink, display: 'block' }}>
        {art ? <CardArt cardId={art.id} type={art.type} iconSize={14} fit style={{ position: 'absolute', inset: 0 }} /> : null}
      </i>
      <span style={{ fontFamily: font.display, fontSize: 14, lineHeight: 1 }}>{count}</span>
    </button>
  )
}

export interface WatchIcons {
  sv: { card?: CardFaceData; faceDown: boolean; cost: number | string; onOpen?: () => void } | null
  ritual: { face: CardFaceData; count: number; onOpen: () => void } | null
  zone: { count: number; onOpen: () => void }
  mainDeck: number
}

/** README round 3 §3: no bottom bar (your hand is a tap on your seat pill). The label, the ribbon (their plays
 *  overlapped, the latest framed in gold with what it did, their Power), the LINE-UP line with the stacks as icons and
 *  their seal pill, and the Line-Up as a read-only grid. Tapping the ribbon opens the sheet of everything played. */
export function WatchNight(p: {
  seats: Seat[]; onSeat: (id: string) => void; note?: string; onLog?: () => void
  name: string; power: number; played: CircleCard[]; live: string; latest?: CardFaceData
  away?: string; onSkip?: () => void
  onRibbon: () => void; bought?: CardFaceData | null
  lineUp: LineUpProps; surged: number; icons: WatchIcons
  medal?: MedalData
  toast?: React.ReactNode; banner?: React.ReactNode
}) {
  const n = p.played.length
  const cards = p.lineUp.slots.filter(x => x.kind === 'card').length
  return (
    <DcFrame>
      <PlayerStrip seats={p.seats} note={p.note} onSeatPress={p.onSeat} onLog={p.onLog} />
      <div style={{ flex: 'none', height: 22, marginBottom: -6, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 16, letterSpacing: '.05em', lineHeight: 1, whiteSpace: 'nowrap' }}>▶ {p.name.toUpperCase()}’S SPELL · <RollingNumber value={n} /></b>
        {p.onSkip ? (
          <button data-sfx="skip" onClick={p.onSkip} style={{ minHeight: 44, margin: '-12px 0', padding: '0 4px', background: 'transparent', border: 0, color: color.gold, fontFamily: font.body, fontWeight: 700, fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap' }}>Skip {p.name} now ›</button>
        ) : (
          <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.mutedOnInk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.away ?? 'Tap to spread it out'}</span>
        )}
      </div>
      <Ribbon name={p.name} power={p.power} played={p.played} live={p.live} latest={p.latest} onRibbon={p.onRibbon} bought={p.bought} />
      {/* the LINE-UP line: the stacks as icons, each opening what its stack opens; the turn player's seal pill */}
      <div style={{ marginBottom: -4, display: 'flex', flexDirection: 'column' }}>
        <LineUpLine count={cards} surged={p.surged} size={17} short>
          {p.icons.sv ? <StackIcon label="The Super-Villain" anchor="superVillain" round count={p.icons.sv.cost} art={p.icons.sv.faceDown ? undefined : p.icons.sv.card}
            bg={p.icons.sv.faceDown ? 'repeating-conic-gradient(#2b2119 0 8deg, #3d3127 8deg 16deg)' : undefined} border="rgba(143,211,208,.6)" onPress={p.icons.sv.onOpen} /> : null}
          {p.icons.ritual ? <StackIcon label="Mystic Ritual" anchor="kick" count={'×' + p.icons.ritual.count} art={p.icons.ritual.face} onPress={p.icons.ritual.onOpen} /> : null}
          <StackIcon label="The Transformation Zone" count={p.icons.zone.count} bg={night.tfCard} border={night.mystic} onPress={p.icons.zone.onOpen} />
          <StackIcon label="Main deck" anchor="mainDeck" count={p.icons.mainDeck} bg="repeating-conic-gradient(#2b2119 0 8deg, #3d3127 8deg 16deg)" />
          {p.medal ? <ScoreMedal count={p.medal.count} onOpen={p.medal.onOpen} bare anchor="" whose={p.name + '’s'} /> : null}
        </LineUpLine>
      </div>
      <LineUpGrid {...p.lineUp} readOnly />
      {/* no bottom bar: the screen runs to 40 above the bottom (the home indicator) */}
      <div style={{ flex: 'none', height: 'max(6px, calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) - 4px))' }} />
      {p.toast}
      {p.banner}
    </DcFrame>
  )
}

/** The ribbon, in both sets (the user's call for the base set): full bleed, the whole of it opens the sheet; their plays
 *  overlapped, the latest framed in gold with what it did, then what they just bought, and the star overhanging its foot
 *  (outside its clip). Left to right: the cards, then the caption in everything that's left (it runs under the star).
 *  A few cards are a little bigger and spread out without overlapping; many overlap to keep the caption its room. */
export function Ribbon(p: { name: string; power: number; played: CircleCard[]; live: string; latest?: CardFaceData; onRibbon: () => void; bought?: CardFaceData | null }) {
  const dark = useDcNight()
  const n = p.played.length
  const m = Math.max(0, n - 1)
  const few = n <= 4
  // the newest card, tilted, with its gold ring and shadow, stays inside the band's 100 (at 96 high it stuck out below)
  const ew = few ? 60 : 52, eh = few ? 88 : 76, lw = few ? 59 : 58, lh = few ? 86 : 84
  const STAR_COL = 72
  const room = Math.max(40, viewW() - 12 - STAR_COL - 100 - 12 - lw - 10 - (p.bought ? 52 : 0))
  const step = m ? Math.min(ew + 6, room / m) : 0
  const latestX = m ? 12 + m * step + 10 : 12
  const captionLeft = n ? latestX + lw + 12 : 14
  const edge = dark ? night.mystic : color.gold
  return (
    <div style={{ flex: 'none', position: 'relative', zIndex: 5, margin: '0 -12px 14px' }}>
      <div role="button" data-sfx="sheetOpen" data-dc={dark ? 'ribbon' : 'table'} aria-label={p.name + ' played ' + n + '. Spread it out'} onClick={p.onRibbon}
        style={{ position: 'relative', height: 104, boxSizing: 'border-box', background: dark ? night.band : color.ink, borderTop: '2px solid ' + edge, borderBottom: '2px solid ' + edge, overflow: 'visible', cursor: 'pointer' }}>
        {n === 0 ? (
          <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontFamily: font.display, fontSize: 20, letterSpacing: '.04em', color: color.mutedOnInk }}>NOTHING PLAYED YET</div>
        ) : p.played.map((c, i) => {
          const last = i === n - 1
          const w = last ? lw : ew, h = last ? lh : eh
          return (
            // placed and tilted on the wrapper; the motion layer animates the inner element
            <div key={c.key} data-dc={'table:' + c.key} style={{ position: 'absolute', left: last ? latestX : 12 + i * step, top: Math.round((100 - h) / 2), zIndex: 2 + i,
              transform: 'rotate(' + (last ? 4 : RIBBON_TILT[i % RIBBON_TILT.length]) + 'deg)' }}>
              {c.gone
                ? <div style={{ width: w, height: h, boxSizing: 'border-box', border: '2px dashed rgba(143,211,208,.6)', borderRadius: 4 }} />
                : <div style={{ borderRadius: 4, boxShadow: last ? '0 0 0 3px ' + color.gold + ', 3px 3px 0 3px #000' : '2px 2px 0 #000' }}><CardFace card={c.card} variant="mini" style={{ width: w, height: h }} /></div>}
            </div>
          )
        })}
        {n ? (
          <div style={{ position: 'absolute', left: captionLeft, right: p.bought ? 12 + 56 : 12, top: 6, bottom: 6, zIndex: 20, display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0 }}>
            {p.latest ? <b style={{ flex: 'none', fontFamily: font.display, fontWeight: 400, fontSize: 15.5, lineHeight: 1.1, color: color.gold, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.latest.name.toUpperCase()} ›</b> : null}
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13.5, lineHeight: 1.22, color: color.card, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' } as React.CSSProperties}>{p.live}</span>
          </div>
        ) : null}
        {p.bought ? (
          <div style={{ position: 'absolute', right: 8, top: 2, width: 50, zIndex: 21, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.04em', color: color.mutedOnInk, whiteSpace: 'nowrap' }}>BOUGHT</span>
            <CardFace card={p.bought} variant="mini" anchor="justBought" style={{ width: 44, height: 58 }} />
          </div>
        ) : null}
      </div>
      {/* their Power: the star, the number alone, hanging off the ribbon's bottom-right corner */}
      <div data-dc="burst" style={{ position: 'absolute', right: 10, bottom: -24, zIndex: 25, pointerEvents: 'none', filter: 'drop-shadow(2px 3px 0 #000)' }}>
        <PowerBurst value={p.power} size={60} noTag />
      </div>
    </div>
  )
}

/** README round 3 §3 "The sheet (1b)": everything they've played, in order, as full faces (two to a row on a phone,
 *  three on a wide screen, as big as the width allows); tap one to read it; swipe down (or tap above it) to close.
 *  §5 "THE RIBBON · INTO THE SHEET": the ribbon flashes, the sheet unfolds out of it (320 In-out) and every card flies
 *  from its place on the ribbon to its place in the sheet (360 Out, 40 apart), growing and turning upright; closing
 *  folds it all back into the ribbon (260 In). Reduced motion: a fade. */
export function SpellSheet(p: { name: string; played: CircleCard[]; power: number; onCard: (key: string) => void; onClose: () => void
  /** back from reading a card: there, without unfolding again */
  still?: boolean
  /** the log, on a tab beside the cards: what the cards did, turn by turn */
  log?: React.ReactNode; tab?: 'cards' | 'log'; onTab?: (tab: 'cards' | 'log') => void }) {
  const dark = useDcNight()
  const word = dark ? 'SPELL' : 'TURN'
  const startY = useRef<number | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const n = p.played.length
  // Every card the same size, all on one page: each is a hand card (166 × 186) scaled to the size the space gives
  // them, with the number of columns that makes them biggest. The space is measured (the sheet's middle).
  const [area, setArea] = useState({ w: viewW() - 24, h: Math.round(viewH() * 0.62) })
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    // a margin all round: the latest card's gold ring and every card's shadow stand outside it
    const fit = () => setArea({ w: el.clientWidth - 24 - 16, h: el.clientHeight - 8 - 16 })
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  // Three to a row, each a third of the space's height: nine fit as they are, a few sit at the top at that size, and
  // past nine the rows get shorter so everything stays on one page. A card is drawn as a hand card (166 wide, as tall as
  // its cell's shape, never squatter than 3 : 4 of one) and scaled, so they all share one layout.
  const GAP = 10, BW = 166, BH = 186
  const cols = 3
  const rowsN = Math.max(3, Math.ceil(Math.max(1, n) / cols))
  const cellW = (area.w - GAP * (cols - 1)) / cols, cellH = (area.h - GAP * (rowsN - 1)) / rowsN
  const k = Math.max(0.3, Math.min(cellW / BW, cellH / (BH * 0.75)))
  const cw = Math.floor(Math.min(cellW, BW * k)), ch = Math.floor(cellH)
  const baseW = cw / k, baseH = ch / k
  const reduced = () => prefersReduced() || !!panel.current?.closest('[data-dc-reduced]')
  // where each card sits on the ribbon, and the ribbon itself, measured now (the ribbon is under the sheet)
  const ribbonBoxes = () => {
    const at = new Map<string, DOMRect>()
    for (const c of p.played) { const el = document.querySelector<HTMLElement>('[data-dc="table:' + c.key + '"]'); if (el) at.set(c.key, el.getBoundingClientRect()) }
    return { at, ribbon: document.querySelector<HTMLElement>('[data-dc="ribbon"], [data-dc="table"]')?.getBoundingClientRect() }
  }
  const fold = (open: boolean) => {
    const el = panel.current
    if (!el) return []
    if (reduced()) return [el.animate([{ opacity: open ? 0 : 1 }, { opacity: open ? 1 : 0 }], { duration: 150, fill: 'both' })]
    const { at, ribbon } = ribbonBoxes()
    const box = el.getBoundingClientRect()
    const anims: Animation[] = []
    el.querySelectorAll<HTMLElement>('[data-chrome]').forEach(x => {
      anims.push(x.animate([{ opacity: open ? 0 : 1 }, { opacity: open ? 1 : 0 }], { duration: ms(open ? 220 : 120), delay: ms(open ? 300 : 0), easing: 'linear', fill: 'both' }))
    })
    if (ribbon) {
      const shut = `inset(${Math.max(0, ribbon.top - box.top)}px 0 ${Math.max(0, box.bottom - ribbon.bottom)}px 0 round 0px)`
      const full = 'inset(0px 0 0px 0 round 14px 14px 0 0)'
      anims.push(el.animate([{ clipPath: open ? shut : full }, { clipPath: open ? full : shut }], { duration: ms(open ? 320 : 260), delay: open ? ms(80) : ms(120), easing: open ? 'cubic-bezier(.65,0,.35,1)' : 'cubic-bezier(.5,0,.8,.4)', fill: 'both' }))
      const rib = document.querySelector<HTMLElement>('[data-dc="ribbon"], [data-dc="table"]')
      if (open && rib) rib.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.8) saturate(1.4)' }, { filter: 'brightness(1)' }], { duration: ms(240) })
    }
    el.querySelectorAll<HTMLElement>('[data-spell]').forEach((card, i) => {
      const from = at.get(card.dataset.spell ?? '')
      if (!from) return
      const to = card.getBoundingClientRect()
      if (!to.width) return
      const there = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`
      const k = Math.min(i, 12)
      anims.push(card.animate([{ transform: open ? there : 'none' }, { transform: open ? 'none' : there }], {
        duration: ms(open ? 360 : 260), delay: ms(open ? 120 + 40 * k : 20 * k), easing: open ? 'cubic-bezier(.2,.8,.2,1)' : 'cubic-bezier(.5,0,.8,.4)', fill: 'both' }))
    })
    return anims
  }
  useLayoutEffect(() => { if (!p.still) fold(true) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => {
    if (closing.current) return
    closing.current = true
    const anims = fold(false)
    if (!anims.length) { p.onClose(); return }
    // a tap ends the running motion at once (finish()): the folds resolve, and the sheet goes
    void Promise.all(anims.map(a => a.finished.catch(() => undefined))).then(() => p.onClose())
  }
  const onStart = (e: React.TouchEvent) => { startY.current = e.touches[0]?.clientY ?? null }
  const onEnd = (e: React.TouchEvent) => {
    const y0 = startY.current
    startY.current = null
    const y1 = e.changedTouches[0]?.clientY
    if (y0 !== null && y1 !== undefined && y1 - y0 > 70 && (scroller.current?.scrollTop ?? 0) <= 0) close()
  }
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 44 }}>
      <div aria-hidden data-sfx="sheetClose" onClick={close} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.35)' }} />
      <div ref={panel} role="dialog" aria-label={p.name + '’s ' + word.toLowerCase()} onTouchStart={onStart} onTouchEnd={onEnd}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 54px)', background: dark ? night.band : color.ink, color: color.card,
          borderTop: '2.5px solid ' + (dark ? night.mystic : color.gold), borderRadius: '14px 14px 0 0', boxShadow: '0 -6px 0 rgba(0,0,0,.35)', display: 'flex', flexDirection: 'column' }}>
        <button data-chrome data-sfx="sheetClose" onClick={close} aria-label="Close" style={{ flex: 'none', height: 22, padding: 0, background: 'transparent', border: 0, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: 8, cursor: 'pointer' }}>
          <i style={{ width: 40, height: 5, borderRadius: 3, background: color.muted, display: 'block' }} />
        </button>
        <div data-chrome style={{ flex: 'none', display: 'flex', alignItems: 'baseline', gap: 8, padding: '0 12px 6px' }}>
          <span style={{ fontFamily: font.display, fontSize: 26, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name.toUpperCase()}’S {word}</span>
          <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.mutedOnInk, whiteSpace: 'nowrap' }}>{n} played · {p.power} Power left</span>
        </div>
        {p.log ? (
          <div data-chrome style={{ flex: 'none', display: 'flex', gap: 8, padding: '0 12px 6px' }}>
            {(['cards', 'log'] as const).map(id => (
              <button key={id} data-sfx="tab" onClick={() => p.onTab?.(id)} style={{ flex: 1, height: 44, borderRadius: 6, border: '2px solid ' + color.card, background: (p.tab ?? 'cards') === id ? color.card : 'transparent', color: (p.tab ?? 'cards') === id ? color.ink : color.card,
                fontFamily: font.display, fontSize: 17, letterSpacing: '.05em', cursor: 'pointer' }}>{id === 'cards' ? 'THE CARDS' : 'WHAT THEY DID'}</button>
            ))}
          </div>
        ) : null}
        {p.log && p.tab === 'log' ? <div data-chrome style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', padding: '0 12px 8px' }}>{p.log}</div> : null}
        <div ref={scroller} style={{ flex: '1 1 0', minHeight: 0, overflow: 'hidden', padding: '12px 20px', display: p.log && p.tab === 'log' ? 'none' : 'flex', alignItems: 'flex-start', justifyContent: 'center' }}>
          {n === 0 ? <div style={{ padding: 24, textAlign: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 14, color: color.mutedOnInk }}>Nothing played yet.</div> : null}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, ${cw}px)`, gridAutoRows: ch, gap: GAP, justifyContent: 'center', alignContent: 'start', alignSelf: 'stretch' }}>
            {p.played.map((c, i) => (
              <div key={c.key} data-sfx="cardOpen" data-spell={c.key} role="button" aria-label={(i + 1) + ': ' + c.card.name + '. Read it'} onClick={c.gone ? undefined : () => p.onCard(c.key)}
                style={{ position: 'relative', width: cw, height: ch, transformOrigin: '0 0', cursor: c.gone ? undefined : 'pointer' }}>
                {c.gone
                  ? <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', border: '2px dashed rgba(143,211,208,.6)', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 6, fontFamily: font.body, fontWeight: 600, fontSize: Math.max(10, 12.5 * k), color: night.mystic }}>{c.card.name}<br />{c.goneWord ?? 'Sealed'}</div>
                  : (
                    // drawn at 166 × 186 and scaled, so every card has the same layout and its text grows with it
                    <div style={{ position: 'absolute', left: 0, top: 0, width: baseW, height: baseH, transform: `scale(${k})`, transformOrigin: '0 0', borderRadius: 6,
                      }}>
                      <HandCardJ card={c.card} short={false} anchor="" width={baseW} picture={Math.round(Math.min(baseW - 4, baseH * 0.62)) + 'px'} />
                      {i === n - 1 ? <i aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: 6, boxShadow: 'inset 0 0 0 4px ' + color.gold, pointerEvents: 'none', zIndex: 2 }} /> : null}
                    </div>
                  )}
                <span className="dc-anim dc-slam dc-ease-snap" style={{ position: 'absolute', right: 5, top: 5, zIndex: 3, width: 24, height: 24, boxSizing: 'border-box', borderRadius: '50%', background: color.ink, color: color.card, border: '1.5px solid ' + color.card,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 14, ...mo({ '--d': '160ms', '--t': (480 + 40 * Math.min(i, 12)) + 'ms', '--k': 1.8 }) }}>{i + 1}</span>
              </div>
            ))}
          </div>
        </div>
        <div data-chrome style={{ flex: 'none', padding: '6px 12px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 8px)', textAlign: 'center', fontFamily: font.body, fontWeight: 600, fontSize: 12, color: '#e1d6c2' }}>
          {p.log && p.tab === 'log' ? 'Newest first · tap a row to read its card' : 'In the order played · tap one to read it · swipe down to close'}
        </div>
      </div>
    </div>
  )
}

// ── Round 3 §4 · Your cards (2b): every pile as a stack across the top, the one picked opened into one big card ──

export interface SpreadPile {
  id: string; label: string
  cards: { key: string; card: CardFaceData; note?: string }[]
  /** another player's hand or deck: backs and a count only */
  hidden?: number
  /** a line under the thumbnails for this pile */
  note?: string
}

const BACK = 'repeating-conic-gradient(#2b2119 0 8deg, #3d3127 8deg 16deg)'

/** The spread's arrow, drawn (the font's ‹ and › have their points cut off). */
const Chevron = ({ left }: { left?: boolean }) => (
  <svg viewBox="0 0 20 20" aria-hidden style={{ width: 20, height: 20, display: 'block' }}>
    <path d={left ? 'M13 3 L6 10 L13 17' : 'M7 3 L14 10 L7 17'} fill="none" stroke={color.card} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** README round 3 §4: the title and ✕, the pile row (empty piles dimmed, EMPTY), the pile's label and place, the focus
 *  card (tap to read or play), arrows and swipes, the thumbnails, the pile's note, BACK. Another player's: their hand
 *  and deck as backs with counts, their discard's top card, their score pile in full. */
export function SpreadView(p: { title: string; piles: SpreadPile[]; start: string; onCard: (key: string, pile: string) => void; onClose: () => void; onMenu?: () => void
  /** the anchor it opens out of (the seat pill you tapped) */
  from?: string
  /** back from reading a card: no opening */
  still?: boolean
  /** under the title: another player's character */
  sub?: string
  /** under that: table talk's MUTE row (final_A/dc-chat §6) */
  extra?: React.ReactNode }) {
  const first = p.piles.find(x => x.id === p.start && (x.cards.length || x.hidden)) ?? p.piles.find(x => x.cards.length || x.hidden) ?? p.piles[0]
  const [pileId, setPileId] = useState(first.id)
  const [at, setAt] = useState(0)
  const [nothing, setNothing] = useState<string | null>(null)
  // round 3 §5: how the focus card last changed (a pile switched, or a swipe one way), and an empty stack's shake
  const [moved, setMoved] = useState<{ how: 'open' | 'pile' | 'swipe' | 'peel'; dir: number }>({ how: 'open', dir: 0 })
  const [shook, setShook] = useState<{ id: string; n: number } | null>(null)
  const nothingTimer = useRef<number>()
  const touchX = useRef<number | null>(null)
  const focusEl = useRef<HTMLDivElement>(null)
  const dragX = useRef(0)
  const focusBox = useRef<HTMLDivElement>(null)
  const [space, setSpace] = useState({ w: viewW() - 24, h: Math.round(viewH() * 0.42) })
  useLayoutEffect(() => {
    const el = focusBox.current
    if (!el) return
    const fit = () => setSpace({ w: el.clientWidth, h: el.clientHeight })
    fit()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])
  // the card's size: 263 × 336 drawn, scaled to the space (less 8 for its shadow, and the arrows' room at the sides)
  const FW = 263, FH = 336
  const fk = Math.max(0.4, Math.min(1.35, (space.w - 40) / FW, (space.h - 8) / FH))
  const pile = p.piles.find(x => x.id === pileId) ?? first
  const list = pile.cards
  const i = Math.min(at, Math.max(0, list.length - 1))
  const cur = list[i]
  // going on, the next card lies under this one, which you pull off it; going back, the card before comes in on top, from
  // the left, with your finger. Each shows as soon as you start to swipe (or press an arrow).
  const overPrev = useRef<HTMLDivElement>(null), underNext = useRef<HTMLDivElement>(null)
  const flying = useRef(false)
  const showUnder = (d: number, progress = 0) => {
    const u = underNext.current, o = overPrev.current
    if (u) { u.style.visibility = d > 0 ? 'visible' : 'hidden'; u.style.transform = `scale(${0.94 + 0.06 * progress})` }
    if (o) {
      o.style.visibility = d < 0 ? 'visible' : 'hidden'
      const off = (space.w / 2 + (FW * fk) / 2 + 16) * (1 - progress)
      o.style.transform = `translateX(${-off}px) rotate(${-8 * (1 - progress)}deg)`
    }
  }
  const turnTo = (d: number) => { setMoved({ how: 'peel', dir: d }); setAt((i + d + list.length) % list.length) }
  // on: the card on top flies off to the left; the one under it is then simply there
  const flyOff = (from = 'none') => {
    const el = focusEl.current
    if (!el || list.length < 2 || flying.current) return
    if (prefersReduced() || el.closest('[data-dc-reduced]')) { turnTo(1); return }
    flying.current = true
    const under = underNext.current
    if (under?.style.visibility !== 'visible') showUnder(1)
    el.style.animation = 'none'
    const w = el.getBoundingClientRect().width || FW
    under?.animate([{ transform: under.style.transform }, { transform: 'scale(1)' }], { duration: ms(220), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' })
    const out = el.animate([{ transform: from }, { transform: `translateX(${-w * 1.4}px) rotate(-14deg)`, opacity: 0 }], { duration: ms(220), easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' })
    void out.finished.catch(() => undefined).then(() => { flying.current = false; turnTo(1) })
  }
  // back: the card before comes down on top, from wherever your finger left it
  const flyIn = () => {
    const over = overPrev.current
    if (!over || list.length < 2 || flying.current) return
    if (prefersReduced() || over.closest('[data-dc-reduced]')) { turnTo(-1); return }
    flying.current = true
    if (over.style.visibility !== 'visible') showUnder(-1)
    const land = over.animate([{ transform: over.style.transform }, { transform: 'none' }], { duration: ms(260), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' })
    void land.finished.catch(() => undefined).then(() => { flying.current = false; turnTo(-1) })
  }
  useLayoutEffect(() => {
    for (const u of [overPrev.current, underNext.current]) u?.getAnimations().forEach(a => a.cancel())
    showUnder(0)
  }, [pile.id, i]) // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (x: SpreadPile) => {
    if (!x.cards.length && !x.hidden) {
      // an empty pile: a word, and the view stays where it is
      setNothing(x.id === 'inPlay' ? 'Nothing in play yet' : 'Nothing in ' + x.label.toLowerCase() + ' yet')
      setShook(v => ({ id: x.id, n: (v?.n ?? 0) + 1 }))
      clearTimeout(nothingTimer.current)
      nothingTimer.current = window.setTimeout(() => setNothing(null), 1400)
      return
    }
    setMoved({ how: 'pile', dir: 0 }); setPileId(x.id); setAt(0)
  }
  const count = (x: SpreadPile) => x.hidden ?? x.cards.length
  // the card under the one you swipe, or over it: the focus card's size, hidden until a swipe shows it
  const peekCard = (ref: React.RefObject<HTMLDivElement>, card: CardFaceData, z: number) => (
    <div ref={ref} aria-hidden style={{ position: 'absolute', zIndex: z, left: '50%', top: '50%', width: Math.round(FW * fk), height: Math.round(FH * fk), margin: `${-Math.round(FH * fk / 2)}px 0 0 ${-Math.round(FW * fk / 2)}px`, visibility: 'hidden', pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: FW, height: FH, transform: `scale(${fk})`, transformOrigin: '0 0' }}>
        <CardFace card={card} variant="full" sfx={false} style={{ width: FW, height: FH, maxHeight: FH, boxShadow: '4px 4px 0 #000' }} />
      </div>
    </div>
  )
  // SWITCH PILE: the new pile's top card rises out of its stack into the middle (360 Out), turning face up
  useLayoutEffect(() => {
    if (moved.how !== 'pile') return
    const el = focusEl.current, stack = document.querySelector<HTMLElement>('[data-dc="pile:' + pile.id + '"]')
    if (!el || !stack || prefersReduced() || el.closest('[data-dc-reduced]')) return
    const a = stack.getBoundingClientRect(), z = el.getBoundingClientRect()
    if (!z.width) return
    el.animate([{ transform: `translate(${a.left - z.left}px, ${a.top - z.top}px) scale(${a.width / z.width}, ${a.height / z.height}) rotateY(80deg)`, opacity: 0.6 }, { transform: 'none', opacity: 1 }],
      { duration: ms(360), easing: 'cubic-bezier(.2,.8,.2,1)', delay: ms(60), fill: 'backwards' })
  }, [pile.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const rootEl = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = rootEl.current
    if (!el || p.still) return
    const reduced = prefersReduced() || !!el.closest('[data-dc-reduced]')
    if (reduced) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 }); return }
    const src = p.from ? document.querySelector<HTMLElement>('[data-dc="' + p.from + '"]')?.getBoundingClientRect() : undefined
    const at = src ? `${Math.round(src.left + src.width / 2)}px ${Math.round(src.top + src.height / 2)}px` : '50% 50%'
    el.animate([{ clipPath: `circle(0% at ${at})` }, { clipPath: `circle(150% at ${at})` }], { duration: ms(380), easing: 'cubic-bezier(.65,0,.35,1)' })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={rootEl} style={{ position: 'fixed', inset: 0, zIndex: 43 }}>
      <DcFrame>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, height: 34 }}>
          <div style={{ flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 28, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.title}</div>
          {p.onMenu ? <button data-sfx="menuOpen" onClick={p.onMenu} aria-label="Menu: room code, your hero, leave" style={spreadRound}>☰</button> : null}
          <button data-sfx="sheetClose" onClick={p.onClose} aria-label="Close" style={spreadRound}>✕</button>
        </div>
        {p.sub ? <div style={{ flex: 'none', marginTop: -8, fontFamily: font.body, fontWeight: 600, fontSize: 12, color: color.mutedOnInk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.sub}</div> : null}
        {p.extra ? <div style={{ flex: 'none' }}>{p.extra}</div> : null}
        {/* the pile row: five or six stacks, spaced between */}
        <div style={{ flex: 'none', height: 122, display: 'flex', justifyContent: p.piles.length < 5 ? 'flex-start' : 'space-between', gap: p.piles.length < 5 ? 12 : 0, alignItems: 'flex-start', padding: '14px 4px 0', boxSizing: 'border-box', overflow: 'visible' }}>
          {p.piles.map((x, k) => {
            const on = x.id === pile.id
            const empty = !x.cards.length && !x.hidden
            const top = x.cards[0]
            const showBack = !!x.hidden || x.id === 'deck'
            // dimmed piece by piece: an opacity on the whole button cuts the top of the stack's ring off in Safari
            const dim: React.CSSProperties = { opacity: empty ? 0.45 : on ? 1 : 0.75, transition: 'opacity .2s' }
            return (
              <button key={x.id} data-sfx="tab" data-dc={'pile:' + x.id} onClick={() => pick(x)} aria-label={x.label + ': ' + count(x) + (empty ? ', empty' : '')} aria-pressed={on}
                style={{ width: 58, padding: 0, background: 'transparent', border: 0, color: color.card, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, cursor: 'pointer',
                  transform: on ? 'translateY(-6px)' : 'none', transition: 'transform .2s' }}>
                <span className={p.still ? undefined : 'dc-anim dc-rise dc-ease-out'} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, ...mo({ '--d': '320ms', '--t': (120 + 60 * k) + 'ms', '--y': '-30px' }) }}>
                <span key={shook?.id === x.id ? 'shake' + shook.n : 'still'} className={shook?.id === x.id ? 'dc-anim dc-shake dc-ease-shake' : undefined} style={{ ['--t' as string]: '0ms', ['--d' as string]: '260ms', ...dim, position: 'relative', width: 52, height: 70, flex: 'none', boxSizing: 'border-box', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  border: empty ? '2px dashed ' + color.mutedOnInk : '2px solid ' + color.ink, background: empty ? 'transparent' : BACK,
                  boxShadow: empty ? 'none' : on ? '0 0 0 3px ' + color.gold + ', 3px 3px 0 3px #000' : '0 0 0 1.5px ' + color.card + ', 3px 3px 0 1.5px #3d3127, 5px 5px 0 1.5px #000' }}>
                  {empty ? <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 8.5, letterSpacing: '.06em', color: color.mutedOnInk }}>EMPTY</span>
                    : !showBack && top ? <CardArt cardId={top.card.id} type={top.card.type} iconSize={30} fit style={{ position: 'absolute', inset: 0, borderRadius: 2 }} /> : null}
                </span>
                <b style={{ ...dim, fontFamily: font.display, fontWeight: 400, fontSize: 18, lineHeight: 1, marginTop: 6 }}>{count(x)}</b>
                <span style={{ ...dim, fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.05em', color: on ? color.gold : color.mutedOnInk, whiteSpace: 'nowrap' }}>{x.label}</span>
                </span>
              </button>
            )
          })}
        </div>
        <div key={nothing ? 'nothing' + (shook?.n ?? 0) : 'label'} className={nothing ? 'dc-anim dc-rise dc-ease-out' : undefined}
          style={{ flex: 'none', textAlign: 'center', fontFamily: font.display, fontSize: 15, letterSpacing: '.06em', color: nothing ? color.gold : color.mutedOnInk, minHeight: 18, ...(nothing ? mo({ '--d': '200ms', '--t': '80ms', '--y': '-10px' }) : {}) }}>
          {nothing ?? (pile.hidden ? pile.label + ' · ' + pile.hidden + ' CARDS, HIDDEN' : pile.label + ' · ' + (list.length ? i + 1 : 0) + ' OF ' + list.length)}
        </div>
        {/* the focus card: as big as the space allows up to 263 × 336; swipe it, or the arrows */}
        <div onTouchStart={e => { touchX.current = e.touches[0]?.clientX ?? null; dragX.current = 0 }}
          onTouchMove={e => {
            const x0 = touchX.current, x1 = e.touches[0]?.clientX, el = focusEl.current
            if (x0 === null || x1 === undefined || !el || list.length < 2) return
            dragX.current = x1 - x0
            // (a finished opening keeps its end state over an inline transform: let go of it, or the card can't follow)
            el.style.animation = 'none'
            const going = dragX.current < 0
            el.style.transform = going ? `translateX(${dragX.current}px) rotate(${Math.max(-8, dragX.current / 20)}deg)` : ''
            const w = el.offsetWidth || FW
            showUnder(going ? 1 : -1, Math.min(1, Math.abs(dragX.current) / w * (going ? 1 : 1.3)))
          }}
          onTouchEnd={() => {
            const el = focusEl.current, dx = dragX.current
            touchX.current = null; dragX.current = 0
            if (!el) return
            const w = el.getBoundingClientRect().width || 263
            if (Math.abs(dx) > w / 3) {
              // let go past a third, and the move finishes
              if (dx < 0) flyOff(el.style.transform); else flyIn()
            } else if (dx < 0) {
              el.animate([{ transform: el.style.transform }, { transform: 'none' }], { duration: ms(200), easing: 'cubic-bezier(.2,.9,.3,1.25)' })
              el.style.transform = ''
              window.setTimeout(() => showUnder(0), ms(200))
            } else if (dx > 0) {
              // not far enough back: the card before goes away again
              const over = overPrev.current, was = over?.style.transform ?? 'none'
              showUnder(0)
              if (over) {
                over.style.visibility = 'visible'
                const off = over.style.transform
                void over.animate([{ transform: was }, { transform: off }], { duration: ms(200), easing: 'cubic-bezier(.5,0,.8,.4)' }).finished.catch(() => undefined).then(() => showUnder(0))
              }
            }
          }}
          ref={focusBox} style={{ flex: '1 1 0', minHeight: 0, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {pile.hidden ? (
            <div aria-label={pile.hidden + ' cards, hidden'} style={{ width: Math.round(FW * fk), height: Math.round(FH * fk), boxSizing: 'border-box', borderRadius: 8, border: '2.5px solid ' + color.ink, background: BACK,
              boxShadow: '0 0 0 1.5px ' + color.card + ', 4px 4px 0 1.5px #000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontFamily: font.display, fontSize: 40, color: color.card, WebkitTextStroke: '1.5px ' + color.ink }}>{pile.hidden}</span>
            </div>
          ) : cur ? (<>
            {list.length > 1 ? peekCard(underNext, list[(i + 1) % list.length].card, 0) : null}
            <div key={pile.id + ':' + cur.key} ref={focusEl} data-sfx="read" data-dc="spreadFocus" role="button" aria-label={'Read ' + cur.card.name} onClick={() => p.onCard(cur.key, pile.id)}
              className={moved.how === 'pile' || moved.how === 'peel' ? undefined : 'dc-anim ' + (moved.how === 'swipe' ? 'dc-fly dc-ease-out' : 'dc-rise dc-ease-snap')}
              style={{ position: 'relative', zIndex: 1, width: Math.round(FW * fk), height: Math.round(FH * fk), flex: 'none', cursor: 'pointer', ...mo(moved.how === 'swipe'
                ? { '--d': '300ms', '--t': '60ms', '--dx': (moved.dir * 160) + 'px', '--r0': (moved.dir * 8) + 'deg', '--o0': 0, '--k0': 1.03 }
                : { '--d': '380ms', '--t': moved.how === 'open' ? '400ms' : '300ms', '--y': '60px' }) }}>
              <div style={{ position: 'absolute', left: 0, top: 0, width: FW, height: FH, transform: `scale(${fk})`, transformOrigin: '0 0' }}>
                <CardFace card={cur.card} variant="full" sfx={false} style={{ width: FW, height: FH, maxHeight: FH, boxShadow: '4px 4px 0 #000' }} />
              </div>
            </div>
            {list.length > 1 ? peekCard(overPrev, list[(i - 1 + list.length) % list.length].card, 3) : null}
          </>) : null}
          {list.length > 1 && !pile.hidden ? <>
            <button data-sfx="page" onClick={flyIn} aria-label="Previous card" style={{ ...spreadArrow, left: 0 }}><Chevron left /></button>
            <button data-sfx="page" onClick={() => flyOff()} aria-label="Next card" style={{ ...spreadArrow, right: 0 }}><Chevron /></button>
          </> : null}
        </div>
        {!pile.hidden && list.length ? (
          <div style={{ flex: 'none', display: 'flex', gap: 6, justifyContent: list.length * 46 > 340 ? 'flex-start' : 'center', overflowX: 'auto', padding: '6px 2px 2px', scrollbarWidth: 'none' }}>
            {list.map((c, j) => (
              <span key={pile.id + ':' + c.key} className="dc-anim dc-rise dc-ease-out" style={{ flex: 'none', display: 'flex', ...mo({ '--d': '200ms', '--t': ((moved.how === 'open' ? 600 : 400) + 30 * Math.min(j, 14)) + 'ms', '--y': '16px' }) }}>
              <button data-sfx="page" onClick={() => { setMoved({ how: 'swipe', dir: j > i ? 1 : -1 }); setAt(j) }} aria-label={c.card.name} aria-pressed={j === i}
                style={{ position: 'relative', width: 40, height: 54, flex: 'none', padding: 0, boxSizing: 'border-box', overflow: 'hidden', borderRadius: 3, border: '2px solid ' + color.ink, cursor: 'pointer',
                  background: color.ink, opacity: j === i ? 1 : 0.65, transform: j === i ? 'translateY(-4px)' : 'none',
                  boxShadow: j === i ? '0 0 0 2.5px ' + color.gold + ', 2px 2px 0 2.5px #000' : '2px 2px 0 #000' }}>
                <CardArt cardId={c.card.id} type={c.card.type} iconSize={20} fit style={{ position: 'absolute', inset: 0 }} />
              </button>
              </span>
            ))}
          </div>
        ) : null}
        <div style={{ flex: 'none', textAlign: 'center', fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.mutedOnInk, minHeight: 14 }}>{[cur?.note, pile.note ?? (pile.hidden ? '' : 'Swipe the card or tap a thumbnail · tap the card to read it')].filter(Boolean).join(' · ')}</div>
        <BottomBar><PrimaryButton sfx="sheetClose" onPress={p.onClose}>BACK</PrimaryButton></BottomBar>
      </DcFrame>
    </div>
  )
}

const spreadRound: React.CSSProperties = { flex: 'none', width: 44, height: 44, boxSizing: 'border-box', borderRadius: '50%', border: '2px solid ' + color.card, background: 'transparent', color: color.card,
  display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 20, cursor: 'pointer', padding: 0 }
const spreadArrow: React.CSSProperties = { position: 'absolute', top: '50%', marginTop: -22, zIndex: 5, width: 44, height: 44, boxSizing: 'border-box', borderRadius: '50%', border: '2px solid ' + color.card,
  background: night.band, color: color.card, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 30, lineHeight: 1, padding: 0, cursor: 'pointer' }
