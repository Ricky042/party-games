import type { HelperContent } from '../types'
import { tend } from '../anchors'

/**
 * Tend's first-game tips (docs/games/tend.md). Phases: neighbors | choose | round | done | results. Flags: stop (the
 * stop the player stands at), hasGoods, canEnergy, actionsLeft (-1 with no task running), seasonRound.
 */
export const TEND_HELP: HelperContent = {
  game: 'tend',
  title: 'Tend',
  version: 2,
  news: [
    { version: 2, title: 'Tend has sound', text: 'Every move, stamp and score has a sound, and the host’s phone plays gentle handpan songs through the game. Others can turn the music on in the menu under Sound.' },
  ],
  tips: [
    { id: 'neighbors', title: 'Meet your neighbors', text: 'Draw two cards and keep one for your left side and one for your right. Giving a card to that neighbor pays you its goods and crosses boxes on that side’s track.', when: c => c.phase === 'neighbors' },
    { id: 'season', title: 'Season scoring', text: 'At rounds 6, 10 and 12 the table’s objectives for that season are scored. Stalls, badges and neighbor boxes count at the end.', when: c => c.phase === 'choose' && c.flags.seasonRound === true },
    { id: 'choose', title: 'Choose 2 tasks', text: 'Each card has tasks on top, each worth some actions, and a bonus below the dashed line. A tick on the bonus means its condition is already met. Take the two that suit your farm.', when: c => c.phase === 'choose', aim: [tend('data-task-card')] },
    { id: 'road', title: 'The road', text: 'Six stops: Woods, Mines, Farm, Pond, Shop and Depot. Tap one to go there. A red dot means something there can be paid for right now.', when: c => c.phase === 'round', aim: [tend('data-stop')] },
    { id: 'task', title: 'Your task card', text: 'Open Tasks to start a task and get its actions, take a gain instead (goods, coins, a free task), or skip the top to claim the bonus below it. One task runs at a time.', when: c => c.phase === 'round' && c.flags.actionsLeft === -1, aim: [tend('data-task-card')] },
    { id: 'task-run', title: 'A task is running', text: 'The number on the card is the actions you have left. Planting, watering and tilling need a running Tend task. Done with it frees you to claim the bonus.', when: c => c.phase === 'round' && typeof c.flags.actionsLeft === 'number' && c.flags.actionsLeft >= 0, aim: [tend('data-task-card')] },
    { id: 'farm', title: 'The farm', text: 'Till squares, put up fences, then plant crops and place animals. Each is a Tend action. An animal needs a closed fence: nothing open around it may reach the edge of the farm.', when: c => c.phase === 'round' && c.flags.stop === 'farm', aim: [tend('data-tend="board"')] },
    { id: 'farm-water', title: 'Watering', text: 'Watering ticks a crop or animal’s dice. A face with a white symbol pays out its good. Crops end at X and the dice return; animals reset to 1.', when: c => c.phase === 'round' && c.flags.stop === 'farm', aim: [tend('data-tend="board"')] },
    { id: 'woods', title: 'Woods and Mines', text: 'A Chop or Mine task digs a 7 by 7 card. Dig next to a square that is already open: rows 1 to 3 cost 1 action, rows 4 to 7 cost 2. Reach the bottom row to unlock the Lake and the Grotto.', when: c => c.phase === 'round' && (c.flags.stop === 'woods' || c.flags.stop === 'mines'), aim: [tend('data-tend="board"')] },
    { id: 'pond', title: 'Fishing', text: 'Set the black die for the row and the white die for the column (T is wild), or tap Roll for me. The roll is fixed for the task. Your rod widens the catch: a plus first, then 3 by 3.', when: c => c.phase === 'round' && c.flags.stop === 'pond', aim: [tend('data-tend="board"')] },
    { id: 'shop', title: 'The Commissary', text: 'Spend coins on items and sell goods you do not need. A red dot on the Shop means coins can pay for something now.', when: c => c.phase === 'round' && c.flags.stop === 'shop', aim: [tend('data-tend="board"')] },
    { id: 'depot', title: 'The Depot', text: 'Pick a good, tap a box on the 8 by 12 cargo grid, Rotate to choose a fit, then Place. Fill a row to earn its free task. Stalls score by what sits in them.', when: c => c.phase === 'round' && c.flags.stop === 'depot', aim: [tend('data-tend="board"')] },
    { id: 'hand', title: 'Goods are not stored', text: 'A good you gain must be spent: cross a cost box, sell it for coins, place it in the cargo grid, or give it to a neighbor. Finishing the round with goods left loses them.', when: c => c.phase === 'round' && c.flags.hasGoods === true, aim: [tend('data-hand-good')] },
    { id: 'energy', title: 'Energy +1', text: 'Spend one Energy for an extra action. You can do it once per task, and each use crosses an energy bar for good.', when: c => c.phase === 'round' && c.flags.canEnergy === true, aim: [tend('data-tend="energy"')] },
    { id: 'finish', title: 'Finish the round', text: 'Out of actions? Tap Finish round. It asks first if goods are still in your hand. The host turns the round once everyone has finished.', when: c => c.phase === 'round' && c.flags.actionsLeft === 0, aim: [tend('data-tend="finish"')] },
  ],
}
