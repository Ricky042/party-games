// War of Light ML bot (docs/ml.md "Habits"): a checklist of how a net handles the things it has been weak at (the
// Super-Villains' passives, buying for its commander, its last turn), counted over self-play games. Everything here is
// plain counters: a watcher fed the states a game goes through and the moves the bot chose, sums that add up across
// games and workers, and the tables written from them. habitsRun.ts plays the games. Pure, tested.
import { WL_HEROES } from '../../../data/dcWolCards'
import type { DcState } from '../../../types/dc'
import { baseId, cardOf } from '../../../utils/dc/core'
import type { Move } from '../../../utils/dc/bots/types'
import { suits } from '../../../utils/dc/ml/features'
import { WL_RULES } from '../../../utils/dc/wol'
import { wolPassive } from '../../../utils/dc/wolPassives'

export type Sums = Record<string, number>

export function addSums(into: Sums, more: Sums): Sums {
  for (const [k, v] of Object.entries(more)) into[k] = (into[k] ?? 0) + v
  return into
}

const isWeakness = (c: string) => cardOf(c).type === 'weakness'
/** A card that makes no Power: what a possessed player can lead with at no cost. */
const isDud = (c: string) => isWeakness(c) || baseId(c) === 'vulnerability'

interface Turn {
  pid: string
  sv: string
  clock0: number
  hand0: string[]
  fedOffered: boolean
  fed: boolean
  weakSeen: Set<string>
  weakPassed: Set<string>
  locked: boolean
  hand: number
  clock: number
  possessed: boolean
  led?: string
  siphoned: boolean
  strikeOffered: boolean
  struck: boolean
  cryptOffered: boolean
  cryptBought: boolean
}

/** One game watched: `state` after every move, `chose` at every move a seat's bot picked, `end` once it is over (a last
 *  turn the game's end cut short isn't counted: it had no time to finish). */
export class HabitWatch {
  private readonly sums: Sums
  private turn: Turn | null = null
  private seen = 0
  /** the Power each seat had left when its latest turn was last seen going on */
  readonly leftover: Record<string, number> = {}

  constructor(sums: Sums) { this.sums = sums }

  private add(k: string, v = 1) { this.sums[k] = (this.sums[k] ?? 0) + v }

  state(st: DcState) {
    for (const e of st.log) {
      if (e.n <= this.seen) continue
      this.seen = e.n
      if (e.kind === 'turn') {
        this.close()
        const hand = [...(st.players[e.by]?.hand ?? [])]
        this.turn = { pid: e.by, sv: wolPassive(st) ?? 'none', clock0: st.wlClock ?? 0, hand0: hand, fedOffered: false, fed: false, weakSeen: new Set(), weakPassed: new Set(),
          locked: false, hand: hand.length, clock: st.wlClock ?? 0, possessed: false, siphoned: false, strikeOffered: false, struck: false, cryptOffered: false, cryptBought: false }
        continue
      }
      const t = this.turn
      if (!t || e.by !== t.pid) continue
      if (e.kind === 'pass' && e.card && isWeakness(e.card)) { t.weakSeen.add(e.card); t.weakPassed.add(e.card) }
      if (e.kind === 'play' && e.card && t.led === undefined) t.led = e.card
      if (e.kind === 'keyword' && e.note === 'clock') t.locked = true
      if (e.kind === 'keyword' && e.note === 'possessed') t.possessed = true
      if (e.kind === 'keyword' && e.note === 'siphon') t.siphoned = true
    }
    const now = st.turn
    if (!now || now.ending) return
    this.leftover[now.pid] = now.power
    const t = this.turn
    if (!t || now.pid !== t.pid) return
    const hand = st.players[now.pid].hand
    for (const c of hand) if (isWeakness(c)) t.weakSeen.add(c)
    t.hand = hand.length
    t.clock = st.wlClock ?? 0
  }

  /** What `pid`'s bot was offered, and what it chose. */
  chose(pid: string, legal: readonly Move[], move: Move | 'wait' | null | undefined) {
    const t = this.turn
    if (!t || t.pid !== pid) return
    for (const m of legal) {
      if (m.kind === 'ability' && m.key === 'pv:feed') t.fedOffered = true
      if (m.kind === 'ability' && m.key === 'pv:strike') t.strikeOffered = true
      if (m.kind === 'buy' && m.buy.from === 'crypt') t.cryptOffered = true
    }
    if (!move || move === 'wait') return
    if (move.kind === 'ability' && move.key === 'pv:feed') t.fed = true
    if (move.kind === 'ability' && move.key === 'pv:strike') t.struck = true
    if (move.kind === 'buy' && move.buy.from === 'crypt') t.cryptBought = true
  }

