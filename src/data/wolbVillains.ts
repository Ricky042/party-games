// War of Light Balanced's Super-Villains (docs/games/dc-war-of-light-balanced.md): eighteen of them, three a colour, six a game (wol.ts wlbSvPick). Only a Balanced room deals them: the original set's ten
// (dcWolCards.ts) are not dealt there. No First Appearance and no weapon: a beaten villain joins the Battery of whoever
// beat it, outside its slots, and works every turn (its `on`, `use` and in-play keys), and nothing can take it.
// "While on top" is `wl.top` (triggers, data only) or a hook in wolPassives.ts (PASSIVES, by PASSIVE_OF).
//
// Type imports only: dcWolCards.ts imports this file's values, so a value import back would be circular.
import type { DcCard } from '../types/dc'
import type { WlColour, WlInfo, WlOp, WlTrigger } from './dcWolCards'

/** A villain's price and VP are set at the table (wol.ts wlbSvReveal); these are only what his card carries unrevealed. */
export const WLB_SV_NOMINAL = { cost: 12, vp: 4 } as const
/** Who may be face up first (never Lobo): villains whose twist is fair before anyone has an engine. */
export const WLB_SV_OPENERS = ['wlbSvPsychoPirate', 'wlbSvSinestro', 'wlbSvGrodd', 'wlbSvBlackRacer', 'wlbSvTrigon', 'wlbSvControllers']

const P = (n: number): WlOp => ({ k: 'power', n })
const DRAW = (n: number): WlOp => ({ k: 'draw', n })
const SURV = (n: number): WlOp => ({ k: 'surveil', n })
const WILL = (n: number): WlOp => ({ k: 'will', n })
const RES = (n: number): WlOp => ({ k: 'resurrect', n })
const ENTOMB = (n: number): WlOp => ({ k: 'entomb', n })
const at = (when: WlTrigger['when'], ops: WlOp[], o: Omit<WlTrigger, 'when' | 'ops'> = {}): WlTrigger => ({ when, ops, ...o })

const BEATEN = 'Beaten: it joins your Battery, outside its 3 slots.'
const sv = (id: string, name: string, colour: WlColour, top: string, owned: string, wl: Omit<WlInfo, 'colour'>): DcCard => {
  const { cost, vp } = WLB_SV_NOMINAL
  return { id, name, type: 'villain', cost, vp, copies: 1, text: `While on top: ${top}\nOwned: ${owned}\n${BEATEN}`, superVillain: true, wl: { colour, ...wl } }
}

