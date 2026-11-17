// Heat: card kinds. s1-s4 basic speed cards (speedometer icon), u0/u5 starting upgrades (speed 0/5, no icon),
// H a Heat card, X a Stress card. docs/games/heat-rules.md
// Upgrade cards are `g${no}` (1 to 66, docs/data/heat-upgrades.md); the table is src/data/heat/upgrades.ts.
export type HeatCard = 's1' | 's2' | 's3' | 's4' | 'u0' | 'u5' | 'H' | 'X' | `g${number}`
export type HeatPool = 'regular' | 'advanced' | 'all'
export interface HeatDeckState { deck: HeatCard[]; hand: HeatCard[]; discard: HeatCard[] }

// The room (docs/games/heat.md). Lives at games/{room}; Firebase drops empty lists and absent keys, so normalizeHeat
// (utils/heat/heatLogic.ts) rebuilds every list and the optional keys (`bot`, `plan`, `turn`) are left out, never undefined.
export type HeatTrackId = 'usa' | 'gb'
export type HeatBotLevel = 'easy' | 'medium' | 'hard'
export type HeatGear = 1 | 2 | 3 | 4

/** The Advanced rules modules a room can switch on in the lobby (docs/games/heat.md, heat-modules-plan.md). All off is the base game. */
export type HeatChamp = 'off' | 'custom' | '1961' | '1962' | '1963'
/** Weather and Road Conditions for this race: the weather token (-1 none), the road token on each corner (kind, -1 none; empty when Road is off), and with Weather on and Road off the sector that holds the weather (-1 otherwise) */
export interface HeatRace { weather: number; road: number[]; wsec: number }
export interface HeatDraft { round: number; market: HeatCard[]; order: string[]; idx: number; pool: HeatCard[] }
export interface HeatModules {
  /** Garage: 'quick' deals 3 random upgrades each, 'draft' drafts them after the grid; the upgrades replace the 0, the 5 and the extra Heat */
  garage: 'off' | 'quick' | 'draft'
  /** which upgrades the Garage uses */
  pool: HeatPool
  legends: boolean
  /** Legends' Top Speed bonus */
  pro: 0 | 1 | 2
  weather: boolean
  road: boolean
  tournament: boolean
  champ: HeatChamp
}

/** The gear and cards a driver has put down for this round (steps 1 and 2), until everyone has and they are revealed. */
export interface HeatPlan { gear: HeatGear; cards: HeatCard[] }

export interface HeatPlayer {
  id: string
  name: string
  isHost: boolean
  connected: boolean
  seatIndex: number
  /** a bot seat: its level. The host's phone makes its moves (utils/heat/heatBot.ts). */
  bot?: HeatBotLevel
  deck: HeatCard[]
  hand: HeatCard[]
  discard: HeatCard[]
  /** Heat cards in the engine */
  engine: number
  gear: HeatGear
  /** spaces from the start line (heatTrack.ts): the grid is <= 0, the race is over at finishDist */
  dist: number
  /** the spot in the space: 0 is on the race line (ahead), 1 beside it */
  lane: number
  /** the upgrade cards this car owns (Garage and Championship); they are shuffled into its deck at the start of a race */
  upgrades: HeatCard[]
  /** the play area this round: the cards played, then any speed cards flipped for Stress or Boost */
  played: HeatCard[]
  plan?: HeatPlan
  /** Tournament: the gear this car shifted from, until its own reveal step pays for the shift (absent otherwise) */
  shiftFrom?: HeatGear
  /** finishing place, 0 while still racing */
  rank: number
}

/** The turn of the car now moving (steps 3 to 9). */
export interface HeatTurn {
  pid: string
  /** where the car stood before it moved: corners are checked from here */
  from: number
  /** Speed so far: cards, flips and adrenaline (slipstream adds none) */
  speed: number
  step: 'pick' | 'react' | 'slipstream' | 'discard'
  /** this car is last (or one of the last two with 5+ starters): +1 cooldown, and it may add 1 speed */
  adrenaline: boolean
  /** the adrenaline +1 speed has been taken */
  adrUsed: boolean
  /** cooldown still to use this turn */
  coolLeft: number
  boosted: boolean
  slipped: boolean
  /** Heat paid at corners this turn */
  paid: number
  /** the corner (index in the track's list) that spun the car out, or -1 */
  spun: number
  /** step 'pick': the play-area positions of cards with a choice of Speed ("1 or 3") still to be set; the car has not moved yet */
  pick: number[]
  /** "+" symbols resolved this turn (Stress cards, card symbols, a boost): Accelerate counts them */
  plus: number
  /** Accelerate cards armed (each later "+" adds 1 more per armed card) and still to be used */
  accel: number
  accelLeft: number
  /** the played upgrades' speed-limit change at every corner crossed this turn */
  limitAdj: number
  /** slipstream boost of each played card: each all or none */
  slipAdds: number[]
  /** Stress cards the played upgrades may still discard from the hand, and cards they may still salvage */
  destress: number
  salvage: number
}

export type HeatLogKind = 'pick' | 'draft' | 'pay' | 'scrap' | 'direct' | 'accel' | 'destress' | 'salvage' | 'refresh' | 'shift' | 'move' | 'stuck' | 'adr' | 'cool' | 'boost' | 'slip' | 'corner' | 'spin' | 'finish' | 'flip'
/** One line of what happened. `v` is the amount (speed, spaces, Heat, place), `c` the corner's index, `to` where the car ended. */
/** What the phones play back, in order (src/screens/heat/u/fx.tsx): a flip for Speed (`cards`: the cards turned over, the speed card found last; v = [found 1/0, speed, 1 for a boost flip]), a move (v = [from, to, fromLane, toLane, slipstream 1/0]), a corner paid
 *  (v = [corner, speed, limit, paid, engine left]) and a spin out (v = [corner, speed, limit, Heat needed, Heat had, landing space, landing lane, Stress taken, corner line, space it started from]). `n` counts up through the race. */
export interface HeatFx { n: number; pid: string; k: 'flip' | 'move' | 'corner' | 'spin'; cards: HeatCard[]; v: number[] }

export interface HeatLogEntry { n: number; r: number; pid: string; k: HeatLogKind; v: number; c: number; to: number }

export interface HeatState {
  gameType: 'heat'
  roomCode: string
  phase: 'lobby' | 'draft' | 'plan' | 'resolve' | 'ended'
  hostId: string
  createdAt: number
  players: Record<string, HeatPlayer>
  seatOrder: string[]
  settings: { track: HeatTrackId; modules: HeatModules }
  round: number
  /** cars that started the race (adrenaline counts these, not the cars still racing) */
  starters: number
  /** this round's order of play: the cars still racing, leader first */
  order: string[]
  turnIdx: number
  /** Garage draft: this round's market, who picks (in order) and who is next, and the upgrades not yet turned up */
  draft?: HeatDraft
  race?: HeatRace
  turn?: HeatTurn
  /** the cars with adrenaline this round */
  adrenaline: string[]
  /** finishers, winner first */
  podium: string[]
  /** the last 30 things that happened, oldest first */
  log: HeatLogEntry[]
  /** the last moves, flips and corner checks, for the animations (never needed to play the game) */
  fx: HeatFx[]
}
