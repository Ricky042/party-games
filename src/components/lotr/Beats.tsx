// Duel for Middle-earth: the motion (spec H; motion/LOTR Motion.html, beats M1–M16), played from the engine's events.
// Each phone queues the events it hasn't seen and plays them one at a time, in order (a new beat waits for the one
// before; M16's banner runs over them). While beats play, the table shows the state as it was, and each beat moves it
// on: the road, the coin counts, the braziers, the layout. A reload replays nothing (events seen at mount are skipped).
// Durations, easings and delays are design's tables, row by row; under reduced motion each beat is a 120 ms fade.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'
import type { LotrEvent, LotrState, Region, Slot, TokenPower } from '../../types/lotr'
import { CARDS, LANDMARKS, REGIONS, REGION_NAMES, TOKENS } from '../../data/lotrCards'
import { isPresent, opponentOf, unitsIn } from '../../utils/lotrLogic'
import { AMBER, Coin, EMBER, Mark, RACE_MARK, REGION_MARK, Ui } from './Parts'
import { FrontCard, Mini, roadPositions, roadX, roadY } from './Table'
import { RACE_NAME, cardTitle } from './view'
import type { MarkName } from './marks'

export const EASE = { settle: 'cubic-bezier(.2,.8,.2,1)', slide: 'cubic-bezier(.65,0,.35,1)', land: 'cubic-bezier(.3,1.4,.5,1)', linear: 'linear' }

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

/** What the table shows while beats play (null fields: show the live state). */
export interface Shown {
  road: { hob: number; naz: number } | null
  hop: { hob: boolean; naz: boolean; key: number; fromHob: number; fromNaz: number } | null
  coins: Record<string, number> | null
  lit: Set<string> | null
  layout: Slot[] | null
  chapter: 1 | 2 | 3 | null
  /** taken slots shown as a dashed gap in the front row (O1) */
  gaps: number[]
  /** front cards dealing in now, with their delays (M2, M14) */
  deal: Map<number, number>
  /** structure tiles flipping now (M2) and dealing (M14) */
  flip: Map<number, number>
  dealTiles: boolean
  flaring: string[]
  dousing: string[]
  pip: string | null
  myTurn: boolean | null
  turnBeat: number
  again: boolean
}

const EMPTY: Shown = { road: null, hop: null, coins: null, lit: null, layout: null, chapter: null, gaps: [], deal: new Map(), flip: new Map(), dealTiles: false, flaring: [], dousing: [], pip: null, myTurn: null, turnBeat: 0, again: false }

export interface Banner { key: number; card?: string; landmark?: string; title: string; line: string; ghost?: number }

type Beat = { ev: LotrEvent; pre: LotrState; post: LotrState } | { ev: { kind: 'played'; by: string; cardId: string; n: number }; pre: LotrState; post: LotrState }

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** The overlay pieces a beat draws, in the root's px. */
interface Piece { id: number; node: ReactNode }

