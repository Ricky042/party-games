// What each event looks like: turns a batch of new log entries (plus the change between two screens) into timed
// steps. No rules: it only reads which card went where, from the log entry and from where things were drawn before
// and after (two snapshots of data-dc anchors). Times are at 1× (timing.ts stretches them).
import React from 'react'
import type { CardFaceData } from '../types'
import type { DcMotionEntry } from './logKinds'
import type { Box, Snapshot } from './anchors'
import { A, centre, findEl, findPrefix, hold, kick, kickEl, release } from './anchors'
import { powerGate } from './powerGate'
import type { Step } from './sequencer'
import { Beacon, BonusTag, CardBack, Coins, Comet, ShowPanel, DiscFlip, FloatTag, FlyingCard, Glint, GlyphFlight, HeldCard, Motes, PillBody, RefillFlip, Ring, Sfx, Sigil, Stamp, Streak, TornCard, TravelTag, ZipLine, boxAt } from './pieces'
import { night as nightTone } from '../tokens'
import { T, ms } from './timing'
import { viewH, viewW } from '../../../design/simulate'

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
  /** a player's hero name, for the hero-bonus tag ("+1 CYBORG") */
  heroName?: (pid: string) => string
  /** a player's hero id (the disc flipping over on a freeze or a thaw) */
  heroOf?: (pid: string) => string
  /** a player's name (a card shown from their deck) */
  nameOf?: (pid: string) => string
  /** copies of what was on screen when you tapped (the Line-Up card or opened card you bought), by anchor name */
  copies?: Map<string, HTMLElement>
  /** Justice League Dark: the mystic beats (round 3 §5) */
  night?: boolean
}
export interface Plan {
  steps: Step[]; total: number; lockUntil: number
  /** for the debug log: each event, when its beat starts and how long it runs (0 = nothing to show) */
  beats: { n: number; kind: string; by: string; card?: string; at: number; len: number }[]
}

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
  /** A ghost on screen from now (even if this beat is queued behind another) until `until` into this beat; give it
   *  CSS delays of t0 + t. Stands in for something hidden now (a hero disc about to flip). */
  ghostNow(until: number, node: React.ReactNode) {
    let id = -1
    this.steps.push({ at: 0, now: true, run: () => { id = this.c.ghosts.add(node) } })
    this.at(until, () => { if (id >= 0) this.c.ghosts.remove(id) })
  }
  /** n Power is travelling to the count from now until t: the count shows it only once it lands (powerGate). */
  powerUntil(t: number, n: number) {
    this.steps.push({ at: 0, now: true, run: () => powerGate.hold(n) })
    this.at(t, () => powerGate.release(n))
  }
  /** Hide the real thing at `name` now (even if this beat is queued behind another): a ghost is going to land on it. */
  hide(name: string) { this.steps.push({ at: 0, now: true, run: () => hold(this.c.root, [name]) }) }
  /** Hide the real thing at `name` now, until t (a ghost is travelling to it). */
  holdUntil(t: number, name: string, then?: () => void) {
    this.hide(name)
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

/** Beside the cards on the table: where a hero's bonus or a card's draw tag appears (right of the newest card, or left
 *  of it near the screen's edge). */
function besideTable(c: PlanCtx): { x: number; y: number } | null {
  const last = findPrefixLast(c.now, 'table:')
  const W = c.root?.offsetWidth ?? 375
  if (!last) { const t = c.now.get('table'); return t ? { x: t.x + 90, y: t.y + t.h / 2 } : null }
  const right = last.x + last.w + 60
  return right < W - 120 ? { x: right, y: last.y + last.h / 2 } : { x: last.x - 40, y: last.y + 18 }
}
const findPrefixLast = (s: Snapshot, prefix: string): Box | null => {
  let best: Box | null = null
  s.forEach((b, n) => { if (n.startsWith(prefix) && (!best || b.x >= best.x)) best = b })
  return best
}

/** Your Location: it hovers over the table (it never sits there) with LOCATION · STAYS ALL GAME, then settles into
 *  its chip under your strip as the pill; the chip row opening pushes everything below down. */
function playLocation(b: Beat, inst: string, from: Box, chipName: string, chip: Box) {
  const c = b.c
  const table = c.now.get('table')
  const hover = table ? boxAt(centre(table), 70, 104) : boxAt({ x: chip.x + chip.w / 2, y: chip.y + 140 }, 70, 104)
  const card = c.face(inst)
  const settleAt = T.play + 520, settle = 420
  // the real pill takes over exactly where the flying one lands (no print-in: on the same spot it read as a flicker)
  b.holdUntil(settleAt + settle, chipName)
  b.ghost(0, settleAt + 40, <FlyingCard card={card} from={from} to={hover} dur={T.play} lift={60} />)
  b.ghost(T.play, 520, <BonusTag text="LOCATION · STAYS ALL GAME" at={{ x: centre(hover).x, y: hover.y - 18 }} hold={300} />)
  b.ghost(settleAt, settle + 20, <FlyingCard body={<PillBody card={card} />} from={boxAt(centre(hover), chip.w, chip.h)} to={chip} dur={settle} ease="in" lift={30} />)
  b.ghost(settleAt + settle, 460, <Glint box={chip} round={chip.h / 2} />)
  // the chip row just opened: the table slides down from where it was
  const was = c.prev.get('table'), is = c.now.get('table')
  if (was && is && Math.abs(was.y - is.y) > 2) b.kick(0, 'table', 'reflow', 280, 'out', { '--dx': '0px', '--dy': (was.y - is.y) + 'px', '--sx': 1, '--sy': (was.h / is.h).toFixed(3) })
  return settleAt + settle + 460
}

function play(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  const hit = findPrefix(c.now, 'table:' + inst + '@')
  const loc = c.now.get(A.location(inst.split('#')[0]))
  const pillName = 'locpill:' + inst.split('#')[0], pill = c.now.get(pillName)
  if (loc && pill && e.by === c.me) {
    const fromLoc = c.prev.get(A.hand(inst)) ?? c.prev.get(A.cover)
    if (fromLoc) return playLocation(b, inst, fromLoc, pillName, pill)
  }
  const seatTo = e.by !== c.me ? seatOf(c, e.by) : undefined
  const name = hit?.[0], to = hit?.[1] ?? loc ?? (seatTo ? small(seatTo) : undefined)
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
  if (c.night) landOnCircle(b, inst, to, e.by === c.me)
  // The Power travels from where the card landed to the count, and a hero bonus from the hero (or the player's token)
  // just after it; the burst pops as each arrives (PowerBurst rolls its number then: rollDelay in Views.tsx).
  const burst = c.now.get(A.burst)
  const own = (e.power ?? 0) - (e.bonus ?? 0)
  if (burst && own > 0) {
    b.powerUntil(T.play + T.travel, own)
    b.ghost(T.play, T.travel + 200, <TravelTag text={'+' + own + ' POWER'} from={centre(to)} to={centre(burst)} dur={T.travel} />)
    b.kick(T.play + T.travel, A.burst, 'pop', 220, 'snap', { '--kp': 1.18 })
  }
  if (burst && e.bonus) {
    // The hero's ability: a gold tag beside the played cards, a beat after the card's own Power, then to the count.
    const at = besideTable(c) ?? centre(to)
    const label = '+' + e.bonus + ' ' + (c.heroName?.(e.by) ?? 'HERO').toUpperCase()
    const t0 = T.play + 140, hold = 360
    b.powerUntil(t0 + hold + T.travel, e.bonus)
    b.ghost(t0, hold + T.travel + 160, <BonusTag text={label} at={at} to={centre(burst)} hold={hold} dur={T.travel} />)
    b.kick(t0 + hold + T.travel, A.burst, 'pop', 220, 'snap', { '--kp': 1.22 })
    return t0 + hold + T.travel + 300
  }
  return T.play + T.travel + 360
}

/** Justice League Dark: a card landing on the circle (or the ribbon). A mystic ring opens, the node it lights pops,
 *  and on your own phone an SFX by type: ZAP! a Hero, WHAM! a Villain, ZRAKK! a Super Power, KLIK! Equipment, FWUMP! a
 *  Location (none for Starters) (round 3 §5, PLAY A CARD). */
function landOnCircle(b: Beat, inst: string, to: Box, mine: boolean) {
  const c = b.c
  const at = centre(to)
  b.ghost(T.play, 420, <Ring at={at} size={Math.max(to.w, to.h) * 1.4} tone="mystic" dur={400} />)
  const lit = Math.min(8, [...c.now.keys()].filter(n => n.startsWith('table:')).length) - 1
  if (lit >= 0 && c.now.has('node:' + lit)) b.kick(T.play + 20, 'node:' + lit, 'pop', 260, 'snap', { '--kp': 2.2 })
  const word = ({ hero: 'ZAP!', villain: 'WHAM!', superPower: 'ZRAKK!', equipment: 'KLIK!', location: 'FWUMP!' } as Record<string, string>)[c.face(inst).type]
  if (mine && word) b.ghost(T.play, 760, <Sfx text={word} at={{ x: at.x + 34, y: at.y - 26 }} size={26} rb={-10} mystic out={460} />)
}

function buy(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  const slot = e.slot ?? c.lineUpBefore.indexOf(inst)
  const fromName = e.from === 'kick' || (slot < 0 && inst.startsWith('kick')) ? A.kick : slot >= 0 ? A.lineUp(slot) : null
  const from = (fromName ? c.prev.get(fromName) ?? c.now.get(fromName) : undefined) ?? c.prev.get(A.cover)
  if (!from) return 0
  const tray = e.by === c.me ? findPrefix(c.now, 'bought:') : null
  const toName = tray?.[0] ?? (c.now.has(A.justBought) ? A.justBought : A.seat(e.by))
  const to = tray?.[1] ?? c.now.get(toName) ?? seatOf(c, e.by)
  const row = from.w > 150 && from.h < 120
  const leave = to ? (toName.startsWith('seat:') ? small(to) : to) : undefined
  b.ghost(0, T.boughtAt + T.boughtOut + 40,
    <HeldCard card={c.face(inst)} variant={row ? 'row' : from.w > 150 ? 'tile' : 'mini'} buy={row || undefined} copy={fromName ? c.copies?.get(fromName) : undefined}
      box={from} leaveTo={leave} leaveAt={T.boughtAt} leaveDur={T.boughtOut}>
      <Stamp text="BOUGHT!" at={{ x: from.w / 2, y: from.h / 2 }} size={from.h < 70 ? 20 : 26} delay={T.stampAt} />
    </HeldCard>)
  b.ghost(160, 500, <Glint box={from} delay={0} />)
  if (c.night) {
    const star = c.now.get(A.burst) ?? c.prev.get(A.burst)
    if (star) b.ghost(100, 560, <Coins from={centre(star)} to={centre(from)} n={Math.max(1, Math.min(5, c.face(inst).cost || 1))} />)
    b.ghost(T.boughtAt, 700, <Sfx text="KA-CHING!" at={{ x: centre(from).x, y: from.y }} size={24} rb={-6} out={420} />)
  }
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
    b.ghost(460, 960, <Sfx text={c.night ? 'BLEGH!' : 'UGH'} at={{ x: p.x + 40, y: mid.y }} size={52} rb={6} />)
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

/** Justice League Dark: Seal (round 3 §5). The card lifts with the mystic edge (160), a sigil draws round it (+60,
 *  260), it folds into a glyph that turns on its flight to your medal or pill, or the Sealer's seat (+360, 400 In),
 *  and the impact: motes, SEALED! in mystic ink, the medal swells with two rings, +1 (+700). From the main deck or the
 *  top of a deck the card first rises to mid-screen and turns face up so every phone reads it. Several in one batch
 *  fly 80 apart and share one impact: "3 SEALED!", +3. */
function sealBeat(b: Beat, e: DcMotionEntry, k = 0, of = 1) {
  const c = b.c, inst = e.card!
  const slot = e.slot ?? c.lineUpBefore.indexOf(inst)
  const toName = e.by === c.me && c.now.has(A.scorePile) ? A.scorePile : A.seat(e.by)
  const to = c.now.get(toName) ?? seatOf(c, e.by)
  if (!to) return 0
  let from = c.prev.get(A.hand(inst)) ?? findPrefix(c.prev, 'table:' + inst + '@')?.[1] ?? (slot >= 0 ? c.prev.get(A.lineUp(slot)) : undefined)
  let t0 = k * 80
  if (!from && (e.from === 'mainDeck' || e.from === 'deck')) {
    // off a pile: the top card rises to mid-screen (360 Out), turns face up (140 + 160), holds, then Seals
    const pileName = e.from === 'mainDeck' ? A.mainDeck : A.deck
    const pile = c.now.get(pileName) ?? c.prev.get(pileName)
    const mid = screenMid(c, 132, 196)
    if (pile) {
      b.kick(t0, pileName, 'jolt', 260, 'snap')
      b.ghost(t0, 380, <FlyingCard from={boxAt(centre(pile), 16, 22)} to={mid} dur={360} lift={30} />)
      b.ghost(t0 + 360, 160, <RefillFlip box={mid} />)
      t0 += 800
    } else t0 += 0
    from = mid
    b.ghost(t0 - 300, 300, <HeldCard card={c.face(inst)} variant="tile" box={mid} />)
  }
  from ??= e.by !== c.me ? undefined : c.prev.get(A.cover) ?? screenMid(c, 132, 196)
  const f = from ? centre(from) : centre(seatOf(c, e.by) ?? to)
  const variant = from && from.w > 150 && from.h < 120 ? 'row' : from && from.w > 120 ? 'tile' : 'mini'
  if (from) {
    // the lift, with the mystic edge; it folds away into the glyph at +360
    b.ghost(t0, 400, <HeldCard card={c.face(inst)} variant={variant} box={from} leaveTo={boxAt(f, 12, 16)} leaveAt={300} leaveDur={100}>
      <div style={{ position: 'absolute', inset: -3, border: '3px solid ' + nightTone.mystic, borderRadius: 6, boxShadow: '0 0 16px rgba(143,211,208,.75)', pointerEvents: 'none' }} />
    </HeldCard>)
    b.ghost(t0 + 60, 520, <Sigil at={f} size={Math.min(220, Math.max(from.w, from.h) * 1.25)} />)
  }
  const m = centre(to)
  b.ghost(t0 + 360, 420, <GlyphFlight from={f} to={m} dur={400} />)
  const hit = t0 + 760
  if (k < of - 1) return hit
  // one impact for the batch
  b.kick(hit - 40, toName, 'pop', 360, 'snap', { '--kp': 1.3 })
  b.ghost(hit - 40, 520, <Motes at={m} n={12} spread={Math.max(40, to.w)} />)
  b.ghost(hit - 40, 360, <Ring at={m} size={to.w * 1.6} tone="mystic" dur={320} />)
  b.ghost(hit + 80, 400, <Ring at={m} size={to.w * 2.2} tone="mystic" dur={360} />)
  b.ghost(hit, 900, <Sfx text={of > 1 ? of + ' SEALED!' : 'SEALED!'} at={{ x: Math.max(80, Math.min((c.root?.offsetWidth ?? 375) - 80, m.x - 30)), y: to.y - 30 }} size={30} rb={-8} mystic out={560} />)
  b.ghost(hit + 40, 900, <FloatTag text={'+' + of} at={{ x: to.x + to.w, y: to.y + 6 }} />)
  return hit + 420
}

/** Justice League Dark: Surge (round 3 §5). On the rack: the main deck pile (on the LINE-UP line) jolts, SURGE! in
 *  mystic ink, the other tiles knock 35 apart (the grid re-flows round the new place: planBatch's FLIP), the top card
 *  flies from the pile into the new place turning (220 In) and flips face up (160). Off the rack (your table): a mystic
 *  beam from the circle's foot to TO THE RACK, which slams and takes its "+1 LINE-UP" badge. */
function surgeBeat(b: Beat, e: DcMotionEntry) {
  const c = b.c
  const row = e.slot !== undefined ? c.now.get(A.lineUp(e.slot)) : undefined
  if (!row) {
    const btn = c.now.get('toRack')
    const table = c.now.get('table')
    if (!btn) return 0
    const from = table ? { x: centre(table).x, y: table.y + table.h - 12 } : { x: centre(btn).x, y: btn.y - 120 }
    const end = { x: centre(btn).x, y: btn.y + 6 }
    b.ghost(0, 520, <ZipLine from={from} to={end} dur={420} width={5} tone={nightTone.mystic} />)
    b.ghost(380, 520, <Motes at={end} n={10} spread={34} />)
    b.kick(420, 'toRack', 'slam', 220, 'snap', { '--k': 1.12, '--ra': '0deg', '--rb': '0deg' })
    if (c.now.has('rackBadge')) b.kick(460, 'rackBadge', 'slam', 220, 'snap', { '--k': 1.8, '--ra': '-10deg', '--rb': '0deg' })
    b.ghost(420, 760, <Sfx text="SURGE!" at={{ x: end.x, y: btn.y - 34 }} size={28} rb={-6} mystic out={420} />)
    return 900
  }
  const pile = c.now.get(A.mainDeck)
  const slot = e.slot!
  if (pile) {
    b.kick(0, A.mainDeck, 'jolt', 260, 'snap')
    b.ghost(0, 760, <Sfx text="SURGE!" at={{ x: Math.max(70, pile.x - 50), y: pile.y + 4 }} size={28} rb={-8} mystic out={440} />)
  }
  // a shock runs down the Line-Up: the tiles that kept their place knock (the others re-flow)
  c.lineUpNow.forEach((x, i) => {
    if (i === slot || !x) return
    const a = c.prev.get(A.lineUp(i)), z = c.now.get(A.lineUp(i))
    if (a && z && Math.abs(a.x - z.x) < 2 && Math.abs(a.y - z.y) < 2 && Math.abs(a.h - z.h) < 2) b.kick(80 + 35 * i, A.lineUp(i), 'knock', 220, 'out', { '--kx': '4px' })
  })
  const from = pile ? boxAt(centre(pile), 16, 22) : { x: viewW() + 20, y: row.y, w: row.w, h: row.h }
  b.ghost(300, 240, <FlyingCard from={from} to={row} dur={220} lift={pile ? 40 : 0} r0={-120} ease="in" body={<CardBack style={{ width: '100%', height: '100%', borderRadius: 5 }} />} />)
  if (c.now.has('lineUpCount')) b.kick(560, 'lineUpCount', 'slam', 200, 'snap', { '--k': 1.5, '--ra': '-6deg', '--rb': '0deg' })
  // then it flips face up where it landed (planBatch leaves this place out of its refill)
  return refillFlip(b, [slot], 520)
}

/** Justice League Dark: a Weakness returned. The two discarded cards have flown to the discard pile (their own beats);
 *  the Weakness leaves the hand downward to its stack and RETURNED stamps where it was (README §5). */
function returnBeat(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  const from = c.prev.get(A.hand(inst))
  if (!from) return 0
  const btn = c.now.get('toRack')
  const away = btn ? boxAt({ x: centre(btn).x, y: btn.y + 10 }, 24, 32) : { x: from.x, y: from.y + viewH(), w: from.w, h: from.h }
  // a sickly green lift, then it crumbles down into TO THE RACK (760 In-out), shedding flakes
  b.ghost(0, 460, <HeldCard card={c.face(inst)} variant="tile" box={from}>
    <div style={{ position: 'absolute', inset: -3, border: '3px solid #a9d49c', borderRadius: 6, boxShadow: '0 0 16px rgba(169,212,156,.8)', pointerEvents: 'none' }} />
  </HeldCard>)
  b.ghost(440, 800, <FlyingCard card={c.face(inst)} variant="tile" from={from} to={away} mode="out" dur={760} lift={btn ? 60 : 0} r1={-30} />)
  b.ghost(440, 600, <Motes at={centre(from)} n={10} spread={50} tone="#a9d49c" />)
  b.ghost(500, 900, <Stamp text="RETURNED!" at={centre(from)} size={22} />)
  if (btn) b.kick(1200, 'toRack', 'slam', 220, 'snap', { '--k': 1.1, '--ra': '0deg', '--rb': '0deg' })
  return btn ? 1460 : 900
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
  // every target at once
  targets.forEach(id => {
    const dst = seatOf(c, id)
    if (!src || !dst) return
    b.ghost(0, 700, <ZipLine from={centre(src)} to={centre(dst)} delay={0} dur={T.zip} />)
    b.kick(T.zip, A.seat(id), 'knock', T.knock, 'out', { '--kx': (centre(dst).x > centre(src).x ? 6 : -6) + 'px' })
  })
  return T.zip + T.knock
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

/** Cards turned over from decks: one panel for each thing that turned them (X-Ray Vision's cards side by side), in
 *  the middle of every screen, then gone. */
function showBeat(b: Beat, events: DcMotionEntry[], e: DcMotionEntry, done: Set<number>) {
  if (done.has(e.n) || !e.card) return 0
  const c = b.c
  // this source's cards, up to a card shown by something else
  const rest = events.slice(events.indexOf(e))
  const stop = rest.findIndex(x => x.kind === 'show' && x.source !== e.source)
  const group = (stop < 0 ? rest : rest.slice(0, stop)).filter(x => x.kind === 'show')
  group.forEach(x => done.add(x.n))
  const title = e.source ? c.face(e.source).name : 'The top card'
  const cards = group.filter(x => x.card).map(x => ({
    card: c.face(x.card!), note: x.note,
    owner: x.by === c.me ? 'Your top card' : (c.nameOf?.(x.by) ?? 'Their') + '’s top card',
  }))
  const life = 2600 + 500 * (cards.length - 1)
  b.ghost(0, life, <ShowPanel title={title} cards={cards} life={life} />)
  return life
}

/** Atrocitus: your card flies from your hand under your hero (tuck), or from your hero onto your deck when he's
 *  defeated (untuck), with a tag saying so; another player's seat shows a tag. */
function tuck(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card, out = e.kind === 'untuck'
  if (e.by !== c.me || !inst) {
    const s = seatOf(c, e.by); if (!s) return 0
    b.ghost(0, 1000, <FloatTag text={out ? 'CARD BACK ON DECK' : 'CARD UNDER HERO'} at={top(s)} dark />)
    return 700
  }
  const hero = c.now.get('hero') ?? c.prev.get('hero')
  const from = out ? hero : c.prev.get(A.hand(inst)) ?? c.prev.get(A.yourHand)
  const to = out ? c.now.get(A.deck) ?? c.now.get(A.yourHand) : hero
  if (!from || !to) return 0
  const land = out ? boxAt(centre(to), 46, 64) : boxAt(centre(to), 34, 48)
  b.ghost(0, 760, <FlyingCard card={c.face(inst)} from={from} to={land} dur={520} lift={40} />)
  b.ghost(380, 1300, <BonusTag text={out ? 'BACK ON TOP OF YOUR DECK' : 'UNDER YOUR HERO · ATROCITUS'} at={{ x: Math.min(Math.max(centre(to).x, 130), (c.root?.offsetWidth ?? 375) - 130), y: to.y + to.h + 18 }} hold={900} />)
  b.kick(520, out ? A.deck : 'hero', 'pop', 220, 'snap', { '--kp': 1.15 })
  return 1300
}

function defeat(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  if (e.by !== c.me) {
    const s = seatOf(c, e.by)
    b.ghost(0, 1300, <Sfx text="KA-BOOM" at={centre(screenMid(c, 0, 0))} size={60} out={1000} />)
    if (s) b.ghost(0, 600, <Beacon at={centre(s)} size={s.h + 6} />)
    b.kick(300, A.superVillain, 'dots-in', 300)
    return 1300
  }
  const from = c.prev.get(A.superVillain) ?? c.now.get(A.superVillain) ?? c.prev.get(A.cover)
  if (!from) return 0
  const tray = findPrefix(c.now, 'bought:')
  const p = centre(from)
  b.lock = 1200
  b.ghost(0, T.defeatOut + 420, <HeldCard card={c.face(inst)} variant={from.w > 150 && from.h < 120 ? 'row' : 'tile'} box={from} leaveTo={tray?.[1]} leaveAt={T.defeatOut} leaveDur={360}>
    <Stamp text="DEFEATED!" at={{ x: from.w / 2, y: from.h / 2 }} size={from.h < 80 ? 20 : 30} rb={-8} />
  </HeldCard>)
  b.ghost(140, 300, <ZipLine from={{ x: from.x + 10, y: from.y + 8 }} to={{ x: from.x + from.w - 14, y: from.y + from.h - 6 }} dur={260} width={3} tone={'#ffffff'} />)
  b.ghost(140, 520, <Ring at={p} size={from.w * 1.4} />)
  b.ghost(200, 1300, <Sfx text="KA-BOOM" at={centre(screenMid(c, 0, 0))} size={64} out={900} />)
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
  const was = c.night && c.turnBefore && c.turnBefore !== e.by ? seatOf(c, c.turnBefore) : undefined
  if (s && was) {
    b.ghost(0, 560, <Comet from={centre(was)} to={centre(s)} dur={420} />)
    b.kick(420, A.seat(e.by), 'slam', 220, 'snap', { '--k': 1.3, '--ra': '-4deg', '--rb': '0deg' })
  }
  if (c.night && e.by === c.me) for (let i = 0; i < 8; i++) if (c.now.has('node:' + i)) b.kick(200 + 40 * i, 'node:' + i, 'pop', 220, 'snap', { '--kp': 2 })
  if (s) b.ghost(was ? 420 : 0, 1300, <Beacon at={centre(s)} size={s.h + 8} delay={e.by === c.me ? 200 : 0} />)
  if (e.by !== c.me) return 600
  // Only cards not already in the hand: the engine draws your next hand at the end of your own turn, and that deal
  // has played then (the change between two screens); dealing the whole hand again here played it twice.
  return dealIn(b, c.handNow.filter(k => !c.handBefore.includes(k)), T.dealAt, dealt)
}

/** Cards drawn mid-turn. What made the draw says so first: a Location's chip pops and "THE WATCHTOWER · DRAW 1" slams
 *  in under it; a card or a hero gets its tag beside the played cards ("KID FLASH · DRAW 1", "CYBORG · DRAW 1"). Then
 *  this draw's cards (only its own: each draw has its entry) are dealt in, face down and turned over. */
function drawBeat(b: Beat, e: DcMotionEntry, dealt: Set<string>) {
  const c = b.c
  const fresh = c.handNow.filter(k => !c.handBefore.includes(k) && !dealt.has(k)).slice(0, Math.max(1, e.count ?? 1))
  let t0 = 0
  const src = e.source
  if (src && e.by === c.me) {
    const id = src.split('#')[0]
    const isHero = !src.includes('#') && src === c.heroOf?.(e.by)
    const name = (isHero ? c.heroName?.(e.by) ?? id : c.face(src).name).toUpperCase()
    const text = name + ' · DRAW ' + (e.count ?? 1)
    const chip = c.now.get('locpill:' + id)
    if (chip && !isHero) {
      b.kick(0, 'locpill:' + id, 'pop', 240, 'snap', { '--kp': 1.15 })
      b.ghost(80, 900, <BonusTag text={text} at={{ x: centre(chip).x, y: chip.y + chip.h + 16 }} hold={420} size={14} />)
    } else {
      const at = besideTable(c)
      if (at) b.ghost(0, 900, <BonusTag text={text} at={{ x: at.x, y: at.y + 28 }} hold={420} size={14} />)
    }
    t0 = 360
  }
  return dealIn(b, fresh, t0, dealt)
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
    // A card back flies from the deck to where the card will sit, turns away, and the card turns in: drawn.
    b.hide(name)
    b.ghost(t, T.deal + 20, <FlyingCard from={from} to={to} dur={T.deal} lift={70} r0={24} />)
    b.ghost(t + T.deal, T.flip + 20, <RefillFlip box={to} />)
    b.at(t + T.deal + T.flip, () => { release(c.root, name); kick(c.root, name, 'flip-b', T.flip + 40, 0, 'out') })
    b.ghost(t + T.deal + T.flip * 2 + 40, 460, <Glint box={to} />)
  }
  return i ? t0 + T.dealStep * (i - 1) + T.deal + T.flip * 2 + 260 : 0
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
export function refillFlip(b: Beat, slots: number[], slid?: number) {
  // slid: Surge's back already slid in (taking this long), so no back flies from the main deck
  const c = b.c
  const deck = slid === undefined ? c.now.get(A.mainDeck) : undefined
  const arrive = slid ?? T.refillFly
  slots.forEach((s, k) => {
    const name = A.lineUp(s), box = c.now.get(name)
    if (!box) return
    const t = T.refillStep * k
    const back = { ...box }
    b.hide(name)
    if (deck) b.ghost(t, T.refillFly, <FlyingCard from={boxAt(centre(deck), 30, 44)} to={back} dur={T.refillFly} lift={30} />)
    b.ghost(t + arrive, T.flip + 20, <RefillFlip box={back} />)
    b.at(t + arrive + T.flip, () => { release(c.root, name); kick(c.root, name, 'flip-b', T.flip + 20, 0, 'out') })
    b.ghost(t + arrive + T.flip * 2, 460, <Glint box={box} />)
  })
  return slots.length ? T.refillStep * (slots.length - 1) + arrive + T.flip * 2 + 420 : 0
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
  // Every hero disc in the strip flips over, one after another: a copy of its old face (face up for a freeze, the back
  // for a thaw) turns away, then the real disc turns in showing its new side.
  let k = 0
  c.seats.forEach(id => {
    const name = 'disc:' + id, disc = c.now.get(name)
    if (!disc) return
    const t = (thaw ? 120 : 260) + 130 * k++
    b.hide(name)
    // the old face stands in from the moment the disc is hidden, and turns away at t into the beat
    b.ghostNow(t + 200, <DiscFlip box={disc} hero={c.heroOf?.(id)} faceDown={thaw} delay={b.t0 + t} />)
    b.at(t + 170, () => { release(c.root, name); kick(c.root, name, 'flip-b', 200, 0, 'out') })
    if (thaw) b.ghost(t + 360, 460, <Glint box={disc} round={disc.w} />)
    else b.kick(t + 420, name, 'shiver', 400, 'linear')
  })
  if (thaw) { const m = c.now.get(A.seat(c.me)); if (m) b.ghost(120, 1100, <Sfx text="THAWED!" at={{ x: centre(m).x + 30, y: m.y + m.h + 26 }} size={30} rb={4} />) }
  if (!thaw) { b.kick(0, 'frost', 'dots-in', 500); const m = c.now.get(A.seat(c.me)); if (m) b.ghost(200, 1000, <Sfx text="FROZEN!" at={{ x: centre(m).x + 30, y: m.y + m.h + 26 }} size={30} rb={-4} />) }
  return (thaw ? 120 : 260) + 130 * c.seats.length + 900
}

/** Justice League Dark: END TURN (round 3 §5): TURN OVER stamps over the bar, FWOOSH! as your played cards go. */
function turnOver(b: Beat) {
  const c = b.c
  const W = c.root?.offsetWidth ?? 375, H = c.root?.offsetHeight ?? 812
  b.ghost(0, 760, <Stamp text="TURN OVER" at={{ x: W / 2, y: H - 70 }} size={26} rb={-6} />)
  const table = c.prev.get('table') ?? c.now.get('table')
  if (table) b.ghost(500, 900, <Sfx text="FWOOSH!" at={{ x: centre(table).x, y: table.y + 40 }} size={36} rb={-8} mystic out={500} />)
}

/** Justice League Dark's Line-Up grid re-flowing (round 3 §5, FLIP): when the rows change (a Surge, the refill), each
 *  tile glides from its old box to its new one, 250 Out. */
function regrid(b: Beat) {
  const c = b.c
  if (!c.night || c.lineUpBefore.length === c.lineUpNow.length) return
  c.lineUpNow.forEach((_, i) => {
    const a = c.prev.get(A.lineUp(i)), z = c.now.get(A.lineUp(i))
    if (!a || !z || (Math.abs(a.x - z.x) < 2 && Math.abs(a.y - z.y) < 2 && Math.abs(a.h - z.h) < 2)) return
    b.kick(0, A.lineUp(i), 'reflow', 250, 'out', { '--dx': (a.x - z.x) + 'px', '--dy': (a.y - z.y) + 'px', '--sx': (a.w / z.w).toFixed(3), '--sy': (a.h / z.h).toFixed(3) })
  })
}

/** Your hand closing up when a card leaves it: each tile that moved slides from its old place. */
function reflow(b: Beat) {
  const c = b.c
  for (const key of c.handNow) {
    const a = c.prev.get(A.hand(key)), z = c.now.get(A.hand(key))
    if (!a || !z || (Math.abs(a.x - z.x) < 2 && Math.abs(a.y - z.y) < 2 && Math.abs(a.h - z.h) < 2)) continue
    b.kick(80, A.hand(key), 'reflow', T.reflow, 'out', { '--dx': (a.x - z.x) + 'px', '--dy': (a.y - z.y) + 'px', '--sx': (a.w / z.w).toFixed(3), '--sy': (a.h / z.h).toFixed(3) })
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
  const beats: Plan['beats'] = []
  let cursor = 0, end = 0, lockUntil = 0
  // every player's answer to one attack (BLOCKED! / OOF) plays at the same moment, not one after another
  let answersAt = -1
  const shownN = new Set<number>()   // show entries already in a panel
  const dealt = new Set<string>()
  let refilled = false, swept = false
  events = [...events].sort((a, b) => a.n - b.n)
  for (const e of events) {
    const big = BIG.has(e.kind)
    const answer = e.kind === 'hit' || e.kind === 'defend'
    const start = answer && answersAt >= 0 ? answersAt : big ? end : cursor
    if (answer && answersAt < 0) answersAt = start
    if (big || e.kind === 'turn') answersAt = -1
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
      case 'cleanup': len = sweepToDiscard(b, e.by); swept = true; if (c.night && e.by === c.me) turnOver(b); break
      case 'refill': len = refillFlip(b, e.slots ?? gapsFilled(c)); refilled = true; break
      case 'shuffle': len = shuffle(b, e); break
      case 'draw': len = drawBeat(b, e, dealt); break
      case 'freeze': case 'thaw': len = freeze(b, e.kind === 'thaw'); break
      case 'tuck': case 'untuck': len = tuck(b, e); break
      case 'show': len = showBeat(b, events, e, shownN); break
      case 'discard': case 'topdeck': len = leaveHand(b, e); break
      case 'seal': { const all = events.filter(x => x.kind === 'seal' && x.by === e.by); len = sealBeat(b, e, all.indexOf(e), all.length); break }
      case 'surge': len = surgeBeat(b, e); break
      case 'return': len = returnBeat(b, e); break
      default: len = 0
    }
    beats.push({ n: e.n, kind: e.kind, by: e.by, ...(e.card ? { card: e.card } : {}), at: start, len })
    steps.push(...b.steps)
    if (b.lock) lockUntil = Math.max(lockUntil, start + b.lock)
    end = Math.max(end, start + len)
    // a draw waits for the play that caused it to land (Kid Flash's card, then its draw); other small beats overlap
    const next = events[events.indexOf(e) + 1]
    const step = next?.kind === 'draw' && e.kind === 'play' ? T.play : T.stagger * 2
    cursor = big ? start + len : start + (len ? Math.min(len, step) : 0)
  }
  // An undo puts cards back where they were: they reappear, they aren't dealt or refilled in.
  if (events.some(e => e.kind === 'undo')) { c.handNow.forEach(k => dealt.add(k)); refilled = true }
  // Changes the log didn't name (an engine that doesn't write draw / refill / cleanup yet).
  const b = new Beat(c, events.length ? cursor : 0)
  const len0 = !swept && c.turnBefore && events.some(e => e.kind === 'turn') ? sweepToDiscard(b, c.turnBefore) : 0
  const len1 = dealIn(b, c.handNow.filter(k => !c.handBefore.includes(k) && !dealt.has(k)), len0 ? T.dealAt : 0, dealt)
  // a slot a Surge filled has had its own slide and flip
  const surged = new Set(events.filter(e => e.kind === 'surge' && e.slot !== undefined).map(e => e.slot!))
  const len2 = refilled ? 0 : refillFlip(b, gapsFilled(c).filter(i => !surged.has(i)))
  reflow(b)
  regrid(b)
  steps.push(...b.steps)
  end = Math.max(end, b.t0 + Math.max(len0, len1, len2, b.end))
  if (len0 || len1 || len2) beats.push({ n: 0, kind: '(unlogged: ' + [len0 && 'sweep', len1 && 'deal', len2 && 'refill'].filter(Boolean).join(', ') + ')', by: '', at: b.t0, len: Math.max(len0, len1, len2) })
  return { steps, total: ms(end + 60), lockUntil: ms(lockUntil), beats }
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
