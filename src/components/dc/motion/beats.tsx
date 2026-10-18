// What each event looks like: turns a batch of new log entries (plus the change between two screens) into timed
// steps. No rules: it only reads which card went where, from the log entry and from where things were drawn before
// and after (two snapshots of data-dc anchors). Times are at 1× (timing.ts stretches them).
import React from 'react'
import type { CardFaceData } from '../types'
import type { DcMotionEntry } from './logKinds'
import type { Box, Snapshot } from './anchors'
import { A, centre, findEl, findPrefix, hold, kick, kickEl, release, travelIn } from './anchors'
import type { Step } from './sequencer'
import { Beacon, FloatTag, FlyingCard, Glint, HeldCard, RefillFlip, Ring, Sfx, Stamp, Streak, TornCard, ZipLine, boxAt } from './pieces'
import { T, ms } from './timing'

export interface PlanCtx {
  root: HTMLElement | null
  /** anchors as drawn before this commit, and now */
  prev: Snapshot
  now: Snapshot
  me: string
  /** every seat, in order */
  seats: string[]
  face: (inst: string) => CardFaceData
  isWeakness: (inst: string) => boolean
  /** instance ids, before and after: the Line-Up (with '' gaps) and your hand */
  lineUpBefore: string[]; lineUpNow: string[]
  handBefore: string[]; handNow: string[]
  /** whose turn it was before this commit ('' if none) */
  turnBefore: string
  ghosts: { add(node: React.ReactNode): number; remove(id: number): void }
}
export interface Plan { steps: Step[]; total: number; lockUntil: number }

const BIG = new Set(['attack', 'defeat', 'reveal'])

class Beat {
  steps: Step[] = []
  end = 0
  lock = 0
  constructor(public c: PlanCtx, public t0: number) {}
  at(t: number, run: () => void) { this.steps.push({ at: ms(this.t0 + t), run }); this.end = Math.max(this.end, t) }
  /** A ghost on screen from t for `life` ms. */
  ghost(t: number, life: number, node: React.ReactNode) {
    let id = -1
    this.at(t, () => { id = this.c.ghosts.add(node) })
    this.at(t + life, () => { if (id >= 0) this.c.ghosts.remove(id) })
  }
  kick(t: number, name: string, kf: string, d: number, ease: Parameters<typeof kick>[5] = 'out', vars: Record<string, string | number> = {}) {
    this.at(t, () => kick(this.c.root, name, kf, d, 0, ease, vars))
    this.end = Math.max(this.end, t + d)
  }
  /** Hide the real thing at `name` from 0 until t (a ghost is travelling to it). */
  holdUntil(t: number, name: string, then?: () => void) {
    this.at(0, () => hold(this.c.root, [name]))
    this.at(t, () => { release(this.c.root, name); then?.() })
  }
}

const rotOf = (el: HTMLElement | null) => { const m = el?.style.transform.match(/rotate\((-?[\d.]+)deg\)/); return m ? +m[1] : 0 }
const screenMid = (c: PlanCtx, w: number, h: number): Box => { const W = c.root?.offsetWidth ?? 375, H = c.root?.offsetHeight ?? 812; return { x: (W - w) / 2, y: (H - h) / 2 - 30, w, h } }
const top = (b: Box) => ({ x: b.x + b.w / 2, y: b.y })
const seatOf = (c: PlanCtx, pid: string) => c.now.get(A.seat(pid)) ?? c.prev.get(A.seat(pid))
const small = (b: Box) => boxAt(centre(b), 28, 40)
/** Where a card going to `pid`'s discard pile lands on this phone. */
const discardOf = (c: PlanCtx, pid: string) => (pid === c.me ? c.now.get(A.discard) ?? c.now.get(A.yourHand) : undefined) ?? seatOf(c, pid)

// ── the beats ────────────────────────────────────────────────────────────────────────────────────────────────────

