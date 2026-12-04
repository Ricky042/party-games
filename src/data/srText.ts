// Saltroad's card text, written from the data (docs/games/dc-saltroad.md "Text is written from the data", Crucible's
// crText way), so what a card says and what it does can't drift. Words are Saltroad's: Water, Omens, the Caravan, the
// Tomb, Thirst. An op this doesn't know reads ‹?op› (dcSaltroadCards.test.ts fails on it).
// Type imports only: dcSaltroadCards.ts calls this, and dcWolCards.ts imports that file's values.
import type { DcCardType } from '../types/dc'
import type { WlColour, WlCond, WlCount, WlFoeOp, WlInfo, WlOp, WlTrigger, WlUse } from './dcWolCards'

const HOUSE_OF: Partial<Record<WlColour, string>> = { wardens: 'Warden', runners: 'Dunerunner', embers: 'Ember', ledgers: 'Ledger' }
const TYPE_OF: Partial<Record<DcCardType, string>> = { hero: 'Wayfarer', villain: 'Outlaw', superPower: 'Rite', equipment: 'Wares', location: 'Oasis' }
const cap = (s: string) => s ? s[0].toUpperCase() + s.slice(1) : s
/** Lower-cases the first letter, but a keyword keeps its capital (Mirage 1, Offer, Cache 1, Unearth, Align, Trail). */
const KEYWORD = /^(Mirage|Offer|Cache|Unearth|Align|Trail|Raid)\b/
const low = (s: string) => s && !KEYWORD.test(s) ? s[0].toLowerCase() + s.slice(1) : s
const cards = (n: number) => (n === 1 ? 'a card' : `${n} cards`)

/** "card in your Caravan" (singular, after "each" / "every N"). */
function countText(c: WlCount, every: boolean, onCaravan: boolean): string {
  const s = every ? 's' : ''
  switch (c.of) {
    case 'caravan': return `${onCaravan && !c.self ? 'other ' : ''}card${s} in your Caravan`
    case 'cachedCards': return `of your Caravan cards with Water Cached on it`
    case 'crypt': return `card${s} in your Tomb`
    case 'mem': return c.key === 'miragePlayed' ? `Mirage${s} you've played this turn` : c.key === 'offer' ? `Offer${s} you've made this turn` : c.key === 'trail' ? `Trail${s} you've met this turn` : `‹?mem ${c.key}›`
    case 'foes': return `foe${s}`
    case 'playedTypes': return `card type${s} you've played this turn`
    default: return `‹?count ${c.of}›`
  }
}

function condText(c: WlCond): string {
  if ('align' in c) return `Align ${c.align}`
  if ('trail' in c) return 'Trail'
  if ('caravan' in c) return `if you have ${c.caravan} or more cards in your Caravan`
  if ('mem' in c) {
    if (c.mem === 'unearthLast' || c.mem === 'unearthMax') return `if you Unearthed ${c.min ?? 1} or more`
    if (c.mem === 'offer') return `if you've Offered ${c.min && c.min > 1 ? `${c.min} times ` : ''}this turn`
    if (c.mem === 'miragePlayed') return `if you've played ${c.min && c.min > 1 ? `${c.min} Mirages` : 'a Mirage'} this turn`
    if (c.mem === 'trail') return `if you've met Trail ${c.min && c.min > 1 ? `${c.min} times ` : ''}this turn`
    return `‹?mem ${c.mem}›`
  }
  if ('cryptMin' in c) return `if you have ${c.cryptMin} or more cards in your Tomb`
  if ('handEmpty' in c) return 'if your hand is empty'
  if ('played' in c) return `if you've played ${c.min && c.min > 1 ? `${c.min} ${TYPE_OF[c.played]}s` : `a ${TYPE_OF[c.played]}`} this turn`
  if ('playedTypes' in c) return `if you've played ${c.playedTypes} or more card types this turn`
  return `‹?cond ${Object.keys(c)[0]}›`
}