export function useBeats({ gs, me, rootRef }: { gs: LotrState | null; me: string; rootRef: RefObject<HTMLDivElement> }) {
  const [shown, setShown] = useState<Shown>(EMPTY)
  const [pieces, setPieces] = useState<Piece[]>([])
  const [banner, setBanner] = useState<Banner | null>(null)
  const [busy, setBusy] = useState(false)
  const seen = useRef<number | null>(null)
  const prevState = useRef<LotrState | null>(null)
  const queue = useRef<Beat[]>([])
  const running = useRef(false)
  const timers = useRef<number[]>([])
  const pieceId = useRef(0)
  const latest = useRef<LotrState | null>(gs)
  latest.current = gs
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const R = reducedMotion()
  const d = (ms: number) => (R ? 120 : ms)
  const at = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, R ? Math.min(ms, 120) : ms)) }
  const put = (ms: number, node: ReactNode) => {
    const id = ++pieceId.current
    setPieces(p => [...p, { id, node }])
    at(ms, () => setPieces(p => p.filter(x => x.id !== id)))
  }
  /** an element's box in the root's px, by selector */
  const box = (sel: string) => {
    const root = rootRef.current
    const el = root?.querySelector(sel)
    if (!root || !el) return null
    // in the stage's own (design) px: the root is scaled to fill the phone (Stage.tsx)
    const a = root.getBoundingClientRect(), r = el.getBoundingClientRect(), k = a.width / root.offsetWidth || 1
    const x = (r.left - a.left) / k, y = (r.top - a.top) / k, w = r.width / k, h = r.height / k
    return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 }
  }
  const heroTop = () => box('[data-hero]')?.y ?? 0

  // ── new events arrive ────────────────────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    if (!gs) return
    const pre = prevState.current
    prevState.current = gs
    if (seen.current == null || gs.phase === 'lobby') { seen.current = gs.seq ?? 0; return }
    const fresh = (gs.events ?? []).filter(e => e.n > (seen.current ?? 0))
    seen.current = gs.seq ?? seen.current
    if (!fresh.length || !pre) return
    const them = opponentOf(gs, me)
    // what the table shows from now until the beats have played: the state before these events
    const wasRunning = running.current
    setShown(s => wasRunning ? s : {
      ...s,
      road: roadOf(pre, me), coins: Object.fromEntries(pre.seatOrder.map(id => [id, pre.players[id]?.coins ?? 0])),
      lit: litKeys(pre), layout: pre.layout, chapter: pre.chapter, myTurn: pre.turn === me && pre.phase === 'playing',
    })
    for (const ev of fresh) {
      queue.current.push({ ev, pre, post: gs })
      if (ev.kind === 'take' && ev.what === 'play' && ev.by === me) {
        // M3 follows M1 (and M2 when the take turned cards over)
        const next = fresh[fresh.indexOf(ev) + 1]
        if (next?.kind !== 'reveal') queue.current.push({ ev: { kind: 'played', by: ev.by, cardId: ev.cardId, n: ev.n }, pre, post: gs })
      }
      if (ev.kind === 'reveal') {
        const prev = fresh[fresh.indexOf(ev) - 1]
        if (prev?.kind === 'take' && prev.what === 'play' && prev.by === me) queue.current.push({ ev: { kind: 'played', by: prev.by, cardId: prev.cardId, n: ev.n }, pre, post: gs })
      }
    }
    // M16: Priya's move in a banner, over the beats it announces
    const lead = fresh.find(e => (e.kind === 'take' || e.kind === 'landmark') && e.by === them)
    if (lead) setBanner(bannerFor(fresh, gs, pre, them, me))
    // start once the table has re-rendered as it was before these events (the beats measure it)
    if (!wasRunning) { running.current = true; setBusy(true); timers.current.push(window.setTimeout(next, 30)) }
  }, [gs]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!banner) return
    const t = window.setTimeout(() => setBanner(null), 260 + 1600 + 260)
    return () => clearTimeout(t)
  }, [banner])

  function next() {
    const b = queue.current.shift()
    if (!b) { finish(); return }
    running.current = true
    setBusy(true)
    const ms = play(b)
    at(ms, next)
  }

  /** The queue is empty: show the live state; M15 if it's now your turn. */
  function finish() {
    running.current = false
    const s = latest.current
    const mine = !!s && s.turn === me && s.steps.length === 0 && s.phase === 'playing'
    setShown(sh => {
      const turnStarts = mine && sh.myTurn !== true
      const again = mine && sh.myTurn === true && sh.again
      return { ...EMPTY, turnBeat: turnStarts || again ? sh.turnBeat + 1 : sh.turnBeat, again: again || (mine && sh.again), myTurn: null, deal: sh.deal, flip: sh.flip }
    })
    at(900, () => setShown(sh => ({ ...sh, deal: new Map(), flip: new Map() })))
    setBusy(false)
  }

  // ── one beat ─────────────────────────────────────────────────────────────────────────────────────
  function play(b: Beat): number {
    const ev = b.ev
    const s = b.post
    const mine = (pid: string) => pid === me
    switch (ev.kind) {
      case 'take': return beatTake(ev, b.pre)
      case 'played': return beatPlayed(ev.cardId)
      case 'reveal': return beatReveal(ev.slots, b.pre)
      case 'coins': return beatCoins(ev.by, ev.amount, ev.why)
      case 'loseCoin': return beatLoseCoin(ev.victim)
      case 'quest': return beatQuest(ev, s)
      case 'bonus': return beatBonus(ev, s)
      case 'units': return beatUnits(ev.by, ev.region, ev.amount, ev.fought, b.pre)
      case 'move': return beatMove(ev.by, ev.from, ev.to, ev.fought, b.pre)
      case 'removeUnit': return beatRemove(ev.by, ev.region, 'unit', b.pre)
      case 'removeFortress': return beatRemove(ev.by, ev.region, 'fortress', b.pre)
      case 'landmark': return beatLandmark(ev.by, ev.id, ev.paid, b.pre)
      case 'fortress': return beatFortress(ev.by, ev.region)
      case 'keep': return beatKeep(ev.by, ev.token, ev.options)
      case 'discardGrey': return beatGrey(ev.by, ev.cardId)
      case 'fromDiscard': return beatFromDiscard(ev.cardId)
      case 'lit': return beatLit(ev)
      case 'again': setShown(sh => ({ ...sh, again: mine(ev.by) })); return 0
      case 'chapter': return beatChapter(s)
    }
  }

  // M1: lift 180 settle; its tile fades 180; travels to the tray (yours) or the opponent's line (theirs), 420 slide
  function beatTake(ev: Extract<LotrEvent, { kind: 'take' }>, pre: LotrState): number {
    const c = CARDS[ev.cardId]
    const card = box(`[data-slot="${ev.slot}"]`)
    const tile = box(`[data-tile="${ev.slot}"]`)
    const yours = ev.by === me
    setShown(sh => ({ ...sh, gaps: [...sh.gaps, ev.slot], coins: sh.coins ? { ...sh.coins, [ev.by]: (sh.coins[ev.by] ?? 0) - ev.paid } : null,
      layout: (sh.layout ?? pre.layout).map((t, k) => (k === ev.slot ? { ...t, taken: true } : t)) }))
    if (tile) put(d(200), <span className="ms up fx" style={{ left: tile.x, top: tile.y, position: 'absolute', zIndex: 8, ['--tc' as string]: tcOf(c.colour), animation: `lotr-fade-out ${d(180)}ms ${EASE.settle} both` }} />)
    if (!card) return d(600)
    const target = yours ? (ev.what === 'discard' ? { x: card.x, y: card.y + 60 } : box('[data-tray]') ? { x: 187.5 - card.w / 2, y: (box('[data-tray]')?.y ?? 600) - card.h * 0.25 } : { x: card.x, y: card.y + 150 })
      : { x: 300 - card.w / 2, y: (box('[data-opp]')?.y ?? 40) - card.h / 2 + 10 }
    const discard = yours && ev.what === 'discard'
    const total = discard ? 180 + 260 : 180 + 420
    put(d(total + 40), (
      <div className="abs fx" style={{ left: card.x, top: card.y, zIndex: 25, pointerEvents: 'none',
        animation: `lotr-lift ${d(180)}ms ${EASE.settle} both, lotr-mv ${d(discard ? 260 : 420)}ms ${EASE.slide} ${d(180)}ms both`,
        ['--fy' as string]: '-10px', ['--tx' as string]: `${target.x - card.x}px`, ['--ty' as string]: `${target.y - card.y}px`,
        ['--ts' as string]: discard ? 1 : yours ? 0.5 : 0.35, ['--to' as string]: discard || !yours ? 0 : 0.85 } as CSSProperties}>
        <FrontCard c={c} left={0} top="0px" small={card.w < 70} label={cardTitle(c)} style={{ position: 'relative', width: card.w }} />
      </div>
    ))
    return d(total)
  }

  // M3: from the tray to the Played tab, shrinking to 25 %, 420 slide; a pip lands on the tab, 260 land at 400
  function beatPlayed(cardId: string): number {
    const c = CARDS[cardId]
    const tray = box('[data-tray]')
    const tab = box('[data-tab="played"]')
    const from = { x: 187.5 - 40, y: (tray?.y ?? 600) - 30 }
    if (tab) put(d(440), (
      <div className="abs fx" style={{ left: from.x, top: from.y, zIndex: 25, pointerEvents: 'none', transformOrigin: '50% 50%',
        ['--fs' as string]: 0.5, ['--fo' as string]: 0.85, ['--tx' as string]: `${tab.cx - from.x - 40}px`, ['--ty' as string]: `${tab.cy - from.y - 59}px`, ['--ts' as string]: 0.25, ['--to' as string]: 0,
        animation: `lotr-mv ${d(420)}ms ${EASE.slide} both` } as CSSProperties}>
        <FrontCard c={c} left={0} top="0px" label={cardTitle(c)} style={{ position: 'relative' }} />
      </div>
    ))
    at(400, () => setShown(sh => ({ ...sh, pip: tcOf(c.colour) })))
    at(400 + 1400, () => setShown(sh => ({ ...sh, pip: null })))
    return d(660)
  }

  // M2: each uncovered tile flips (420 settle, +80 each); its front card deals in from 40 px above (300 + 80 each)
  function beatReveal(slots: number[], pre: LotrState): number {
    setShown(sh => {
      const layout = (sh.layout ?? pre.layout).map((t, k) => (slots.includes(k) ? { ...t, faceUp: true } : t))
      return { ...sh, layout, flip: new Map(slots.map((k, i) => [k, i * 80])), deal: new Map(slots.map((k, i) => [k, 300 + i * 80])) }
    })
    return d(300 + 80 * (slots.length - 1) + 420)
  }

  // M4 (and coins from any source): one coin per coin flies to the count, 420 slide, 200 then +90 each; the count ticks on
  // each arrival; a ring pulses once, 260 at 620
  function beatCoins(by: string, n: number, why: string): number {
    const yours = by === me
    const to = box(`[data-coin="${by}"]`)
    const from = why === 'bonus' ? roadTokenBox(by) : why === 'discard' ? box('[data-tray]') ? { cx: 187.5, cy: (box('[data-tray]')?.y ?? 600) - 40 } : null : { cx: 187.5, cy: (box('[data-tray]')?.y ?? 560) - 60 }
    const src = from ?? { cx: 187.5, cy: 400 }
    if (to) {
      for (let k = 0; k < n; k++) {
        put(d(200 + k * 90 + 460), (
          <span className="abs fx" style={{ left: src.cx - 10, top: src.cy - 10, zIndex: 26, pointerEvents: 'none', ['--fs' as string]: 0.6,
            ['--tx' as string]: `${to.cx - src.cx}px`, ['--ty' as string]: `${to.cy - src.cy}px`,
            animation: `lotr-mv ${d(420)}ms ${EASE.slide} ${d(200 + k * 90)}ms both` } as CSSProperties}><Coin size={20} /></span>
        ))
        at(200 + k * 90 + 420, () => setShown(sh => ({ ...sh, coins: sh.coins ? { ...sh.coins, [by]: (sh.coins[by] ?? 0) + 1 } : null })))
      }
      put(d(200 + (n - 1) * 90 + 420 + 300), (
        <span className="abs fx" style={{ left: to.cx - 15, top: to.cy - 15, width: 30, height: 30, borderRadius: '50%', boxShadow: `0 0 0 2px ${yours ? AMBER : EMBER}`, zIndex: 26, pointerEvents: 'none',
          animation: `lotr-burst ${d(260)}ms ${EASE.settle} ${d(200 + (n - 1) * 90 + 420)}ms both` }} />
      ))
    }
    return d(200 + (n - 1) * 90 + 420 + 260)
  }

  // A coin taken from a player (purple, the Ents): flies off their count and fades; the count ticks down
  function beatLoseCoin(victim: string): number {
    const from = box(`[data-coin="${victim}"]`)
    setShown(sh => ({ ...sh, coins: sh.coins ? { ...sh.coins, [victim]: Math.max(0, (sh.coins[victim] ?? 0) - 1) } : null }))
    if (from) put(d(460), (
      <span className="abs fx" style={{ left: from.cx - 10, top: from.cy - 10, zIndex: 26, pointerEvents: 'none', ['--ty' as string]: '50px', ['--ts' as string]: 0.6, ['--to' as string]: 0,
        animation: `lotr-mv ${d(420)}ms ${EASE.slide} both` } as CSSProperties}>
        <span style={{ position: 'relative', display: 'inline-flex' }}><Coin size={20} /><Ui name="close" size={14} color={EMBER} style={{ position: 'absolute', left: 3, top: 3 }} /></span>
      </span>
    ))
    return d(420 + 120)
  }

  // M9 / M11: one hop per step (180 settle, +240 per step); the lead grows or shortens with it; at a gap of 3 or less
  // the sky washes red once (1200 slide, after the last hop)
  function beatQuest(ev: Extract<LotrEvent, { kind: 'quest' }>, s: LotrState): number {
    const steps = ev.to - ev.from
    const fellowship = s.players[ev.by]?.side === 'fellowship'
    let gapBefore = 99
    setShown(sh => {
      const r = sh.road ?? roadOf(s, me)
      gapBefore = r.hob - r.naz
      return sh
    })
    for (let k = 1; k <= steps; k++) {
      at((k - 1) * 240, () => setShown(sh => {
        const r = sh.road ?? roadOf(s, me)
        const next = fellowship ? { hob: r.hob + 1, naz: r.naz + 1 } : { hob: r.hob, naz: r.naz + 1 }
        return { ...sh, road: next, hop: { hob: fellowship, naz: true, key: Date.now() + k, fromHob: r.hob, fromNaz: r.naz } }
      }))
    }
    const end = (steps - 1) * 240 + 180
    const after = roadOf(s, me)
    if (after.hob - after.naz <= 3 && gapBefore > 3 && !fellowship) {
      put(d(end + 1260), <div className="abs fx" style={{ left: 0, right: 0, top: 0, height: heroTop() + 320, background: 'rgba(229,102,74,.28)', zIndex: 2, pointerEvents: 'none',
        animation: `lotr-wash ${d(1200)}ms ${EASE.slide} ${d(end)}ms both` }} />)
      return d(end + 1200)
    }
    return d(end + 60)
  }

  // M10: the bonus ring bursts under the token (260 settle); its mark rises and travels to where it acts (420 settle at 120)
  function beatBonus(ev: Extract<LotrEvent, { kind: 'bonus' }>, s: LotrState): number {
    const tok = roadTokenBox(ev.by)
    if (!tok) return d(540)
    put(d(300), <span className="abs fx" style={{ left: tok.cx - 15, top: tok.cy + 8, width: 30, height: 30, borderRadius: '50%', boxShadow: `0 0 0 2px ${AMBER}`, zIndex: 7, pointerEvents: 'none',
      animation: `lotr-burst ${d(260)}ms ${EASE.settle} both` }} />)
    const dest = ev.bonus === 'coin' ? box(`[data-coin="${ev.by}"]`) : ev.bonus === 'again' ? (ev.by === me ? box('[data-tray]') : box('[data-opp]'))
      : box('[data-row="regions"]')
    const mark: ReactNode = ev.bonus === 'coin' ? <Coin size={20} n={1} /> : ev.bonus === 'unit' ? <span className={s.players[ev.by]?.side === 'fellowship' ? 'uf' : 'us'} style={{ transform: 'scale(1.6)' }} />
      : ev.bonus === 'again' ? <Ui name="turn" size={22} color={AMBER} /> : <span style={{ color: EMBER, display: 'flex' }}><Mark name="parts/fortress" size={20} /></span>
    if (dest) put(d(560), (
      <span className="abs fx" style={{ left: tok.cx - 11, top: tok.cy - 11, zIndex: 26, pointerEvents: 'none', ['--fy' as string]: '0px',
        ['--tx' as string]: `${dest.cx - tok.cx}px`, ['--ty' as string]: `${(ev.bonus === 'again' ? dest.y + 14 : dest.cy) - tok.cy}px`, ['--ts' as string]: 0.8, ['--to' as string]: 0.2,
        animation: `lotr-mv ${d(420)}ms ${EASE.settle} ${d(120)}ms both` } as CSSProperties}>{mark}</span>
    ))
    return d(120 + 420)
  }

  // M6 + M7: the region in a panel; units drop 50 px and land (260 land, 90 apart); then each fighting pair slides
  // together (180 slide), shrinks and fades (180) with a ring burst (260 at 160), +300 per pair
  function beatUnits(by: string, region: Region, n: number, fought: number, pre: LotrState): number {
    const arrive = 260 + 90 * (n - 1)
    const fight = fought ? 300 * fought + 260 : 0
    const total = 120 + arrive + fight + 300
    put(d(total), <RegionPanel key="u" st={pre} me={me} region={region} by={by} add={n} fought={fought} fightAt={120 + arrive} duration={total} reduced={R} />)
    return d(total)
  }

  // M8: the path draws (260 slide), the unit travels it (520 slide at 200), the path fades (180 at 720); M7 if it meets units
  function beatMove(by: string, from: Region, to: Region, fought: number, pre: LotrState): number {
    const fight = fought ? 300 + 260 : 0
    const total = 120 + 900 + fight + 300
    put(d(total), <MovePanel st={pre} me={me} by={by} from={from} to={to} fought={fought} fightAt={120 + 900} duration={total} reduced={R} />)
    return d(total)
  }

  function beatRemove(by: string, region: Region, what: 'unit' | 'fortress', pre: LotrState): number {
    const total = 120 + 180 + 260 + 300
    put(d(total), <RegionPanel st={pre} me={me} region={region} by={by} add={0} fought={0} remove={what} fightAt={120} duration={total} reduced={R} />)
    return d(total)
  }

  // M5: the Landmark drops in (420 land, scale 1.2 → 1); its fortress lands (260 at 420); its units one by one (260 at
  // 680, +90 each); the beacon flares after (M13, the lit event that follows). The fortress and units events after
  // it, in its region, are part of this beat.
  function beatLandmark(by: string, id: string, paid: number, pre: LotrState): number {
    const lm = LANDMARKS[id]
    const units = lm.units ?? 0
    // the fortress and units events that belong to this beat
    const own = (e: LotrEvent) => (e.kind === 'fortress' || e.kind === 'units') && e.by === by && e.region === lm.region
    let fought = 0
    while (queue.current.length && own(queue.current[0].ev as LotrEvent)) {
      const e = queue.current.shift()!.ev as LotrEvent
      if (e.kind === 'units') fought = e.fought
    }
    setShown(sh => ({ ...sh, coins: sh.coins ? { ...sh.coins, [by]: (sh.coins[by] ?? 0) - paid } : null }))
    const total = 120 + 680 + (units ? 90 * (units - 1) + 260 : 0) + (fought ? 300 * fought + 260 : 0) + 500
    put(d(total), <LandmarkPanel st={pre} me={me} by={by} id={id} fought={fought} duration={total} reduced={R} />)
    return d(total)
  }

  function beatFortress(by: string, region: Region): number {
    const total = 120 + 260 + 400
    put(d(total), <RegionPanel st={latest.current ?? prevState.current!} me={me} region={region} by={by} add={0} fought={0} fortress fightAt={0} duration={total} reduced={R} />)
    return d(total)
  }

  // M12: the tokens turn face up (420 settle, 120 apart; the chooser saw this in the sheet); the kept one lifts 1.1×
  // (180 settle), travels to its owner, shrinking (420 slide at 180); the others fade (260 at 180)
  function beatKeep(by: string, token: TokenPower, options: TokenPower[]): number {
    const yours = by === me
    const flip = yours ? 0 : 420 + 120 * (options.length - 1)
    const dest = yours ? box('[data-tab="played"]') : box('[data-opp]')
    const total = flip + 180 + 420 + 120
    put(d(total), <KeepPanel options={options} token={token} flip={!yours} dest={dest} rootW={rootRef.current?.clientWidth ?? 375} top={(box('[data-hero]')?.y ?? 0) + 300} duration={total} reduced={R} />)
    return d(total)
  }

  function beatGrey(by: string, cardId: string): number {
    const victim = latest.current ? opponentOf(latest.current, by) : ''
    const from = victim === me ? box('[data-tab="played"]') : box('[data-opp]')
    if (from) put(d(560), (
      <div className="abs fx" style={{ left: from.cx - 28, top: from.cy - 38, zIndex: 26, pointerEvents: 'none',
        ['--fs' as string]: 0.4, ['--tx' as string]: `${187.5 - from.cx}px`, ['--ty' as string]: `${380 - from.cy}px`, ['--ts' as string]: 1, ['--to' as string]: 0,
        animation: `lotr-mv ${d(520)}ms ${EASE.slide} both` } as CSSProperties}><Mini c={CARDS[cardId]} w={56} h={76} /></div>
    ))
    return d(520)
  }

  function beatFromDiscard(cardId: string): number {
    const c = CARDS[cardId]
    put(d(460), (
      <div className="abs fx" style={{ left: 187.5 - 40, top: 330, zIndex: 25, pointerEvents: 'none', ['--fy' as string]: '-40px', ['--fo' as string]: 0,
        animation: `lotr-mv ${d(420)}ms ${EASE.settle} both` } as CSSProperties}>
        <FrontCard c={c} left={0} top="0px" label={cardTitle(c)} style={{ position: 'relative' }} />
      </div>
    ))
    queue.current.unshift({ ev: { kind: 'played', by: me, cardId, n: 0 }, pre: latest.current!, post: latest.current! })
    return d(420)
  }

  // M13: a flame grows, overshoots to 118 % and settles (420 settle); the count ticks (120 at 300); a Region lost: the
  // flame shrinks to nothing (260 slide). Lit events in a row play together.
  function beatLit(first: Extract<LotrEvent, { kind: 'lit' }>): number {
    const batch = [first]
    while (queue.current.length && queue.current[0].ev.kind === 'lit') batch.push(queue.current.shift()!.ev as Extract<LotrEvent, { kind: 'lit' }>)
    setShown(sh => {
      const lit = new Set(sh.lit ?? [])
      for (const e of batch) {
        const k = `${e.by} ${REGIONS.includes(e.key as Region) ? 'region' : 'race'} ${e.key}`
        if (e.on) lit.add(k); else lit.delete(k)
      }
      return { ...sh, lit, flaring: batch.filter(e => e.on).map(e => e.key), dousing: batch.filter(e => !e.on).map(e => e.key) }
    })
    at(460, () => setShown(sh => ({ ...sh, flaring: [], dousing: [] })))
    return d(420)
  }

  // M14: the lights go down, hold and come back (1200 slide); the old structure fades with it (260); the new chapter
  // deals tile by tile, top row first (420 settle at 700, +40 each); the sky shifts one band deeper (1200 slide)
  function beatChapter(s: LotrState): number {
    const oldTiles = box('[data-structure]')
    put(d(1260), <div className="abs fx" style={{ inset: 0, background: 'rgba(8,9,15,.72)', zIndex: 15, pointerEvents: 'none', animation: `lotr-dim ${d(1200)}ms ${EASE.slide} both` }} />)
    if (oldTiles) put(d(300), <div className="abs fx" style={{ left: 0, right: 0, top: oldTiles.y, height: oldTiles.h, background: '#1A1A1E', zIndex: 9, pointerEvents: 'none', animation: `lotr-fade-in ${d(260)}ms linear both` }} />)
    at(260, () => setShown(sh => ({ ...sh, layout: s.layout, chapter: s.chapter, gaps: [], dealTiles: true,
      deal: new Map(s.layout.map((t, k) => [k, 700 + s.layout.length * 40 + 120 + t.x * 80])) })))
    at(700 + s.layout.length * 40 + 420 + 400, () => setShown(sh => ({ ...sh, dealTiles: false })))
    return d(700 + s.layout.length * 40 + 420)
  }

  function roadTokenBox(by: string) {
    const s = latest.current
    if (!s) return null
    const hero = heroTop()
    const fellowship = s.players[by]?.side === 'fellowship'
    const r = roadOf(s, me)
    const i = fellowship ? r.hob : r.naz
    return { cx: roadX(i), cy: hero + roadY(i, 282) - 14 }
  }

  return { shown, pieces, banner, busy }
}

