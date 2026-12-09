// Emerald Dawn: a commander answers (the user, 2026-12-09). The card flies from its box to the middle of the screen, every
// Punch and Vulnerability the call cleared is pulled out of the deck and sucked into it, then it flies back onto the
// commander box and stays. Plays for anyone's first call; for another player's the card starts in the middle.
// A tap skips it. Reduced motion: a short still frame, no flight.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { DcState } from '../../types/dc'
import { CardFace } from './CardFace'
import { faceOf } from './view'
import { font } from './tokens'

export interface CallBeat { pid: string; by: string; inst: string; cleared: string[] }

const MAX_CHIPS = 12
const LIGHT = '#9be6ad'

/** A first call between two states: who, which card, and the Punches and Vulnerabilities that left their deck, hand and discard. */
export function callBeat(prev: DcState, now: DcState): CallBeat | null {
  for (const id of now.seatOrder) {
    const a = prev.players[id], b = now.players[id]
    if (!a || !b || a.wlbCmd || !b.wlbCmd) continue
    const left = new Set([...b.hand, ...b.deck, ...b.discard])
    const cleared = [...a.hand, ...a.deck, ...a.discard].filter(c => !left.has(c))
    return { pid: id, by: b.name, inst: b.wlbCmd + '#' + id, cleared }
  }
  return null
}

export const CALL_MS = { still: 1200, flight: 700, suck: 1800, hold: 600 }

const CSS = `
@keyframes ed-ca-in{from{opacity:0}to{opacity:1}}
@keyframes ed-ca-out{to{opacity:0}}
@keyframes ed-ca-up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes ed-ca-pulse{0%,100%{box-shadow:0 0 18px 2px rgba(155,230,173,.55)}50%{box-shadow:0 0 44px 14px rgba(255,226,122,.9)}}
body[data-ed-call] [data-dc="cmd"]{visibility:hidden}
[data-ed-call][data-reduced] *{animation:none!important}
`

export function EdCall({ gs, me }: { gs: DcState; me: string }) {
  const prev = useRef<DcState | null>(null)
  const [beat, setBeat] = useState<CallBeat | null>(null)
  useEffect(() => {
    const before = prev.current
    prev.current = gs
    if (!before || !gs.turn) return
    const b = callBeat(before, gs)
    if (b) setBeat(b)
  }, [gs])
  if (!beat) return null
  return <Play key={beat.inst + beat.pid} beat={beat} mine={beat.pid === me} onDone={() => setBeat(null)} />
}

