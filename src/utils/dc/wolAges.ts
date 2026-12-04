// Lantern Ages (docs/games/wol-ages.md): War of Light drafted 7 Wonders Duel's way. Each Age deals a structure of cards
// (rows centred in a span six cards wide, each row one card longer or shorter than the next, so a card sits half a card
// over the two below it); a card is covered by the cards in the row below that overlap it. The structure's uncovered
// cards are the Line-Up, slot for slot (`st.lineUp[i]` is slot i's card while it is uncovered, '' otherwise), so every
// War of Light card effect, the bots, the motion and the saving keep working unchanged.
//   Takes: at most AGES_RULES.takes cards a turn come out of the structure by buying or Salvaging (cards gained by an
//   effect don't count). Salvage: send an uncovered card to the destroyed pile for +AGES_RULES.salvage Power. The
//   structure erodes: at the end of a turn in which no card left it, the card uncovered longest goes to the destroyed
//   pile. An empty structure at the end of a turn deals the next Age; Age III empty starts the last round.
// Imports core, bn and the data only inside functions (core imports this module).
import type { DcState, WlPyrSlot } from '../../types/dc'
import { WL_MAIN_DECK } from '../../data/dcWolCards'
import { P, cardOf, canAct, clone, copiesOf, log, run, shuffle, takeFromLineUp } from './core'
import { bnBump, bnMem } from './bn'
import { passiveClaimSwept } from './wolPassives'
import { srOn, srRaidable } from './saltroad'

/** The mode's numbers, in one place so the simulator can change them (src/sim/dc/patch.ts's way). */
export const AGES_RULES = { takes: 2, salvage: 2, svInGame: 8 }

/** Each player count's three structures: row lengths, top to bottom. No row wider than 6, no more than 6 rows. */
export const AGES_SHAPES: Record<2 | 3 | 4 | 5, [number[], number[], number[]]> = {
  2: [[3, 4, 5], [5, 4, 3], [2, 3, 2, 3, 2]],
  3: [[3, 4, 5, 6], [6, 5, 4, 3], [4, 3, 4, 3, 4]],
  4: [[2, 3, 4, 5, 6, 5], [5, 6, 5, 4, 3, 2], [4, 5, 4, 5, 4, 3]],
  5: [[3, 4, 5, 6, 5, 6], [6, 5, 6, 5, 4, 3], [5, 4, 5, 4, 5, 6]],
}
/** The span every row is centred in, in cards. */
export const AGES_SPAN = 6

const seatsKey = (n: number) => Math.min(5, Math.max(2, n)) as 2 | 3 | 4 | 5
/** The row lengths of an Age's structure for n players. */
export const agesShape = (n: number, age: 1 | 2 | 3): number[] => AGES_SHAPES[seatsKey(n)][age - 1]
/** How many cards an Age deals for n players. */
export const agesSize = (n: number, age: 1 | 2 | 3) => agesShape(n, age).reduce((a, b) => a + b, 0)

/** An Age's slots without their cards: row, x, the slots covering each, face up (the bottom row, then every other). */
export function agesSlots(rows: number[]): Omit<WlPyrSlot, 'card'>[] {
  const out: Omit<WlPyrSlot, 'card'>[] = []
  rows.forEach((len, r) => {
    for (let i = 0; i < len; i++) {
      const up = (rows.length - 1 - r) % 2 === 0
      out.push({ row: r, x: (AGES_SPAN - len) / 2 + i, cover: [], ...(up ? { up: true as const } : {}) })
    }
  })
  for (const a of out) a.cover = out.flatMap((b, j) => (b.row === a.row + 1 && Math.abs(b.x - a.x) === 0.5 ? [j] : []))
  return out
}

// ── Reading the structure ───────────────────────────────────────────────────────────────────────────────────────

/** Whether slot i can be bought now: its card is still there and every card covering it has gone. */
export const agesOpen = (pyr: readonly WlPyrSlot[], i: number) => !!pyr[i] && !pyr[i].taken && pyr[i].cover.every(j => pyr[j]?.taken)
/** The cards still in the structure. */
export const agesLeft = (st: DcState) => (st.wlPyr ?? []).filter(x => !x.taken).length
/** Cards taken from the structure this turn (bought or Salvaged). */
export const agesTakes = (st: DcState) => bnMem(st, 'takes')
export const agesTakesLeft = (st: DcState) => Math.max(0, AGES_RULES.takes - agesTakes(st))
/** Whether any card left the structure this turn (bought, Salvaged, gained by an effect): no erosion then. */
export const agesAnyGone = (st: DcState) => bnMem(st, 'pyrGone') > 0
/** The uncovered card that has been uncovered longest: the next to erode. */
export const agesNextOut = (st: DcState): string | undefined => {
  const live = new Set(st.lineUp.filter(Boolean))
  return (st.wlOrder ?? []).find(c => live.has(c))
}
/** How many cards still cover slot i. */
export const agesCoveredBy = (pyr: readonly WlPyrSlot[], i: number) => (pyr[i]?.cover ?? []).filter(j => !pyr[j]?.taken).length

