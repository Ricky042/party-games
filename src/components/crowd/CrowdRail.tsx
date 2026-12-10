// The crowd's emotes (decision 639, restyled): what the people watching send, as chunky glossy stickers (crowdSticker.ts)
// that pop up at random spots on the left and right edges of every player's screen, in the band between the seat strip
// and the bottom bar, each a little tilted and a little in from the edge (railPlace.ts). Each one pops in with a squash,
// wobbles, stays 2.4 s and pops away; a repeat of the same emote merges as "x3". It never takes a tap and sits just under
// TalkLayer. The word is DC's Bangers in DC, a heavy sans elsewhere. Drawn once by WatchHost (players) and by the
// watcher's screen.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { subscribeCrowd } from '../../hooks/talkStore'
import type { CrowdBurst, CrowdEmote } from '../../hooks/talkStore'
import { viewH } from '../../design/simulate'
import { cue } from '../../audio/useSound'
import { color, font } from '../dc/tokens'
import { CROWD_ART } from './crowdArt'
import { OUT, stickerSvg, stickerUid } from './crowdSticker'
import { useCrowdOn } from './crowdPrefs'
import { BURST_H, BURST_W, CHIP_MS, pushBurst } from './railPlace'
import type { Burst, RailView } from './railPlace'

/** at most one crowd sound in this many ms */
export const SOUND_GAP_MS = 1500
const EASE = 'cubic-bezier(.2,.9,.3,1.2)'
/** the word's outline: a ring of dark shadows, then a drop */
const OUTLINE = [[-2, 0], [2, 0], [0, -2], [0, 2], [-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].map(([x, y]) => `${x}px ${y}px 0 ${OUT}`).join(',') + `, 0 3px 0 ${OUT}`

const probe = (v: string, side: 'top' | 'bottom'): number => {
  const el = document.createElement('div')
  el.style.cssText = `position:fixed;${side}:0;height:var(${v}, env(safe-area-inset-${side}, 0px));visibility:hidden;pointer-events:none`
  document.body.appendChild(el)
  const h = el.getBoundingClientRect().height
  el.remove()
  return h
}
const visible = (el: Element) => !el.closest('[aria-hidden="true"]') && el.getBoundingClientRect().height > 0

/** The band the rail lives in, from the strip and the bar on screen now (a game with none gets the safe areas and a bar's worth). */
export function readRailView(): RailView {
  const h = viewH()
  const strip = [...document.querySelectorAll<HTMLElement>('[data-talk-strip]')].find(visible)
  const bar = [...document.querySelectorAll<HTMLElement>('[data-dc="bottomBar"]')].find(visible)
  const stripBottom = strip ? strip.getBoundingClientRect().bottom : probe('--pg-safe-top', 'top') + 56
  const barTop = bar ? bar.getBoundingClientRect().top : h - probe('--pg-safe-bottom', 'bottom') - 92
  return { h, stripBottom, barTop }
}

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function BurstView({ b, dc }: { b: Burst; dc: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  const art = useRef<HTMLDivElement>(null)
  const uid = useRef('')
  if (!uid.current) uid.current = stickerUid()
  const from = b.side === 'left' ? -1 : 1
  // pops in from its edge with a squash and an overshoot, then wobbles while it stays
  useLayoutEffect(() => {
    const e = el.current, a = art.current
    if (!e || !a) return
    if (reduced()) { e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, fill: 'both' }); return }
    const T = (x: number, s: number, sy: number, r: number) => `translateX(${x}px) rotate(${r}deg) scale(${s}, ${sy})`
    e.animate([
      { opacity: 0, transform: T(from * 46, 0.2, 0.2, b.tilt + from * 30) },
      { opacity: 1, transform: T(0, 1.28, 0.86, b.tilt - from * 6), offset: 0.45 },
      { opacity: 1, transform: T(0, 0.9, 1.1, b.tilt + from * 3), offset: 0.7 },
      { opacity: 1, transform: T(0, 1, 1, b.tilt) },
    ], { duration: 420, easing: 'cubic-bezier(.25,.8,.3,1)', fill: 'both' })
    a.animate([{ transform: 'rotate(-4deg) translateY(0)' }, { transform: 'rotate(4deg) translateY(-3px)' }], { duration: 520 + (b.id % 5) * 60, delay: 420, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // stays, then pops away; a merge bumps it and starts its time again
  useEffect(() => {
    const e = el.current
    if (!e) return
    const r = reduced()
    const out = e.animate(r ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, scale: '1' }, { opacity: 1, scale: '1.14', offset: 0.35 }, { opacity: 0, scale: '0' }],
      { duration: r ? 160 : 300, delay: CHIP_MS - (r ? 160 : 300), easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' })
    const bump = b.touch > 0 && !r ? e.animate([{ scale: '1' }, { scale: '1.22', offset: 0.4 }, { scale: '1' }], { duration: 260, easing: EASE, composite: 'add' }) : null
    return () => { out.cancel(); bump?.cancel() }
  }, [b.touch])
  return (
    <div ref={el} data-crowd-chip={b.e} style={{ position: 'absolute', top: b.y, [b.side]: b.x, width: BURST_W, height: BURST_H, display: 'flex', flexDirection: 'column', alignItems: 'center', transformOrigin: '50% 60%', opacity: 0 }}>
      <div ref={art} style={{ width: 66, height: 66, filter: 'drop-shadow(0 3px 0 rgba(29,20,48,.35))' }}>
        <svg width="66" height="66" viewBox="0 0 64 64" aria-hidden style={{ overflow: 'visible' }} dangerouslySetInnerHTML={{ __html: stickerSvg(b.e, uid.current) }} />
      </div>
      <span style={{ marginTop: -4, color: '#fff', whiteSpace: 'nowrap', lineHeight: 1, textShadow: OUTLINE,
        ...(dc ? { fontFamily: font.display, fontSize: 19, letterSpacing: '.05em' } : { fontFamily: "'Arial Black', system-ui, sans-serif", fontWeight: 900, fontSize: 14, letterSpacing: '.02em' }) }}>{CROWD_ART[b.e].word}</span>
      {b.n > 1 && <span aria-hidden key={b.touch} style={{ position: 'absolute', top: -12, [b.side === 'left' ? 'right' : 'left']: -6, minWidth: 26, height: 22, padding: '0 6px', boxSizing: 'border-box', borderRadius: 11,
        display: 'flex', alignItems: 'center', justifyContent: 'center', background: color.gold, color: OUT, border: `2.5px solid ${OUT}`, fontFamily: dc ? font.display : "'Arial Black', system-ui, sans-serif",
        fontWeight: 900, fontSize: dc ? 15 : 12, lineHeight: 1, transform: 'rotate(-8deg)', boxShadow: `0 2px 0 ${OUT}` }}>{`x${b.n}`}</span>}
    </div>
  )
}

/** The crowd's emotes. `feed` is for the lab: a stand-in for the room's crowd node. */
export function CrowdRail({ room, dc = false, feed, onPlay }: { room: string; dc?: boolean
  feed?: (on: (b: CrowdBurst) => void) => () => void
  /** the lab and tests: told when a burst is shown */
  onPlay?: (e: CrowdEmote) => void }) {
  const [on] = useCrowdOn()
  const [bursts, setBursts] = useState<Burst[]>([])
  const id = useRef(1)
  const lastSound = useRef(0)
  useEffect(() => {
    if (!on || !room) { setBursts([]); return }
    const sub = feed ?? ((cb: (b: CrowdBurst) => void) => subscribeCrowd(room, cb))
    const off = sub(b => {
      const v = readRailView()
      const now = Date.now()
      setBursts(list => pushBurst(list, b.e, now, v, id.current++))
      onPlay?.(b.e)
      if (now - lastSound.current >= SOUND_GAP_MS) { lastSound.current = now; cue('shared', 'crowd') }
    })
    return () => { off() }
  }, [on, room, feed, onPlay])
  // one that has had its time goes
  useEffect(() => {
    if (!bursts.length) return
    const t = window.setInterval(() => setBursts(list => { const now = Date.now(); const keep = list.filter(c => now - c.at < CHIP_MS); return keep.length === list.length ? list : keep }), 300)
    return () => window.clearInterval(t)
  }, [bursts.length])
  if (!on || !bursts.length) return null
  return (
    <div aria-hidden data-crowd-rail style={{ position: 'fixed', zIndex: 61, inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      {bursts.map(b => <BurstView key={b.id} b={b} dc={dc} />)}
    </div>
  )
}
