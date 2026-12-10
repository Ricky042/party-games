// Table talk over the game (final_A/dc-chat §2–4): the layer that plays emotes and bubbles from their seats on the
// strip, and the emote picker, a tray from the bottom. The layer sits above takeovers and scrims and below the sheets,
// and never takes a tap. Where things go is place.ts; the beats are the handoff's, played with the Web Animations API.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { dcCue } from '../sound'
import { useMountCue } from '../useMountCue'
import type { DcEmoteMood } from '../../../types/dc'
import { DC_EMOTE_COOLDOWN_MS } from '../../../types/dc'
import { color, font, night } from '../tokens'
import { useDcNight } from '../night'
import { viewH, viewW } from '../../../design/simulate'
import { prefersReduced } from '../motion/timing'
import { HeroEmote } from './HeroEmote'
import { EMOTE_MOODS, MOOD } from './emoteArt'
import { heroTone } from './heroTalk'
import { emoteSize, placeBubble, placeEmote, replaceEmotes, tauntSize } from './place'
import { MEMES, TAUNT, TAUNTS, isTaunt } from './tauntArt'
import type { PlacedEmote, SeatPoint } from './place'
import type { TableTalk } from './useTableTalk'


const EASE = { snap: 'cubic-bezier(.2,.9,.3,1.25)', drop: 'cubic-bezier(.3,1.5,.5,1)', out: 'cubic-bezier(.2,.8,.2,1)', in: 'cubic-bezier(.5,0,.8,.4)' }
const BUBBLE = '#fffaf0'
/** Reduced motion: the phone's setting, or the motion lab's box (it marks the screen) */
const reducedNow = () => prefersReduced() || !!document.querySelector('[data-dc-reduced]')
const INK = color.ink

type Players = Record<string, { name: string; hero?: string }>
/** `live`: read from a strip on screen now (a takeover covering it leaves the last ones seen, and no rings) */
interface Table { w: number; h: number; stripBottom: number; seats: Record<string, SeatPoint>; live: boolean }

/** Where the strip and its seats are, from the strip on screen (not one under a page turning, or in a sheet); the last
 *  ones seen when no strip is up (a takeover covers it), or spread along the top on a screen that has none. */
const findStrip = () => [...document.querySelectorAll<HTMLElement>('[data-talk-strip]')]
  .find(el => !el.closest('[aria-hidden="true"]') && el.getBoundingClientRect().height > 0)

/** Something is over the strip (an attack, a shown card, a sheet that takes taps): the strip is there but not on top at
 *  its middle. A screen with no strip at all (the end screen) is never covered. */
function stripCovered(root: HTMLElement | null): boolean {
  if (!document.querySelector('[data-talk-strip]')) return false
  const strip = findStrip()
  if (!strip) return true
  const r = strip.getBoundingClientRect()
  if (r.top < -2 || r.bottom > window.innerHeight) return false // pushed by the keyboard: the seats stay as last seen
  const top = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    .find(el => !root?.contains(el) && !el.closest('[data-talk-pass]'))
  return !!top && !strip.contains(top) && !top.contains(strip)
}

function readTable(root: HTMLElement | null, ids: string[], last: React.MutableRefObject<Table | null>): Table {
  const w = viewW(), h = viewH()
  const box = root?.getBoundingClientRect() ?? { left: 0, top: 0 }
  const strip = findStrip()
  const r = strip?.getBoundingClientRect()
  // a strip scrolled out of view (the keyboard up pushes the page) doesn't count: the seats are where they were last
  if (strip && r && r.top >= -2 && r.bottom <= window.innerHeight) {
    const seats: Record<string, SeatPoint> = {}
    strip.querySelectorAll<HTMLElement>('[data-talk-disc]').forEach(el => {
      const d = el.getBoundingClientRect()
      seats[el.dataset.talkDisc ?? ''] = { cx: d.left - box.left + d.width / 2, cy: d.top - box.top + d.height / 2, r: Math.max(d.width, d.height) / 2 }
    })
    last.current = { w, h, stripBottom: r.bottom - box.top, seats, live: true }
    return last.current
  }
  if (last.current) return { ...last.current, live: false }
  const top = safeTop() + 10 // the frame's top padding (Frame.tsx)
  return { w, h, stripBottom: top + 36, live: false, seats: Object.fromEntries(ids.map((id, i) => [id, { cx: 12 + (i + 0.5) * (w - 24) / ids.length, cy: top + 18, r: 15 }])) }
}
let safeTopPx: number | null = null
function safeTop() {
  if (safeTopPx !== null) return safeTopPx
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;top:0;height:var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px)));visibility:hidden'
  document.body.appendChild(probe)
  safeTopPx = probe.getBoundingClientRect().height
  probe.remove()
  return safeTopPx
}

