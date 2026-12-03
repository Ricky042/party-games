// Last Light's foes, commanders and cards: War of Light's own (src/data/dcWolCards.ts, read only), with the Bonds,
// clocks and Reactions this game gives them. Numbers are a first pass, not tuned; Bond arrays are by players [1,2,3,4].
import { WL_MAIN_DECK, wlCardOrNull } from './dcWolCards'
import type { WlColour, WlCond, WlCount, WlOp } from './dcWolCards'
import type { DcCard } from '../types/dc'
import type { LlBond, LlFoe } from '../types/lastLight'

type N4 = [number, number, number, number]
const team = (k: LlBond['k'], n: N4, o: Partial<LlBond> = {}): LlBond => ({ k, n, who: 'team', ...o })
const one = (k: LlBond['k'], n: N4, o: Partial<LlBond> = {}): LlBond => ({ k, n, who: 'one', ...o })
const light = (colour: WlColour, n: N4): LlBond => ({ k: 'light', n, who: 'team', colour })

const WILL1: N4 = [5, 8, 11, 14]
const LIGHT1: N4 = [1, 2, 3, 3]
const CHAMP2: N4 = [6, 6, 7, 7]
const LIGHT2: N4 = [2, 3, 4, 4]

export const LL_FOES: LlFoe[] = [
  // ── Tier 1: one villain per Corps ──
  { id: 'wlArkillo', tier: 1, clock: 5, reaction: [{ k: 'weakness' }], reactionText: 'Each of you gains a Weakness.',
    bonds: [team('will', WILL1), light('yellow', LIGHT1), team('madness', [1, 2, 2, 3])] },
  { id: 'wlZox', tier: 1, clock: 5, reaction: [{ k: 'destroyTopIfCost' }], reactionText: 'The top card of your deck is discarded; if it costs 1 or more, it goes to your Crypt.',
    bonds: [team('will', WILL1), light('red', LIGHT1), team('devour', [1, 1, 2, 2])] },
  { id: 'wlBlackCorps', tier: 1, clock: 5, reaction: [{ k: 'topdeckStarter' }], reactionText: 'A Punch or Vulnerability from your discard pile goes on top of your deck.',
    bonds: [team('will', WILL1), light('black', LIGHT1), team('undying', [1, 2, 2, 3])] },

  // ── Tier 2 (the full Ascent's Sector II) ──
  { id: 'wlMaxLord', tier: 2, clock: 5, reaction: [{ k: 'topdeckHand' }], reactionText: 'Put a card from your hand on top of your deck.',
    bonds: [one('champion', CHAMP2), light('white', LIGHT2), team('resurrect', [1, 2, 2, 3])] },
  { id: 'wlCaptainCold', tier: 2, clock: 5, reaction: [{ k: 'mill', n: 2 }, { k: 'topdeckHand' }], reactionText: 'The top two cards of your deck go to your discard pile, then put a card from your hand on top of your deck.',
    bonds: [one('champion', CHAMP2), light('blue', LIGHT2), team('mill', [1, 1, 2, 2], { at: 4 })] },
  { id: 'wlPredator', tier: 2, clock: 5, reaction: [{ k: 'weaknessUnlessDelirium', n: 4 }], reactionText: 'Each of you below Delirium 4 gains a Weakness.',
    adapted: 'His own Delirium Attack, turned on you.',
    bonds: [team('strike', [1, 2, 2, 3]), light('violet', LIGHT2), team('delirium', [1, 1, 2, 2], { at: 4 })] },

  // ── Super-Villains ──
  { id: 'wlSvKrona', tier: 3, clock: 6, reaction: [], reactionText: 'No Reaction of his own.',
    fa: [{ k: 'destroyHighest' }], faText: 'Each of you destroys the card with the highest cost in your hand.',
    passive: 'krona', passiveText: 'The Shared Clock: once the team has played this many cards in a round, nobody plays more.',
    cap: [6, 10, 14, 18],
    bonds: [team('resurrect', [1, 2, 3, 3]), team('will', [9, 14, 19, 24]), team('spectrum', [2, 3, 4, 5]), one('champion', [8, 8, 8, 8])] },
  { id: 'wlSvRelic', tier: 3, clock: 6, reaction: [], reactionText: 'No Reaction of his own.',
    fa: [{ k: 'weaknessIfCommander' }], faText: 'Each of you with a commander in play gains a Weakness.',
    passive: 'relic', passiveText: 'The colours you played last round go dark: Power and plain text still work, but no keywords, and they don’t count for Bonds.',
    bonds: [team('spectrum', [3, 4, 5, 6]), team('will', [12, 18, 24, 30], { lessPerColour: 2 }), one('champion', [8, 8, 9, 9]), team('strike', [1, 2, 3, 3])] },
  { id: 'wlSvAntiMonitor', tier: 3, clock: 8, reaction: [], reactionText: 'No Reaction of his own.',
    fa: [{ k: 'weakness' }], faText: 'Each of you gains a Weakness.', adapted: 'His First Appearance counts Ongoing cards, which this game has none of.',
    passive: 'raid', passiveText: 'Raid Boss: Power poured into him stays, round after round.',
    bonds: [team('raid', [11, 22, 33, 44]), one('champion', [10, 10, 11, 12]), team('spectrum', [4, 5, 6, 6]), team('strike', [2, 3, 4, 5]), team('delirium', [1, 1, 2, 2], { at: 4 })] },
]

