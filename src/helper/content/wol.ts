import type { HelperContent } from '../types'
import { dc } from '../anchors'
import { DC_BASE_TIPS } from './dc'

/** War of Light (docs/games/dc-war-of-light.md): the base tips plus the Lantern Corps ones. The base tips keep their
 * own ids, so a DC veteran sees only the War of Light ones. Flags add: hasCommander, black, crypt, undying, cycle. */
export const WOL_HELP: HelperContent = {
  game: 'wol',
  title: 'War of Light',
  version: 2,
  news: [
    { version: 2, title: 'Cycle the Line-Up', text: 'Pay 1 Power to replace the whole Line-Up.', tipId: 'wol-cycle' },
    { version: 2, title: 'Commander rework', text: 'Your Commander changed: check its cost and knock-out tax.', tipId: 'wol-commander' },
  ],
  tips: [
    ...DC_BASE_TIPS,
    { id: 'wol-commander', title: 'Your Commander', text: 'Call it from your sheet. If it is knocked out, you pay a tax.', since: 2, when: c => c.myTurn && c.flags.hasCommander === true, aim: [dc('cmd')] },
    { id: 'wol-corps', title: 'Corps colours', text: 'Each colour is a Corps with its own keywords. Matching colours in a turn help.', when: c => c.myTurn, aim: [dc('yourHand')] },
    { id: 'wol-vp', title: 'Power into Victory Points', text: 'Spend 3 Power for a Victory Point.', when: c => c.myTurn && c.flags.power !== 0, aim: [dc('vpCount')] },
    { id: 'wol-cycle', title: 'Cycle the Line-Up', text: 'Pay 1 Power to replace the whole Line-Up.', since: 2, when: c => c.myTurn && c.flags.power !== 0, aim: [dc('cycle')] },
    { id: 'wol-next', title: 'NEXT OUT', text: 'The two oldest Line-Up cards leave at the end of each turn.', when: c => c.myTurn, aim: [dc('lineUpGrid')] },
    { id: 'wol-black', title: 'Black Lanterns', text: 'Black Lantern cards flip and Evolve as the game goes on.', when: c => c.flags.black === true },
    { id: 'wol-crypt', title: 'The Crypt', text: 'Knocked-out cards go to your Crypt. Resurrect brings them back.', when: c => c.flags.crypt === true },
    { id: 'wol-undying', title: 'Undying', text: 'Once a turn you may play an Undying card straight from your pile.', when: c => c.myTurn && c.flags.undying === true },
  ],
}