export const WLB_VILLAINS: DcCard[] = [
  // ── Yellow · fear ──
  sv('wlbSvPsychoPirate', 'Psycho-Pirate', 'yellow', 'The first card you play each turn that is not a Construct does nothing; if it has Madness, that goes off.',
    'The first time you discard a card from your hand each turn, +1 Power.',
    { on: [at('discard', [P(1)])] }),
  sv('wlbSvRanx', 'Ranx the Sentient City', 'yellow', 'Every Battery holds 2 Constructs, not 3: play one past that and you destroy down to 2.',
    'Your Battery holds 1 more Construct.', { slotsPlus: 1 }),
  sv('wlbSvSinestro', 'Sinestro', 'yellow', 'You draw 4 cards for your new hand, not 5. Each time a Madness goes off on your turn, draw a card.',
    'Each time a card\'s Madness goes off on your turn, +1 Power (up to +2).',
    { top: [at('madness', [DRAW(1)], { limit: 9 })], on: [at('madness', [P(1)], { limit: 2 })] }),

  // ── Blue · hope ──
  sv('wlbSvAbraKadabra', 'Abra Kadabra', 'blue', 'At the start of your turn, your discard pile is shuffled into your deck.',
    'At the start of your turn, surveil 1.', { on: [at('turnStart', [SURV(1)])] }),
  sv('wlbSvGrodd', 'Gorilla Grodd', 'blue', 'At the start of your turn, the dearest card in your hand goes back on top of your deck.',
    'You may Recall one more card.', { recallPlus: 1 }),
  sv('wlbSvBrainiac', 'Brainiac', 'blue', 'The first card you buy from the Line-Up each turn goes under him instead (at most 6). Whoever beats him takes them all.',
    'Your Recall discards 1 fewer card.', { recallLess: 1 }),

  // ── Black · death ──
  sv('wlbSvBlackHand', 'Black Hand', 'black', 'A card you play from your discard pile is destroyed once it resolves (Constructs are spared).',
    'You may play one more card with Undying each turn.', { undyingPlus: 1 }),
  sv('wlbSvBlackRacer', 'The Black Racer', 'black', 'After your 6th card in a turn, you cannot choose to play another.',
    'The first time you play a card from your discard pile each turn, draw a card.', { on: [at('pilePlay', [DRAW(1)])] }),
  sv('wlbSvDarkseid', 'Darkseid', 'black', 'Each time you play a card from your discard pile, discard a card.',
    'Once each turn, discard a card: +2 Power and surveil 1.',
    { top: [at('pilePlay', [{ k: 'discard', n: 1 }], { limit: 9 })], use: { cost: { k: 'discard' }, ops: [P(2), SURV(1)], label: 'Darkseid: discard a card, +2 Power and surveil 1' } }),

  // ── Red · rage ──
  sv('wlbSvLobo', 'Lobo', 'red', 'At the start of your turn, the top card of your deck is destroyed (a starter or a Weakness is only discarded).',
    'The first time you Entomb each turn, +2 Power.', { on: [at('entomb', [P(2)])] }),
  sv('wlbSvDoomsday', 'Doomsday', 'red', 'At the end of your turn, your oldest Construct is destroyed.',
    'Each time a card of yours is destroyed on your turn, +1 Power (up to +2).', { on: [at('destroyed', [P(1)], { limit: 2 })] }),
  sv('wlbSvTrigon', 'Trigon', 'red', 'Line-Up cards cost 1 less to buy, and each one you buy destroys a card costing 1 or more from your discard pile (you choose).',
    'Your Delve counts 2 more cost.', { delvePlus: 2 }),

  // ── Green · will ──
  sv('wlbSvKanjarRo', 'Kanjar Ro', 'green', 'At the end of your turn, you lose half your Will.',
    'At the start of your turn, gain 1 Will.', { on: [at('turnStart', [WILL(1)])] }),
  sv('wlbSvCyborgSuperman', 'Cyborg Superman', 'green', 'Each time you build a Construct, discard a card.',
    'Each time you play a Construct, gain 1 Will (up to 2).', { top: [at('construct', [{ k: 'discard', n: 1 }], { limit: 9 })], on: [at('construct', [WILL(1)], { limit: 2 })] }),
  sv('wlbSvControllers', 'The Controllers', 'green', 'Nothing is swept, and a Line-Up card costs 1 more to buy for each turn it has sat there (at most 3 more).',
    'Once each turn, spend 2 Will: Entomb 4.', { use: { cost: { k: 'will', n: 2 }, ops: [ENTOMB(4)], label: 'The Controllers: spend 2 Will, Entomb 4' } }),

  // ── White · life ──
  sv('wlbSvVandalSavage', 'Vandal Savage', 'white', 'A card you Resurrect from your own Crypt goes to your discard pile, not your hand.',
    'The first time you Resurrect each turn, +1 Power.', { on: [at('resurrect', [P(1)])] }),
  sv('wlbSvEclipso', 'Eclipso', 'white', 'Nothing comes back: no Undying plays, no Resurrect, and no Ember or Black Lantern side returns at a reshuffle.',
    'At the start of your turn, you may destroy a card in your hand. If you do, +1 Power.',
    { on: [at('turnStart', [{ k: 'destroy', from: 'hand', n: 1, may: true, then: [P(1)] }])] }),
  sv('wlbSvLexLuthor', 'Lex Luthor', 'white', 'Victory Points cost 1 more for each you already own (at most 3 more).',
    'Once each turn, you may Resurrect 3.', { use: { cost: { k: 'none' }, ops: [RES(3)], label: 'Lex Luthor: Resurrect 3' } }),
]
