// The DC Deck-Building Game's tutorial, part five (/#/tutorials/dc/5): Justice League Dark on its own, from the deal.
// You keep Swamp Thing (pay a card for a Surge), play Magical Shield (Ongoing: it stays in front of you), buy a Mystic
// Ritual, end your turn; Priya attacks with Dreamstone and the Shield turns it away; then you defeat the last Nemesis
// and the game ends with the final count. Every move goes through the rules engine; dcJld.test.ts plays the script.
import type { DcState } from '../types/dc'
import { activateDcAbility, answerDc, buildDcPlayer, buildInitialDcState, buyCard, endTurn, setDcOptions, startDc } from '../utils/dcLogic'
import { getStoredName } from '../utils/roomCode'
import type { TutorialDef, TutorialStep } from './types'
import { DC_HOLD, DC_ME, DC_PASSES, DC_THEM, choice, pickAim, play, playAll, watch } from './dc'

const storedName = () => { try { return getStoredName().trim() || 'You' } catch { return 'You' } }

/** the seed that deals you the first turn once the characters are kept */
const SEED = 4242
const SWAMP = 'swampThingJld'
const SHIELD = 'magicalShield#70'
const ENCHANTRESS = 'enchantress#0'

/** A night table at the character deal: Priya has kept hers, yours waits. Your hands and the Line-Up are rigged now. */
export function dcJldStart(): DcState {
  let lobby = buildInitialDcState('LEARN5', DC_ME, storedName())
  lobby.players[DC_THEM] = buildDcPlayer(DC_THEM, 'Priya', false, 1)
  lobby.seatOrder.push(DC_THEM)
  lobby = setDcOptions(lobby, 'jld', 'standard') as DcState
  let st = startDc(lobby, SEED) as DcState
  const deal = (id: string, dealt: string[]) => {
    st.players[id].dealt = dealt
    const pr = st.pending!.prompts[id]
    pr.options = dealt.map(c => ({ id: c, label: pr.options!.find(o => o.id === c)?.label ?? c }))
  }
  deal(DC_ME, [SWAMP, 'zatanna'])
  deal(DC_THEM, ['deadmanCharacter', 'johnConstantineCharacter'])
  st.pending!.prompts[DC_ME].options![0].label = 'Swamp Thing'
  st.pending!.prompts[DC_ME].options![1].label = 'Zatanna'
  st.pending!.prompts[DC_THEM].options![0].label = 'Deadman'
  st.pending!.prompts[DC_THEM].options![1].label = 'John Constantine'
  st = answerDc(st, DC_THEM, { cards: [], option: 'deadmanCharacter' }) as DcState

  const me = st.players[DC_ME]
  me.hand = [SHIELD, 'vulnerabilityJld#70', 'punchJld#70', 'punchJld#71', 'punchJld#72']
  // next turn's hand: Shazam (+3), Mary Marvel (+4) and a Punch make eight, for the Nemesis
  me.deck = ['shazamChampionOfMagic#70', 'maryMarvelNewChampion#70', 'punchJld#73', 'vulnerabilityJld#71', 'vulnerabilityJld#72',
    'punchJld#74', 'punchJld#75', 'punchJld#76', 'punchJld#77', 'punchJld#78']
  me.discard = []
  const them = st.players[DC_THEM]
  them.hand = ['dreamstone#70', 'punchJld#80', 'punchJld#81', 'punchJld#82', 'vulnerabilityJld#80']
  them.deck = ['punchJld#83', 'punchJld#84', 'punchJld#85', 'vulnerabilityJld#81', 'punchJld#86', 'punchJld#87', 'punchJld#88', 'vulnerabilityJld#82']
  them.discard = []
  st.lineUp = ['papaMidnite#60', 'blackAlice#60', 'eightDimensionalMap#60', 'wordOfPower#60', 'houseOfSecrets#60']
  // the only Nemesis left, face up: defeat it and the game ends
  st.superVillains = [ENCHANTRESS]
  st.svFaceUp = true
  // the heroes-dealt reveal counts as seen (the screen shows it while logCount is 1): the guide panel would hide its button
  st.logCount = Math.max(st.logCount, 2)
  return st
}

const step = (id: string, title: string, text: string, aim?: TutorialStep<DcState>['aim']): TutorialStep<DcState> =>
  ({ id, go: 'next', title, text, ...(aim ? { aim } : {}) })