function roadOf(s: LotrState, me: string) {
  const sideMe = s.players[me]?.side ?? 'fellowship'
  const them = opponentOf(s, me)
  const f = sideMe === 'fellowship' ? me : them
  const p = roadPositions(s, f, opponentOf(s, f))
  return { hob: p.hob, naz: p.naz }
}

const TC: Record<string, string> = { grey: '#A7A398', yellow: '#E2B648', blue: '#36659A', green: '#4A7739', red: '#A33A26', purple: '#5E3F80' }
export const tcOf = (c: string) => TC[c]

function bannerFor(evs: LotrEvent[], s: LotrState, pre: LotrState, them: string, me: string): Banner {
  const name = s.players[them]?.name ?? ''
  const take = evs.find(e => e.kind === 'take' && e.by === them) as Extract<LotrEvent, { kind: 'take' }> | undefined
  const lm = evs.find(e => e.kind === 'landmark' && e.by === them) as Extract<LotrEvent, { kind: 'landmark' }> | undefined
  const card = take ? CARDS[take.cardId] : undefined
  const title = lm ? `${name} built ${LANDMARKS[lm.id].name}` : take?.what === 'discard' ? `${name} discarded a card` : card ? `${name} played ${cardTitle(card)}` : `${name} moved`
  const a = roadOf(pre, me), b = roadOf(s, me)
  const sauron = s.players[them]?.side === 'sauron'
  let line = ''
  const units = evs.filter(e => e.kind === 'units' && e.by === them) as Extract<LotrEvent, { kind: 'units' }>[]
  const coins = evs.filter(e => e.kind === 'coins' && e.by === them).reduce((n, e) => n + (e as Extract<LotrEvent, { kind: 'coins' }>).amount, 0)
  if (b.naz !== a.naz || b.hob !== a.hob) line = sauron ? `The Nine move ${b.naz - a.naz}. Now ${b.hob - b.naz} behind.` : `Frodo and Sam walk ${b.hob - a.hob}. ${28 - b.hob} to Mount Doom.`
  else if (lm) line = `A fortress in ${REGION_NAMES[LANDMARKS[lm.id].region]}.`
  else if (units.length) line = units.map(u => `${u.amount} unit${u.amount === 1 ? '' : 's'} in ${REGION_NAMES[u.region]}${u.fought ? `, ${u.fought} of yours lost` : ''}`).join('; ') + '.'
  else if (coins) line = `+${coins} coin${coins === 1 ? '' : 's'}.`
  else if (card?.colour === 'green') line = `A ${RACE_NAME[card.race ?? 'elves']} symbol.`
  else if (card?.colour === 'grey') line = 'A new skill every turn.'
  else if (card?.colour === 'purple') line = 'Three maneuvers.'
  // O1: the Nine's old place ghosted, the stretch gained in red
  const ghost = sauron && b.naz > a.naz ? a.naz : undefined
  return { key: Date.now(), card: card?.id, landmark: lm?.id, title, line, ...(ghost != null ? { ghost } : {}) }
}

