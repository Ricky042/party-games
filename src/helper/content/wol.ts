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
 */
export const WOL_HELP: HelperContent = {
  game: 'wol',
  title: 'War of Light',
  version: 3,
  baseline: 1,
  news: [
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
    { id: 'wol-spoils', title: 'Trophy or weapon', text: 'Beat a Super-Villain and choose. A Trophy is worth its full VP and stays in front of you. A Weapon goes into your deck and is worth 1 VP.', since: 3, when: c => c.myTurn, aim: [dc('superVillain')] },
    { id: 'wol-surcharge', title: 'The leader pays more', text: 'Your next Super-Villain costs 1 more for each you have beaten beyond whoever has beaten the fewest. The gold +N under its price shows it.', since: 3, when: c => c.myTurn && c.flags.surcharge === true, aim: [dc('superVillain')] },
    { id: 'wol-commander', title: 'Your Commander', text: 'It waits beside you doing nothing until you call it on your turn by paying its cost in Power. Each time it is knocked out, calling it again costs 1 more.', since: 2, when: c => c.myTurn && c.flags.hasCommander === true, aim: [dc('cmd')] },
    { id: 'wol-corps', title: 'Corps colours', text: 'Each colour is a Corps with its own keyword. Yellow Madness, Black Undying, Red Devour, White Resurrect, Blue Mill, Violet Delirium.', since: 2, when: c => c.myTurn, aim: [dc('yourHand')] },
    { id: 'wol-vp', title: 'Power into Victory Points', text: 'Spend 3 Power on a Victory Point in the Kicks’ place. As many as you like; each is worth 1 VP at the end and never joins your deck.', since: 2, when: c => c.myTurn && c.flags.power !== 0, aim: [dc('vpCount')] },
    { id: 'wol-cycle', title: 'Cycle the Line-Up', text: 'Once a turn, pay 1 Power to send every Line-Up card to the bottom of the deck and refill five. It cannot be undone.', since: 2, when: c => c.myTurn && c.flags.power !== 0, aim: [dc('cycle')] },
    { id: 'wol-next', title: 'NEXT OUT', text: 'The two oldest Line-Up cards go to the bottom of the deck at the end of every turn, whatever was bought. The Line-Up never holds more than two of a colour.', since: 2, when: c => c.myTurn, aim: [dc('lineUpGrid')] },
    { id: 'wol-dredge', title: 'Dredge', text: 'When you would draw, you may instead destroy the top N cards of your deck and take this card from your discard pile. Not offered if your deck has fewer than N.', since: 2, when: c => c.flags.kw_dredge === true },
    { id: 'wol-devour', title: 'Devour and Tithe', text: 'Devour N: you may destroy a card from your hand or discard pile; if it cost N or more, the bonus happens. Tithe N works once the cards in your Crypt cost N in total.', since: 2, when: c => c.flags.kw_devour === true || c.flags.kw_tithe === true },
    { id: 'wol-resurrect', title: 'Resurrect', text: 'Take a card costing N or less from any Crypt into your hand. A foe’s goes back to their Crypt at the end of the turn, played or not.', since: 2, when: c => c.flags.kw_resurrect === true },
    { id: 'wol-madness', title: 'Madness', text: 'When this is discarded from your hand or the top of your deck during your own turn, its effect happens. Never on a foe’s turn.', since: 2, when: c => c.flags.kw_madness === true },
    { id: 'wol-undying', title: 'Undying', text: 'Once each turn you may play one Undying card from your discard pile, free. It stays played, then goes back to the pile, ready again next turn.', since: 2, when: c => c.myTurn && c.flags.kw_undying === true },
    { id: 'wol-mill', title: 'Mill', text: 'Mill N: if N or more cards went from your hand or deck into your discard pile this turn (not played or bought), this also happens. Yellow discards feed it.', since: 2, when: c => c.flags.kw_mill === true },
    { id: 'wol-delirium', title: 'Delirium', text: 'Delirium X: if your discard pile and Crypt together hold X or more different card types, this also happens. Starters and Weaknesses count as types.', since: 2, when: c => c.flags.kw_delirium === true },
    { id: 'wol-black', title: 'Black Lantern cards', text: 'A destroyed card can flip to its Black Lantern side in your discard pile with Evolve 1. Destroyed again it goes to your Crypt with one more Evolve, and Resurrect keeps them.', since: 2, when: c => c.flags.black === true },
    { id: 'wol-crypt', title: 'The Crypt', text: 'Destroyed cards stay yours, face up in your Crypt, and score at the end. Weaknesses go back to their stack. Resurrect and Tithe read from it.', since: 2, when: c => c.flags.crypt === true },
  ],
}
