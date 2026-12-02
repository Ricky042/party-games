// Duel for Middle-earth, round 2: the motion played from the engine's events (final_A/lotr/v2/LOTR Motion v2.html,
// M1–M46). Each phone queues the events it hasn't seen and plays one beat at a time, each starting on the settle of
// the one before, in design's order: the other player's move told first (M38's popup, every move, the card flying from
// its slot into the window), the take (M1/M4, M2: hers flies on from the window), what the card gives (M12, M3, M9 with M10), the map in one sheet (M6, M7, M5, M8, M36), the
// braziers (M11), choices, then the turn (M13, M15). While beats play the table shows the state as it was and each
// beat moves it on. A reload replays nothing. Three or more of the other player's moves at once: catching up (M41).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import type { LotrEvent, LotrState, Region, Slot, TokenPower } from '../../types/lotr'
import { CARDS, LANDMARKS, REGIONS, REGION_NAMES, TOKENS } from '../../data/lotrCards'
import { isPresent, opponentOf } from '../../utils/lotrLogic'
import { AMB, CardFace, EMB, Seal, Tok } from './Card'
import { Coin, Mark } from './Parts'
import { RACE_NAME } from './view'
import { Fx, T, an, arc, boxIn, reduced, setSpeed } from './motion'
import type { Box } from './motion'
import { applyToBoard, mapBeatMs } from './BeatSheetV2'
import type { Board, MapAnim, SheetState } from './BeatSheetV2'
import { summarize } from './PopupsV2'
import type { MoveSummary } from './PopupsV2'
import { Cap, tokenGeom } from './ChoicesV2'
import { BonusMark, SHRINK_AT, SHRINK_MS, roadStart, walkMs } from './RoadV3'
import { Lead } from './Sheet'
import { Icon } from './icons'
import type { Frame } from './frame'
import { lotrSfx } from './LotrAudio'
import { lotrBeatSounds } from '../../audio/derive/lotrSounds'

/** Keys of lit braziers, as the engine names them: "pid race elves", "pid region arnor". */
export function litKeys(s: LotrState): Set<string> {
  const k = new Set<string>()
  for (const pid of s.seatOrder) {
    const p = s.players[pid]
    if (!p) continue
    for (const c of p.cards) { const r = CARDS[c]?.race; if (r) k.add(`${pid} race ${r}`) }
    for (const r of REGIONS) if (isPresent(s, pid, r)) k.add(`${pid} region ${r}`)
  }
  return k
}

export interface PlayerView { cards: string[]; tokens: TokenPower[] }

/** What the table shows while beats play (null fields: the live state). */
export interface Shown {
  road: { fr: number; gap: number } | null
  coins: Record<string, number> | null
  lit: Set<string> | null
  layout: Slot[] | null
  chapter: 1 | 2 | 3 | null
  players: Record<string, PlayerView> | null
  /** taken slots, gone from the front row */
  gaps: number[]
  /** the card in the popup's window: its slot in the row stands empty (M38) */
  told: number | null
  /** front cards arriving now (M2, M31), with their delays */
  deal: Map<number, number>
  /** tiles turning over now (M2), with their delays */
  flip: Map<number, number>
  /** the layout dealing in (M31) */
  dealTiles: boolean
  myTurn: boolean | null
  /** the chapter opening on screen (M30) */
  chapterOpen: { chapter: 1 | 2 | 3; leaving: boolean } | null
  /** the new chapter's layout waits, unseen, for its deal (M30 → M31) */
  hideLayout: boolean
}

const EMPTY: Shown = { road: null, coins: null, lit: null, layout: null, chapter: null, players: null, gaps: [], told: null, deal: new Map(), flip: new Map(), dealTiles: false, myTurn: null, chapterOpen: null, hideLayout: false }

type Popup = { kind: 'popup'; s: MoveSummary; slot?: number }
/** the other player's kept token, shown in the Alliance window they chose it in, before M13 */
type KeepTell = { kind: 'keepTell'; by: string; token: TokenPower; options: TokenPower[] }
type QEvent = LotrEvent | Popup | KeepTell
interface Beat { ev: QEvent; pre: LotrState; post: LotrState; card?: string }

interface Piece { id: number; node: ReactNode }

/** the chapter opening's lift, fully faded */
const LIFT = 540
/** how long a layout takes to deal (M31): its last mini landing and turning over (660), or its last front card rising */
export function dealMs(layout: Slot[]): number {
  const front = layout.filter(t => t.faceUp && !t.taken).length
  return 40 * layout.length + Math.max(620, 60 * Math.max(0, front - 1) + 360)
}
/** when each front card rises in a deal (M31): after the whole layout, 60 apart */
export function dealDelays(layout: Slot[]): Map<number, number> {
  const front = layout.map((t, k) => ({ t, k })).filter(({ t }) => t.faceUp && !t.taken)
  return new Map(front.map(({ k }, i) => [k, 40 * layout.length + i * 60]))
}

const MAP_KINDS = ['units', 'move', 'removeUnit', 'removeFortress', 'landmark', 'fortress']
const TC: Record<string, string> = { grey: '#A7A398', yellow: '#E2B648', blue: '#36659A', green: '#4A7739', red: '#A33A26', purple: '#5E3F80' }
export const tcOf = (c: string) => TC[c]

function roadOf(s: LotrState) {
  const fel = s.seatOrder.find(id => s.players[id]?.side === 'fellowship')
  const sau = s.seatOrder.find(id => s.players[id]?.side === 'sauron')
  return { fr: fel ? s.players[fel].quest : 0, gap: 14 - (sau ? s.players[sau].quest : 0) }
}
const playersOf = (s: LotrState): Record<string, PlayerView> => Object.fromEntries(s.seatOrder.filter(id => s.players[id]).map(id => [id, { cards: [...s.players[id].cards], tokens: [...s.players[id].tokens] }]))

/** Splits a batch of events into moves: each take or Landmark and what follows it. */
function movesOf(evs: LotrEvent[]): LotrEvent[][] {
  const out: LotrEvent[][] = []
  for (const e of evs) {
    if (e.kind === 'take' || e.kind === 'landmark' || !out.length) out.push([e])
    else out[out.length - 1].push(e)
  }
  return out
}

export interface CatchUp { rows: MoveSummary[]; watchMs: number | null }

/** How long the token the other player kept stays in its window, as long as PP1 has to be read; a tap moves on. */
const KEEP_TELL = 2900

/**
 * `view`: where the player is. On the table every beat plays; on the map tab map beats play in place and the others
 * wait; anywhere else (a read, Everything played, a menu) the queue waits until the player is back.
 */
