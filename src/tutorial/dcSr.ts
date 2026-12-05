// The DC Deck-Building Game's tutorial, part six (/#/tutorials/dc/6): Saltroad, our own world on the War of Light
// engine. The Master draft (you pick Ilun the Mirage-Weaver), then two turns: a card hitched into the Caravan, Mirages
// keeping Ilun's Vow, Trail and Align, Inscribing Omens into Legend, a Bazaar card Reserved, the Calamity and its Omen
// toll; Priya's turn; the Caravan going off, the Sphinx beaten, and how the game ends. Every move goes through the rules
// engine; dcSr.test.ts plays the whole script.
import type { DcState } from '../types/dc'
import {
  activateDcAbility, answerDc, buildDcPlayer, buildInitialDcState, buyCard, endTurn, playCard, promptOf, setDcBaseOptions, startDc,
} from '../utils/dcLogic'
import { draftWith } from '../utils/dc/bn'
import { getStoredName } from '../utils/roomCode'
import type { TutorialDef, TutorialStep } from './types'
import { DC_ME, DC_PASSES, DC_THEM, handEmpty, play, playAll, watch } from './dc'
import { WOL_HOLD } from './dcWol'

const storedName = () => { try { return getStoredName().trim() || 'You' } catch { return 'You' } }

// the rack of the draft: Priya's pick first (the first to pick plays last), then yours
const RACK = ['srmHadra', 'srmIlun', 'srmMerit']
const ILUN = 'srmIlun'
const WELL_DIGGER = 'srWellDigger#70'
const SCOUT = 'srScoutCaptain#80'
const SPHINX = 'srcSphinx'

/** A Saltroad table at the Master draft: Priya has taken Hadra, the rack waits on you. Your hand, deck, the Bazaar and
 *  the Calamities are rigged now, so the two turns that follow your pick are the ones the script wants. */
export function dcSrStart(): DcState {
  let lobby = buildInitialDcState('LEARN6', DC_ME, storedName())
  lobby.players[DC_THEM] = buildDcPlayer(DC_THEM, 'Priya', false, 1)
  lobby.seatOrder.push(DC_THEM)
  lobby = setDcBaseOptions(lobby, { saltroad: true }) as DcState
  let st = startDc(lobby, 4242) as DcState
  st = draftWith(st, [DC_THEM, DC_ME], RACK)
  st = answerDc(st, DC_THEM, { cards: [], option: RACK[0] }) as DcState

  const me = st.players[DC_ME]
  // Well-Digger to hitch; Mirage-Caller (Mirage 2) for Ilun's Vow; Road-Singer (Trail, Align 3); two Dust (6 Water in all: the Sphinx waits a turn)
  me.hand = [WELL_DIGGER, 'srMirageCaller#70', 'srRoadSinger#70', 'srDust#72', 'srDust#73']
  // the next hand: Dune Runner and four Rations; then more
  me.deck = ['srDuneRunner#70', 'srRation#72', 'srRation#73', 'srRation#74', 'srRation#75', 'srDust#70', 'srRation#76', 'srRation#77', 'srDust#71', 'srRation#78']
  me.discard = []
  me.locations = []
  const them = st.players[DC_THEM]
  them.hand = ['srRation#90', 'srRation#91', 'srRation#92', 'srDust#90', 'srDust#91']
  them.deck = ['srRation#93', 'srRation#94', 'srRation#95', 'srRation#96', 'srDust#92', 'srRation#97', 'srRation#98', 'srDust#93', 'srRation#99', 'srRation#89']
  them.discard = []
  // oldest first: the two on the left are the next out (at most two of a House)
  st.lineUp = ['srStonecutter#80', 'srHeatShimmer#80', SCOUT, 'srMerchantPrince#80', 'srCaravanMarshal#80']
  st.wlOrder = [...st.lineUp]
  // the Sphinx risen, the Thirst-Mother next
  const sv = st.superVillains
  const sphinx = sv.find(v => v.startsWith(SPHINX))
  const mother = sv.find(v => v.startsWith('srcThirstMother'))
  st.superVillains = [sphinx ?? `${SPHINX}#0`, mother ?? 'srcThirstMother#0', ...sv.filter(v => v !== sphinx && v !== mother)].slice(0, sv.length)
  // the deal counts as seen (the screen shows it while logCount is 1): the guide panel would hide its button
  st.logCount = Math.max(st.logCount, 2)
  return st
}

const mine = (st: DcState) => st.players[DC_ME]
const inHand = (st: DcState, pre: string) => mine(st).hand.find(c => c.startsWith(pre))
const hitched = (st: DcState) => mine(st).locations.includes(WELL_DIGGER)
/** the trophy-or-weapon question for the Calamity you just beat */
const spoilsAsked = (st: DcState) => { const q = promptOf(st, DC_ME); return !!q && q.pending.cont.card === '_wl' && q.pending.cont.step === 'spoils' }
const mirages = (st: DcState) => mine(st).hand.filter(c => c.startsWith('srMirage#')).length
/** play one Mirage: the first in your hand, ringed alone */
const mirage = (id: string, title: string, text: string, n: number): TutorialStep<DcState> => ({
  id, go: 'move', title, text, hint: 'Tap the Mirage.',
  aim: st => [{ sel: ['[data-dc="action"]'], hint: 'Tap PLAY IT.' }, { sel: [`[data-dc="hand:${inHand(st, 'srMirage#') ?? ''}"]`] }],
  accept: (p, n) => mirages(n) === mirages(p) - 1, done: st => Number(st.turn?.mem?.miragePlayed ?? 0) >= n,
  play: st => { const m = inHand(st, 'srMirage#'); return m ? playCard(st, DC_ME, m) : null },
})