// ── the region panels (M5–M8): design's beat stages, over the structure ───────────────────────────
const PANEL: CSSProperties = { position: 'absolute', left: 16, right: 16, zIndex: 18, pointerEvents: 'none', borderRadius: 16, background: 'rgba(20,20,24,.97)',
  boxShadow: '0 0 0 1px rgba(243,238,228,.12), 0 10px 30px rgba(0,0,0,.5)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }

function panelStyle(duration: number, reduced: boolean, extra?: CSSProperties): CSSProperties {
  const out = Math.max(0, duration - 160)
  return { ...PANEL, top: 'calc(var(--safe-top) + 280px)', height: 200,
    animation: `lotr-fade-in ${reduced ? 120 : 140}ms linear both, lotr-fade-out ${reduced ? 120 : 140}ms linear ${reduced ? 0 : out}ms forwards`, ...extra }
}

function unitClass(st: LotrState, me: string, pid: string) {
  const side = st.players[pid]?.side ?? (pid === me ? 'fellowship' : 'sauron')
  return side === 'fellowship' ? 'uf' : 'us'
}

function Disc({ children, size = 64, ring }: { children?: ReactNode; size?: number; ring?: string }) {
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: '#24243A', border: `1.5px solid ${ring ?? 'rgba(243,238,228,.3)'}`, boxShadow: '0 4px 0 #08090F',
      display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 3, padding: 8, position: 'relative' }}>{children}</div>
  )
}

