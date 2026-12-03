// The DC Deck-Building Game's tutorial, part three (/#/tutorials/dc/3): Blackest Night, our own expansion for the base
// set. One turn as Hawkman: the discard pile as a second hand (the gauge, Surveil filling it, Threshold switching on),
// Rise (paying a card to play Martian Manhunter from the pile; destroyed, he comes back as a Black Lantern), and the
// Crypt (a destroyed card kept, still counted). Then Priya's turn. Every move goes through the rules engine;
// registry.test.ts plays the whole script through the replayer.
import type { DcState } from '../types/dc'
import { activateDcAbility, endTurn, waitingOn } from '../utils/dcLogic'
import type { TutorialDef, TutorialStep } from './types'
import { DC_HOLD, DC_ME, DC_PASSES, DC_THEM, choice, pickAim, play, playAll, seated, watch } from './dc'

const MANHUNTER = 'bnMartianManhunter#50'

/** The base set with Blackest Night added: Hawkman's hand of Ganthet, Lyssa Drak and Black Power Battery; four in the
 *  pile already, Martian Manhunter among them; the three Ganthet will look at on top of the deck. */
export function dcBnStart(): DcState {
  const st: DcState = { ...seated('base'), bn: true }
  for (const id of st.seatOrder) st.players[id].crypt = []
  st.players[DC_ME].hero = 'bnHawkman'
  st.players[DC_THEM].hero = 'batman'
  st.players[DC_ME].hand = ['bnGanthet#50', 'bnLyssaDrak#50', 'bnBlackPowerBattery#50', 'punch#50', 'vulnerability#50']
  // Ganthet's three, then Lyssa Drak's two, Hawkman's one, the Battery's one, then the next hand
  st.players[DC_ME].deck = ['vulnerability#60', 'punch#60', 'kick#60', 'superStrength#60', 'punch#61', 'kick#61', 'punch#62',
    'punch#63', 'punch#64', 'punch#65', 'kick#62', 'vulnerability#61']
  st.players[DC_ME].discard = ['punch#70', 'punch#71', 'vulnerability#70', MANHUNTER]
  st.players[DC_THEM].hand = ['punch#90', 'punch#91', 'kick#90', 'catwoman#90', 'vulnerability#90']
  st.lineUp = ['bnJade#80', 'bnGentlemanGhost#80', 'bnVandalSavage#80', 'kidFlash#80', 'bnResurrection#80']
  return st
}

const pileHas = (st: DcState, inst: string) => st.players[DC_ME].discard.includes(inst)
const asked = (st: DcState) => waitingOn(st).includes(DC_ME)

const rise: TutorialStep<DcState> = {
  id: 'rise', go: 'move', title: 'Rise',
  text: 'Martian Manhunter has Rise: you can play him from your pile. It costs a card from your hand, not Power.',
  hint: 'Open your pile, then RISE on Martian Manhunter.',
  // RISE opens the pay page (the screen's own, nothing written yet): pick the Vulnerability there, then PAY
  aim: () => [{ sel: ['[data-dc="confirm"]'], hint: 'Tap PAY.' }, { sel: ['[data-tut="risePay"] [data-dc^="hand:vulnerability"]'], hint: 'Pick the Vulnerability to pay with.' }, { sel: [`[data-hint="pile:${MANHUNTER}"] [data-dc="rise"]`], hint: 'Tap RISE on Martian Manhunter.' }, { sel: ['[data-dc="discard"]'], hint: 'Tap your discard pile.' }],
  accept: (p, n) => pileHas(p, MANHUNTER) && (asked(n) || !pileHas(n, MANHUNTER)),
  done: st => asked(st) || !pileHas(st, MANHUNTER),
  play: st => activateDcAbility(st, DC_ME, 'rise:' + MANHUNTER),
}

