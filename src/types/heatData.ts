// Heat: track data (docs/games/heat.md). The rules part (spaces, corners) and the drawing part (path) are separate.
export interface HeatCorner { at: number; limit: number; name: string }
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
