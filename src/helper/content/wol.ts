import type { HelperContent } from '../types'
import { dc } from '../anchors'
import { DC_BASE_TIPS } from './dc'

/**
 * War of Light (docs/games/dc-war-of-light.md): the base tips plus the Lantern Corps ones. The base tips keep their
 * own ids, so a DC veteran sees only the War of Light ones. Flags (DcGameScreen -> dcHelperCtx): hasCommander, crypt,
 * black (a Black Lantern side has flipped), surcharge (your next Super-Villain costs more than printed),
 * kw_<keyword> (on a card in your hand or discard pile).
 *
 * Version 2 is the whole-set rework (#310, where Dredge, Devour, Resurrect, Tithe and Evolve came in) and everything
 * after it. Nobody had played since before it, so the baseline is 1: a player who says "I've played" gets all of it.
 * Version 3 is trophy or weapon, and the leader paying more (#468).
 * Version 4 is the Super-Villains' passives that came with Nekron, Parallax and Krona (decision 471).
 * Version 5 is Relic's and Volthoom's passives (decision 472).
 * Version 7 is the Champion hints (decision 484).
 * Version 8 is Krona’s clock at 24 and Atrocitus acting on a Weakness played (decision 489).
 * Version 10 is the Super-Villain pass: +4 cost and +1 VP, Parallax's share, Agent Orange's theft (decision 529).
 * Version 11 is the move grades (decision 543).
 * Version 12 is the win-chance bar, "Why?" on a hint and the game review.
 * Version 13 is the full log, and every game's review kept in the history.
 * Version 14 is the solo challenges: the ladders and the daily deal.
 * Version 15 is Play several, in place of Play all: your cards in the order you tap them.
 */
