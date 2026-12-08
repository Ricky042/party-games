// The travelling pieces: drawn in MotionRoot's ghost layer, placed by measured boxes (anchors.ts), moved by the
// motion-dc.css classes. Plain props only. Each one plays once from the moment it mounts.
import React, { useLayoutEffect, useRef } from 'react'
import type { CardFaceData } from '../types'
import type { Box, Ease, Vars } from './anchors'
import { centre, cssVars, px, travelIn, travelOut } from './anchors'
import { CardFace } from '../CardFace'
import { HeroDisc } from '../marks'
import { LocationPill } from '../LocationChips'
import type { HeroId } from '../types'
import { RaysLayer, Shout } from '../Frame'
import { color, font, night, radius } from '../tokens'
import { SealMark } from '../jldMarks'
import { useDcNight } from '../night'

export const place = (b: Box): React.CSSProperties => ({ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h })
const anim = (kf: string, _d: number, _t = 0, ease: Ease = 'out', fwd = false) => `dc-anim dc-${kf} dc-ease-${ease}${fwd ? ' dc-fwd' : ''}`
const timing = (d: number, t = 0, v: Vars = {}) => cssVars({ '--d': d + 'ms', '--t': t + 'ms', ...v })
/** A box of w × h centred on a point. */
export const boxAt = (p: { x: number; y: number }, w: number, h: number): Box => ({ x: p.x - w / 2, y: p.y - h / 2, w, h })

/** The five-point star on a card back (the VP mark's shape). */
export const STAR_PATH = 'M12.00 2.30L14.59 9.24L21.99 9.56L16.18 14.16L18.17 21.29L12.00 17.20L5.83 21.29L7.82 14.16L2.01 9.56L9.41 9.24Z'

/** The card back: ink with gold halftone and a gold star, as the face-down Super-Villain on the rack. */
export function CardBack({ style }: { style?: React.CSSProperties }) {
  const dark = useDcNight()
  if (dark) return (
    <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', border: '2px solid ' + color.ink, borderRadius: radius.mini, boxShadow: '2px 3px 0 rgba(0,0,0,.35)',
      background: 'repeating-conic-gradient(#2b2119 0 8deg, #3d3127 8deg 16deg)', display: 'flex', alignItems: 'center', justifyContent: 'center', ...style }}>
      <i style={{ width: '42%', aspectRatio: '1 / 1', borderRadius: '50%', border: '2px solid ' + night.mystic, boxShadow: '0 0 8px rgba(143,211,208,.5)', display: 'block' }} />
    </div>
  )
  return (
    <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', background: color.ink, border: '2px solid ' + color.ink, borderRadius: radius.mini,
      backgroundImage: 'radial-gradient(circle, rgba(244,205,75,.45) 1.4px, transparent 1.8px)', backgroundSize: '6px 6px', boxShadow: '2px 3px 0 rgba(0,0,0,.35)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', ...style }}>
      <svg viewBox="0 0 24 24" aria-hidden style={{ width: '58%', height: '58%', maxWidth: 90, maxHeight: 90 }}>
        <path d={STAR_PATH} fill={color.gold} stroke={color.card} strokeWidth={1.2} strokeLinejoin="round" />
      </svg>
    </div>
  )
}

/** A copy of what was on screen (taken at the tap), filling its box: the card keeps the exact look it had. */
export function Copy({ el }: { el: HTMLElement }) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const k = el.cloneNode(true) as HTMLElement
    Object.assign(k.style, { position: 'relative', left: '0', top: '0', margin: '0', width: '100%', height: '100%', transform: 'none', visibility: '' })
    box.current?.appendChild(k)
    for (const x of [k, ...k.querySelectorAll<HTMLElement>('[data-scroll-x]')]) if (x.dataset.scrollX) x.scrollLeft = +x.dataset.scrollX
    return () => { k.remove() }
  }, [el])
  return <div ref={box} style={{ width: '100%', height: '100%' }} />
}

type BodyVariant = 'mini' | 'row' | 'tile' | 'full'
function Body({ card, variant, buy }: { card?: CardFaceData; variant: BodyVariant; buy?: boolean }) {
  if (card && variant === 'full') return <CardFace card={card} variant="full" sfx={false} style={{ width: '100%', height: '100%', maxHeight: '100%', minHeight: 0 }} />
  return card ? <CardFace card={card} variant={variant} buy={buy} style={{ width: '100%', height: '100%', maxHeight: 'none', minHeight: 0 }} /> : <CardBack />
}

/**
 * A card travelling on a lifted curve between two measured boxes. mode 'in': drawn at `to`, arriving from `from`
 * (hold the real card at `to` until it lands). mode 'out': drawn at `from`, leaving for `to` and shrinking into it.
 * No `card` = a card back.
 */
export function FlyingCard({ card, variant = 'mini', from, to, mode = 'in', dur = 420, delay = 0, r0 = 0, r1 = 0, lift = 40, ease, body, children }: {
  card?: CardFaceData; variant?: BodyVariant; from: Box; to: Box; mode?: 'in' | 'out'; dur?: number; delay?: number
  r0?: number; r1?: number; lift?: number; ease?: Ease
  /** drawn instead of the card face (the Location pill) */
  body?: React.ReactNode
  children?: React.ReactNode
}) {
  const at = mode === 'in' ? to : from
  const v = mode === 'in' ? travelIn(from, to) : travelOut(from, to)
  return (
    <div className={anim(mode === 'in' ? 'arc' : 'arc-out', dur, delay, ease ?? (mode === 'in' ? 'out' : 'in'), mode === 'out')}
      style={{ ...place(at), zIndex: 2, willChange: 'transform, opacity', ...timing(dur, delay, { ...v, '--r0': r0 + 'deg', '--r1': r1 + 'deg', '--lift': px(lift) }) }}>
      {body ?? <Body card={card} variant={variant} />}
      {children}
    </div>
  )
}

/** The Location pill flying (or sitting) in a box. */
export function PillBody({ card }: { card: CardFaceData }) {
  return <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><LocationPill card={card} /></div>
}

/** A gold tag that slams in at `at`, holds, then either travels to `to` (a hero's +Power to the count) or floats
 *  off (a draw: "THE WATCHTOWER · DRAW 1"). */