// ── The deal ────────────────────────────────────────────────────────────────────────────────────────────────────

function build(cards: string[], n: number, age: 1 | 2 | 3): WlPyrSlot[] {
  return agesSlots(agesShape(n, age)).map((s, i) => ({ card: cards[i], ...s }))
}

/** Lay out an Age's structure and make its uncovered cards the Line-Up. */
function lay(st: DcState, cards: string[], age: 1 | 2 | 3) {
  st.wlAge = age
  st.wlPyr = build(cards, st.seatOrder.length, age)
  st.lineUp = st.wlPyr.map((_, i) => (agesOpen(st.wlPyr!, i) ? st.wlPyr![i].card : ''))
  st.wlOrder = st.lineUp.filter(Boolean)
}

/** Deal all three Ages from the War of Light main deck: Age I the cards costing 3 or less, Age II those costing 4 or 5,
 *  Age III every card costing 6 or more topped up with cost-5 cards (kept out of Age II's pool first). The rest of the
 *  box, shuffled, is the main deck. */
export function agesDeal(s: DcState) {
  const n = s.seatOrder.length
  const all = shuffle(s, WL_MAIN_DECK.flatMap(c => copiesOf(c)))
  const cost = (c: string) => cardOf(c).cost
  const need = [1, 2, 3].map(a => agesSize(n, a as 1 | 2 | 3))
  const high = all.filter(c => cost(c) >= 6)
  const topUp = all.filter(c => cost(c) === 5).slice(0, Math.max(0, need[2] - high.length))
  const age3 = shuffle(s, [...high, ...topUp]).slice(0, need[2])
  const age1 = all.filter(c => cost(c) <= 3).slice(0, need[0])
  const age2 = all.filter(c => (cost(c) === 4 || cost(c) === 5) && !topUp.includes(c)).slice(0, need[1])
  const used = new Set([...age1, ...age2, ...age3])
  s.mainDeck = all.filter(c => !used.has(c))
  s.wlAgeNext = [age2, age3]
  lay(s, age1, 1)
}

// ── Keeping the Line-Up and the structure in step ───────────────────────────────────────────────────────────────

/** After any change (core.ts's run): an uncovered card no longer in the Line-Up has gone (bought, Salvaged, gained,
 *  eroded); a card whose last cover went turns face up at once (logged 'flip', so it can be bought this turn and undo
 *  stops there); the Line-Up is rebuilt from the structure. A card put into the Line-Up from elsewhere has no place in
 *  the structure: it goes to the bottom of the main deck. */
export function agesSync(st: DcState) {
  const pyr = st.wlPyr
  if (!st.wlAges || !pyr || st.phase !== 'playing') return
  const wasOpen = pyr.map((_, i) => agesOpen(pyr, i))
  const live = new Set(st.lineUp.filter(Boolean))
  const inPyr = new Set(pyr.map(x => x.card))
  for (const c of live) if (!inPyr.has(c)) st.mainDeck.push(c)
  let gone = 0
  pyr.forEach((x, i) => { if (wasOpen[i] && !live.has(x.card)) { x.taken = true; gone += 1 } })
  if (gone && st.turn) for (let k = 0; k < gone; k++) bnBump(st, 'pyrGone')
  const fresh: string[] = []
  pyr.forEach((x, i) => {
    if (wasOpen[i] || !agesOpen(pyr, i)) return
    if (!x.up) { x.up = true; log(st, 'flip', '', x.card, undefined, { slot: i }) }
    fresh.push(x.card)
  })
  st.lineUp = pyr.map((x, i) => (agesOpen(pyr, i) ? x.card : ''))
  const now = new Set(st.lineUp.filter(Boolean))
  st.wlOrder = [...(st.wlOrder ?? []).filter(c => now.has(c) && !fresh.includes(c)), ...fresh]
}

/** The end of a turn, in the refill's place: the structure erodes if nothing left it this turn, then an empty structure
 *  deals the next Age. False when Age III is empty (the game has reached its end; the round plays out). */
export function agesEndTurn(st: DcState): boolean {
  if (!st.wlAges || !st.wlPyr) return true
  agesSync(st)
  if (!agesAnyGone(st)) {
    const old = agesNextOut(st)
    if (old) {
      const slot = takeFromLineUp(st, old)
      if (!passiveClaimSwept(st, old, 'sweep')) st.destroyed.push(old)
      log(st, 'sweep', '', old, undefined, { slot, note: 'erode' })
      agesSync(st)
    }
  }
  if (st.wlPyr.some(x => !x.taken)) return true
  const next = (st.wlAgeNext ?? []).shift()
  if (!next || !next.length) return false
  const age = (Math.min(3, (st.wlAge ?? 1) + 1)) as 1 | 2 | 3
  lay(st, next, age)
  log(st, 'keyword', '', undefined, undefined, { note: 'age', count: age })
  return true
}

/** A buy from the structure uses a take (core.ts's buyCard). */
export function agesTook(st: DcState) {
  if (st.wlAges && st.turn) bnBump(st, 'takes')
}