function play(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  const hit = findPrefix(c.now, 'table:' + inst + '@')
  const loc = c.now.get(A.location(inst.split('#')[0]))
  const name = hit?.[0], to = hit?.[1] ?? loc
  if (!to) return 0
  const from = c.prev.get(A.hand(inst)) ?? c.prev.get(A.cover) ?? (e.by !== c.me ? seatOf(c, e.by) : undefined)
  const r1 = rotOf(findEl(c.root, name ?? ''))
  const target = name ?? A.location(inst.split('#')[0])
  if (from) {
    b.holdUntil(T.play, target, () => { const el = findEl(c.root, target); kickEl(el?.firstElementChild as HTMLElement, 'squash', T.land, 0, 'snap') })
    b.ghost(0, T.play, <FlyingCard card={c.face(inst)} from={from} to={to} dur={T.play} lift={60} r0={r1 * 3} r1={r1} />)
    const f = centre(from), t = centre(to)
    b.ghost(60, 360, <Streak at={{ x: (f.x + t.x) / 2, y: (f.y + t.y) / 2 }} angle={Math.atan2(t.y - f.y, t.x - f.x) * 180 / Math.PI} />)
  } else b.kick(0, target, 'rise', 240, 'out', { '--y': '-30px' })
  const burst = c.now.get(A.burst)
  if (burst && e.power) {
    b.ghost(T.play, 900, <FloatTag text={'+' + e.power + ' POWER'} at={top(burst)} />)
    b.kick(T.powerAt + 80, A.burst, 'pop', 220, 'snap', { '--kp': 1.18 })
  }
  return T.play + 300
}

function buy(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  const slot = e.slot ?? c.lineUpBefore.indexOf(inst)
  const fromName = e.from === 'kick' || (slot < 0 && inst.startsWith('kick')) ? A.kick : slot >= 0 ? A.lineUp(slot) : null
  const from = (fromName ? c.prev.get(fromName) : undefined) ?? c.prev.get(A.cover)
  if (!from) return 0
  const tray = e.by === c.me ? findPrefix(c.now, 'bought:') : null
  const toName = tray?.[0] ?? (c.now.has(A.justBought) ? A.justBought : A.seat(e.by))
  const to = tray?.[1] ?? c.now.get(toName) ?? seatOf(c, e.by)
  const row = from.w > 150 && from.h < 120
  const leave = to ? (toName.startsWith('seat:') ? small(to) : to) : undefined
  b.ghost(0, T.boughtAt + T.boughtOut + 40,
    <HeldCard card={c.face(inst)} variant={row ? 'row' : from.w > 150 ? 'tile' : 'mini'} box={from} leaveTo={leave} leaveAt={T.boughtAt} leaveDur={T.boughtOut}>
      <Stamp text="BOUGHT!" at={{ x: from.w / 2, y: from.h / 2 }} size={from.h < 70 ? 20 : 26} delay={T.stampAt} />
    </HeldCard>)
  b.ghost(160, 500, <Glint box={from} delay={0} />)
  if (to && (tray || toName === A.justBought)) b.holdUntil(T.boughtAt + T.boughtOut, toName, () => kick(c.root, toName, 'slam', 180, 0, 'snap', { '--k': 0.6, '--ra': '0deg' }))
  if (slot >= 0 && !c.lineUpNow[slot]) b.holdUntil(T.boughtAt + 80, A.lineUp(slot), () => kick(c.root, A.lineUp(slot), 'dots-in', 260))
  return T.boughtAt + T.boughtOut + 80
}

