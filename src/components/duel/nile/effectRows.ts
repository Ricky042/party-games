// The real card's effects as the Nile mockup's glyph rows (tools/duel-nile, gen/kit.js `fxRow`): resource names, 'shield',
// science marks, ['coin', n], ['vp', n], ['chip', colour], ['cvp', n] (a laurel with a coin in it: a guild's coin and point), and the joiners '=', '>' (no '+': symbols sit side by side).
import type { Card, CardColour, Effect, Science, Wonder } from '../../../types/duel'

export type Item = string | [string, string | number] | [string, string, string]

const SCIENCE_MARK: Record<Science, string> = { wheel: 'wheel', quill: 'quill', mortar: 'mortar', sundial: 'sundial', astrolabe: 'compass', plumb: 'trowel', law: 'scales' }
const coin = (n: number | string): Item => ['coin', n]
const vp = (n: number): Item => ['vp', n]
const chip = (c: CardColour): Item => ['chip', c]

function one(e: Effect): Item[] {
  switch (e.kind) {
    case 'produce': return [...e.resources]
    case 'trade': return [...e.resources, '=', coin(1)]
    case 'points': return [vp(e.n)]
    case 'coins': return [coin(e.n)]
    case 'shields': return Array<Item>(e.n).fill('shield')
    case 'science': return [SCIENCE_MARK[e.symbol]]
    case 'coinsPer': return [e.per === 'wonder' ? 'wonder' : chip(e.per), '>', coin(e.n)]
    case 'guild': {
      const per: Item[] = e.per === 'brownGrey' ? [chip('brown'), chip('grey')] : e.per === 'wonder' ? ['wonder'] : e.per === 'coins' ? [coin(3)] : [chip(e.per)]
      // a coin and a point per card: one laurel with the coin in its middle
      return ['crown', ...per, '>', ...(e.coins && e.coins === e.points ? [['cvp', e.coins] as Item] : [...(e.coins ? [coin(e.coins)] : []), vp(e.points)])]
    }
    case 'choice': return e.resources.flatMap((r, i) => (i ? ['/', r] : [r]))
    case 'playAgain': return ['again']
    case 'destroy': return [['chip', e.colour, 'x']]
    case 'fromDiscard': return [['chip', 'blue', 'up']]
    case 'progressFromBox': return ['token']
    case 'opponentLoses': return ['rival', coin(`−${e.n}`)]
    default: return []
  }
}

/** Rows for a card's effects: one row, the pieces side by side. A choice (Forum, Caravansery) has none: it's drawn as the hybrid strip. */
export function effectRows(card: Card): Item[][] {
  const row: Item[] = []
  for (const e of card.effects) {
    const part = one(e)
    if (!part.length) continue
    row.push(...part)
  }
  return [row.length ? row : ['wonder']]
}

/** The resources of a card that chooses one each turn (drawn by the mockup's hybrid strip), if it is one. */
export function choiceOf(card: Card): string[] | undefined {
  const e = card.effects.find(x => x.kind === 'choice')
  return e && e.kind === 'choice' ? [...e.resources] : undefined
}

/** A Wonder's effects as one row of glyphs, side by side (the mockup's wonder plaques). */
export function wonderRow(w: Wonder): Item[] {
  const row: Item[] = []
  for (const e of w.effects) { const part = one(e); if (!part.length) continue; row.push(...part) }
  return row
}
/** The same for a progress token's one-line face, from the mockup's table (kit TOK) where it has one. */
