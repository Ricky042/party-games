// What each event looks like: turns a batch of new log entries (plus the change between two screens) into timed
// steps. No rules: it only reads which card went where, from the log entry and from where things were drawn before
// and after (two snapshots of data-dc anchors). Times are at 1× (timing.ts stretches them).
import React from 'react'
import type { CardFaceData } from '../types'
import type { DcMotionEntry } from './logKinds'
import type { Box, Snapshot } from './anchors'
import { A, centre, findEl, findPrefix, hold, kick, kickEl, measure, release, stillCopy } from './anchors'
import { powerGate, sealGate } from './powerGate'
import type { Step } from './sequencer'
import { Beacon, Bolt, BonusTag, CardBack, Coins, Comet, Copy, Cracks, Shatter, DiscFlip, FloatTag, FlyingCard, Glint, GlyphFlight, HeldCard, LineBurst, MillCard, Motes, PillBody, RaysBurst, RefillFlip, RewardRead, Ring, ScreenCopy, Sfx, Sigil, Stamp, TurnBackCard, Streak, TornCard, TravelTag, TurnBanner, Veil, WhiteFlash, ZipLine, boxAt } from './pieces'
import { color as tokenColor, dcWord, night as nightTone } from '../tokens'
import { whenDiscarded } from '../BnViews'
import { T, ms } from './timing'
import { viewH, viewW } from '../../../design/simulate'
import { wlCommander } from '../../../data/dcWolCards'
import type { CueOpts } from '../../../audio/types'
import { commanderCue, defeatCue, ringCue, villainCue } from '../../../audio/derive/dcCues'
import { wordCue, wordOpts } from '../../../audio/derive/dcWords'

export interface PlanCtx {
  root: HTMLElement | null
  /** filled in as cards are dealt into your hand: when each turns face up, into the batch (Play All plays it then) */
  dealtAt?: Map<string, number>
  /** Play All's batch: cards drawn on the way are dealt in faster (QUICK_DEAL), so the hand doesn't stand still */
  quick?: boolean
  /** anchors as drawn before this commit, and now */
  prev: Snapshot
  now: Snapshot
  /** War of Light Balanced: the anchors the last time your Battery was on screen (a choice page covers it) */
  battery?: Snapshot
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
  /** Blackest Night: whose Crypt a card is in, if it's in one (a card played from a Crypt goes back there) */
  cryptOf?: (inst: string) => string | undefined
  /** play a sound cue (useDcMotion: through the gate, quieter off your turn); absent in tests and for the close-a-card beat */
  sfx?: (name: string, o?: CueOpts) => void
  /** Play All: this quick batch is the round's first card (only that one's card flies with a sound) */
  firstQuick?: boolean
}
export interface Plan {
  steps: Step[]; total: number; lockUntil: number
  /** for the debug log: each event, when its beat starts and how long it runs (0 = nothing to show) */
  beats: { n: number; kind: string; by: string; card?: string; at: number; len: number }[]
  /** every sound the batch plays, when (ms, as stepped) and with what: for tests */
  cues: { at: number; cue: string; pitch?: number }[]
}

const BIG = new Set(['attack', 'defeat', 'reveal'])

