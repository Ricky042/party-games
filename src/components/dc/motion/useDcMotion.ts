// The motion layer's one hook. Call it in the game screen with plain data; render <MotionRoot {...motion.root}> around
// the screen. After every commit it compares where things are drawn now with where they were, reads the log entries
// this phone hasn't shown, and plays the beats. Everything is presentational: no rules, no writes.
import { useMemo, useRef } from 'react'
import type { CardFaceData } from '../types'
import type { DcMotionEntry } from './logKinds'
import type { MotionRootHandle } from './MotionRoot'
import type { Box, Snapshot } from './anchors'
import { A, findEl, kickEl, measure, snapshot, stillCopy, travelIn } from './anchors'
import { closeSteps, planBatch, screenCopy } from './beats'
import { useLogEvents } from './useLogEvents'
import { useSequencer } from './sequencer'
import { T, ms } from './timing'
import { monitor, motionDebug } from './monitor'
import type { CueOpts } from '../../../audio/types'
import { SfxGate } from '../../../audio/derive/dcWords'
import { dcCue } from '../sound'

export interface DcMotionInput {
  /** the room's log (DcState.log); undefined until the room loads */
  log: DcMotionEntry[] | undefined
  me: string
  seats: string[]
  face: (inst: string) => CardFaceData
  isWeakness: (inst: string) => boolean
  lineUp: string[]
  hand: string[]
  /** whose turn it is ('' if none) */
  turn: string
  /** a player's hero name, for the hero-bonus tag */
  heroName?: (pid: string) => string
  /** a player's hero id, for the disc that flips over on a freeze or a thaw */
  heroOf?: (pid: string) => string
  /** a player's name (a card shown from their deck) */
  nameOf?: (pid: string) => string
  /** Justice League Dark: the mystic beats (round 3 §5) */
  night?: boolean
  /** Blackest Night: whose Crypt a card is in (PlanCtx.cryptOf) */
  cryptOf?: (inst: string) => string | undefined
}


