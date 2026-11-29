// War of Light ML bot (docs/ml.md): what the winning seats did differently, from eval rows (pool.ts, detail 1 or more):
// the cards, pairs of cards and commanders a net's seats did best with, and what it buys more of than the seats beside
// it (the yardstick's card table and the rivals' discovery reports). An early warning, not a verdict: a card a winning
// seat owns may be there because it was winning. Pure, tested.
import { dcCard } from '../../../data/dcCards'
import { WL_HEROES } from '../../../data/dcWolCards'
import { cardOf } from '../../../utils/dcLogic'
import { cardKeywords } from '../../../utils/dc/ml/features'
import { ENGINES, engineWeight, type EngineName } from '../../../utils/dc/ml/styles'
import type { Row, SeatRow } from '../pool'
import { styleMd, styleOf } from './style'

export interface Lift {
  id: string
  /** seats that had it (a card or a pair: ended the game owning it) */
  seats: number
  /** their mean win share in fair shares (a fair seat takes 1), less that of all the seats picked */
  lift: number
}

/** A seat's win share in fair shares, so the player counts add up. */
export const winIndex = (row: Row, seat: SeatRow) => seat.w * row.n

/** Cards a seat is dealt or handed, not ones it chose. */
const chosen = (id: string) => id !== 'weakness' && !id.startsWith('wlSv')

/** Key → how the picked seats having it did beside all the picked seats, best first. Keys fewer than `minSeats` of them
 *  had are left out, and games with a problem. */
function liftsBy(rows: readonly Row[], pick: (s: SeatRow) => boolean, keys: (s: SeatRow) => Iterable<string>, minSeats: number): Lift[] {
  const found = new Map<string, { seats: number; sum: number }>()
  let seats = 0, sum = 0
  for (const r of rows) {
    if (r.issue) continue
    for (const s of r.s) {
      if (!pick(s)) continue
      const w = winIndex(r, s)
      seats += 1; sum += w
      for (const id of keys(s)) {
        const c = found.get(id) ?? { seats: 0, sum: 0 }
        c.seats += 1; c.sum += w
        found.set(id, c)
      }
    }
  }
  return [...found].filter(([, c]) => c.seats >= minSeats).map(([id, c]) => ({ id, seats: c.seats, lift: c.sum / c.seats - sum / seats }))
    .sort((a, b) => b.lift - a.lift || a.id.localeCompare(b.id))
}

const ownChosen = (s: SeatRow) => [...new Set(s.own ?? [])].filter(chosen)

/** Card → how the picked seats that ended owning it did. */
export function cardLifts(rows: readonly Row[], pick: (s: SeatRow) => boolean, minSeats = 40): Lift[] {
  return liftsBy(rows, pick, ownChosen, minSeats)
}

/** Two cards (their ids with a + between) → how the picked seats that ended owning both did. */
export function pairLifts(rows: readonly Row[], pick: (s: SeatRow) => boolean, minSeats = 40): Lift[] {
  return liftsBy(rows, pick, s => {
    const own = ownChosen(s).sort()
    return own.flatMap((a, i) => own.slice(i + 1).map(b => `${a}+${b}`))
  }, minSeats)
}

/** Commander (its hero's id) → how the picked seats that had it did. */
export function commanderLifts(rows: readonly Row[], pick: (s: SeatRow) => boolean, minSeats = 10): Lift[] {
  return liftsBy(rows, pick, s => [s.h], minSeats)
}

export interface BuyShare {
  key: string
  /** the share of each side's cards bought that have it */
  mine: number
  theirs: number
}

/** What the picked seats bought more or less of than the other seats, by a card's keywords or colour: of the cards each
 *  side bought (Victory Points and Super-Villains aside), the share that have it. Furthest apart first. */