function RegionPanel({ st, me, region, by, add, fought, fightAt, duration, reduced, remove, fortress }: {
  st: LotrState; me: string; region: Region; by: string; add: number; fought: number; fightAt: number; duration: number; reduced: boolean
  remove?: 'unit' | 'fortress'; fortress?: boolean
}) {
  const enemy = opponentOf(st, by)
  const own = unitsIn(st, region, by), theirs = unitsIn(st, region, enemy)
  const fortBy = st.fortresses[region].includes(by), fortEnemy = st.fortresses[region].includes(enemy)
  const cu = unitClass(st, me, by), ce = unitClass(st, me, enemy)
  const T = (ms: number) => (reduced ? 0 : ms)
  const pieces: ReactNode[] = []
  for (let i = 0; i < own; i++) pieces.push(<span key={`o${i}`} className={cu} />)
  // the arriving units drop in, 90 apart
  for (let i = 0; i < add; i++) {
    const dies = i >= add - fought
    pieces.push(<span key={`a${i}`} className={`${cu} fx`} style={{ ['--px' as string]: dies ? '6px' : '0px', animation: `lotr-land 260ms ${EASE.land} ${T(120 + i * 90)}ms both${dies ? `, lotr-pair-a 180ms ${EASE.slide} ${T(fightAt + (add - 1 - i) * 300)}ms forwards, lotr-die 180ms ${EASE.settle} ${T(fightAt + (add - 1 - i) * 300 + 180)}ms forwards` : ''}`, ['--fy' as string]: '-50px' } as CSSProperties} />)
  }
  for (let i = 0; i < theirs; i++) {
    const k = theirs - 1 - i
    const dies = (k < fought) || (remove === 'unit' && i === theirs - 1)
    const when = remove === 'unit' ? 120 : fightAt + k * 300
    pieces.push(<span key={`t${i}`} className={`${ce} fx`} style={dies ? { ['--px' as string]: remove ? '0px' : '-6px', animation: `${remove ? '' : `lotr-pair-b 180ms ${EASE.slide} ${T(when)}ms forwards, `}lotr-die 180ms ${EASE.settle} ${T(when + (remove ? 0 : 180))}ms forwards` } : undefined} />)
  }
  if (fortBy || fortress) pieces.push(<span key="fb" className={fortress ? 'fx' : undefined} style={{ color: cu === 'uf' ? '#B6CFEA' : EMBER, display: 'flex', ...(fortress ? { animation: `lotr-land 260ms ${EASE.land} ${T(120)}ms both`, ['--fy' as string]: '-40px' } : {}) } as CSSProperties}><Mark name="parts/fortress" size={20} /></span>)
  if (fortEnemy) pieces.push(<span key="fe" className={remove === 'fortress' ? 'fx' : undefined} style={{ color: ce === 'uf' ? '#B6CFEA' : EMBER, display: 'flex', ...(remove === 'fortress' ? { animation: `lotr-die 260ms ${EASE.settle} ${T(120)}ms forwards` } : {}) }}><Mark name="parts/fortress" size={20} /></span>)
  const bursts: ReactNode[] = []
  const pairs = remove === 'unit' ? 1 : fought
  for (let k = 0; k < pairs; k++) {
    const when = (remove ? 120 : fightAt + k * 300) + 160
    bursts.push(<span key={`b${k}`} className="fx" style={{ position: 'absolute', left: '50%', top: '50%', width: 30, height: 30, marginLeft: -15, marginTop: -15, borderRadius: '50%', boxShadow: `0 0 0 2px ${AMBER}`,
      animation: `lotr-burst 260ms ${EASE.settle} ${T(when)}ms both` }} />)
  }
  return (
    <div className="fx" style={panelStyle(duration, reduced)}>
      <Disc>{pieces.length ? pieces : <span style={{ color: 'rgba(243,238,228,.35)', display: 'flex' }}><Mark name={REGION_MARK[region]} size={18} /></span>}{bursts}</Disc>
      <b style={{ font: '600 13px var(--ui)', color: '#BCB6AB' }}>{REGION_NAMES[region]}</b>
    </div>
  )
}