/** The seat's ring while its emote or bubble is up: pops (200 Snap), fades at the end (160). */
function SeatRing({ from, seat, tone, fadeAt, reduced }: { from: string; seat: SeatPoint; tone: string; fadeAt: number; reduced: boolean }) {
  const el = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const e = el.current
    if (!e) return
    if (reduced) {
      e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, fill: 'both' })
      e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, delay: fadeAt, fill: 'forwards' })
      return
    }
    e.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.15)', offset: 0.6 }, { opacity: 1, transform: 'scale(1)' }], { duration: 200, easing: EASE.snap, fill: 'both' })
    e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: fadeAt, fill: 'forwards' })
  }, [fadeAt, reduced])
  const r = seat.r + 5
  // data-ring: the layer moves it with its seat each frame (a pill growing and shrinking as turns pass moves the seats)
  return <i ref={el} aria-hidden data-ring={from} style={{ position: 'absolute', left: seat.cx - r, top: seat.cy - r, width: r * 2, height: r * 2, borderRadius: '50%', zIndex: 1, boxShadow: `0 0 0 3px ${tone}, 0 0 0 5px ${INK}` }} />
}

/** An emote (§2, 2.7 s): it flies from the seat at the seat's size to its place (340 Drop), the word stamps in at 360,
 *  it holds with its loop, and goes back into the seat at 2340 (280 In; a taunt tile 150, §7b). Reduced: a fade in the
 *  still pose. */
function EmoteItem({ p, seat, seatNow, hero, name, mood, reduced }: { p: PlacedEmote; seat: SeatPoint; seatNow: () => SeatPoint; hero?: string; name: string; mood: DcEmoteMood; reduced: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  const pNow = useRef(p)
  pNow.current = p
  useLayoutEffect(() => {
    const e = el.current
    if (!e) return
    if (reduced) {
      e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, fill: 'both' })
      e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, delay: 2150, fill: 'forwards' })
      return
    }
    const dx = seat.cx - (p.left + p.size / 2), dy = seat.cy - (p.top + p.h / 2), k = (seat.r * 2) / p.size
    const T = (x: number, y: number, s: number) => `translate(${x}px,${y}px) scale(${s})`
    e.animate([{ opacity: 0, transform: T(dx, dy, k) }, { opacity: 1, transform: T(dx, dy, k), offset: 0.2 }, { opacity: 1, transform: T(0, 0, 1) }], { duration: 340, easing: EASE.drop, fill: 'both' })
    // back into the seat from where both are then (it may have slid up, the seat along)
    const t = window.setTimeout(() => {
      const q = pNow.current, s = seatNow()
      const bx = s.cx - (q.left + q.size / 2), by = s.cy - (q.top + q.h / 2), bk = (s.r * 2) / q.size
      e.animate([{ opacity: 1, transform: T(0, 0, 1) }, { opacity: 1, transform: T(bx, by, bk), offset: 0.7 }, { opacity: 0, transform: T(bx, by, bk) }], { duration: isTaunt(mood) ? 150 : 280, easing: EASE.in, fill: 'forwards' })
    }, 2340)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={el} data-emote-from={p.from} style={{ position: 'absolute', left: p.left, top: p.top, width: p.size, height: p.h, zIndex: 2 + p.row, transition: reduced ? undefined : 'left 260ms cubic-bezier(.2,.8,.2,1), top 260ms cubic-bezier(.2,.8,.2,1)' }}>
      <i aria-hidden data-tail style={{ position: 'absolute', top: -10, left: p.tail, marginLeft: -9, width: 0, height: 0, border: '9px solid transparent', borderBottom: '12px solid ' + INK, borderTop: 0 }} />
      <HeroEmote hero={hero} mood={mood} size="100%" still={reduced} wordDelay={360} />
      <span style={{ position: 'absolute', left: '50%', bottom: -6, transform: 'translateX(-50%)', background: INK, color: color.white, border: '2px solid ' + heroTone(hero, 'light'), borderRadius: 6,
        padding: '2px 7px 0', fontFamily: font.display, fontSize: 14, letterSpacing: '.05em', whiteSpace: 'nowrap', boxShadow: '2px 2px 0 #000' }}>{name}</span>
    </div>
  )
}