const step = (id: string, title: string, text: string, aim?: TutorialStep<DcState>['aim']): TutorialStep<DcState> =>
  ({ id, go: 'next', title, text, ...(aim ? { aim } : {}) })

export const DC_TUTORIAL_SR: TutorialDef<DcState> = {
  game: 'dc6',
  title: 'DC Deck-Building Game: Saltroad',
  start: dcSrStart,
  passes: DC_PASSES,
  hold: WOL_HOLD,
  steps: [
    step('sr', 'Saltroad',
      'Our own world: desert caravans, no heroes. You play cards for Water, spend it, and win on Legend.'),
    step('rack', 'Your Master', 'You lead a caravan as its Master. Priya took Hadra; Ilun is yours.', () => [{ sel: ['[data-rack="srmIlun"]'] }]),
    {
      id: 'pick', go: 'move', title: 'Pick Ilun', hint: 'Tap PICK.',
      text: 'Ilun the Mirage-Weaver: a Dunerunner. Every Master has a Vow; keep it and their Boon unlocks.',
      aim: () => [{ sel: ['[data-dc="pick"]'] }],
      accept: (_p, n) => n.players[DC_ME].hero === ILUN, done: st => st.players[DC_ME].hero === ILUN,
      play: st => answerDc(st, DC_ME, { cards: [], option: ILUN }),
    },
    step('vow', 'The Vow', 'Ilun’s Vow: play 2 Mirages in one turn. Then the Boon, a Mirage at the start of every turn, is yours for good.',
      () => [{ sel: ['[data-dc="vow"]'] }]),
    step('houses', 'Four Houses', 'Each card belongs to a House: Wardens, Dunerunners, Embers or Ledgers. Each House has a trick of its own.',
      () => [{ sel: ['[data-dc^="hand:"]'] }]),
    {
      id: 'hitch', go: 'move', title: 'Hitch a card', hint: 'Tap Well-Digger, then HITCH.',
      text: 'A card with a Caravan line can be hitched instead of played: no effect now, but its line works every turn after.',
      aim: () => [{ sel: ['[data-dc="hitch"]'], hint: 'Tap HITCH INTO YOUR CARAVAN.' }, { sel: [`[data-dc="hand:${WELL_DIGGER}"]`] }],
      accept: (_p, n) => hitched(n), done: hitched,
      play: st => activateDcAbility(st, DC_ME, 'sr:hitch:' + WELL_DIGGER),
    },
    step('caravan', 'Your Caravan', 'Well-Digger now gives +1 Water at the start of each turn. Five camels; hitch into a full Caravan and one card is sent away.',
      () => [{ sel: ['[data-dc^="on:"]'] }]),
    play('srMirageCaller#70', {
      title: 'Mirages', text: 'Mirage-Caller puts 2 Mirages in your hand. A Mirage is +1 Water and goes back to its stack at the end of the turn.',
      read: 'Play Mirage-Caller.',
    }),
    mirage('mirage1', 'The first Mirage', 'A Mirage is +1 Water. Play one.', 1),
    mirage('mirage2', 'Keep the Vow', 'Play the second: two Mirages in one turn keeps Ilun’s Vow.', 2),
    step('kept', 'Vow kept', 'Ilun’s Boon is in play for the rest of the game, and a kept Vow pays +1 Omen.', () => [{ sel: ['[data-dc="vow"]'] }]),
    play('srRoadSinger#70', {
      title: 'Trail and Align', text: 'Road-Singer: Trail gives a Mirage if the card before it was a Dunerunner. Align 3 gives an Omen if you’ve played 3 Dunerunners this turn.',
      read: 'Play it: both are met.',
    }),
    step('align', 'Align', 'Align counts this turn’s cards of the card’s House. Cards of a neighbouring House count half. The Sphinx adds +1 Water to your first Align.',
      () => [{ sel: ['[data-dc="burst"]'] }]),
    playAll('playAll1', 'Play the rest', 'Play All plays the rest of your hand.'),
    {
      id: 'inscribe', go: 'move', title: 'Inscribe', hint: 'Tap INSCRIBE 3→1, then its button.',
      text: 'You have 4 Omens: 2 from Low Sun (the fewest Legend gets 2 each turn), the Vow and Align. Once a turn, Inscribe 3 for 1 Legend, 5 for 2 or 7 for 3. Water never buys Legend.',
      aim: () => [{ sel: ['[data-dc="trayAct"]'], hint: 'Tap INSCRIBE.' }, { sel: ['[data-dc="tap:sr:inscribe:1"]'] }],
      accept: (_p, n) => (n.players[DC_ME].srInscribed ?? 0) === 1, done: st => (mine(st).srInscribed ?? 0) === 1,
      play: st => activateDcAbility(st, DC_ME, 'sr:inscribe:1'),
    },
    { id: 'toRack', go: 'move', title: 'To the Bazaar', hint: 'Tap the rack button.', until: '[data-dc="kick"]',
      aim: () => [{ sel: ['[data-dc="toRack"]'] }], text: 'Over to the Bazaar, where cards are bought.' },
    {
      id: 'reserve', go: 'move', title: 'Reserve a card', hint: 'Tap Scout-Captain, then RESERVE.',
      text: 'Once a turn you may set a Bazaar card aside, free, to buy later. Scout-Captain costs 6: keep it for when you can pay.',
      aim: st => [{ sel: ['[data-dc="reserve"]'], hint: 'Tap RESERVE IT.' }, { sel: [`[data-dc="lineUp:${st.lineUp.indexOf(SCOUT)}"]`] }],
      accept: (_p, n) => (n.players[DC_ME].srReserve ?? []).includes(SCOUT), done: st => (mine(st).srReserve ?? []).includes(SCOUT),
      play: st => activateDcAbility(st, DC_ME, 'sr:reserve:' + SCOUT),
    },
    step('calamity', 'The Calamity', 'The Sphinx costs 7 Water plus a toll of 1 Omen. You have 6 Water, so it’s out of reach this turn. Keep the Omen you have left for next turn. Beaten Calamities are worth the most Legend.',
      () => [{ sel: ['[data-dc="superVillain"]'] }]),
    {
      id: 'end', go: 'move', title: 'End your turn', hint: 'END TURN.',
      text: 'Water left over is lost. End your turn.',
      aim: () => [{ sel: ['[data-dc="endTurn"]'] }],
      accept: (p, n) => p.turn?.pid === DC_ME && (n.turn?.pid === DC_THEM || !!promptOf(n, DC_ME)), done: st => st.turn?.pid === DC_THEM,
      play: st => {
        const pr = promptOf(st, DC_ME)
        if (pr) return answerDc(st, DC_ME, { cards: [] })
        return endTurn(st, DC_ME)
      },
    },
    // the panel at the top: at the foot it hid the YOUR MASTER footer
    { ...watch('priya', 'Priya’s turn', 'Priya plays her hand and buys.'), place: 'top' },
    step('again', 'The Caravan works', 'Your turn: Well-Digger gave +1 Water, and Ilun’s Boon a Mirage.', () => [{ sel: ['[data-dc="burst"]', '[data-dc^="on:"]'] }]),
    { ...playAll('playAll2', 'Play your hand', 'Play All, for the Water to beat the Sphinx.'), done: st => handEmpty(st) },
    { id: 'toRack2', go: 'move', title: 'To the Bazaar', hint: 'Tap the rack button.', until: '[data-dc="kick"]',
      aim: () => [{ sel: ['[data-dc="toRack"]'] }], text: 'Enough Water for the Sphinx.' },
    {
      id: 'beat', go: 'move', title: 'Beat the Sphinx', hint: 'Tap the Sphinx, then BUY.',
      text: 'Pay 7 Water, and the toll takes your Omen.',
      aim: () => [{ sel: ['[data-dc="action"]'], hint: 'Tap BUY.' }, { sel: ['[data-dc="superVillain"]'] }],
      accept: (p, n) => !!p.superVillains[0]?.startsWith(SPHINX) && !n.superVillains[0]?.startsWith(SPHINX),
      done: st => !st.superVillains[0]?.startsWith(SPHINX),
      play: st => buyCard(st, DC_ME, { from: 'superVillain' }),
    },
    {
      id: 'spoils', go: 'move', title: 'Trophy or Weapon', hint: 'Take it as a Trophy, then confirm.',
      text: 'A Trophy keeps its full Legend and stays out of your deck. A Weapon goes into your deck, worth 1 Legend.',
      aim: () => [{ sel: ['[data-dc="optConfirm"]'], hint: 'Tap to confirm.' }, { sel: ['[data-hint="option:trophy"]'] }],
      accept: (p, n) => spoilsAsked(p) && !spoilsAsked(n), done: st => !spoilsAsked(st),
      // the last Calamity asks nothing: then the step is passed over
      passed: st => !spoilsAsked(st),
      play: st => (spoilsAsked(st) ? answerDc(st, DC_ME, { cards: [], option: 'trophy' }) : null),
    },
    step('rising', 'The next Calamity', 'The Thirst-Mother is next. When your turn ends it rises, and each player gains a Thirst (−1 Legend). Each Calamity has its own rule while risen.',
      () => [{ sel: ['[data-dc="superVillain"]'] }]),
    { id: 'done', go: 'end', title: 'How it ends',
      text: 'Most Legend wins: Calamities, Inscriptions and dear cards. Beat the last Calamity, or empty the Road, and the final round starts. Play on, or start again.' },
  ],
}