export const DC_TUTORIAL_JLD: TutorialDef<DcState> = {
  game: 'dc5',
  title: 'DC Deck-Building Game: Justice League Dark',
  start: dcJldStart,
  passes: DC_PASSES,
  hold: DC_HOLD,
  steps: [
    step('jld', 'Justice League Dark', 'A whole short game in the night set. It plays like the base set, with its own cards and a few rules of its own.'),
    { id: 'select', go: 'move', title: 'Choose a character', hint: 'Tap Swamp Thing.', until: '[data-dc="keep"]',
      aim: () => [{ sel: [`[data-dc="char:${SWAMP}"]`] }], text: 'You’re dealt two characters and keep one. Swamp Thing pays a card for a Surge.' },
    { id: 'keep', go: 'move', title: 'Keep him', hint: 'Tap KEEP.', text: 'The other goes back in the box.',
      aim: () => [{ sel: ['[data-dc="keep"]'] }],
      accept: (_p, n) => n.players[DC_ME].hero === SWAMP, done: st => st.players[DC_ME].hero === SWAMP,
      play: st => answerDc(st, DC_ME, { cards: [], option: SWAMP }) },
    { id: 'pay', go: 'move', title: 'Pay for a Surge', hint: 'Tap USE.',
      text: 'Swamp Thing: discard a card that isn’t a Weakness, and Surge. You can pay as often as you like. The Vulnerability does nothing in your hand.',
      aim: () => [{ sel: [`[data-dc="ability:${SWAMP}"]`] }],
      accept: (_p, n) => n.turn?.pid === DC_ME && !!n.pending, done: st => !!st.pending,
      play: st => activateDcAbility(st, DC_ME, SWAMP) },
    { ...choice('discardVuln', 'Discard the Vulnerability', 'Pick the Vulnerability, then DISCARD.', cards => cards.filter(c => c.startsWith('vulnerabilityJld')).slice(0, 1)), aim: pickAim('vulnerabilityJld', 'Tap DISCARD.'),
      text: 'The Vulnerability is dead weight, a good card to pay.', accept: (_p, n) => n.players[DC_ME].discard.some(c => c.startsWith('vulnerabilityJld')) },
    play(SHIELD, {
      title: 'Magical Shield', text: 'Magical Shield is Ongoing: it stays in front of you instead of going to your pile.',
      read: 'Play it.',
    }),
    { ...choice('noSeal', 'Seal, or not', 'Skip the Seal.', () => []), aim: () => [{ sel: ['[data-dc="skip"]'] }],
      text: 'The Shield lets you Seal a card from your hand. You need these Punches, so skip.' },
    step('shield', 'Your Shield', 'It sits in front of you now. When an Attack comes, put it on the bottom of your deck to avoid it.',
      () => [{ sel: ['[data-dc^="location:"]'] }]),
    playAll('playAll1', 'Play the Punches', 'Three Power from your hand.'),
    { id: 'toRack', go: 'move', title: 'To the rack', hint: 'Tap the rack button.', until: '[data-dc="kick"]',
      aim: () => [{ sel: ['[data-dc="toRack"]'] }], text: 'Three Power to spend.' },
    { id: 'kick', go: 'move', title: 'A Mystic Ritual', hint: 'Tap the Mystic Ritual stack.',
      text: 'The Kick here is the Mystic Ritual: +2 Power and a Surge, always for sale at 3.',
      aim: () => [{ sel: ['[data-dc="action"]'], hint: 'Tap BUY.' }, { sel: ['[data-dc="kick"]'] }],
      accept: (p, n) => n.kicks.length === p.kicks.length - 1, done: st => (st.turn?.power ?? 0) < 3,
      play: st => buyCard(st, DC_ME, { from: 'kick' }) },
    { id: 'endTurn', go: 'move', title: 'End your turn', hint: 'Tap END TURN.', aim: () => [{ sel: ['[data-dc="endTurn"]'] }],
      text: 'Your Shield stays in front of you. A new hand is dealt.',
      accept: (p, n) => n.turn?.pid === DC_THEM && p.turn?.pid === DC_ME, done: st => st.turn?.pid === DC_THEM,
      play: st => endTurn(st, DC_ME) },
    watch('priya1', 'Priya’s turn', 'Priya plays a Dreamstone. Watch.'),
    { ...choice('defend', 'An attack!', 'Tap the Shield to block.', cards => cards.slice(0, 1)), aim: () => [{ sel: ['[data-dc^="block:"]'], hint: 'Tap BLOCK.' }],
      text: 'Dreamstone is an Attack: each foe gains a Weakness. Your Shield is a Defense while it’s in front of you: use it to avoid the Attack.' },
    watch('priya2', 'Priya buys', 'She spends her Power and ends her turn.'),
    step('turn2', 'The last Nemesis', 'The Shield went to the bottom of your deck. Enchantress is the last Nemesis, and costs 8. Defeat her and the game ends.',
      () => [{ sel: ['[data-dc="superVillain"]'] }]),
    playAll('playAll2', 'Play your hand', 'Shazam gives 3 Power, Mary Marvel 4, a Punch 1: eight.'),
    { id: 'toRack2', go: 'move', title: 'To the rack', hint: 'Tap the rack button.', until: '[data-dc="superVillain"]',
      aim: () => [{ sel: ['[data-dc="toRack"]'] }], text: 'Eight Power to spend.' },
    { id: 'defeat', go: 'move', title: 'Defeat the Nemesis', hint: 'Tap the Nemesis, then BUY.',
      text: 'A Nemesis is bought like any card. Enchantress’ Reward: each foe gains a Weakness.',
      aim: () => [{ sel: ['[data-dc="action"]'], text: 'Defeat her for 8.', hint: 'Tap BUY.' }, { sel: ['[data-dc="superVillain"]'] }],
      accept: (p, n) => n.superVillains.length < p.superVillains.length, done: st => !st.superVillains.length,
      play: st => buyCard(st, DC_ME, { from: 'superVillain' }) },
    { id: 'final', go: 'move', title: 'End the game', hint: 'Tap END TURN.', aim: () => [{ sel: ['[data-dc="endTurn"]'] }],
      text: 'No Nemesis is left to turn over, so the game ends with your turn.',
      accept: (_p, n) => n.phase === 'ended' || n.turn?.pid !== DC_ME, done: st => st.phase === 'ended',
      play: st => endTurn(st, DC_ME) },
    { id: 'count', go: 'end', title: 'The final count',
      text: 'Every card counts for its VP, Sealed cards too, Weaknesses taking some off. The most VP wins. Play on from here, or start again.' },
  ],
}
