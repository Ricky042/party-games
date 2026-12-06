// War of Light: Lantern Forge (docs/games/dc-war-of-light-forge.md): War of Light's own cards, played as an engine
// builder. A card listed here has a Battery line: on your turn it may be charged into your Battery instead of played,
// and its line then goes off every turn it is there. The lines are an overlay on War of Light's cards (same ids, art,
// names and effects); the card itself is untouched. The line's text is written from its data (forgeLineText), so the two
// can't drift.
//
// Budget (the data test holds it): at most 2 Power a time a line goes off, a printed limit of 3 at most, a draw of 1 at
// most and at most 8 lines that draw, no VP and nothing counted for VP, a Central Battery holds one more card.
import type { WlColour, WlCond, WlOp, WlTrigger, WlWhen } from './dcWolCards'

export interface ForgeLine {
  on: WlTrigger[]
  /** while charged, your Battery holds this many more cards (the Central Batteries) */
  slots?: number
}

const P = (n: number): WlOp => ({ k: 'power', n })
const DRAW: WlOp = { k: 'draw', n: 1 }
const SURV = (n: number): WlOp => ({ k: 'surveil', n })
const MILL = (n: number): WlOp => ({ k: 'mill', n })
const IF = (c: WlCond, then: WlOp[]): WlOp => ({ k: 'if', c, then })
const at = (when: WlWhen, ops: WlOp[], o: Partial<WlTrigger> = {}): ForgeLine => ({ on: [{ when, ops, ...o }] })
const met = (kw: NonNullable<WlTrigger['kw']>, ops: WlOp[], o: Partial<WlTrigger> = {}): ForgeLine => at('met', ops, { kw, ...o })
const colourPlay = (house: WlColour, n = 1): ForgeLine => at('play', [P(n)], { house })
const battery = (house: WlColour): ForgeLine => ({ slots: 1, on: [{ when: 'play', ops: [P(1)], house }] })

/** The Battery lines, by War of Light card id: 54 designs, 9 a colour. Each colour has one line that pays for playing
 *  another colour's cards (Yellow ← Violet, Black ← Blue, Red ← White, White ← Red, Blue ← Yellow, Violet ← Black). */
export const FORGE_LINES: Record<string, ForgeLine> = {
  // ── Yellow: Madness, discarding ──
  wlFearGas: at('madness', [P(1)]),
  wlKryb: at('turnStart', [{ k: 'discard', n: 1, may: true, then: [DRAW] }]),
  wlDespotellis: at('discard', [P(1)]),
  wlYellowImpulse: at('turnStart', [SURV(1)]),
  wlFearLantern: at('madness', [SURV(1)]),
  wlYellowRing: colourPlay('violet'),
  wlLyssa: at('madness', [P(1)], { limit: 3 }),
  wlWhisper: at('madness', [DRAW]),
  wlYellowBattery: battery('yellow'),
  // ── Black: Undying, Dredge, Tithe ──
  wlGentlemanGhost: at('turnStart', [{ k: 'take', from: 'pile', n: 1, to: 'top', may: true }]),
  wlBlackRing: at('pilePlay', [P(1)]),
  wlUndyingWill: colourPlay('blue'),
  wlDarkSummons: at('dredge', [P(2)]),
  wlTalia: met('tithe', [P(1)]),
  wlDeathsEmbrace: met('tithe', [DRAW]),
  wlKidEternity: at('turnStart', [{ k: 'undying', more: 1 }]),
  wlScar: at('pilePlay', [P(1)], { limit: 3 }),
  wlBlackBattery: battery('black'),
  // ── Red: Devour, destroying ──
  wlDexStarr: at('devour', [P(1)]),
  wlRagePlasma: at('turnStart', [{ k: 'devour', n: 2, then: [P(1)] }]),
  wlVeon: at('charge', [P(2)]),
  wlBloodRage: colourPlay('white'),
  wlRazer: at('devour', [DRAW], { min: 3 }),
  wlSkallox: met('tithe', [P(1)]),
  wlVice: at('destroyed', [P(1)], { limit: 2 }),
  wlAtrocitusFury: at('devour', [P(2)], { min: 3 }),
  wlRedBattery: battery('red'),
  // ── White: Resurrect, Tithe ──
  wlMartyrsLight: at('resurrect', [P(1)]),
  wlLastRites: at('dredge', [P(1)]),
  wlLifeSpark: met('tithe', [P(1)]),
  wlWhiteLight: colourPlay('red'),
  wlWhiteRing: at('turnStart', [IF({ tithe: 6 }, [P(1)])]),
  wlSecondChance: at('resurrect', [{ k: 'destroy', from: 'hand', n: 1, may: true }]),
  wlLifeEquation: met('tithe', [P(1), SURV(1)]),
  wlBrightestDay: at('resurrect', [P(2)]),
  wlWhiteBattery: battery('white'),
  // ── Blue: Mill, surveil ──
  wlBlueRing: at('surveil', [P(1)]),
  wlHopeFlare: at('turnStart', [MILL(1)]),
  wlRisingHope: met('mill', [P(1)]),
  wlSaintWalker: at('mill', [P(1)], { min: 3 }),
  wlShadowThief: colourPlay('yellow'),
  wlMirrorMaster: met('mill', [SURV(1)]),
  wlWarth: met('mill', [P(1)], { limit: 2 }),
  wlReverseFlash: at('mill', [DRAW], { min: 5 }),
  wlBlueBattery: battery('blue'),
  // ── Violet: Delirium, discarding and milling ──
  wlSapphireRing: met('delirium', [P(1)]),
  wlPriestess: at('discard', [MILL(1)]),
  wlHeartbreak: at('turnStart', [{ k: 'discard', n: 1, may: true, then: [P(1)] }]),
  wlCarol: colourPlay('black'),
  wlFatalDevotion: met('delirium', [SURV(1)]),
  wlEmbrace: met('delirium', [P(1)], { limit: 2 }),
  wlZamarons: at('turnStart', [IF({ delirium: 4 }, [P(2)])]),
  wlLoveConquers: met('delirium', [DRAW]),
  wlVioletBattery: battery('violet'),
}