export function useDcMotion(input: DcMotionInput) {
  const ref = useRef<MotionRootHandle>(null)
  const prev = useRef<Snapshot | null>(null)
  const before = useRef({ lineUp: input.lineUp, hand: input.hand, turn: input.turn })
  const pendingZoom = useRef<string | null>(null)
  /** a card read in full just closed: where its cover was, a copy of it, and the place it goes back to */
  const pendingClose = useRef<{ name: string; from: Box; copy: HTMLElement } | null>(null)
  /** boxes to use in place of the last snapshot's for the next beat (playing from an opened card: the cover's box,
   *  kept under the hand tile's name), with when they were kept */
  const kept = useRef<{ at: number; boxes: Map<string, Box>; copies?: Map<string, HTMLElement> } | null>(null)
  const pendingPage = useRef<0 | 1 | -1>(0)
  /** entries held back while a takeover is up (what follows a reveal plays once it's closed) */
  const deferred = useRef<DcMotionEntry[]>([])
  /** the next play's batch starts beside what's playing (Play All) */
  const overlapNext = useRef(false)
  const lastQuickAt = useRef(0)
  const gate = useRef(new SfxGate())
  // when each card dealt into your hand turns face up (Play All plays a drawn card then, not after the whole deal)
  const readyAt = useRef(new Map<string, number>())
  const battery = useRef<ReturnType<typeof snapshot> | undefined>(undefined)
  const { markShown, shownUpTo } = useLogEvents(input.log as never)
  const seq = useSequencer(() => ref.current?.skip())
  const inRef = useRef(input)
  inRef.current = input

  // Measure, compare with the last render, play. Called from the screen's own layout effect (DcGameBody), so it runs
  // after every render of what's on screen: opening a card, hand ↔ rack and sheets are the screen's own state, and a
  // snapshot taken only when the room changed would be of a screen that's no longer there.
  const sync = () => {
    const h = ref.current
    const root = h?.el ?? null
    if (!h || !root) { monitor.trace('sync:noroot'); return }
    const t0 = performance.now()
    monitor.measuring()
    const now = snapshot(root)
    const inp = inRef.current
    // the entries not shown yet, read now: sync can run several times between two renders of the wrapper
    const seen = shownUpTo()
    const events = (inp.log ?? []).filter(x => x.n > seen).sort((a, b) => a.n - b.n)
    monitor.trace(`sync(${events.length}new${prev.current ? '' : ',noprev'})`)
    if (prev.current) {
      // Hand ↔ rack: the new screen turns in like a page.
      if (pendingPage.current) {
        const d = pendingPage.current
        kickEl((root.querySelector<HTMLElement>('[data-dc="page"]') ?? root.firstElementChild) as HTMLElement, 'page-in', T.page, 0, 'out', { '--x': d > 0 ? '100%' : '-100%', '--ry': d > 0 ? '-10deg' : '10deg', '--ox': d > 0 ? 'left' : 'right' })
      }
      // A card opened to read: the cover grows out of the tile you tapped.
      if (pendingZoom.current && now.has(A.cover)) {
        const from = prev.current.get(pendingZoom.current), to = measure(root, A.cover)
        if (from && to) kickEl(root.querySelector<HTMLElement>('[data-dc="cover"]'), 'arc', T.zoom, 0, 'out', { ...travelIn(from, to), '--o0': 0.6, '--lift': '20px' })
      }
      // A card closed: it shrinks back onto the place it was opened from.
      if (pendingClose.current) {
        const u = pendingClose.current, to = now.get(u.name)
        if (to) { const close = closeSteps(root, h.ghosts, u.name, u.from, to, u.copy); seq.play(close.steps, close.total, 0) }
      }
      // A takeover on screen (the reveal) holds back what follows it until it's closed: Captain Cold's freeze, a First
      // Appearance's discards and the next turn play after you've read the card, not underneath it.
      const up = now.has(A.takeover)
      let evs = events as DcMotionEntry[]
      if (!up && deferred.current.length) { evs = [...deferred.current, ...evs]; deferred.current = [] }
      if (up) {
        const i = deferred.current.length ? -1 : evs.findIndex(x => x.kind === 'reveal')
        if (deferred.current.length) { deferred.current.push(...evs); evs = [] }
        else if (i >= 0 && i < evs.length - 1) { deferred.current = evs.slice(i + 1); evs = evs.slice(0, i + 1) }
        // a card shown from a deck under a takeover (an attack on you) waits for it to close, and what follows with it
        else if (i < 0) { const s = evs.findIndex(x => x.kind === 'show'); if (s >= 0) { deferred.current = evs.slice(s); evs = evs.slice(0, s) } }
      }
      const slots = (s: ReturnType<typeof snapshot>) => [...s.keys()].filter(k => k.startsWith('slot:')).sort().join()
      const rebuilt = !!battery.current && now.has('battery') && slots(now) !== slots(battery.current)
      const changed = evs.length || rebuilt || before.current.hand.join() !== inp.hand.join() || before.current.lineUp.join() !== inp.lineUp.join()
      if (events.length) markShown(events[events.length - 1].n)
      if (changed && !pendingPage.current) {
        // kept boxes (a few seconds old at most) stand in for the last snapshot's
        let prevBoxes = prev.current
        let copies: Map<string, HTMLElement> | undefined
        if (kept.current && Date.now() - kept.current.at < 4000 && evs.length) {
          prevBoxes = new Map(prev.current)
          kept.current.boxes.forEach((b, n) => prevBoxes.set(n, b))
          copies = kept.current.copies
          kept.current = null
        }
        const dealtAt = new Map<string, number>()
        // Play All's next card starts beside the one before (overlapNext), if that's what this batch is
        const overlap = overlapNext.current && evs.some(x => x.kind === 'play')
        if (overlap) overlapNext.current = false
        // Play All: only the round's first card flies with a sound (a quiet gap of 3 s starts a new round)
        const firstQuick = overlap && Date.now() - lastQuickAt.current > 3000
        if (overlap) lastQuickAt.current = Date.now()
        // a beat's sound goes through the gate (a busy moment thins out), and is quieter when it isn't your turn
        const sfx = (n: string, o?: CueOpts) => gate.current.offer(n, o, () => dcCue(n, { ...o, gain: (o?.gain ?? 1) * (inRef.current.turn === inRef.current.me ? 1 : 0.6) }))
        const plan = planBatch(evs, {
          root, sfx, firstQuick, dealtAt, quick: overlap, prev: prevBoxes, now, battery: battery.current, me: inp.me, seats: inp.seats, face: inp.face, isWeakness: inp.isWeakness,
          lineUpBefore: before.current.lineUp, lineUpNow: inp.lineUp, handBefore: before.current.hand, handNow: inp.hand,
          turnBefore: before.current.turn, ghosts: h.ghosts, heroName: inp.heroName, heroOf: inp.heroOf, nameOf: inp.nameOf, copies, night: inp.night, cryptOf: inp.cryptOf,
        })
        monitor.batch(evs.map(x => x.kind), plan.total, plan.beats.filter(x => !x.len).length)
        // each planned batch also goes to the console with ?dcmotion (or localStorage.dcMotionDebug = '1')
        if (motionDebug()) {
          console.log('[dc-motion]', plan.beats.map(x => `#${x.n} ${x.kind}${x.by ? ' by ' + x.by : ''}${x.card ? ' ' + x.card : ''} @${x.at} len ${x.len}${x.len ? '' : ' (NO BEAT)'}`).join(' | '), { steps: plan.steps.length, total: plan.total, lock: plan.lockUntil })
        }
        // a beat with only a tap lock (the reveal: its screen animates itself) still has to start, or taps go through.
        if (dealtAt.size) {
          // a batch queues behind the one playing when that has little left (sequencer.ts, QUEUE_MAX)
          const left = seq.timeLeft()
          const off = overlap || left > 1600 ? 0 : left
          dealtAt.forEach((at, key) => readyAt.current.set(key, Date.now() + off + ms(at)))
        }
        if (plan.steps.length || plan.lockUntil > 0) seq.play(plan.steps, plan.total, plan.lockUntil, overlap)
      }
    }
    pendingPage.current = 0
    pendingZoom.current = null
    pendingClose.current = null
    prev.current = snapshot(root)
    if (prev.current.has('battery')) battery.current = prev.current
    before.current = { lineUp: inp.lineUp, hand: inp.hand, turn: inp.turn }
    monitor.sync(performance.now() - t0)
  }

  const syncRef = useRef(sync)
  syncRef.current = sync
  // Keep where `anchor` is drawn now (and, with copy, a copy of it) for the next beat, under the name `as`: what you
  // tapped is gone (or redrawn) by the time the move's beat plans.
  // With more, it joins what was just kept (several cards tapped at once).
  const keepFrom = (anchor: string, as: string, copy = false, more = false) => {
    const root = ref.current?.el ?? null
    const b = measure(root, anchor)
    if (!b) return
    const old = more ? kept.current : null
    const boxes = new Map(old?.boxes), copies = new Map(old?.copies)
    boxes.set(as, b)
    const el = copy ? findEl(root, anchor) : null
    if (el) copies.set(as, stillCopy(el))
    kept.current = { at: Date.now(), boxes, copies: copies.size ? copies : undefined }
  }
  const keepRef = useRef(keepFrom)
  keepRef.current = keepFrom
  // What the screen calls, as one object that never changes: the screen (DcGameBody, memoised) then doesn't re-render
  // when a beat starts or ends (the sequencer's busy / locked state lives here, in the wrapper).
  const finishRef = useRef(seq.finish)
  finishRef.current = seq.finish
  const seqLeft = useRef(seq.timeLeft)
  seqLeft.current = seq.timeLeft
  const api = useMemo(() => ({
    sync: () => syncRef.current(),
    /** end whatever is playing now, at its end state: a tap that starts something new (no queue behind it) */
    finish: () => finishRef.current(),
    zoomFrom: (anchor: string) => { pendingZoom.current = anchor },
    keepFrom: (anchor: string, as: string, copy?: boolean, more?: boolean) => keepRef.current(anchor, as, copy, more),
    /** call just before closing a card read in full: it shrinks back onto `anchor` */
    closeZoom: (anchor: string) => {
      const root = ref.current?.el ?? null
      const from = measure(root, A.cover), el = findEl(root, A.cover)
      if (from && el) pendingClose.current = { name: anchor, from, copy: stillCopy(el) }
    },
    /** a copy of the screen as it's drawn now, for the turn to the next one (read before that one commits) */
    takeScreen: () => {
      const root = ref.current?.el
      if (!root?.firstElementChild || root.firstElementChild.hasAttribute('data-dc-ghosts')) return null
      const box = document.createElement('div')
      Object.assign(box.style, { position: 'absolute', inset: '0' })
      for (const x of root.children) {
        if (x.hasAttribute('data-dc-ghosts')) break
        box.appendChild(stillCopy(x as HTMLElement))
      }
      return box
    },
    /** the screen just changed: its copy goes under the new one, which comes in ('enter' a page, 'wipe' a takeover), or
     *  over it, going ('leave', 'fade') */
    turnScreen: (el: HTMLElement, how: 'enter' | 'wipe' | 'leave' | 'fade') => {
      const h = ref.current
      if (!h?.el) return
      const dur = how === 'wipe' ? 400 : T.page
      const page = h.el.querySelector<HTMLElement>('[data-dc="page"]')
      if (how === 'enter') kickEl(page, 'page-in', dur, 0, 'out', { '--x': '100%', '--ry': '-10deg', '--ox': 'left' })
      if (how === 'wipe') kickEl(page, 'wipe', dur, 0, 'inout', { '--cx': '50%', '--cy': '46%' })
      // over the copy of the old screen until it's done (the ghost layer, 42, is over a plain page)
      const lift = !!page && (how === 'enter' || how === 'wipe') && !(parseInt(getComputedStyle(page).zIndex) >= 43)
      if (lift) page.style.zIndex = '43'
      const id = h.ghosts.add(screenCopy(el, how === 'leave' || how === 'fade' ? how : undefined, dur))
      window.setTimeout(() => {
        ref.current?.ghosts.remove(id)
        if (lift) page.style.zIndex = ''
      }, ms(dur) + 80)
    },
    page: (dir: 1 | -1) => { pendingPage.current = dir },
    /** call just before a Play All card's write: its beat starts beside the last card's, not after or over it */
    overlapNext: () => { overlapNext.current = true },
    /** how long what's playing has left (ms) */
    timeLeft: () => seqLeft.current(),
    /** a card just dealt into your hand isn't face up yet (a skip lands everything at once) */
    dealing: (key: string) => { const at = readyAt.current.get(key); return !!at && at > Date.now() && seqLeft.current() > 0 },
  }), [])

  return {
    /** the stable part, for the screen: sync, zoomFrom, keepFrom, page */
    api,
    /** call in a no-deps useLayoutEffect of the component that draws the screen (DcGameBody) */
    sync,
    /** spread onto <MotionRoot> */
    root: { ref, locked: seq.locked, onSkip: seq.finish },
    /** a beat is playing */
    busy: seq.busy,
    /** finish everything now (a tap during a big beat already does this) */
    finish: seq.finish,
    /** call with the anchor you are opening a card from (A.hand(key), A.lineUp(i), A.kick, A.superVillain) */
    zoomFrom: (anchor: string) => { pendingZoom.current = anchor },
    /** call just before closing a card opened to read and playing it: the card then flies from the cover, which is
     *  gone by the time the play arrives (stored as `as`, the hand tile's anchor, which the play beat reads) */
    keepFrom,
    /** call when switching hand → rack (1) or rack → hand (-1) */
    page: (dir: 1 | -1) => { pendingPage.current = dir },
  }
}
export type DcMotion = ReturnType<typeof useDcMotion>
export type DcMotionApi = DcMotion['api']
