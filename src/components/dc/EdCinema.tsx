// Emerald Dawn's cinema (the user, 2026-12-09: "the cinematic moments really aren't feeling cinematic"): the few moments
// that turn the game get the whole screen. It watches the game state, queues what happened (at most two waiting, so a
// run of bots never stalls the table) and plays them one at a time over the table:
//   ARRIVES  a Super-Villain turns face up: the card, his price and VP, how long he Reigns
//   DEFEATED a Super-Villain is beaten: the card breaks, who beat him, the VP
//   CALLED   a commander is called: the commander's face, the Corps colour
// A tap skips the one on screen. Reduced motion: the same frame, still, for a shorter time.

import { useEffect, useRef, useState } from 'react'
import type { DcState } from '../../types/dc'
import { CardFace } from './CardFace'
import { HeroDisc } from './marks'
import { faceOf } from './view'
import { font } from './tokens'
import { WL_HEROES } from '../../data/dcWolCards'
import { CORPS_HEX } from './wlLook'

type Beat =
  | { kind: 'arrive'; inst: string; name: string; price: number; vp: number; reign: number }
  | { kind: 'defeat'; inst: string; name: string; by: string; vp: number }
  | { kind: 'call'; hero: string; name: string; by: string }

export const CINEMA_MS = { arrive: 2400, defeat: 2600, call: 2200 } as const
const MAX_WAITING = 2
const LIGHT = '#9be6ad'

const CSS = `
@keyframes ed-ci-in{from{opacity:0}to{opacity:1}}
@keyframes ed-ci-out{to{opacity:0}}
@keyframes ed-ci-rise{0%{opacity:0;transform:translateY(70px) scale(.8) rotate(-3deg)}60%{opacity:1;transform:translateY(-6px) scale(1.03) rotate(.5deg)}100%{opacity:1;transform:none}}
@keyframes ed-ci-break{0%{transform:none;filter:none}18%{transform:translateX(-7px) rotate(-1.5deg)}34%{transform:translateX(7px) rotate(1.5deg)}50%{transform:translateX(-5px)}70%{transform:scale(1.08);filter:brightness(2.2)}100%{transform:scale(.55) translateY(160px) rotate(8deg);opacity:0;filter:brightness(1)}}
@keyframes ed-ci-flash{0%{opacity:0}30%{opacity:.9}100%{opacity:0}}
@keyframes ed-ci-rays{from{transform:rotate(0) scale(1)}to{transform:rotate(40deg) scale(1.15)}}
@keyframes ed-ci-text{from{opacity:0;transform:scale(1.5)}to{opacity:1;transform:none}}
@keyframes ed-ci-up{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
[data-ed-cinema][data-reduced] *{animation:none!important;opacity:1!important;transform:none!important}
`

/** What changed between two states that is worth the whole screen (pure, so it can be tested). */
export function cinemaBeats(prev: DcState, now: DcState): Beat[] {
  const out: Beat[] = []
  // a villain turned face up: he is on top, the price was just set and his Reign just began
  const top = now.superVillains?.[0]
  if (top && top !== prev.superVillains?.[0] && now.wlbSvLast === top && (now.wlbSvPrice ?? 0) > 0) {
    const key = top.replace(/#/g, '_')
    out.push({ kind: 'arrive', inst: top, name: faceOf(top).name, price: now.wlbSvPrice ?? 0, vp: now.wlbSvVp?.[key] ?? Math.ceil((now.wlbSvPrice ?? 0) / 3), reign: now.wlbReign ?? 0 })
  }
  for (const id of now.seatOrder) {
    const a = prev.players[id], b = now.players[id]
    if (!a || !b) continue
    const had = new Set(a.wlTrophies ?? [])
    for (const t of b.wlTrophies ?? []) {
      if (had.has(t)) continue
      const key = t.replace(/#/g, '_')
      out.push({ kind: 'defeat', inst: t, name: faceOf(t).name, by: b.name, vp: now.wlbSvVp?.[key] ?? prev.wlbSvVp?.[key] ?? 4 })
    }
    if (!a.wlbCmd && b.wlbCmd) {
      const h = WL_HEROES.find(x => x.cmd === b.wlbCmd)
      if (h) out.push({ kind: 'call', hero: h.id, name: h.name, by: b.name })
    }
  }
  return out
}

export function EdCinema({ gs, force }: { gs: DcState; force?: Beat }) {
  const prev = useRef<DcState | null>(null)
  const [queue, setQueue] = useState<Beat[]>(force ? [force] : [])
  const [leaving, setLeaving] = useState(false)
  const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    const before = prev.current
    prev.current = gs
    if (!before || !gs.turn) return
    const found = cinemaBeats(before, gs)
    if (found.length) setQueue(q => [...q, ...found].slice(0, MAX_WAITING + 1))
  }, [gs])
  const now = queue[0]
  useEffect(() => {
    if (!now) return
    setLeaving(false)
    const ms = reduced ? 1200 : CINEMA_MS[now.kind]
    const out = setTimeout(() => setLeaving(true), ms - 350)
    const done = setTimeout(() => setQueue(q => q.slice(1)), ms)
    return () => { clearTimeout(out); clearTimeout(done) }
  }, [now, reduced])
  if (!now) return null
  const skip = () => { setLeaving(true); setTimeout(() => setQueue(q => q.slice(1)), 180) }
  return (
    <div data-ed-cinema={now.kind} data-reduced={reduced ? '' : undefined} role="presentation" onClick={skip}
      style={{ position: 'fixed', inset: 0, zIndex: 65, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, cursor: 'pointer', color: LIGHT, overflow: 'hidden',
        background: now.kind === 'defeat' ? 'radial-gradient(ellipse at 50% 45%, rgba(40,90,60,.94), rgba(2,12,8,.97) 70%)' : now.kind === 'call' ? 'radial-gradient(ellipse at 50% 45%, rgba(70,60,20,.93), rgba(8,6,2,.97) 70%)' : 'radial-gradient(ellipse at 50% 40%, rgba(60,10,16,.94), rgba(10,2,4,.97) 70%)',
        animation: leaving ? 'ed-ci-out .35s ease forwards' : 'ed-ci-in .25s ease both' }}>
      <style>{CSS}</style>
      <div aria-hidden style={{ position: 'absolute', left: '50%', top: '42%', width: '170vmax', height: '170vmax', marginLeft: '-85vmax', marginTop: '-85vmax', opacity: 0.22, animation: 'ed-ci-rays 3s linear both',
        background: 'repeating-conic-gradient(from 0deg, rgba(255,255,255,.55) 0 4deg, transparent 4deg 18deg)' }} />
      {now.kind === 'arrive' ? <Arrive b={now} /> : now.kind === 'defeat' ? <Defeat b={now} /> : <Called b={now} />}
    </div>
  )
}