const FOE_BY_ID = new Map(LL_FOES.map(f => [f.id, f]))
export const llFoe = (id: string): LlFoe => {
  const f = FOE_BY_ID.get(id)
  if (!f) throw new Error('Unknown Last Light foe: ' + id)
  return f
}
export const llFoeOrNull = (id: string): LlFoe | undefined => FOE_BY_ID.get(id)

/** The run's shape: SHORT (the user's pick for the first test, 2026-12-03) is Sector I only: two tier-1 villains, then
 *  Krona or Relic. FULL adds Sector II (two tier-2 villains, then the Anti-Monitor). */
export const LL_SECTORS: { tier: 1 | 2; villains: number; bosses: string[] }[] = [
  { tier: 1, villains: 2, bosses: ['wlSvKrona', 'wlSvRelic'] },
  { tier: 2, villains: 2, bosses: ['wlSvAntiMonitor'] },
]
export type LlLength = 'short' | 'full'
export const LL_LENGTH: LlLength = 'short'

/** The six simple commanders, each with its two-card starter kit (in place of two Punches). */
export const LL_COMMANDERS: { id: string; kit: [string, string] }[] = [
  { id: 'wlcPsychoPirate', kit: ['wlFearGas', 'wlKryb'] },
  { id: 'wlcHawkman', kit: ['wlUndyingWill', 'wlGentlemanGhost'] },
  { id: 'wlcBlackRacer', kit: ['wlDexStarr', 'wlBloodRage'] },
  { id: 'wlcChampion', kit: ['wlJasonTodd', 'wlWhiteLight'] },
  { id: 'wlcAtom', kit: ['wlHopeFlare', 'wlBlueRing'] },
  { id: 'wlcStarSapphire', kit: ['wlSapphireRing', 'wlPriestess'] },
]
export const llKit = (cmd: string): [string, string] => LL_COMMANDERS.find(c => c.id === cmd)?.kit ?? ['punch', 'punch']

/** The ops this game's interpreter runs. */
const OPS = new Set<WlOp['k']>(['power', 'draw', 'surveil', 'mill', 'discard', 'destroy', 'devour', 'resurrect', 'take', 'play', 'if',
  'toTop', 'undying', 'destroySelf', 'attack', 'eachFoe'])
const COUNTS = new Set<WlCount['of']>(['pileType', 'pileTypes', 'pileCryptTypes', 'crypt', 'mem', 'mill', 'last', 'lastCost', 'playedTypes', 'pileUndying', 'evolve'])

function opsOk(ops: WlOp[] | undefined): boolean {
  for (const op of ops ?? []) {
    if (!OPS.has(op.k)) return false
    if ((op.k === 'power' || op.k === 'draw' || op.k === 'mill') && op.per && !COUNTS.has(op.per.of)) return false
    if (op.k === 'play' && op.from !== 'pile') return false
    if (op.k === 'if' && (!condOk(op.c) || !opsOk(op.then) || !opsOk(op.else))) return false
    if ((op.k === 'devour' || op.k === 'discard' || op.k === 'destroy') && !opsOk(op.then)) return false
  }
  return true
}
const condOk = (c: WlCond) => !('evolved' in c)

/** A War of Light card this slice plays: its ops are all ones the interpreter runs, and it has no Ongoing, Location,
 *  Dredge, pile passive or Black Lantern side (those are for a later slice). */
export function llSupported(c: DcCard): boolean {
  const wl = c.wl
  if (!wl) return false
  if (c.ongoing || c.type === 'location' || wl.dredge || wl.use || wl.on || wl.pile || wl.undyingGrant || wl.undyingPlus) return false
  if (wl.devourLess || wl.deliriumLess || wl.millPlus) return false
  return opsOk(wl.fx) && opsOk(wl.madness) && opsOk(wl.defend)
}

const FOE_IDS = new Set(LL_FOES.map(f => f.id))
/** The Line-Up's cards: War of Light's main deck that this slice plays, foes left out (they are the foes). */
export const LL_CARDS: DcCard[] = WL_MAIN_DECK.filter(c => llSupported(c) && !FOE_IDS.has(c.id))

/** The plain cards the game shows by id. */
export const llCard = (id: string): DcCard | undefined => wlCardOrNull(id)
