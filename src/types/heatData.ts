// Heat: track data (docs/games/heat.md). The rules part (spaces, corners) and the drawing part (path) are separate.
export interface HeatCorner { at: number; limit: number; name: string; /** Road Conditions: going over the limit costs 1 more */ overheat?: boolean }
export interface HeatTrack {
  id: 'usa' | 'gb'
  name: string
  spaces: number                 // N: spaces round one lap
  laps: number
  heat: number                   // Heat cards in the engine at the start
  stress: number                 // Stress cards in each starting deck
  corners: HeatCorner[]          // at: first space after the corner line, counted from the finish line (ascending, < spaces)
  path: [number, number][]       // closed centreline on a 100 x 160 portrait canvas (our own drawing)
  confirmed: boolean             // false until the numbers are checked against the printed board
}

/** One upgrade card's printed symbols (docs/data/heat-upgrades.md). Counts are 0 when the symbol is absent. */
export interface HeatCardDef {
  id: `g${number}`
  /** the number printed on the card's corner (1 to 66) */
  no: number
  set: 'regular' | 'advanced' | 'heavy-rain' | 'tunnel-vision' | 'rocky-roads'
  /** the card family (4 Wheel Drive, Brakes, ...) */
  type: string
  /** the Speed values the card may take: one for a fixed card, several for a choice ("1 or 3"), [0] for a card with none */
  speed: number[]
  /** "+" symbols: each flips a speed card from the deck */
  plus: number
  heat: number
  scrap: number
  /** speed limit adjustment at every corner crossed this turn */
  limit: number
  cool: number
  /** slipstream boost: the card's spaces, all or none */
  slip: number
  destress: number
  salvage: number
  refresh: boolean
  direct: boolean
  accel: boolean
  /** leaves the game at step 9 once played */
  once: boolean
  /** a plain Heat card in the deck (17 and 48) */
  asHeat: boolean
  /** copies in the box (0 for the expansions, which are not owned) */
  copies: number
  superCool: number
  draft: number
  extraSlip: boolean
}