const label = (size: number, extra?: React.CSSProperties): React.CSSProperties => ({ position: 'relative', fontFamily: font.display, fontSize: size, letterSpacing: '.1em', lineHeight: 1, textAlign: 'center', ...extra })

function Arrive({ b }: { b: Extract<Beat, { kind: 'arrive' }> }) {
  return (
    <>
      <div style={label(18, { color: '#ffb3b8', animation: 'ed-ci-up .4s .1s ease both' })}>A SUPER-VILLAIN RISES</div>
      <div style={{ position: 'relative', width: 'min(58vw, 250px)', animation: 'ed-ci-rise .7s .2s cubic-bezier(.2,.9,.3,1.1) both' }}>
        <CardFace card={faceOf(b.inst)} variant="mini" style={{ width: '100%', aspectRatio: '0.72', height: 'auto' }} />
      </div>
      <div style={label(30, { color: '#fff', textShadow: '0 0 20px rgba(255,80,90,.7)', animation: 'ed-ci-text .45s .8s ease both' })}>{b.name.toUpperCase()}</div>
      <div style={label(17, { color: '#eafff0', animation: 'ed-ci-up .4s 1.2s ease both' })}>{b.price} POWER · ★{b.vp}</div>
      {b.reign > 0 ? <div style={label(14, { color: '#ffd27a', animation: 'ed-ci-up .4s 1.5s ease both' })}>HE REIGNS · {b.reign} TURN{b.reign === 1 ? '' : 'S'} BEFORE HE CAN BE BEATEN</div> : null}
    </>
  )
}

function Defeat({ b }: { b: Extract<Beat, { kind: 'defeat' }> }) {
  return (
    <>
      <div style={{ position: 'relative', width: 'min(54vw, 230px)', animation: 'ed-ci-break 1.3s .35s ease-in both' }}>
        <CardFace card={faceOf(b.inst)} variant="mini" style={{ width: '100%', aspectRatio: '0.72', height: 'auto' }} />
      </div>
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: '#fff', opacity: 0, animation: 'ed-ci-flash .5s .95s ease-out both' }} />
      <div style={label(44, { color: '#fff', textShadow: '0 0 26px rgba(155,230,173,.9)', animation: 'ed-ci-text .4s 1.1s cubic-bezier(.2,.9,.3,1.3) both' })}>DEFEATED!</div>
      <div style={label(20, { color: '#eafff0', animation: 'ed-ci-up .4s 1.4s ease both' })}>{b.by.toUpperCase()} BEAT {b.name.toUpperCase()}</div>
      <div style={label(30, { color: '#ffe27a', animation: 'ed-ci-text .4s 1.7s ease both' })}>+{b.vp} VP</div>
    </>
  )
}

function Called({ b }: { b: Extract<Beat, { kind: 'call' }> }) {
  const corps = WL_HEROES.find(h => h.id === b.hero)
  const hex = corps ? CORPS_HEX[(corps as { corps?: keyof typeof CORPS_HEX }).corps ?? 'green']?.hex ?? '#2e9e48' : '#2e9e48'
  return (
    <>
      <div style={label(17, { color: '#ffe27a', animation: 'ed-ci-up .4s .1s ease both' })}>A COMMANDER ANSWERS</div>
      <div style={{ position: 'relative', filter: 'drop-shadow(0 0 22px ' + hex + ')', animation: 'ed-ci-rise .7s .15s cubic-bezier(.2,.9,.3,1.1) both' }}>
        <HeroDisc hero={b.hero as never} size={Math.min(190, Math.round(window.innerWidth * 0.5))} />
      </div>
      <div style={label(30, { color: '#fff', animation: 'ed-ci-text .45s .7s ease both' })}>{b.name.toUpperCase()}</div>
      <div style={label(17, { color: '#eafff0', animation: 'ed-ci-up .4s 1.1s ease both' })}>CALLED BY {b.by.toUpperCase()}</div>
    </>
  )
}