function MovePanel({ st, me, by, from, to, fought, fightAt, duration, reduced }: {
  st: LotrState; me: string; by: string; from: Region; to: Region; fought: number; fightAt: number; duration: number; reduced: boolean
}) {
  const enemy = opponentOf(st, by)
  const cu = unitClass(st, me, by), ce = unitClass(st, me, enemy)
  const T = (ms: number) => (reduced ? 0 : ms)
  const left = (r: Region, moving: boolean) => {
    const own = unitsIn(st, r, by) - (moving ? 1 : 0), theirs = unitsIn(st, r, enemy)
    const out: ReactNode[] = []
    for (let i = 0; i < own; i++) out.push(<span key={`o${i}`} className={cu} />)
    for (let i = 0; i < theirs; i++) {
      const dies = r === to && i === theirs - 1 && fought > 0
      out.push(<span key={`t${i}`} className={`${ce}${dies ? ' fx' : ''}`} style={dies ? { animation: `lotr-pair-b 180ms ${EASE.slide} ${T(fightAt)}ms forwards, lotr-die 180ms ${EASE.settle} ${T(fightAt + 180)}ms forwards` } : undefined} />)
    }
    if (st.fortresses[r].includes(by)) out.push(<span key="fb" style={{ color: cu === 'uf' ? '#B6CFEA' : EMBER, display: 'flex' }}><Mark name="parts/fortress" size={18} /></span>)
    if (st.fortresses[r].includes(enemy)) out.push(<span key="fe" style={{ color: ce === 'uf' ? '#B6CFEA' : EMBER, display: 'flex' }}><Mark name="parts/fortress" size={18} /></span>)
    return out
  }
  return (
    <div className="fx" style={panelStyle(duration, reduced, { flexDirection: 'row', gap: 0 })}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: 100 }}>
        <Disc>{left(from, true)}</Disc><b style={{ font: '600 13px var(--ui)', color: '#BCB6AB' }}>{REGION_NAMES[from]}</b>
      </div>
      <div style={{ position: 'relative', width: 110, height: 70 }}>
        {/* the path draws (260 slide), the unit travels it (520 slide at 200), the path fades (180 at 720) */}
        <span className="fx" style={{ position: 'absolute', left: 0, right: 0, top: 33, height: 4, borderRadius: 2, background: AMBER, transformOrigin: '0 50%',
          animation: `lotr-sx 260ms ${EASE.slide} both, lotr-fade-out 180ms linear ${T(720)}ms forwards` }} />
        <span className={`${cu} fx`} style={{ position: 'absolute', left: -56, top: 29, zIndex: 2, ['--tx' as string]: '210px', animation: `lotr-mv 520ms ${EASE.slide} ${T(200)}ms both${fought ? `, lotr-die 180ms ${EASE.settle} ${T(fightAt + 180)}ms forwards` : ''}` } as CSSProperties} />
        {fought > 0 && <span className="fx" style={{ position: 'absolute', left: 145, top: 20, width: 30, height: 30, borderRadius: '50%', boxShadow: `0 0 0 2px ${AMBER}`, animation: `lotr-burst 260ms ${EASE.settle} ${T(fightAt + 160)}ms both` }} />}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: 100 }}>
        <Disc>{left(to, false)}</Disc><b style={{ font: '600 13px var(--ui)', color: '#BCB6AB' }}>{REGION_NAMES[to]}</b>
      </div>
    </div>
  )
}