function gain(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!, mine = e.by === c.me
  const to = discardOf(c, e.by)
  if (!to) return 0
  const card = c.face(inst)
  if (c.isWeakness(inst) && mine) {
    const mid = screenMid(c, 132, 196), sky = { ...mid, y: -240 }
    const p = centre(mid)
    b.ghost(0, 420, <FlyingCard card={card} from={sky} to={mid} dur={420} r0={-16} r1={-4} lift={0} />)
    b.ghost(420, 1100, <HeldCard card={card} box={mid} squash leaveTo={small(to)} leaveAt={680} leaveDur={400} />)
    for (let i = 0; i < 3; i++) b.ghost(420 + i * 60, 560, <Ring at={{ x: p.x + (i - 1) * 46, y: mid.y + mid.h - 10 }} size={90} tone="puff" />)
    b.ghost(460, 960, <Sfx text="UGH" at={{ x: p.x + 40, y: mid.y }} size={52} rb={6} />)
    b.ghost(520, 900, <FloatTag text="−1 VP" at={{ x: p.x - 40, y: mid.y + 20 }} dark />)
    b.kick(1520, mine && c.now.has(A.discard) ? A.discard : A.seat(e.by), 'pop', 220, 'snap')
    return 1560
  }
  // A card gained some other way (an effect, the Riddler): from where it was, or dropped in from above.
  const slot = e.slot ?? c.lineUpBefore.indexOf(inst)
  const from = (slot >= 0 ? c.prev.get(A.lineUp(slot)) : undefined) ?? (e.from === 'mainDeck' ? c.now.get(A.mainDeck) : undefined) ?? { ...small(to), y: -80 }
  b.ghost(0, 520, <FlyingCard card={card} from={from} to={small(to)} mode="out" dur={480} />)
  if (c.isWeakness(inst)) { const s = seatOf(c, e.by); if (s) { b.kick(460, A.seat(e.by), 'knock', T.knock, 'out', { '--kx': '6px' }); b.ghost(460, 900, <FloatTag text="−1 VP" at={top(s)} dark />) } }
  return 600
}

function destroy(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  const slot = c.lineUpBefore.indexOf(inst)
  const from = c.prev.get(A.hand(inst)) ?? findPrefix(c.prev, 'table:' + inst + '@')?.[1] ?? c.prev.get(A.cover) ?? (slot >= 0 ? c.prev.get(A.lineUp(slot)) : undefined)
  if (!from) {
    const s = seatOf(c, e.by); if (!s) return 0
    b.ghost(0, 900, <Sfx text="RRRIP!" at={top(s)} size={26} />)
    return 700
  }
  const variant = from.w > 150 && from.h < 120 ? 'row' : from.w > 120 ? 'tile' : 'mini'
  b.ghost(0, T.tearAt + T.tear + 40, <TornCard card={c.face(inst)} variant={variant} box={from} delay={T.tearAt} />)
  b.ghost(T.tearAt - 40, 900, <Sfx text="RRRIP!" at={centre(from)} size={from.w > 200 ? 52 : 36} rb={-6} />)
  b.ghost(T.tearAt, 460, <Ring at={centre(from)} size={from.w * 1.3} tone="ink" dur={420} />)
  return T.tearAt + T.tear
}

function attack(b: Beat, e: DcMotionEntry) {
  const c = b.c
  if (c.now.has(A.takeover)) { b.lock = T.attackLock; return T.attackLock }   // you are the one attacked: the takeover plays
  const src = seatOf(c, e.by)
  const targets = (e.to ? [e.to] : c.seats.filter(id => id !== e.by))
  const card = e.card ? findPrefix(c.now, 'table:' + e.card + '@')?.[1] : undefined
  if (card) b.ghost(0, 900, <Sfx text="POW!" at={top(card)} size={34} rb={-10} />)
  targets.forEach((id, k) => {
    const dst = seatOf(c, id)
    if (!src || !dst) return
    const t = 120 * k
    b.ghost(t, 700, <ZipLine from={centre(src)} to={centre(dst)} delay={0} dur={T.zip} />)
    b.kick(t + T.zip, A.seat(id), 'knock', T.knock, 'out', { '--kx': (centre(dst).x > centre(src).x ? 6 : -6) + 'px' })
  })
  return T.zip + T.knock + 120 * Math.max(0, targets.length - 1)
}

function defend(b: Beat, e: DcMotionEntry) {
  const c = b.c
  if (e.by === c.me) return 0                                                  // your own takeover plays its exit
  const s = seatOf(c, e.by); if (!s) return 0
  b.ghost(0, 900, <Stamp text="BLOCKED!" at={{ x: centre(s).x, y: s.y + s.h + 14 }} size={16} />)
  b.ghost(120, 900, <Sfx text="CLANG!" at={top(s)} size={28} rb={8} />)
  return 800
}

