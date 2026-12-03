// The DC Deck-Building Game's tutorial, part four (/#/tutorials/dc/4): War of Light, our own set of the Lantern Corps. The
// commander draft (you pick Hawkman), then one turn: Madness (a Yellow discard pays off), calling the commander,
// Undying (playing a card from your discard pile), Devour into the Crypt, Tithe, Delirium, the Line-Up moving on, then
// Priya's turn. Every move goes through the rules engine; dcWol.test.ts plays the whole script.
import type { DcState } from '../types/dc'
import {
  activateDcAbility, answerDc, buildDcPlayer, buildInitialDcState, buyCard, endTurn, setDcBaseOptions, startDc, wolCommanderInst,
} from '../utils/dcLogic'
import { draftWith } from '../utils/dc/bn'
import { getStoredName } from '../utils/roomCode'
import type { TutorialDef, TutorialStep } from './types'
import { DC_HOLD, DC_ME, DC_PASSES, DC_THEM, choice, pickAim, play, watch } from './dc'

const storedName = () => { try { return getStoredName().trim() || 'You' } catch { return 'You' } }

// the rack of the draft: Priya's pick first (the first to pick plays last), then yours
const RACK = ['wlhStarSapphire', 'wlhHawkman', 'wlhMera']
const HAWKMAN = 'wlhHawkman'
const BLACK_RING = 'wlBlackRing#70'
const YELLOW_RING = 'wlYellowRing#70'
const SCARECROW = 'wlScarecrow#70'
const SUPERBOY = 'wlSuperboy#80'

/** What War of Light's tutorial hides behind a tap, as well as the base set's: the Super-Villain's intro card, a
 *  passive's moment band, the news. */
export const WOL_HOLD = DC_HOLD + ', [data-dc-pvintro], [data-dc-pvmoment], [data-dc-news]'

/** A War of Light table at the commander draft: Priya has taken Star Sapphire, the rack waits on you. Your hand, deck,
 *  pile, Crypt and the Line-Up are rigged now, so the turn that follows your pick is the one the script wants. */
export function dcWolStart(): DcState {
  let lobby = buildInitialDcState('LEARN4', DC_ME, storedName())
  lobby.players[DC_THEM] = buildDcPlayer(DC_THEM, 'Priya', false, 1)
  lobby.seatOrder.push(DC_THEM)
  lobby = setDcBaseOptions(lobby, { wol: true }) as DcState
  let st = startDc(lobby, 4242) as DcState
  st = draftWith(st, [DC_THEM, DC_ME], RACK)
  st = answerDc(st, DC_THEM, { cards: [], option: RACK[0] }) as DcState

  const me = st.players[DC_ME]
  // Slushh and the Yellow Lantern Ring (Madness), Blood Rage and Scarecrow (Devour), The Life Equation (Tithe)
  me.hand = ['wlSlushh#70', YELLOW_RING, 'wlBloodRage#70', SCARECROW, 'wlLifeEquation#70']
  // The Life Equation draws two: Love's Embrace (Delirium) and a Punch; then the next hands
  me.deck = ['wlEmbrace#70', 'punch#61', 'punch#62', 'punch#63', 'punch#64', 'vulnerability#61', 'punch#65', 'punch#66', 'punch#67', 'vulnerability#62']
  // a Black Lantern Ring (Undying) and a Punch in the pile; a Book of Parallax already in the Crypt
  me.discard = [BLACK_RING, 'punch#60']
  me.crypt = ['wlBookOfParallax#70']
  const them = st.players[DC_THEM]
  them.hand = ['punch#90', 'punch#91', 'punch#92', 'punch#93', 'vulnerability#90']
  them.deck = ['punch#94', 'punch#95', 'punch#96', 'vulnerability#91', 'punch#97', 'punch#98', 'punch#99', 'vulnerability#92']
  them.discard = []
  // oldest first: the two on the left are the next out
  st.lineUp = ['wlDexStarr#80', 'wlTalia#80', SUPERBOY, 'wlWarth#80', 'wlBlackestNight#80']
  st.wlOrder = [...st.lineUp]
  // the heroes-dealt reveal counts as seen (the screen shows it while logCount is 1): the guide panel would hide its button
  st.logCount = Math.max(st.logCount, 2)
  return st
}

