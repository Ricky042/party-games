// War of Light Balanced's Super-Villains (docs/games/dc-war-of-light-balanced.md): eighteen of them, three a colour, one
// at each tier, dealt seven a game in tier order (wol.ts wolSetup). Only a Balanced room deals them: the original set's ten
// (dcWolCards.ts) are not dealt there. No First Appearance and no weapon: a beaten villain joins the Battery of whoever
// beat it, outside its slots, and works every turn (its `on`, `use` and in-play keys), and nothing can take it.
// "While on top" is `wl.top` (triggers, data only) or a hook in wolPassives.ts (PASSIVES, by PASSIVE_OF).
//
// Type imports only: dcWolCards.ts imports this file's values, so a value import back would be circular.
import type { DcCard } from '../types/dc'
import type { WlColour, WlInfo, WlOp, WlTrigger } from './dcWolCards'

/** The tiers: cost and printed VP. Each colour has one villain at each. */
export const WLB_SV_TIERS = { 1: { cost: 11, vp: 4 }, 2: { cost: 14, vp: 5 }, 3: { cost: 17, vp: 7 } } as const
export type WlbTier = keyof typeof WLB_SV_TIERS
/** The stack: 2 of Tier I, then 3 of Tier II, then 2 of Tier III (seven a game). */
export const WLB_SV_STACK: WlbTier[] = [1, 1, 2, 2, 2, 3, 3]

const P = (n: number): WlOp => ({ k: 'power', n })
const DRAW = (n: number): WlOp => ({ k: 'draw', n })
const SURV = (n: number): WlOp => ({ k: 'surveil', n })
const WILL = (n: number): WlOp => ({ k: 'will', n })
const RES = (n: number): WlOp => ({ k: 'resurrect', n })
const ENTOMB = (n: number): WlOp => ({ k: 'entomb', n })
const at = (when: WlTrigger['when'], ops: WlOp[], o: Omit<WlTrigger, 'when' | 'ops'> = {}): WlTrigger => ({ when, ops, ...o })

const BEATEN = 'Beaten: it joins your Battery, outside its 3 slots.'
const tiers: Record<string, WlbTier> = {}
const sv = (id: string, name: string, colour: WlColour, tier: WlbTier, top: string, owned: string, wl: Omit<WlInfo, 'colour'>): DcCard => {
  tiers[id] = tier
  const { cost, vp } = WLB_SV_TIERS[tier]
  return { id, name, type: 'villain', cost, vp, copies: 1, text: `While on top: ${top}\nOwned: ${owned}\n${BEATEN}`, superVillain: true, wl: { colour, ...wl } }
}

