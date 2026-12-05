import type { HelperContent } from '../types'
import { dc } from '../anchors'
import { SR_RULES } from '../../utils/dc/saltroad'

const [i1, i2, i3] = SR_RULES.inscribe

/**
 * Saltroad (docs/games/dc-saltroad.md): a DC room with the Saltroad switch on. Its own tips in its own words (Water,
 * Legend, the Bazaar, Calamities), kept apart from War of Light's (`pg-helper-saltroad`), so a War of Light veteran
 * still gets them. Flags (DcGameScreen -> dcHelperCtx): power, defending, hasWeakness (a Thirst in hand), canEnd, and
 * the Saltroad ones: sr_hitch (a hand card with a Caravan line), sr_full (the Caravan's camels all taken),
 * sr_omens (Omens to spend), sr_inscribe (Inscribe open now), sr_reserve (a Reserve slot free this turn),
 * kw_<keyword> (Trail, Align, Mirage, Offer, Cache, Unearth on a card in your hand or discard pile).
 *
 * Version 1 is the first: Saltroad's tips (P6, decision 588).
 */
export const SR_HELP: HelperContent = {
  game: 'saltroad',
  title: 'Saltroad',
  version: 1,
  news: [],
  tips: [
    { id: 'sr-goal', title: 'The goal', text: 'Finish with the most Legend: Calamities beaten, Omens Inscribed, and 1 for each card you own costing 6 or more.', when: c => c.myTurn },
    { id: 'sr-vow', title: 'Your Master’s Vow', text: 'Your Master’s Boon stays locked until you keep their Vow. The meter shows how close you are. A kept Vow also pays +1 Omen.', when: c => c.myTurn, aim: [dc('vow')] },
    { id: 'sr-play', title: 'Play your cards', text: 'Tap cards to play them, or Play several: tap them in order, then CONFIRM. Order matters: Trail and Align look at what you played before.', when: c => c.myTurn, aim: [dc('yourHand'), dc('playAll')] },
    { id: 'sr-hitch', title: 'Hitch a card', text: 'A card with a Caravan line can be hitched instead of played: no effect now, but its line works every turn after. It also thins your deck.', when: c => c.myTurn && c.flags.sr_hitch === true, aim: [dc('yourHand')] },
    { id: 'sr-full', title: 'A full Caravan', text: 'Every camel is taken. Hitch again and one Caravan card is sent away: to your discard pile, or Offered into your Tomb.', when: c => c.myTurn && c.flags.sr_hitch === true && c.flags.sr_full === true },
    { id: 'sr-buy', title: 'The Bazaar', text: 'Spend Water on Bazaar cards; they go to your discard pile. Water left at the end of your turn is lost.', when: c => c.myTurn && c.flags.power !== 0, aim: [dc('toRack')] },
    { id: 'sr-waterskin', title: 'Waterskins', text: 'A Waterskin costs 3 and gives +2 Water. There is always one to buy while the stack lasts.', when: c => c.myTurn && c.flags.power !== 0, aim: [dc('kick')] },
    { id: 'sr-reserve', title: 'Reserve', text: 'Once a turn, set a Bazaar card aside in your Reserve, free (2 at most). Buy it later at its cost; foes can see it.', when: c => c.myTurn && c.flags.power !== 0 && c.flags.sr_reserve === true },
    { id: 'sr-omens', title: 'Omens', text: 'Omens come from Align and Caravan lines, a kept Vow, and Low Sun: whoever has the fewest Legend gets 2 a turn. Never from Water.', when: c => c.flags.sr_omens === true },
    { id: 'sr-inscribe', title: 'Inscribe', text: `Once a turn, turn Omens into Legend: ${i1} for 1, ${i2} for 2, ${i3} for 3. Omens carry over, and a Calamity’s toll needs 1.`, when: c => c.myTurn && c.flags.sr_inscribe === true },
    { id: 'sr-calamity', title: 'Calamities', text: 'Beat the risen Calamity with Water plus a toll of 1 Omen. Take it as a Trophy (its full Legend) or a Weapon in your deck (1). Its rule works while risen.', when: c => c.myTurn, aim: [dc('superVillain')] },
    { id: 'sr-trail', title: 'Trail', text: 'Trail: this also happens if the card you played just before it this turn was a Dunerunner card. Play your Dunerunners first.', when: c => c.flags.kw_trail === true },
    { id: 'sr-align', title: 'Align', text: 'Align N: you have played N cards of this card’s House this turn, this one included. A neighbouring House’s cards count half.', when: c => c.flags.kw_align === true },
    { id: 'sr-mirage', title: 'Mirages', text: 'A Mirage is +1 Water and a Dunerunner card. At the end of your turn it goes back to its stack. Offered, it goes back too.', when: c => c.flags.kw_mirage === true },
    { id: 'sr-offer', title: 'Offer', text: 'Offer N: you may destroy a card from your hand or discard pile into your Tomb; if it cost N or more, the bonus happens. “When you Offer” lines fire anyway.', when: c => c.flags.kw_offer === true },
    { id: 'sr-cache', title: 'Cache and Unearth', text: 'Cache moves Water onto a Caravan card (6 at most). Unearth takes it all back when you need it. A card that leaves loses it. Bank Caches set off “When you Cache” too.', when: c => c.flags.kw_cache === true || c.flags.kw_unearth === true },
    { id: 'sr-raid', title: 'A Raid', text: 'A Raid costs you one card at most: a Thirst, or a card from your hand on top of your deck. A Ward feeds your House instead.', when: c => c.flags.defending === true },
    { id: 'sr-thirst', title: 'Thirst', text: 'A Thirst is −1 Legend and does nothing. Offer it to be rid of it: it goes back to its stack.', when: c => c.flags.hasWeakness === true },
    { id: 'sr-end', title: 'End your turn', text: 'End Turn: you may Stash one card for your next turn, then draw back up to five. Your deck never reshuffles mid-turn.', when: c => c.myTurn && c.flags.canEnd === true, aim: [dc('endTurn')] },
    { id: 'log', title: 'The log', text: 'Missed what just happened? The log has it.', when: c => !c.myTurn, aim: [dc('logButton')] },
  ],
}