class Beat {
  steps: Step[] = []
  cues: Plan['cues'] = []
  end = 0
  lock = 0
  /** Cues this beat leaves out (a score that owns the moment hushes the comic word that would play over it). */
  private hushed = new Set<string>()
  constructor(public c: PlanCtx, public t0: number) {}
  hush(...names: string[]) { names.forEach(n => this.hushed.add(n)) }
  at(t: number, run: () => void) { this.steps.push({ at: ms(this.t0 + t), run }); this.end = Math.max(this.end, t) }
  /** A sound at t into the beat, with the visual it goes with. A skip drops it. */
  sfx(t: number, name: string, o?: CueOpts) {
    if (this.hushed.has(name)) return
    const at = ms(this.t0 + t)
    this.cues.push({ at, cue: name, ...(o?.pitch !== undefined ? { pitch: o.pitch } : {}) })
    this.steps.push({ at, sfx: true, run: () => this.c.sfx?.(name, o) })
  }
  /** A ghost on screen from t for `life` ms. Given a function, the ghost is drawn when it starts (from where things
   *  are then, not where they were when the beat was planned). */
  ghost(t: number, life: number, node: React.ReactNode | (() => React.ReactNode)) {
    let id = -1
    // a comic word on a ghost has its sound with it (a lazy ghost can't be read: it gets its own b.sfx)
    if (React.isValidElement(node) && WORD_PIECES.has(node.type)) {
      const p = node.props as { text?: unknown; delay?: unknown }
      const w = typeof p.text === 'string' ? wordCue(p.text) : null
      if (w) this.sfx(t + (typeof p.delay === 'number' ? p.delay : 0), w, wordOpts(p.text as string))
    }
    this.at(t, () => { id = this.c.ghosts.add(typeof node === 'function' ? node() : node) })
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

const WORD_PIECES = new Set<unknown>([Sfx, Stamp, FloatTag, TravelTag, BonusTag])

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
  if (!c.quick || c.firstQuick) b.sfx(0, 'cardFly')
  b.sfx(T.play, 'location')
  b.ghost(0, settleAt + 40, <FlyingCard card={card} from={from} to={hover} dur={T.play} lift={60} />)
  b.ghost(T.play, 520, <BonusTag text="LOCATION · STAYS ALL GAME" at={{ x: centre(hover).x, y: hover.y - 18 }} hold={300} />)
  b.ghost(settleAt, settle + 20, <FlyingCard body={<PillBody card={card} />} from={boxAt(centre(hover), chip.w, chip.h)} to={chip} dur={settle} ease="in" lift={30} />)
  b.ghost(settleAt + settle, 460, <Glint box={chip} round={chip.h / 2} />)
  // the chip row just opened: the table slides down from where it was
  const was = c.prev.get('table'), is = c.now.get('table')
  if (was && is && Math.abs(was.y - is.y) > 2) b.kick(0, 'table', 'reflow', 280, 'out', { '--dx': '0px', '--dy': (was.y - is.y) + 'px', '--sx': 1, '--sy': (was.h / is.h).toFixed(3) })
  return settleAt + settle + 460
}

function play(b: Beat, e: DcMotionEntry, risen?: { at: Box; hold: number }) {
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
  const from = risen?.at ?? c.prev.get(A.hand(inst)) ?? c.prev.get(A.cover) ?? (e.by !== c.me ? seatOf(c, e.by) : undefined)
  const r1 = rotOf(findEl(c.root, name ?? ''))
  // Blackest Night: a risen card destroyed in the same move has a dashed place on the table by now; it sits there,
  // in full, until it goes to the Crypt
  if (risen?.hold) b.ghost(T.play, risen.hold, <HeldCard card={c.face(inst)} box={to} />)
  const target = name ?? A.location(inst.split('#')[0])
  if (c.night && e.by !== c.me && name && c.now.has('ribbon')) return theirPlay(b, e, name, to)
  // the card's own sound when it lands, by what it is (it is face up for everyone by now); on your own Night phone the word says it
  const typed = ({ hero: 'zap', villain: 'wham', superPower: 'zrakk', equipment: 'klik', location: 'fwump' } as Record<string, string>)[c.face(inst).type]
  if (!(c.night && e.by === c.me && typed)) b.sfx(T.play, typed ?? 'cardLand')
  if (from && (!c.quick || c.firstQuick)) b.sfx(0, 'cardFly')
  if (from) {
    b.holdUntil(T.play, target, () => { const el = findEl(c.root, target); kickEl(el?.firstElementChild as HTMLElement, 'squash', T.land, 0, 'snap') })
    b.ghost(0, T.play, <FlyingCard card={c.face(inst)} from={from} to={to} dur={T.play} lift={60} r0={r1 * 3} r1={r1}>
      {c.night ? <div style={{ position: 'absolute', inset: -3, border: '3px solid ' + '#f4cd4b', borderRadius: 6, boxShadow: '0 0 14px rgba(244,205,75,.75)', pointerEvents: 'none' }} /> : null}
    </FlyingCard>)
    if (c.night) { const f0 = centre(from), t0 = centre(to); b.ghost(T.play * 0.45, 520, <Motes at={{ x: (f0.x + t0.x) / 2, y: (f0.y + t0.y) / 2 - 30 }} n={8} spread={36} tone="#f4cd4b" />) }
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
    b.sfx(T.play + T.travel, 'powerLand', { pitch: Math.min(e.power ?? own, 8) })
    b.ghost(T.play, T.travel + 200, <TravelTag text={'+' + own + ' ' + dcWord('POWER')} from={centre(to)} to={centre(burst)} dur={T.travel} />)
    b.kick(T.play + T.travel, A.burst, 'pop', 220, 'snap', { '--kp': 1.18 })
    if (c.night) {
      b.ghost(T.play + T.travel, 520, <LineBurst at={centre(burst)} n={12} r0={30} r1={90} />)
    }
  }
  if (c.night && e.by === c.me && inst.startsWith('mysticRitual')) ritualAnswers(b)
  if (burst && e.bonus) {
    // The hero's ability: a gold tag beside the played cards, a beat after the card's own Power, then to the count.
    const at = besideTable(c) ?? centre(to)
    const label = '+' + e.bonus + ' ' + (c.heroName?.(e.by) ?? 'HERO').toUpperCase()
    const t0 = T.play + 140, hold = 360
    b.powerUntil(t0 + hold + T.travel, e.bonus)
    b.sfx(t0 + hold + T.travel, 'bonus')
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

/** Mystic Ritual played: the circle answers. Both rings flare mystic and turn 30° (600 Out), the nodes ignite round
 *  the ring 30 apart, OMMMM… (round 3 §5, MYSTIC RITUAL · PLAYED). */
function ritualAnswers(b: Beat) {
  const c = b.c
  const table = c.now.get('table')
  if (!table) return
  const m = centre(table)
  b.ghost(560, 700, <Sigil at={m} size={Math.min(table.h, table.w) * 0.95} life={640} />)
  b.ghost(560, 520, <Ring at={m} size={Math.min(table.h, table.w) * 1.05} tone="mystic" dur={500} />)
  for (let i = 0; i < 8; i++) if (c.now.has('node:' + i)) b.kick(560 + 30 * i, 'node:' + i, 'pop', 240, 'snap', { '--kp': 2.4 })
  b.ghost(600, 900, <Sfx text="OMMMM…" at={{ x: m.x, y: table.y + 26 }} size={30} rb={-4} mystic out={560} />)
}

/** Watching (round 3 §5, THEIR PLAY · ONTO THE RIBBON): the card leaves their seat pill and swells to the middle of
 *  your screen to be read (320 Out) with a gold ring and its SFX, then shrinks into the gold frame at the end of the
 *  ribbon (300 In) and slams. Drawn throughout as the ribbon draws it (the mini face, its picture on top). */
function theirPlay(b: Beat, e: DcMotionEntry, name: string, to: Box) {
  const c = b.c, inst = e.card!
  const seat = seatOf(c, e.by)
  const mid = screenMid(c, 150, 222)
  const card = c.face(inst)
  b.holdUntil(1000, name, () => { const el = findEl(c.root, name); kickEl(el?.firstElementChild as HTMLElement, 'squash', T.land, 0, 'snap') })
  if (!c.quick || c.firstQuick) b.sfx(0, 'cardFly')
  b.ghost(0, 340, <FlyingCard card={card} variant="mini" from={seat ? small(seat) : boxAt(centre(mid), 20, 30)} to={mid} dur={320} lift={20} />)
  b.ghost(320, 400, <HeldCard card={card} variant="mini" box={mid}>
    <div style={{ position: 'absolute', inset: -3, border: '3px solid #f4cd4b', borderRadius: 6, boxShadow: '0 0 0 3px #000', pointerEvents: 'none' }} />
  </HeldCard>)
  const word = ({ hero: 'ZAP!', villain: 'WHAM!', superPower: 'ZRAKK!', equipment: 'KLIK!', location: 'FWUMP!' } as Record<string, string>)[card.type]
  if (word) b.ghost(360, 700, <Sfx text={word} at={{ x: mid.x + mid.w - 10, y: mid.y + 10 }} size={30} rb={-10} mystic out={400} />)
  b.ghost(700, 320, <FlyingCard card={card} variant="mini" from={mid} to={to} dur={300} lift={0} ease="in" />)
  return 1100
}

function buy(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  const slot = e.slot ?? c.lineUpBefore.indexOf(inst)
  const fromName = e.from === 'kick' || (slot < 0 && inst.startsWith('kick')) ? A.kick : slot >= 0 ? A.lineUp(slot) : null
  const from = (fromName ? c.prev.get(fromName) ?? c.now.get(fromName) : undefined) ?? c.prev.get(A.cover)
  if (!from) return 0
  const tray = e.by === c.me ? findPrefix(c.now, 'bought:') : null
  if (c.night && e.by === c.me && !tray && c.now.has(A.yourHand)) return buyIntoHand(b, e, from, fromName)
  const toName = tray?.[0] ?? (c.now.has(A.justBought) ? A.justBought : A.seat(e.by))
  const to = tray?.[1] ?? c.now.get(toName) ?? seatOf(c, e.by)
  const row = from.w > 150 && from.h < 120
  const leave = to ? (toName.startsWith('seat:') ? small(to) : to) : undefined
  // someone else's buy from a Line-Up row (watching): the row says BOUGHT! where it is, then the card itself flies to
  // them. The row squeezed into their seat or the ribbon's BOUGHT card flew sideways, flattened.
  if (row && e.by !== c.me && leave) {
    const w = Math.round(from.h * 0.74)
    const card = { x: from.x + from.w / 2 - w / 2, y: from.y, w, h: from.h }
    b.ghost(0, T.boughtAt + 40,
      <HeldCard card={c.face(inst)} variant="row" copy={fromName ? c.copies?.get(fromName) : undefined} box={from}>
        <Stamp text="BOUGHT!" at={{ x: from.w / 2, y: from.h / 2 }} size={from.h < 70 ? 20 : 26} delay={T.stampAt} />
      </HeldCard>)
    b.ghost(T.boughtAt, T.boughtOut + 40, <FlyingCard card={c.face(inst)} from={card} to={leave} mode="out" dur={T.boughtOut} />)
  } else b.ghost(0, T.boughtAt + T.boughtOut + 40,
    <HeldCard card={c.face(inst)} variant={row ? 'row' : from.w > 150 ? 'tile' : 'mini'} buy={row || undefined} copy={fromName ? c.copies?.get(fromName) : undefined}
      box={from} leaveTo={leave} leaveAt={T.boughtAt} leaveDur={T.boughtOut}>
      <Stamp text="BOUGHT!" at={{ x: from.w / 2, y: from.h / 2 }} size={from.h < 70 ? 20 : 26} delay={T.stampAt} />
    </HeldCard>)
  b.sfx(T.stampAt, 'stamp')
  if (!c.night) b.sfx(100, 'kaChing')
  b.ghost(160, 500, <Glint box={from} delay={0} />)
  if (c.night) {
    const star = c.now.get(A.burst) ?? c.prev.get(A.burst)
    if (star) b.ghost(100, 560, <Coins from={centre(star)} to={centre(from)} n={Math.max(1, Math.min(5, c.face(inst).cost || 1))} />)
    b.ghost(T.boughtAt, 700, <Sfx text="KA-CHING!" at={{ x: centre(from).x, y: from.y }} size={24} rb={-6} out={420} />)
  }
  if (to && (tray || toName === A.justBought)) b.holdUntil(T.boughtAt + T.boughtOut, toName, () => kick(c.root, toName, 'slam', 180, 0, 'snap', { '--k': 0.6, '--ra': '0deg' }))
  if (c.night && e.by !== c.me && toName.startsWith('seat:')) b.kick(T.boughtAt + T.boughtOut, toName, 'knock', 300, 'out', { '--kx': '5px' })
  if (slot >= 0 && !c.lineUpNow[slot]) b.holdUntil(T.boughtAt + 80, A.lineUp(slot), () => kick(c.root, A.lineUp(slot), 'dots-in', 260))
  return T.boughtAt + T.boughtOut + 80
}

/** Justice League Dark, your buy on the rack (round 3 §5, BUY FROM THE LINE-UP / MYSTIC RITUAL · BOUGHT): it lifts
 *  with a gold edge, coins drain from the star into it, KA-CHING!, it folds and arcs down into ← Hand with half a turn,
 *  which slams with +1 DISCARD; the place turns dashed. A Ritual first draws a sigil and says WHOOM!. */
function buyIntoHand(b: Beat, e: DcMotionEntry, from: Box, fromName: string | null) {
  const c = b.c, inst = e.card!
  const hand = c.now.get(A.yourHand)!
  const ritual = inst.startsWith('mysticRitual')
  const star = c.now.get(A.burst) ?? c.prev.get(A.burst)
  const card = c.face(inst)
  const p = centre(from)
  b.ghost(0, 820, <HeldCard card={card} variant={from.w > 120 ? 'tile' : 'mini'} copy={fromName ? c.copies?.get(fromName) : undefined} box={from} leaveTo={small(hand)} leaveAt={420} leaveDur={380} spin={-180}>
    <div style={{ position: 'absolute', inset: -3, border: '3px solid #f4cd4b', borderRadius: 6, boxShadow: '0 0 14px rgba(244,205,75,.75)', pointerEvents: 'none' }} />
  </HeldCard>)
  if (star) b.ghost(100, 560, <Coins from={centre(star)} to={p} n={Math.max(1, Math.min(5, card.cost || 1))} />)
  if (ritual) {
    b.ghost(0, 420, <Sigil at={p} size={Math.max(from.w, from.h) * 1.4} life={400} />)
    b.ghost(420, 760, <Sfx text="WHOOM!" at={{ x: p.x, y: from.y - 6 }} size={28} rb={-6} mystic out={420} />)
    b.ghost(420, 480, <Ring at={p} size={from.w * 1.5} tone="mystic" dur={440} />)
  } else b.ghost(420, 760, <Sfx text="KA-CHING!" at={{ x: p.x, y: from.y - 6 }} size={26} rb={-6} out={420} />)
  b.kick(800, A.yourHand, 'slam', 220, 'snap', { '--k': 1.18, '--ra': '0deg', '--rb': '0deg' })
  b.ghost(820, 900, <FloatTag text="+1 DISCARD" at={{ x: centre(hand).x, y: hand.y }} dark />)
  const slot = e.slot ?? c.lineUpBefore.indexOf(inst)
  if (slot >= 0 && !c.lineUpNow[slot]) b.holdUntil(800, A.lineUp(slot), () => kick(c.root, A.lineUp(slot), 'dots-in', 260))
  if (ritual && c.now.has(A.kick)) b.kick(800, A.kick, 'pop', 220, 'snap')
  return 1200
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
    if (c.night) b.ghost(400, 700, <Motes at={{ x: p.x, y: mid.y + mid.h - 16 }} n={12} spread={70} tone="#7fbf6a" dur={620} />)
    b.ghost(520, 900, <FloatTag text={c.night ? "−2 VP" : "−1 VP"} at={{ x: p.x - 40, y: mid.y + 20 }} dark />)
    b.kick(1520, mine && c.now.has(A.discard) ? A.discard : A.seat(e.by), 'pop', 220, 'snap')
    return 1560
  }
  // A card gained some other way (an effect, the Riddler): from where it was, or dropped in from above.
  b.sfx(0, 'cardFly')
  const slot = e.slot ?? c.lineUpBefore.indexOf(inst)
  const was = (slot >= 0 ? c.prev.get(A.lineUp(slot)) : undefined) ?? (e.from === 'mainDeck' ? c.now.get(A.mainDeck) : undefined) ?? { ...small(to), y: -80 }
  // from a Line-Up row: an upright card from its middle, as a watched buy flies (the row itself flew, sideways)
  const row = was.w > 150 && was.h < 120
  const from = row ? { x: was.x + was.w / 2 - Math.round(was.h * 0.74) / 2, y: was.y, w: Math.round(was.h * 0.74), h: was.h } : was
  b.ghost(0, 520, <FlyingCard card={card} from={from} to={small(to)} mode="out" dur={480} />)
  if (c.isWeakness(inst)) { const s = seatOf(c, e.by); if (s) { b.kick(460, A.seat(e.by), 'knock', T.knock, 'out', { '--kx': '6px' }); b.ghost(460, 900, <FloatTag text={c.night ? "−2 VP" : "−1 VP"} at={top(s)} dark />) } }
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
  // Sealed from play in the same move as its play (a Revert): from where it lands on the circle, once it has landed, not
  // from the card you opened to play it
  const landing = e.from === 'played' && !findPrefix(c.prev, 'table:' + inst + '@') ? findPrefix(c.now, 'table:' + inst + '@')?.[1] : undefined
  let from = landing ?? c.prev.get(A.hand(inst)) ?? findPrefix(c.prev, 'table:' + inst + '@')?.[1] ?? (slot >= 0 ? c.prev.get(A.lineUp(slot)) : undefined)
  // from the Line-Up: the small tile itself lifts and flies, as it was drawn when you pressed SEAL
  const tile = slot >= 0 ? c.copies?.get(A.lineUp(slot)) : undefined
  // your score pile counts it, and SEALED shows, once it has landed
  const mine = e.by === c.me
  if (mine && k === 0) b.steps.push({ at: 0, now: true, run: () => sealGate.hold(of) })
  if (c.night && !mine && c.now.has('ribbon')) return theirSeal(b, e, slot, to, toName, k, of)
  let t0 = k * 80 + (landing ? T.play : 0)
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
    b.ghost(t0 - 300, 700, <Sigil at={centre(mid)} size={Math.max(mid.w, mid.h) * 1.25} life={680} z={1} />)
    b.ghost(t0 - 300, 300, <HeldCard card={c.face(inst)} variant="tile" box={mid} />)
  }
  from ??= e.by !== c.me ? undefined : c.prev.get(A.cover) ?? screenMid(c, 132, 196)
  const f = from ? centre(from) : centre(seatOf(c, e.by) ?? to)
  const variant = from && from.w > 150 && from.h < 120 ? 'row' : from && from.w > 120 ? 'tile' : 'mini'
  if (from) {
    // the lift, with the mystic edge; it folds away into the glyph at +360
    b.ghost(t0, 360, <HeldCard card={c.face(inst)} variant={variant} copy={tile} box={from}>
      <div style={{ position: 'absolute', inset: -3, border: '3px solid ' + nightTone.mystic, borderRadius: 6, boxShadow: '0 0 16px rgba(143,211,208,.75)', pointerEvents: 'none' }} />
    </HeldCard>)
    // the magic circle behind the card, appearing with it (unless it already came with the card off a pile)
    if (!(e.from === 'mainDeck' || e.from === 'deck') || c.prev.get(A.hand(inst))) b.ghost(t0, 880, <Sigil at={f} size={Math.min(240, Math.max(from.w, from.h) * 1.35)} life={860} z={1} />)
  }
  const m = centre(to)
  const dest = to
  const table = c.now.get('table')
  const fuse = c.night && of > 1
  const core = table ? centre(table) : centre(screenMid(c, 0, 0))
  // the card folds smaller and turns as it flies (as design draws it), into the medal, or into the fusion's core
  if (from) b.ghost(t0 + 360, 440, <FlyingCard card={c.face(inst)} variant={variant} body={tile ? <Copy el={tile} /> : undefined} from={from} to={boxAt(fuse ? core : m, 18, 24)} mode="out" dur={fuse ? 380 : 400} lift={50} r0={-28} ease="in" />)
  else b.ghost(t0 + 360, 420, <GlyphFlight from={f} to={fuse ? core : m} dur={fuse ? 380 : 400} />)
  if (fuse) {
    if (k < of - 1) return t0 + 760
    // fusion: a great sigil flashes, a ring and mystic speed lines; one seal, marked N, drops into the medal
    const t1 = t0 + 760
    b.ghost(t1, 640, <Sigil at={core} size={220} life={600} />)
    b.ghost(t1, 480, <Ring at={core} size={240} tone="mystic" dur={440} />)
    b.ghost(t1, 520, <LineBurst at={core} n={14} r0={40} r1={150} tone="#8fd3d0" />)
    b.ghost(t1 + 300, 420, <GlyphFlight from={core} to={m} dur={360} size={44} count={of} />)
    return impact(t1 + 660)
  }
  const hit = t0 + 760
  if (k < of - 1) return hit
  return impact(hit)
  // one impact for the batch, on the medal (or the seat)
  function impact(hit: number) {
  const to = dest
  if (mine) b.at(hit - 40, () => sealGate.release(of))
  b.kick(hit - 40, toName, 'pop', 360, 'snap', { '--kp': 1.3 })
  b.ghost(hit - 40, 520, <Motes at={m} n={12} spread={Math.max(40, to.w)} />)
  b.ghost(hit - 40, 360, <Ring at={m} size={to.w * 1.6} tone="mystic" dur={320} />)
  b.ghost(hit + 80, 400, <Ring at={m} size={to.w * 2.2} tone="mystic" dur={360} />)
  // a seat pill is at the top of the screen: its words go under it, not off the screen
  const under = to.y < 60
  b.ghost(hit, 900, <Sfx text={of > 1 ? of + ' SEALED!' : 'SEALED!'} at={{ x: Math.max(80, Math.min((c.root?.offsetWidth ?? 375) - 80, m.x - 30)), y: under ? to.y + to.h + 26 : to.y - 30 }} size={30} rb={-8} mystic out={560} />)
  b.ghost(hit + 40, 900, <FloatTag text={'+' + of} at={{ x: Math.min((c.root?.offsetWidth ?? 375) - 24, to.x + to.w), y: under ? to.y + to.h + 30 : to.y + 6 }} />)
  return hit + 420
  }
}

/** Watching someone Seal, as with their plays: the card swells to the middle of your screen to be read, with its magic
 *  circle and SEALED!, then folds up into their seat pill, which pops. Several go side by side, one SEALED! for them. */
function theirSeal(b: Beat, e: DcMotionEntry, slot: number, seat: Box, seatName: string, k: number, of: number) {
  const c = b.c, inst = e.card!
  const card = c.face(inst)
  const base = screenMid(c, 150, 222)
  const mid = { ...base, x: base.x + (k - (of - 1) / 2) * 56 }
  const t0 = k * 220
  const from = (slot >= 0 ? c.prev.get(A.lineUp(slot)) : undefined) ?? findPrefix(c.prev, 'table:' + inst + '@')?.[1] ?? boxAt(centre(seat), 20, 30)
  b.ghost(t0, 340, <FlyingCard card={card} variant="mini" from={from} to={mid} dur={320} lift={20} />)
  b.ghost(t0 + 320, 760, <Sigil at={centre(mid)} size={260} life={740} z={1} />)
  b.ghost(t0 + 320, 440, <HeldCard card={card} variant="mini" box={mid}>
    <div style={{ position: 'absolute', inset: -3, border: '3px solid ' + nightTone.mystic, borderRadius: 6, boxShadow: '0 0 16px rgba(143,211,208,.75)', pointerEvents: 'none' }} />
  </HeldCard>)
  b.ghost(t0 + 740, 400, <FlyingCard card={card} variant="mini" from={mid} to={boxAt(centre(seat), 18, 24)} mode="out" dur={380} lift={20} r0={-28} ease="in" />)
  const hit = t0 + 1120
  if (k < of - 1) return hit
  const at = centre(base)
  b.ghost(t0 + 360, 900, <Sfx text={of > 1 ? of + ' SEALED!' : 'SEALED!'} at={{ x: at.x, y: base.y - 16 }} size={40} rb={-8} mystic out={500} />)
  b.kick(hit - 40, seatName, 'pop', 360, 'snap', { '--kp': 1.3 })
  b.ghost(hit - 40, 400, <Ring at={centre(seat)} size={seat.w * 1.6} tone="mystic" dur={360} />)
  b.ghost(hit, 900, <FloatTag text={'+' + of} at={{ x: Math.min((c.root?.offsetWidth ?? 375) - 24, seat.x + seat.w), y: seat.y + seat.h + 30 }} />)
  return hit + 400
}

/** Justice League Dark: Surge (round 3 §5). On the rack: the main deck pile (on the LINE-UP line) jolts, SURGE! in
 *  mystic ink, the other tiles knock 35 apart (the grid re-flows round the new place: planBatch's FLIP), the top card
 *  flies from the pile into the new place turning (220 In) and flips face up (160). Off the rack (your table): a bolt of
 *  lightning from the circle's foot to TO THE RACK, which slams and takes its "+1 LINE-UP" badge. */
function surgeBeat(b: Beat, e: DcMotionEntry) {
  const c = b.c
  const row = e.slot !== undefined ? c.now.get(A.lineUp(e.slot)) : undefined
  if (!row) {
    const btn = c.now.get('toRack')
    const table = c.now.get('table')
    if (!btn) return 0
    const from = table ? { x: centre(table).x, y: table.y + table.h - 12 } : { x: centre(btn).x, y: btn.y - 120 }
    const end = { x: centre(btn).x, y: btn.y + 6 }
    const strike = 520
    b.ghost(0, strike + 500, <Bolt from={from} to={end} dur={strike} />)
    b.ghost(strike - 20, 520, <Motes at={end} n={16} spread={60} />)
    b.ghost(strike - 20, 480, <Ring at={end} size={150} tone="mystic" dur={440} />)
    b.kick(strike, 'toRack', 'slam', 240, 'snap', { '--k': 1.16, '--ra': '0deg', '--rb': '0deg' })
    if (c.now.has('rackBadge')) b.kick(strike + 40, 'rackBadge', 'slam', 220, 'snap', { '--k': 1.8, '--ra': '-10deg', '--rb': '0deg' })
    b.ghost(strike, 760, <Sfx text="SURGE!" at={{ x: end.x, y: btn.y - 40 }} size={36} rb={-6} mystic out={420} />)
    return strike + 620
  }
  const pile = c.now.get(A.mainDeck)
  const slot = e.slot!
  if (pile) {
    const big = c.lineUpNow.length >= 9
    b.kick(0, A.mainDeck, 'jolt', big ? 360 : 260, 'snap', { '--y': big ? '-14px' : '-8px' })
    b.ghost(0, 760, <Sfx text={big ? 'SURGE! SURGE!' : 'SURGE!'} at={{ x: Math.max(big ? 110 : 70, pile.x - (big ? 90 : 50)), y: pile.y + 4 }} size={big ? 36 : 28} rb={-8} mystic out={440} />)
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
  // where it sat in your hand: its own tile if it was drawn, else the place of its index in the hand as it is now
  // (the screen before was the choice of two cards to discard, which doesn't show it)
  const at = c.handBefore.indexOf(inst)
  const keys = c.handNow
  const near = keys.length ? c.now.get(A.hand(keys[Math.min(Math.max(0, at), keys.length - 1)])) : undefined
  const from = c.prev.get(A.hand(inst)) ?? (near ? (at >= keys.length ? { ...near, x: near.x + near.w + 8 } : near) : undefined) ?? (e.by === c.me ? screenMid(c, 132, 196) : undefined)
  if (!from) return 0
  const btn = c.now.get('toRack')
  const away = btn ? boxAt({ x: centre(btn).x, y: btn.y + 10 }, 24, 32) : { x: from.x, y: from.y + viewH() * 0.6, w: from.w, h: from.h }
  // a sickly green lift, then it crumbles down into TO THE RACK (760 In-out), shedding flakes
  b.ghost(0, 460, <HeldCard card={c.face(inst)} variant="tile" box={from}>
    <div style={{ position: 'absolute', inset: -3, border: '3px solid #a9d49c', borderRadius: 6, boxShadow: '0 0 16px rgba(169,212,156,.8)', pointerEvents: 'none' }} />
  </HeldCard>)
  b.sfx(420, 'returned')
  b.ghost(420, 900, <Shatter card={c.face(inst)} variant="tile" box={from} toward={{ x: centre(away).x - from.x, y: centre(away).y - from.y }} dur={760} />)
  b.ghost(420, 600, <Motes at={centre(from)} n={12} spread={56} tone="#a9d49c" />)
  const tb = c.now.get('table')
  b.ghost(500, 900, <Stamp text="RETURNED!" at={tb ? centre(tb) : centre(from)} size={tb ? 34 : 22} rb={-6} tone="#3f9a4a" />)
  if (btn) {
    b.kick(1200, 'toRack', 'slam', 220, 'snap', { '--k': 1.1, '--ra': '0deg', '--rb': '0deg' })
    b.ghost(1220, 900, <FloatTag text="WEAKNESS STACK +1" at={{ x: centre(btn).x, y: btn.y }} dark />)
  }
  return btn ? 1460 : 900
}

function destroy(b: Beat, e: DcMotionEntry, risen = false) {
  const c = b.c, inst = e.card!
  const slot = c.lineUpBefore.indexOf(inst)
  const from = (risen ? findPrefix(c.now, 'table:' + inst + '@')?.[1] : undefined) ?? c.prev.get(A.hand(inst)) ?? findPrefix(c.prev, 'table:' + inst + '@')?.[1] ?? c.prev.get(A.cover) ?? (slot >= 0 ? c.prev.get(A.lineUp(slot)) : undefined)
  // Blackest Night (SPEC §5, To the Crypt): your own card turns grey and drops into your Crypt count; the shared
  // destroyed pile (the Line-Up's, the main deck's) keeps the tear
  const crypt = c.now.get('crypt')
  if (crypt && from && e.by === c.me && e.from !== 'lineUp' && e.from !== 'mainDeck') {
    const variant = from.w > 150 && from.h < 120 ? 'row' : from.w > 120 ? 'tile' : 'mini'
    b.ghost(0, 600, <div className="dc-anim dc-desat dc-ease-linear" style={{ position: 'absolute', inset: 0, ['--d' as string]: '200ms' }}>
      <FlyingCard card={c.face(inst)} variant={variant} from={from} to={boxAt(centre(crypt), from.w * 0.3, from.h * 0.3)} mode="in" dur={380} delay={200} r1={-10} lift={10} ease="in" /></div>)
    b.kick(580, 'crypt', 'pop', 160, 'snap')
    b.sfx(580, 'entomb')
    return 740
  }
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
  if (e.by === c.me) { b.sfx(0, 'hitYou'); return 0 }
  const s = seatOf(c, e.by); if (!s) return 0
  b.kick(0, A.seat(e.by), 'knock', T.knock, 'out', { '--kx': '-6px' })
  b.ghost(40, 900, <FloatTag text="OOF" at={top(s)} dark />)
  return 600
}

/** Cards turned over from decks or shown from hands: the shown screen puts them up until OK (Round A 5, TableShown in
 *  DcGameScreen), so the motion only takes the run of them as one, and holds nothing for it. */
function showBeat(b: Beat, events: DcMotionEntry[], e: DcMotionEntry, done: Set<number>) {
  if (done.has(e.n) || !e.card) return 0
  const rest = events.slice(events.indexOf(e))
  const stop = rest.findIndex(x => x.kind === 'show' && x.source !== e.source)
  ;(stop < 0 ? rest : rest.slice(0, stop)).filter(x => x.kind === 'show').forEach(x => done.add(x.n))
  b.sfx(0, 'cardShown')
  return 0
}

/** Atrocitus: your card flies from your hand under your hero (tuck), or from your hero onto your deck when he's
 *  defeated (untuck), with a tag saying so; another player's seat shows a tag. */
function tuck(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card, out = e.kind === 'untuck'
  b.sfx(0, out ? 'untuck' : 'tuck')
  if (e.by !== c.me || !inst) {
    const s = seatOf(c, e.by); if (!s) return 0
    b.ghost(0, 1000, <FloatTag text={out ? 'CARD BACK ON DECK' : 'CARD UNDER HERO'} at={top(s)} dark />)
    return 700
  }
  const hero = c.now.get('disc:' + c.me) ?? c.prev.get('disc:' + c.me) ?? c.now.get('hero')
  const from = out ? hero : c.prev.get(A.hand(inst)) ?? c.prev.get(A.yourHand)
  const to = out ? c.now.get(A.deck) ?? c.now.get(A.yourHand) : hero
  if (!from || !to) return 0
  const land = out ? boxAt(centre(to), 46, 64) : boxAt(centre(to), 34, 48)
  b.ghost(0, 760, <FlyingCard card={c.face(inst)} from={from} to={land} dur={520} lift={40} />)
  b.ghost(380, 1300, <BonusTag text={out ? 'BACK ON TOP OF YOUR DECK' : 'UNDER YOUR HERO · ATROCITUS'} at={{ x: Math.min(Math.max(centre(to).x, 130), (c.root?.offsetWidth ?? 375) - 130), y: to.y + to.h + 18 }} hold={900} />)
  b.kick(520, out ? A.deck : 'hero', 'pop', 220, 'snap', { '--kp': 1.15 })
  return 1300
}

/** War of Light's Super-Villains: their arrivals and defeats are whole scores (audio/packs/dcWolVillains.ts). */
const WOL_VILLAIN = /^wlb?Sv[A-Z]/

function defeat(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  if (c.night) return defeatNight(b, e)
  // a War of Light defeat: its score carries the blow (KA-BOOM at 0.2 s) and the tray, in place of the words' sounds
  const scored = WOL_VILLAIN.test(inst.split('#')[0])
  if (scored) { b.hush('kaBoom', 'stamp'); b.sfx(0, defeatCue(inst.split('#')[0])) }
  if (e.by !== c.me) {
    const s = seatOf(c, e.by)
    b.ghost(scored ? 200 : 0, 1300, <Sfx text="KA-BOOM" at={centre(screenMid(c, 0, 0))} size={60} out={1000} />)
    b.sfx(0, 'stamp')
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
  b.sfx(T.stampAt, 'stamp')
  b.ghost(140, 300, <ZipLine from={{ x: from.x + 10, y: from.y + 8 }} to={{ x: from.x + from.w - 14, y: from.y + from.h - 6 }} dur={260} width={3} tone={'#ffffff'} />)
  b.ghost(140, 520, <Ring at={p} size={from.w * 1.4} />)
  b.ghost(200, 1300, <Sfx text="KA-BOOM" at={centre(screenMid(c, 0, 0))} size={64} out={900} />)
  if (tray) b.holdUntil(T.defeatOut + 360, tray[0], () => kick(c.root, tray[0], 'slam', 180, 0, 'snap', { '--k': 0.6, '--ra': '0deg' }))
  b.holdUntil(T.defeatOut + 200, A.superVillain, () => kick(c.root, A.superVillain, 'dots-in', 300))
  return T.defeat
}

/**
 * Justice League Dark (round 3 §5, SUPER-VILLAIN DEFEATED, then THE REWARD), full size on every phone. The villain
 * leaps out of its ring to mid-screen (460 Out), the screen darkening, red rays opening; it shakes harder and harder
 * (400) with red cracks racing over it; KA-BOOM!, a white flash, speed lines, DEFEATED! (+900); it spirals into the
 * Defeater's seal pill (+1300, 480 In) shedding motes; the pill takes it big: three rings, +N VP (+1780); the ring is
 * left empty. Then the Reward: it rises back out of the pill, the REWARD line unrolls and writes itself, it sinks back
 * (+2300 for 1300); the Reward's own beats follow.
 */
function defeatNight(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  const card = c.face(inst)
  const W = c.root?.offsetWidth ?? 375
  const from = c.prev.get(A.superVillain) ?? c.prev.get(A.cover) ?? c.now.get(A.superVillain) ?? boxAt({ x: W / 2, y: 140 }, 60, 60)
  const mid = screenMid(c, 175, 270)
  const m = centre(mid)
  const pillName = e.by === c.me && c.now.has(A.scorePile) ? A.scorePile : A.seat(e.by)
  const pill = c.now.get(pillName) ?? seatOf(c, e.by) ?? boxAt({ x: W - 40, y: 70 }, 40, 40)
  b.lock = 1900
  b.ghost(0, 2000, <Veil life={2000} o={0.45} />)
  b.ghost(200, 1700, <RaysBurst at={m} size={Math.max(W, 660) * 1.1} life={1700} o={0.22} />)
  b.ghost(0, 480, <FlyingCard card={card} variant="full" from={from} to={mid} dur={460} lift={60} />)
  b.ghost(460, 860, <HeldCard card={card} variant="full" box={mid} shake={{ at: 40, dur: 400 }} leaveTo={boxAt(centre(pill), 20, 28)} leaveAt={840} leaveDur={480} spin={-540}>
    <Cracks box={{ x: 0, y: 0, w: mid.w, h: mid.h }} delay={40} tone="#ffd2cc" />
    <Stamp text="DEFEATED!" at={{ x: mid.w / 2, y: mid.h / 2 }} size={34} delay={440} rb={-8} />
  </HeldCard>)
  b.sfx(940, 'stamp')
  b.ghost(900, 300, <WhiteFlash />)
  b.ghost(900, 900, <Sfx text="KA-BOOM!" at={{ x: m.x, y: mid.y - 20 }} size={60} rb={-8} out={600} />)
  b.ghost(900, 520, <LineBurst at={m} n={18} r0={60} r1={200} tone="#ffffff" width={4} />)
  b.ghost(1500, 520, <Motes at={{ x: (m.x + centre(pill).x) / 2, y: (m.y + centre(pill).y) / 2 }} n={10} spread={40} tone="#ff7062" />)
  // the pill takes it big
  const pm = centre(pill)
  b.kick(1780, pillName, 'pop', 360, 'snap', { '--kp': 1.4 })
  for (let i = 0; i < 3; i++) b.ghost(1780 + i * 90, 460, <Ring at={pm} size={pill.w * (1.6 + i * 0.5)} tone="mystic" dur={420} />)
  b.ghost(1800, 900, <FloatTag text={'+' + (card.vp ?? '') + ' VP'} at={{ x: pill.x + pill.w, y: pill.y + 4 }} />)
  if (c.now.has(A.superVillain)) b.holdUntil(1900, A.superVillain, () => kick(c.root, A.superVillain, 'dots-in', 300))
  // THE REWARD
  const reward = card.text.split('\n').find(l => l.startsWith('Reward: '))?.replace(/^Reward: /, '')
  if (!reward) return 2300
  const read = screenMid(c, 160, 240)
  b.lock = 3300
  b.ghost(1960, 1340, <RewardRead card={card} text={reward} box={read} pill={pill} />)
  return 3300
}

function reveal(b: Beat, e: DcMotionEntry) {
  if (b.c.now.has(A.takeover)) b.lock = T.reveal                              // the reveal screen is up on this phone
  // the villain's own theme as it appears, and the cover slamming down
  const id = e.card?.split('#')[0]
  if (id) b.sfx(0, villainCue(id))
  // War of Light's arrivals are whole scores with their own slam at 0.74 s; the others get the boom
  if (!id || !WOL_VILLAIN.test(id)) b.sfx(T.reveal * 0.55, 'boom')
  return T.reveal
}

function turn(b: Beat, e: DcMotionEntry, dealt: Set<string>) {
  const c = b.c
  const s = seatOf(c, e.by)
  const was = c.night && c.turnBefore && c.turnBefore !== e.by ? seatOf(c, c.turnBefore) : undefined
  if (e.by !== c.me) b.sfx(0, 'turnPass')
  if (s && was) {
    b.ghost(0, 560, <Comet from={centre(was)} to={centre(s)} dur={420} />)
    b.kick(420, A.seat(e.by), 'slam', 220, 'snap', { '--k': 1.3, '--ra': '-4deg', '--rb': '0deg' })
  }
  if (c.night && e.by === c.me) {
    b.ghost(0, 620, <Veil lift o={0.8} />)
    if (c.now.has('table')) b.kick(0, 'table', 'dots-in', 700, 'inout')
    for (let i = 0; i < 8; i++) if (c.now.has('node:' + i)) b.kick(200 + 40 * i, 'node:' + i, 'pop', 220, 'snap', { '--kp': 2 })
    const W = c.root?.offsetWidth ?? 375, H = c.root?.offsetHeight ?? 812
    const tb = c.now.get('table')
    const at = tb ? centre(tb) : { x: W / 2, y: H / 2 }
    b.ghost(300, 520, <LineBurst at={at} n={16} r0={70} r1={190} />)
    b.ghost(300, 900, <Sfx text="YOUR TURN!" at={at} size={48} rb={-6} out={700} />)
    if (s) b.kick(300, A.seat(e.by), 'knock', 360, 'out', { '--kx': '5px' })
  }
  if (c.night && e.by !== c.me && was) {
    const W = c.root?.offsetWidth ?? 375
    b.ghost(480, 960, <TurnBanner text={(c.nameOf?.(e.by) ?? '').toUpperCase() + '’S TURN'} at={{ x: W / 2, y: 230 }} />)
  }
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
      const hand = c.now.get(A.yourHand)
      if (at) b.ghost(0, 900, <BonusTag text={text} at={{ x: at.x, y: at.y + 28 }} hold={420} size={14} />)
      else if (hand) b.ghost(0, 900, <BonusTag text={text} at={{ x: (c.root?.offsetWidth ?? 375) / 2, y: hand.y - 26 }} hold={420} size={16} />)
    }
    t0 = 360
  }
  // on the rack your hand isn't drawn: the cards go into ← Hand, which says so
  const hand = c.now.get(A.yourHand)
  if (c.night && e.by === c.me && !c.now.has(A.deck) && hand && fresh.length) {
    const start = c.now.get(A.scorePile) ?? screenMid(c, 28, 40)
    fresh.forEach((k, i) => {
      dealt.add(k)
      b.sfx(t0 + T.dealStep * i, 'deal', { pitch: Math.min(2 * i, 10) })
      b.ghost(t0 + T.dealStep * i, T.deal + 40, <FlyingCard from={boxAt(centre(start), 34, 48)} to={small(hand)} mode="out" dur={T.deal} lift={50} r0={-14} />)
    })
    const land = t0 + T.dealStep * (fresh.length - 1) + T.deal
    b.kick(land, A.yourHand, 'slam', 220, 'snap', { '--k': 1.18, '--ra': '0deg', '--rb': '0deg' })
    b.ghost(land + 20, 900, <FloatTag text={fresh.length > 1 ? '+' + fresh.length + ' CARDS' : '+1 CARD'} at={{ x: centre(hand).x, y: hand.y }} dark />)
    return land + 300
  }
  return dealIn(b, fresh, t0, dealt)
}

/** Your hand tiles flying in from your deck, one after another (turn start, or cards drawn). */
/** How much faster cards drawn during Play All are dealt in (the user's call, #237). */
const QUICK_DEAL = 0.6
/** How long a dealt card's back may draw late before its card turns in without it (ms at 1×). Within the Glint after
 *  it, so it doesn't lengthen the deal. */
const DEAL_SLACK = 360

/** `run`, once however many times it's called. */
export function once(run: () => void) {
  let done = false
  return () => { if (done) return; done = true; run() }
}

export function dealIn(b: Beat, keys: string[], t0: number, dealt: Set<string>) {
  const c = b.c
  const k = c.quick ? QUICK_DEAL : 1
  const DEAL = Math.round(T.deal * k), FLIP = Math.round(T.flip * k), STEP = Math.round(T.dealStep * k)
  const deck = c.now.get(A.deck) ?? c.now.get(A.yourHand)
  if (!deck) return 0
  let i = 0
  for (const key of keys) {
    const name = A.hand(key), to = c.now.get(name)
    if (!to || dealt.has(key)) continue
    dealt.add(key)
    const t = t0 + STEP * i++
    const from = boxAt(centre(deck), 30, 44)
    // A card back flies from the deck to where the card will sit, turns away, and the card turns in: drawn.
    // Where it sits is read as each piece starts: the hand can close up under a deal still playing (Play All plays
    // the next card, or you do), and a back turning over in the card's old place while the card itself turned in
    // at its new one was a card flipping twice (the user, 2026-11-14).
    const at = () => measure(c.root, name) ?? to
    b.hide(name)
    b.sfx(t, 'deal', { pitch: Math.min(2 * (i - 1), 10) })
    b.ghost(t, DEAL + 20, () => <FlyingCard from={from} to={at()} dur={DEAL} lift={70} r0={24} />)
    // The card turns in once its back has turned away: on the back's own animation end, not on a timer of its own. On
    // a busy phone the ghost layer draws late while a timer doesn't, and the card turned in before its back had gone,
    // or under it, the back then turning over it: a card flipping more than once (the user, 2026-11-28). The step at
    // the back's end is for when it never draws (a skip, no motion): whichever comes first turns the card, once.
    const turnIn = once(() => { release(c.root, name); kick(c.root, name, 'flip-b', FLIP + 40, 0, 'out') })
    // ... and the back stays on the tile while it turns, wherever the screen moves it (the user, 2026-12-08)
    b.ghost(t + DEAL, FLIP + DEAL_SLACK, () => <RefillFlip box={at()} follow={() => measure(c.root, name)} dur={FLIP} onEnd={turnIn} />)
    b.at(t + DEAL + FLIP + DEAL_SLACK, turnIn)
    c.dealtAt?.set(key, b.t0 + t + DEAL + FLIP * 2)
    b.ghost(t + DEAL + FLIP * 2 + 40, 460, () => <Glint box={at()} />)
  }
  return i ? t0 + STEP * (i - 1) + DEAL + FLIP * 2 + 260 : 0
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
  if (gone.length) b.sfx(0, 'sweep')
  if (gone.length) b.kick(T.sweepStep * (gone.length - 1) + T.sweep, pid === c.me && c.now.has(A.discard) ? A.discard : A.seat(pid), 'pop', 200, 'snap')
  let end = gone.length ? T.sweepStep * (gone.length - 1) + T.sweep + 100 : 0
  if (c.night && pid === c.me) {
    // the nodes go out in reverse (they lit one per card played)
    for (let i = 7; i >= 0; i--) if (c.prev.has('node:' + i)) b.kick(60 + 40 * (7 - i), 'node:' + i, 'pop', 200, 'snap', { '--kp': 0.6 })
    // what was left in your hand slides to the discard after the table, 60 apart; the pile slams each
    const left = c.handBefore.filter(k => !c.handNow.includes(k)).map(k => [k, c.prev.get(A.hand(k))] as const).filter((x): x is readonly [string, Box] => !!x[1])
    const t0 = Math.max(500, end)
    left.forEach(([k, box], i) => {
      b.ghost(t0 + 60 * i, T.sweep + 40, <FlyingCard card={c.face(k)} variant="tile" from={box} to={small(to)} mode="out" dur={T.sweep} lift={40} r0={-10} />)
      if (c.now.has(A.discard)) b.kick(t0 + 60 * i + T.sweep, A.discard, 'slam', 160, 'snap', { '--k': 1.3, '--ra': '0deg', '--rb': '0deg' })
    })
    if (left.length) end = Math.max(end, t0 + 60 * (left.length - 1) + T.sweep + 100)
  }
  return end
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
    b.sfx(t + arrive, 'refill', { pitch: 2 * k })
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
    b.sfx(t + 170, 'discFlip')
    b.at(t + 170, () => { release(c.root, name); kick(c.root, name, 'flip-b', 200, 0, 'out') })
    if (thaw) b.ghost(t + 360, 460, <Glint box={disc} round={disc.w} />)
    else b.kick(t + 420, name, 'shiver', 400, 'linear')
  })
  if (thaw) { const m = c.now.get(A.seat(c.me)); if (m) b.ghost(120, 1100, <Sfx text="THAWED!" at={{ x: centre(m).x + 30, y: m.y + m.h + 26 }} size={30} rb={4} />) }
  if (!thaw) { b.kick(0, 'frost', 'dots-in', 500); const m = c.now.get(A.seat(c.me)); if (m) b.ghost(200, 1000, <Sfx text="FROZEN!" at={{ x: centre(m).x + 30, y: m.y + m.h + 26 }} size={30} rb={-4} />) }
  return (thaw ? 120 : 260) + 130 * c.seats.length + 900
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
  let sounded = false
  for (const key of c.handNow) {
    const a = c.prev.get(A.hand(key)), z = c.now.get(A.hand(key))
    if (!a || !z || (Math.abs(a.x - z.x) < 2 && Math.abs(a.y - z.y) < 2 && Math.abs(a.h - z.h) < 2)) continue
    if (!sounded) { b.sfx(80, 'reflow'); sounded = true }
    b.kick(80, A.hand(key), 'reflow', T.reflow, 'out', { '--dx': (a.x - z.x) + 'px', '--dy': (a.y - z.y) + 'px', '--sx': (a.w / z.w).toFixed(3), '--sy': (a.h / z.h).toFixed(3) })
  }
}