export const WLB_VILLAINS: DcCard[] = [
  // ── Yellow · fear ──
  sv('wlbSvPsychoPirate', 'Psycho-Pirate', 'yellow', 1, 'At the start of your turn, discard a random card from your hand, then draw a card.',
    'The first time you discard a card from your hand each turn, +1 Power.',
    { top: [at('turnStart', [{ k: 'discardRandom', n: 1 }, DRAW(1)])], on: [at('discard', [P(1)])] }),
  sv('wlbSvRanx', 'Ranx the Sentient City', 'yellow', 2, 'Every Battery holds 2 Constructs, not 3: play one past that and you destroy down to 2.',
    'Your Battery holds 1 more Construct.', { slotsPlus: 1 }),
  sv('wlbSvSinestro', 'Sinestro', 'yellow', 3, 'You draw 4 cards for your new hand, not 5.',
    'Each time a card\'s Madness goes off on your turn, +1 Power (up to +2).',
    { on: [at('madness', [P(1)], { limit: 2 })] }),

  // ── Blue · hope ──
  sv('wlbSvAbraKadabra', 'Abra Kadabra', 'blue', 1, 'Cards you buy from the Line-Up go on top of your deck.',
    'At the start of your turn, surveil 1.', { on: [at('turnStart', [SURV(1)])] }),
  sv('wlbSvGrodd', 'Gorilla Grodd', 'blue', 2, 'At the start of your turn, put a card from your hand on top of your deck, then surveil 2.',
    'You may Recall one more card.', { top: [at('turnStart', [{ k: 'toTop', n: 1 }, SURV(2)])], recallPlus: 1 }),
  sv('wlbSvBrainiac', 'Brainiac', 'blue', 3, 'Each card swept from the Line-Up costing 4 or more is bottled under him (at most 4). Whoever beats him puts them into their discard pile.',
    'Your Recall discards 1 fewer card.', { recallLess: 1 }),

  // ── Black · death ──
  sv('wlbSvBlackHand', 'Black Hand', 'black', 1, 'The first time you play a card from your discard pile each turn, +1 Power and surveil 1.',
    'You may play one more card with Undying each turn.', { top: [at('pilePlay', [P(1), SURV(1)])], undyingPlus: 1 }),
  sv('wlbSvBlackRacer', 'The Black Racer', 'black', 2, 'The oldest card swept each turn is destroyed, not put under the main deck.',
    'The first time you play a card from your discard pile each turn, draw a card.', { on: [at('pilePlay', [DRAW(1)])] }),
  sv('wlbSvDarkseid', 'Darkseid', 'black', 3, 'At the start of your turn, discard a card.',
    'Once each turn, discard a card: +2 Power and surveil 1.',
    { top: [at('turnStart', [{ k: 'discard', n: 1 }])], use: { cost: { k: 'discard' }, ops: [P(2), SURV(1)], label: 'Darkseid: discard a card, +2 Power and surveil 1' } }),

  // ── Red · rage ──
  sv('wlbSvLobo', 'Lobo', 'red', 1, 'At the start of your turn, Entomb 3.',
    'The first time you Entomb each turn, +2 Power.', { top: [at('turnStart', [ENTOMB(3)])], on: [at('entomb', [P(2)])] }),
  sv('wlbSvDoomsday', 'Doomsday', 'red', 2, 'Every Ember goes off twice.',
    'Each time a card of yours is destroyed on your turn, +1 Power (up to +2).', { on: [at('destroyed', [P(1)], { limit: 2 })] }),
  sv('wlbSvTrigon', 'Trigon', 'red', 3, 'To beat him you also destroy 2 cards from your hand or discard pile (as many as you have).',
    'Your Delve counts 2 more cost.', { delvePlus: 2 }),

  // ── Green · will ──
  sv('wlbSvKanjarRo', 'Kanjar Ro', 'green', 1, 'Spending Will costs 1 more.',
    'At the start of your turn, gain 1 Will.', { on: [at('turnStart', [WILL(1)])] }),
  sv('wlbSvCyborgSuperman', 'Cyborg Superman', 'green', 2, 'The first time you play a Construct each turn, +1 Power and gain 1 Will.',
    'Each time you play a Construct, gain 1 Will (up to 2).', { top: [at('construct', [P(1), WILL(1)])], on: [at('construct', [WILL(1)], { limit: 2 })] }),
  sv('wlbSvControllers', 'The Controllers', 'green', 3, 'The Line-Up doesn\'t move on: nothing is swept at the end of a turn.',
    'Once each turn, spend 2 Will: Entomb 4.', { use: { cost: { k: 'will', n: 2 }, ops: [ENTOMB(4)], label: 'The Controllers: spend 2 Will, Entomb 4' } }),

  // ── White · life ──
  sv('wlbSvVandalSavage', 'Vandal Savage', 'white', 1, 'At the start of your turn, Resurrect 2.',
    'The first time you Resurrect each turn, +1 Power.', { top: [at('turnStart', [RES(2)])], on: [at('resurrect', [P(1)])] }),
  sv('wlbSvEclipso', 'Eclipso', 'white', 2, 'Nothing comes back: no Undying plays, no Resurrect, and no Ember or Black Lantern side returns at a reshuffle.',
    'At the start of your turn, you may destroy a card in your hand. If you do, +1 Power.',
    { on: [at('turnStart', [{ k: 'destroy', from: 'hand', n: 1, may: true, then: [P(1)] }])] }),
  sv('wlbSvLexLuthor', 'Lex Luthor', 'white', 3, 'Victory Points cost 2 more.',
    'Once each turn, you may Resurrect 3.', { use: { cost: { k: 'none' }, ops: [RES(3)], label: 'Lex Luthor: Resurrect 3' } }),
]

/** A villain's tier (1 to 3). */
export const wlbSvTier = (id: string): WlbTier | undefined => tiers[id.split('#')[0]]