export function buyShares(rows: readonly Row[], pick: (s: SeatRow) => boolean, other: (s: SeatRow) => boolean, keys: (id: string) => Iterable<string>): BuyShare[] {
  const side = (who: (s: SeatRow) => boolean) => {
    const counts = new Map<string, number>()
    let cards = 0
    for (const r of rows) {
      if (r.issue) continue
      for (const s of r.s) {
        if (!who(s)) continue
        for (const [, id] of s.st?.buys ?? []) {
          if (id === 'vp' || id === 'sv' || id === '?') continue
          cards += 1
          for (const k of keys(id)) counts.set(k, (counts.get(k) ?? 0) + 1)
        }
      }
    }
    return { counts, cards: cards || 1 }
  }
  const a = side(pick), b = side(other)
  return [...new Set([...a.counts.keys(), ...b.counts.keys()])]
    .map(key => ({ key, mine: (a.counts.get(key) ?? 0) / a.cards, theirs: (b.counts.get(key) ?? 0) / b.cards }))
    .sort((x, y) => Math.abs(y.mine - y.theirs) - Math.abs(x.mine - x.theirs) || x.key.localeCompare(y.key))
}

export const keywordsOf = (id: string): Iterable<string> => cardKeywords(id)
export const colourOf = (id: string): string[] => {
  const colour = dcCard(id).wl?.colour
  return colour ? [colour] : []
}
/** The engines a card is one of the own cards of (its partners aside, which nearly half the cards are). */
export const engineOf = (id: string): string[] => (Object.keys(ENGINES) as EngineName[]).filter(e => engineWeight(e, id) === 1)

const nameOf = (id: string) => { try { return cardOf(id).name } catch { return id } }
const commanderName = (hero: string) => { const h = WL_HEROES.find(x => x.id === hero); return h ? nameOf(h.cmd) : hero }
const BEST = 12, WORST = 8

/** A discovery report's body: how `cand` plays beside `vs`, what it buys more of, and what its seats did best and worst
 *  with. `minSeats`: for a card or a pair to be listed. */
export function discoveryMd(rows: readonly Row[], cand: string, vs: string, minSeats = 40): string {
  const mine = (s: SeatRow) => s.b === cand, theirs = (s: SeatRow) => s.b === vs
  const pct = (x: number) => `${(100 * x).toFixed(0)}%`
  const shares = (title: string, all: BuyShare[]) => [`### ${title}`, '',
    ...(all.length ? [`| | ${cand} | ${vs} |`, '| --- | --- | --- |', ...all.map(x => `| ${x.key} | ${pct(x.mine)} | ${pct(x.theirs)} |`)] : ['No cards bought.']), '']
  const lifts = (title: string, all: Lift[], name: (k: string) => string, least: number) => {
    const table = (xs: Lift[]) => ['| | lift | seats |', '| --- | --- | --- |', ...xs.map(l => `| ${name(l.id)} | ${l.lift >= 0 ? '+' : ''}${l.lift.toFixed(2)} | ${l.seats} |`)]
    const worst = all.slice(BEST).slice(-WORST).reverse()
    return [`### ${title}`, '', ...(all.length ? ['**Best:**', '', ...table(all.slice(0, BEST)), ...(worst.length ? ['', '**Worst:**', '', ...table(worst)] : [])]
      : [`None had by ${least} of its seats.`]), '']
  }
  return [
    `## How it plays, beside ${vs}`, '', styleMd(styleOf(rows, cand), styleOf(rows, vs), vs), '',
    ...shares('Keywords: share of the cards bought that have each', buyShares(rows, mine, theirs, keywordsOf)),
    ...shares('Colours: share of the cards bought', buyShares(rows, mine, theirs, colourOf)),
    ...shares('Engines: share of the cards bought that are each engine\'s own', buyShares(rows, mine, theirs, engineOf)),
    `A lift is how ${cand}'s seats that had it did beside all its seats, in fair shares of a win (0.10: a tenth of a fair seat's chance more). A seat that is winning buys more and better.`, '',
    ...lifts('Commanders', commanderLifts(rows, mine), commanderName, 10),
    ...lifts('Cards', cardLifts(rows, mine, minSeats), nameOf, minSeats),
    ...lifts('Pairs of cards', pairLifts(rows, mine, minSeats), k => k.split('+').map(nameOf).join(' + '), minSeats),
  ].join('\n').trimEnd()
}