export const screenCopy = (el: HTMLElement, how: 'leave' | 'fade' | undefined, dur: number) => <ScreenCopy el={el} how={how} dur={dur} />

/** How long a card read in full takes to go back (ms at 1×). */
const CLOSE = 420

/** A card read in full, closed with Back: it shrinks back onto the place you opened it from. */
export function closeSteps(root: HTMLElement, ghosts: PlanCtx['ghosts'], name: string, from: Box, to: Box, copy: HTMLElement) {
  const b = new Beat({ root, ghosts } as PlanCtx, 0)
  const el = findEl(root, name)
  if (!el) return { steps: [], total: 0 }
  const tile = stillCopy(el)
  b.holdUntil(CLOSE, name)
  b.ghost(0, CLOSE + 20, <TurnBackCard from={from} to={to} big={copy} tile={tile} dur={CLOSE} />)
  return { steps: b.steps, total: ms(CLOSE + 40) }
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
  const cues: Plan['cues'] = []
  let cursor = 0, end = 0, lockUntil = 0
  // every player's answer to one attack (BLOCKED! / OOF) plays at the same moment, not one after another
  let answersAt = -1
  // someone else's Seals, watched, wait for what's before them and come together
  let theirSealsAt = -1
  // Blackest Night's Rise: the hand slot a risen card came back to, and when it landed on the table
  const risenAt = new Map<string, Box>(), risenLanded = new Map<string, number>()
  const shownN = new Set<number>()   // show entries already in a panel
  const dealt = new Set<string>()
  let refilled = false, swept = false
  events = [...events].sort((a, b) => a.n - b.n)
  for (const e of events) {
    const big = BIG.has(e.kind)
    const answer = e.kind === 'hit' || e.kind === 'defend'
    const watchedSeal = e.kind === 'seal' && e.by !== c.me && !!c.night && c.now.has('ribbon')
    if (watchedSeal && theirSealsAt < 0) theirSealsAt = end
    const start0 = watchedSeal ? theirSealsAt : answer && answersAt >= 0 ? answersAt : big ? end : cursor
    // a risen card is destroyed after its effect: once it has sat on the table a moment
    const start = e.kind === 'destroy' && risenLanded.has(e.card ?? '') ? Math.max(start0, risenLanded.get(e.card!)! + RISEN_SITS) : start0
    if (answer && answersAt < 0) answersAt = start
    if (big || e.kind === 'turn') answersAt = -1
    const b = new Beat(c, start)
    let len = 0
    switch (e.kind) {
      case 'play': {
        // W6: a commander called: big, CALLED!, then back into its place
        if (e.card && wlCommander(e.card.split('#')[0])) { len = calledBeat(b, e); break }
        const at = risenAt.get(e.card ?? '')
        const dies = !!at && events.some(x => x.kind === 'destroy' && x.card === e.card && x.n > e.n)
        len = play(b, e, at ? { at, hold: dies ? RISEN_SITS + 20 : 0 } : undefined)
        if (at) risenLanded.set(e.card!, start + T.play)
        len = cryptReturn(b, e, len); break
      }
      case 'buy': len = events.some(x => x.kind === 'defeat' && x.card === e.card) ? 0 : e.from === 'crypt' ? gain(b, e) : buy(b, e); break
      case 'gain': len = gain(b, e); break
      case 'destroy': len = e.card && wlCommander(e.card.split('#')[0]) ? knockedOut(b, e) : destroy(b, e, risenLanded.has(e.card ?? '')); slotBrokenBeat(b, e); break
      case 'attack': len = attack(b, e); break
      case 'defend': len = defend(b, e); break
      case 'hit': len = hitBeat(b, e); break
      case 'defeat': len = defeat(b, e); if (e.note === 'battery') len = ownedBeat(b, e, len); break
      case 'reveal': len = reveal(b, e); break
      case 'turn': len = turn(b, e, dealt); break
      case 'cleanup': len = sweepToDiscard(b, e.by); swept = true; break
      case 'refill': {
        len = refillFlip(b, e.slots ?? gapsFilled(c)); refilled = true
        const deck = c.now.get(A.mainDeck)
        if (c.night && deck) { b.ghost(400, 900, <FloatTag text="REFILL" at={{ x: deck.x - 30, y: deck.y }} dark />) }
        if (c.night && c.now.has('lineUpCount')) b.kick(Math.max(900, len - 200), 'lineUpCount', 'slam', 200, 'snap', { '--k': 1.5, '--ra': '-6deg', '--rb': '0deg' })
        break
      }
      case 'shuffle': len = shuffle(b, e); break
      case 'draw': len = drawBeat(b, e, dealt); break
      case 'freeze': case 'thaw': len = freeze(b, e.kind === 'thaw'); break
      case 'tuck': case 'untuck': len = tuck(b, e); break
      case 'show': len = showBeat(b, events, e, shownN); break
      case 'discard': case 'topdeck': len = leaveHand(b, e); break
      case 'replay': len = riseBeat(b, e, risenAt); break
      case 'madness': len = madnessBeat(b, e, events.filter(x => x.kind === 'madness' && x.n < e.n).length, events.some(x => x.kind === 'surveil' && x.by === e.by) ? 600 : 0); break
      case 'ongoing': len = hauntBeat(b, e); break
      case 'sweep': len = sweepBeat(b, e); break
      case 'take': len = e.from === 'crypt' ? rebornBeat(b, e) : 0; break
      case 'rebirth': len = e.card && c.face(e.card).bl?.side === 'back' ? restoredBeat(b, e) : 0; break
      case 'seal': { const all = events.filter(x => x.kind === 'seal' && x.by === e.by); len = sealBeat(b, e, all.indexOf(e), all.length); break }
      case 'surge': len = surgeBeat(b, e); break
      case 'return': len = returnBeat(b, e); break
      // someone else's undo (yours plays from your tap), and a player voted out
      case 'undo': if (e.by !== c.me) b.sfx(0, 'undoSeen'); break
      case 'kick': b.sfx(0, 'kicked'); break
      // War of Light: a keyword went off; its own sound on every phone, a breath before what it does
      case 'keyword': len = keywordBeat(b, e); break
      // someone else surveilling (yours sounds when the Surveil sheet opens)
      case 'surveil': if (e.by !== c.me) b.sfx(0, 'surveil'); break
      default: len = 0
    }
    beats.push({ n: e.n, kind: e.kind, by: e.by, ...(e.card ? { card: e.card } : {}), at: start, len })
    steps.push(...b.steps)
    cues.push(...b.cues)
    if (b.lock) lockUntil = Math.max(lockUntil, start + b.lock)
    end = Math.max(end, start + len)
    // a draw waits for the play that caused it to land (Kid Flash's card, then its draw); other small beats overlap
    const next = events[events.indexOf(e) + 1]
    // ... and so does a draw for the Seal that set it off (Word of Power)
    // ... and Rise goes one step at a time: the paying card lands in the pile, the risen card comes back to the hand,
    // then it's played
    const step = next?.kind === 'draw' && e.kind === 'play' ? T.play : next?.kind === 'draw' && e.kind === 'seal' ? Math.max(0, len - 420)
      : e.kind === 'replay' || (e.kind === 'discard' && next?.kind === 'replay') ? len : T.stagger * 2
    cursor = big || watchedSeal ? start + len : start + (len ? Math.min(len, step) : 0)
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
  const len3 = builtBeat(b)
  reflow(b)
  regrid(b)
  steps.push(...b.steps)
  cues.push(...b.cues)
  end = Math.max(end, b.t0 + Math.max(len0, len1, len2, len3, b.end))
  if (len0 || len1 || len2) beats.push({ n: 0, kind: '(unlogged: ' + [len0 && 'sweep', len1 && 'deal', len2 && 'refill'].filter(Boolean).join(', ') + ')', by: '', at: b.t0, len: Math.max(len0, len1, len2) })
  return { steps, total: ms(end + 60), lockUntil: ms(lockUntil), beats, cues: cues.sort((a, z) => a.at - z.at) }
}

const gapsFilled = (c: PlanCtx) => c.lineUpNow.map((x, i) => (x && !c.lineUpBefore[i] && c.lineUpBefore.length ? i : -1)).filter(i => i >= 0)

/** Blackest Night (SPEC §5, Rise): a card played from the discard pile slams RISE! on the table with a lantern ring. */
function cryptReturn(b: Beat, e: DcMotionEntry, after: number) {
  const c = b.c, inst = e.card!
  const owner = c.cryptOf?.(inst)
  if (!owner) return after
  const card = findPrefix(c.now, 'table:' + inst + '@')?.[1]
  const stone = owner === c.me ? c.now.get('crypt') : seatOf(c, owner)
  if (!card || !stone) return after
  // Blackest Night (SPEC §5, Crypt picker: return): when it has resolved, it drops back into its stone with a squash
  b.ghost(after, 560, <FlyingCard card={c.face(inst)} variant="mini" from={card} to={boxAt(centre(stone), card.w * 0.3, card.h * 0.3)} mode="in" dur={520} lift={30} r1={-6} ease="out" />)
  b.kick(after + 520, owner === c.me ? 'crypt' : A.seat(owner), 'squash', 140, 'snap')
  return after + 660
}

/** Over the middle of your hand as it is now, a tile's size and a little more: where a card back in your hand waits
 *  before it's played (the hand's own tiles have closed up by then). */
function overHand(c: PlanCtx): Box | undefined {
  let l = Infinity, t = Infinity, r = -Infinity, btm = -Infinity, w = 0, h = 0
  c.now.forEach((b, n) => {
    if (!n.startsWith('hand:')) return
    l = Math.min(l, b.x); t = Math.min(t, b.y); r = Math.max(r, b.x + b.w); btm = Math.max(btm, b.y + b.h); w = b.w; h = b.h
  })
  if (!w) return undefined
  return boxAt({ x: (l + r) / 2, y: (t + btm) / 2 }, w * 1.12, h * 1.12)
}

/** How long a keyword's word and sound lead before what it does plays out. */
const KEYWORD_LEAD = 320

/** Log notes that aren't the keyword's own word, and ones that are bookkeeping with nothing to say. */
const NOTE_WORD: Record<string, string> = { willGain: '+WILL', will: 'WILL SPENT', returned: 'IT RETURNS', madHeld: 'MADNESS' }
const NOTE_SKIP = new Set(['final', 'bottled'])

/** War of Light: a keyword went off. DEVOUR!, MILL!, RESURRECT! slams over the player's discard pile (yours) or their
 *  seat (a foe's), and the word's sound (its own: packs/dcWolKeywords.ts) plays on every phone. */
function keywordBeat(b: Beat, e: DcMotionEntry) {
  if (!e.note || NOTE_SKIP.has(e.note)) return 0
  const word = (NOTE_WORD[e.note] ?? e.note.toUpperCase()) + '!'
  if (e.note === 'cleared') return clearedBeat(b, e)
  const c = b.c, mine = e.by === c.me
  const will = e.note === 'will' || e.note === 'willGain'
  // Will's word sits on your Will box; the others over the pile (or the foe's seat)
  const at = (will && mine ? c.now.get('willBox') : undefined) ?? discardOf(c, e.by)
  if (at) b.ghost(0, 900, <Sfx text={word} at={top(at)} size={will ? 26 : mine ? 36 : 28} rb={-8} />)
  else b.sfx(0, wordCue(word) ?? e.note)
  if (at) keywordMotion(b, e, at)
  return KEYWORD_LEAD
}

/** What a War of Light Balanced keyword does, drawn: cards moving where they go, sparks where something happens. */
function keywordMotion(b: Beat, e: DcMotionEntry, at: Box) {
  const c = b.c, mine = e.by === c.me
  const pile = mine ? c.now.get(A.discard) : undefined
  const hand = mine ? c.now.get(A.yourHand) : undefined
  const crypt = mine ? c.now.get('crypt') : seatOf(c, e.by)
  switch (e.note) {
    case 'returned':
      // back out of your Crypt, into the pile being reshuffled
      if (e.card && pile && crypt) b.ghost(80, 640, <FlyingCard card={c.face(e.card)} from={small(crypt)} to={small(pile)} mode="out" dur={600} lift={80} r0={18} ease="out" />)
      b.ghost(0, 620, <Motes at={centre(crypt ?? at)} n={12} spread={46} tone="#e9e4d6" />)
      return
    case 'recall':
      if (e.card && pile && hand) {
        b.ghost(80, 640, <FlyingCard card={c.face(e.card)} from={small(pile)} to={boxAt(centre(hand), 62, 88)} mode="out" dur={600} lift={80} r0={-18} ease="out" />)
        b.ghost(0, 600, <Ring at={centre(pile)} size={80} tone="gold" dur={480} />)
      } else b.ghost(0, 600, <Ring at={centre(at)} size={70} tone="gold" dur={480} />)
      return
    case 'delve':
      if (pile && crypt) for (let i = 0; i < Math.min(4, e.count ?? 3); i++) b.ghost(i * 90, 520, <GlyphFlight from={centre(pile)} to={centre(crypt)} dur={380} size={18} />)
      if (crypt) b.ghost(420, 500, <Motes at={centre(crypt)} n={10} spread={34} tone="#8a6d4b" />)
      return
    case 'entomb':
      if (!crypt) return
      b.ghost(0, 600, <Ring at={centre(crypt)} size={90} tone="puff" dur={520} />)
      b.ghost(200, 520, <Motes at={centre(crypt)} n={12} spread={40} tone="#6f655a" />)
      b.kick(200, mine ? 'crypt' : A.seat(e.by), 'squash', 180, 'snap')
      return
    case 'ember':
      b.ghost(0, 800, <Motes at={centre(at)} n={14} spread={56} tone="#ff8a2a" dur={760} />)
      b.ghost(140, 700, <Motes at={centre(at)} n={9} spread={30} tone="#ffd23f" dur={640} />)
      return
    case 'will': case 'willGain':
      b.ghost(0, 620, <Motes at={centre(at)} n={10} spread={e.note === 'will' ? 52 : 30} tone="#3fae52" />)
      if (mine && c.now.has('willBox')) b.kick(80, 'willBox', 'pop', 260, 'snap', { '--kp': 1.25 })
  }
}

/** Calling a commander: your Punches and Vulnerabilities leave the game. They're pulled out of your deck and pile into
 *  the commander and burn there, under the number cleared. */
function clearedBeat(b: Beat, e: DcMotionEntry) {
  const c = b.c, mine = e.by === c.me, n = e.count ?? 0
  b.sfx(0, 'cleared')
  const chip = e.card ? c.now.get(A.location(e.card.split('#')[0])) : undefined
  const mid = { x: viewW() / 2, y: viewH() * 0.42 }
  const seat = seatOf(c, e.by)
  const to = mine ? (chip ? centre(chip) : mid) : seat ? centre(seat) : undefined
  if (!to) return 0
  const from = mine ? [c.now.get(A.deck), c.now.get(A.discard)].filter((x): x is Box => !!x) : []
  if (from.length) for (let i = 0; i < Math.min(8, n); i++) {
    const card = c.face(i % 3 === 2 ? 'vulnerability#0' : 'punch#0')
    b.ghost(i * 80, 520, <FlyingCard card={card} from={boxAt(centre(from[i % from.length]), 46, 64)} to={boxAt(to, 16, 22)} mode="out" dur={440} lift={110} r0={i % 2 ? 40 : -40} ease="in" />)
    b.ghost(i * 80 + 420, 420, <Motes at={to} n={6} spread={30} tone="#ff8a2a" dur={360} />)
  }
  b.ghost(500, 700, <Ring at={to} size={150} tone="gold" dur={600} />)
  b.ghost(300, 1300, <FloatTag text={`${n} STARTER${n === 1 ? '' : 'S'} CLEARED!`} at={mine ? { x: mid.x, y: viewH() * 0.78 } : { x: to.x, y: to.y + 60 }} dark />)
  return 1300
}

/** A Construct has gone into a Battery slot: the slot rings. Read off the screen, not the log: a Construct that asks
 *  BUILD IT first takes its slot on a later change than the one that played it. */
function builtBeat(b: Beat) {
  const c = b.c, was = c.battery ?? c.prev
  if (!was.has('battery')) return 0
  // back from a choice page: let it slide off first
  const t = c.prev.has('battery') ? 0 : 280
  let len = 0
  c.now.forEach((slot, name) => {
    if (!name.startsWith('slot:') || name.startsWith('slot:empty') || was.has(name)) return
    b.sfx(t, 'construct')
    b.ghost(t, 620, <Ring at={centre(slot)} size={slot.w * 1.1} tone="gold" dur={520} />)
    b.ghost(t + 80, 520, <Motes at={centre(slot)} n={12} spread={slot.w * 0.5} tone="#3fae52" />)
    b.kick(t, name, 'pop', 280, 'snap', { '--kp': 1.18 })
    len = t + 600
  })
  return len
}

/** A Construct knocked out of the Battery: its slot cracks. */
function slotBrokenBeat(b: Beat, e: DcMotionEntry) {
  const slot = e.card ? (b.c.battery ?? b.c.prev).get('slot:' + e.card) : undefined
  if (!slot) return
  b.ghost(0, 800, <Sfx text="CRACK!" at={top(slot)} size={30} rb={7} />)
  b.ghost(0, 620, <Motes at={centre(slot)} n={14} spread={slot.w * 0.6} tone="#2b2119" />)
}

/** Balanced: a beaten Super-Villain is yours, and flies to your villain row. */
function ownedBeat(b: Beat, e: DcMotionEntry, after: number) {
  const to = e.card ? b.c.now.get('villain:' + e.card.split('#')[0]) : undefined
  if (!to || !e.card) return after
  const from = b.c.prev.get(A.superVillain) ?? boxAt({ x: viewW() / 2, y: viewH() * 0.35 }, 90, 126)
  b.ghost(after, 640, <FlyingCard card={b.c.face(e.card)} from={from} to={to} mode="out" dur={600} lift={70} r0={-10} />)
  b.sfx(after + 560, 'owned')
  b.ghost(after + 560, 560, <Ring at={centre(to)} size={to.w * 1.3} tone="gold" dur={480} />)
  return after + 800
}

/** How long a risen card sits on the table, its effect done, before it goes to the Crypt. */
const RISEN_SITS = 520

/** Blackest Night (Rise, the user's ask #269): on your phone the card rises out of your discard pile with RISE!,
 *  comes back to your hand (over its middle) and waits there a moment; the play beat then plays it from
 *  there and the destroy beat takes it to your Crypt. Someone else's, or with no pile on screen: RISE! on the table. */
function riseBeat(b: Beat, e: DcMotionEntry, risenAt: Map<string, Box>) {
  const c = b.c, inst = e.card
  // War of Light (#306): an Undying card says so; any other card played from a pile still RISE!
  const word = inst && /\bUndying\.$/.test(c.face(inst).text) ? 'UNDYING!' : 'RISE!'
  const pile = c.prev.get(A.discard) ?? c.now.get(A.discard)
  const slot = overHand(c)
  if (inst && e.by === c.me && pile && slot) {
    const variant = slot.w > 120 ? 'tile' : 'mini'
    const glow = <div style={{ position: 'absolute', inset: -3, border: '3px solid ' + tokenColor.lanternLight, borderRadius: 6, boxShadow: '0 0 16px ' + tokenColor.lanternLight, pointerEvents: 'none' }} />
    // MOTION_ROUNDS_AB 11, steps 3–4: the beam, the card big in the middle with RISE! (held ~1 s to read), then the slot
    const w = Math.min(240, viewW() * 0.6), mid = boxAt({ x: viewW() / 2, y: viewH() * 0.42 }, w, Math.round(w * 1.4))
    b.ghost(0, 1300, <div className="dc-anim dc-fade-in" style={{ position: 'absolute', inset: 0, background: 'rgba(43,33,25,.45)', ['--d' as string]: '200ms' }} />)
    b.ghost(0, 1300, <div className="dc-anim dc-unroll dc-ease-out" style={{ position: 'absolute', left: centre(pile).x - 45, width: 90, top: mid.y, height: pile.y - mid.y + pile.h / 2, transformOrigin: 'bottom', background: 'linear-gradient(to top, ' + tokenColor.lanternLight + ', transparent)', opacity: 0.7, ['--d' as string]: '300ms' }} />)
    b.ghost(0, 700, <Ring at={centre(pile)} size={90} tone="mystic" dur={480} />)
    b.ghost(120, 540, <FlyingCard card={c.face(inst)} variant="full" from={small(pile)} to={mid} mode="in" dur={520} lift={30} r0={-8} ease="out">{glow}</FlyingCard>)
    b.ghost(640, 680, <HeldCard card={c.face(inst)} variant="full" box={mid}>{glow}</HeldCard>)
    b.ghost(600, 900, <Sfx text={word} at={{ x: mid.x + mid.w, y: mid.y + 30 }} size={46} rb={-8} />)
    b.ghost(1300, 460, <FlyingCard card={c.face(inst)} variant={variant} from={mid} to={slot} mode="in" dur={440} lift={0} ease="in" />)
    b.ghost(1740, 300, <HeldCard card={c.face(inst)} variant={variant} box={slot} squash>{glow}</HeldCard>)
    risenAt.set(inst, slot)
    return 1900
  }
  const card = inst ? findPrefix(c.now, 'table:' + inst + '@')?.[1] : undefined
  if (!card) return 0
  b.ghost(0, 700, <Ring at={centre(card)} size={card.w * 1.6} tone="mystic" dur={480} />)
  b.ghost(120, 900, <Sfx text={word} at={top(card)} size={34} rb={-8} />)
  return 700
}

function leaveHand(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  // Milled off the top of a deck: it lifts off the deck, turns over on the way and lands on the pile. It used to
  // appear face up wherever the last card had been read and fly from there (the user, 2026-11-30: "just bad").
  if (e.kind === 'discard' && e.from === 'deck') return millBeat(b, e)
  // a card a choice showed you in full (the top of your deck): that card, from there
  const shown = c.prev.get('shown:' + inst)
  const from = c.prev.get(A.hand(inst)) ?? shown ?? c.prev.get(A.cover)
  const to = e.kind === 'topdeck' ? c.now.get(A.deck) : discardOf(c, e.by)
  if (!from || !to) return 0
  b.sfx(0, e.kind === 'topdeck' ? 'topdeck' : 'discard')
  if (shown && !c.prev.get(A.hand(inst))) {
    b.ghost(0, 560, <FlyingCard card={c.face(inst)} variant="full" from={from} to={small(to)} mode="out" dur={520} lift={50} r0={-14} />)
    if (c.now.has(A.discard)) b.kick(520, A.discard, 'slam', 200, 'snap', { '--k': 1.4, '--ra': '0deg', '--rb': '0deg' })
    return 720
  }
  const chip = e.source ? c.now.get('ability:' + e.source) : undefined
  if (c.night && chip && e.by === c.me) {
    const cp = centre(chip)
    b.ghost(120, 320, <FlyingCard card={c.face(inst)} from={from} to={boxAt(cp, 10, 14)} mode="out" dur={300} ease="in" />)
    b.kick(420, 'ability:' + e.source, 'pop', 260, 'snap', { '--kp': 1.15 })
    b.ghost(420, 420, <Motes at={cp} n={8} spread={26} tone="#7fbf6a" />)
    b.ghost(440, 300, <GlyphFlight from={cp} to={centre(to)} dur={260} size={14} />)
    b.kick(700, to === c.now.get(A.discard) ? A.discard : A.yourHand, 'slam', 200, 'snap', { '--k': 1.4, '--ra': '0deg', '--rb': '0deg' })
    return 760
  }
  b.ghost(0, 460, <FlyingCard card={c.face(inst)} from={from} to={small(to)} mode="out" dur={420} />)
  // Blackest Night (SPEC §5, When discarded fires): its effect in a gold tag over the pile
  const wd = e.kind === 'discard' && e.by === c.me ? whenDiscarded(inst.split('#')[0]) : undefined
  if (wd) { b.ghost(300, 900, <FloatTag text={wd} at={top(to)} />); return 820 }
  return 460
}

/** A card milled off the top of a deck. Yours: from your deck to your pile, turning over in flight, the pile slamming
 *  as it lands (Madness's slam follows on its own beat). Someone else's: their seat pops. */
function millBeat(b: Beat, e: DcMotionEntry) {
  const c = b.c, inst = e.card!
  const deck = e.by === c.me ? c.prev.get(A.deck) ?? c.now.get(A.deck) : undefined
  const pile = e.by === c.me ? c.now.get(A.discard) : undefined
  b.sfx(0, 'discard')
  if (!deck || !pile) {
    if (e.by !== c.me && seatOf(c, e.by)) b.kick(0, A.seat(e.by), 'pop', 200, 'snap')
    return 200
  }
  // card-shaped, whatever shape the deck and pile anchors are (on the hand screen they're thin count strips)
  const W = 56, H = 80
  const land = boxAt(centre(pile), W, H)
  const DUR = 520
  b.ghost(0, DUR + 180, <MillCard card={c.face(inst)} from={boxAt(centre(deck), W, H)} to={land} dur={DUR} />)
  b.kick(0, A.deck, 'pop', 160, 'snap', { '--kp': 0.92 })
  b.kick(Math.round(DUR * 0.35), A.discard, 'slam', 200, 'snap', { '--k': 1.25, '--ra': '0deg', '--rb': '0deg' })
  return Math.round(DUR * 0.7)
}

// ── The pass's beats (final_A/dc-pass MOTION_ROUNDS_AB.md 11, 14, 15; MOTION_ROUND_W.md W7, W11) ──

/** 14 · Madness: once the card has landed in your pile, MADNESS! slams over it and a red tag (the card and what it
 *  gives) flies from the pile to the burst. Two in a row: the second pops ×2 rather than a second word. */
function madnessBeat(b: Beat, e: DcMotionEntry, nth: number, wait = 0) {
  const c = b.c
  const pile = c.now.get(A.discard)
  if (!pile || !e.card) return 0
  const at = 420 + wait + nth * 560
  b.kick(at, A.discard, 'pop', 200, 'snap')
  // the card bounces back out of the pile and drops in
  b.kick(at + 60, A.discard, 'jolt', 200, 'snap', { '--y': '-10px' })
  b.ghost(at + 60, 900, <Sfx text={nth ? 'MADNESS! ×2' : 'MADNESS!'} at={top(pile)} size={nth ? 30 : 38} rb={-8} />)
  const burst = c.now.get(A.burst)
  if (burst && e.by === c.me) {
    b.ghost(at + 300, 520, <TravelTag text={c.face(e.card).name.toUpperCase() + ' · MADNESS'} from={centre(pile)} to={centre(burst)} dur={320} />)
    b.kick(at + 620, A.burst, 'pop', 200, 'snap')
  }
  return at + 820
}

/** 15 · A Haunt goes off: a lantern ring round your Crypt count and the Haunt rising off it, then its +N tag to the
 *  burst; a card in play going off (an Ongoing Location) pops where it is. */
function hauntBeat(b: Beat, e: DcMotionEntry) {
  const c = b.c
  if (!e.card || e.by !== c.me) return 0
  const crypt = c.now.get('crypt')
  const text = c.face(e.card).text ?? ''
  // W1 · Fallen: the card is in your Crypt; FALLEN! over it and its ink tag to the burst
  if (crypt && /Fallen —/.test(text)) {
    b.ghost(160, 520, <Ring at={centre(crypt)} size={crypt.w * 1.1} tone="gold" dur={520} />)
    b.ghost(680, 900, <Sfx text="FALLEN!" at={top(crypt)} size={38} rb={-8} />)
    const burst = c.now.get(A.burst)
    if (burst) b.ghost(880, 420, <TravelTag text={c.face(e.card).name.toUpperCase()} from={centre(crypt)} to={centre(burst)} dur={320} dark />)
    return 1200
  }
  const haunt = /Haunt —/.test(text)
  if (!crypt || !haunt) return 0
  b.ghost(0, 520, <Ring at={centre(crypt)} size={crypt.w * 1.1} tone="mystic" dur={400} />)
  b.ghost(0, 700, <FloatTag text={'HAUNT · ' + c.face(e.card).name.toUpperCase()} at={top(crypt)} />)
  b.kick(0, 'crypt', 'pop', 200, 'snap')
  const burst = c.now.get(A.burst)
  if (burst) b.ghost(360, 420, <TravelTag text="+1" from={centre(crypt)} to={centre(burst)} dur={320} />)
  return 700
}

/** W11 · The Line-Up moves on: the oldest card leaves toward the main deck; the refill prints the new one in. */
function sweepBeat(b: Beat, e: DcMotionEntry) {
  const c = b.c
  if (!e.card || e.slot === undefined) return 0
  const from = c.prev.get(A.lineUp(e.slot))
  const to = c.now.get(A.mainDeck) ?? c.now.get(A.kick)
  if (!from) return 0
  b.sfx(0, 'lineupSweep')
  if (to) b.ghost(0, 520, <FlyingCard card={c.face(e.card)} variant={from.w > 150 ? 'row' : 'mini'} from={from} to={small(to)} mode="out" dur={480} lift={20} />)
  b.ghost(0, 900, <FloatTag text={e.by ? "CYCLED" : "NEXT OUT"} at={top(from)} dark />)
  return 520
}

/** W7 · Your commander is knocked out: KNOCKED OUT! over the screen and the +2 on its place. */
function knockedOut(b: Beat, e: DcMotionEntry) {
  const c = b.c
  const mid = { x: viewW() / 2, y: viewH() * 0.4 }
  b.ghost(0, 1100, <Sfx text="KNOCKED OUT!" at={mid} size={48} rb={-8} out={900} />)
  const place = c.now.get('cmd')
  if (place) b.ghost(400, 900, <FloatTag text="CALL +1" at={top(place)} />)
  return e.by === c.me ? 1100 : 600
}

/** W6 · Calling your commander: dim, it grows out of its place to the middle, CALLED!, holds, then back to its place.
 *  Other phones: their crown pops. */
function calledBeat(b: Beat, e: DcMotionEntry) {
  const c = b.c
  if (!e.card) return 0
  // each War of Light commander (wlc…) has its own call, which owns the moment: the comic word CALLED! stays silent
  // under it. Anything else called keeps its corps' ring and the word.
  const id = e.card.split('#')[0]
  if (/^wlc[A-Z]/.test(id)) { b.hush('called'); b.sfx(0, commanderCue(id)) } else b.sfx(0, ringCue(c.face(e.card).corps ?? 'green'))
  // other phones: the crown pops on the call's hit
  if (e.by !== c.me) { b.kick(300, A.seat(e.by), 'pop', 160, 'snap'); return 600 }
  const place = c.now.get('cmd') ?? c.prev.get('cmd')
  const w = Math.min(230, viewW() * 0.58), mid = boxAt({ x: viewW() / 2, y: viewH() * 0.42 }, w, Math.round(w * 1.4))
  b.ghost(0, 1560, <div className="dc-anim dc-fade-in" style={{ position: 'absolute', inset: 0, background: 'rgba(43,33,25,.5)', ['--d' as string]: '200ms' }} />)
  if (place) b.ghost(90, 440, <FlyingCard card={c.face(e.card)} variant="full" from={place} to={mid} mode="in" dur={420} lift={20} ease="out" />)
  b.ghost(510, 690, <HeldCard card={c.face(e.card)} variant="full" box={mid} />)
  b.ghost(300, 1000, <Sfx text="CALLED!" at={{ x: mid.x + mid.w * 0.8, y: mid.y + 20 }} size={46} rb={-8} />)
  if (place) b.ghost(1200, 380, <FlyingCard card={c.face(e.card)} variant="full" from={mid} to={place} mode="out" dur={360} lift={0} />)
  if (place) b.kick(1560, 'cmd', 'squash', 200, 'snap')
  return 1760
}

/** W2 · Reborn: a white ring round your Crypt count, the card rising out of it to your hand (or deck); REBORN! when it
 *  has Reborn, its white tag to the burst. */
function rebornBeat(b: Beat, e: DcMotionEntry) {
  const c = b.c
  if (!e.card || e.by !== c.me) return 0
  const crypt = c.now.get('crypt')
  if (!crypt) return 0
  b.ghost(0, 460, <Ring at={centre(crypt)} size={crypt.w * 1.15} tone="puff" dur={400} />)
  const to = c.now.get(A.hand(e.card)) ?? c.now.get(A.deck)
  if (to) b.ghost(120, 520, <FlyingCard card={c.face(e.card)} variant={to.w > 120 ? 'tile' : 'mini'} from={small(crypt)} to={to} mode="in" dur={480} lift={90} ease="out" />)
  if (/Reborn —/.test(c.face(e.card).text ?? '')) {
    b.ghost(260, 900, <Sfx text="REBORN!" at={top(crypt)} size={36} rb={-8} />)
    const burst = c.now.get(A.burst)
    if (burst) b.ghost(720, 420, <TravelTag text={c.face(e.card).name.toUpperCase()} from={centre(crypt)} to={centre(burst)} dur={320} />)
    return 1040
  }
  return 640
}

/** W3 · A Black Lantern side comes back as its hero: dark side up to the middle, the quick turn (260) to the hero,
 *  RESTORED!, then into its hand tile. */
function restoredBeat(b: Beat, e: DcMotionEntry) {
  const c = b.c
  if (!e.card || !e.to || e.by !== c.me) return 0
  const hero = e.to + '#' + e.card.split('#')[1]
  const crypt = c.now.get('crypt') ?? c.prev.get('crypt')
  const w = Math.min(230, viewW() * 0.58), mid = boxAt({ x: viewW() / 2, y: viewH() * 0.42 }, w, Math.round(w * 1.4))
  b.ghost(0, 1300, <div className="dc-anim dc-fade-in" style={{ position: 'absolute', inset: 0, background: 'rgba(43,33,25,.45)', ['--d' as string]: '200ms' }} />)
  if (crypt) b.ghost(0, 440, <FlyingCard card={c.face(e.card)} variant="full" from={small(crypt)} to={mid} mode="in" dur={420} lift={30} ease="out" />)
  b.ghost(420, 260, <div className="dc-anim dc-flip-a dc-ease-in" style={{ position: 'absolute', left: mid.x, top: mid.y, width: mid.w, ['--d' as string]: '120ms' }}><HeldCard card={c.face(e.card)} variant="full" box={{ x: 0, y: 0, w: mid.w, h: mid.h }} /></div>)
  b.ghost(560, 760, <div className="dc-anim dc-flip-b dc-ease-out" style={{ position: 'absolute', left: mid.x, top: mid.y, width: mid.w, boxShadow: '0 0 28px #fff', borderRadius: 8, ['--d' as string]: '140ms' }}><HeldCard card={c.face(hero)} variant="full" box={{ x: 0, y: 0, w: mid.w, h: mid.h }} /></div>)
  b.ghost(700, 900, <Sfx text="RESTORED!" at={{ x: mid.x + mid.w * 0.8, y: mid.y + 20 }} size={42} rb={-8} />)
  const to = c.now.get(A.hand(hero))
  if (to) b.ghost(1300, 500, <FlyingCard card={c.face(hero)} variant="full" from={mid} to={to} mode="in" dur={480} lift={20} />)
  return 1800
}