function LandmarkPanel({ st, me, by, id, fought, duration, reduced }: { st: LotrState; me: string; by: string; id: string; fought: number; duration: number; reduced: boolean }) {
  const lm = LANDMARKS[id]
  const enemy = opponentOf(st, by)
  const cu = unitClass(st, me, by), ce = unitClass(st, me, enemy)
  const T = (ms: number) => (reduced ? 0 : ms)
  const units = lm.units ?? 0
  const own = unitsIn(st, lm.region, by), theirs = unitsIn(st, lm.region, enemy)
  const after = 680 + (units ? 90 * (units - 1) + 260 : 0)
  return (
    <div className="fx" style={panelStyle(duration, reduced, { height: 230, top: 'calc(var(--safe-top) + 265px)' })}>
      <span className="fx" style={{ display: 'flex', alignItems: 'center', gap: 6, height: 36, padding: '0 12px', borderRadius: 10, background: '#E9E3D6', color: '#1E1C1A', font: '700 13px var(--ui)',
        boxShadow: '0 6px 0 #08090F', ['--fy' as string]: '-60px', animation: `lotr-land-big 420ms ${EASE.land} both` } as CSSProperties}>
        <Ui name="tower" size={16} />{lm.name}
      </span>
      <Disc>
        {Array.from({ length: own }, (_, i) => <span key={`o${i}`} className={cu} />)}
        {Array.from({ length: theirs }, (_, i) => <span key={`t${i}`} className={`${ce}${theirs - 1 - i < fought ? ' fx' : ''}`} style={theirs - 1 - i < fought ? { animation: `lotr-die 180ms ${EASE.settle} ${T(after + (theirs - 1 - i) * 300 + 180)}ms forwards` } : undefined} />)}
        <span className="fx" style={{ color: cu === 'uf' ? '#B6CFEA' : EMBER, display: 'flex', ['--fy' as string]: '-40px', animation: `lotr-land 260ms ${EASE.land} ${T(420)}ms both` } as CSSProperties}><Mark name="parts/fortress" size={20} /></span>
        {Array.from({ length: units }, (_, i) => {
          const dies = units - 1 - i < fought
          return <span key={`u${i}`} className={`${cu} fx`} style={{ ['--fy' as string]: '-30px', animation: `lotr-land 260ms ${EASE.land} ${T(680 + i * 90)}ms both${dies ? `, lotr-die 180ms ${EASE.settle} ${T(after + (units - 1 - i) * 300 + 180)}ms forwards` : ''}` } as CSSProperties} />
        })}
        <span className="fx" style={{ position: 'absolute', left: '50%', top: -18, marginLeft: -8, width: 16, height: 22, borderRadius: '50% 50% 50% 50%/60% 60% 40% 40%',
          background: cu === 'uf' && by === me ? 'radial-gradient(circle at 50% 70%,#FFF0B8 0 25%,#FFB547 26% 60%,#E3772A 61%)' : by === me ? 'radial-gradient(circle at 50% 70%,#FFF0B8 0 25%,#FFB547 26% 60%,#E3772A 61%)' : 'radial-gradient(circle at 50% 70%,#FFD0C0 0 22%,#E5664A 23% 60%,#9E2B1E 61%)',
          transformOrigin: '50% 100%', animation: `lotr-flare 420ms ${EASE.settle} ${T(after + fought * 300)}ms both` }} />
      </Disc>
      <b style={{ font: '600 13px var(--ui)', color: '#BCB6AB' }}>{REGION_NAMES[lm.region]}</b>
    </div>
  )
}

