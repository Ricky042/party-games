// The DC Deck-Building Game's tutorial (/#/tutorials/dc), in two parts on two tables: the base set's general play
// (Cyborg against Priya's Batman: two turns of yours with a rigged hand, Priya's Bane attacking in between, blocked
// with Lasso of Truth), then Justice League Dark's differences on a night table of its own (Doctor Fate: Mystic Ritual
// and Surge, Sealed Defense Transforming, the score pile). Every move goes through the rules engine; dc.test.ts plays
// the whole script.
import type { DcState } from '../types/dc'
import { dcCard } from '../data/dcCards'
import {
  answerDc, buildDcPlayer, buildInitialDcState, buyCard, defaultAnswer, endTurn, nextPlayAll, playCard, promptOf, setDcOptions, settleDc, startDc, waitingOn,
} from '../utils/dcLogic'
import { getStoredName } from '../utils/roomCode'
import type { TutorialDef, TutorialStep } from './types'

export const DC_ME = 'p0'
export const DC_THEM = 'p1'

const storedName = () => { try { return getStoredName().trim() || 'You' } catch { return 'You' } }
const baseOf = (inst: string) => inst.split('#')[0]

/** Two seats, started, the deal seen; `set` is the base set or Justice League Dark (everyone keeps their first character). */
export function seated(set: 'base' | 'jld'): DcState {
  let lobby = buildInitialDcState('LEARN2', DC_ME, storedName())
  lobby.players[DC_THEM] = buildDcPlayer(DC_THEM, 'Priya', false, 1)
  lobby.seatOrder.push(DC_THEM)
  if (set === 'jld') lobby = setDcOptions(lobby, 'jld', 'standard') as DcState
  let st = startDc(lobby, 4242) as DcState
  if (set === 'jld') for (const id of st.seatOrder) st = answerDc(st, id, { cards: [], option: st.pending!.prompts[id].options![0].id }) ?? st
  st.turn = { ...(st.turn as NonNullable<DcState['turn']>), pid: DC_ME }
  // the log says it's your turn and the heroes have been seen (the screen shows them while logCount is 1)
  st.log = [{ n: 2, kind: 'turn', by: DC_ME }]
  st.logCount = 2
  return st
}

/** The base set: Cyborg's hand (three Punches, a Kick, a Vulnerability) and the five under it; Priya's Bane to come. */
export function dcBaseStart(): DcState {
  const st = seated('base')
  st.players[DC_ME].hero = 'cyborg'
  st.players[DC_THEM].hero = 'batman'
  st.players[DC_ME].hand = ['punch#50', 'punch#51', 'punch#52', 'kick#50', 'vulnerability#50']
  st.players[DC_ME].deck = ['punch#53', 'punch#54', 'lassoOfTruth#50', 'vulnerability#51', 'punch#55']
  st.players[DC_ME].discard = []
  st.players[DC_THEM].hand = ['bane#50', 'punch#60', 'punch#61', 'punch#62', 'vulnerability#60']
  st.lineUp = ['superSpeed#50', 'catwoman#50', 'robin#50', 'supergirl#50', 'batmobile#50']
  return st
}

/** Justice League Dark: Doctor Fate's hand (a Mystic Ritual, two Punches, Sealed Defense, a Vulnerability). */
export function dcJldStart(): DcState {
  const st = seated('jld')
  st.players[DC_ME].hero = 'doctorFate'
  st.players[DC_THEM].hero = 'zatanna'
  st.players[DC_ME].hand = ['mysticRitual#60', 'punchJld#60', 'punchJld#61', 'sealedDefense#60', 'vulnerabilityJld#60']
  st.players[DC_ME].scorePile = []
  st.lineUp = ['papaMidnite#60', 'blackAlice#60', 'eightDimensionalMap#60', 'wordOfPower#60', 'houseOfSecrets#60']
  return st
}

/** Priya's next move, or null when it's yours (or someone must answer you). An attack of hers is settled here: in a
 *  real room her phone does that. */