/** A bubble (§3, 3.4 s): it pops from its tail tip (240 Snap), holds, and shrinks back to it at 3240 (180 In). */
function BubbleItem({ from, seat, text, hero, name, emotes, table, tableNow, flow, reduced }: { from: string; seat: SeatPoint; text: string; hero?: string; name: string
  emotes: () => PlacedEmote[]; table: Table; tableNow: () => Table; flow: string; reduced: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  const tail = useRef<HTMLElement>(null)
  // the emotes went or came: up to the top it can reach (from the seat where it is now)
  const firstFlow = useRef(flow)
  useLayoutEffect(() => {
    const e = el.current
    if (!e || flow === firstFlow.current) return
    firstFlow.current = flow
    const t = tableNow(), s = t.seats[from] ?? seat
    const b = placeBubble(from, s, e.offsetWidth, emotes(), t.w, t.stripBottom)
    if (!reduced) e.style.transition = 'left 260ms cubic-bezier(.2,.8,.2,1), top 260ms cubic-bezier(.2,.8,.2,1)'
    e.style.left = b.left + 'px'; e.style.top = b.top + 'px'
    if (tail.current) tail.current.style.left = b.tail + 'px'
  }, [flow]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const e = el.current
    if (!e) return
    const b = placeBubble(from, seat, e.offsetWidth, emotes(), table.w, table.stripBottom)
    e.style.left = b.left + 'px'; e.style.top = b.top + 'px'; e.style.visibility = 'visible'
    if (tail.current) tail.current.style.left = b.tail + 'px'
    e.style.transformOrigin = `${b.tail}px -10px`
    if (reduced) {
      e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, fill: 'both' })
      e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, delay: 3120, fill: 'forwards' })
      return
    }
    e.animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.06)', offset: 0.65 }, { opacity: 1, transform: 'scale(1)' }], { duration: 240, easing: EASE.snap, fill: 'both' })
    e.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.2)' }], { duration: 180, delay: 3240, easing: EASE.in, fill: 'forwards' })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={el} data-bubble-from={from} style={{ position: 'absolute', left: 0, top: 0, visibility: 'hidden', zIndex: 5, maxWidth: 212, background: BUBBLE, border: '2.5px solid ' + INK, borderRadius: 14, boxShadow: '3px 3px 0 #000',
      padding: '6px 11px 7px', boxSizing: 'border-box', color: INK }}>
      <i ref={tail} aria-hidden data-tail style={{ position: 'absolute', top: -12, marginLeft: -8, width: 0, height: 0, border: '8px solid transparent', borderBottom: '12px solid ' + INK, borderTop: 0 }}>
        <i style={{ position: 'absolute', left: -5, top: 4.5, width: 0, height: 0, border: '5px solid transparent', borderBottom: '8px solid ' + BUBBLE, borderTop: 0 }} />
      </i>
      <small style={{ display: 'block', fontFamily: font.display, fontSize: 13, lineHeight: 1, letterSpacing: '.06em', marginBottom: 2, color: heroTone(hero, 'dark') }}>{name}</small>
      <p style={{ margin: 0, fontFamily: font.body, fontWeight: 700, fontSize: 15.5, lineHeight: 1.2, textWrap: 'pretty' } as React.CSSProperties}>{text}</p>
    </div>
  )
}

