// Wingspan Pocket: every card's power, read from the sheet's notation into a typed effect, and the short teaching
// sentence for it in the Pokémon version's words. Pure.
//
// The notation (docs/games/wingspan.md, "Power reference"):
//   [a] [b]            two actions with no arrow: either or both, in order
//   [a] or [b]         one of them
//   [p] [arrow] [g]    pay p (mandatory) to get g;  [p] or [q] [arrow] [g]: pay either
//   [all_players]: …   everyone, you included, gets it; "from 1 deck": you choose the deck, all draw from it in turn
//   copy …             the left player's rightmost brown, any brown of the right player, one of your own browns
//   green              ignore 1 [food] in costs · use [food] as any when playing · [food] in powers are any · copy a
//                      green power in any flock
import type { WingspanFood } from '../../data/wingspanCards'
import { WINGSPAN_FOODS } from '../../data/wingspanCards'
import { FOOD_LABEL, aOrAn } from './cards'

export type PowerFood = WingspanFood | 'any'

/** Which face-up Pokémon a "draw a bird" may take. */
export type BirdFilter =
  | { kind: 'costHas'; food: WingspanFood }
  | { kind: 'eggLimit'; min: number; max: number }
  | { kind: 'smallest' }
  | { kind: 'largest' }

export type Atom =
  /** bird: a face-up Pokémon · card: a face-up Pokémon or a deck's top item · food: a deck's top item showing it */
  | { kind: 'draw'; what: 'bird' | 'card' | PowerFood; filter?: BirdFilter }
  /** from your Bag, behind this card (1 point each) */
  | { kind: 'tuck'; what: 'bird' | 'card' | PowerFood }
  /** egg: from Day Care or any of your Pokémon; bird or food: a card from your Bag */
  | { kind: 'discard'; what: 'egg' | 'bird' | PowerFood }
  /** take a food card showing it from the discard pile */
  | { kind: 'gain'; what: PowerFood }
  | { kind: 'layEgg'; where: 'any' | 'this' | 'other' }
  /** reveal a deck's top card: smaller than `under` cm, it is tucked here; otherwise it's discarded */
  | { kind: 'hunt'; under: number }

export interface BrownPower {
  kind: 'brown'
  /** pay one of these first (an arrow); none = no cost */
  pay: Atom[]
  /** the benefit: one option is chosen ("or"); within an option every step is done in order, each one optional */
  options: Atom[][]
  /** then every player, you first and on round the table, gets this; fromOneDeck: you choose the deck */
  allPlayers?: { atom: Atom; fromOneDeck: boolean }
}

export interface CopyPower { kind: 'copy'; from: 'leftRightmost' | 'rightAny' | 'own' }

export type GreenPower =
  | { kind: 'ignore'; food: WingspanFood }
  | { kind: 'useAsAny'; food: WingspanFood }
  | { kind: 'powersAny'; food: WingspanFood }
  | { kind: 'copyGreen' }

export type PowerEffect = BrownPower | CopyPower | GreenPower

export const isGreen = (e: PowerEffect): e is GreenPower =>
  e.kind === 'ignore' || e.kind === 'useAsAny' || e.kind === 'powersAny' || e.kind === 'copyGreen'

const FOODS = new Set<string>(WINGSPAN_FOODS)
const asFood = (s: string): WingspanFood | null => (FOODS.has(s) ? s as WingspanFood : null)

/** One icon (without its brackets) → an atom, or null. */
function parseIcon(icon: string): Atom | null {
  if (icon === 'lay_egg') return { kind: 'layEgg', where: 'any' }
  const hunt = /^hunt_(\d+)$/.exec(icon)
  if (hunt) return { kind: 'hunt', under: Number(hunt[1]) }
  const m = /^(draw|tuck|discard|gain)_(.+)$/.exec(icon)
  if (!m) return null
  const [, verb, rest] = m
  const target = rest === 'any_food' ? 'any' : rest === 'any_card' ? 'card' : rest
  if (verb === 'draw') {
    if (target === 'bird' || target === 'card' || target === 'any' || asFood(target)) return { kind: 'draw', what: target as 'bird' }
  } else if (verb === 'tuck') {
    if (target === 'bird' || target === 'card' || target === 'any' || asFood(target)) return { kind: 'tuck', what: target as 'bird' }
  } else if (verb === 'discard') {
    if (target === 'egg' || target === 'bird' || target === 'any' || asFood(target)) return { kind: 'discard', what: target as 'egg' }
  } else if (target === 'any' || asFood(target)) return { kind: 'gain', what: target as PowerFood }
  return null
}

