// Justice League Dark's own pieces for the DC screens (final_A/dc-jld/README.md "Ritual Circle"), as plain views: the
// characters dealt (keep one), the Transform / Revert takeover, the Sealed toast, the ability chips, the score-pile
// medal. Everything comes in as props; DcGameScreen decides. Built in the Newsstand parts and motion-dc.css classes.
import { useState } from 'react'
import type React from 'react'
import type { CardFaceData } from './types'
import type { Seat } from './PlayerStrip'
import { CardArt } from './CardArt'
import { CardFace, CardText } from './CardFace'
import { PlayerStrip } from './PlayerStrip'
import { BottomBar, PrimaryButton, WaitingButton } from './BottomBar'
import { DcFrame, RaysLayer, Shout, mo } from './Frame'
import { color, font, night, radius, typeColor, typeLabel, typeTint } from './tokens'
import { PowerBurst, TypeMark } from './marks'
import { Flourish, SealMark, TransformReadyMark } from './jldMarks'
import { RollingNumber } from './motion/RollingNumber'
export { SealMark }
import { viewH } from '../../design/simulate'

// ── The chip row ────────────────────────────────────────────────────────────────────────────────────────────────

/** Your score pile: the seal medal with its count. Tap opens Your cards › Score pile. */
export function ScoreMedal({ count, onOpen }: { count: number; onOpen: () => void }) {
  return (
    <button onClick={onOpen} data-dc="scorePile" aria-label={'Your score pile: ' + count + ' Sealed'}
      style={{ flex: 'none', minHeight: 44, minWidth: 44, padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5, height: 34, padding: '0 10px 0 6px', borderRadius: 17, background: night.mysticDeep, border: '2.5px solid ' + night.mystic,
        boxShadow: '2px 2px 0 #000', color: color.white, whiteSpace: 'nowrap' }}>
        <SealMark size={20} />
        <span style={{ fontFamily: font.display, fontSize: 18, lineHeight: 1 }}>{count}</span>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.06em', color: night.mysticSoft }}>SEALED</span>
      </span>
    </button>
  )
}

export interface AbilityChipData { key: string; label: string; ready: boolean; paid?: boolean }

/** Your character's (or a Location's) ability you use: mystic USE while you can, dashed when you can't yet. */
export function AbilityChip({ a, onUse }: { a: AbilityChipData; onUse: (key: string) => void }) {
  return (
    <button onClick={a.ready ? () => onUse(a.key) : undefined} disabled={!a.ready} aria-label={a.label + (a.ready ? '' : ', not now')}
      style={{ flex: 'none', minHeight: 44, padding: 0, background: 'transparent', border: 0, display: 'flex', alignItems: 'center', cursor: a.ready ? 'pointer' : undefined }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, maxWidth: 230, minHeight: 34, padding: '2px 4px 2px 9px', borderRadius: 17, border: '2px ' + (a.ready ? 'solid' : 'dashed') + ' ' + night.mystic,
        background: 'transparent', color: color.card, opacity: a.ready ? 1 : 0.65 }}>
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11.5, lineHeight: 1.1, textAlign: 'left' }}>
          {a.paid ? <span style={{ display: 'block', fontSize: 9.5, letterSpacing: '.07em', color: night.mystic }}>PAY · ANY NUMBER OF TIMES</span> : null}
          {a.label}
        </span>
        <span style={{ flex: 'none', height: 26, padding: '0 9px', borderRadius: 13, background: a.ready ? night.mystic : 'transparent', color: a.ready ? color.ink : night.mystic,
          border: a.ready ? 0 : '1.5px dashed ' + night.mystic, display: 'flex', alignItems: 'center', fontFamily: font.display, fontSize: 14, letterSpacing: '.05em' }}>USE</span>
      </span>
    </button>
  )
}

// ── The ritual circle (replaces the table band) ─────────────────────────────────────────────────────────────────