/** The one-time tip (§1): the bubble's look, its tail under YOU, for 4 s (240 Snap in, 150 out). */
function TalkTip({ at, reduced }: { at: SeatPoint; reduced: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  const left = Math.max(12, at.cx - 24)
  useLayoutEffect(() => {
    const e = el.current
    if (!e) return
    e.style.transformOrigin = (at.cx - left) + 'px -10px'
    if (reduced) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, fill: 'both' })
    else e.animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.06)', offset: 0.65 }, { opacity: 1, transform: 'scale(1)' }], { duration: 240, easing: EASE.snap, fill: 'both' })
    e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, delay: 3850, fill: 'forwards' })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={el} style={{ position: 'absolute', left, top: at.cy + at.r + 18, zIndex: 5, background: BUBBLE, border: '2.5px solid ' + INK, borderRadius: 14, boxShadow: '3px 3px 0 #000',
      padding: '6px 11px 7px', color: INK, fontFamily: font.body, fontWeight: 700, fontSize: 14, lineHeight: 1.2, whiteSpace: 'nowrap' }}>
      <i aria-hidden style={{ position: 'absolute', top: -12, left: at.cx - left, marginLeft: -8, width: 0, height: 0, border: '8px solid transparent', borderBottom: '12px solid ' + INK, borderTop: 0 }} />
      Hold your seat to react
    </div>
  )
}

