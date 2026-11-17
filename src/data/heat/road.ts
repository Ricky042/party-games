// Heat Road Conditions module: one token on each corner, drawn in racing order from a bag of 12. Corner tokens change that
// corner; sector tokens change the stretch from that corner's line to the next one. The wiki (2026-11-17) confirms the six KINDS;
// the number of each in the 12 is still unknown, so 2 of each is PROVISIONAL. When the real mix is known only this file changes.
export type RoadKind = 0 | 1 | 2 | 3 | 4 | 5
export interface HeatRoadToken { kind: RoadKind; name: string; copies: number; /** 'corner' tokens change the corner; 'sector' tokens the stretch after it */ on: 'corner' | 'sector'; text: string }

export const HEAT_ROAD_CONFIRMED = false

export const HEAT_ROAD: HeatRoadToken[] = [
  { kind: 0, name: 'Wide Corner', copies: 2, on: 'corner', text: 'Speed limit +1.' },
  { kind: 1, name: 'Tight Corner', copies: 2, on: 'corner', text: 'Speed limit -1.' },
  { kind: 2, name: 'Overheat', copies: 2, on: 'corner', text: 'Going over the limit costs 1 more Heat.' },
  { kind: 3, name: 'Slipstream', copies: 2, on: 'sector', text: 'Slipstream is 1 space longer in the sector after it.' },
  { kind: 4, name: 'Heat Control', copies: 2, on: 'sector', text: 'Boost costs no Heat in the sector after it (still once a turn).' },
  { kind: 5, name: 'Weather', copies: 2, on: 'sector', text: 'The sector after it has the weather token\'s sector effect.' },
]

/** The bag: every token as often as it has copies. */
export const roadBag = (): RoadKind[] => HEAT_ROAD.flatMap((t) => Array<RoadKind>(t.copies).fill(t.kind))