export const DC_TUTORIAL_BN: TutorialDef<DcState> = {
  game: 'dc3',
  title: 'DC Deck-Building Game: Blackest Night',
  start: dcBnStart,
  passes: DC_PASSES,
  hold: DC_HOLD,
  steps: [
    { id: 'bn', go: 'next', title: 'Blackest Night',
      text: 'Our own expansion for the base set. Here your discard pile is a second hand, and a destroyed card isn’t gone: it’s kept in your Crypt.' },
    { id: 'hawkman', go: 'next', title: 'Hawkman', aim: () => [{ sel: ['[data-dc="hero"]'] }],
      text: 'You’re Hawkman: +1 Power for each card you play from your discard pile, and the first one each turn draws a card.' },
    { id: 'gauge', go: 'next', title: 'Your pile', aim: () => [{ sel: ['[data-dc="discard"]'] }],
      text: 'Four cards in your pile. At seven, Threshold switches on, and cards with Threshold do more.' },
    play('bnGanthet#50', {
      title: 'Surveil', text: 'Ganthet surveils 3: look at the top three cards of your deck and put any into your pile.',
      read: 'Play him: +1 Power for each card you put in.',
    }),
    { ...choice('surveil', 'Into the pile', 'Put all three in, then DONE.', cards => cards.slice(0, 3)),
      // the cards still on top first, DONE once they're all in the pile
      aim: () => [{ sel: ['[data-flip] [data-hint^="hand:"]'], hint: 'Tap each card to drop it in.' }, { sel: ['[data-dc="confirm"]'], hint: 'Tap DONE.' }],
      text: 'Tap each card to drop it in. Three in: +3 Power, and seven in your pile.' },
    { id: 'threshold', go: 'next', title: 'Threshold on', aim: () => [{ sel: ['[data-dc="discard"]'] }],
      text: 'Seven: the gauge turns gold. Threshold stays on while your pile has seven or more.' },
    play('bnLyssaDrak#50', {
      title: 'Threshold', text: 'Lyssa Drak: +3 Power, and with Threshold on, draw two cards.',
      read: 'Play her.',
    }),
    rise,
    // the screen's own pay page asks and answers in one write: then this step is already made
    { ...choice('pay', 'Pay for it', 'Pick the Vulnerability, then PAY.', cards => cards.filter(c => c.startsWith('vulnerability')).slice(0, 1)), aim: () => [{ sel: ['[data-dc="confirm"]'], hint: 'Tap PAY.' }, { sel: ['[data-dc="page"] [data-dc^="hand:vulnerability"]'] }],
      passed: st => !asked(st) && !pileHas(st, MANHUNTER),
      text: 'Discard a card to pay. Martian Manhunter is played from the pile: +2 and a card, and Hawkman adds 1 and draws.' },
    { id: 'flip', go: 'next', title: 'A Black Lantern', aim: () => [{ sel: ['[data-dc^="hand:bnBlMartianManhunter"]'] }],
      text: 'A card that Rises is destroyed when it’s done. A fallen hero turns over: Black Lantern Martian Manhunter, back in your hand.' },
    play('bnBlackPowerBattery#50', {
      title: 'Destroy a card', text: 'Black Power Battery: +1 Power, and you may destroy a card in your hand or pile.',
      read: 'Play it, then destroy the Vulnerability in your pile.',
    }),
    { ...choice('destroy', 'Into the Crypt', 'Pick a Vulnerability.', cards => cards.filter(c => c.startsWith('vulnerability')).slice(0, 1)), aim: pickAim('vulnerability', 'Tap DESTROY.'),
      text: 'Destroyed, but kept: it goes to your Crypt.' },
    { id: 'crypt', go: 'next', title: 'Your Crypt', aim: () => [{ sel: ['[data-dc="crypt"]'] }],
      text: 'Cards in your Crypt still count at the end. Some cards play from a Crypt, and other players can buy out of yours.' },
    playAll('playAll', 'The rest', 'Play the rest. Black Lantern Martian Manhunter attacks: Priya discards a card at random.'),
    { id: 'spend', go: 'move', title: 'Your call', hint: 'Buy if you like, then END TURN.',
      text: 'The Line-Up has Blackest Night’s cards in it now. Spend what you have, or end your turn.',
      accept: () => true, done: st => st.turn?.pid === DC_THEM,
      play: st => endTurn(st, DC_ME) },
    watch('priya', 'Priya’s turn', 'Priya plays and buys.'),
    { id: 'end', go: 'end', title: 'That’s Blackest Night',
      text: 'The pile, Rise, Threshold and the Crypt. Play on from here, or start again.' },
  ],
}