function Play({ beat, mine, onDone }: { beat: CallBeat; mine: boolean; onDone: () => void }) {
  const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const cardRef = useRef<HTMLDivElement>(null)
  const [leaving, setLeaving] = useState(false)
  const chips = beat.cleared.slice(0, MAX_CHIPS)
  const W = Math.min(window.innerWidth * 0.5, 210)
  const suck = chips.length ? CALL_MS.suck : 500
  const total = reduced ? CALL_MS.still : CALL_MS.flight + suck + CALL_MS.hold + CALL_MS.flight
  const doneRef = useRef(false)
  const finish = () => { if (doneRef.current) return; doneRef.current = true; document.body.removeAttribute('data-ed-call'); onDone() }

  useLayoutEffect(() => {
    document.body.setAttribute('data-ed-call', '')
    const el = cardRef.current
    if (!el || reduced) return
    const r = (mine ? document.querySelector('[data-dc="cmd"]') : null)?.getBoundingClientRect()
    const box = r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width / W } : null
    const cx = window.innerWidth / 2, cy = window.innerHeight * 0.42
    const from = box ? `translate(${box.x - cx}px, ${box.y - cy}px) scale(${box.s})` : 'translateY(40px) scale(.6)'
    const { flight, hold } = CALL_MS
    const t = total
    el.animate([
      { transform: from, opacity: box ? 1 : 0, offset: 0 },
      { transform: 'none', opacity: 1, offset: flight / t },
      { transform: 'none', opacity: 1, offset: (flight + suck + hold) / t },
      { transform: from, opacity: box ? 1 : 0, offset: 1 },
    ], { duration: t, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' })
    return () => { document.body.removeAttribute('data-ed-call') }
  }, [mine, reduced, total, suck, W])

  useEffect(() => {
    const out = setTimeout(() => setLeaving(true), total - 250)
    const end = setTimeout(finish, total)
    return () => { clearTimeout(out); clearTimeout(end) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total])

  const label = (size: number, extra?: React.CSSProperties): React.CSSProperties => ({ fontFamily: font.display, fontSize: size, letterSpacing: '.1em', lineHeight: 1, textAlign: 'center', ...extra })
  const sx = window.innerWidth, sy = window.innerHeight
  return (
    <div data-ed-call="play" data-reduced={reduced ? '' : undefined} role="presentation" onClick={() => { setLeaving(true); setTimeout(finish, 160) }}
      style={{ position: 'fixed', inset: 0, zIndex: 65, overflow: 'hidden', cursor: 'pointer', color: LIGHT,
        background: 'radial-gradient(ellipse at 50% 42%, rgba(70,60,20,.9), rgba(4,10,6,.96) 72%)',
        animation: leaving ? 'ed-ca-out .25s ease forwards' : 'ed-ca-in .25s ease both' }}>
      <style>{CSS}</style>
      <div style={label(16, { position: 'absolute', left: 0, right: 0, top: '8%', color: '#ffe27a', animation: 'ed-ca-up .4s .3s ease both' })}>A COMMANDER ANSWERS</div>
      <div ref={cardRef} style={{ position: 'absolute', left: '50%', top: '42%', width: W, marginLeft: -W / 2, marginTop: -(W / 0.72) / 2, borderRadius: 10, willChange: 'transform',
        animation: chips.length && !reduced ? `ed-ca-pulse .6s ${CALL_MS.flight}ms ease-in-out 3` : undefined }}>
        <CardFace card={faceOf(beat.inst)} variant="mini" style={{ width: '100%', aspectRatio: '0.72', height: 'auto' }} />
      </div>
      {chips.map((c, i) => {
        // each starts low (out of the deck) at a spread of places and is drawn up into the card, shrinking
        const ang = (i / chips.length) * Math.PI * 2 + 0.6
        const fx = Math.cos(ang) * sx * 0.38, fy = sy * 0.34 + Math.abs(Math.sin(ang)) * sy * 0.1
        const delay = CALL_MS.flight + 80 + (i * (CALL_MS.suck - 700)) / Math.max(1, chips.length)
        return (
          <div key={c + i} aria-hidden style={{ position: 'absolute', left: '50%', top: '42%', width: 64, marginLeft: -32, marginTop: -44, opacity: 0, pointerEvents: 'none',
            ...(reduced ? {} : { animation: `ed-ca-chip-${i} 640ms ${delay}ms cubic-bezier(.5,0,.9,.4) both` }) }}>
            <style>{`@keyframes ed-ca-chip-${i}{0%{opacity:0;transform:translate(${fx}px,${fy}px) scale(1.1) rotate(${(i % 2 ? 1 : -1) * 14}deg)}15%{opacity:1}85%{opacity:1}100%{opacity:0;transform:translate(0,0) scale(.1) rotate(${(i % 2 ? -1 : 1) * 90}deg)}}`}</style>
            <CardFace card={faceOf(c)} variant="mini" style={{ width: '100%', aspectRatio: '0.72', height: 'auto' }} />
          </div>
        )
      })}
      <div style={label(15, { position: 'absolute', left: 0, right: 0, top: '14%', color: '#eafff0', animation: `ed-ca-up .4s ${CALL_MS.flight + 300}ms ease both` })}>
        {beat.cleared.length ? `${beat.cleared.length} PUNCH${beat.cleared.length === 1 ? '' : 'ES'} & VULNERABILIT${beat.cleared.length === 1 ? 'Y' : 'IES'} CLEARED` : 'NOTHING TO CLEAR'}
        <div style={{ marginTop: 6, fontSize: 12, opacity: 0.8 }}>CALLED BY {beat.by.toUpperCase()}</div>
      </div>
    </div>
  )
}