export const WOL_HELP: HelperContent = {
  game: 'wol',
  title: 'War of Light',
  version: 15,
  baseline: 1,
  news: [
    { version: 15, title: 'Play several', text: 'Play several: tap your cards in the order you want, then CONFIRM', tipId: 'play' },
    { version: 14, title: 'Solo challenges', text: 'Alone in a lobby? SOLO CHALLENGES: six rungs from Expert to the Champion, each a fixed deal or a commander you must play. Badges stay on this phone.' },
    { version: 14, title: 'Daily deal', text: 'One deal a day for everyone, War of Light or the base set by turns, against the Champion. One try; compare in You → Leaderboards.' },
    { version: 13, title: 'Full log', text: 'The LOG now holds the whole game, not just the last few turns: scroll to the foot and tap Show earlier turns.' },
    { version: 13, title: 'Reviews in your history', text: 'Every game gets a review now, hints or not: everyone’s Power by round and the full log. Open it again from You → Game history, on this phone.' },
    { version: 12, title: 'Win-chance bar', text: 'With the hints on, a thin blue meter under each player shows the Champion bot’s guess at their chance to win.', tipId: 'wol-odds' },
    { version: 12, title: 'Why?', text: 'Tap one of the hint’s moves to see what it gains over another, and what the Champion would do next.', tipId: 'wol-why' },
    { version: 12, title: 'Game review', text: 'With the hints or the grades on, the end screen reviews your game: the win chance over time and, with the grades, your three biggest mistakes.', tipId: 'wol-review' },
    { version: 11, title: 'Move grades', text: 'The host can switch them on in the lobby, with or without the hints: a moment after each move you make, a mark like a chess bot’s (Best, Good, Mistake, Blunder…). Only on your own phone.', tipId: 'wol-grades' },
    { version: 10, title: 'Super-Villains are bigger', text: 'Each costs 4 more and is worth 1 more VP. Relic costs 22; the Anti-Monitor has 11 health per player.' },
    { version: 10, title: 'Parallax: the Fear Tithe', text: 'While he is on top, every 5th Power you make is taken from you and goes to whoever made the least on their last turn.', tipId: 'wol-parallax' },
    { version: 10, title: 'Agent Orange steals', text: 'He takes a random card from each hand when he appears, and the Line-Up has 4 cards while he is out. Beat him to take 2 of them.', tipId: 'wol-orange' },
    { version: 10, title: 'Atrocitus: two Weaknesses', text: 'When he appears, each player gains two Weaknesses.' },
    { version: 9, title: 'Equal turns', text: 'When the last Super-Villain falls, the round plays out: everyone ends with as many turns as whoever went first.' },
    { version: 9, title: 'The Entity’s Champion costs 5', text: 'Calling her now costs 5 Power, not 4.' },
    { version: 8, title: 'Atrocitus: just play it', text: 'While he is on top, play a Weakness like any card: +2 Power, and it goes to the player on your left.', tipId: 'wol-atrocitus' },
    { version: 8, title: 'Krona’s clock is longer', text: 'It now strikes on the 24th card, not the 12th.', tipId: 'wol-krona' },
    { version: 7, title: 'Champion hints', text: 'The host can switch them on in the lobby: your phone shows the Champion bot’s top three moves and its guess at your chance to win.', tipId: 'wol-hints' },
    { version: 6, title: 'A Champion bot', text: 'A new level above Master: it learned by playing itself, and thinks about the order it plays its cards. Tap a bot’s level to pick it.' },
    { version: 5, title: 'Relic: Draining the Spectrum', text: 'He costs 2 less per colour you played this turn. The colours a player plays go dark for the next player: no colour keywords.', tipId: 'wol-relic' },
    { version: 5, title: 'Volthoom: Stolen Rings', text: 'Each player uses the commander of the player on their left, as long as Volthoom is on top.', tipId: 'wol-volthoom' },
    { version: 4, title: 'Nekron: the Open Graves', text: 'While he is on top, anyone may buy a card out of any Crypt for its cost. A foe’s Crypt pays them 1 VP.', tipId: 'wol-nekron' },
    { version: 4, title: 'Parallax: Possession', text: 'The player with the most Power last turn is possessed: their first card’s Power goes to the player on their right.', tipId: 'wol-parallax' },
    { version: 4, title: 'Krona: the Shared Clock', text: 'Every card anyone plays ticks a clock. At 24 the player who struck it can play no more cards that turn.', tipId: 'wol-krona' },
    { version: 3, title: 'Trophy or weapon', text: 'Beat a Super-Villain and choose: a Trophy for its full VP, or a Weapon in your deck worth 1 VP.', tipId: 'wol-spoils' },
    { version: 3, title: 'The leader pays more', text: 'Each Super-Villain you have beaten beyond whoever has beaten the fewest adds 1 to your next one.', tipId: 'wol-surcharge' },
    { version: 2, title: 'A new set of keywords', text: 'Each colour has one: Madness (yellow), Undying (black), Devour (red), Resurrect (white), Mill (blue), Delirium (violet).', tipId: 'wol-corps' },
    { version: 2, title: 'Dredge', text: 'When you would draw, you may destroy the top N cards of your deck to take a Dredge card back from your discard pile instead.', tipId: 'wol-dredge' },
    { version: 2, title: 'Devour and Tithe', text: 'Devour N: destroy a card from your hand or pile for a bonus if it cost N or more. Tithe N: a bonus once your Crypt is worth N.', tipId: 'wol-devour' },
    { version: 2, title: 'The Crypt and Resurrect', text: 'Destroyed cards stay yours in your Crypt and score. Resurrect N takes a card costing N or less from any Crypt into your hand.', tipId: 'wol-resurrect' },
    { version: 2, title: 'Black Lantern cards', text: 'A destroyed card can flip to a stronger Black Lantern side in your discard pile, with an Evolve counter. Destroy it again and it grows.', tipId: 'wol-black' },
    { version: 2, title: 'Undying', text: 'Once each turn you may play a card with Undying from your discard pile, free, as if it were in your hand.', tipId: 'wol-undying' },
    { version: 2, title: 'Victory Points for sale', text: 'Spend 3 Power for 1 Victory Point. They sit in front of you and never join your deck.', tipId: 'wol-vp' },
    { version: 2, title: 'The Line-Up moves', text: 'The two oldest cards leave every turn, never more than two of one colour. Once a turn, pay 1 Power to cycle the whole Line-Up.', tipId: 'wol-cycle' },
    { version: 2, title: 'Commanders', text: 'Call your commander with Power. A knock-out adds 1 to calling it again. Attacks no longer discard at random or steal cards.', tipId: 'wol-commander' },
  ],
  tips: [
    ...DC_BASE_TIPS,
    { id: 'wol-hints', title: 'Champion hints', text: 'The Champion bot’s guess, from only what you can see. A percent is how much it favours a move; BEST: picked after trying the turn out. The blue ring marks it. ▾ folds.', since: 7, when: c => c.myTurn && c.flags.hints === true },
    { id: 'wol-grades', title: 'Move grades', text: 'The Champion bot marks each move against the best it found: ★ Best, Excellent, Good, ?! Inaccuracy, ? Mistake, ✕ Miss (a gain given up), ?? Blunder. !! and ! are rare. Marks stay in the LOG.', since: 11, when: c => c.myTurn && c.flags.grades === true },
    { id: 'wol-odds', title: 'Who’s winning', text: 'With the hints on, the thin blue meter under each player is the Champion bot’s guess at their chance to win, from only what everyone can see, averaged over the last round.', since: 12, when: c => c.flags.hints === true },
    { id: 'wol-why', title: 'Why that move?', text: 'Tap one of the hint’s three moves: it is set against another, with the Power each leads to, and in blue what the Champion would do next. Tap again for the list.', since: 12, when: c => c.myTurn && c.flags.hints === true },
    { id: 'wol-review', title: 'Your game, reviewed', text: 'When the game ends, YOUR GAME on the end screen shows everyone’s win chance over the game and your three biggest mistakes, with what the Champion would have done.', since: 12, when: c => c.flags.grades === true },
    { id: 'wol-spoils', title: 'Trophy or weapon', text: 'Beat a Super-Villain and choose. A Trophy is worth its full VP and stays in front of you. A Weapon goes into your deck and is worth 1 VP.', since: 3, when: c => c.myTurn, aim: [dc('superVillain')] },
    { id: 'wol-surcharge', title: 'The leader pays more', text: 'Your next Super-Villain costs 1 more for each you have beaten beyond whoever has beaten the fewest. The gold +N under its price shows it.', since: 3, when: c => c.myTurn && c.flags.surcharge === true, aim: [dc('superVillain')] },
    { id: 'wol-nekron', title: 'The Open Graves', text: 'While Nekron is on top, tap any Crypt card (yours or a foe’s) and buy it for its cost, into your own discard pile. A foe whose Crypt you raid gets 1 VP.', since: 4, when: c => c.myTurn && c.flags.pv_nekron === true, aim: [dc('superVillain')] },
    { id: 'wol-parallax', title: 'The Fear Tithe', text: 'While Parallax is on top, every 5th Power you make is taken from you as you make it. It goes to the player who made the least on their last turn, paid at the start of their next turn.', since: 10, when: c => c.flags.pv_parallax === true, aim: [dc('superVillain')] },
    { id: 'wol-orange', title: 'The Hoard', text: 'Agent Orange stole a card from every hand. While he is on top the Line-Up has 4 cards. Beat him and choose 2 of the stolen cards; the rest go back to their owners’ discard piles.', since: 10, when: c => c.flags.pv_agentOrange === true, aim: [dc('superVillain')] },
    { id: 'wol-atrocitus', title: 'Blood Plague', text: 'While Atrocitus is on top, play a Weakness from your hand like any card: you get 2 Power and it goes to the discard pile of the player on your left.', since: 8, when: c => c.flags.pv_atrocitus === true, aim: [dc('superVillain')] },
    { id: 'wol-krona', title: 'The Shared Clock', text: 'While Krona is on top, every card anyone plays ticks the clock on his tile. The 24th card resolves, then its player can play no more cards that turn. A turn with no card played resets it.', since: 4, when: c => c.flags.pv_krona === true, aim: [dc('superVillain')] },
    { id: 'wol-relic', title: 'Draining the Spectrum', text: 'While Relic is on top he costs 2 less per colour you played this turn. Those colours go dark for the next player: their cards give Power and plain text, no colour keywords.', since: 5, when: c => c.flags.pv_relic === true, aim: [dc('superVillain')] },
    { id: 'wol-volthoom', title: 'Stolen Rings', text: 'While Volthoom is on top you use the commander of the player on your left, not your own. A commander already in play stays until it is knocked out or he falls.', since: 5, when: c => c.flags.pv_volthoom === true, aim: [dc('cmd')] },
    { id: 'wol-commander', title: 'Your Commander', text: 'It waits beside you doing nothing until you call it on your turn by paying its cost in Power. Each time it is knocked out, calling it again costs 1 more.', since: 2, when: c => c.flags.ed !== true && c.myTurn && c.flags.hasCommander === true, aim: [dc('cmd')] },
    { id: 'wol-corps', title: 'Corps colours', text: 'Each colour is a Corps with its own keyword. Yellow Madness, Black Undying, Red Devour, White Resurrect, Blue Mill, Violet Delirium.', since: 2, when: c => c.flags.ed !== true && c.myTurn, aim: [dc('yourHand')] },
    { id: 'wol-vp', title: 'Power into Victory Points', text: 'Spend 3 Power on a Victory Point in the Kicks’ place. As many as you like; each is worth 1 VP at the end and never joins your deck.', since: 2, when: c => c.myTurn && c.flags.power !== 0, aim: [dc('vpCount')] },
    { id: 'wol-cycle', title: 'Cycle the Line-Up', text: 'Once a turn, pay 1 Power to send every Line-Up card to the bottom of the deck and refill five. It cannot be undone.', since: 2, when: c => c.myTurn && c.flags.power !== 0, aim: [dc('cycle')] },
    { id: 'wol-next', title: 'NEXT OUT', text: 'The two oldest Line-Up cards go to the bottom of the deck at the end of every turn, whatever was bought. The Line-Up never holds more than two of a colour.', since: 2, when: c => c.myTurn, aim: [dc('lineUpGrid')] },
    { id: 'wol-dredge', title: 'Dredge', text: 'When you would draw, you may instead destroy the top N cards of your deck and take this card from your discard pile. Not offered if your deck has fewer than N.', since: 2, when: c => c.flags.ed !== true && c.flags.kw_dredge === true },
    { id: 'wol-devour', title: 'Devour and Tithe', text: 'Devour N: you may destroy a card from your hand or discard pile; if it cost N or more, the bonus happens. Tithe N works once the cards in your Crypt cost N in total.', since: 2, when: c => c.flags.ed !== true && c.flags.kw_devour === true || c.flags.kw_tithe === true },
    { id: 'wol-resurrect', title: 'Resurrect', text: 'Take a card costing N or less from any Crypt into your hand. A foe’s goes back to their Crypt at the end of the turn, played or not.', since: 2, when: c => c.flags.kw_resurrect === true },
    { id: 'wol-madness', title: 'Madness', text: 'When this is discarded from your hand or the top of your deck during your own turn, its effect happens. Never on a foe’s turn.', since: 2, when: c => c.flags.kw_madness === true },
    { id: 'wol-undying', title: 'Undying', text: 'Once each turn you may play one Undying card from your discard pile, free. It stays played, then goes back to the pile, ready again next turn.', since: 2, when: c => c.myTurn && c.flags.kw_undying === true },
    { id: 'wol-mill', title: 'Mill', text: 'Mill N: if N or more cards went from your hand or deck into your discard pile this turn (not played or bought), this also happens. Yellow discards feed it.', since: 2, when: c => c.flags.ed !== true && c.flags.kw_mill === true },
    { id: 'wol-delirium', title: 'Delirium', text: 'Delirium X: if your discard pile and Crypt together hold X or more different card types, this also happens. Starters and Weaknesses count as types.', since: 2, when: c => c.flags.ed !== true && c.flags.kw_delirium === true },
    { id: 'ed-keywords', title: 'Emerald Dawn: your colours', text: 'Yellow Madness, Blue Recall, Black Undying, Red Delve, Green Will, White Resurrect. Each colour has its own keyword; Surveil, Entomb and Ember are shared.', since: 2, when: c => c.flags.ed === true && c.myTurn, aim: [dc('yourHand')] },
    { id: 'ed-battery', title: 'Your Battery', text: 'Constructs stay in front of you in three slots. A slot that breathes gold is ready to use; tap it to read the card and use it. A fourth Construct asks which one to destroy.', since: 2, when: c => c.flags.ed === true && c.myTurn, aim: [dc('battery')] },
    { id: 'ed-commander', title: 'Call any commander', text: 'All twelve are open to everyone. Tap the crown button: each shows what unlocks it. Calling one costs its Power and clears the Punches and Vulnerabilities from your deck.', since: 2, when: c => c.flags.ed === true && c.myTurn, aim: [dc('cmdOpen')] },
    { id: 'ed-crypt', title: 'Crypts and Will', text: 'The small headstone number on a disc is that player’s Crypt, the green number is their Will. Both are public. Tap a player to see their Crypt: Resurrect can take from any of them.', since: 2, when: c => c.flags.ed === true && c.flags.crypt === true },
    { id: 'wol-black', title: 'Black Lantern cards', text: 'A destroyed card can flip to its Black Lantern side in your discard pile with Evolve 1. Destroyed again it goes to your Crypt with one more Evolve, and Resurrect keeps them.', since: 2, when: c => c.flags.ed !== true && c.flags.black === true },
    { id: 'wol-crypt', title: 'The Crypt', text: 'Destroyed cards stay yours, face up in your Crypt, and score at the end. Weaknesses go back to their stack. Resurrect and Tithe read from it.', since: 2, when: c => c.flags.ed !== true && c.flags.crypt === true },
  ],
}