export function TalkLayer({ talk, players, seatOrder, me, covered, takeover }: { talk: TableTalk; players: Players; seatOrder: string[]; me: string
  /** a sheet, a shown card, a flip or the LOG is up */
  covered: boolean
  /** an attack or another takeover has the screen (set as the game draws) */
  takeover?: React.MutableRefObject<boolean> }) {
  const root = useRef<HTMLDivElement>(null)
  const last = useRef<Table | null>(null)
  const placed = useRef(new Map<string, { p: PlacedEmote; seat: SeatPoint; ring: boolean }>())
  // Over the game only: while something covers it the layer hides (rings and all), others' emotes are skipped and
  // bubbles wait for the game (useTableTalk). Watched each frame, with the seats: a pill that grows and shrinks as the
  // turns pass moves its neighbours, and the rings, tails and the emotes' way home follow.
  const [hidden, setHidden] = useState(false)
  const coveredRef = useRef(covered)
  coveredRef.current = covered
  const setHeld = talk.setHeld
  useEffect(() => {
    let raf = 0, lastCheck = 0, was: boolean | null = null
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const r = root.current
      if (!r) return
      if (now - lastCheck > 100) {
        lastCheck = now
        const on = coveredRef.current || !!takeover?.current || stripCovered(r)
        if (on !== was) { was = on; setHidden(on); setHeld(on) }
      }
      if (!r.firstElementChild) return
      const strip = findStrip()
      if (!strip) return
      const box = r.getBoundingClientRect()
      const seatAt = (id: string) => {
        const d = strip.querySelector<HTMLElement>(`[data-talk-disc="${CSS.escape(id)}"]`)?.getBoundingClientRect()
        return d ? { cx: d.left - box.left + d.width / 2, cy: d.top - box.top + d.height / 2, r: Math.max(d.width, d.height) / 2 } : null
      }
      r.querySelectorAll<HTMLElement>('[data-ring]').forEach(el => {
        const s = seatAt(el.dataset.ring ?? '')
        if (!s) return
        const rr = s.r + 5
        el.style.left = s.cx - rr + 'px'; el.style.top = s.cy - rr + 'px'; el.style.width = el.style.height = rr * 2 + 'px'
      })
      r.querySelectorAll<HTMLElement>('[data-emote-from],[data-bubble-from]').forEach(el => {
        const s = seatAt(el.dataset.emoteFrom ?? el.dataset.bubbleFrom ?? '')
        const t = el.querySelector<HTMLElement>(':scope > [data-tail]')
        if (!s || !t) return
        const left = parseFloat(el.style.left) || 0
        t.style.left = (el.dataset.bubbleFrom ? Math.max(14, Math.min(el.offsetWidth - 14, s.cx - left)) : s.cx - left) + 'px'
      })
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); setHeld(false) }
  }, [takeover, setHeld])
  const tableNow = () => readTable(root.current, seatOrder, last)
  const seatNow = (id: string, fallback: SeatPoint) => () => (findStrip() ? tableNow().seats[id] : undefined) ?? fallback
  const bubbleSeats = useRef(new Map<string, { seat: SeatPoint; table: Table }>())
  const reduced = reducedNow()
  // a sound for each emote and bubble that arrives from another seat (yours has its own on the tap); those up at mount are
  // taken as heard, so a reload is quiet
  const heard = useRef<Set<string> | null>(null)
  if (!heard.current) heard.current = new Set([...talk.emotes.map(e => 'e' + e.key), ...talk.bubbles.map(b => 'b' + b.key)])
  useEffect(() => {
    const h = heard.current!
    for (const e of talk.emotes) {
      if (h.has('e' + e.key)) continue
      h.add('e' + e.key)
      if (e.from === me) continue
      const at = EMOTE_MOODS.findIndex(m => m.id === e.mood)
      dcCue('emote', { pitch: at < 0 ? 0 : (at % 7) - 3 })
    }
    for (const b of talk.bubbles) {
      if (h.has('b' + b.key)) continue
      h.add('b' + b.key)
      if (b.from !== me) dcCue('chat')
    }
  }, [talk.emotes, talk.bubbles, me])
  // forget what's gone; place what's new, among what's still up (worked out as it arrives, then kept)
  const live = new Set(talk.emotes.map(e => e.key))
  let table: Table | null = null
  let gone = false
  for (const k of [...placed.current.keys()]) if (!live.has(k)) { placed.current.delete(k); gone = true }
  if (gone && placed.current.size) {
    // one has gone: those left move up into its place, in the order they came (and to where their seats are now)
    table = readTable(root.current, seatOrder, last)
    const t = table
    const left = [...placed.current.entries()]
    const again = replaceEmotes(left.map(([, x]) => ({ from: x.p.from, seat: t.live ? t.seats[x.p.from] ?? x.seat : x.seat, size: x.p.size, h: x.p.h })), t.w, t.stripBottom)
    left.forEach(([k, x], i) => placed.current.set(k, { ...x, p: again[i] }))
  }
  for (const e of talk.emotes) {
    if (placed.current.has(e.key)) continue
    table ??= readTable(root.current, seatOrder, last)
    const seat = table.seats[e.from]
    if (!seat) continue
    // a taunt or meme is a tile, 120 × 100 (§7b)
    const tile = isTaunt(e.mood)
    const size = (tile ? tauntSize : emoteSize)(table.w, table.h, talk.emotes.length)
    placed.current.set(e.key, { p: placeEmote(e.from, seat, size, [...placed.current.values()].map(x => x.p), table.w, table.stripBottom, tile ? Math.round(size * 100 / 120) : size), seat, ring: table.live })
  }
  const liveB = new Set(talk.bubbles.map(b => b.key))
  for (const k of [...bubbleSeats.current.keys()]) if (!liveB.has(k)) bubbleSeats.current.delete(k)
  for (const b of talk.bubbles) {
    if (bubbleSeats.current.has(b.key)) continue
    table ??= readTable(root.current, seatOrder, last)
    const seat = table.seats[b.from]
    if (seat) bubbleSeats.current.set(b.key, { seat, table })
  }
  // the emotes' layout: a bubble places itself again when it changes
  const flow = [...placed.current.values()].map(x => `${x.p.from}${x.p.left}:${x.p.top}`).join()
  const nameOf = (id: string) => (id === me ? 'YOU' : (players[id]?.name ?? '').toUpperCase())
  const emoteFrom = new Set(talk.emotes.map(e => e.from))
  // the tip, once, under YOU
  const [tipAt, setTipAt] = useState<SeatPoint | null>(null)
  useLayoutEffect(() => { if (talk.tip) setTipAt(readTable(root.current, seatOrder, last).seats[me] ?? null) }, [talk.tip]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={root} aria-live="polite" style={{ position: 'fixed', inset: 0, zIndex: 62, pointerEvents: 'none', overflow: 'hidden', visibility: hidden ? 'hidden' : undefined }}>
      {talk.emotes.map(e => {
        const x = placed.current.get(e.key)
        if (!x) return null
        const tone = MOOD[e.mood]?.color ?? TAUNT[e.mood]?.bg ?? BUBBLE
        return (
          <div key={e.key}>
            {x.ring ? <SeatRing from={e.from} seat={x.seat} tone={tone} fadeAt={reduced ? 2300 : 2540} reduced={reduced} /> : null}
            <EmoteItem p={x.p} seat={x.seat} seatNow={seatNow(e.from, x.seat)} hero={players[e.from]?.hero} name={(players[e.from]?.name ?? '').toUpperCase()} mood={e.mood} reduced={reduced} />
          </div>
        )
      })}
      {talk.bubbles.map(b => {
        const x = bubbleSeats.current.get(b.key)
        if (!x) return null
        return (
          <div key={b.key}>
            {emoteFrom.has(b.from) || !x.table.live ? null : <SeatRing from={b.from} seat={x.seat} tone={BUBBLE} fadeAt={reduced ? 3120 : 3260} reduced={reduced} />}
            <BubbleItem from={b.from} seat={x.seat} text={b.text} hero={players[b.from]?.hero} name={nameOf(b.from)} reduced={reduced}
              emotes={() => [...placed.current.values()].map(v => v.p)} table={x.table} tableNow={tableNow} flow={flow} />
          </div>
        )
      })}
      {talk.tip && tipAt ? <TalkTip at={tipAt} reduced={reduced} /> : null}
    </div>
  )
}