function foeText(f: WlFoeOp): string {
  switch (f.k) {
    case 'weakness': return 'gains a Thirst'
    case 'topdeckHand': return 'puts a card from their hand on top of their deck'
    case 'discardOrWeakness': return 'discards a card or gains a Thirst'
    case 'hoardSteal': return 'has a random card taken from their hand and put under it'
    case 'buryTop': return 'puts the top card of their deck into their Tomb'
    case 'offerHand': return 'may Offer a card from their hand'
    case 'sendAwayCaravan': return 'sends one of their Caravan cards to their discard pile'
    default: return `‹?foe ${f.k}›`
  }
}

/** One op as a phrase, no full stop. `onCaravan`: the card sits in a Caravan (a count of "other" cards). */
function opText(o: WlOp, onCaravan: boolean): string {
  switch (o.k) {
    case 'power': {
      if (!o.per) return `+${o.n ?? 0} Water`
      const each = o.div ? `+1 Water for every ${o.div} ${countText(o.per, true, onCaravan)}` : `+1 Water for each ${countText(o.per, false, onCaravan)}`
      const up = o.max ? ` (up to +${o.max})` : ''
      return o.n ? `+${o.n} Water, and ${each}${up}` : `${each}${up}`
    }
    case 'omen': return o.n === 1 ? '+1 Omen' : `+${o.n} Omens`
    case 'draw': return o.per ? `draw a card for each ${countText(o.per, false, onCaravan)}${o.max ? ` (up to ${o.max})` : ''}` : `draw ${cards(o.n)}`
    case 'mirage': return `Mirage ${o.n}`
    case 'cache': return `Cache ${o.n}${o.self ? ' on this card' : ''}${o.bank ? ' (from the bank)' : ''}`
    case 'unearth': return 'Unearth'
    case 'hitchSelf': return 'you may hitch it'
    case 'recall': return `return another ${HOUSE_OF[o.house] ?? o.house} card you played this turn to your hand`
    case 'devour':
      if (o.from === 'caravan') return `you may Offer another of your Caravan cards holding no Water. If it cost ${o.n} or more, ${low(opsPhrase(o.then, onCaravan))}`
      return o.then.length ? `Offer ${o.n} — ${opsPhrase(o.then, onCaravan)}` : 'Offer'
    case 'attack': return `Raid: each foe ${o.foe.map(foeText).join(' and ')}`
    case 'eachFoe': return `each foe ${o.foe.map(foeText).join(' and ')}`
    case 'if': {
      const head = condText(o.c)
      const body = opsPhrase(o.then, onCaravan)
      const tail = o.else ? `; otherwise, ${low(opsPhrase(o.else, onCaravan))}` : ''
      return head.startsWith('if ') ? `${cap(head)}, ${low(body)}${tail}` : `${head} — ${body}${tail}`
    }
    case 'surveil': return `look at the top ${cards(o.n)} of your deck; put any in your discard pile and the rest back`
    case 'discard': return `${o.may ? 'you may ' : ''}discard ${cards(o.n)}${o.then?.length ? `; if you do, ${low(opsPhrase(o.then, onCaravan))}` : ''}`
    case 'destroy': return `you may put ${o.n === 1 ? 'a card' : `up to ${o.n} cards`} from your ${o.from === 'hand' ? 'hand' : o.from === 'pile' ? 'discard pile' : 'hand or discard pile'} into your Tomb${o.then?.length ? `; if you do, ${low(opsPhrase(o.then, onCaravan))}` : ''}`
    case 'take': return `${o.may ? 'you may ' : ''}put ${o.n === 1 ? 'a' : `up to ${o.n}`} ${o.type ? TYPE_OF[o.type] : 'card'}${o.n === 1 ? '' : 's'} from your ${o.from === 'pile' ? 'discard pile' : 'Tomb'} ${o.to === 'hand' ? 'into your hand' : 'on top of your deck'}`
    case 'gain': return `gain a ${o.type ? TYPE_OF[o.type] : 'card'} costing ${o.costMax} or less from the Bazaar${o.to === 'hand' ? ' into your hand' : ''}`
    case 'toTop': return `put ${cards(o.n)} from your hand on top of your deck`
    default: return `‹?op ${o.k}›`
  }
}

