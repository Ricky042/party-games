import type { HelperContent, HelperTip } from '../types'
import { dc } from '../anchors'

/** The DC Deck-Building Game's first-game tips (docs/games/dc.md). Flags: defending, hasWeakness, myTurn. */
export const DC_BASE_TIPS: HelperTip[] = [
  { id: 'goal', title: 'The goal', text: 'Finish with the most Victory Points.', when: c => c.myTurn, aim: [dc('vpCount')] },
  { id: 'hero', title: 'Your hero', text: 'Your hero’s power is on your sheet: use it as it says.', when: c => c.myTurn },
  { id: 'play', title: 'Play your cards', text: 'Tap cards to play them, or Play several: tap them in the order you want, then CONFIRM. Each adds Power or an effect.', when: c => c.myTurn, aim: [dc('yourHand'), dc('playAll')] },
  { id: 'buy', title: 'Buy with Power', text: 'Spend Power to buy cards from the Line-Up. They go to your discard.', when: c => c.myTurn && c.flags.power !== 0, aim: [dc('lineUpGrid')] },
  { id: 'kick', title: 'Kicks', text: 'Kicks are cheap and always available to buy.', when: c => c.myTurn && c.flags.power !== 0, aim: [dc('kick')] },
  { id: 'sv', title: 'Super-Villains', text: 'Defeat the current Super-Villain with Power. The game ends with the last one.', when: c => c.myTurn, aim: [dc('superVillain')] },
  { id: 'defend', title: 'Defending an Attack', text: 'You may defend with a Defense card from your hand, or take the hit.', when: c => c.flags.defending === true },
  { id: 'weak', title: 'Weaknesses', text: 'Weakness cards clog your deck and count against you.', when: c => c.flags.hasWeakness === true },
  { id: 'end', title: 'End your turn', text: 'End Turn discards your cards and draws five new ones.', when: c => c.myTurn && c.flags.canEnd === true, aim: [dc('endTurn')] },
  { id: 'log', title: 'The log', text: 'Missed what just happened? The log has it.', when: c => !c.myTurn, aim: [dc('logButton')] },
  // the base set's Champion (War of Light has its own two, content/wol.ts)
  { id: 'hints', title: 'Champion hints', text: 'The Champion bot’s top three moves, from only what you can see, each with the Power it expects your turn to make. Your VP beside them. A ring marks its first pick. ▾ folds.', since: 2, when: c => c.myTurn && c.flags.hints === true && c.flags.hasCommander !== true },
  { id: 'grades', title: 'Move grades', text: 'The Champion bot marks each move against the best it found: ★ Best, Excellent, Good, ?! Inaccuracy, ? Mistake, ✕ Miss (a gain given up), ?? Blunder. !! and ! are rare. Marks stay in the LOG.', since: 2, when: c => c.myTurn && c.flags.grades === true && c.flags.hasCommander !== true },
  { id: 'odds', title: 'Who’s winning', text: 'With the hints on, the thin blue meter under each player is the Champion bot’s guess at their chance to win, from only what everyone can see, averaged over the last round.', since: 3, when: c => c.flags.hints === true && c.flags.hasCommander !== true },
  { id: 'why', title: 'Why that move?', text: 'Tap one of the hint’s three moves: it is set against another, with the Power each leads to, and in blue what the Champion would do next. Tap again for the list.', since: 3, when: c => c.myTurn && c.flags.hints === true && c.flags.hasCommander !== true },
  { id: 'review', title: 'Your game, reviewed', text: 'When the game ends, YOUR GAME on the end screen shows everyone’s win chance over the game and your three biggest mistakes, with what the Champion would have done.', since: 3, when: c => c.flags.grades === true && c.flags.hasCommander !== true },
]

export const DC_HELP: HelperContent = {
  game: 'dc',
  title: 'DC Deck-Building Game',
  version: 6,
  news: [
    { version: 6, title: 'Play several', text: 'Play several: tap your cards in the order you want, then CONFIRM', tipId: 'play' },
    { version: 5, title: 'Solo challenges', text: 'Alone in a lobby? SOLO CHALLENGES: six rungs from Expert to the Champion, each a fixed deal or a set hero. Badges stay on this phone.' },
    { version: 5, title: 'Daily deal', text: 'One deal a day for everyone, against the Champion. One try; compare in You → Leaderboards.' },
    { version: 4, title: 'Full log', text: 'The LOG now holds the whole game, not just the last few turns: scroll to the foot and tap Show earlier turns.' },
    { version: 4, title: 'Reviews in your history', text: 'Every game gets a review now, hints or not: everyone’s Power by round and the full log. Open it again from You → Game history, on this phone.' },
    { version: 3, title: 'Win-chance bar', text: 'With the hints on, a thin blue meter under each player shows the Champion bot’s guess at their chance to win.', tipId: 'odds' },
    { version: 3, title: 'Why?', text: 'Tap one of the hint’s moves to see what it gains over another, and what the Champion would do next.', tipId: 'why' },
    { version: 3, title: 'Game review', text: 'With the hints or the grades on, the end screen reviews your game: the win chance over time and, with the grades, your three biggest mistakes.', tipId: 'review' },
    { version: 2, title: 'Champion hints', text: 'The host can switch them on in the lobby: your phone shows the base Champion bot’s top three moves and the Power each leads to.', tipId: 'hints' },
    { version: 2, title: 'Move grades', text: 'Also in the lobby, with or without the hints: a moment after each move you make, a mark like a chess bot’s (Best, Good, Mistake, Blunder…). Only on your own phone.', tipId: 'grades' },
  ],
  tips: DC_BASE_TIPS,
}