export interface CircleCard { key: string; card: CardFaceData; powerTag?: number; gone?: boolean }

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
export function RitualCircle({ cards, power, small, note, medal, bought }: {
  cards: CircleCard[]; power: React.ReactNode; small: boolean; note?: string
  /** the seal medal (your score pile, or the turn player's when watching) */
  medal?: { count: number; onOpen: () => void; label: string }
  /** watching: what they just bought */
  bought?: CardFaceData | null
}) {
  const h = small ? 150 : 320, R = small ? 66 : 138, w = small ? 44 : 58, ch = small ? 64 : 86
  // played cards sit on an ellipse that keeps them inside the band: the ring's width, the band's height
  const Ry = Math.min(R, (h - ch) / 2 - (small ? 4 : 8))
  const nodes = [0, 45, 90, 135, 180, 225, 270, 315]
  const ring = (d: number, style: React.CSSProperties) => (
    <div aria-hidden style={{ position: 'absolute', left: '50%', top: '50%', width: d, height: d, borderRadius: '50%', transform: 'translate(-50%, -50%)', ...style }} />
  )
  return (
    <div data-dc="table" style={{ flex: 'none', position: 'relative', height: h, margin: '0 -12px', background: color.ink, backgroundImage: 'radial-gradient(rgba(246,238,219,.07) 1.2px, transparent 1.5px)', backgroundSize: '5px 5px', overflow: 'hidden' }}>
      {ring(2 * R, { border: '1.5px solid rgba(143,211,208,.35)' })}
      {ring(2 * R - (small ? 24 : 40), { border: '1.5px dashed rgba(143,211,208,.5)' })}
      {ring(small ? 80 : 130, { background: 'radial-gradient(circle, rgba(143,211,208,.18), transparent 70%)' })}
      {nodes.map(a => (
        <i key={a} aria-hidden style={{ position: 'absolute', width: 6, height: 6, borderRadius: '50%', background: night.mystic,
          left: `calc(50% + ${Math.round(Math.cos(a * Math.PI / 180) * R) - 3}px)`, top: h / 2 + Math.round(Math.sin(a * Math.PI / 180) * R) - 3 }} />
      ))}
      {/* Full width with the text centred (a box shrunk to the number moved sideways as the digits rolled). The motion
          layer's pop animates the transform of the burst element, so the centring transform is on a wrapper: on the same
          element the pop replaced it and the number jumped off-centre while it played. */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', transform: 'translateY(-54%)', zIndex: 1, pointerEvents: 'none' }}>
        <div data-dc="burst" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Shout size={small ? 58 : 84} style={{ WebkitTextStroke: '2px ' + color.ink, textShadow: '4px 4px 0 ' + color.ink, textAlign: 'center' }}>{power}</Shout>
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
              ? <div aria-label={c.card.name + ', Sealed from here'} style={{ width: w, height: ch, boxSizing: 'border-box', border: '2px dashed rgba(143,211,208,.6)', borderRadius: 4 }} />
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
        <button onClick={medal.onOpen} data-dc={medal.label === 'yours' ? 'scorePile' : undefined} aria-label={'Score pile: ' + medal.count + ' Sealed'}
          style={{ position: 'absolute', zIndex: 30, left: `calc(50% + ${small ? 62 : 112}px)`, top: small ? 78 : h / 2 + 24, width: small ? 48 : 64, height: small ? 48 : 64, padding: 0,
            borderRadius: '50%', background: night.mysticDeep, border: '2.5px solid ' + night.mystic, boxShadow: '3px 3px 0 #000', color: color.white, cursor: 'pointer',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <SealMark size={small ? 16 : 22} />
          <span style={{ fontFamily: font.display, fontSize: small ? 14 : 17, lineHeight: 1, marginTop: 2 }}><RollingNumber value={medal.count} delay={520} /></span>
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
export function HandCardJ({ card, onPress, short, anchor, glow, width = 156 }: { card: CardFaceData; onPress?: () => void; short: boolean; anchor: string; glow?: boolean; width?: number }) {
  const tf = !!card.transformed
  const ink = tf ? color.card : color.ink
  const edge = tf ? night.mystic : color.ink
  return (
    <div role={onPress ? 'button' : undefined} data-dc={anchor || undefined} onClick={onPress} aria-label={card.name + '. ' + card.text}
      className={glow ? 'dc-anim dc-slam dc-ease-snap' : undefined}
      style={{ ...(glow ? mo({ '--d': '320ms', '--k': 1.25, '--ra': '4deg', '--rb': '0deg' }) : {}), flex: 'none', width, height: '100%', scrollSnapAlign: 'start', background: tf ? night.tfCard : typeTint[card.type], color: ink, border: '2px solid ' + edge, borderRadius: 6,
        boxShadow: glow ? '0 0 0 3px ' + night.mystic + ', 0 0 26px rgba(143,211,208,.7)' : tf ? '0 0 0 2px ' + color.ink + ', 3px 3px 0 2px #000' : '3px 3px 0 #000', display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative', cursor: onPress ? 'pointer' : undefined }}>
      {/* the picture takes a good share of the card's height, more on a taller phone */}
      <div style={{ flex: 'none', height: short ? 'max(82px, 38%)' : 'max(112px, 45%)', position: 'relative', borderBottom: '2px solid ' + edge }}>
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

/** README §3 "Your hand": the cards in a row you swipe (gap 8), fading over the right 18%, with page dots. */
export function HandRow({ cards, onCard, short, gap, glow }: {
  cards: { key: string; card: CardFaceData }[]; onCard: (key: string) => void; short: boolean
  /** a card was just Sealed from the hand: a dashed gap where it was (README 06), for as long as the toast */
  gap?: boolean
  /** a card just Transformed into the hand: it pops in with a glow */
  glow?: string
}) {
  const [page, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil((cards.length * 164 - 8) / 330))
  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    const max = el.scrollWidth - el.clientWidth
    setPage(max > 0 ? Math.round((el.scrollLeft / max) * (pages - 1)) : 0)
  }
  return (
    <>
      <div onScroll={onScroll} style={{ flex: '1 1 0', minHeight: 0, display: 'flex', gap: 8, margin: '0 -12px 0 0', paddingRight: 40, paddingBottom: 4, overflowX: 'auto', overflowY: 'hidden',
        scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none',
        WebkitMaskImage: 'linear-gradient(90deg, #000 82%, transparent)', maskImage: 'linear-gradient(90deg, #000 82%, transparent)' }}>
        {gap ? <div aria-label="Sealed from your hand" style={{ flex: 'none', width: 156, height: '100%', boxSizing: 'border-box', border: '2px dashed rgba(143,211,208,.6)', borderRadius: 6 }} /> : null}
        {cards.map(c => <HandCardJ key={c.key} card={c.card} anchor={'hand:' + c.key} short={short} glow={glow === c.key} onPress={() => onCard(c.key)} />)}
      </div>
      {pages > 1 ? (
        <div aria-hidden style={{ flex: 'none', display: 'flex', gap: 5, justifyContent: 'center', marginTop: -4 }}>
          {Array.from({ length: pages }, (_, i) => <i key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: i === page ? color.card : color.muted, display: 'block' }} />)}
        </div>
      ) : null}
    </>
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
    <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 10.5, lineHeight: 1.15, color: color.mutedOnInk, textAlign: 'center', whiteSpace: 'nowrap', marginTop: 6, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>
      <b style={{ color: color.card, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase' }}>{name}</b><br />{line}
    </span>
  )
  const tile = (key: string, body: React.ReactNode, onPress?: () => void, aria?: string) => (
    <div key={key} data-dc={key} role={onPress ? 'button' : undefined} aria-label={aria} onClick={onPress}
      style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, paddingTop: 2, cursor: onPress ? 'pointer' : undefined }}>{body}</div>
  )
  return (
    <div style={{ flex: 'none', display: 'flex', gap: 6, height: 104 }}>
      {p.sv ? tile('superVillain', <>
        <NemesisRing card={p.sv.card} faceDown={p.sv.faceDown} cost={p.sv.cost} affordable={p.sv.affordable} />
        {label(p.sv.faceDown || !p.sv.card ? 'Next villain' : p.sv.card.name, p.sv.faceDown || !p.sv.card ? `Face down · ${p.sv.count} left` : `Level ${p.sv.card.level ?? '?'} of 4`)}
      </>, p.sv.card && !p.sv.faceDown ? () => p.onOpen('superVillain') : undefined, 'The Super-Villain')
        : tile('superVillain', label('No villains', 'left'))}
      {p.ritual ? tile('kick', <><Pile face={p.ritual.face} count={'×' + p.ritual.count} />{label('Ritual', `${p.ritual.face.cost} · +2, Surge`)}</>, () => p.onOpen('kick'), 'Mystic Ritual')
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
          <div style={{ width: 86, height: 86, flex: 'none', borderRadius: '50%', border: '2px dashed ' + color.muted, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
            fontFamily: font.body, fontWeight: 700, fontSize: 11, lineHeight: 1.15, color: color.muted, padding: 8, boxSizing: 'border-box' }}>Nothing Sealed yet</div>
        )}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontFamily: font.display, fontSize: 30, lineHeight: 1, color: color.ink }}>{vp} VP</span>
            <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, letterSpacing: '.08em', color: color.muted }}>{types} TYPE{types === 1 ? '' : 'S'}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px 10px' }}>
            {[...kinds.entries()].map(([t, n]) => (
              <span key={t} style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.body, fontWeight: 600, fontSize: 11.5, color: color.ink }}>
                <i style={{ width: 10, height: 10, borderRadius: 2, background: typeColor[t], border: '1.5px solid ' + color.ink, display: 'block' }} />{(typeLabel[t] || 'No type')} {n}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.3, color: color.muted }}>
        Out of your deck for good. Counts at the end. Super-Villains count as Villains.
      </div>
      <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 6 }}>
        {rows.map(r => (
          <button key={r.key} onClick={() => onCard(r.key)} aria-label={r.card.name + ', ' + r.how}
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
            <button onClick={onClose} style={{ minHeight: 44, padding: '0 6px', background: 'transparent', border: 0, color: color.card, fontFamily: font.body, fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>Close ✕</button>
          </div>
          <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.3, color: color.mutedOnInk }}>
            Shared, open to everyone, not for sale. A card comes out only when its other side Transforms.
          </div>
          <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 12 }}>
            {rows.map(r => (
              <button key={r.key} onClick={() => onCard(r.key)} aria-label={r.card.name + ', ' + r.where}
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

// ── 08 · A card read in full: the same card, small ──────────────────────────────────────────────────────────────

/** README 08: under a card read in full, the same card as it looks in your hand, on the circle and in the Line-Up. */
export function SameCardSmall({ card }: { card: CardFaceData }) {
  return (
    <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.1em', color: color.mutedOnInk }}>THE SAME CARD, SMALL</div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 178 }}>
        <div style={{ width: 118, height: 178, flex: 'none' }}><HandCardJ card={card} short anchor="" width={118} /></div>
        <CardFace card={card} variant="mini" style={{ width: 58, height: 86 }} />
        <div style={{ flex: 1, minWidth: 0, height: 48, display: 'flex' }}><CardFace card={card} variant="row" buy={false} style={{ height: 48 }} /></div>
      </div>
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
              <button key={c.id} onClick={p.waitingFor ? undefined : () => p.onSelect(c.id)} aria-pressed={on} aria-label={c.name + '. ' + c.text}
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
            : p.selected ? <PrimaryButton onPress={p.onKeep}>KEEP {(p.choices.find(c => c.id === p.selected)?.name ?? '').toUpperCase()}</PrimaryButton>
            : <WaitingButton>PICK ONE</WaitingButton>}
        </BottomBar>
      </DcFrame>
    </div>
  )
}

// ── 05 · Transforming / Reverting ───────────────────────────────────────────────────────────────────────────────

/** The moment, over the hand: the old card dims and drops into your score pile; the new one rises, with its glow
 *  (Transform) or plain (Revert). Waits for the button. Reduced motion: motion-dc.css drops the travel. */
export function TransformView(p: { kind: 'transform' | 'revert'; from: CardFaceData; to: CardFaceData | null; captions: string[]; action: string; onDone: () => void }) {
  const tf = p.kind === 'transform'
  const short = viewH() < 740
  return (
    <div role="alertdialog" aria-label={(tf ? 'Transform: ' : 'Revert: ') + p.from.name} style={{ position: 'fixed', inset: 0, zIndex: 47, overflow: 'hidden', background: night.ground }}>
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
          {/* README §5: the old card dims (+200) and drops away (+480); the new one rises from the circle's centre (+760,
              snap). Each card's place and tilt are on a wrapper, never on the element that animates: an animated transform
              replaces an inline one, which dropped the tilt mid-move and snapped it back after (the "skipped frames"). */}
          <div style={{ position: 'absolute', left: 4, top: '18%', transform: 'rotate(-13deg)' }}>
            <div className="dc-anim dc-dim dc-ease-out" style={mo({ '--d': '280ms', '--t': '200ms' })}>
              <div className="dc-anim dc-sink dc-ease-in dc-fwd" style={mo({ '--d': '360ms', '--t': '480ms', '--y': '150px' })}>
                <CardFace card={p.from} variant="mini" style={{ width: short ? 96 : 116, height: short ? 150 : 180 }} />
              </div>
            </div>
          </div>
          {p.to ? (
            <div style={{ position: 'absolute', right: 0, top: '4%', bottom: '4%', display: 'flex', alignItems: 'center', transform: 'rotate(3deg)' }}>
              {/* Transform: the new card rises from the circle's centre; Revert: out of the seal medal (README §5) */}
              <div className={'dc-anim dc-fly ' + (tf ? 'dc-ease-snap' : 'dc-ease-out')} style={{ display: 'flex', maxHeight: '100%', ...mo(tf
                ? { '--d': '420ms', '--t': '760ms', '--k0': 0.6, '--o0': 0, '--dx': '-60px', '--dy': '40px' }
                : { '--d': '420ms', '--t': '760ms', '--k0': 0.2, '--o0': 0.2, '--dx': '-210px', '--dy': '230px' }) }}>
                <CardFace card={p.to} variant="full" sfx={false} style={{ width: short ? 190 : 214, maxHeight: '100%',
                  boxShadow: tf ? '0 0 0 4px rgba(143,211,208,.35), 0 0 46px rgba(143,211,208,.55)' : '0 0 0 4px rgba(246,238,219,.25)' }} />
              </div>
            </div>
          ) : (
            <div style={{ position: 'absolute', right: 10, top: '35%', width: 180, fontFamily: font.display, fontSize: 22, lineHeight: 1.1, color: night.mystic, textAlign: 'center' }}>NOTHING TO GAIN: NONE LEFT</div>
          )}
          {/* the seal medal, hot: the old card drops into it (Transform), the base card rises out of it (Revert) */}
          <div aria-hidden style={{ position: 'absolute', left: 24, bottom: 4, zIndex: 3 }}>
            <div className="dc-anim dc-pop dc-ease-snap" style={{ width: 64, height: 64, borderRadius: '50%', background: night.mysticDeep, border: '2.5px solid ' + night.mystic,
              boxShadow: '0 0 0 6px rgba(143,211,208,.25), 0 0 0 12px rgba(143,211,208,.1), 3px 3px 0 #000', display: 'flex', alignItems: 'center', justifyContent: 'center',
              ...mo({ '--d': '320ms', '--t': tf ? '840ms' : '700ms', '--kp': 1.18 }) }}><SealMark size={26} /></div>
          </div>
        </div>
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 7 }}>
          {p.captions.map((c, i) => (
            <div key={i} className="dc-anim dc-rise dc-ease-out" style={{ fontFamily: font.body, fontWeight: 700, fontSize: 13.5, lineHeight: 1.2, ...mo({ '--d': '200ms', '--t': `${1080 + 60 * i}ms` }) }}>{c}</div>
          ))}
        </div>
        <BottomBar><PrimaryButton onPress={p.onDone}>{p.action}</PrimaryButton></BottomBar>
      </DcFrame>
    </div>
  )
}

// ── 06 · Sealed ─────────────────────────────────────────────────────────────────────────────────────────────────

/** SEALED · CARD over the hand label, for 1.6 s; several at once share one ("3 SEALED"). */
export function SealToast({ title, line }: { title: string; line: string }) {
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
