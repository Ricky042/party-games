import type { HelperCtx } from '../../helper/types'

export interface DcHelperInput {
  /** nobody has a turn yet (draft, lobby) or the game is over: no tips */
  playing: boolean
  myTurn: boolean
  /** the player's turn is still running (not ending) */
  canEnd: boolean
  power: number
  defending: boolean
  hasWeakness: boolean
  wol: boolean
  crypt: number
  /** War of Light: the keywords on cards in your hand and discard pile (lower case) */
  keywords?: string[]
  /** War of Light: a Black Lantern side has been flipped somewhere */
  black?: boolean
  /** War of Light: your next Super-Villain costs more than printed */
  surcharge?: boolean
  /** Emerald Dawn (War of Light Balanced): its own tips, in place of the old keywords' */
  ed?: boolean
  /** War of Light: the Super-Villain on top's passive (its id), for the tip that explains it */
  passive?: string
  /** War of Light or the plain base set: the room has the Champion's hints on */
  hints?: boolean
  /** War of Light or the plain base set: the room marks your moves (Move grades) */
  grades?: boolean
  /** Saltroad: what the Saltroad tips read (content/saltroad.ts); its keywords go in `keywords` */
  sr?: { hitch: boolean; full: boolean; omens: boolean; inscribe: boolean; reserve: boolean }
}

/** What the DC screen tells the Helper. Phases: play (a game running) or none. */
export function dcHelperCtx(i: DcHelperInput): HelperCtx {
  return {
    phase: i.playing ? 'play' : 'none',
    myTurn: i.playing && i.myTurn,
    flags: {
      power: i.power,
      defending: i.defending,
      hasWeakness: i.hasWeakness,
      canEnd: i.canEnd,
      hasCommander: i.wol,
      crypt: i.crypt > 0,
      black: !!i.black,
      surcharge: !!i.surcharge,
      ed: !!i.ed,
      hints: !!i.hints,
      grades: !!i.grades,
      ...(i.sr ? { sr_hitch: i.sr.hitch, sr_full: i.sr.full, sr_omens: i.sr.omens, sr_inscribe: i.sr.inscribe, sr_reserve: i.sr.reserve } : {}),
      ...(i.passive ? { ['pv_' + i.passive]: true } : {}),
      ...Object.fromEntries((i.keywords ?? []).map(k => ['kw_' + k, true])),
    },
  }
}