function hitBeat(b: Beat, e: DcMotionEntry) {
  const c = b.c
  if (e.by === c.me) return 0
  const s = seatOf(c, e.by); if (!s) return 0
  b.kick(0, A.seat(e.by), 'knock', T.knock, 'out', { '--kx': '-6px' })
  b.ghost(40, 900, <FloatTag text="OOF" at={top(s)} dark />)
  return 600
}

function defeat(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  if (e.by !== c.me) {
    const s = seatOf(c, e.by)
    if (s) { b.ghost(0, 1100, <Sfx text="KA-BOOM" at={{ x: centre(s).x, y: s.y + s.h + 30 }} size={34} out={900} />); b.ghost(0, 600, <Beacon at={centre(s)} size={s.h + 6} />) }
    b.kick(300, A.superVillain, 'dots-in', 300)
    return 1300
  }
  const from = c.prev.get(A.superVillain) ?? c.prev.get(A.cover)
  if (!from) return 0
  const tray = findPrefix(c.now, 'bought:')
  const p = centre(from)
  b.lock = 1200
  b.ghost(0, T.defeatOut + 420, <HeldCard card={c.face(inst)} variant={from.w > 150 && from.h < 120 ? 'row' : 'tile'} box={from} leaveTo={tray?.[1]} leaveAt={T.defeatOut} leaveDur={360}>
    <Stamp text="DEFEATED!" at={{ x: from.w / 2, y: from.h / 2 }} size={from.h < 80 ? 20 : 30} rb={-8} />
  </HeldCard>)
  b.ghost(140, 300, <ZipLine from={{ x: from.x + 10, y: from.y + 8 }} to={{ x: from.x + from.w - 14, y: from.y + from.h - 6 }} dur={260} width={3} tone={'#ffffff'} />)
  b.ghost(140, 520, <Ring at={p} size={from.w * 1.4} />)
  b.ghost(200, 1100, <Sfx text="KA-BOOM" at={{ x: p.x, y: from.y - 6 }} size={50} out={700} />)
  if (tray) b.holdUntil(T.defeatOut + 360, tray[0], () => kick(c.root, tray[0], 'slam', 180, 0, 'snap', { '--k': 0.6, '--ra': '0deg' }))
  b.holdUntil(T.defeatOut + 200, A.superVillain, () => kick(c.root, A.superVillain, 'dots-in', 300))
  return T.defeat
}

function reveal(b: Beat) {
  if (b.c.now.has(A.takeover)) b.lock = T.reveal                              // the reveal screen is up on this phone
  return T.reveal
}

function turn(b: Beat, e: DcMotionEntry, dealt: Set<string>) {
  const c = b.c
  const s = seatOf(c, e.by)
  if (s) b.ghost(0, 1300, <Beacon at={centre(s)} size={s.h + 8} delay={e.by === c.me ? 200 : 0} />)
  if (e.by !== c.me) return 600
  return dealIn(b, c.handNow, T.dealAt, dealt)
}

/** Your hand tiles flying in from your deck, one after another (turn start, or cards drawn). */
export function dealIn(b: Beat, keys: string[], t0: number, dealt: Set<string>) {
  const c = b.c
  const deck = c.now.get(A.deck) ?? c.now.get(A.yourHand)
  if (!deck) return 0
  let i = 0
  for (const key of keys) {
    const name = A.hand(key), to = c.now.get(name)
    if (!to || dealt.has(key)) continue
    dealt.add(key)
    const t = t0 + T.dealStep * i++
    const from = boxAt(centre(deck), 30, 44)
    b.at(0, () => hold(c.root, [name]))
    b.at(t, () => { release(c.root, name); kick(c.root, name, 'arc', T.deal, 0, 'out', { ...travelIn(from, to), '--r0': '24deg', '--lift': '70px' }) })
    b.ghost(t + T.deal, 460, <Glint box={to} />)
  }
  return i ? t0 + T.dealStep * (i - 1) + T.deal + 200 : 0
}