/** A run of icons with nothing else between them, e.g. "[draw_fish] [tuck_fish]". */
function parseIcons(text: string): Atom[] | null {
  const t = text.trim()
  if (!/^(\[[a-z_0-9]+\]\s*)+$/.test(t)) return null
  const atoms: Atom[] = []
  for (const [, icon] of t.matchAll(/\[([a-z_0-9]+)\]/g)) {
    const a = parseIcon(icon)
    if (!a) return null
    atoms.push(a)
  }
  return atoms
}

/** "[a] or [b]" → [[a], [b]]; "[a] [b]" → [[a, b]]. */
function parseOptions(text: string): Atom[][] | null {
  const parts = text.split(/\s+or\s+/)
  const out: Atom[][] = []
  for (const p of parts) {
    const atoms = parseIcons(p)
    if (!atoms) return null
    out.push(atoms)
  }
  return out
}

/** Read a power from the sheet's notation; null when it isn't one the engine knows. */
export function parsePower(power: string): PowerEffect | null {
  const s = power.trim()
  let m: RegExpExecArray | null

  // green powers
  if ((m = /^ignore 1 \[([a-z]+)\] in bird costs$/.exec(s)) && asFood(m[1])) return { kind: 'ignore', food: m[1] as WingspanFood }
  if ((m = /^use \[([a-z]+)\] as \[any\] when playing birds$/.exec(s)) && asFood(m[1])) return { kind: 'useAsAny', food: m[1] as WingspanFood }
  if ((m = /^\[([a-z]+)\] in powers are \[any\]$/.exec(s)) && asFood(m[1])) return { kind: 'powersAny', food: m[1] as WingspanFood }
  if (/^copy a green power in any flock \(1 per turn\)$/.test(s)) return { kind: 'copyGreen' }

  // copy powers
  if (s === 'copy rightmost brown bird power of the player to your left') return { kind: 'copy', from: 'leftRightmost' }
  if (s === 'copy any brown bird power of the player to your right') return { kind: 'copy', from: 'rightAny' }
  if (s === 'copy a brown power on 1 of your birds') return { kind: 'copy', from: 'own' }

  // all players
  if ((m = /^\[all_players\]: \[draw_any_food\] from 1 deck$/.exec(s))) {
    return { kind: 'brown', pay: [], options: [], allPlayers: { atom: { kind: 'draw', what: 'any' }, fromOneDeck: true } }
  }
  if ((m = /^\[all_players\]: \[draw_bird\] draw blind from 1 food deck$/.exec(s))) {
    return { kind: 'brown', pay: [], options: [], allPlayers: { atom: { kind: 'draw', what: 'bird' }, fromOneDeck: true } }
  }
  if ((m = /^(.+?) and \[all_players\]: (\[[a-z_0-9]+\])$/.exec(s))) {
    const mine = parseOptions(m[1])
    const all = parseIcons(m[2])
    if (!mine || !all || all.length !== 1) return null
    return { kind: 'brown', pay: [], options: mine, allPlayers: { atom: all[0], fromOneDeck: false } }
  }

  // filters on a drawn Pokémon, and where an egg goes
  if ((m = /^\[draw_bird\] with \[([a-z]+)\] in (?:its )?cost$/.exec(s)) && asFood(m[1])) {
    return { kind: 'brown', pay: [], options: [[{ kind: 'draw', what: 'bird', filter: { kind: 'costHas', food: m[1] as WingspanFood } }]] }
  }
  if (s === '[draw_bird] with egg limit of 1') return { kind: 'brown', pay: [], options: [[{ kind: 'draw', what: 'bird', filter: { kind: 'eggLimit', min: 1, max: 1 } }]] }
  if (s === '[draw_bird] with egg limit 2+') return { kind: 'brown', pay: [], options: [[{ kind: 'draw', what: 'bird', filter: { kind: 'eggLimit', min: 2, max: 99 } }]] }
  if (s === '[draw_bird] smallest [wingspan]') return { kind: 'brown', pay: [], options: [[{ kind: 'draw', what: 'bird', filter: { kind: 'smallest' } }]] }
  if (s === '[draw_bird] largest [wingspan]') return { kind: 'brown', pay: [], options: [[{ kind: 'draw', what: 'bird', filter: { kind: 'largest' } }]] }
  if (s === '[lay_egg] on this bird') return { kind: 'brown', pay: [], options: [[{ kind: 'layEgg', where: 'this' }]] }
  if (s === '[lay_egg] on another bird') return { kind: 'brown', pay: [], options: [[{ kind: 'layEgg', where: 'other' }]] }

  // pay → get
  const arrow = s.split(/\s*\[arrow\]\s*/)
  if (arrow.length === 2) {
    const pay = parseOptions(arrow[0])
    const get = parseOptions(arrow[1])
    if (!pay || !get || pay.some(p => p.length !== 1) || get.length !== 1) return null
    return { kind: 'brown', pay: pay.map(p => p[0]), options: get }
  }
  if (arrow.length > 2) return null

  const options = parseOptions(s)
  return options ? { kind: 'brown', pay: [], options } : null
}

