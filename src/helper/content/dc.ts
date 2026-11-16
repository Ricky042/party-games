import type { HelperContent, HelperTip } from '../types'
import { dc } from '../anchors'

/** The DC Deck-Building Game's first-game tips (docs/games/dc.md). Flags: defending, hasWeakness, myTurn. */
export const DC_BASE_TIPS: HelperTip[] = [
  { id: 'goal', title: 'The goal', text: 'Finish with the most Victory Points.', when: c => c.myTurn, aim: [dc('vpCount')] },
  { id: 'hero', title: 'Your hero', text: 'Your hero’s power is on your sheet: use it as it says.', when: c => c.myTurn },
  { id: 'play', title: 'Play your cards', text: 'Tap cards to play them, or Play All. Each adds Power or an effect.', when: c => c.myTurn, aim: [dc('yourHand'), dc('playAll')] },
  { id: 'buy', title: 'Buy with Power', text: 'Spend Power to buy cards from the Line-Up. They go to your discard.', when: c => c.myTurn && c.flags.power !== 0, aim: [dc('lineUpGrid')] },
  { id: 'kick', title: 'Kicks', text: 'Kicks are cheap and always available to buy.', when: c => c.myTurn && c.flags.power !== 0, aim: [dc('kick')] },
  { id: 'sv', title: 'Super-Villains', text: 'Defeat the current Super-Villain with Power. The game ends with the last one.', when: c => c.myTurn, aim: [dc('superVillain')] },
  { id: 'defend', title: 'Defending an Attack', text: 'You may defend with a Defense card from your hand, or take the hit.', when: c => c.flags.defending === true },
  { id: 'weak', title: 'Weaknesses', text: 'Weakness cards clog your deck and count against you.', when: c => c.flags.hasWeakness === true },
  { id: 'end', title: 'End your turn', text: 'End Turn discards your cards and draws five new ones.', when: c => c.myTurn && c.flags.canEnd === true, aim: [dc('endTurn')] },
  { id: 'log', title: 'The log', text: 'Missed what just happened? The log has it.', when: c => !c.myTurn, aim: [dc('logButton')] },
]

export const DC_HELP: HelperContent = {
  game: 'dc',
  title: 'DC Deck-Building Game',
  version: 1,
  news: [],
  tips: DC_BASE_TIPS,
}