/** The picker (§4): a tray from the bottom with your hero's 8 in two rows of 4. A tile sends at once; the tray stays,
 *  greyed, and counts the 3 s back, then the tiles come back with a bump. Tap outside, ✕ or swipe down to close. */
export type PickerTab = 'react' | 'taunt' | 'meme'
const PICKER_TABS: { id: PickerTab; label: string }[] = [{ id: 'react', label: 'REACT' }, { id: 'taunt', label: 'TAUNT' }, { id: 'meme', label: 'MEME' }]

/** REACT | TAUNT | MEME (§7b): the LOG | CHAT tabs' style, 36 high, Bangers 18. */
function PickerTabs({ tab, onTab, dark }: { tab: PickerTab; onTab: (t: PickerTab) => void; dark: boolean }) {
  return (
    <div role="tablist" style={{ display: 'flex', height: 36, margin: '0 12px 10px', border: '2.5px solid ' + (dark ? night.mystic : INK), borderRadius: 8, overflow: 'hidden', boxSizing: 'border-box' }}>
      {PICKER_TABS.map(t => {
        const on = t.id === tab
        return (
          <button key={t.id} data-sfx="tab" role="tab" aria-selected={on} onClick={() => onTab(t.id)}
            style={{ flex: 1, border: 0, margin: 0, minHeight: 44, marginTop: -4, marginBottom: -4, cursor: 'pointer', fontFamily: font.display, fontSize: 18, letterSpacing: '.06em',
              background: on ? (dark ? night.mysticDeep : INK) : 'transparent', color: on ? (dark ? color.white : color.gold) : 'inherit' }}>{t.label}</button>
        )
      })}
    </div>
  )
}