export function useBeatsV2({ gs, me, rootRef, view, F }: { gs: LotrState | null; me: string; rootRef: RefObject<HTMLDivElement>; view: 'table' | 'map' | 'away'; F: Frame }) {
  const [shown, setShown] = useState<Shown>(EMPTY)
  // the road as shown, for a beat that needs to know where it walks from
  const roadRef = useRef<Shown['road']>(null)
  roadRef.current = shown.road
  const [pieces, setPieces] = useState<Piece[]>([])
  const [busy, setBusy] = useState(false)
  const [popup, setPopup] = useState<{ s: MoveSummary; ms: number; key: number; from: Box | null; closing?: boolean } | null>(null)
  const popupUp = useRef(false)
  const [keeping, setKeeping] = useState<{ by: string; token: TokenPower; options: TokenPower[] } | null>(null)
  const keepUp = useRef(false)
  const dealing = useRef(false)
  const [catchUp, setCatchUp] = useState<CatchUp | null>(null)
  const [sheet, setSheet] = useState<SheetState | null>(null)
  const [mapAnim, setMapAnim] = useState<MapAnim | null>(null)
  const [mapStill, setMapStill] = useState(false)
  const [board, setBoard] = useState<Board | null>(null)
  const sheetRef = useRef<SheetState | null>(null)
  const boardRef = useRef<Board | null>(null)
  const choiceMark = useRef<string | null>(null)
  const viewRef = useRef(view)
  const waiting = useRef(false)
  const held = useRef(false)
  const seen = useRef<number | null>(null)
  const prevState = useRef<LotrState | null>(null)
  const queue = useRef<Beat[]>([])
  const running = useRef(false)
  const timers = useRef<number[]>([])
  const cur = useRef<{ id: number; cb: () => void } | null>(null)
  const pieceId = useRef(0)
  const latest = useRef<LotrState | null>(gs)
  const coinSrc = useRef<{ cx: number; cy: number } | null>(null)
  const readBox = useRef<Box | null>(null)
  const watching = useRef(false)
  const Fref = useRef(F)
  Fref.current = F
  latest.current = gs
  const handoff = useRef<(() => void) | null>(null)
  // New events are seen while rendering, so the very first frame with them already shows the state as it was: the
  // effect below would otherwise let one render through with the new state (a road token hopping forward then
  // back, counts rolling early, front cards sliding and back).
  const lastGs = useRef<LotrState | null>(gs)
  const pending = useRef<LotrState | null>(null)
  if (gs !== lastGs.current) {
    const pre = lastGs.current
    lastGs.current = gs
    if (gs && pre && seen.current != null && gs.phase !== 'lobby' && !running.current && (gs.events ?? []).some(e => e.n > (seen.current ?? 0))) pending.current = pre
  }
  useEffect(() => () => { timers.current.forEach(clearTimeout); setSpeed(1) }, [])
  useEffect(() => {
    viewRef.current = view
    if (waiting.current && view !== 'away' && !hidden.current) { waiting.current = false; next() }
  }, [view]) // eslint-disable-line react-hooks/exhaustive-deps
  // CU1 (v3, item 12c): while the app is in the background the beats wait; back in it, two or more of the other
  // player's moves (extra turns included) open the catch-up summary, and one plays as usual (PP1)
  const hidden = useRef(typeof document !== 'undefined' && document.hidden)
  const missed = useRef<LotrEvent[][]>([])
  useEffect(() => {
    const onVis = () => {
      hidden.current = document.hidden
      if (document.hidden) return
      const away = missed.current
      missed.current = []
      const s = latest.current
      if (away.length >= 2 && queue.current.length && s && !held.current) {
        const rows = away.map(m => summarize(m, s, me)).filter((x): x is MoveSummary => !!x)
        held.current = true
        waiting.current = false
        setCatchUp({ rows, watchMs: queue.current.length > 12 ? null : Math.round(queue.current.reduce((n, b) => n + estimate(b), 0) / 2.5) })
        return
      }
      if (waiting.current && viewRef.current !== 'away') { waiting.current = false; next() }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const at = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, T(ms))) }
  const put = (ms: number, node: ReactNode) => {
    const id = ++pieceId.current
    setPieces(p => [...p, { id, node }])
    at(ms + 60, () => setPieces(p => p.filter(x => x.id !== id)))
  }
  const box = (sel: string) => boxIn(rootRef.current, rootRef.current?.querySelector(sel))
  /** run `f` after `ms` as the beat in progress (a new event or a tap finishes it at once) */
  const step = (ms: number, f: () => void) => {
    const id = window.setTimeout(() => { cur.current = null; f() }, T(ms))
    cur.current = { id, cb: f }
    timers.current.push(id)
  }
  /** finishes the beat in progress at its end state, at once */
  const finishCurrent = () => {
    const c = cur.current
    if (!c) return
    clearTimeout(c.id)
    cur.current = null
    c.cb()
  }

  // ── new events arrive ────────────────────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    pending.current = null
    if (!gs) return
    const pre = prevState.current
    prevState.current = gs
    if (seen.current == null || gs.phase === 'lobby') { seen.current = gs.seq ?? 0; return }
    const fresh = (gs.events ?? []).filter(e => e.n > (seen.current ?? 0))
    seen.current = gs.seq ?? seen.current
    if (!fresh.length || !pre) return
    const them = opponentOf(gs, me)
    const wasRunning = running.current
    if (!wasRunning) {
      setShown(s => ({ ...s, road: roadOf(pre), coins: Object.fromEntries(pre.seatOrder.map(id => [id, pre.players[id]?.coins ?? 0])),
        lit: litKeys(pre), layout: pre.layout, chapter: pre.chapter, players: playersOf(pre), myTurn: pre.turn === me && pre.phase === 'playing' }))
      boardRef.current = { units: pre.units, fortresses: pre.fortresses }
      setBoard(boardRef.current)
    }
    // the other player's moves: M38's popup tells every one first (the user's call), then its card flies on from the window
    const moves = movesOf(fresh)
    const theirMoves = moves.filter(m => (m[0].kind === 'take' || m[0].kind === 'landmark') && m[0].by === them)
    for (const m of moves) {
      let card: string | undefined
      m.forEach((ev, i) => {
        if (ev.kind === 'take') card = ev.cardId
        if (ev.kind === 'landmark') card = undefined
        const tell = i === 0 && (ev.kind === 'take' || ev.kind === 'landmark') && ev.by === them ? summarize(m, gs, me) : null
        if (tell) queue.current.push({ ev: { kind: 'popup', s: tell, ...(ev.kind === 'take' ? { slot: ev.slot } : {}) }, pre, post: gs, card })
        if (ev.kind === 'keep' && ev.by === them) queue.current.push({ ev: { kind: 'keepTell', by: ev.by, token: ev.token, options: ev.options }, pre, post: gs, card })
        queue.current.push({ ev, pre, post: gs, card })
      })
    }
    // a new event finishes the beat in progress at its end state (design's order note), but the popup keeps its time:
    // the other player choosing a Region a second later mustn't take it away before it's been read. Nor can a move cut a
    // chapter's opening and deal: ending that beat early would show the new table under them
    if (wasRunning && !popupUp.current && !keepUp.current && !dealing.current) finishCurrent()
    // M41: two or more of their moves waiting (v3; three before): the summary first, Watch (2.5×) or Show the table
    if (hidden.current) missed.current.push(...theirMoves)
    // a batch of two or more of their moves at once is a return too (a reconnect)
    if (theirMoves.length >= 2 && !wasRunning && !hidden.current) {
      const rows = theirMoves.map(m => summarize(m, gs, me)).filter((x): x is MoveSummary => !!x)
      held.current = true
      running.current = true
      setBusy(true)
      setCatchUp({ rows, watchMs: fresh.length > 12 ? null : Math.round(queue.current.reduce((n, b) => n + estimate(b), 0) / 2.5) })
      return
    }
    if (!wasRunning) { running.current = true; setBusy(true); timers.current.push(window.setTimeout(next, 30)) }
  }, [gs]) // eslint-disable-line react-hooks/exhaustive-deps

  /** a rough length of a beat at 1×, for Watch's label */
  function estimate(b: Beat): number {
    switch (b.ev.kind) {
      case 'take': return 900
      case 'popup': return 1200 * 2.5
      case 'keepTell': return KEEP_TELL
      case 'quest': return walkMs((b.ev as Extract<LotrEvent, { kind: 'quest' }>).to - (b.ev as Extract<LotrEvent, { kind: 'quest' }>).from) + 180
      case 'coins': return 800
      default: return MAP_KINDS.includes(b.ev.kind) ? 1600 : 500
    }
  }

  const isMap = (b: Beat) => MAP_KINDS.includes(b.ev.kind)

  function next() {
    running.current = true
    setBusy(true)
    dealing.current = false
    if (held.current) return
    if (popupUp.current && queue.current[0]?.ev.kind !== 'take') lowerPopup()
    if (viewRef.current === 'away' || hidden.current) { waiting.current = true; return }
    const b = queue.current[0]
    if (!b) { if (sheetRef.current) closeSheet(finish); else finish(); return }
    if (isMap(b)) {
      queue.current.shift()
      if (viewRef.current === 'map') { const ms = playMap(b); step(ms, () => { endMap(); next() }); return }
      if (!sheetRef.current) { const open = openSheet(b); step(open, () => { const ms = playMap(b); step(ms, () => { endMap(); next() }) }) }
      else { const ms = playMap(b); step(ms, () => { endMap(); next() }) }
      return
    }
    if (sheetRef.current) { closeSheet(next); return }
    if (viewRef.current !== 'table') { waiting.current = true; return }
    queue.current.shift()
    const ms = play(b)
    step(ms, next)
  }

  /** The queue is empty: the live state shows. */
  function finish() {
    running.current = false
    dealing.current = false
    boardRef.current = null
    setBoard(null)
    if (watching.current) { watching.current = false; setSpeed(1) }
    setShown(sh => ({ ...EMPTY, deal: sh.deal, flip: sh.flip }))
    at(900, () => setShown(sh => ({ ...sh, deal: new Map(), flip: new Map() })))
    setBusy(false)
  }

  // ── catching up (M41) ──────────────────────────────────────────────────────────────────────────────
  function watch() {
    setCatchUp(null)
    held.current = false
    watching.current = true
    setSpeed(2.5)
    next()
  }
  /** Show the table (M41), or you act while beats are still to play: everything jumps to its end state at once. */
  function showTable() {
    setCatchUp(null)
    held.current = false
    waiting.current = false
    queue.current = []
    if (cur.current) { clearTimeout(cur.current.id); cur.current = null }
    setPieces([])
    setPopup(null)
    popupUp.current = false
    setKeeping(null)
    keepUp.current = false
    sheetRef.current = null
    setSheet(null)
    finish()
  }

  // ── the beat sheet (MAP_BEATS.md) ──────────────────────────────────────────────────────────────────
  function openSheet(b: Beat): number {
    const ev = b.ev as LotrEvent & { by: string }
    const mine = ev.by === me
    const stay = mine && choiceMark.current != null
    const sh: SheetState = { mode: stay ? 'stay' : 'rise', theirs: !mine, closing: false, key: Date.now(), ...headerFor(b), ...(stay ? { pressed: choiceMark.current as string } : {}) }
    choiceMark.current = null
    sheetRef.current = sh
    setSheet(sh)
    setMapAnim(animOf(b))
    setMapStill(true)
    return stay ? 120 : 280
  }
  function closeSheet(cb: () => void) {
    const sh = sheetRef.current
    if (!sh) { cb(); return }
    const hold = reduced() ? 600 : sh.theirs ? 900 : 500
    step(hold, () => {
      setSheet(x => (x ? { ...x, closing: true } : x))
      step(240, () => { sheetRef.current = null; setSheet(null); setMapAnim(null); setMapStill(false); cb() })
    })
  }
  /** the beat's sound, from its own start: footfalls and a fight after the landing are timed inside it (at() runs at the show's speed, and a skip clears it) */
  function sound(b: Beat) {
    for (const o of lotrBeatSounds(b.ev as Parameters<typeof lotrBeatSounds>[0], b.post, me)) {
      const play = () => lotrSfx.cue(o.cue, { ...(o.gain != null ? { gain: o.gain } : {}), ...(o.pitch != null ? { pitch: o.pitch } : {}) })
      if (o.at) at(o.at, play); else play()
    }
  }

  function playMap(b: Beat): number {
    sound(b)
    const ev = b.ev as LotrEvent
    const k = Date.now()
    let anim: MapAnim
    switch (ev.kind) {
      case 'units': anim = { kind: 'units', by: ev.by, region: ev.region, amount: ev.amount, fought: ev.fought, key: k }; break
      case 'move': anim = { kind: 'move', by: ev.by, from: ev.from, to: ev.to, fought: ev.fought, key: k }; break
      case 'removeUnit': anim = { kind: 'remove', by: ev.by, region: ev.region, what: 'unit', key: k }; break
      case 'removeFortress': anim = { kind: 'remove', by: ev.by, region: ev.region, what: 'fortress', key: k }; break
      case 'fortress': anim = { kind: 'fortress', by: ev.by, region: ev.region, key: k }; break
      case 'landmark': {
        const lm = LANDMARKS[ev.id]
        let units = 0, fought = 0
        const own = (x: Beat) => (x.ev.kind === 'fortress' || x.ev.kind === 'units') && (x.ev as { by: string }).by === ev.by && (x.ev as { region: Region }).region === lm.region
        while (queue.current.length && own(queue.current[0])) {
          const e = queue.current.shift()!.ev as LotrEvent
          if (e.kind === 'units') { units = e.amount; fought = e.fought }
        }
        setShown(sh => ({ ...sh, coins: sh.coins ? { ...sh.coins, [ev.by]: (sh.coins[ev.by] ?? 0) - ev.paid } : null }))
        anim = { kind: 'landmark', by: ev.by, id: ev.id, region: lm.region, units, fought, key: k }
        break
      }
      default: return 0
    }
    const s = latest.current ?? b.post
    const before = boardRef.current ?? { units: b.pre.units, fortresses: b.pre.fortresses }
    const after = applyToBoard(before, anim, pid => opponentOf(s, pid))
    if (sheetRef.current) {
      const head = headerFor(b, anim)
      setSheet(x => (x ? { ...x, ...head } : x))
      sheetRef.current = { ...sheetRef.current, ...head }
    }
    current.current = { anim, applied: false }
    setMapAnim(anim)
    setMapStill(false)
    return mapBeatMs(anim, before, after, me, opponentOf(s, me))
  }
  const current = useRef<{ anim: MapAnim; applied: boolean } | null>(null)
  function endMap() {
    const c = current.current
    if (!c || c.applied) return
    c.applied = true
    const s = latest.current
    if (!s || !boardRef.current) return
    boardRef.current = applyToBoard(boardRef.current, c.anim, pid => opponentOf(s, pid))
    setBoard(boardRef.current)
    setMapStill(true)
  }
  /** Tap to skip: every map beat jumps to its end and the sheet lowers at once. */
  function skip() {
    if (!sheetRef.current) return
    if (cur.current) { clearTimeout(cur.current.id); cur.current = null }
    endMap()
    const s = latest.current
    while (queue.current.length && isMap(queue.current[0]) && s && boardRef.current) {
      const b = queue.current.shift()!
      const a = animOf(b)
      if (a) boardRef.current = applyToBoard(boardRef.current, a, pid => opponentOf(s, pid))
    }
    setBoard(boardRef.current)
    sheetRef.current = null
    setSheet(null)
    setMapAnim(null)
    setMapStill(false)
    next()
  }
  function animOf(b: Beat): MapAnim | null {
    const ev = b.ev as LotrEvent
    if (ev.kind === 'units') return { kind: 'units', by: ev.by, region: ev.region, amount: ev.amount, fought: ev.fought, key: 0 }
    if (ev.kind === 'move') return { kind: 'move', by: ev.by, from: ev.from, to: ev.to, fought: ev.fought, key: 0 }
    if (ev.kind === 'removeUnit') return { kind: 'remove', by: ev.by, region: ev.region, what: 'unit', key: 0 }
    if (ev.kind === 'removeFortress') return { kind: 'remove', by: ev.by, region: ev.region, what: 'fortress', key: 0 }
    if (ev.kind === 'fortress') return { kind: 'fortress', by: ev.by, region: ev.region, key: 0 }
    if (ev.kind === 'landmark') { const lm = LANDMARKS[ev.id]; return { kind: 'landmark', by: ev.by, id: ev.id, region: lm.region, units: lm.units ?? 0, fought: 0, key: 0 } }
    return null
  }
  /** The sheet's head and note for a beat. */
  function headerFor(b: Beat, anim?: MapAnim): Pick<SheetState, 'lead' | 'title' | 'sub' | 'note'> {
    const s = latest.current ?? b.post
    const ev = b.ev as LotrEvent & { by: string }
    const mine = ev.by === me
    const them = opponentOf(s, me)
    const name = s.players[ev.by]?.name ?? ''
    const cardId = b.card ?? (s.last?.what === 'play' && s.last.by === ev.by ? s.last.cardId : undefined)
    const card = cardId ? CARDS[cardId] : undefined
    const before = boardRef.current ?? { units: b.pre.units, fortresses: b.pre.fortresses }
    const a = anim ?? animOf(b)
    const after = a ? applyToBoard(before, a, pid => opponentOf(s, pid)) : before
    const pl = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
    const WORD = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven']
    const describe = (r: Region) => {
      const parts: string[] = []
      for (const pid of [me, them]) {
        const u = after.units[r]?.[pid] ?? 0, f = after.fortresses[r].includes(pid)
        if (!u && !f) continue
        parts.push(`${pid === me ? 'your' : `${s.players[pid]?.name ?? ''}'s`} ${[f ? 'fortress' : '', u ? pl(u, 'unit') : ''].filter(Boolean).join(' and ')}`)
      }
      return parts.length ? `${REGION_NAMES[r]}: ${parts.join('; ')}.` : `${REGION_NAMES[r]} empties.`
    }
    const lead = (n: ReactNode) => (mine ? n : <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Tok side={s.players[ev.by]?.side ?? 'sauron'} s={32} />{n}</span>)
    const unit = (pid: string) => <Mark name={s.players[pid]?.side === 'sauron' ? 'parts/unitSauron' : 'parts/unitFellowship'} size={16} />
    const fight = (pairs: number, r: Region) => <>{unit(ev.by)}<Icon name="x" size={12} />{unit(opponentOf(s, ev.by))} {`${WORD[pairs] ?? pairs} pair${pairs === 1 ? ' fights' : 's fight'}. ${describe(r)}`}</>
    switch (a?.kind) {
      case 'units': {
        const theirsThere = before.units[a.region]?.[ev.by === me ? them : me] ?? 0
        return {
          lead: lead(card?.colour === 'red' ? <Cap id={card.id} /> : <Lead><Mark name="parts/banner" size={18} /></Lead>),
          title: mine ? `Placing ${pl(a.amount, 'unit')}` : `${name} places ${pl(a.amount, 'unit')}`,
          sub: !mine && theirsThere ? `${REGION_NAMES[a.region]}, where ${theirsThere === 1 ? 'your unit stands' : `your ${theirsThere} stand`}` : REGION_NAMES[a.region],
          note: a.fought ? fight(a.fought, a.region) : <><Mark name="parts/banner" size={18} /> {describe(a.region)}</>,
        }
      }
      case 'move': return {
        lead: lead(<Lead><Mark name="parts/maneuverMove" size={18} /></Lead>),
        title: mine ? 'Moving a unit' : `${name} moves a unit`,
        sub: `${REGION_NAMES[a.from]} to ${REGION_NAMES[a.to]}`,
        note: a.fought ? <>{unit(ev.by)}<Icon name="x" size={12} />{unit(opponentOf(s, ev.by))} {mine ? `Your unit meets ${s.players[them]?.name}'s. Both are removed.` : `${name}'s unit meets yours. Both are removed.`}</> : <>{describe(a.to)}</>,
      }
      case 'remove': return {
        lead: lead(<Lead><Mark name={a.what === 'unit' ? 'parts/maneuverRemoveUnit' : 'parts/fortress'} size={18} /></Lead>),
        title: a.what === 'unit' ? (mine ? 'Removing an enemy unit' : `${name} removes one of your units`) : (mine ? 'Removing an enemy fortress' : `${name} removes your fortress`),
        sub: REGION_NAMES[a.region],
        note: <>{describe(a.region)}</>,
      }
      case 'landmark': return {
        lead: lead(<Lead><Icon name="lm" size={20} /></Lead>),
        title: LANDMARKS[a.id].name,
        sub: mine ? `Built in ${REGION_NAMES[a.region]}` : `${name} builds it in ${REGION_NAMES[a.region]}`,
        note: a.fought ? fight(a.fought, a.region) : <><Mark name="parts/fortress" size={18} /> {describe(a.region)}</>,
      }
      case 'fortress': return {
        lead: lead(<Lead><Mark name="parts/fortress" size={18} /></Lead>),
        title: mine ? 'A fortress' : `${name}'s fortress`,
        sub: REGION_NAMES[a.region],
        note: <><Mark name="parts/fortress" size={18} /> {describe(a.region)}</>,
      }
      default: return { lead: null, title: '', sub: '', note: null }
    }
  }

  // ── one beat ─────────────────────────────────────────────────────────────────────────────────────
  function play(b: Beat): number {
    sound(b)
    const ev = b.ev
    switch (ev.kind) {
      case 'take': return beatTake(ev, b.pre)
      case 'popup': return beatPopup(ev.s, ev.slot)
      case 'reveal': return beatReveal(ev.slots, b.pre)
      case 'coins': return beatCoins(ev.by, ev.amount, ev.why)
      case 'loseCoin': return beatLoseCoin(ev.victim)
      case 'quest': return beatQuest(ev)
      case 'bonus': return beatBonus(ev)
      case 'keepTell': keepUp.current = true; setKeeping({ by: ev.by, token: ev.token, options: ev.options }); return KEEP_TELL
      case 'keep': return beatKeep(ev.by, ev.token, ev.options)
      case 'discardGrey': return beatGrey(ev.by, ev.cardId)
      case 'fromDiscard': return beatFromDiscard(ev.by, ev.cardId)
      case 'lit': return beatLit(ev)
      case 'again': return beatAgain(ev.by)
      case 'chapter': return beatChapter(b.post)
      default: return 0
    }
  }

  const playerBar = (pid: string) => (pid === me ? '[data-bar="me"]' : '[data-bar="them"]')
  const sideOf = (pid: string) => latest.current?.players[pid]?.side ?? (pid === me ? 'fellowship' : 'sauron')
  /** Where a card's effect lands (M1, M1g, M1y, M3, M16): the road token, its brazier, mid-screen for coins, the skill box, the map. */
  function destOf(c: (typeof CARDS)[string], by: string): { box: Box | null; scale: number } {
    const F = Fref.current
    switch (c.colour) {
      case 'blue': return { box: box(sideOf(by) === 'fellowship' ? '[data-tok="fr"]' : '[data-tok="naz"]'), scale: 0.18 }
      case 'green': return { box: box(`[data-brazier="${c.race}"]`), scale: 0.14 }
      // a first skill card goes where its box will open: the start of the bar's chips
      case 'grey': {
        const chips = box(`${playerBar(by)} [data-chips]`)
        const start = chips && { x: chips.x, y: chips.y, w: 40, h: chips.h, cx: chips.x + 20, cy: chips.cy }
        return { box: box(`${playerBar(by)} [data-skills]`) ?? start ?? box(`[data-coin="${by}"]`), scale: 0.16 }
      }
      case 'yellow': return { box: { x: F.W / 2 - 20, y: F.H * 0.42, w: 40, h: 40, cx: F.W / 2, cy: F.H * 0.42 + 20 }, scale: 0.5 }
      default: return { box: { x: F.W / 2 - 20, y: F.H * 0.4, w: 40, h: 40, cx: F.W / 2, cy: F.H * 0.4 + 20 }, scale: 0.3 }
    }
  }
  const updatePlayer = (pid: string, f: (p: PlayerView) => PlayerView) => setShown(sh => {
    const ps = sh.players ?? (latest.current ? playersOf(latest.current) : {})
    return { ...sh, players: { ...ps, [pid]: f(ps[pid] ?? { cards: [], tokens: [] }) } }
  })

  // M1 (yours, from the read: the card arcs onto where its effect lands, 520 settle at 120) and M16 (theirs: the card
  // lifts 14 px and rings ember, 220 settle, then arcs, 520 settle at 260); M4: a discard turns face down and drops
  function beatTake(ev: Extract<LotrEvent, { kind: 'take' }>, pre: LotrState): number {
    const c = CARDS[ev.cardId]
    const yours = ev.by === me
    // yours flies from the read's card, hers from the popup's window; with neither, from its slot
    const fromRead = yours ? readBox.current : box('[data-popup-card]')
    readBox.current = null
    const src = fromRead ?? box(`[data-slot="${ev.slot}"]`) ?? { x: Fref.current.W / 2 - 40, y: Fref.current.H * 0.55, w: 80, h: 120, cx: Fref.current.W / 2, cy: Fref.current.H * 0.55 + 60 }
    // M48 (with M2): the card-back mark in its "Reveals n" tab flies to each card the take turns over, growing to its
    // size (360 settle at 180, 60 apart); those cards turn at 540
    const nextEv = queue.current[0]?.ev
    if (nextEv?.kind === 'reveal') {
      queue.current.shift()
      const slots = nextEv.slots
      const g0 = box(`[data-slot="${ev.slot}"] [data-flips] > i`) ?? { x: src.cx - 3.5, y: src.y - 10, w: 7, h: 10, cx: src.cx, cy: src.y - 5 }
      slots.forEach((k, i) => {
        const t = box(`[data-tile="${k}"]`)
        if (!t) return
        put(180 + i * 60 + 360, <Fx x={g0.x} y={g0.y} z={31} play={el => {
          const kf = (o: number): Keyframe => ({ transform: `translate(${t.x - g0.x}px,${t.y - g0.y}px) scale(${t.w / g0.w},${t.h / g0.h})`, opacity: o })
          an(el.firstElementChild, [{ transform: 'none', opacity: 1 }, { ...kf(1), offset: 0.9 }, kf(0)], 360, 180 + i * 60, 'settle')
        }}>
          <i style={{ display: 'block', width: g0.w, height: g0.h, borderRadius: 1.5, background: '#3A3A44', boxShadow: 'inset 0 0 0 1px #8A8A98', transformOrigin: '0 0' }} />
        </Fx>)
      })
      at(540, () => { beatReveal(slots, pre) })
    }
    setShown(sh => ({ ...sh, told: null, gaps: [...sh.gaps, ev.slot], coins: sh.coins ? { ...sh.coins, [ev.by]: (sh.coins[ev.by] ?? 0) - ev.paid } : null,
      layout: (sh.layout ?? pre.layout).map((t, k) => (k === ev.slot ? { ...t, taken: true } : t)) }))
    const face = <CardFace c={c} x={0} y={0} w={src.w} h={src.h} wh={fromRead ? 'fit' : 'auto'} ph={fromRead ? undefined : Math.round(Math.min(src.w * 0.26, 28))} />
    // the read's card stays up until this flight takes its place
    const takeOver = () => { const f = handoff.current; handoff.current = null; f?.(); lowerPopup() }
    const z = fromRead && !yours ? 36 : 30 // over the popup, which fades under it
    if (!fromRead) takeOver()
    if (ev.what === 'discard') {
      // M47 (replaces M4): the card burns from its top edge down (clip-path, 460 in at 80), an ember line riding the
      // edge (500 in at 80), six sparks lifting off it (500 settle, 50 apart from 120); its coins rise out of the burn
      // onto your coin from 260 (M12)
      coinSrc.current = { cx: src.cx, cy: src.y + src.h * 0.45 }
      put(760, <Fx x={src.x} y={src.y} z={z} play={el => {
        takeOver()
        an(el.firstElementChild, [{ clipPath: 'inset(0 -12px 0 -12px)', transform: 'none' }, { clipPath: 'inset(100% -12px 0 -12px)', transform: 'translateY(-10px)' }], 460, 80, 'in')
        an(el.children[1], [{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${src.h - 10}px)`, opacity: 1, offset: 0.9 }, { transform: `translateY(${src.h - 10}px)`, opacity: 0 }], 500, 80, 'in')
        ;[...el.querySelectorAll('[data-spark]')].forEach((s, i) => an(s, [{ transform: 'none', opacity: 0 }, { transform: `translate(${i % 2 ? 8 : -8}px,-30px)`, opacity: 1, offset: 0.3 }, { transform: `translate(${i % 2 ? 14 : -14}px,-70px)`, opacity: 0 }], 500, 120 + i * 50, 'settle'))
      }}>
        <div style={{ position: 'relative', width: src.w, height: src.h }}>{face}</div>
        <div style={{ position: 'absolute', left: -10, top: -5, width: src.w + 20, height: 10, borderRadius: 5, background: `radial-gradient(closest-side,#FFF0B8,${EMB} 55%,rgba(229,102,74,0))`, boxShadow: '0 0 18px 4px rgba(229,102,74,.55)', opacity: 0 }} />
        {Array.from({ length: 6 }, (_, i) => (
          <i key={i} data-spark style={{ position: 'absolute', left: src.w * (0.12 + 0.15 * i), top: src.h * (0.15 + 0.1 * i), width: 4, height: 4, borderRadius: '50%', background: '#FFD08A', boxShadow: '0 0 6px 2px rgba(255,181,71,.7)', opacity: 0 }} />
        ))}
      </Fx>)
      return 260
    }
    const dest = destOf(c, ev.by)
    const d = dest.box ?? { cx: src.cx, cy: src.cy - 200 }
    const lift = yours || fromRead ? 0 : 260
    const ring = yours ? AMB : EMB
    const dx = d.cx - src.cx, dy = d.cy - src.cy
    if (c.colour === 'yellow') coinSrc.current = { cx: d.cx, cy: d.cy }
    put(lift + 520 + 300, <Fx x={src.x} y={src.y} z={z} play={el => {
      takeOver()
      if (!fromRead) {
        an(el, [{ transform: 'none' }, { transform: 'translateY(-14px)' }], 220, 0, 'settle')
        an(el.querySelector('.cd'), [{ boxShadow: '0 4px 0 #08090F' }, { boxShadow: `0 0 0 2.5px ${ring},0 0 22px ${ring}66` }], 220, 0, 'settle')
      }
      const kf = arc(dx, dy - (fromRead ? 0 : -14), 90, 1, c.colour === 'yellow' ? 0.6 : dest.scale)
      kf[kf.length - 2].opacity = 1; kf[kf.length - 1].opacity = 0
      an(el.firstElementChild, kf, 520, fromRead ? 120 : lift, 'settle')
    }}>
      <div style={{ position: 'relative', width: src.w, height: src.h, transformOrigin: '50% 50%' }}>{face}</div>
    </Fx>)
    const land = (fromRead ? 120 : lift) + 520
    // the card has landed: the token pulses (M1, 280 land), its skill joins the box (M3, the box pops 1 → 1.25 → 1)
    at(land, () => {
      updatePlayer(ev.by, p => ({ ...p, cards: [...p.cards, ev.cardId] }))
      if (c.colour === 'blue') an(rootRef.current?.querySelector(sideOf(ev.by) === 'fellowship' ? '[data-tok="fr"]' : '[data-tok="naz"]'), [{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 280, 0, 'land')
      if (c.colour === 'grey') at(40, () => an(rootRef.current?.querySelector(`${playerBar(ev.by)} [data-skills]`), [{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 260, 0, 'land'))
    })
    // M1y: the card reaches mid-screen and breaks into its coins there: the coins beat starts as it fades, no pause
    if (c.colour === 'yellow') return land - 70
    return land + (c.colour === 'blue' ? 280 : c.colour === 'grey' ? 300 : 0)
  }

  // M38: the popup tells the other player's move (2.6 s; 1.2 s while watching); a tap closes it
  function beatPopup(s: MoveSummary, slot?: number): number {
    const ms = watching.current ? 1200 : 2900
    const from = slot != null ? box(`[data-slot="${slot}"]`) : null
    popupUp.current = true
    setPopup({ s, ms, key: Date.now(), from })
    if (slot != null) setShown(sh => ({ ...sh, told: slot }))
    return ms
  }
  /** The popup fades (200) under whatever comes next; a card in its window has already left for its flight. */
  function lowerPopup() {
    if (!popupUp.current) return
    popupUp.current = false
    setPopup(p => (p ? { ...p, closing: true } : p))
    at(200, () => setPopup(p => (p?.closing ? null : p)))
  }
  const closePopup = () => finishCurrent()

  // M2: only a card nothing covers any more turns over: its back squashes (140 in), its face opens (160 settle at 140),
  // a cream ring flashes (300 linear at 300); it joins the front row
  function beatReveal(slots: number[], pre: LotrState): number {
    setShown(sh => {
      const layout = (sh.layout ?? pre.layout).map((t, k) => (slots.includes(k) ? { ...t, faceUp: true } : t))
      return { ...sh, layout, flip: new Map(slots.map((k, i) => [k, i * 80])), deal: new Map(slots.map((k, i) => [k, 300 + i * 80])) }
    })
    return 300 + 80 * (slots.length - 1) + 300
  }

  // M12: each coin, the size of the coin it lands on, arcs onto it (560 settle, 70 px apex), 80 apart, at most 6; the
  // number rolls one per coin
  function beatCoins(by: string, n: number, why: string): number {
    const to = box(`${playerBar(by)} [data-coin]`) ?? box(`[data-coin="${by}"]`)
    const F = Fref.current
    const src = coinSrc.current ?? (why === 'bonus' ? box(sideOf(by) === 'fellowship' ? '[data-tok="fr"]' : '[data-tok="naz"]') : null) ?? { cx: F.W / 2, cy: F.H * 0.45 }
    coinSrc.current = null
    const drawn = Math.max(1, Math.min(6, n))
    if (!to || n <= 0) return 0
    for (let k = 0; k < drawn; k++) {
      const last = k === drawn - 1
      put(560 + k * 80, <Fx x={src.cx - 15} y={src.cy - 15} z={32} play={el => an(el, [...arc(to.cx - src.cx, to.cy - src.cy, 70, 0.6, 1)], 560, k * 80, 'settle')}><Coin size={30} /></Fx>)
      at(560 + k * 80, () => setShown(sh => ({ ...sh, coins: sh.coins ? { ...sh.coins, [by]: (sh.coins[by] ?? 0) + (last ? n - (drawn - 1) : 1) } : null })))
    }
    return 560 + (drawn - 1) * 80 + 160
  }

  // M12, losing a coin: it leaves the coin the same way and the number rolls down
  function beatLoseCoin(victim: string): number {
    const from = box(`${playerBar(victim)} [data-coin]`) ?? box(`[data-coin="${victim}"]`)
    setShown(sh => ({ ...sh, coins: sh.coins ? { ...sh.coins, [victim]: Math.max(0, (sh.coins[victim] ?? 0) - 1) } : null }))
    if (from) put(560, <Fx x={from.cx - 15} y={from.cy - 15} z={32} play={el => an(el, [...arc(0, 120, 60, 1, 0.6).map((k, i, a) => ({ ...k, opacity: i === a.length - 1 ? 0 : 1 }))], 560, 0, 'settle')}>
      <span style={{ position: 'relative', display: 'inline-flex' }}><Coin size={30} /><Icon name="x" size={16} color={EMB} style={{ position: 'absolute', left: 7, top: 7 }} /></span>
    </Fx>)
    return 560
  }

  // M52 (replaces M9): the token strides space by space along the track, one beat for the whole walk (the road plays
  // it); M58: once the Nazgûl land, the track behind them falls away while more than 14 spaces are left
  function beatQuest(ev: Extract<LotrEvent, { kind: 'quest' }>): number {
    const steps = ev.to - ev.from
    const fellowship = sideOf(ev.by) === 'fellowship'
    const r0 = shownRoad()
    const r1 = fellowship ? { fr: r0.fr + steps, gap: r0.gap } : { fr: r0.fr, gap: r0.gap - steps }
    setShown(sh => ({ ...sh, road: r1 }))
    const nz = (r: { fr: number; gap: number }) => Math.max(0, 14 + r.fr - r.gap)
    const shrinks = roadStart(nz(r0)) !== roadStart(nz(r1))
    return walkMs(steps) + 180 + (shrinks ? SHRINK_AT + SHRINK_MS : 0)
  }
  const shownRoad = () => roadRef.current ?? (latest.current ? roadOf(latest.current) : { fr: 0, gap: 14 })

  // M53 (replaces M10): the reached diamond fills; its mark lifts and grows 1.6× (300 land), then flies to where it pays
  // (520 settle at 360): a coin to your coin (M12), a unit to the Region choice, another turn to your bar, a fortress to
  // its removal choice. The used mark stays faded on the road.
  function beatBonus(ev: Extract<LotrEvent, { kind: 'bonus' }>): number {
    const F = Fref.current
    const fel = sideOf(ev.by) === 'fellowship'
    // the Nazgûl's diamond goes with the track once reached: their mark lifts from the token
    const g = box(`[data-bglyph="${fel ? 'fr' : 'nz'}-${ev.at}"]`) ?? box(fel ? '[data-tok="fr"]' : '[data-tok="naz"]')
    if (!g) return 560
    const s = g.w > 20 ? 14 : Math.max(10, Math.round(g.w - 2))
    const to = ev.bonus === 'coin' ? box(`${playerBar(ev.by)} [data-coin]`)
      : ev.bonus === 'again' ? box(ev.by === me ? '[data-tray]' : '[data-opp]')
      : { x: F.W / 2 - 10, y: F.H - 170, w: 20, h: 20, cx: F.W / 2, cy: F.H - 160 }
    const dest = to ?? { cx: F.W / 2, cy: F.H - 160 }
    const dx = dest.cx - g.cx, dy = dest.cy - (g.y + s / 2)
    put(900, <Fx x={g.cx - s / 2} y={g.y} z={33} play={el => {
      an(el, [{ transform: 'none' }, { transform: 'translateY(-10px) scale(1.6)', offset: 0.6 }, { transform: 'translateY(-10px) scale(1.4)' }], 300, 0, 'land')
      an(el.firstElementChild, [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px,${dy + 10}px) scale(1.5)`, opacity: 0 }], 520, 360, 'settle')
    }}><span style={{ display: 'flex' }}><BonusMark step={{ coin: 3, unit: 6, again: 9, removeFortress: 12 }[ev.bonus]} s={s} col={fel ? AMB : EMB} fellowship={fel} /></span></Fx>)
    if (ev.bonus === 'coin' && to) coinSrc.current = { cx: to.cx, cy: to.cy }
    return 880
  }

  // M13 (v3): the other panel sinks 30 px and fades (240 in); the kept seal flips once (320 settle), then lifts out of
  // the sheet above everything and flies to just after the last chip in the bar, shrinking to 26 px (520 settle at 360);
  // the sheet lowers and the dimmer clears under it (300 slide at 500); it lands and pops (260 land at 880), and nothing
  // else on the bar moves. On the other player's phone the seals rise over the table and fly the same way.
  function beatKeep(by: string, token: TokenPower, options: TokenPower[]): number {
    const F = Fref.current
    const root = rootRef.current
    const yours = by === me
    const chips = root?.querySelector(`${playerBar(by)} [data-chips]`)
    const last = chips?.lastElementChild ? boxIn(root, chips.lastElementChild) : null
    const cb = chips ? boxIn(root, chips) : null
    const tx = last ? last.x + last.w + 5 + 13 : cb ? cb.x + 13 : F.W / 2
    const ty = last ? last.cy : cb ? cb.cy : F.H - 40
    // the other player's token leaves the window it was shown in just as yours does (the user's call)
    const told = keepUp.current
    keepUp.current = false
    const sheet = yours || told ? root?.querySelector('[data-choice]') : null
    const g = tokenGeom(F, options.length)
    const seal = (t: TokenPower, s: number, on: boolean) => <Seal race={t === 'hobbitsEagle' ? 'eagle' : TOKENS[t].race} s={s} on={on} label={RACE_NAME[TOKENS[t].race]} />
    const fly = (kb: Box, s: number) => put(900, <Fx x={kb.x} y={kb.y} z={95} play={el => {
      const dx = tx - kb.cx, dy = ty - kb.cy, sc = 26 / s
      an(el.firstElementChild, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], 320, 0, 'settle')
      an(el, [{ transform: 'none' }, { transform: `translate(${dx * 0.4}px,${dy * 0.4 - 50}px) scale(${(1 + sc) / 1.6})`, offset: 0.45 }, { transform: `translate(${dx}px,${dy}px) scale(${sc})` }], 520, 360, 'settle')
    }}><span style={{ display: 'flex', transformOrigin: '50% 50%' }}>{seal(token, s, true)}</span></Fx>)
    if (sheet) {
      options.filter(t => t !== token).forEach(t => an(sheet.querySelector(`[data-panel="${t}"]`), [{ transform: 'none', opacity: 1 }, { transform: 'translateY(30px)', opacity: 0 }], 240, 0, 'in'))
      const kept = sheet.querySelector(`[data-tokseal="${token}"]`) as HTMLElement | null
      const kb = kept ? boxIn(root, kept) : null
      if (kept && kb) { kept.style.visibility = 'hidden'; fly(kb, g.ss) }
      const panel = sheet.firstElementChild
      an(panel?.firstElementChild, [{ opacity: 1 }, { opacity: 0 }], 300, 500, 'linear')
      ;[panel?.lastElementChild, sheet.children[1], sheet.children[2]].forEach(el => an(el, [{ transform: 'none' }, { transform: `translateY(${F.H}px)` }], 300, 500, 'slide'))
      at(820, () => { const f = handoff.current; handoff.current = null; f?.(); if (told) setKeeping(null) })
    } else {
      const s = (F.c ? 76 : 96) * (options.length > 2 ? 0.8 : 1)
      const y = F.H * 0.4
      options.forEach((t, k) => {
        const x = 16 + k * (g.cw + 12) + g.cw / 2 - s / 2
        if (t === token) { fly({ x, y, w: s, h: s, cx: x + s / 2, cy: y + s / 2 }, s); return }
        put(600, <Fx x={x} y={y} z={31} play={el => { an(el, [{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 200, 0, 'settle'); an(el, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(30px)', opacity: 0 }], 240, 300, 'in') }}>
          <span style={{ display: 'flex' }}>{seal(t, s, false)}</span>
        </Fx>)
      })
    }
    at(880, () => {
      updatePlayer(by, p => ({ ...p, tokens: [...p.tokens, token] }))
      at(20, () => an(rootRef.current?.querySelector(`${playerBar(by)} [data-tokens] > :last-child`), [{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 260, 0, 'land'))
    })
    return 1140
  }

  // Isengard: the grey card leaves its owner's skill box and fades
  function beatGrey(by: string, cardId: string): number {
    const s = latest.current
    const victim = s ? opponentOf(s, by) : ''
    const from = box(`${playerBar(victim)} [data-skills]`)
    updatePlayer(victim, p => ({ ...p, cards: p.cards.filter((x, i) => x !== cardId || p.cards.indexOf(cardId) !== i) }))
    if (from) put(560, <Fx x={from.cx - 28} y={from.cy - 36} z={30} play={el => an(el, [{ transform: 'scale(.4)', opacity: 1 }, { transform: 'translateY(80px) scale(1)', opacity: 1, offset: 0.6 }, { transform: 'translateY(120px) scale(.8)', opacity: 0 }], 520, 0, 'slide')}>
      <span style={{ position: 'relative', display: 'block', width: 56, height: 73 }}><CardFace c={CARDS[cardId]} x={0} y={0} w={56} h={73} wh={67} ph={15} bare /></span>
    </Fx>)
    return 520
  }

  // A card played from the discard (Barad-dûr, the Wizards): it rises into view, then flies to where it acts (M1)
  function beatFromDiscard(by: string, cardId: string): number {
    const F = Fref.current
    const c = CARDS[cardId]
    const w = F.c ? 76 : 100, h = Math.round(w * 1.3)
    const src = { x: F.W / 2 - w / 2, y: F.H * 0.5, w, h, cx: F.W / 2, cy: F.H * 0.5 + h / 2 }
    const dest = destOf(c, by)
    const d = dest.box ?? { cx: src.cx, cy: src.cy - 200 }
    put(420 + 520 + 60, <Fx x={src.x} y={src.y} z={30} play={el => {
      an(el, [{ transform: 'translateY(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, 0, 'settle')
      const kf = arc(d.cx - src.cx, d.cy - src.cy, 90, 1, dest.scale)
      kf[kf.length - 1].opacity = 0
      an(el.firstElementChild, kf, 520, 420, 'settle')
    }}>
      <div style={{ position: 'relative', width: w, height: h }}><CardFace c={c} x={0} y={0} w={w} h={h} wh={h - 6} ph={Math.round(w * 0.26)} bare /></div>
    </Fx>)
    if (c.colour === 'yellow') coinSrc.current = { cx: d.cx, cy: d.cy }
    at(940, () => updatePlayer(by, p => ({ ...p, cards: [...p.cards, cardId] })))
    return 940
  }

  // M11: braziers light or go out (the Bowl plays it); a batch in a row plays together; the counts roll
  function beatLit(first: Extract<LotrEvent, { kind: 'lit' }>): number {
    const batch = [first]
    while (queue.current.length && queue.current[0].ev.kind === 'lit') batch.push(queue.current.shift()!.ev as Extract<LotrEvent, { kind: 'lit' }>)
    setShown(sh => {
      const lit = new Set(sh.lit ?? [])
      for (const e of batch) {
        const k = `${e.by} ${REGIONS.includes(e.key as Region) ? 'region' : 'race'} ${e.key}`
        if (e.on) lit.add(k); else lit.delete(k)
      }
      return { ...sh, lit }
    })
    return 520
  }

  // M15: an amber sweep crosses the mover's bar (420 slide, clip-path); "Again" rises above it (260 land at 200), fades at 1300
  function beatAgain(by: string): number {
    const bar = box(by === me ? '[data-tray]' : '[data-opp]')
    if (!bar) return 0
    const F = Fref.current
    const yours = by === me
    const col = yours ? '255,181,71' : '229,102,74'
    const name = latest.current?.players[by]?.name ?? ''
    put(1500, <Fx x={0} y={bar.y} z={6} play={el => an(el, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 420, 0, 'slide', { keep: true })}>
      <div style={{ width: F.W, height: bar.h, background: `linear-gradient(90deg,rgba(${col},0),rgba(${col},.35),rgba(${col},0))` }} />
    </Fx>)
    put(1500, <Fx x={F.W / 2 - 80} y={yours ? bar.y - 40 : bar.y + bar.h + 10} z={33} play={el => {
      an(el, [{ transform: 'translateY(10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260, 200, 'land')
      an(el.firstElementChild, [{ opacity: 1 }, { opacity: 0 }], 200, 1300, 'linear')
    }}>
      <div style={{ width: 160, display: 'flex', justifyContent: 'center' }}>
        <span style={{ height: 30, padding: '0 14px', borderRadius: 15, background: yours ? AMB : EMB, color: yours ? '#2A1806' : '#1A0A06', display: 'flex', alignItems: 'center', font: "800 14px 'Work Sans'", whiteSpace: 'nowrap' }}>
          {yours ? 'Again: your turn' : `Again: ${name}'s turn`}
        </span>
      </div>
    </Fx>)
    return 420
  }

  // M14: unseen cards fade and fall 10 px, 30 apart (260 in); the front cards drop to the discard (300 in); then the
  // chapter opening (M30, 2.9 s and its lift, a tap skips it) and the layout deals (M31). The beat lasts until the deal
  // has played: finishing any sooner brings the whole new table up for a moment, just before its deal
  function beatChapter(s: LotrState): number {
    dealing.current = true
    const root = rootRef.current
    const tiles = root ? [...root.querySelectorAll('[data-tile]')] : []
    tiles.forEach((el, i) => an(el, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(10px)', opacity: 0 }], 260, i * 30, 'in'))
    const fronts = root ? [...root.querySelectorAll('[data-slot]')] : []
    fronts.forEach(el => an(el, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(60px)', opacity: 0 }], 300, 0, 'in'))
    const clear = 260 + 30 * Math.max(0, tiles.length - 1)
    at(clear, () => setShown(sh => ({ ...sh, layout: s.layout, chapter: s.chapter, gaps: [], hideLayout: true, chapterOpen: { chapter: s.chapter, leaving: false } })))
    return clear + 2900 + LIFT + dealMs(s.layout)
  }
  /** M30 ends (or is skipped): the opening lifts (500 slide) and the layout deals in (M31: 360 settle, 40 apart; the front cards rise last, 60 apart) */
  function endOpening() {
    const s = latest.current
    setShown(sh => (sh.chapterOpen ? { ...sh, chapterOpen: { ...sh.chapterOpen, leaving: true } } : sh))
    at(LIFT, () => setShown(sh => { // once the lift (500) has fully faded
      return { ...sh, chapterOpen: null, hideLayout: false, dealTiles: true, deal: dealDelays(sh.layout ?? s?.layout ?? []) }
    }))
    at(500 + 40 * 20 + 360 + 6 * 60 + 360, () => setShown(sh => ({ ...sh, dealTiles: false })))
  }
  // the opening's 2.9 s, then its lift
  useEffect(() => {
    if (!shown.chapterOpen || shown.chapterOpen.leaving) return
    const t = window.setTimeout(endOpening, T(2900))
    return () => clearTimeout(t)
  }, [shown.chapterOpen?.chapter, shown.chapterOpen?.leaving]) // eslint-disable-line react-hooks/exhaustive-deps
  const skipOpening = () => {
    if (!shown.chapterOpen || shown.chapterOpen.leaving) return
    endOpening()
    if (cur.current) { const c = cur.current; clearTimeout(c.id); cur.current = null; step(LIFT + dealMs(latest.current?.layout ?? []), c.cb) }
  }

  /** Your own map choice (C1–C3): the beat sheet stays open, the pressed button fading. */
  const markChoice = (label: string) => { choiceMark.current = label }
  /** Play or Discard from the read: the take flies from the read's card (M1, M4). */
  const fromRead = (b: Box | null) => { readBox.current = b }

  /**
   * What stands on screen until a beat's own piece replaces it (the read's card, the Alliance sheet): `f` runs as that
   * piece appears, so nothing blinks out between the two.
   */
  const handOff = (f: (() => void) | null) => { handoff.current = f }

  const pre = pending.current
  const shownNow: Shown = pre
    ? { ...shown, road: roadOf(pre), coins: Object.fromEntries(pre.seatOrder.map(id => [id, pre.players[id]?.coins ?? 0])), lit: litKeys(pre), layout: pre.layout,
        chapter: pre.chapter, players: playersOf(pre), myTurn: pre.turn === me && pre.phase === 'playing' }
    : shown
  return { shown: shownNow, pieces, busy: busy || !!pre, popup, closePopup, keeping, closeKeep: finishCurrent, catchUp, watch, showTable, flush: showTable, sheet, mapAnim, mapStill, board, skip, markChoice, fromRead, skipOpening, handOff }
}