/** Played cards (and Bought names) swept off to a discard pile at the end of a turn. */
export function sweepToDiscard(b: Beat, pid: string) {
  const c = b.c
  const to = discardOf(c, pid)
  if (!to) return 0
  const gone: [string, Box][] = []
  c.prev.forEach((box, n) => { if ((n.startsWith('table:') || n.startsWith('bought:')) && !c.now.has(n)) gone.push([n, box]) })
  gone.forEach(([n, box], i) => {
    const inst = n.slice(n.indexOf(':') + 1).split('@')[0]
    const card = n.startsWith('table:') ? c.face(inst) : undefined
    b.ghost(T.sweepStep * i, T.sweep + 40, <FlyingCard card={card} from={box} to={small(to)} mode="out" dur={T.sweep} lift={50} r0={-12} />)
  })
  if (gone.length) b.kick(T.sweepStep * (gone.length - 1) + T.sweep, pid === c.me && c.now.has(A.discard) ? A.discard : A.seat(pid), 'pop', 200, 'snap')
  return gone.length ? T.sweepStep * (gone.length - 1) + T.sweep + 100 : 0
}

/** Gaps in the Line-Up filled from the main deck: a back flies to each, turns away, the new card turns in. */
export function refillFlip(b: Beat, slots: number[]) {
  const c = b.c
  const deck = c.now.get(A.mainDeck)
  slots.forEach((s, k) => {
    const name = A.lineUp(s), box = c.now.get(name)
    if (!box) return
    const t = T.refillStep * k
    const back = { ...box }
    b.at(0, () => hold(c.root, [name]))
    if (deck) b.ghost(t, T.refillFly, <FlyingCard from={boxAt(centre(deck), 30, 44)} to={back} dur={T.refillFly} lift={30} />)
    b.ghost(t + T.refillFly, T.flip + 20, <RefillFlip box={back} />)
    b.at(t + T.refillFly + T.flip, () => { release(c.root, name); kick(c.root, name, 'flip-b', T.flip + 20, 0, 'out') })
    b.ghost(t + T.refillFly + T.flip * 2, 460, <Glint box={box} />)
  })
  return slots.length ? T.refillStep * (slots.length - 1) + T.refillFly + T.flip * 2 + 420 : 0
}

function shuffle(b: Beat, e: DcMotionEntry) {
  const c = b.c
  if (e.by !== c.me) { const s = seatOf(c, e.by); if (s) b.ghost(0, 900, <Sfx text="SHUFFLE!" at={{ x: centre(s).x, y: s.y + s.h + 20 }} size={22} />); return 700 }
  const d = c.now.get(A.discard), k = c.now.get(A.deck)
  if (!d || !k) return 0
  for (let i = 0; i < 6; i++) b.ghost(60 * i, 420, <FlyingCard from={boxAt(centre(d), 30, 44)} to={boxAt(centre(k), 30, 44)} dur={380} lift={110} r0={(i % 2 ? 1 : -1) * 30} />)
  b.ghost(100, 1000, <Sfx text="SHUFFLE!" at={{ x: (centre(d).x + centre(k).x) / 2, y: k.y - 40 }} size={34} />)
  b.kick(760, A.deck, 'pop', 200, 'snap')
  return 960
}

function freeze(b: Beat, thaw: boolean) {
  const c = b.c
  c.seats.forEach((id, i) => {
    const s = seatOf(c, id); if (!s) return
    if (thaw) b.ghost(80 * i, 460, <Glint box={s} round={20} />)
    else b.kick(300 + 60 * i, A.seat(id), 'shiver', 400, 'linear')
  })
  if (!thaw) { b.kick(0, 'frost', 'dots-in', 500); const m = c.now.get(A.seat(c.me)); if (m) b.ghost(200, 1000, <Sfx text="FROZEN!" at={{ x: centre(m).x + 30, y: m.y + m.h + 26 }} size={30} rb={-4} />) }
  return thaw ? 600 : 900
}