  private close() {
    const t = this.turn
    this.turn = null
    if (!t) return
    if (t.sv === 'butcher') {
      if (t.fedOffered) { this.add('butcher.offered'); if (t.fed) this.add('butcher.fed') }
      if (t.hand0.some(isWeakness)) { this.add('butcher.weakTurns'); if (t.fed) this.add('butcher.weakFed') }
    }
    if (t.sv === 'atrocitus') { this.add('atrocitus.weakCards', t.weakSeen.size); this.add('atrocitus.passed', t.weakPassed.size) }
    if (t.sv === 'krona') {
      if (t.clock0 + t.hand0.length >= WL_RULES.kronaClock) { this.add('krona.reach'); if (t.locked) this.add('krona.reachLocked') }
      // (a turn that played nothing doesn't count: Krona resets the clock after it)
      if (!t.locked && t.led !== undefined && t.clock >= WL_RULES.kronaClock - 1) { this.add('krona.edge'); if (t.hand > 0) this.add('krona.edgeHeld') }
    }
    if (t.possessed && t.led !== undefined) {
      this.add('parallax.turns')
      if (!t.siphoned) this.add('parallax.safe')
      if (t.hand0.some(isDud)) { this.add('parallax.dudTurns'); if (isDud(t.led)) this.add('parallax.dudLed') }
    }
    if (t.sv === 'antiMonitor' && t.strikeOffered) { this.add('antiMonitor.offered'); if (t.struck) this.add('antiMonitor.used') }
    if (t.sv === 'nekron' && t.cryptOffered) { this.add('nekron.offered'); if (t.cryptBought) this.add('nekron.bought') }
  }
}

/** A seat as its game ended: runGame's stats and what it held. */
export interface SeatEnded {
  hero: string
  /** [own turn, card id or 'vp' / 'sv' / '?', Power] a purchase */
  buys: readonly (readonly [number, string, number])[]
  /** own turn the commander was first called (-1: never) */
  called: number
  /** [Super-Villain, 1 a weapon, 0 a trophy] */
  spoils: readonly (readonly [string, number])[]
  weaknesses: number
  /** Power left unspent on its last turn */
  leftover: number
}

const commanderOfHero = new Map(WL_HEROES.map(h => [h.id, h.cmd]))

/** A finished game's seats into the sums. */
export function tallySeats(sums: Sums, seats: readonly SeatEnded[]) {
  const add = (k: string, v = 1) => { sums[k] = (sums[k] ?? 0) + v }
  for (const s of seats) {
    add('seats')
    if (s.called >= 0) { add('called.seats'); add('called.turn', s.called) }
    add('last.power', s.leftover)
    if (s.leftover > 0) add('last.any')
    add('spoils.all', s.spoils.length)
    add('spoils.trophy', s.spoils.filter(([, w]) => !w).length)
    add('weakness.end', s.weaknesses)
    const cards = s.buys.map(b => b[1]).filter(id => id !== 'vp' && id !== 'sv' && id !== '?')
    // by card, to set the user's buying against (ml/wolml/tapes.py)
    for (const id of cards) add(`buy.${id}`)
    // each commander's cards, bought by the seat that has it and by the seats that don't
    for (const [hero, cmd] of commanderOfHero) {
      const who = hero === s.hero ? 'own' : 'other'
      add(`cmd.${hero}.${who}Buys`, cards.length)
      add(`cmd.${hero}.${who}`, cards.reduce((a, id) => a + suits(id, cmd), 0))
    }
  }
}

export interface Habits { games: number; errors: number; firstIssue?: string; sums: Sums }

