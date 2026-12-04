// Crucible's cards: lookup, the pools each Age deals from, and card text written from the data.
import { CR_AGE1, CR_PUBLIC1 } from './age1'
import { CR_AGE2, CR_PUBLIC2 } from './age2'
import { CR_AGE3, CR_PUBLIC3 } from './age3'
import { CR_STARTERS } from './starters'
import type { CrApparatus, CrCard, CrCommission, CrCond, CrOp, Ess, Pips } from './types'

export * from './types'
export { CR_CURVE, crVpFor, pipCount } from './make'
export { CR_START_DECK, CR_STARTERS } from './starters'

/** What each Age drafts from, and its public orders. */
export const CR_DRAFT: Record<1 | 2 | 3, CrCard[]> = { 1: CR_AGE1, 2: CR_AGE2, 3: CR_AGE3 }
export const CR_PUBLIC: Record<1 | 2 | 3, CrCard[]> = { 1: CR_PUBLIC1, 2: CR_PUBLIC2, 3: CR_PUBLIC3 }
export const CR_ALL: CrCard[] = [...CR_STARTERS, ...CR_AGE1, ...CR_AGE2, ...CR_AGE3, ...CR_PUBLIC1, ...CR_PUBLIC2, ...CR_PUBLIC3]

const BY_ID = new Map(CR_ALL.map(c => [c.id, c]))
/** A card by id or instance (`cr0-spark.3`). */
export const crBase = (inst: string) => { const i = inst.indexOf('.'); return i < 0 ? inst : inst.slice(0, i) }
export function crCard(inst: string): CrCard {
  const c = BY_ID.get(crBase(inst))
  if (!c) throw new Error(`Crucible: no card ${inst}`)
  return c
}
export const crHas = (inst: string) => BY_ID.has(crBase(inst))

// ── Text ──
export const ESS_NAME: Record<Ess | 'any', string> = { ember: 'Ember', tide: 'Tide', bloom: 'Bloom', gold: 'Gold', any: 'any' }
const ORDER: Array<Ess | 'any'> = ['ember', 'tide', 'bloom', 'gold', 'any']
/** "2 Ember + 1 Gold" */
export function pipsText(p: Pips): string {
  const parts = ORDER.filter(k => (p[k] ?? 0) > 0).map(k => `${p[k]} ${ESS_NAME[k]}`)
  return parts.length ? parts.join(' + ') : 'nothing'
}
function condText(c: CrCond): string {
  if ('chain' in c) return `if you've played another card that makes ${ESS_NAME[c.chain]} this turn`
  if ('playedMin' in c) return `if you've played ${c.playedMin} or more other cards this turn`
  if ('reservePrivate' in c) return 'if you hold a private order'
  if ('crucibleMin' in c) return `if your Crucible held ${c.crucibleMin} or more`
  if ('deliveredLastTurn' in c) return 'if you delivered an order last turn'
  return "if you've Spoiled a foe this turn"
}
function opText(o: CrOp): string {
  if ('make' in o) return `Make ${pipsText(o.make)}.`
  if ('draw' in o) return `Draw ${o.draw === 1 ? 'a card' : `${o.draw} cards`}.`
  if ('lose' in o) return `Lose ${o.lose} essence.`
  if ('convert' in o) {
    const { n, ratio } = o.convert
    if (n === 'all') return 'Change all of one essence into another.'
    if (ratio) return `Once: change ${ratio[0]} of one essence into ${ratio[1]} of another.`
    return `Change up to ${n} of one essence into another.`
  }
  if ('spoil' in o) {
    const bits = [o.spoil.curdle ? `Curdle ${o.spoil.curdle}` : '', o.spoil.sour ? `Sour ${o.spoil.sour}` : ''].filter(Boolean)
    return `Spoil a foe: ${bits.join(', ')}.`
  }
  if ('keep' in o) return `Your Crucible holds ${o.keep} more this turn.`
  if ('ease' in o) return `This turn's order needs ${o.ease} fewer colour.`
  const inner = o.then.map(opText).join(' ').replace(/\.$/, '')
  return `${condText(o.if)[0].toUpperCase()}${condText(o.if).slice(1)}: ${inner[0].toLowerCase()}${inner.slice(1)}.`
}
export const opsText = (fx: CrOp[]) => fx.map(opText).join(' ')

function apparatusText(c: CrApparatus): string {
  const lines: string[] = []
  if (c.start) lines.push(`Each turn: ${opsText(c.start)}`)
  if (c.tap) lines.push(`Once a turn${c.tap.pay ? `, pay ${pipsText(c.tap.pay)}` : ''}: ${opsText(c.tap.fx)}`)
  if (c.after) lines.push(`After you ${c.after.on === 'deliver' ? `deliver${c.after.maxSize ? ` an order of ${c.after.maxSize} or less` : ''}` : c.after.on === 'spoil' ? 'Spoil a foe' : 'recruit'} (once a turn): ${opsText(c.after.fx)}`)
  if (c.keep) lines.push(`Your Crucible holds ${c.keep} more.`)
  if (c.reserve) lines.push(`Your Reserve holds ${c.reserve} more.`)
  if (c.ward) lines.push(`Ward ${c.ward}.`)
  return lines.join('\n')
}
function commissionText(c: CrCommission): string {
  return `Deliver ${pipsText(c.need)}: ${c.vp} VP.${c.cond ? ` Only ${condText(c.cond)}.` : ''}`
}
/** A card's rules text, from its data. */
export function crText(card: CrCard): string {
  if (card.kind === 'recipe') return opsText(card.fx)
  if (card.kind === 'apparatus') return apparatusText(card)
  return commissionText(card)
}