/** Your hand closing up when a card leaves it: each tile that moved slides from its old place. */
function reflow(b: Beat) {
  const c = b.c
  for (const key of c.handNow) {
    const a = c.prev.get(A.hand(key)), z = c.now.get(A.hand(key))
    if (!a || !z || (Math.abs(a.x - z.x) < 2 && Math.abs(a.y - z.y) < 2)) continue
    b.kick(80, A.hand(key), 'fly', T.reflow, 'out', { '--dx': (a.x - z.x) + 'px', '--dy': (a.y - z.y) + 'px', '--k0': (a.w / z.w).toFixed(3) })
  }
}

// ── the batch ────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Small beats arriving together overlap, each starting a stagger after the last; big beats (attack, defeat, reveal)
 * wait for everything before them and hold everything after them. Then whatever the change between the two screens
 * shows without an event (cards drawn, Line-Up refilled, tiles closing up) plays on top.
 */
export function planBatch(events: DcMotionEntry[], c: PlanCtx): Plan {
  const steps: Step[] = []
  let cursor = 0, end = 0, lockUntil = 0
  const dealt = new Set<string>()
  let refilled = false, swept = false
  events = [...events].sort((a, b) => a.n - b.n)
  for (const e of events) {
    const big = BIG.has(e.kind)
    const start = big ? end : cursor
    const b = new Beat(c, start)
    let len = 0
    switch (e.kind) {
      case 'play': len = play(b, e); break
      case 'buy': len = events.some(x => x.kind === 'defeat' && x.card === e.card) ? 0 : buy(b, e); break
      case 'gain': len = gain(b, e); break
      case 'destroy': len = destroy(b, e); break
      case 'attack': len = attack(b, e); break
      case 'defend': len = defend(b, e); break
      case 'hit': len = hitBeat(b, e); break
      case 'defeat': len = defeat(b, e); break
      case 'reveal': len = reveal(b); break
      case 'turn': len = turn(b, e, dealt); break
      case 'cleanup': len = sweepToDiscard(b, e.by); swept = true; break
      case 'refill': len = refillFlip(b, e.slots ?? gapsFilled(c)); refilled = true; break
      case 'shuffle': len = shuffle(b, e); break
      case 'draw': len = dealIn(b, c.handNow.filter(k => !c.handBefore.includes(k)), 0, dealt); break
      case 'freeze': case 'thaw': len = freeze(b, e.kind === 'thaw'); break
      case 'discard': case 'topdeck': len = leaveHand(b, e); break
      default: len = 0
    }
    steps.push(...b.steps)
    if (b.lock) lockUntil = Math.max(lockUntil, start + b.lock)
    end = Math.max(end, start + len)
    cursor = big ? start + len : start + (len ? Math.min(len, T.stagger * 2) : 0)
  }
  // Changes the log didn't name (an engine that doesn't write draw / refill / cleanup yet).
  const b = new Beat(c, events.length ? cursor : 0)
  const len0 = !swept && c.turnBefore && events.some(e => e.kind === 'turn') ? sweepToDiscard(b, c.turnBefore) : 0
  const len1 = dealIn(b, c.handNow.filter(k => !c.handBefore.includes(k) && !dealt.has(k)), len0 ? T.dealAt : 0, dealt)
  const len2 = refilled ? 0 : refillFlip(b, gapsFilled(c))
  reflow(b)
  steps.push(...b.steps)
  end = Math.max(end, b.t0 + Math.max(len0, len1, len2, b.end))
  return { steps, total: ms(end + 60), lockUntil: ms(lockUntil) }
}

const gapsFilled = (c: PlanCtx) => c.lineUpNow.map((x, i) => (x && !c.lineUpBefore[i] && c.lineUpBefore.length ? i : -1)).filter(i => i >= 0)

function leaveHand(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  const from = c.prev.get(A.hand(inst)) ?? c.prev.get(A.cover)
  const to = e.kind === 'topdeck' ? c.now.get(A.deck) : discardOf(c, e.by)
  if (!from || !to) return 0
  b.ghost(0, 460, <FlyingCard card={c.face(inst)} from={from} to={small(to)} mode="out" dur={420} />)
  return 460
}
