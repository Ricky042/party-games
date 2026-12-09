// Emerald Dawn's opening (the user, 2026-12-09: "an intro animation now that the draft is gone"): about 3.2 s over the first
// turn. Nine lantern lights light round a ring one after another, EMERALD DAWN rises out of them, the seats' rings fly
// in with their names, and the first player is named. A tap ends it early. Reduced motion: the same frame, still,
// for a moment. The opening tune is the War of Light one (gameStart:wol), played by the screen.

import { useEffect, useState } from 'react'
import { HeroDisc } from './marks'
import { CORPS_HEX } from './wlLook'
import { font } from './tokens'
import { viewH } from '../../design/simulate'

const NINE = ['green', 'yellow', 'red', 'blue', 'violet', 'orange', 'indigo', 'black', 'white'] as const
const LIGHT = '#9be6ad'
export const ED_INTRO_MS = 3300

export interface EdIntroSeat { id: string; name: string }

const CSS = `
@keyframes ed-in-fade{from{opacity:0}to{opacity:1}}
@keyframes ed-in-out{to{opacity:0}}
@keyframes ed-in-dot{0%{transform:scale(.2);opacity:0}40%{transform:scale(1.5);opacity:1}100%{transform:scale(1);opacity:1}}
@keyframes ed-in-spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}
@keyframes ed-in-word{from{opacity:0;transform:translateY(14px) scale(.94);letter-spacing:.3em}to{opacity:1;transform:none;letter-spacing:.12em}}
@keyframes ed-in-seat{from{opacity:0;transform:translateY(60px) scale(.7)}to{opacity:1;transform:none}}
@keyframes ed-in-first{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
[data-ed-intro][data-reduced] *{animation:none!important;opacity:1!important;transform:none!important}
`

export function EdIntro({ seats, first, onDone }: { seats: EdIntroSeat[]; first: string; onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)
  const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    const out = setTimeout(() => setLeaving(true), reduced ? 1400 : ED_INTRO_MS - 400)
    const done = setTimeout(onDone, reduced ? 1800 : ED_INTRO_MS)
    return () => { clearTimeout(out); clearTimeout(done) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const ring = Math.min(190, Math.round(viewH() * 0.21))
  const r = ring / 2 - 8
  return (
    <div data-ed-intro="" data-reduced={reduced ? '' : undefined} role="presentation" onClick={() => { setLeaving(true); setTimeout(onDone, 200) }}
      style={{ position: 'fixed', inset: 0, zIndex: 70, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: Math.round(viewH() * 0.035), color: LIGHT, cursor: 'pointer',
        background: 'radial-gradient(ellipse at 50% 38%, #0f4a2f 0%, #06251a 48%, #020c08 100%)', animation: leaving ? 'ed-in-out .35s ease forwards' : 'ed-in-fade .3s ease both' }}>
      <style>{CSS}</style>
      <div style={{ position: 'relative', width: ring, height: ring, animation: 'ed-in-spin 14s linear infinite' }}>
        {NINE.map((c, i) => {
          const a = (i / NINE.length) * Math.PI * 2 - Math.PI / 2
          const hex = CORPS_HEX[c].hex
          return <span key={c} style={{ position: 'absolute', left: ring / 2 + r * Math.cos(a) - 7, top: ring / 2 + r * Math.sin(a) - 7, width: 14, height: 14, borderRadius: '50%', background: hex, border: '2px solid #eafff0', boxShadow: '0 0 14px ' + hex,
            animation: `ed-in-dot .5s ${(0.12 * i).toFixed(2)}s ease-out both` }} />
        })}
      </div>
      <div style={{ textAlign: 'center', animation: 'ed-in-word .8s 1s cubic-bezier(.2,.8,.2,1) both' }}>
        <div style={{ fontFamily: font.display, fontSize: 'min(15vw, 64px)', lineHeight: 0.95, letterSpacing: '.12em', textShadow: '0 0 24px rgba(155,230,173,.55)' }}>EMERALD</div>
        <div style={{ fontFamily: font.display, fontSize: 'min(15vw, 64px)', lineHeight: 0.95, letterSpacing: '.12em', textShadow: '0 0 24px rgba(155,230,173,.55)' }}>DAWN</div>
      </div>
      <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap', maxWidth: '92%' }}>
        {seats.map((s, i) => (
          <div key={s.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, animation: `ed-in-seat .55s ${(1.5 + 0.15 * i).toFixed(2)}s cubic-bezier(.2,.9,.3,1.1) both` }}>
            <HeroDisc spectrum={[]} size={46} />
            <span style={{ fontFamily: font.display, fontSize: 14, letterSpacing: '.05em', color: '#eafff0', maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name.toUpperCase()}</span>
          </div>
        ))}
      </div>
      <div style={{ fontFamily: font.display, fontSize: 20, letterSpacing: '.1em', animation: 'ed-in-first .5s 2.4s ease both' }}>FIRST UP · {first.toUpperCase()}</div>
    </div>
  )
}
