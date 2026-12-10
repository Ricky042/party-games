// The crowd rail (decision 639): what the people watching send, a column of chips on the right edge of every player's
// screen, in the band between the seat strip and the bottom bar. Each chip slides in, stays 2.4 s, and fades; a repeat of
// the same emote merges as "x3". It never takes a tap and sits just under TalkLayer. DC draws newsstand bursts (Bangers);
// every other game its own lamp. Drawn once by WatchHost (players) and by the watcher's screen.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { subscribeCrowd } from '../../hooks/talkStore'
import type { CrowdBurst, CrowdEmote } from '../../hooks/talkStore'
import { useGameTheme } from '../../design/theme'
import { C, chalkA } from '../../design/tokens'
import { viewH } from '../../design/simulate'
import { cue } from '../../audio/useSound'
import { color, font } from '../dc/tokens'
import { CROWD_ART } from './crowdArt'
import { useCrowdOn } from './crowdPrefs'
import { CHIP_MS, pushChip, railPlace } from './railPlace'
import type { Chip, RailPlace, RailView } from './railPlace'

/** at most one crowd sound in this many ms */
export const SOUND_GAP_MS = 1500
const EASE = 'cubic-bezier(.2,.9,.3,1.2)'
const INK = '#2b2119'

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

function ChipView({ chip, dc }: { chip: Chip; dc: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  const { lamp } = useGameTheme()
  const art = CROWD_ART[chip.e]
  // slides in from the right edge once
  useLayoutEffect(() => {
    const e = el.current
    if (!e) return
    if (reduced()) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, fill: 'both' })
    else e.animate([{ opacity: 0, transform: 'translateX(70px) scale(.8)' }, { opacity: 1, transform: 'translateX(0) scale(1)' }], { duration: 260, easing: EASE, fill: 'both' })
  }, [])
  // stays, then fades to 70% and out; a merge restarts it with a small bump
  useEffect(() => {
    const e = el.current
    if (!e) return
    const fade = e.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.62 }, { opacity: 0.7, offset: 0.8 }, { opacity: 0, offset: 1 }], { duration: CHIP_MS, fill: 'forwards' })
    const bump = chip.touch > 0 && !reduced() ? e.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 220, easing: EASE }) : null
    return () => { fade.cancel(); bump?.cancel() }
  }, [chip.touch])
  const face = dc
    ? { background: art.color, color: INK, border: `2.5px solid ${INK}`, boxShadow: `2px 2px 0 ${INK}`, borderRadius: 10, word: { fontFamily: font.display, fontSize: 13, letterSpacing: '.04em', lineHeight: 1 }, fill: '#fff', ink: INK, count: { background: INK, color: color.gold, fontFamily: font.display } }
    : { background: lamp.raised, color: C.chalk, border: `1px solid ${chalkA(0.28)}`, boxShadow: '0 3px 6px rgba(10,8,6,.4)', borderRadius: 14, word: { fontFamily: 'inherit', fontSize: 10, fontWeight: 700, letterSpacing: '.03em', lineHeight: 1 }, fill: lamp.accent, ink: '#1f1a15', count: { background: lamp.accent, color: '#1f1a15', fontFamily: 'inherit', fontWeight: 800 } }
  return (
    <div ref={el} data-crowd-chip={chip.e} style={{ position: 'relative', width: 52, height: 58, boxSizing: 'border-box', padding: '5px 2px 4px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between',
      background: face.background, color: face.color, border: face.border, boxShadow: face.boxShadow, borderRadius: face.borderRadius, opacity: 0 }}>
      <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden dangerouslySetInnerHTML={{ __html: art.glyph(face.fill, face.ink) }} />
      <span style={{ ...face.word, whiteSpace: 'nowrap' }}>{art.word}</span>
      {chip.n > 1 && <span aria-hidden style={{ position: 'absolute', top: -7, left: -7, minWidth: 22, height: 18, padding: '0 5px', boxSizing: 'border-box', borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, lineHeight: 1, border: dc ? `2px solid ${color.gold}` : 'none', ...face.count }}>{`x${chip.n}`}</span>}
    </div>
  )
}

/** The rail. `feed` is for the lab: a stand-in for the room's crowd node. */
export function CrowdRail({ room, dc = false, feed, onPlay }: { room: string; dc?: boolean
  feed?: (on: (b: CrowdBurst) => void) => () => void
  /** the lab and tests: told when a burst is shown */
  onPlay?: (e: CrowdEmote) => void }) {
  const [on] = useCrowdOn()
  const [chips, setChips] = useState<Chip[]>([])
  const [place, setPlace] = useState<RailPlace | null>(null)
  const id = useRef(1)
  const lastSound = useRef(0)
  const timer = useRef(0)
  useEffect(() => {
    if (!on || !room) { setChips([]); return }
    const sub = feed ?? ((cb: (b: CrowdBurst) => void) => subscribeCrowd(room, cb))
    const off = sub(b => {
      const p = railPlace(readRailView())
      setPlace(p)
      if (p.slots === 0) return
      const now = Date.now()
      setChips(list => pushChip(list, b.e, now, p.slots, id.current++))
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setChips([]), CHIP_MS + 60)
      onPlay?.(b.e)
      if (now - lastSound.current >= SOUND_GAP_MS) { lastSound.current = now; cue('shared', 'crowd') }
    })
    return () => { off(); window.clearTimeout(timer.current) }
  }, [on, room, feed, onPlay])
  // a chip that has had its time goes (each merge restarts the one clock for the whole stack: the newest chip's)
  useEffect(() => {
    if (!chips.length) return
    const t = window.setInterval(() => setChips(list => { const now = Date.now(); const keep = list.filter(c => now - c.at < CHIP_MS); return keep.length === list.length ? list : keep }), 300)
    return () => window.clearInterval(t)
  }, [chips.length])
  if (!on || !place || !chips.length) return null
  return (
    <div aria-hidden data-crowd-rail style={{ position: 'fixed', zIndex: 61, right: place.right, top: place.top, width: place.width, display: 'flex', flexDirection: 'column', gap: place.gap, pointerEvents: 'none' }}>
      {chips.map(c => <ChipView key={c.id} chip={c} dc={dc} />)}
    </div>
  )
}