export const FORGE_IDS = Object.keys(FORGE_LINES)
export const forgeLine = (id: string): ForgeLine | undefined => FORGE_LINES[id]

// ── The text ────────────────────────────────────────────────────────────────────────────────────────────────────

const COLOUR: Record<string, string> = { yellow: 'Yellow', black: 'Black', red: 'Red', white: 'White', blue: 'Blue', violet: 'Violet' }
const KW: Record<string, string> = { mill: 'Mill', delirium: 'Delirium', tithe: 'Tithe', evolved: 'Evolve' }

function whenText(tr: WlTrigger): string {
  switch (tr.when) {
    case 'turnStart': return 'At the start of your turn'
    case 'madness': return 'Whenever a Madness goes off'
    case 'discard': return 'When you discard a card from your hand'
    case 'pilePlay': return 'When you play a card from your discard pile'
    case 'devour': return tr.min ? `When you Devour a card costing ${tr.min} or more` : 'Whenever you Devour'
    case 'dredge': return 'When you Dredge'
    case 'charge': return 'When you charge another card'
    case 'resurrect': return 'When you Resurrect'
    case 'destroyed': return 'When a card of yours is destroyed'
    case 'surveil': return 'When you surveil'
    case 'mill': return `When ${tr.min ?? 1} or more cards have gone from your deck into your discard pile this turn`
    case 'met': return `Whenever ${KW[tr.kw ?? ''] ?? '?'} is met`
    case 'play': return tr.house ? `When you play a ${COLOUR[tr.house] ?? tr.house} card` : 'When you play a card'
    default: return `‹?${tr.when}›`
  }
}

function opText(op: WlOp): string {
  switch (op.k) {
    case 'power': return `+${op.n ?? 0} Power`
    case 'draw': return op.n === 1 ? 'draw a card' : `draw ${op.n} cards`
    case 'surveil': return `surveil ${op.n}`
    case 'mill': return op.n === 1 ? 'put the top card of your deck into your discard pile' : `put the top ${op.n} cards of your deck into your discard pile`
    case 'discard': return `you may discard a card. If you do, ${opsText(op.then ?? [])}`
    case 'take': return 'you may put a card from your discard pile on top of your deck'
    case 'undying': return 'this turn you may play one more card with Undying from your discard pile'
    case 'devour': return `Devour ${op.n} — ${opsText(op.then)}`
    case 'destroy': return 'you may destroy a card in your hand'
    case 'if': {
      const c = op.c as Record<string, number>
      const k = Object.keys(c)[0]
      return `${KW[k] ?? k} ${c[k]} — ${opsText(op.then)}`
    }
    default: return `‹?${op.k}›`
  }
}

const opsText = (ops: WlOp[]) => ops.map(opText).join(' and ')
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** A Battery line's text ("Whenever a Madness goes off, +1 Power."), or '' for a card without one. */
export function forgeLineText(id: string): string {
  const line = FORGE_LINES[id]
  if (!line) return ''
  const parts = line.slots ? [`Your Battery holds ${line.slots === 1 ? 'one more card' : `${line.slots} more cards`}.`] : []
  for (const tr of line.on) {
    const limit = tr.limit && tr.limit > 1 ? ` (up to ${tr.limit === 2 ? 'twice' : `${tr.limit} times`} a turn)` : ''
    parts.push(`${whenText(tr)}, ${opsText(tr.ops)}${limit}.`)
  }
  return parts.map(cap).join(' ')
}