const MEASURES: readonly { label: string; num: string; den: string; as: 'share' | 'mean' }[] = [
  { label: 'Butcher: fed him, of turns it could', num: 'butcher.fed', den: 'butcher.offered', as: 'share' },
  { label: 'Butcher: fed him, of turns it began holding a Weakness', num: 'butcher.weakFed', den: 'butcher.weakTurns', as: 'share' },
  { label: 'Atrocitus: Weaknesses it held that it played on', num: 'atrocitus.passed', den: 'atrocitus.weakCards', as: 'share' },
  { label: 'Krona: struck the clock, of turns its hand could reach it', num: 'krona.reachLocked', den: 'krona.reach', as: 'share' },
  { label: 'Krona: held cards back, ending one short', num: 'krona.edgeHeld', den: 'krona.edge', as: 'share' },
  { label: 'Parallax: possessed, led with a card that gave no Power away', num: 'parallax.safe', den: 'parallax.turns', as: 'share' },
  { label: 'Parallax: possessed with a Weakness or Vulnerability, led with it', num: 'parallax.dudLed', den: 'parallax.dudTurns', as: 'share' },
  { label: 'Anti-Monitor: struck, of turns it could', num: 'antiMonitor.used', den: 'antiMonitor.offered', as: 'share' },
  { label: 'Nekron: bought from a Crypt, of turns it could', num: 'nekron.bought', den: 'nekron.offered', as: 'share' },
  { label: 'Commander called, share of seats', num: 'called.seats', den: 'seats', as: 'share' },
  { label: '…on own turn', num: 'called.turn', den: 'called.seats', as: 'mean' },
  { label: 'Last turn: Power left unspent', num: 'last.power', den: 'seats', as: 'mean' },
  { label: 'Last turn: left any Power', num: 'last.any', den: 'seats', as: 'share' },
  { label: 'Super-Villains kept as trophies', num: 'spoils.trophy', den: 'spoils.all', as: 'share' },
  { label: 'Weaknesses held at the end, a seat', num: 'weakness.end', den: 'seats', as: 'mean' },
]

/** How much more often a hero's seat buys the cards its commander likes than other seats buy those same cards (1: no
 *  more often), or null when there's nothing to compare. */
export function commanderLift(sums: Sums, hero: string): number | null {
  const own = sums[`cmd.${hero}.own`] ?? 0, ownBuys = sums[`cmd.${hero}.ownBuys`] ?? 0
  const other = sums[`cmd.${hero}.other`] ?? 0, otherBuys = sums[`cmd.${hero}.otherBuys`] ?? 0
  return ownBuys && other && otherBuys ? (own / ownBuys) / (other / otherBuys) : null
}

export function meanLift(sums: Sums): number | null {
  const all = WL_HEROES.map(h => commanderLift(sums, h.id)).filter((x): x is number => x !== null)
  return all.length ? all.reduce((a, b) => a + b, 0) / all.length : null
}

const cell = (h: Habits, m: (typeof MEASURES)[number]) => {
  const num = h.sums[m.num] ?? 0, den = h.sums[m.den] ?? 0
  return !den ? '-' : m.as === 'share' ? `${((100 * num) / den).toFixed(0)}% of ${den}` : (num / den).toFixed(2)
}
const times = (x: number | null) => (x === null ? '-' : `${x.toFixed(2)}×`)
const LIFT_ROW = 'Buying for its commander (mean over the commanders)'
const LIFT_NOTE = 'Buying for its commander: how much more often the seat buys the cards its commander likes than other seats buy those cards (1.00× is no more often).'

/** The checklist's rows over some nets, a column each. */
function table(first: string, all: readonly { name: string; h: Habits }[], lines: readonly [string, (h: Habits) => string][]): string[] {
  return [`| ${first} | ${all.map(a => a.name).join(' | ')} |`, `|${' --- |'.repeat(all.length + 1)}`, ...lines.map(([label, of]) => `| ${label} | ${all.map(a => of(a.h)).join(' | ')} |`)]
}
const habitLines: [string, (h: Habits) => string][] = [...MEASURES.map(m => [m.label, (h: Habits) => cell(h, m)] as [string, (h: Habits) => string]), [LIFT_ROW, h => times(meanLift(h.sums))]]

/** The checklist as tables: this net, beside the champion before it and the starting net (c000) when there are. */
export function habitsMd(cur: Habits, prev?: Habits, base?: Habits): string {
  const all = [{ name: 'this', h: cur }, ...(prev ? [{ name: 'champion before', h: prev }] : []), ...(base ? [{ name: 'c000', h: base }] : [])]
  return [
    ...table('Habit', all, habitLines), '', LIFT_NOTE, '',
    ...table('Commander', all, WL_HEROES.map(hero => [cardOf(hero.cmd).name, (h: Habits) => times(commanderLift(h.sums, hero.id))])),
    '',
    `${cur.games} games of self-play, best moves${cur.errors ? `; ${cur.errors} with a problem, left out (${cur.firstIssue})` : ''}.`,
  ].join('\n')
}

/** The checklist champion by champion, the newest `last` of them and the first. */
export function habitsTrendMd(rows: readonly (Habits & { label: string })[], last = 8): string {
  const shown = rows.length > last + 1 ? [rows[0], ...rows.slice(-last)] : rows
  return ['# Habits, champion by champion', '', ...table('Habit', shown.map(h => ({ name: h.label, h })), habitLines), '', LIFT_NOTE].join('\n')
}