export function EmotePicker({ hero, heroName, coolLeft, onSend, onClose, tab, onTab }: { hero?: string; heroName: string; coolLeft: number; onSend: (m: DcEmoteMood) => void; onClose: () => void
  /** the tab shown (the last used, for the game) */
  tab: PickerTab; onTab: (t: PickerTab) => void }) {
  const dark = useDcNight()
  useMountCue('pickerOpen')
  const small = viewH() < 740
  const reduced = reducedNow()
  const tray = useRef<HTMLDivElement>(null)
  const scrim = useRef<HTMLDivElement>(null)
  const outside = useRef(false)
  const tiles = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (reduced) {
      scrim.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, fill: 'both' })
      tray.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, fill: 'both' })
      return
    }
    scrim.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'both' })
    tray.current?.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { duration: 280, easing: EASE.out, fill: 'both' })
  }, [reduced])
  const cool = coolLeft > 0
  const wasCool = useRef(cool)
  useLayoutEffect(() => {
    if (wasCool.current && !cool && !reduced) tiles.current?.querySelectorAll<HTMLElement>('[data-tile]').forEach(t => t.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 240, easing: EASE.snap }))
    wasCool.current = cool
  }, [cool, reduced])
  // swipe down to close
  const drag = useRef<number | null>(null)
  const ink = dark ? color.card : INK
  const n = Math.ceil(coolLeft / 1000)
  return (
    <>
      {/* a tap outside closes it; no grey behind it (the user's call, #239: the handoff's 25% scrim greyed the game) */}
      {/* only a tap that starts here: letting go of the hold that opened the picker sends a click here too, which shut
          it at once unless the phone had begun selecting text (#277) */}
      <div ref={scrim} aria-hidden data-talk-pass onPointerDown={() => { outside.current = true }} data-sfx="sheetClose" onClick={() => { if (outside.current) onClose(); outside.current = false }} style={{ position: 'fixed', inset: 0, zIndex: 61, background: 'transparent' }} />
      <div ref={tray} role="dialog" aria-label={heroName + ': react'}
        onPointerDown={e => { drag.current = e.clientY }} onPointerUp={e => { if (drag.current !== null && e.clientY - drag.current > 60) onClose(); drag.current = null }}
        style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 63, background: dark ? night.band : color.card, color: ink, borderTop: '2.5px solid ' + (dark ? night.mystic : INK), borderRadius: '14px 14px 0 0',
          boxShadow: '0 -6px 0 rgba(0,0,0,' + (dark ? '.35' : '.2') + ')', display: 'flex', flexDirection: 'column', paddingBottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 12px)', touchAction: 'none' }}>
        <i aria-hidden style={{ width: 40, height: 5, borderRadius: 3, background: dark ? 'rgba(246,238,219,.3)' : 'rgba(43,33,25,.35)', margin: '7px auto 0', flex: 'none' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 12px 10px' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: font.display, fontSize: 23, letterSpacing: '.04em', lineHeight: 1.1 }}>{heroName.toUpperCase()} · REACT</div>
            <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5, opacity: 0.8 }}>{cool ? 'Sent. One emote every 3 seconds.' : 'Everyone sees it over your seat.'}</div>
          </div>
          {cool ? (
            <svg width="44" height="44" viewBox="0 0 44 44" aria-label={n + ' seconds'}>
              <circle cx="22" cy="22" r="19" fill="none" stroke={dark ? 'rgba(246,238,219,.2)' : 'rgba(43,33,25,.18)'} strokeWidth="4" />
              <circle cx="22" cy="22" r="19" fill="none" stroke={dark ? night.mystic : INK} strokeWidth="4" pathLength={100} strokeDasharray={`${(coolLeft / DC_EMOTE_COOLDOWN_MS) * 100} 100`} transform="rotate(-90 22 22)" strokeLinecap="round" />
              <text x="22" y="29" textAnchor="middle" fontFamily="Bangers" fontSize="21" fill="currentColor">{n}</text>
            </svg>
          ) : null}
          <button data-sfx="sheetClose" onClick={onClose} aria-label="Close" style={{ flex: 'none', width: 44, height: 44, borderRadius: '50%', border: '2px solid currentColor', background: 'transparent', color: 'inherit', fontFamily: font.body, fontWeight: 700, fontSize: 18, cursor: 'pointer' }}>✕</button>
        </div>
        <PickerTabs tab={tab} onTab={onTab} dark={dark} />
        <div ref={tiles} style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, padding: '0 12px' }}>
          {(tab === 'taunt' ? TAUNTS : tab === 'meme' ? MEMES : EMOTE_MOODS).map(m => (
            <button key={m.id} data-sfx="emoteSend" data-tile aria-label={m.label} disabled={cool}
              onPointerDown={e => { if (!cool) e.currentTarget.animate([{ transform: 'scale(1)' }, { transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: 160, easing: EASE.out }) }}
              onClick={() => onSend(m.id)}
              style={{ position: 'relative', height: small ? 84 : 96, minWidth: 0, borderRadius: 10, border: dark ? '2px solid rgba(143,211,208,.6)' : '2px solid ' + INK, background: dark ? night.ground : color.white,
                boxShadow: dark ? 'none' : '2px 2px 0 ' + INK, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, padding: 0, color: 'inherit', cursor: cool ? 'default' : 'pointer',
                filter: cool ? 'grayscale(1)' : undefined, opacity: cool ? 0.4 : 1, transition: 'filter 200ms, opacity 200ms' }}>
              {/* a taunt or meme tile is 120 × 100: as wide as the emote's pose would be tall, plus a little */}
              <HeroEmote hero={hero} mood={m.id} still size={tab === 'react' ? (small ? 60 : 70) : (small ? 64 : 74)} />
              <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap' }}>{m.label.replace('Thumbs up · ', '')}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