const pileHas = (st: DcState, inst: string) => st.players[DC_ME].discard.includes(inst)
const cryptHas = (st: DcState, id: string) => (st.players[DC_ME].crypt ?? []).some(c => c.startsWith(id))
const commander = (st: DcState) => wolCommanderInst(st, DC_ME) ?? ''
const called = (st: DcState) => st.players[DC_ME].locations.some(l => l.startsWith('wlc'))

const step = (id: string, title: string, text: string, aim?: TutorialStep<DcState>['aim']): TutorialStep<DcState> =>
  ({ id, go: 'next', title, text, ...(aim ? { aim } : {}) })

export const DC_TUTORIAL_WOL: TutorialDef<DcState> = {
  game: 'dc4',
  title: 'DC Deck-Building Game: War of Light',
  start: dcWolStart,
  passes: DC_PASSES,
  hold: WOL_HOLD,
  steps: [
    step('wol', 'War of Light',
      'Our own set: the Lantern Corps at war. It plays on the base set’s rules, with its own cards. Six colours, each with a trick of its own.'),
    step('rack', 'Your commander', 'Every hero here is a commander. Priya took hers; Hawkman is yours.', () => [{ sel: ['[data-rack="wlhHawkman"]'] }]),
    {
      id: 'pick', go: 'move', title: 'Pick Hawkman', hint: 'Tap PICK HAWKMAN.',
      text: 'Hawkman is Black, the colour of death. He costs 3 to call, and once he’s in play the first card you play from your discard pile each turn gives +2 Power.',
      aim: () => [{ sel: ['[data-dc="pick"]'] }],
      accept: (_p, n) => n.players[DC_ME].hero === HAWKMAN, done: st => st.players[DC_ME].hero === HAWKMAN,
      play: st => answerDc(st, DC_ME, { cards: [], option: HAWKMAN }),
    },
    step('cmd', 'Waiting beside you', 'A commander does nothing until you pay to call it, on your turn. Then it stays in play.', () => [{ sel: ['[data-dc="cmd"]'] }]),
    step('corps', 'Six Corps', 'Each card wears its Corps’ colour, and each colour has a keyword. Yellow is Madness, Black Undying, Red Devour, White Resurrect, Blue Mill, Violet Delirium.',
      () => [{ sel: ['[data-dc^="hand:"]'] }]),
    play('wlSlushh#70', {
      title: 'Discard for Madness', text: 'Slushh is Yellow, the fear Corps: +2 Power, and you may discard a card for +1 more.',
      read: 'Play Slushh.',
    }),
    { ...choice('discard', 'Discard the Ring', 'Pick the Yellow Lantern Ring, then DISCARD.', cards => cards.filter(c => c.startsWith('wlYellowRing')).slice(0, 1)), aim: pickAim('wlYellowRing', 'Tap DISCARD.'),
      text: 'The Ring has Madness: when it’s discarded on your turn, it goes off.',
      accept: (_p, n) => pileHas(n, YELLOW_RING) },
    step('madness', 'Madness', 'Madness paid +2 Power the moment the Ring hit your pile. Five Power so far, and the Ring waits in your pile.', () => [{ sel: ['[data-dc="burst"]'] }]),
    {
      id: 'call', go: 'move', title: 'Call Hawkman', hint: 'Tap Hawkman, then CALL.',
      text: 'Pay 3 Power and Hawkman comes into play, for the rest of the game.',
      aim: () => [{ sel: ['[data-dc="action"]'], text: 'Call him: 3 of your 5 Power.', hint: 'Tap CALL.' }, { sel: ['[data-dc="cmd"]'] }],
      accept: (_p, n) => called(n), done: called,
      play: st => activateDcAbility(st, DC_ME, 'call:' + commander(st)),
    },
    {
      id: 'undying', go: 'move', title: 'Undying', hint: 'Open your pile, then PLAY the Ring.',
      text: 'Black’s keyword: once a turn, play a card with Undying from your discard pile, free. The Black Lantern Ring is there, and Hawkman adds +2.',
      aim: () => [{ sel: ['[data-dc="action"]'], hint: 'Tap PLAY.' }, { sel: [`[data-hint="pile:${BLACK_RING}"] [data-dc="rise"]`], hint: 'Tap PLAY on the Ring.' }, { sel: ['[data-dc="discard"]'], hint: 'Tap your discard pile.' }],
      accept: (p, n) => pileHas(p, BLACK_RING) && !pileHas(n, BLACK_RING), done: st => !pileHas(st, BLACK_RING),
      play: st => activateDcAbility(st, DC_ME, 'undying:' + BLACK_RING),
    },
    play('wlBloodRage#70', {
      title: 'Devour', text: 'Blood Rage is Red, the rage Corps. Devour 3: destroy a card that costs 3 or more, and +3 Power.',
      read: 'Play Blood Rage.',
    }),
    { ...choice('devour', 'Eat a card', 'Pick the Scarecrow, then DESTROY.', cards => cards.filter(c => c.startsWith('wlScarecrow')).slice(0, 1)), aim: pickAim('wlScarecrow', 'Tap DESTROY.'),
      text: 'Devour a card that cost 3 or more. A destroyed card isn’t gone: it goes to your Crypt.',
      accept: (_p, n) => cryptHas(n, 'wlScarecrow') },
    step('crypt', 'Your Crypt', 'Cards in your Crypt still score. Tithe counts what they cost in all: eight now, the Scarecrow and a Book of Parallax.',
      () => [{ sel: ['[data-dc="tithe"]', '[data-dc="crypt"]'] }]),
    play('wlLifeEquation#70', {
      title: 'Tithe', text: 'The Life Equation: +2 Power, and Tithe 8: if your Crypt is worth 8, draw two cards.',
      read: 'Play it. Your Crypt is worth 8.',
    }),
    step('delirium', 'Delirium', 'Delirium counts the card types in your pile and Crypt together. Starter, Equipment and Villain: three types.', () => [{ sel: ['[data-dc="discard"]'] }]),
    play('wlEmbrace#70', {
      title: 'Delirium on', text: 'Love’s Embrace is Violet: +2 Power, and Delirium 3 gives +3 more.',
      read: 'Play it: you have three types.',
    }),
    { id: 'toRack', go: 'move', title: 'To the rack', hint: 'Tap the rack button.', until: '[data-dc="kick"]',
      aim: () => [{ sel: ['[data-dc="toRack"]'] }], text: '17 Power to spend. Over to the rack.' },
    step('lineUp', 'The Line-Up moves on', 'At the end of every turn, whatever is bought, the two cards that have been here longest sink to the bottom of the main deck. Look for NEXT OUT.',
      () => [{ sel: ['[data-dc="lineUp:0"]', '[data-dc="lineUp:1"]'] }]),
    {
      id: 'buy', go: 'move', title: 'Buy a card', hint: 'Tap the lit card.',
      text: 'The Blackest Night: +4 Power, and Undying. Next turn it’s free to play from your pile.',
      aim: st => [{ sel: ['[data-dc="action"]'], text: 'Buy it: 7 Power.', hint: 'Tap BUY.' }, { sel: [`[data-dc="lineUp:${st.lineUp.indexOf('wlBlackestNight#80')}"]`] }],
      accept: (p, n) => p.lineUp.includes('wlBlackestNight#80') && !n.lineUp.includes('wlBlackestNight#80'),
      done: st => !st.lineUp.includes('wlBlackestNight#80'),
      play: st => buyCard(st, DC_ME, { from: 'lineUp', inst: 'wlBlackestNight#80' }),
    },
    {
      id: 'end', go: 'move', title: 'End your turn', hint: 'Spend the rest if you like, then END TURN.',
      text: 'Anything left is lost. The Super-Villains cost more than you have, so end your turn.',
      aim: () => [{ sel: ['[data-dc="endTurn"]'] }],
      accept: (p, n) => n.turn?.pid === DC_THEM && p.turn?.pid === DC_ME, done: st => st.turn?.pid === DC_THEM,
      play: st => endTurn(st, DC_ME),
    },
    watch('priya', 'Priya’s turn', 'Priya plays her hand and buys.'),
    { id: 'done', go: 'end', title: 'That’s War of Light',
      text: 'Corps and commanders, Madness, Undying, Devour into the Crypt, Tithe and Delirium. Play on from here, or start again.' },
  ],
}

