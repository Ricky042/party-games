// The DC Deck-Building Game's tutorial, part two (/#/tutorials/dc/2): later in a game, on two tables. The base set:
// Superman plays a Location, destroys a Vulnerability, defeats Ra's al Ghul; Lex Luthor appears and his First
// Appearance hits you; then Lex, the last Super-Villain, falls and the game ends with the final count. Justice League
// Dark: Doctor Fate with an Ongoing Location (Myrra), a Seal from the Line-Up, a Revert, a Weakness sent back, and a
// Nemesis's Reward. Every move goes through the rules engine; dc2.test.ts plays the whole script.
import type { DcState } from '../types/dc'
import { waitingOn } from '../utils/dcLogic'
import type { TutorialDef, TutorialStep } from './types'
import { DC_HOLD, DC_ME, DC_PASSES, DC_THEM, choice, pickAim, play, playAll, seated, watch } from './dc'

/** The base set, later: Superman's hand of a Location and three good cards, and the next hand under it. */
export function dcBaseLater(): DcState {
  const st = seated('base')
  st.players[DC_ME].hero = 'superman'
  st.players[DC_THEM].hero = 'batman'
  st.players[DC_ME].hand = ['watchtower#80', 'catwoman#80', 'heatVision#80', 'superStrength#80', 'vulnerability#80']
  // the Watchtower's draw, then your next hand
  st.players[DC_ME].deck = ['punch#81', 'superStrength#81', 'kick#81', 'punch#82', 'punch#83', 'vulnerability#81', 'punch#84', 'punch#85']
  st.players[DC_ME].discard = ['robin#81', 'kidFlash#81', 'punch#86', 'vulnerability#82']
  st.players[DC_THEM].hand = ['punch#90', 'punch#91', 'catwoman#90', 'kick#90', 'vulnerability#90']
  st.lineUp = ['bane#80', 'kidFlash#80', 'lassoOfTruth#80', 'supergirl#80', 'zatannaZatara#80']
  // Ra's al Ghul on top, then Lex Luthor, the last
  st.superVillains = ['rasAlGhul#0', 'lexLuthor#0']
  st.svFaceUp = true
  return st
}

/** Justice League Dark, later: Doctor Fate's hand for Myrra, a Line-Up Seal, a Revert and a Weakness; Hecate on top. */
export function dcJldLater(): DcState {
  const st = seated('jld')
  st.players[DC_ME].hero = 'doctorFate'
  st.players[DC_THEM].hero = 'zatanna'
  st.players[DC_ME].hand = ['myrra#80', 'soulSiphon#80', 'shazamChampionOfMagic#80', 'weaknessJld#80', 'vulnerabilityJld#80', 'vulnerabilityJld#81', 'punchJld#80']
  // Doctor Fate's draw for the first Seal
  st.players[DC_ME].deck = ['khalidNassour#80', 'punchJld#81', 'punchJld#82', 'punchJld#83', 'vulnerabilityJld#82', 'punchJld#84']
  st.players[DC_ME].discard = []
  st.players[DC_ME].scorePile = ['billyBatsonChosen#80']
  st.transformZone = (st.transformZone ?? []).filter(c => !c.startsWith('shazamChampionOfMagic') && !c.startsWith('billyBatsonChosen'))
  st.lineUp = ['papaMidnite#60', 'blackAlice#60', 'eightDimensionalMap#60', 'wordOfPower#60', 'houseOfSecrets#60']
  st.superVillains = ['hecate#0', ...st.superVillains.filter(c => !c.startsWith('hecate') && !c.startsWith('enchantress'))]
  st.svFaceUp = true
  return st
}

const WEAK = 'weaknessJld#80'
const mine = (st: DcState, inst: string) => st.players[DC_ME].hand.includes(inst)
const svGone = (inst: string) => (p: DcState, n: DcState) => p.superVillains.includes(inst) && !n.superVillains.includes(inst)
const defeat = (id: string, inst: string, title: string, text: string, read: string): TutorialStep<DcState> => ({
  id, title, text, go: 'move', hint: 'Tap the Super-Villain.',
  aim: () => [{ sel: ['[data-dc="action"]'], text: read, hint: 'Tap DEFEAT.' }, { sel: ['[data-dc="superVillain"]'] }],
  accept: svGone(inst), done: st => !st.superVillains.includes(inst),
})
const toRack = (id: string): TutorialStep<DcState> => ({
  id, go: 'move', title: 'To the rack', hint: 'Tap the rack button.', until: '[data-dc="kick"]',
  aim: () => [{ sel: ['[data-dc="toRack"]'] }], text: 'Over to the rack.',
})