// ── Salvage ─────────────────────────────────────────────────────────────────────────────────────────────────────

export const agesCanSalvage = (st: DcState, pid: string, inst: string) => !!st.wlAges && !!inst && canAct(st, pid)
  && !!st.turn && st.turn.pid === pid && !st.turn.ending && agesTakesLeft(st) > 0 && st.lineUp.includes(inst)

/** Salvage an uncovered card: it goes to the destroyed pile, its taker gets +salvage Power, and it uses a take. */
export function agesSalvage(st: DcState, pid: string, inst: string): DcState | null {
  if (!agesCanSalvage(st, pid, inst)) return null
  const s: DcState = clone(st)
  const slot = takeFromLineUp(s, inst)
  s.destroyed.push(inst)
  log(s, 'destroy', pid, inst, undefined, { from: 'lineUp', slot, note: 'salvage' })
  bnBump(s, 'takes')
  s.turn!.power += AGES_RULES.salvage
  run(s)
  return s
}

// ── One Attack each ─────────────────────────────────────────────────────────────────────────────────────────────

/** On your turn each foe can be the target of only one of your Attacks: the foes not yet attacked. */
export const agesUnshot = (st: DcState, pid: string, foes: string[]) =>
  ((st.wlAges || srOn(st)) && st.turn?.pid === pid ? foes.filter(f => !bnMem(st, 'shot:' + f)) : foes)
/** The foes this Attack reaches (the ones not yet attacked this turn), marked as attacked. */
export function agesAim(st: DcState, pid: string, foes: string[]): string[] {
  // Saltroad too, and a Raid there reaches only the foes with as much Legend as the raider or more (saltroad.ts)
  const left = agesUnshot(st, pid, srRaidable(st, pid, foes))
  if ((st.wlAges || srOn(st)) && st.turn?.pid === pid) for (const f of left) bnBump(st, 'shot:' + f)
  return left
}

// ── The bots ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Whether a bot salvages now, and which card (its ability key), before it buys or ends its turn:
 *  - takes are left and +salvage Power reaches the Super-Villain, or a card costing 5 or more it can't afford now (with
 *    a take left to buy it): it salvages the cheapest other uncovered card;
 *  - nothing uncovered is affordable and no take is used: it salvages the uncovered card the VP leader's deck shares
 *    the most colour with (denial), else the cheapest. */
export function agesBotSalvage(st: DcState, pid: string, svPrice: number | null): string | null {
  if (!st.wlAges || !st.turn || st.turn.pid !== pid || st.turn.ending || !canAct(st, pid)) return null
  const left = agesTakesLeft(st)
  if (left <= 0) return null
  const open = st.lineUp.filter(Boolean)
  if (!open.length) return null
  const power = st.turn.power
  const gain = AGES_RULES.salvage
  const cost = (c: string) => cardOf(c).cost
  const cheapest = (cs: string[]) => [...cs].sort((a, b) => cost(a) - cost(b))[0]
  const key = (c: string | undefined) => (c ? `salvage:${c}` : null)
  if (svPrice !== null && svPrice > power && svPrice <= power + gain) return key(cheapest(open))
  if (left >= 2) {
    const reach = open.filter(c => cost(c) >= 5 && cost(c) > power && cost(c) <= power + gain).sort((a, b) => cost(b) - cost(a))[0]
    const fodder = reach ? cheapest(open.filter(c => c !== reach)) : undefined
    if (reach && fodder && cost(fodder) < cost(reach) - 1) return key(fodder)
  }
  if (left === AGES_RULES.takes && open.every(c => cost(c) > power)) {
    const leader = [...st.seatOrder].filter(id => id !== pid).sort((a, b) => vpish(st, b) - vpish(st, a))[0]
    const colours = leader ? deckColours(st, leader) : {}
    const best = [...open].sort((a, b) => (colours[cardOf(b).wl?.colour ?? ''] ?? 0) - (colours[cardOf(a).wl?.colour ?? ''] ?? 0) || cost(a) - cost(b))[0]
    return key(best)
  }
  return null
}

/** A rough VP count (trophies and Victory Points), for picking the leader to deny. */
function vpish(st: DcState, id: string): number {
  const p = P(st, id)
  return (p.wlTrophies ?? []).reduce((n, c) => n + (cardOf(c).vp ?? 0), 0) + (p.wlBeat ?? 0)
}

function deckColours(st: DcState, id: string): Record<string, number> {
  const p = P(st, id)
  const out: Record<string, number> = {}
  for (const c of [...p.deck, ...p.hand, ...p.discard]) { const k = cardOf(c).wl?.colour; if (k) out[k] = (out[k] ?? 0) + 1 }
  return out
}

/** For tests and the sim: every card the structures hold (the one on the table and the later Ages). */
export const agesCards = (st: DcState): string[] => [...(st.wlPyr ?? []).filter(x => !x.taken && !st.lineUp.includes(x.card)).map(x => x.card), ...(st.wlAgeNext ?? []).flat()]