export function dcPriya(st: DcState): DcState | null {
  if (st.phase !== 'playing') return null
  const settled = settleDc(st)
  if (settled) return settled
  if (waitingOn(st).includes(DC_THEM)) {
    const pr = promptOf(st, DC_THEM)
    return pr ? answerDc(st, DC_THEM, defaultAnswer(pr.prompt)) : null
  }
  if (waitingOn(st).length || st.turn?.pid !== DC_THEM) return null
  const me = st.players[DC_THEM]
  const card = me.hand.find(c => dcCard(baseOf(c)).type !== 'weakness')
  if (card) return playCard(st, DC_THEM, card)
  const power = st.turn.power
  const buy = st.lineUp.filter(c => c && dcCard(baseOf(c)).cost <= power).sort((a, b) => dcCard(baseOf(b)).cost - dcCard(baseOf(a)).cost)[0]
  if (buy) return buyCard(st, DC_THEM, { from: 'lineUp', inst: buy })
  return endTurn(st, DC_THEM)
}

/** Your move: your turn with nothing open, or a question for you. */
export const dcMine = (st: DcState) => waitingOn(st).includes(DC_ME) || (st.turn?.pid === DC_ME && !waitingOn(st).length)

const inHand = (st: DcState, inst: string) => st.players[DC_ME].hand.includes(inst)
const lineUpAt = (st: DcState, inst: string) => st.lineUp.indexOf(inst)
export const handEmpty = (st: DcState) => st.players[DC_ME].hand.every(c => baseOf(c).startsWith('weakness'))
const noAsk = (st: DcState) => !waitingOn(st).includes(DC_ME)
/** a card left your hand for the table */
const played = (p: DcState, n: DcState) => n.players[DC_ME].hand.length < p.players[DC_ME].hand.length && n.turn?.pid === DC_ME

export function play(inst: string, s: { title: string; text: string; read: string }): TutorialStep<DcState> {
  return {
    id: `play-${inst}`, title: s.title, text: s.text, go: 'move', hint: 'Tap the lit card.',
    // on the rack (a Seal from the Line-Up leaves you there), the way back to your hand first
    aim: () => [{ sel: ['[data-dc="action"]'], text: s.read, hint: 'Tap PLAY IT.' }, { sel: [`[data-dc="hand:${inst}"]`] }, { sel: ['[data-dc="yourHand"]'], hint: 'Back to your hand.' }],
    accept: (p, n) => inHand(p, inst) && !inHand(n, inst),
    done: st => !inHand(st, inst),
    play: st => playCard(st, DC_ME, inst),
  }
}

export const playAll = (id: string, title: string, text: string): TutorialStep<DcState> => ({
  id, title, text, go: 'move', hint: 'Tap PLAY ALL.',
  // PLAY ALL shows from two playable cards up: with one left, that card, then its PLAY IT
  aim: () => [{ sel: ['[data-dc="playAll"]'] }, { sel: ['[data-dc="action"]'], hint: 'Tap PLAY IT.' }, { sel: ['[data-dc^="hand:"]'], hint: 'Tap the card.' }],
  accept: played, done: handEmpty,
  play: st => { const n = nextPlayAll(st, DC_ME); return n ? playCard(st, DC_ME, n.card) : null },
})

/** a question for you; `pick` chooses the answer a player following the hint gives (for the replayer) */
export const choice = (id: string, title: string, hint: string, pick?: (cards: string[]) => string[]): TutorialStep<DcState> => ({
  id, title, text: '', go: 'move', hint, accept: () => true, done: noAsk,
  ...(pick ? { play: (st: DcState) => { const pr = promptOf(st, DC_ME)?.prompt; return pr ? answerDc(st, DC_ME, { cards: pick(pr.cards) }) : null } } : {}),
})

/** a choice's aim: the cards to pick on the sheet (those whose id starts `prefix`, until they're picked), then its
 *  confirm button; with the card under another tab (Hand · Discard), that tab */
export const pickAim = (prefix: string, hint: string) => () =>
  [{ sel: ['[data-dc="confirm"]'], hint }, { sel: [`[data-dc^="hand:${prefix}"]`] }, { sel: ['[data-hint^="choicetab:"]'], hint: 'It’s under the other tab: tap it.' }]

/** a question with options (Surge, Transform): the first option, then the button that confirms it */
export const optionAim = (hint: string) => () =>
  [{ sel: ['[data-dc="optConfirm"]'], hint }, { sel: ['[data-hint^="option:"]:first-child'] }]

export const watch = (id: string, title: string, text: string): TutorialStep<DcState> => ({ id, title, text, go: 'watch' })