export function BonusTag({ text, at, to, delay = 0, hold = 380, dur = 380, size = 16 }: { text: string; at: { x: number; y: number }; to?: { x: number; y: number }; delay?: number; hold?: number; dur?: number; size?: number }) {
  const tag = <div style={{ background: color.gold, color: color.ink, border: '2px solid ' + color.ink, borderRadius: 999, fontFamily: font.display, fontSize: size, letterSpacing: '.04em', padding: '2px 10px 1px', whiteSpace: 'nowrap', boxShadow: '2px 2px 0 ' + color.ink }}>{text}</div>
  const slam = <div className={anim('slam', 200, delay, 'snap')} style={timing(200, delay, { '--k': 1.6, '--ra': '-6deg', '--rb': '0deg' })}>{tag}</div>
  if (to) {
    return (
      <div className={anim('fade-out', 140, delay + hold + dur, 'in', true)} style={{ position: 'absolute', left: to.x, top: to.y, zIndex: 6, ...timing(140, delay + hold + dur) }}>
        <div style={{ transform: 'translate(-50%,-50%)' }}>
          <div className={anim('arc', dur, delay + hold, 'out')} style={{ willChange: 'transform', ...timing(dur, delay + hold, { '--dx': px(at.x - to.x), '--dy': px(at.y - to.y), '--k0': 1, '--kz': 1.2, '--lift': '40px', '--o0': 1 }) }}>{slam}</div>
        </div>
      </div>
    )
  }
  return (
    <div style={{ position: 'absolute', left: at.x, top: at.y, zIndex: 6 }}>
      <div style={{ transform: 'translate(-50%,-50%)' }}>
        <div className={anim('sink', 320, delay + hold, 'in', true)} style={timing(320, delay + hold, { '--y': '-26px' })}>{slam}</div>
      </div>
    </div>
  )
}

/** A card that sits where it is (it already arrived), then optionally leaves on a curve. Weakness, BOUGHT!, DEFEATED!. */
export function HeldCard({ card, variant = 'mini', buy, copy, box, leaveTo, leaveAt = 600, leaveDur = 360, squash = false, shake, spin, children }: {
  card?: CardFaceData; variant?: BodyVariant
  /** a build-up: it trembles harder and harder from shake.at for shake.dur */
  shake?: { at: number; dur: number }
  /** it spirals as it leaves: turns this far (deg) */
  spin?: number
  /** drawn as an affordable Line-Up card (with its BUY button), as it was when it was bought */
  buy?: boolean
  /** a copy of the card as it was drawn (taken at the tap): shown in place of a freshly drawn face */
  copy?: HTMLElement
  box: Box; leaveTo?: Box; leaveAt?: number; leaveDur?: number; squash?: boolean; children?: React.ReactNode
}) {
  const body = <div className={squash ? anim('squash', 160, 0, 'snap') : undefined} style={{ width: '100%', height: '100%', position: 'relative' }}>{copy ? <Copy el={copy} /> : <Body card={card} variant={variant} buy={buy} />}{children}</div>
  const inner = shake ? <div className={anim('tremble', shake.dur, shake.at, 'linear')} style={{ width: '100%', height: '100%', ...timing(shake.dur, shake.at) }}>{body}</div> : body
  if (!leaveTo) return <div style={{ ...place(box), zIndex: 2 }}>{inner}</div>
  return (
    <div className={anim('arc-out', leaveDur, leaveAt, 'in', true)} style={{ ...place(box), zIndex: 2, willChange: 'transform, opacity', ...timing(leaveDur, leaveAt, { ...travelOut(box, leaveTo), '--lift': '30px', ...(spin ? { '--r1': '0deg', '--r0': spin + 'deg' } : {}) }) }}>{inner}</div>
  )
}

/** A stamp (red frame on card stock: BOUGHT!, DEFEATED!, BLOCKED!) slammed on at an angle. */
export function Stamp({ text, at, size = 26, delay = 0, rb = -10, tone = color.stamp }: { text: string; at: { x: number; y: number }; size?: number; delay?: number; rb?: number
  /** the frame and ink colour (red; a returned Weakness's is green) */
  tone?: string }) {
  return (
    <div style={{ position: 'absolute', left: at.x, top: at.y, transform: 'translate(-50%,-50%)', zIndex: 4 }}>
      <div className={anim('slam', 200, delay, 'snap')} style={timing(200, delay, { '--k': 2.2, '--ra': rb - 12 + 'deg', '--rb': rb + 'deg' })}>
        <div style={{ border: '3px solid ' + tone, color: tone, background: color.card, fontFamily: font.display, fontSize: size, letterSpacing: '.06em', padding: '3px 10px 1px', whiteSpace: 'nowrap', transform: `rotate(${rb}deg)` }}>{text}</div>
      </div>
    </div>
  )
}

/** A sound-effect word (POW! UGH RRRIP! CLANG! KA-BOOM SHUFFLE!): slams, wobbles, then fades out at `out`. */
export function Sfx({ text, at, size = 44, delay = 0, rb = -8, out = 700, mystic = false }: { text: string; at: { x: number; y: number }; size?: number; delay?: number; rb?: number; out?: number
  /** Justice League Dark: in mystic ink (a teal fill, the ink stroke, a misregistered shadow) */
  mystic?: boolean }) {
  return (
    <div className={anim('fade-out', 200, delay + out, 'in', true)} style={{ position: 'absolute', left: at.x, top: at.y, zIndex: 5, ...timing(200, delay + out) }}>
      <div style={{ transform: 'translate(-50%,-50%)' }}>
        <div className={anim('wobble', 320, delay + 220, 'out')} style={timing(320, delay + 220, { '--rb': rb + 'deg' })}>
          <Shout size={size} className={anim('slam', 220, delay, 'snap')} style={{ whiteSpace: 'nowrap', ...(mystic ? { color: night.mystic, textShadow: '3px 3px 0 ' + night.mysticDeep + ', 5px 4px 0 ' + color.ink } : {}), ...timing(220, delay, { '--k': 1.9, '--ra': rb - 16 + 'deg', '--rb': rb + 'deg' }) }}>{text}</Shout>
        </div>
      </div>
    </div>
  )
}

/** A small tag that floats up and fades: +3 POWER, −1 VP, OOF, BLOCKED. */
/** Cards turned over from a deck, for everyone: a panel in the middle of the screen with what did it, each card (big
 *  enough to read), whose it was and what came of it. Rises in, holds, fades at `life`. */
