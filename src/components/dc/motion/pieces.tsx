// The travelling pieces: drawn in MotionRoot's ghost layer, placed by measured boxes (anchors.ts), moved by the
// motion-dc.css classes. Plain props only. Each one plays once from the moment it mounts.
import React from 'react'
import type { CardFaceData } from '../types'
import type { Box, Ease, Vars } from './anchors'
import { centre, cssVars, px, travelIn, travelOut } from './anchors'
import { CardFace } from '../CardFace'
import { Shout } from '../Frame'
import { color, font, radius } from '../tokens'

export const place = (b: Box): React.CSSProperties => ({ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h })
const anim = (kf: string, _d: number, _t = 0, ease: Ease = 'out', fwd = false) => `dc-anim dc-${kf} dc-ease-${ease}${fwd ? ' dc-fwd' : ''}`
const timing = (d: number, t = 0, v: Vars = {}) => cssVars({ '--d': d + 'ms', '--t': t + 'ms', ...v })
/** A box of w × h centred on a point. */
export const boxAt = (p: { x: number; y: number }, w: number, h: number): Box => ({ x: p.x - w / 2, y: p.y - h / 2, w, h })

/** The card back: ink with gold halftone, as the face-down Super-Villain on the rack. */
export function CardBack({ style }: { style?: React.CSSProperties }) {
  return (
    <div style={{ width: '100%', height: '100%', boxSizing: 'border-box', background: color.ink, border: '2px solid ' + color.ink, borderRadius: radius.mini,
      backgroundImage: 'radial-gradient(circle, rgba(244,205,75,.45) 1.4px, transparent 1.8px)', backgroundSize: '6px 6px', boxShadow: '2px 3px 0 rgba(0,0,0,.35)', ...style }} />
  )
}

function Body({ card, variant }: { card?: CardFaceData; variant: 'mini' | 'row' | 'tile' }) {
  return card ? <CardFace card={card} variant={variant} style={{ width: '100%', height: '100%', maxHeight: 'none', minHeight: 0 }} /> : <CardBack />
}

/**
 * A card travelling on a lifted curve between two measured boxes. mode 'in': drawn at `to`, arriving from `from`
 * (hold the real card at `to` until it lands). mode 'out': drawn at `from`, leaving for `to` and shrinking into it.
 * No `card` = a card back.
 */
export function FlyingCard({ card, variant = 'mini', from, to, mode = 'in', dur = 420, delay = 0, r0 = 0, r1 = 0, lift = 40, ease, children }: {
  card?: CardFaceData; variant?: 'mini' | 'row' | 'tile'; from: Box; to: Box; mode?: 'in' | 'out'; dur?: number; delay?: number
  r0?: number; r1?: number; lift?: number; ease?: Ease; children?: React.ReactNode
}) {
  const at = mode === 'in' ? to : from
  const v = mode === 'in' ? travelIn(from, to) : travelOut(from, to)
  return (
    <div className={anim(mode === 'in' ? 'arc' : 'arc-out', dur, delay, ease ?? (mode === 'in' ? 'out' : 'in'), mode === 'out')}
      style={{ ...place(at), zIndex: 2, ...timing(dur, delay, { ...v, '--r0': r0 + 'deg', '--r1': r1 + 'deg', '--lift': px(lift) }) }}>
      <Body card={card} variant={variant} />
      {children}
    </div>
  )
}

/** A card that sits where it is (it already arrived), then optionally leaves on a curve. Weakness, BOUGHT!, DEFEATED!. */
export function HeldCard({ card, variant = 'mini', box, leaveTo, leaveAt = 600, leaveDur = 360, squash = false, children }: {
  card?: CardFaceData; variant?: 'mini' | 'row' | 'tile'; box: Box; leaveTo?: Box; leaveAt?: number; leaveDur?: number; squash?: boolean; children?: React.ReactNode
}) {
  const inner = <div className={squash ? anim('squash', 160, 0, 'snap') : undefined} style={{ width: '100%', height: '100%', position: 'relative' }}><Body card={card} variant={variant} />{children}</div>
  if (!leaveTo) return <div style={{ ...place(box), zIndex: 2 }}>{inner}</div>
  return (
    <div className={anim('arc-out', leaveDur, leaveAt, 'in', true)} style={{ ...place(box), zIndex: 2, ...timing(leaveDur, leaveAt, { ...travelOut(box, leaveTo), '--lift': '30px' }) }}>{inner}</div>
  )
}

