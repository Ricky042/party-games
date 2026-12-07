// Bundles built from the card data: one change applied to every card it fits, so a rule-sized effect can be A/B tested as one patch.
import { WL_BACKS, WL_MAIN_DECK } from '../../../data/dcWolCards'
import type { WlOp } from '../../../data/dcWolCards'
import type { Patch } from '../patch'

type CardPatch = NonNullable<Patch['cards']>
/** Every main-deck card whose own effect (fx) draws exactly two cards: the draw becomes one card and +1 Power. */
export function softDrawTwo(): Patch {
  const cards: CardPatch = {}
  for (const c of [...WL_MAIN_DECK, ...WL_BACKS]) {
    const fx = c.wl?.fx
    if (!fx?.some(o => o.k === 'draw' && !o.per && o.n === 2)) continue
    const next: WlOp[] = []
    for (const o of fx) { if (o.k === 'draw' && !o.per && o.n === 2) next.push({ k: 'draw', n: 1 }, { k: 'power', n: 1 }); else next.push(o) }
    cards[c.id] = { wl: { fx: next } }
  }
  return { name: 'Draw two becomes draw one and +1 Power', cards }
}
/** The same cards, dearer by one. */
export function dearDrawTwo(): Patch {
  const cards: CardPatch = {}
  for (const c of [...WL_MAIN_DECK, ...WL_BACKS]) if (c.wl?.fx?.some(o => o.k === 'draw' && !o.per && o.n === 2)) cards[c.id] = { cost: c.cost + 1 }
  return { name: 'Draw-two cards cost 1 more', cards }
}
export const BUNDLES: { id: string; name: string; why: string; patch: () => Patch }[] = [
  { id: 'bundle.softDraw2', name: 'Draw two becomes draw one and +1 Power', why: 'Strong starts built on two-card draws run away; this keeps the card but not the engine.', patch: softDrawTwo },
  { id: 'bundle.dearDraw2', name: 'Draw-two cards cost 1 more', why: 'The same cards come later, so an early lead is harder to build.', patch: dearDrawTwo },
  { id: 'bundle.cap5', name: 'No more than 5 cards drawn by effects a turn', why: 'A turn cannot chain the whole deck.', patch: () => ({ rules: { drawCap: 5 } }) },
]