export function ShowPanel({ title, cards, life }: { title: string; cards: { card: CardFaceData; owner: string; note?: string }[]; life: number }) {
  const one = cards.length === 1
  return (
    <div data-dc-show="" style={{ position: 'absolute', left: 12, right: 12, top: '50%', transform: 'translateY(-50%)', zIndex: 8, display: 'flex', justifyContent: 'center' }}>
      <div className={anim('fade-out', 260, life - 260, 'in', true)} style={{ width: '100%', maxWidth: one ? 300 : 420, ...timing(260, life - 260) }}>
        <div className={anim('rise', 260, 0, 'out')} style={{ background: color.card, border: '3px solid ' + color.ink, borderRadius: radius.cover, boxShadow: '5px 5px 0 ' + color.ink,
          padding: '8px 10px 10px', display: 'flex', flexDirection: 'column', gap: 6, ...timing(260, 0, { '--y': '24px' }) }}>
          <div style={{ fontFamily: font.display, fontSize: 22, letterSpacing: '.04em', lineHeight: 1, textAlign: 'center', color: color.ink }}>{title.toUpperCase()} REVEALS</div>
          <div style={{ display: 'grid', gridTemplateColumns: one ? '1fr' : '1fr 1fr', gap: 8 }}>
            {cards.map((c, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11.5, letterSpacing: '.06em', color: color.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.owner.toUpperCase()}</div>
                <CardFace card={c.card} variant="tile" style={{ height: one ? 150 : 112 }} />
                {c.note ? <div style={{ alignSelf: 'flex-start', background: color.ink, color: color.card, fontFamily: font.body, fontWeight: 700, fontSize: 12, lineHeight: 1.2, padding: '2px 6px', borderRadius: 3 }}>{c.note}</div> : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Hands revealed (Sinestro, Deathstroke, Parallax, The Anti-Monitor appearing; Darkseid's Villain; Brainiac's card from
 *  each hand): the show panel with a row per player, their cards small and side by side. A card that counts for
 *  something (a Hero for Sinestro) has a gold ring and says so; when some do, the rest are dimmed. Built from the show
 *  panel's parts at the user's request: a whole hand doesn't fit the panel's two big cards a row. */
export function HandShowPanel({ title, rows, life }: { title: string; rows: { owner: string; cards: { card: CardFaceData; note?: string }[] }[]; life: number }) {
  const marked = rows.some(r => r.cards.some(c => c.note))
  return (
    <div data-dc-show="" style={{ position: 'absolute', left: 8, right: 8, top: '50%', transform: 'translateY(-50%)', zIndex: 8, display: 'flex', justifyContent: 'center' }}>
      <div className={anim('fade-out', 260, life - 260, 'in', true)} style={{ width: '100%', maxWidth: 440, ...timing(260, life - 260) }}>
        <div className={anim('rise', 260, 0, 'out')} style={{ background: color.card, border: '3px solid ' + color.ink, borderRadius: radius.cover, boxShadow: '5px 5px 0 ' + color.ink,
          padding: '8px 10px 10px', display: 'flex', flexDirection: 'column', gap: 8, ...timing(260, 0, { '--y': '24px' }) }}>
          <div style={{ fontFamily: font.display, fontSize: 22, letterSpacing: '.04em', lineHeight: 1, textAlign: 'center', color: color.ink }}>{title.toUpperCase()} · REVEALED</div>
          {rows.map((r, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
              <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 11.5, letterSpacing: '.06em', color: color.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.owner.toUpperCase()}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, containerType: 'inline-size' }}>
                {r.cards.map((c, k) => (
                  <div key={k} style={{ flex: '0 0 auto', width: 'clamp(44px, calc((100cqw - 30px) / 6), 62px)', display: 'flex', flexDirection: 'column', gap: 2, opacity: marked && !c.note ? 0.5 : 1 }}>
                    <div style={{ borderRadius: 4, boxShadow: c.note ? '0 0 0 2.5px ' + color.gold + ', 2px 2px 0 2.5px ' + color.ink : undefined }}>
                      <CardFace card={c.card} variant="mini" style={{ width: '100%', aspectRatio: '62 / 86', height: 'auto' }} />
                    </div>
                    {c.note ? <div style={{ alignSelf: 'stretch', textAlign: 'center', background: color.ink, color: color.gold, fontFamily: font.body, fontWeight: 700, fontSize: 9.5, lineHeight: 1.15, padding: '1px 2px', borderRadius: 3 }}>{c.note}</div> : null}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function FloatTag({ text, at, delay = 0, dark = false }: { text: string; at: { x: number; y: number }; delay?: number; dark?: boolean }) {
  return (
    <div style={{ position: 'absolute', left: at.x, top: at.y, transform: 'translate(-50%,-100%)', zIndex: 6 }}>
      <div className={anim('float', 900, delay, 'out', true)} style={{ opacity: 0, ...timing(900, delay) }}>
        <div style={{ background: dark ? color.ink : color.gold, color: dark ? color.card : color.ink, border: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', padding: '2px 7px 1px', whiteSpace: 'nowrap' }}>{text}</div>
      </div>
    </div>
  )
}

/** A tag travelling on a curve from one point to another, then gone: +5 POWER from the card to the count, +1 BATMAN
 *  from the hero. */
export function TravelTag({ text, from, to, delay = 0, dur = 380, dark = false }: { text: string; from: { x: number; y: number }; to: { x: number; y: number }; delay?: number; dur?: number; dark?: boolean }) {
  return (
    <div className={anim('fade-out', 140, delay + dur, 'in', true)} style={{ position: 'absolute', left: to.x, top: to.y, zIndex: 6, ...timing(140, delay + dur) }}>
      <div style={{ transform: 'translate(-50%,-50%)' }}>
        <div className={anim('arc', dur, delay, 'out')} style={{ willChange: 'transform, opacity', ...timing(dur, delay, { '--dx': px(from.x - to.x), '--dy': px(from.y - to.y), '--k0': 0.7, '--kz': 1.35, '--lift': '46px', '--o0': 0 }) }}>
          <div style={{ background: dark ? color.ink : color.gold, color: dark ? color.card : color.ink, border: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', padding: '2px 7px 1px', whiteSpace: 'nowrap', boxShadow: '2px 2px 0 ' + color.ink }}>{text}</div>
        </div>
      </div>
    </div>
  )
}

/** A ring bursting out: halftone ring (gold), ink splat, grey puff. */
export function Ring({ at, size, delay = 0, tone = 'gold', dur = 480 }: { at: { x: number; y: number }; size: number; delay?: number; tone?: 'gold' | 'ink' | 'puff' | 'mystic'; dur?: number }) {
  // mystic: Justice League Dark's seal medal pulsing (README §5, Seal)
  const bg = tone === 'mystic' ? 'radial-gradient(circle, transparent 54%, rgba(143,211,208,.55) 56%, rgba(143,211,208,.55) 66%, transparent 68%)'
    : tone === 'gold' ? 'radial-gradient(circle, ' + color.gold + ' 2px, transparent 2.6px) 0 0 / 8px 8px'
    : tone === 'ink' ? 'radial-gradient(circle, ' + color.ink + ' 0 40%, transparent 41%)' : 'radial-gradient(circle, rgba(111,101,90,.75) 0 45%, transparent 46%)'
  return (
    // never takes a tap: on a wide screen the reveal's ring (1.1 × the width) lay over its OK button (#277)
    <div aria-hidden className={anim('ring', dur, delay, 'out', true)} style={{ ...place(boxAt(at, size, size)), borderRadius: '50%', background: bg, opacity: 0, zIndex: 1, pointerEvents: 'none',
      ...(tone === 'gold' ? { WebkitMaskImage: 'radial-gradient(circle, transparent 38%, #000 40%, #000 68%, transparent 70%)', maskImage: 'radial-gradient(circle, transparent 38%, #000 40%, #000 68%, transparent 70%)' } : {}),
      ...timing(dur, delay, { '--kr': 1.8 }) }} />
  )
}

/** An ink ring pulsing out twice from a token: whose turn it is now. */
export function Beacon({ at, size = 40, delay = 0 }: { at: { x: number; y: number }; size?: number; delay?: number }) {
  return <div className={anim('beacon', 600, delay, 'out') + ' dc-x2'} style={{ ...place(boxAt(at, size, size)), borderRadius: '50%', border: '3px solid ' + color.ink, opacity: 0, ...timing(600, delay) }} />
}

/** A line drawn on between two points (an attack from one token to another; the crack across a defeated villain). */
export function ZipLine({ from, to, delay = 0, dur = 280, width = 4, tone = color.alarm }: { from: { x: number; y: number }; to: { x: number; y: number }; delay?: number; dur?: number; width?: number; tone?: string }) {
  const mx = (from.x + to.x) / 2, my = Math.min(from.y, to.y) + 26
  return (
    <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', zIndex: 3 }}>
      <path d={`M${from.x} ${from.y} Q${mx} ${my} ${to.x} ${to.y}`} pathLength={1} strokeDasharray="1" fill="none" stroke={color.ink} strokeWidth={width + 3} strokeLinecap="round"
        className={anim('zip', dur, delay)} style={{ strokeDashoffset: 1, ...timing(dur, delay) }} />
      <path d={`M${from.x} ${from.y} Q${mx} ${my} ${to.x} ${to.y}`} pathLength={1} strokeDasharray="1" fill="none" stroke={tone} strokeWidth={width} strokeLinecap="round"
        className={anim('zip', dur, delay)} style={{ strokeDashoffset: 1, ...timing(dur, delay) }} />
    </svg>
  )
}

/** Lightning from one point to another (a Surge off your table): a jagged bolt strikes down, flickers, and goes. */
export function Bolt({ from, to, delay = 0, dur = 520, hold = 260 }: { from: { x: number; y: number }; to: { x: number; y: number }; delay?: number; dur?: number; hold?: number }) {
  const swing = [0, -24, 18, -30, 26, -18, 14, 0]
  const at = (i: number) => {
    const f = i / (swing.length - 1)
    return { x: from.x + (to.x - from.x) * f + swing[i], y: from.y + (to.y - from.y) * f }
  }
  const main = swing.map((_, i) => { const p = at(i); return (i ? 'L' : 'M') + p.x + ' ' + p.y }).join(' ')
  // forks off the bolt's corners
  const fork = (i: number, dx: number) => { const p = at(i), q = at(i + 1); return `M${p.x} ${p.y} L${p.x + dx} ${(p.y + q.y) / 2} L${p.x + dx * 1.5} ${q.y}` }
  const stroke = (d: string, width: number, tone: string, t = delay) => (
    <path d={d} pathLength={1} strokeDasharray="1" fill="none" stroke={tone} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"
      className={anim('zip', dur, t)} style={{ strokeDashoffset: 1, ...timing(dur, t) }} />
  )
  const forks = [fork(1, 34), fork(3, -40), fork(5, 36)]
  return (
    <div className={anim('fade-out', 220, delay + dur + hold, 'in', true)} style={{ position: 'absolute', inset: 0, zIndex: 3, ...timing(220, delay + dur + hold) }}>
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
        {forks.map((d, i) => <g key={i}>{stroke(d, 7, color.ink, delay + 120 + i * 90)}{stroke(d, 3.5, night.mystic, delay + 120 + i * 90)}</g>)}
        {stroke(main, 26, 'rgba(143,211,208,.3)')}
        {stroke(main, 14, color.ink)}
        {stroke(main, 9, night.mystic)}
        {stroke(main, 3.5, '#ffffff')}
      </svg>
    </div>
  )
}

/** A card read in full going back to its place: it travels and shrinks there, turning over on the way, so the big card
 *  turns edge-on and the small one, drawn as that place draws it, turns in. */
export function TurnBackCard({ from, to, big, tile, dur }: { from: Box; to: Box; big: HTMLElement; tile: HTMLElement; dur: number }) {
  const k = to.w / Math.max(1, from.w)
  // the turn starts at once and goes edge-on well before the halfway mark, so it reads as one move with the shrinking; the
  // second half leaves edge-on at the speed the first arrived (225° per dur, a slope of 1.5 here), then eases in to land
  const first = dur * 0.4, second = dur - first
  return (
    <div className={anim('arc', dur, 0, 'out')} style={{ ...place(to), zIndex: 2, willChange: 'transform, opacity', ...timing(dur, 0, { ...travelIn(from, to), '--o0': 1, '--lift': '16px' }) }}>
      <div style={{ position: 'absolute', inset: 0, perspective: 900 }}>
        <div className={anim('flip-a', first, 0, 'linear', true)} style={{ position: 'absolute', inset: 0, willChange: 'transform', ...timing(first, 0) }}>
          <div style={{ position: 'absolute', left: '50%', top: '50%', width: from.w, height: from.h, transform: `translate(-50%, -50%) scale(${k})` }}><Copy el={big} /></div>
        </div>
        <div className={anim('flip-b', second, first, 'out')} style={{ position: 'absolute', inset: 0, willChange: 'transform', ...timing(second, first, { '--dc-ease': 'cubic-bezier(.33,.5,.5,1)' }) }}><Copy el={tile} /></div>
      </div>
    </div>
  )
}

/** A card milled off the top of your deck: it lifts off the deck face down, turns over on the way so you read what
 *  went, and lands face up on your discard pile (drawn at `to`, arriving from `from`). */
export function MillCard({ card, from, to, dur = 520, delay = 0 }: { card: CardFaceData; from: Box; to: Box; dur?: number; delay?: number }) {
  // dc-arc covers most of its travel in the first third, so the turn runs in that stretch and it sinks from 40%
  const first = Math.round(dur * 0.15), second = Math.round(dur * 0.15), sink = Math.round(dur * 0.4)
  // once landed it sinks into the pile (fades), so it never sits over the pile's own text
  return (
    <div className={anim('fade-out', 140, delay + sink, 'in', true)} style={{ position: 'absolute', inset: 0, zIndex: 3, pointerEvents: 'none', ...timing(140, delay + sink) }}>
    <div className={anim('arc', dur, delay, 'out')} style={{ ...place(to), zIndex: 3, willChange: 'transform, opacity', ...timing(dur, delay, { ...travelIn(from, to), '--o0': 1, '--lift': '56px', '--kz': 1.35, '--r0': '-8deg' }) }}>
      <div style={{ position: 'absolute', inset: 0, perspective: 700 }}>
        <div className={anim('flip-a', first, delay, 'in', true)} style={{ position: 'absolute', inset: 0, willChange: 'transform', ...timing(first, delay) }}><CardBack /></div>
        <div className={anim('flip-b', second, delay + first, 'out')} style={{ position: 'absolute', inset: 0, willChange: 'transform', ...timing(second, delay + first) }}>
          <CardFace card={card} variant="mini" style={{ width: '100%', height: '100%', maxHeight: 'none', minHeight: 0 }} />
        </div>
      </div>
    </div>
    </div>
  )
}

/** A copy of the screen you were on, as the next one comes in: under it (nothing to do), or sliding off it (`leave`),
 *  or fading (`fade`). */
export function ScreenCopy({ el, how, dur }: { el: HTMLElement; how?: 'leave' | 'fade'; dur: number }) {
  const v = how === 'leave' ? { '--dx': '100%', '--k0': 1, '--o0': 1 } : { '--dx': '0px', '--k0': 1.04, '--o0': 0 }
  return (
    <div className={how ? anim('away', dur, 0, 'in', true) : undefined} style={{ position: 'absolute', inset: 0, zIndex: 1, ...timing(dur, 0, v) }}><Copy el={el} /></div>
  )
}

/** A card torn in two: the halves jolt, then fall away turning (Destroyed). */
export function TornCard({ card, variant = 'mini', box, delay = 160 }: { card: CardFaceData; variant?: BodyVariant; box: Box; delay?: number }) {
  const half = (side: 'l' | 'r') => (
    <div className={anim('tear-' + side, 600, delay, 'drop', true)} style={{ position: 'absolute', inset: 0, clipPath: side === 'l' ? 'polygon(0 0, 54% 0, 46% 30%, 55% 55%, 44% 78%, 52% 100%, 0 100%)' : 'polygon(54% 0, 100% 0, 100% 100%, 52% 100%, 44% 78%, 55% 55%, 46% 30%)', ...timing(600, delay) }}>
      <Body card={card} variant={variant} />
    </div>
  )
  return <div style={{ ...place(box), zIndex: 2 }}>{half('l')}{half('r')}</div>
}

/** A white sheen sweeping once across a box (bought, refilled, dealt). */
export function Glint({ box, delay = 0, round = radius.tile }: { box: Box; delay?: number; round?: number }) {
  return (
    <div style={{ ...place(box), overflow: 'hidden', borderRadius: round, zIndex: 3 }}>
      <div className={anim('glint', 420, delay, 'out', true)} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '40%', opacity: 0,
        background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.75), transparent)', ...timing(420, delay) }} />
    </div>
  )
}

/** A hero disc's old face turning away (Captain Cold freezing every hero, or the thaw): drawn over the real disc,
 *  which turns in after it. */
export function DiscFlip({ box, hero, faceDown, delay = 0 }: { box: Box; hero?: string; faceDown: boolean; delay?: number }) {
  return (
    <div style={{ ...place(box), perspective: 400, zIndex: 3, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className={anim('flip-a', 170, delay, 'in', true)} style={timing(170, delay)}>
        <HeroDisc hero={(hero || undefined) as HeroId | undefined} size={Math.min(box.w, box.h)} faceDown={faceDown} />
      </div>
    </div>
  )
}

/** The back half of a Line-Up refill: a card back on the slot turning away (the real row turns in after it). */
export function RefillFlip({ box, delay = 0, dur = 140, onEnd, follow }: { box: Box; delay?: number; dur?: number
  /** the back has turned away (at once when reduced motion draws no turn): a dealt card's tile turns in on this, on
   *  the back's own clock, so a slow phone can't turn the card in before or under its back */
  onEnd?: () => void
  /** where the card it stands for is drawn now, read every frame: the back stays on its tile if the screen moves
   *  under it while it turns (a dealt card) */
  follow?: () => Box | null }) {
  const turn = useRef<HTMLDivElement>(null)
  const outer = useRef<HTMLDivElement>(null)
  const end = useRef(onEnd)
  end.current = onEnd
  const track = useRef(follow)
  track.current = follow
  useLayoutEffect(() => {
    const el = turn.current
    if (el && end.current && getComputedStyle(el).animationName === 'none') end.current()
  }, [])
  // War of Light's hand screen can move while a card is dealt (the Champion hint's advice arriving over the bar, the
  // pill bars or the pile rail changing height): a back left where the tile was turned away there while the card
  // turned in at its new place, a card flipping twice (the user, 2026-12-08). The back keeps to the tile instead.
  useLayoutEffect(() => {
    if (!track.current || typeof requestAnimationFrame !== 'function') return
    let id = 0
    const step = () => {
      const b = track.current?.(), el = outer.current
      if (b && el) Object.assign(el.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' })
      id = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <div ref={outer} style={{ ...place(box), perspective: 700, zIndex: 2 }}>
      <div ref={turn} className={anim('flip-a', dur, delay, 'in', true)} onAnimationEnd={e => { if (e.target === e.currentTarget) end.current?.() }}
        style={{ width: '100%', height: '100%', ...timing(dur, delay) }}><CardBack style={{ borderRadius: radius.tile }} /></div>
    </div>
  )
}

/** Speed lines behind a fast move, centred on a point, pointing along `angle`. */
export function Streak({ at, angle = 0, delay = 0 }: { at: { x: number; y: number }; angle?: number; delay?: number }) {
  return (
    <div style={{ position: 'absolute', left: at.x, top: at.y, transform: `rotate(${angle}deg)`, zIndex: 1 }}>
      {[-14, 0, 14].map((dy, i) => (
        <div key={i} className={anim('streak', 260, delay + i * 30)} style={{ position: 'absolute', left: -70, top: dy, width: 140, height: 3, background: color.ink, transformOrigin: 'right center', opacity: 0, ...timing(260, delay + i * 30) }} />
      ))}
    </div>
  )
}

/** The idle sheen on a gold button you can use now (BUY strips you can afford, the primary button). The only
 *  loop besides the rays. Put it inside a position:relative, overflow:hidden button. */
export function Shimmer() {
  return <span aria-hidden className="dc-shimmer" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '30%', background: '#ffffff', opacity: 0.55, pointerEvents: 'none' }} />
}

export { centre }

// ── Justice League Dark (round 3 §5): the mystic language ──────────────────────────────────────────────────────────

/** A seal sigil drawing on round a point (rim, ticks, a seven-point star), holding, fading: the build-up before a
 *  Seal or a Transform. `size` across; `turn` turns it the other way (the second sigil of a Transform). */
export function Sigil({ at, size = 120, delay = 0, life = 520, turn = false, tone = night.mystic, z = 3 }: { at: { x: number; y: number }; size?: number; delay?: number; life?: number; turn?: boolean; tone?: string
  /** 1 to sit behind a card drawn with it (a Seal: the circle behind the card) */
  z?: number }) {
  const star = Array.from({ length: 7 }, (_, i) => { const a = (i * 4 * Math.PI * 2) / 7 - Math.PI / 2; return `${(12 + Math.cos(a) * 7.6).toFixed(2)} ${(12 + Math.sin(a) * 7.6).toFixed(2)}` }).join(' L')
  return (
    <div style={{ ...place(boxAt(at, size, size)), zIndex: z, pointerEvents: 'none' }}>
      <div className={anim('sigil', life, delay, 'inout')} style={{ width: '100%', height: '100%', opacity: 0, ...timing(life, delay, { '--rot': (turn ? -140 : 140) + 'deg' }) }}>
        <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden style={{ overflow: 'visible', filter: 'drop-shadow(0 0 4px rgba(143,211,208,.8))' }}>
          <circle cx="12" cy="12" r="11" fill="none" stroke={tone} strokeWidth=".55" />
          <circle cx="12" cy="12" r="9.4" fill="none" stroke={tone} strokeWidth=".35" strokeDasharray=".6 .9" />
          {Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return <line key={i} x1={12 + Math.cos(a) * 9.9} y1={12 + Math.sin(a) * 9.9} x2={12 + Math.cos(a) * 11} y2={12 + Math.sin(a) * 11} stroke={tone} strokeWidth=".4" /> })}
          <path d={'M' + star + ' Z'} fill="none" stroke={tone} strokeWidth=".45" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  )
}

/** Motes bursting out from a point at an impact: `n` sparks in a ring, `spread` px out. */
export function Motes({ at, n = 10, spread = 60, delay = 0, tone = night.mystic, dur = 520 }: { at: { x: number; y: number }; n?: number; spread?: number; delay?: number; tone?: string; dur?: number }) {
  return (
    <div style={{ position: 'absolute', left: at.x, top: at.y, zIndex: 6, pointerEvents: 'none' }}>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + (i % 2 ? 0.3 : 0), r = spread * (i % 3 === 0 ? 1.15 : i % 3 === 1 ? 0.8 : 1)
        return <i key={i} className={anim('mote', dur, delay + (i % 3) * 30, 'out', true)} style={{ position: 'absolute', left: -3, top: -3, width: 6, height: 6, borderRadius: '50%', background: tone,
          boxShadow: '0 0 6px 1px ' + tone, opacity: 0, ...timing(dur, delay + (i % 3) * 30, { '--dx': px(Math.cos(a) * r), '--dy': px(Math.sin(a) * r) }) }} />
      })}
    </div>
  )
}

/** A card folded into a seal glyph, on a turning flight from one point to another (into the medal, or a seat). */
export function GlyphFlight({ from, to, delay = 0, dur = 400, size = 34, count }: { from: { x: number; y: number }; to: { x: number; y: number }; delay?: number; dur?: number; size?: number
  /** several Sealed at once, fused into one seal: its number */
  count?: number }) {
  return (
    <div className={anim('fade-out', 120, delay + dur, 'in', true)} style={{ position: 'absolute', left: to.x, top: to.y, zIndex: 7, ...timing(120, delay + dur) }}>
      <div style={{ transform: 'translate(-50%,-50%)' }}>
        <div className={anim('arc', dur, delay, 'in')} style={{ willChange: 'transform, opacity', ...timing(dur, delay, { '--dx': px(from.x - to.x), '--dy': px(from.y - to.y), '--k0': 1.6, '--kz': 1.2, '--lift': '70px', '--o0': 0.3, '--r0': '-300deg', '--r1': '0deg' }) }}>
          <div style={{ position: 'relative', filter: 'drop-shadow(0 0 8px rgba(143,211,208,.9))' }}>
            <SealMark size={size} />
            {count ? <span style={{ position: 'absolute', right: -6, bottom: -6, minWidth: 18, height: 18, borderRadius: 9, background: color.gold, color: color.ink, border: '1.5px solid ' + color.ink,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 13 }}>{count}</span> : null}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Gold coins draining from the Power star into what's being bought, `n` of them 70 apart. */
export function Coins({ from, to, n = 3, delay = 0, dur = 300 }: { from: { x: number; y: number }; to: { x: number; y: number }; n?: number; delay?: number; dur?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={anim('fade-out', 80, delay + i * 70 + dur, 'in', true)} style={{ position: 'absolute', left: to.x, top: to.y, zIndex: 6, ...timing(80, delay + i * 70 + dur) }}>
          <div className={anim('arc', dur, delay + i * 70, 'in')} style={{ ...timing(dur, delay + i * 70, { '--dx': px(from.x - to.x), '--dy': px(from.y - to.y), '--k0': 1, '--kz': 1.2, '--lift': '30px', '--o0': 0 }) }}>
            <i style={{ display: 'block', width: 12, height: 12, margin: '-6px 0 0 -6px', borderRadius: '50%', background: color.gold, border: '1.5px solid ' + color.ink }} />
          </div>
        </div>
      ))}
    </>
  )
}

/** The hand-over: a gold comet running the seat strip from one pill to the next, sparks trailing. */
export function Comet({ from, to, delay = 0, dur = 420 }: { from: { x: number; y: number }; to: { x: number; y: number }; delay?: number; dur?: number }) {
  return (
    <>
      <div className={anim('fade-out', 120, delay + dur, 'in', true)} style={{ position: 'absolute', left: to.x, top: to.y, zIndex: 7, ...timing(120, delay + dur) }}>
        <div className={anim('arc', dur, delay, 'inout')} style={{ ...timing(dur, delay, { '--dx': px(from.x - to.x), '--dy': px(from.y - to.y), '--k0': 0.8, '--kz': 1.3, '--lift': '18px', '--o0': 1 }) }}>
          <i style={{ display: 'block', width: 16, height: 16, margin: '-8px 0 0 -8px', borderRadius: '50%', background: color.gold, boxShadow: '0 0 10px 4px rgba(244,205,75,.75)' }} />
        </div>
      </div>
      <Motes at={to} n={8} spread={26} delay={delay + dur} tone={color.gold} dur={360} />
    </>
  )
}

/** Cracks of light running across a box (a card about to Transform), one after another, 70 apart: each flashes in
 *  whole (a drawn-on dash broke on a box stretched unevenly). */
export function Cracks({ box, delay = 0, tone = '#ffffff', n = 5 }: { box: Box; delay?: number; tone?: string; n?: number }) {
  const lines = ['M10 8 L38 30 L30 52 L62 74', 'M90 12 L66 38 L74 60 L48 92', 'M8 60 L34 56 L50 72 L44 96', 'M94 50 L72 58 L60 44 L40 40', 'M52 4 L56 26 L44 44']
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ ...place(box), zIndex: 30, overflow: 'visible', pointerEvents: 'none', filter: 'drop-shadow(0 0 3px ' + tone + ')' }} aria-hidden>
      {lines.slice(0, n).map((d, i) => (
        <path key={i} d={d} fill="none" stroke={tone} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round"
          className={anim('fade-in', 120, delay + i * 70)} style={{ opacity: 0, ...timing(120, delay + i * 70) }} />
      ))}
    </svg>
  )
}

/** A white sheet over the whole screen at an impact. */
export function WhiteFlash({ delay = 0, dur = 260 }: { delay?: number; dur?: number }) {
  return <div className={anim('whiteout', dur, delay, 'out', true)} style={{ position: 'absolute', inset: 0, background: '#fff', opacity: 0, zIndex: 9, pointerEvents: 'none', ...timing(dur, delay) }} />
}

/** The screen darkening behind a big moment (to --o), held, then lifting: from `delay` for `life`. `lift`: it
 *  starts dark and lifts (YOUR TURN's lights coming up). */
export function Veil({ delay = 0, life = 1600, o = 0.75, lift = false }: { delay?: number; life?: number; o?: number; lift?: boolean }) {
  return lift
    ? <div className={anim('fade-out', 600, delay, 'inout', true)} style={{ position: 'absolute', inset: 0, background: '#0b0806', opacity: o, zIndex: 0, pointerEvents: 'none', ...timing(600, delay) }} />
    : <div className={anim('fade-out', 300, delay + life - 300, 'in', true)} style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none', ...timing(300, delay + life - 300) }}>
        <div className={anim('desat', 400, delay, 'linear')} style={{ position: 'absolute', inset: 0, background: '#0b0806', opacity: 0, ...timing(400, delay, { '--o': o }) }} />
      </div>
}

/** Rays opening behind a big moment and turning (red for a defeat, mystic for a Transform), centred on a point. */
export function RaysBurst({ at, size = 700, delay = 0, life = 1600, tone = 'red', o = 0.5 }: { at: { x: number; y: number }; size?: number; delay?: number; life?: number; tone?: 'red' | 'mystic'; o?: number }) {
  return (
    <div className={anim('fade-out', 300, delay + life - 300, 'in', true)} style={{ ...place(boxAt(at, size, size)), zIndex: 0, borderRadius: '50%', overflow: 'hidden', pointerEvents: 'none', ...timing(300, delay + life - 300) }}>
      <div className={anim('fade-in', 300, delay)} style={{ position: 'absolute', inset: 0, opacity: 0, ...timing(300, delay) }}>
        <div style={{ position: 'absolute', inset: 0, opacity: o }}>
        <div className={anim('spin', life, delay, 'linear')} style={{ position: 'absolute', inset: 0, ...timing(life, delay, { '--rot': '40deg' }) }}>
          {tone === 'red' ? <RaysLayer a="#5a1712" b="#a3271c" spin={false} /> : <RaysLayer a="#2b2119" b="#173b3f" spin={false} />}
        </div>
        </div>
      </div>
    </div>
  )
}

/** Speed lines bursting out of a point in a ring (an impact, a Power landing, WINNER!). */
export function LineBurst({ at, n = 14, r0 = 14, r1 = 110, delay = 0, tone = color.gold, dur = 420, width = 3 }: { at: { x: number; y: number }; n?: number; r0?: number; r1?: number; delay?: number; tone?: string; dur?: number; width?: number }) {
  return (
    <div style={{ position: 'absolute', left: at.x, top: at.y, zIndex: 6, pointerEvents: 'none' }}>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className={anim('burst-line', dur, delay + (i % 2) * 30, 'out', true)} style={{ position: 'absolute', left: 0, top: -width / 2, width: 34, height: width, borderRadius: width, background: tone,
          boxShadow: '0 0 0 1px ' + color.ink, opacity: 0, ...timing(dur, delay + (i % 2) * 30, { '--a': Math.round((i / n) * 360) + 'deg', '--r0': r0 + 'px', '--r1': r1 + 'px' }) }} />
      ))}
    </div>
  )
}

/** The hand-over's banner: NAME'S TURN wipes in from the right on speed streaks, holds, shrinks away up into the header. */
export function TurnBanner({ text, at, delay = 0 }: { text: string; at: { x: number; y: number }; delay?: number }) {
  return (
    <div style={{ position: 'absolute', left: at.x, top: at.y, zIndex: 8, pointerEvents: 'none' }}>
      <div className={anim('arc-out', 260, delay + 660, 'inout', true)} style={timing(260, delay + 660, { '--dx': '-40px', '--dy': '-150px', '--k1': 0.4, '--lift': '0px', '--r0': '0deg', '--r1': '0deg' })}>
        <div style={{ transform: 'translate(-50%,-50%)' }}>
          <div className={anim('fly', 260, delay, 'out')} style={timing(260, delay, { '--dx': '320px', '--o0': 1 })}>
            <Shout size={40} style={{ whiteSpace: 'nowrap', transform: 'rotate(-4deg)', display: 'inline-block' }}>{text}</Shout>
          </div>
        </div>
      </div>
      <Streak at={{ x: 60, y: 0 }} angle={0} delay={delay} />
    </div>
  )
}

/** A Defense shield over your chip: rises, cracks and splits in two: NO DEFENSE (an unavoidable attack). */
export function ShieldSplit({ at, delay = 0, size = 56 }: { at: { x: number; y: number }; delay?: number; size?: number }) {
  const shield = <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden><path d="M12 2 L20 5 V11 C20 16.5 16.5 20.5 12 22 C7.5 20.5 4 16.5 4 11 V5 Z" fill={color.card} stroke={color.ink} strokeWidth="1.6" /><path d="M12 6 V18 M7 11 H17" stroke={color.ink} strokeWidth="1.2" /></svg>
  const half = (side: 'l' | 'r') => (
    <div className={anim('tear-' + side, 420, delay + 300, 'drop', true)} style={{ position: 'absolute', inset: 0, clipPath: side === 'l' ? 'polygon(0 0, 52% 0, 44% 40%, 56% 62%, 47% 100%, 0 100%)' : 'polygon(52% 0, 100% 0, 100% 100%, 47% 100%, 56% 62%, 44% 40%)', ...timing(420, delay + 300) }}>{shield}</div>
  )
  return (
    <div style={{ ...place(boxAt(at, size, size)), zIndex: 7, pointerEvents: 'none' }}>
      <div className={anim('rise', 220, delay, 'out')} style={{ position: 'relative', width: size, height: size, ...timing(220, delay, { '--y': '30px' }) }}>{half('l')}{half('r')}</div>
    </div>
  )
}

/** A defeated Super-Villain's Reward, read: the card rises out of the pill, the white REWARD line unrolls under it with
 *  a gold edge and writes itself, then it all sinks back into the pill. */
export function RewardRead({ card, text, box, pill, delay = 0 }: { card: CardFaceData; text: string; box: Box; pill: Box; delay?: number }) {
  return (
    <div className={anim('arc-out', 300, delay + 1000, 'in', true)} style={{ ...place(box), zIndex: 8, ...timing(300, delay + 1000, { ...travelOut(box, boxAt(centre(pill), 20, 28)), '--lift': '20px' }) }}>
      <div className={anim('fly', 400, delay, 'out')} style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', ...timing(400, delay, { ...travelIn(boxAt(centre(pill), 20, 28), box), '--o0': 0.3 }) }}>
        <div style={{ flex: '1 1 0', minHeight: 0 }}><Body card={card} variant="full" /></div>
        <div className={anim('unroll', 260, delay + 300, 'out')} style={{ flex: 'none', marginTop: -2, background: color.white, color: color.ink, border: '2px solid ' + color.ink, boxShadow: '0 0 0 2px ' + color.gold, padding: '5px 8px', transformOrigin: 'top', ...timing(260, delay + 300) }}>
          <span style={{ fontFamily: font.display, fontSize: 14, letterSpacing: '.06em' }}>REWARD · </span>
          <span className={anim('wipe', 420, delay + 560, 'inout')} style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12.5, lineHeight: 1.2, display: 'inline-block', ...timing(420, delay + 560, { '--cx': '0%', '--cy': '50%' }) }}>{text}</span>
        </div>
      </div>
    </div>
  )
}

/** A pulse shot from one point to another (a First Appearance hitting a player's chip): a glowing dot on a short arc,
 *  gone with a small burst where it lands. */
export function Pulse({ from, to, delay = 0, dur = 260, tone = color.alarm, size = 12 }: { from: { x: number; y: number }; to: { x: number; y: number }; delay?: number; dur?: number; tone?: string; size?: number }) {
  return (
    <>
      <div className={anim('fade-out', 80, delay + dur, 'in', true)} style={{ position: 'absolute', left: to.x, top: to.y, zIndex: 7, pointerEvents: 'none', ...timing(80, delay + dur) }}>
        <div className={anim('arc', dur, delay, 'in')} style={{ ...timing(dur, delay, { '--dx': px(from.x - to.x), '--dy': px(from.y - to.y), '--k0': 1.4, '--kz': 1.2, '--lift': '28px', '--o0': 0 }) }}>
          <i style={{ display: 'block', width: size, height: size, margin: `-${size / 2}px 0 0 -${size / 2}px`, borderRadius: '50%', background: '#fff', boxShadow: '0 0 0 3px ' + tone + ', 0 0 12px 5px ' + tone }} />
        </div>
      </div>
      <Motes at={to} n={8} spread={22} delay={delay + dur} tone={tone} dur={320} />
    </>
  )
}

/** A card shattering into six shards that fly apart and fall (or spiral into `toward`, a point relative to the box's
 *  own top-left), 30 apart. Drawn where the card was, and only from `delay` (before it, the card itself shows). */
export function Shatter({ card, variant = 'tile', box, delay = 0, toward, dur = 640 }: { card: CardFaceData; variant?: BodyVariant; box: Box; delay?: number; toward?: { x: number; y: number }; dur?: number }) {
  const shards = ['0 0, 52% 0, 42% 44%, 0 34%', '52% 0, 100% 0, 100% 32%, 60% 52%, 42% 44%', '0 34%, 42% 44%, 32% 100%, 0 100%', '42% 44%, 60% 52%, 70% 100%, 32% 100%', '60% 52%, 100% 32%, 100% 72%, 70% 100%', '100% 72%, 100% 100%, 70% 100%']
  const cx = box.w / 2, cy = box.h / 2
  return (
    <div className={anim('fade-in', 1, delay)} style={{ ...place(box), zIndex: 4, pointerEvents: 'none', opacity: 0, ...timing(1, delay) }}>
      {shards.map((poly, i) => {
        const sx = [-1, 1, -1, 0, 1, 1][i], sy = [-1, -1, 0.5, 1, 0.5, 1][i]
        const dx = toward ? toward.x - cx + sx * 8 : sx * (60 + i * 8)
        const dy = toward ? toward.y - cy + sy * 6 : 140 + Math.abs(sy) * 60 + i * 12
        return (
          <div key={i} className={anim('arc-out', dur, delay + i * 30, 'in', true)} style={{ position: 'absolute', inset: 0, clipPath: 'polygon(' + poly + ')', willChange: 'transform, opacity',
            ...timing(dur, delay + i * 30, { '--dx': px(dx), '--dy': px(dy), '--k1': toward ? 0.15 : 0.6, '--r1': '0deg', '--r0': ((i % 2 ? 1 : -1) * (toward ? 320 : 120 + i * 20)) + 'deg', '--lift': (toward ? 30 : 40 - i * 8) + 'px' }) }}>
            <Body card={card} variant={variant} />
          </div>
        )
      })}
    </div>
  )
}
