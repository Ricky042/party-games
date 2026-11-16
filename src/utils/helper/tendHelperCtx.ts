import type { HelperCtx } from '../../helper/types'

export interface TendHelperInput {
  ended: boolean
  nbOpen: boolean
  picking: boolean
  done: boolean
  round: number
  /** the stop the player is standing at, if one is on screen */
  stop: string | null
  workLeft: number | null
  trayCount: number
  canEnergy: boolean
}

/** What the Tend screen tells the Helper: phases are neighbors | choose | round | done | results. */
export function tendHelperCtx(i: TendHelperInput): HelperCtx {
  const phase = i.ended ? 'results' : i.nbOpen ? 'neighbors' : i.picking ? 'choose' : i.done ? 'done' : 'round'
  return {
    phase, myTurn: true,
    flags: {
      seasonRound: i.round === 6 || i.round === 10,
      stop: i.stop ?? '',
      hasGoods: i.trayCount > 0,
      canEnergy: i.canEnergy,
      actionsLeft: i.workLeft ?? -1,
    },
  }
}