function KeepPanel({ options, token, flip, dest, rootW, top, reduced }: {
  options: TokenPower[]; token: TokenPower; flip: boolean; dest: { cx: number; cy: number } | null; rootW: number; top: number; duration: number; reduced: boolean
}) {
  const T = (ms: number) => (reduced ? 0 : ms)
  const f = flip ? 420 + 120 * (options.length - 1) : 0
  const w = 96, gap = 18
  const total = options.length * w + (options.length - 1) * gap
  const x0 = (rootW - total) / 2
  return (
    <div className="abs" style={{ inset: 0, zIndex: 27, pointerEvents: 'none' }}>
      {options.map((t, k) => {
        const kept = t === token
        const x = x0 + k * (w + gap)
        const anim = [
          flip ? `lotr-flip 420ms ${EASE.settle} ${T(k * 120)}ms both` : '',
          kept ? `lotr-lift 180ms ${EASE.settle} ${T(f)}ms forwards` : '',
          kept ? `lotr-mv 420ms ${EASE.slide} ${T(f + 180)}ms forwards` : `lotr-fade-out 260ms linear ${T(f + 180)}ms forwards`,
        ].filter(Boolean).join(', ')
        return (
          <div key={t} className={`seal${kept ? ' sel' : ''} fx`} style={{ position: 'absolute', left: x, top, ['--fy' as string]: '-8px',
            ['--tx' as string]: dest ? `${dest.cx - x - w / 2}px` : '0px', ['--ty' as string]: dest ? `${dest.cy - top - w / 2}px` : '200px', ['--ts' as string]: 0.25, ['--to' as string]: 0.4,
            animation: anim } as CSSProperties}>
            <Mark name={RACE_MARK[t === 'hobbitsEagle' ? 'eagle' : TOKENS[t].race] as MarkName} size={28} /><b style={{ font: '700 12px var(--ui)' }}>{RACE_NAME[TOKENS[t].race]}</b>
          </div>
        )
      })}
    </div>
  )
}

/** M16: what Priya did, sliding down from the top (260 settle), holding 1600, sliding back up (260 slide). */
export function BannerView({ b, opp, top }: { b: Banner; opp: LotrState['players'][string] | undefined; top: string }) {
  const card = b.card ? CARDS[b.card] : undefined
  return (
    <div key={b.key} className="abs row fx" role="status" style={{ left: 16, right: 16, top, minHeight: 64, gap: 10, padding: '8px 14px', borderRadius: 14, background: '#141418',
      boxShadow: `0 0 0 1.5px ${EMBER},0 8px 0 #08090F`, zIndex: 28, ['--fy' as string]: '-90px', ['--ty' as string]: '-90px', ['--to' as string]: 0,
      animation: `lotr-banner-in 260ms ${EASE.settle} both, lotr-banner-out 260ms ${EASE.slide} 1860ms forwards` } as CSSProperties}>
      <span className={`tk ${opp?.side === 'fellowship' ? 'fel' : 'sau'}`} style={{ width: 32, height: 32 }}>
        <Mark name={opp?.side === 'fellowship' ? 'parts/sideFellowship' : 'parts/sideSauron'} size={18} />
      </span>
      {card ? <Mini c={card} w={30} h={40} /> : <span className="chip" style={{ height: 40 }}><Ui name="tower" size={18} /></span>}
      <div style={{ font: '500 14px/19px var(--ui)' }}><b style={{ fontWeight: 700 }}>{b.title}</b><br /><span className="sht">{b.line}</span></div>
    </div>
  )
}