/** the screen carrying on a question once everyone has answered (DcGameScreen's settle effects) */
export const DC_PASSES = (p: DcState) => !!(p.pending || p.bg?.pending) && !waitingOn(p).length
/** the last turn's recap, what was done to you, a new Super-Villain, a Transform's or Revert's takeover, cards shown
 *  from a deck, the final count: each is tapped away or plays out */
export const DC_HOLD = '[data-dc="recap"], [data-dc-show], [aria-label^="New Super-Villain"], [role="alertdialog"][aria-label="What happened to you"], [role="alertdialog"][aria-label^="Transform:"], [role="alertdialog"][aria-label^="Revert:"], [aria-label="The final count"], [role="dialog"][aria-label^="Black Lantern: "]'

export const DC_TUTORIAL: TutorialDef<DcState> = {
  game: 'dc',
  title: 'DC Deck-Building Game',
  start: dcBaseStart,
  passes: DC_PASSES,
  hold: DC_HOLD,
  steps: [
    // ── the base set ──────────────────────────────────────────────────────────────────────────────────────────
    { id: 'welcome', go: 'next', title: 'Build a better deck',
      text: 'Everyone starts with the same ten weak cards. Each turn you play your hand for Power and spend it on stronger cards. The most VP in your deck at the end wins.' },
    { id: 'hero', go: 'next', title: 'Your hero', aim: () => [{ sel: ['[data-dc="hero"]'] }],
      text: 'You’re Cyborg: +1 Power if you play a Super Power in a turn, and a card if you play an Equipment. Tap your hero any time to read it.' },
    { id: 'hand', go: 'next', title: 'Your hand', aim: () => [{ sel: ['[data-dc^="hand:"]'] }],
      text: 'Five cards. Punch gives 1 Power. Vulnerability does nothing: it’s dead weight. The Kick is a Super Power worth 2.' },
    play('kick#50', {
      title: 'Play a card', text: 'Tap the Kick to read it.',
      read: 'Kick: +2 Power. It’s a Super Power, so Cyborg adds 1.',
    }),
    playAll('playAll1', 'Play the rest', 'Play All plays the rest of your hand, one card after another.'),
    { id: 'power', go: 'next', title: 'Power', aim: () => [{ sel: ['[data-dc="burst"]'] }],
      text: 'Six Power to spend this turn. What you don’t spend is lost when the turn ends.' },
    { id: 'toRack', go: 'move', title: 'To the rack', hint: 'Tap the rack button.', until: '[data-dc="kick"]',
      aim: () => [{ sel: ['[data-dc="toRack"]'] }],
      text: 'Cards are bought on the rack.' },
    { id: 'lineUp', go: 'next', title: 'The Line-Up', aim: () => [{ sel: ['[data-dc^="lineUp:"]'] }],
      text: 'Five cards anyone can buy. What you buy goes to your discard pile, and the Line-Up refills at the end of the turn.' },
    {
      id: 'buy', go: 'move', title: 'Buy a card', hint: 'Tap the lit card.',
      text: 'Super Speed costs 3: a Super Power that draws a card, and a Defense against attacks. Tap it.',
      aim: st => [{ sel: ['[data-dc="action"]'], text: 'Buy it: 3 of your 6 Power.', hint: 'Tap BUY.' }, { sel: [`[data-dc="lineUp:${lineUpAt(st, 'superSpeed#50')}"]`] }],
      accept: (p, n) => !n.lineUp.includes('superSpeed#50') && p.lineUp.includes('superSpeed#50'),
      done: st => !st.lineUp.includes('superSpeed#50'),
    },
    {
      id: 'kick', go: 'move', title: 'The Kick stack', hint: 'Tap the Kick stack.',
      text: 'Kicks are always for sale, at 3. You have 3 left: buy one.',
      aim: () => [{ sel: ['[data-dc="action"]'], hint: 'Tap BUY.' }, { sel: ['[data-dc="kick"]'] }],
      accept: (p, n) => n.kicks.length === p.kicks.length - 1,
      done: st => (st.turn?.power ?? 0) < 3,
    },
    { id: 'villain', go: 'next', title: 'Super-Villains', aim: () => [{ sel: ['[data-dc="superVillain"]'] }],
      text: 'The top Super-Villain can be bought too, for big VP. When one is defeated, the next appears and attacks everyone. When none are left, the game ends.' },
    {
      id: 'endTurn', go: 'move', title: 'End your turn', hint: 'Tap END TURN.', aim: () => [{ sel: ['[data-dc="endTurn"]'] }],
      text: 'Everything you played and kept in hand goes to your discard pile, and you draw five new cards.',
      accept: (p, n) => n.turn?.pid === DC_THEM && p.turn?.pid === DC_ME, done: st => st.turn?.pid === DC_THEM,
    },
    watch('priya1', 'Priya’s turn', 'Priya plays Batman. Watch her cards land.'),
    { ...choice('defend', 'An attack!', 'Block it with Lasso of Truth.'), aim: () => [{ sel: ['[data-dc^="block:"]'], hint: 'Tap BLOCK.' }],
      text: 'Priya played Bane: each foe must discard a card. You drew Lasso of Truth, a Defense: discard it to avoid the attack and draw a card.' },
    watch('priya2', 'Priya buys', 'She spends her Power and ends her turn.'),
    { id: 'shuffle', go: 'next', title: 'Your deck comes round', aim: () => [{ sel: ['[data-dc="deck"]', '[data-dc="discard"]'] }],
      text: 'When your deck runs out and you need a card, your discard pile is shuffled into a new deck. That’s how the cards you bought come back to you.' },
    playAll('playAll2', 'Your turn again', 'Play your hand.'),
    { id: 'free', go: 'move', title: 'Your call', hint: 'Buy if you like, then END TURN.',
      text: 'Spend your Power on the rack, or save nothing and end your turn.',
      accept: () => true, done: st => st.turn?.pid === DC_THEM },
    { id: 'baseEnd', go: 'next', title: 'How it ends',
      text: 'When the Super-Villains run out, or the Line-Up can’t be refilled, every card’s VP is counted: Weaknesses take 1 off. The most VP wins.' },
    // ── Justice League Dark ───────────────────────────────────────────────────────────────────────────────────
    { id: 'jld', go: 'next', title: 'Justice League Dark', table: dcJldStart,
      text: 'The same game in a darker set, with its own cards. Everything so far still holds. Here’s what’s new.' },
    { id: 'character', go: 'next', title: 'Characters', aim: () => [{ sel: ['[data-dc="hero"]'] }, { sel: [`[data-dc="seat:${DC_ME}"]`] }],
      text: 'You’re dealt two characters and keep one. You’re Doctor Fate: the first time you Seal a card each turn, draw a card.' },
    play('mysticRitual#60', {
      title: 'Mystic Ritual', text: 'Mystic Ritual replaces the Kick: +2 Power, and you may Surge. Tap it.',
      read: 'Play it, then choose to Surge.',
    }),
    { ...choice('surge', 'Surge', 'Choose Surge.'), aim: optionAim('Tap SURGE to confirm.'),
      text: 'Surge adds the top card of the main deck to the Line-Up, even past five. More to choose from.' },
    play('punchJld#60', {
      title: 'A Punch', text: 'Two Power so far. Play a Punch for a third.',
      read: 'The same Punch as the base set’s.',
    }),
    play('sealedDefense#60', {
      title: 'Sealed Defense', text: 'Every deck here starts with a Sealed Defense. Tap it.',
      read: 'Play it, and it asks whether to Transform.',
    }),
    { ...choice('transform', 'Transform', 'Choose Transform.'), aim: optionAim('Tap to confirm.'),
      text: 'Sealed Defense can Transform: pay 3 Power, Seal it, and take Defend into your hand.' },
    { id: 'seal', go: 'next', title: 'Sealed cards', aim: () => [{ sel: ['[data-dc="scorePile"]'] }],
      text: 'Sealed cards go to your score pile: out of your deck for good, but they still count for VP. Doctor Fate drew you a card for it.' },
    { id: 'weakness', go: 'next', title: 'Weaknesses and Nemeses',
      text: 'A Weakness here is −2 VP, and you can play it with two other cards to send it back. The Super-Villains are Nemeses, Levels 1 to 4, each with a Reward.' },
    { id: 'end', go: 'end', title: 'That’s the game',
      text: 'Pick the set in the lobby: the base set or Justice League Dark. Play on from here against Priya, or start again.' },
  ],
}