/** Ops in one sentence: "+3 Water and +1 Omen", "+1 Water. Cache 1" (a keyword starts its own sentence). */
function opsPhrase(ops: WlOp[], onCaravan: boolean): string {
  const parts = ops.map(o => opText(o, onCaravan))
  let out = ''
  ops.forEach((o, i) => {
    const t = parts[i]
    if (!i) { out = t; return }
    const prev = ops[i - 1].k
    const joins = (prev === 'power' || prev === 'omen' || prev === 'draw') && (o.k === 'omen' || o.k === 'draw' || o.k === 'power') && !('per' in ops[i - 1] && (ops[i - 1] as { per?: unknown }).per)
    out += joins ? ` and ${low(t)}` : `. ${cap(t)}`
  })
  return out
}

/** The card's own lines: plain ops run together; a conditional, an Offer or a Raid gets its own line. */
function fxLines(fx: WlOp[], onCaravan: boolean): string[] {
  const lines: string[] = []
  let run: WlOp[] = []
  const flush = () => { if (run.length) lines.push(`${cap(opsPhrase(run, onCaravan))}.`); run = [] }
  for (const o of fx) {
    const own = o.k === 'attack' || o.k === 'devour' || (o.k === 'if' && ('align' in o.c || 'trail' in o.c))
    if (own) { flush(); lines.push(`${cap(opText(o, onCaravan))}.`) } else run.push(o)
  }
  flush()
  return lines
}

function whenText(t: WlTrigger): string {
  const house = t.house ? HOUSE_OF[t.house] : ''
  switch (t.when) {
    case 'turnStart': return 'At the start of your turn'
    case 'hitch': return 'When you hitch another card'
    case 'offer': return t.min ? `When you Offer a card costing ${t.min} or more` : 'When you Offer'
    case 'cache': return 'When you Cache'
    case 'unearth': return t.min ? `When you Unearth ${t.min} or more` : 'When you Unearth'
    case 'trail': return 'Whenever you meet Trail'
    case 'play':
      if (t.costMax === 0 && t.house === 'runners') return 'Whenever you play a Mirage'
      if (t.costMax !== undefined) return `Whenever you play ${house ? `a ${house}` : 'a'} card costing ${t.costMax} or less`
      if (t.type) return `Whenever you play ${house ? `a ${house} ` : 'a '}${TYPE_OF[t.type]}`
      return house ? `Whenever you play ${/^[AEIOU]/.test(house) ? 'an' : 'a'} ${house} card` : 'Whenever you play a card'
    default: return `‹?when ${t.when}›`
  }
}
function triggerText(t: WlTrigger, onCaravan: boolean): string {
  const limit = t.when === 'turnStart' ? '' : (t.limit ?? 1) === 1 ? ' (once a turn)' : ` (up to ${t.limit} times a turn)`
  return `${whenText(t)}, ${low(opsPhrase(t.ops, onCaravan))}${limit}.`
}
function abilityText(u: WlUse, onCaravan: boolean): string {
  const pay = u.cost.k === 'none' ? '' : u.cost.k === 'discard' ? 'discard a card: ' : u.cost.k === 'destroyHand' ? 'put a card from your hand into your Tomb: ' : `‹?cost ${u.cost.k}›: `
  return `${u.any ? 'Any number of times' : 'Once each turn'}: ${pay}${opsPhrase(u.ops, onCaravan)}.`
}

/** A Road card's text from its data. */
export function srText(wl: Omit<WlInfo, 'colour'>, o: { defense?: true } = {}): string {
  const lines = fxLines(wl.fx ?? [], false)
  if (o.defense || wl.defend) lines.push(`Ward — Discard this to avoid a Raid; then ${low(opsPhrase(wl.defend ?? [], false))}.`)
  if (wl.caravan) {
    const bits = [
      ...(wl.camels ? [`While this is in your Caravan, you have ${wl.camels} more camel${wl.camels > 1 ? 's' : ''}.`] : []),
      ...(wl.on ?? []).map(t => triggerText(t, true)),
      ...(wl.use ? [abilityText(wl.use, true)] : []),
    ]
    if (wl.caravanOnly) lines.push(`Caravan only. ${bits.join(' ')}`)
    else if (bits.length) lines.push(`Caravan — ${bits.join(' ')}`)
  }
  return lines.join('\n')
}