/** A stamp (red frame on card stock: BOUGHT!, DEFEATED!, BLOCKED!) slammed on at an angle. */
export function Stamp({ text, at, size = 26, delay = 0, rb = -10 }: { text: string; at: { x: number; y: number }; size?: number; delay?: number; rb?: number }) {
  return (
    <div style={{ position: 'absolute', left: at.x, top: at.y, transform: 'translate(-50%,-50%)', zIndex: 4 }}>
      <div className={anim('slam', 200, delay, 'snap')} style={timing(200, delay, { '--k': 2.2, '--ra': rb - 12 + 'deg', '--rb': rb + 'deg' })}>
        <div style={{ border: '3px solid ' + color.stamp, color: color.stamp, background: color.card, fontFamily: font.display, fontSize: size, letterSpacing: '.06em', padding: '3px 10px 1px', whiteSpace: 'nowrap', transform: `rotate(${rb}deg)` }}>{text}</div>
      </div>
    </div>
  )
}

/** A sound-effect word (POW! UGH RRRIP! CLANG! KA-BOOM SHUFFLE!): slams, wobbles, then fades out at `out`. */
export function Sfx({ text, at, size = 44, delay = 0, rb = -8, out = 700 }: { text: string; at: { x: number; y: number }; size?: number; delay?: number; rb?: number; out?: number }) {
  return (
    <div className={anim('fade-out', 200, delay + out, 'in', true)} style={{ position: 'absolute', left: at.x, top: at.y, zIndex: 5, ...timing(200, delay + out) }}>
      <div style={{ transform: 'translate(-50%,-50%)' }}>
        <div className={anim('wobble', 320, delay + 220, 'out')} style={timing(320, delay + 220, { '--rb': rb + 'deg' })}>
          <Shout size={size} className={anim('slam', 220, delay, 'snap')} style={{ whiteSpace: 'nowrap', ...timing(220, delay, { '--k': 1.9, '--ra': rb - 16 + 'deg', '--rb': rb + 'deg' }) }}>{text}</Shout>
        </div>
      </div>
    </div>
  )
}

/** A small tag that floats up and fades: +3 POWER, −1 VP, OOF, BLOCKED. */
export function FloatTag({ text, at, delay = 0, dark = false }: { text: string; at: { x: number; y: number }; delay?: number; dark?: boolean }) {
  return (
    <div style={{ position: 'absolute', left: at.x, top: at.y, transform: 'translate(-50%,-100%)', zIndex: 6 }}>
      <div className={anim('float', 900, delay, 'out', true)} style={{ opacity: 0, ...timing(900, delay) }}>
        <div style={{ background: dark ? color.ink : color.gold, color: dark ? color.card : color.ink, border: '2px solid ' + color.ink, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', padding: '2px 7px 1px', whiteSpace: 'nowrap' }}>{text}</div>
      </div>
    </div>
  )
}

/** A ring bursting out: halftone ring (gold), ink splat, grey puff. */
export function Ring({ at, size, delay = 0, tone = 'gold', dur = 480 }: { at: { x: number; y: number }; size: number; delay?: number; tone?: 'gold' | 'ink' | 'puff'; dur?: number }) {
  const bg = tone === 'gold' ? 'radial-gradient(circle, ' + color.gold + ' 2px, transparent 2.6px) 0 0 / 8px 8px'
    : tone === 'ink' ? 'radial-gradient(circle, ' + color.ink + ' 0 40%, transparent 41%)' : 'radial-gradient(circle, rgba(111,101,90,.75) 0 45%, transparent 46%)'
  return (
    <div className={anim('ring', dur, delay, 'out', true)} style={{ ...place(boxAt(at, size, size)), borderRadius: '50%', background: bg, opacity: 0, zIndex: 1,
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

/** A card torn in two: the halves jolt, then fall away turning (Destroyed). */
export function TornCard({ card, variant = 'mini', box, delay = 160 }: { card: CardFaceData; variant?: 'mini' | 'row' | 'tile'; box: Box; delay?: number }) {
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

/** The back half of a Line-Up refill: a card back on the slot turning away (the real row turns in after it). */
export function RefillFlip({ box, delay = 0 }: { box: Box; delay?: number }) {
  return (
    <div style={{ ...place(box), perspective: 700, zIndex: 2 }}>
      <div className={anim('flip-a', 140, delay, 'in', true)} style={{ width: '100%', height: '100%', ...timing(140, delay) }}><CardBack style={{ borderRadius: radius.tile }} /></div>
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
