import type { HelperContent } from '../types'
import { tend } from '../anchors'

/** Tend's first-game tips (docs/games/tend.md). Phases: neighbors | choose | round | done | season | results. */
export const TEND_HELP: HelperContent = {
  game: 'tend',
  title: 'Tend',
  version: 1,
  news: [],
  tips: [
    { id: 'neighbors', title: 'Meet your neighbors', text: 'Draw two cards and keep one for each side of the table.', when: c => c.phase === 'neighbors' },
    { id: 'season', title: 'Season scoring', text: 'Scores are counted at rounds 6, 10 and 12.', when: c => c.phase === 'choose' && c.flags.seasonRound === true },
    { id: 'choose', title: 'Choose 2 tasks', text: 'The top of a task card is your actions; the bottom is a bonus. Pick two.', when: c => c.phase === 'choose', aim: [tend('data-task-card')] },
    { id: 'road', title: 'The road', text: 'Six stops along the road. A red dot means something there can be paid for.', when: c => c.phase === 'round', aim: [tend('data-stop')] },
    { id: 'task', title: 'Your task card', text: 'Start a task and watch the actions you have left.', when: c => c.phase === 'round', aim: [tend('data-task-card')] },
    { id: 'farm', title: 'The farm', text: 'Till, plant and water: each one costs a Tend action.', when: c => c.phase === 'round' && c.flags.stop === 'farm', aim: [tend('data-tend="board"')] },
    { id: 'woods', title: 'Woods and Mines', text: 'Rows 1 to 3 cost 1 action; deeper rows cost 2.', when: c => c.phase === 'round' && (c.flags.stop === 'woods' || c.flags.stop === 'mines'), aim: [tend('data-tend="board"')] },
    { id: 'pond', title: 'The pond', text: 'Set the dice, then each catch costs an action.', when: c => c.phase === 'round' && c.flags.stop === 'pond', aim: [tend('data-tend="board"')] },
    { id: 'hand', title: 'Goods are not stored', text: 'Sell, place or gift your goods before you finish the round.', when: c => c.phase === 'round' && c.flags.hasGoods === true, aim: [tend('data-hand-good')] },
    { id: 'depot', title: 'The depot', text: 'Place shapes on the grid; complete rows give free tasks.', when: c => c.phase === 'round' && c.flags.stop === 'depot', aim: [tend('data-tend="board"')] },
    { id: 'energy', title: 'Energy +1', text: 'Once per task, spend Energy for an extra action.', when: c => c.phase === 'round' && c.flags.canEnergy === true, aim: [tend('data-tend="energy"')] },
    { id: 'finish', title: 'Finish the round', text: 'Tap Finish when you are done; the host turns the round.', when: c => c.phase === 'round' && c.flags.actionsLeft === 0, aim: [tend('data-tend="finish"')] },
  ],
}