// ── teaching text ─────────────────────────────────────────────────────────────────────────────────────────────

const item = (f: PowerFood) => (f === 'any' ? 'any item' : aOrAn(FOOD_LABEL[f]))
const items = (f: PowerFood, n: number) => (n === 1 ? item(f) : f === 'any' ? `${n} items of any kind` : `${n} × ${FOOD_LABEL[f]}`)

function filterText(f: BirdFilter): string {
  switch (f.kind) {
    case 'costHas': return ` with ${FOOD_LABEL[f.food]} in its cost`
    case 'eggLimit': return f.max === f.min ? ` with an egg limit of ${f.min}` : ` with an egg limit of ${f.min} or more`
    case 'smallest': return ', the shortest one there'
    case 'largest': return ', the tallest one there'
  }
}

/** One step in words, with how many times it's repeated. */
export function atomText(a: Atom, n = 1): string {
  switch (a.kind) {
    case 'draw':
      if (a.what === 'bird') return `take ${n === 1 ? 'a Pokémon' : `${n} Pokémon`} from the Tall Grass${a.filter ? filterText(a.filter) : ''}`
      if (a.what === 'card') return `draw ${n === 1 ? 'a card' : `${n} cards`} (a Pokémon or an item)`
      return `draw ${items(a.what, n)} from a deck`
    case 'tuck': {
      const what = a.what === 'bird' ? (n === 1 ? 'a Pokémon' : `${n} Pokémon`)
        : a.what === 'card' ? (n === 1 ? 'any card' : `${n} cards`)
          : items(a.what, n)
      return `train ${what} from your Bag behind this one (+1 XP${n === 1 ? '' : ' each'})`
    }
    case 'discard':
      if (a.what === 'egg') return n === 1 ? 'remove an egg' : `remove ${n} eggs`
      if (a.what === 'bird') return 'discard a Pokémon from your Bag'
      return `discard ${item(a.what)} from your Bag`
    case 'gain': return `take ${items(a.what, n)} from the discard pile`
    case 'layEgg': {
      const eggs = n === 1 ? 'an egg' : `${n} eggs`
      return a.where === 'this' ? `lay ${eggs} on this Pokémon` : a.where === 'other' ? `lay ${eggs} on another Pokémon` : `lay ${eggs}`
    }
    case 'hunt': return `battle the top Pokémon of a deck: under ${a.under} cm tall, train it here; otherwise it's discarded`
  }
}

const same = (a: Atom, b: Atom) => JSON.stringify(a) === JSON.stringify(b)

/** A sequence in words, with repeats run together ("draw 2 cards"). */
export function stepsText(atoms: Atom[]): string {
  const parts: string[] = []
  for (let i = 0; i < atoms.length;) {
    let n = 1
    while (i + n < atoms.length && same(atoms[i], atoms[i + n])) n++
    parts.push(atomText(atoms[i], n))
    i += n
  }
  return parts.join(' and ')
}

const sentence = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}.`

/** A short plain-English sentence teaching the power, in the Pokémon version's words. */
export function powerSentence(e: PowerEffect): string {
  switch (e.kind) {
    case 'ignore': return `Ability: Your Pokémon cost 1 ${FOOD_LABEL[e.food]} less (only when their cost has one).`
    case 'useAsAny': return `Ability: When catching Pokémon, ${aOrAn(FOOD_LABEL[e.food])} pays for any item.`
    case 'powersAny': return `Ability: A Move that names ${FOOD_LABEL[e.food]} may use any item instead.`
    case 'copyGreen': return 'Ability: Once a turn, copy an Ability from another player\'s Party.'
    case 'copy':
      return e.from === 'leftRightmost' ? 'Move: Use the Move of the rightmost Pokémon with one in the Party of the player on your left.'
        : e.from === 'rightAny' ? 'Move: Use any Move in the Party of the player on your right.'
          : 'Move: Use the Move of another Pokémon in your Party.'
    case 'brown': {
      const all = e.allPlayers
        ? e.allPlayers.fromOneDeck
          ? `choose a deck: every player, you first, ${e.allPlayers.atom.kind === 'draw' && e.allPlayers.atom.what === 'bird' ? 'takes its top card as a Pokémon, unseen' : 'draws its top item'}`
          : `every player, you too, may ${stepsText([e.allPlayers.atom])}`
        : ''
      const benefit = e.options.map(stepsText).join(', or ')
      const body = e.pay.length
        ? `${e.pay.map(a => atomText(a)).join(' or ')} to ${benefit}`
        : [benefit, all].filter(Boolean).join(', then ')
      return `Move: ${sentence(body)}`
    }
  }
}
