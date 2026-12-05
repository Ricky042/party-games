// What a War of Light card would say, written from its data (the way src/data/srText.ts does for Saltroad), so the report can
// show "printed → new" for a card the tuner changed, and a number change reads as the sentence it makes. Words are War of
// Light's: Power, Crypt, Weakness, Attack, Madness —, Mill N —, Delirium N —, Tithe N —, Devour N —, Resurrect N, Undying.,
// Dredge N., Defense:, Ongoing:. An op this doesn't know reads ‹?op›. Pure.
import type { DcCard } from '../../../types/dc'
import type { WlCond, WlCount, WlFoeOp, WlInfo, WlOp, WlTrigger, WlUse } from '../../../data/dcWolCards'

const WORDS = ['no', 'a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const num = (n: number) => WORDS[n] ?? String(n)
const cards = (n: number) => (n === 1 ? 'a card' : `${num(n)} cards`)
const low = (s: string) => (/^(Resurrect|Devour|Mill|Surveil|Tithe|Delirium|Madness|Dredge|Attack|Undying|Crypt|Weakness|Power)\b/.test(s) || !s ? s : s[0].toLowerCase() + s.slice(1))

function countText(c: WlCount): string {
  switch (c.of) {
    case 'crypt': return 'card in your Crypt'
    case 'mem': return c.key === 'discHand' ? "card you've discarded from your hand this turn" : c.key === 'destroyed' ? "card of yours destroyed this turn" : c.key === 'pilePlay' ? "card you've played from your discard pile this turn" : c.key === 'resurrect' ? "card you've Resurrected this turn" : `‹?mem ${c.key}›`
    case 'lastCost': return 'of its cost'
    case 'pileType': return `${c.type} in your discard pile`
    case 'pileTypes': return 'card type in your discard pile'
    case 'pileCryptTypes': return 'card type in your discard pile and Crypt'
    case 'mill': return 'card Milled this turn'
    case 'playedTypes': return "card type you've played this turn"
    case 'foes': return 'foe'
    case 'pileUndying': return 'card with Undying in your discard pile'
    case 'evolve': return 'Evolve counter on this card'
    case 'last': return 'of the last card'
    default: return `‹?count ${(c as { of: string }).of}›`
  }
}

/** The condition as a lead-in: [keyword form, plain form]. The keyword form reads "Tithe 7 — …". */
function condText(c: WlCond): { kw: string } | { plain: string } {
  if ('tithe' in c) return { kw: `Tithe ${c.tithe}` }
  if ('delirium' in c) return { kw: `Delirium ${c.delirium}` }
  if ('mill' in c) return { kw: `Mill ${c.mill}` }
  if ('cryptMin' in c) return { plain: `If you have ${num(c.cryptMin)} or more cards in your Crypt` }
  if ('handEmpty' in c) return { plain: 'If your hand is empty' }
  if ('playedTypes' in c) return { plain: `If you've played ${num(c.playedTypes)} or more card types this turn` }
  if ('played' in c) return { plain: `If you've played ${(c.min ?? 1) > 1 ? `${num(c.min!)} ${c.played} cards` : `a ${c.played} card`} this turn` }
  if ('evolved' in c) return { plain: `If this card has ${num(c.evolved)} or more Evolve counters` }
  if ('mem' in c) {
    const m = c.min ?? 1
    switch (c.mem) {
      case 'discHand': return { plain: `If you've discarded ${m > 1 ? `${num(m)} or more cards` : 'a card'} from your hand this turn` }
      case 'pilePlay': return { plain: "If you've played a card from your discard pile this turn" }
      case 'destroyed': return { plain: `If you've destroyed ${m > 1 ? `${num(m)} or more cards` : 'a card'} this turn` }
      case 'resurrect': return { plain: "If you've Resurrected a card this turn" }
      case 'madness': return { plain: "If you've played a card's Madness this turn" }
      case 'milled': return { plain: "If you've Milled this turn" }
      case 'undying': case 'undyingMore': case 'undyingAll': return { plain: "If you've played a card with Undying this turn" }
      default: return { plain: `‹?mem ${c.mem}›` }
    }
  }
  return { plain: `‹?cond ${Object.keys(c)[0]}›` }
}

function foeText(f: WlFoeOp): string {
  switch (f.k) {
    case 'weakness': return 'gains a Weakness'
    case 'discardOrWeakness': return 'discards a card or gains a Weakness (their choice)'
    case 'topdeckStarter': return 'puts a Punch or Vulnerability from their discard pile on top of their deck'
    case 'playTop': return 'discards the top card of their deck. You may play one of the cards discarded this way'
    case 'destroyTopIfCost': return "discards the top card of their deck. If its cost is 1 or more, it's destroyed"
    case 'topdeckHand': return 'puts a card from their hand on top of their deck'
    case 'mill': return `puts the top ${num(f.n)} cards of their deck into their discard pile`
    case 'discardRandom': return `discards ${cards(f.n)} at random`
    case 'destroyOngoing': return 'destroys an Ongoing card of theirs'
    case 'bounceOngoing': return 'returns an Ongoing card of theirs to their hand'
    case 'stealDiscard': return 'has the top card of their discard pile taken'
    case 'destroyRandomHand': return 'has a random card in their hand destroyed'
    case 'destroyHighest': return 'has their highest-cost card in hand destroyed'
    case 'destroyRandomOngoing': return 'has a random Ongoing card of theirs destroyed'
    case 'weaknessPerOngoing': return 'gains a Weakness for each Ongoing card of theirs'
    case 'weaknessIfCommander': return 'gains a Weakness if their commander is in play'
    case 'hoardSteal': return 'has a random card from their hand put under Agent Orange'
    case 'taxUp': return 'pays 2 more to call their commander for the rest of the game'
    default: return `‹?foe ${f.k}›`
  }
}

const gain = (o: Extract<WlOp, { k: 'gain' }>) => o.plusLast !== undefined ? `Gain a card costing up to ${num(o.plusLast)} more than it` : `Gain a card costing up to ${o.costMax}${o.to === 'hand' ? ' into your hand' : ''}`

/** One op as a sentence without its full stop. `inIf`: "more" after a Power gain. */
function opText(o: WlOp, inIf = false): string {
  switch (o.k) {
    case 'power':
      if (o.per) return `+${o.n ?? 0} Power, and +${o.div ? 1 : 1} Power for ${o.div ? `every ${num(o.div)} ${countText(o.per)}s` : `each ${countText(o.per)}`}${o.max !== undefined ? ` (up to +${o.max})` : ''}`.replace(/\+0 Power, and /, '')
      return `+${o.n ?? 0}${inIf ? ' more' : ''} Power`
    case 'draw': return o.per ? `Draw a card for each ${countText(o.per)}${o.max !== undefined ? ` (up to ${num(o.max)})` : ''}` : `Draw ${cards(o.n)}`
    case 'surveil': return `Surveil ${o.n}`
    case 'mill': return o.per ? `Mill for each ${countText(o.per)}` : `Put the top ${num(o.n)} cards of your deck into your discard pile`
    case 'devour': return `Devour ${o.n} — ${seq(o.then)}`
    case 'resurrect': return `Resurrect ${o.n}${o.foe ? " from a foe's Crypt" : ''}${o.keep ? ". If it's a foe's card, it stays yours" : ''}${o.evolve ? ' plus this card\'s Evolve counters' : ''}`
    case 'discard': return o.may ? `You may discard ${cards(o.n)}${o.then ? `. If you do, ${low(seq(o.then))}` : ''}` : `Discard ${cards(o.n)}`
    case 'destroy': return `${o.may ? 'You may destroy' : 'Destroy'} ${o.n > 1 ? cards(o.n) : 'a card'} in your ${o.from === 'hand' ? 'hand' : o.from === 'pile' ? 'discard pile' : 'hand or discard pile'}${o.then ? `. If you do, ${low(seq(o.then))}` : ''}`
    case 'take': return `You may put a card from your ${o.from === 'pile' ? 'discard pile' : 'Crypt'} ${o.to === 'hand' ? 'into your hand' : 'on top of your deck'}`
    case 'play': return `${o.may ? 'You may play' : 'Play'} a card ${o.costMax !== undefined ? `costing ${o.costMax} or less ` : ''}from ${o.from === 'pile' ? 'your discard pile' : o.from === 'crypt' ? 'your Crypt' : "any player's Crypt"}${o.after === 'bottom' ? '. Then it goes to the bottom of your deck' : o.after === 'destroy' ? '. Then destroy it' : ''}`
    case 'gain': return gain(o)
    case 'steal': return "Gain any of the top cards of the foes' discard piles"
    case 'attack': return `Attack: Each foe ${o.foe.map(foeText).join(' and ')}`
    case 'eachFoe': return `Each foe ${o.foe.map(foeText).join(' and ')}`
    case 'if': {
      const c = condText(o.c), body = seq(o.then, true)
      return 'kw' in c ? `${c.kw} — ${body}` : `${c.plain}, ${low(body)}`
    }
    case 'toTop': return `Put ${cards(o.n)} from your hand on top of your deck`
    case 'svDiscount': return `The next Super-Villain you buy this turn costs ${o.n} less`
    case 'destroyInPlay': return 'Destroy a card you have in play'
    case 'undying': return o.all ? 'This turn, you may play every card with Undying from your discard pile (no limit)' : `This turn, you may play ${num((o.more ?? 1) + 1)} cards with Undying from your discard pile`
    case 'destroySelf': return 'Destroy this card'
    default: return `‹?op ${o.k}›`
  }
}

/** A list of ops as one sentence: joined with "and" (a Power gain and a draw), or ", then" (draw then discard). */
function seq(ops: readonly WlOp[], inIf = false): string {
  const out: string[] = []
  ops.forEach((o, i) => {
    const t = opText(o, inIf)
    if (i === 0) out.push(t)
    else if (ops[i - 1].k === 'draw' && o.k === 'discard') out.push(`, then ${low(t)}`)
    else if (o.k === 'attack') out.push(`. ${t}`)
    else out.push(` and ${low(t)}`)
  })
  return out.join('')
}

const WHEN: Record<string, string> = {
  discard: 'The first time you discard a card from your hand each turn, ', pilePlay: 'Each time you play a card from your discard pile, ',
  destroyed: 'The first time a card of yours is destroyed each turn, ', resurrect: 'The first time you Resurrect a card each turn, ',
  turnStart: 'At the start of your turn, you may ', surveil: 'The first time you Surveil each turn, ', mill: 'The first time you Mill each turn, ',
  madness: 'The first time you play a Madness each turn, ', firstPlay: 'The first card you play each turn: ', play: 'Each time you play a card, ',
  typesPlayed3: "The first time you've played three card types in a turn, ", playHero: 'Each time you play a Hero, ', playVillain: 'Each time you play a Villain, ',
}
const triggerText = (t: WlTrigger) => `Ongoing: ${WHEN[t.when] ?? `‹?when ${t.when}›`}${t.when === 'turnStart' ? low(seq(t.ops)) : low(seq(t.ops))}.`
const usageText = (u: WlUse) => {
  const body = seq(u.ops)
  const cost = u.cost.k === 'discard' ? 'Discard a card' : u.cost.k === 'destroyHand' ? 'Destroy a card in your hand' : u.cost.k === 'destroyPile' ? `Destroy ${cards(u.cost.n)} from your discard pile` : u.cost.k === 'self' ? 'Destroy this card' : u.cost.k === 'topFromHand' ? 'Put a card from your hand on top of your deck' : ''
  if (u.cost.k === 'none') return `Ongoing: Once each turn, ${low(body.replace(/^You may /, 'you may '))}.`
  const per = u.ops.length === 1 && u.ops[0].k === 'power' && u.ops[0].per
  return `Ongoing: ${cost}: ${per ? body.replace(/^\+0 Power, and /, '') : body}.${u.any ? ' You may do this any number of times on your turn.' : ' Once each turn.'}`
}

/** The card's text from its data (type and flags from the card, effects from `wl`). */
export function cardText(c: DcCard): string {
  const w: WlInfo | undefined = c.wl
  if (!w) return c.text
  const lines: string[] = []
  const fx = w.fx ?? []
  const firstIf = fx.findIndex(o => o.k === 'if')
  for (let i = 0; i < fx.length; i++) {
    const o = fx[i]
    if (i === (firstIf < 0 ? fx.length : firstIf) && w.dredge) lines.push(`Dredge ${w.dredge}.`)
    // a draw then a discard is one sentence; a bare Power gain has no full stop
    if (o.k === 'draw' && !o.per && fx[i + 1]?.k === 'discard') { lines.push(`${seq([o, fx[i + 1]])}.`); i += 1; continue }
    lines.push(o.k === 'power' && !o.per ? opText(o) : `${opText(o)}.`)
  }
  if (fx.length === (firstIf < 0 ? fx.length : -1) && w.dredge && !lines.some(l => l.startsWith('Dredge'))) lines.push(`Dredge ${w.dredge}.`)
  if (w.defend) lines.push(`Defense: You may ${w.defend[0]?.k === 'destroySelf' ? 'destroy' : 'discard'} this card to avoid an Attack. If you do, ${low(seq(w.defend.filter(o => o.k !== 'destroySelf')))}.`)
  if (w.madness) lines.push(`Madness — ${seq(w.madness)}.`)
  if (w.undying) lines.push('Undying.')
  const ongoing = !!(c.ongoing || c.type === 'location' || w.use || w.on?.length)
  if (ongoing) lines.push('When you play this card, leave it in front of you for the rest of the game.')
  for (const t of w.on ?? []) lines.push(triggerText(t))
  if (w.use) lines.push(usageText(w.use))
  if (w.undyingPlus) lines.push(`Ongoing: Each turn, you may play ${w.undyingPlus === 'all' ? 'every card' : 'a second card'} with Undying from your discard pile.`)
  if (w.undyingGrant) lines.push(`Ongoing: Every card in your discard pile costing ${w.undyingGrant} or less has Undying.`)
  if (w.deliriumLess) lines.push(`Ongoing: Your Delirium effects need ${num(w.deliriumLess)} fewer card types.`)
  if (w.millPlus) lines.push(`Ongoing: Your Mill counts ${num(w.millPlus)} more cards.`)
  if (w.devourLess) lines.push(`Ongoing: Your Devour effects happen if the card cost ${num(w.devourLess)} less than they say.`)
  return lines.join('\n')
}