export const DC_TUTORIAL_2: TutorialDef<DcState> = {
  game: 'dc2',
  title: 'DC Deck-Building Game: going further',
  start: dcBaseLater,
  passes: DC_PASSES,
  hold: DC_HOLD,
  steps: [
    // ── the base set ──────────────────────────────────────────────────────────────────────────────────────────
    { id: 'later', go: 'next', title: 'Later in a game',
      text: 'A stronger deck now, and two Super-Villains left: Ra’s al Ghul on top, Lex Luthor under him. Defeat both and the game is over.' },
    { id: 'superman', go: 'next', title: 'Superman', aim: () => [{ sel: ['[data-dc="hero"]'] }],
      text: 'You’re Superman: +1 Power for each different Super Power you play in a turn.' },
    play('watchtower#80', {
      title: 'A Location', text: 'The Watchtower is a Location. Tap it.',
      read: 'A Location stays in front of you for the rest of the game.',
    }),
    { id: 'location', go: 'next', title: 'In front of you', aim: () => [{ sel: ['[data-dc^="location:"]'] }],
      text: 'From now on, the first Hero you play each turn draws you a card.' },
    play('catwoman#80', {
      title: 'A Hero', text: 'Catwoman is a Hero: +2 Power, and the Watchtower draws.',
      read: 'Play her and watch a card come in.',
    }),
    play('heatVision#80', {
      title: 'Destroy a card', text: 'Heat Vision: +3 Power, and you may destroy a card in your hand or discard pile.',
      read: 'Play it, then destroy the Vulnerability.',
    }),
    { ...choice('destroy', 'Thin your deck', 'Pick the Vulnerability.'), aim: pickAim('vulnerability', 'Tap DESTROY.'),
      text: 'A destroyed card is gone from the game. Fewer weak cards, and your good ones come round more often.' },
    play('superStrength#80', {
      title: 'Super Strength', text: 'Super Strength: +5. With Heat Vision that’s two different Super Powers, so Superman adds 2.',
      read: 'Play it.',
    }),
    playAll('playAll1', 'The rest', 'Play what the Watchtower drew.'),
    toRack('rack1'),
    defeat('ras', 'rasAlGhul#0', 'Defeat a Super-Villain', 'Ra’s al Ghul costs 8. Defeat him: his 4 VP go into your deck.',
      'Defeat him for 8 Power.'),
    { id: 'next', go: 'next', title: 'Who’s next', aim: () => [{ sel: ['[data-dc="superVillain"]'] }],
      text: 'Lex Luthor waits face down. When your turn ends he turns over, and his First Appearance attacks every player.' },
    { id: 'spend', go: 'move', title: 'Your call', hint: 'Buy if you like, then END TURN.',
      text: 'Spend what’s left, or end your turn.',
      accept: () => true, done: st => st.turn?.pid === DC_THEM },
    { id: 'appears', go: 'next', title: 'A First Appearance', aim: () => [{ sel: ['[data-dc="superVillain"]', '[data-dc="seat:' + DC_ME + '"]'] }],
      text: 'Lex Luthor turned over, and his First Appearance hit every player: a Weakness for each Villain in the Line-Up. A Defense in hand would have stopped it.' },
    { id: 'weakness', go: 'next', title: 'A Weakness', aim: () => [{ sel: ['[data-dc="discard"]'] }],
      text: 'It went to your discard pile, and it’s worth −1 VP at the end. Destroying it gets rid of it.' },
    watch('priya', 'Priya’s turn', 'Priya plays and buys.'),
    { id: 'lex', go: 'next', title: 'The last Super-Villain', aim: () => [{ sel: ['[data-dc="superVillain"]'] }],
      text: 'Lex Luthor costs 10. Defeat him, and when your turn ends there’s no one left to turn over: the game ends.' },
    playAll('playAll2', 'Play your hand', 'Two Super Powers again: Superman adds 2.'),
    toRack('rack2'),
    defeat('lexDown', 'lexLuthor#0', 'Defeat Lex Luthor', 'Ten Power. Defeat him.', 'Defeat him for 10.'),
    {
      id: 'final', go: 'move', title: 'End the game', hint: 'Tap END TURN.', aim: () => [{ sel: ['[data-dc="endTurn"]'] }],
      text: 'End your turn and the game is over.',
      accept: (_, n) => n.phase === 'ended' || n.turn?.pid !== DC_ME, done: st => st.phase === 'ended',
    },
    { id: 'count', go: 'next', title: 'The final count',
      text: 'Every card in each deck is counted: printed VP, the Super-Villains last, Weaknesses taking 1 off. The most VP wins; a tie goes to the most Super-Villains.' },
    // ── Justice League Dark ───────────────────────────────────────────────────────────────────────────────────
    { id: 'jld', go: 'next', title: 'Justice League Dark, later', table: dcJldLater,
      text: 'Now the night set, later in a game, as Doctor Fate. Hecate is the Nemesis on top.' },
    play('myrra#80', {
      title: 'Ongoing', text: 'Myrra is a Location, and Ongoing: it stays in play, working while it’s there.',
      read: 'Ongoing: each time you Seal a card, +1 Power.',
    }),
    { id: 'ongoing', go: 'next', title: 'Myrra', aim: () => [{ sel: ['[data-dc^="location:"]'] }],
      text: 'Every Seal from now on is worth a Power too.' },
    play('soulSiphon#80', {
      title: 'Seal from the Line-Up', text: 'Soul Siphon Surges, then lets you Seal a card straight from the Line-Up.',
      read: 'Play it.',
    }),
    { ...choice('sealLine', 'Seal one', 'Pick a Line-Up card to Seal.'),
      text: 'A Sealed Line-Up card is yours, in your score pile, without buying it. Myrra adds 1, and Doctor Fate draws.' },
    play('shazamChampionOfMagic#80', {
      title: 'Revert', text: 'Shazam! is a Transformed card. Its Revert: with no Super Power in your discard pile, it turns back.',
      read: '+3 Power, then it Reverts: Shazam! is Sealed and Billy Batson comes back from your score pile.',
    }),
    { id: 'reverted', go: 'next', title: 'Turned back', aim: () => [{ sel: ['[data-dc="scorePile"]'] }],
      text: 'Shazam! went to your score pile and Billy Batson to your discard pile, ready to Transform again. That Seal gave Myrra’s +1 too.' },
    {
      // playing it asks for the two discards first: the question is the move
      ...play('weaknessJld#80', {
        title: 'Send a Weakness back', text: 'A Weakness here is −2 VP. On your turn you can play it with two other cards to send it back.',
        read: 'Return it, and pick two cards to discard.',
      }),
      accept: (p, n) => mine(p, WEAK) && (!mine(n, WEAK) || waitingOn(n).includes(DC_ME)),
      done: st => !mine(st, WEAK) || waitingOn(st).includes(DC_ME),
    },
    { ...choice('discard2', 'Two cards', 'Pick the two Vulnerabilities.'), aim: pickAim('vulnerability', 'Tap the button to confirm.'),
      text: 'The Weakness goes back to its stack, out of your deck.' },
    playAll('playAll3', 'The rest', 'Play the Punch and what Doctor Fate drew.'),
    toRack('rack3'),
    defeat('hecate', 'hecate#0', 'Defeat a Nemesis', 'Hecate costs 8. A Nemesis goes to your score pile, and then its Reward happens.',
      'Defeat her for 8.'),
    { id: 'reward', go: 'next', title: 'Her Reward', aim: () => [{ sel: ['[data-dc="scorePile"]'] }],
      text: 'Hecate’s Reward Sealed the top two cards of the main deck for you, and Myrra gave a Power for each.' },
    { id: 'end', go: 'end', title: 'That’s all of it',
      text: 'Both sets, start to end. Play on from here, or start again.' },
  ],
}

