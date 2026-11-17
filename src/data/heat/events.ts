// Heat Championship: the Event cards (docs/data/heat-events-weather-road.md, from the wiki, pasted 2026-11-17). Data only: the
// Championship is not built yet. The 10 base-box events (1961 to 1963) are on; the 8 expansion events (1964, 1965) sit behind the
// `set` filter and stay off until the user owns those boxes. `effects` is what the rules engine will read; `rule` is the printed text.
// Not yet received: the Press Corner letters per track (the Track cards), the Sponsorship cards.
export type HeatEventSet = 'base' | 'exp'
/** When a Sponsorship card is gained straight away */
export type HeatSponsorTrigger = 'first3Lap1' | 'speed15' | 'overtake3'
export interface HeatEventEffects {
  /** laps more (+1) or fewer (-1) than the track's usual */
  lapsDelta?: number
  /** hand size for the whole race (base 7) */
  handSize?: number
  /** Heat in the engine at the start, more or fewer than usual, from the supply */
  engineHeat?: number
  /** Stress cards in the deck at the start, more or fewer than usual */
  stressDelta?: number
  /** championship points: the winner, and each of the first three, on top of the usual */
  extraPoints?: { winner?: number; top3Each?: number }
  sponsorTrigger?: HeatSponsorTrigger
  noAdrenaline?: boolean
  /** slipstreaming is only allowed in these gears */
  slipstreamGears?: number[]
  /** step 8: Heat cards in the hand may be discarded */
  discardHeat?: boolean
  /** step 8: Stress cards may be discarded */
  discardStress?: boolean
  /** at most this many cards discarded per turn */
  maxDiscard?: number
  /** a spin out disqualifies: the car leaves the race and earns no points */
  eliminatedOnSpin?: boolean
  /** a Press Corner gives this many Sponsorship cards (usually 1) */
  pressGives?: number
  /** a Press Corner only pays out when the car's Speed is at or under the limit (the wiki says "lower than") */
  pressOnlyAtOrUnderLimit?: boolean
  /** each lap completed removes a Heat card from the game (engine first, then hand, discard, draw deck) */
  pressureCooker?: boolean
}
export interface HeatEvent {
  id: string
  name: string
  set: HeatEventSet
  rule: string
  /** Sponsorship cards dealt to each driver */
  sponsorships: number
  /** the Press Corner letters (A to E, in race order from the start; which corner is which is on the Track card) */
  press: string[]
  historic: { season: number; round: number; track: string }
  effects: HeatEventEffects
  /** what the wiki leaves open */
  unconfirmed?: string
}

export const HEAT_EVENTS: HeatEvent[] = [
  { id: 'grandstand', name: 'New Grandstand Inauguration', set: 'base', rule: 'The first three drivers to cross the finish line in the first lap gain a Sponsorship card immediately.', sponsorships: 2, press: ['A'], historic: { season: 1961, round: 1, track: 'Great Britain' }, effects: { sponsorTrigger: 'first3Lap1' } },
  { id: 'record', name: 'New Speed Record', set: 'base', rule: 'Each time you reach speed 15 or more, gain a Sponsorship card immediately.', sponsorships: 2, press: ['B'], historic: { season: 1961, round: 2, track: 'USA' }, effects: { sponsorTrigger: 'speed15' }, unconfirmed: 'The wiki leaves the Sponsorship number blank; the order implies 2.' },
  { id: 'strike', name: 'Pilots Strike', set: 'base', rule: 'One lap shorter than usual; the winner gets 2 extra championship points.', sponsorships: 1, press: ['C'], historic: { season: 1961, round: 3, track: 'Italy' }, effects: { lapsDelta: -1, extraPoints: { winner: 2 } } },
  { id: 'engines', name: 'Engine Restrictions Lifted', set: 'base', rule: 'Every driver starts with 1 more Heat in the engine (from the supply).', sponsorships: 2, press: ['E'], historic: { season: 1962, round: 1, track: 'Italy' }, effects: { engineHeat: 1 } },
  { id: 'attendance', name: 'Attendance Record', set: 'base', rule: 'One lap longer than usual; hand size 8.', sponsorships: 1, press: ['C', 'E'], historic: { season: 1962, round: 2, track: 'Great Britain' }, effects: { lapsDelta: 1, handSize: 8 } },
  { id: 'corruption', name: 'Corruption within the Regulation Commission', set: 'base', rule: 'The first 3 drivers get 1 extra championship point.', sponsorships: 1, press: ['C'], historic: { season: 1962, round: 3, track: 'France' }, effects: { extraPoints: { top3Each: 1 } } },
  { id: 'mainSponsor', name: 'New Main Sponsor', set: 'base', rule: 'No additional rules.', sponsorships: 3, press: ['A'], historic: { season: 1963, round: 1, track: 'USA' }, effects: {} },
  { id: 'television', name: 'First Live Television Race', set: 'base', rule: 'If you overtake at least 3 cars on your turn, gain a Sponsorship card immediately.', sponsorships: 1, press: ['B', 'D'], historic: { season: 1963, round: 2, track: 'Great Britain' }, effects: { sponsorTrigger: 'overtake3' } },
  { id: 'security', name: 'New Security Rules', set: 'base', rule: 'Every driver starts with 2 fewer Heat and 1 fewer Stress; hand size 6.', sponsorships: 1, press: ['D'], historic: { season: 1963, round: 3, track: 'France' }, effects: { engineHeat: -2, stressDelta: -1, handSize: 6 } },
  { id: 'withdraws', name: 'Main Sponsor Withdraws, Future is Uncertain', set: 'base', rule: 'Every driver starts with 1 more Stress (from the supply); any spin-out disqualifies: you leave the race and earn no championship points.', sponsorships: 0, press: ['D'], historic: { season: 1963, round: 4, track: 'Italy' }, effects: { stressDelta: 1, eliminatedOnSpin: true } },

  { id: 'tomorrow', name: 'Tomorrow, The World...', set: 'exp', rule: 'Press corners give 2 Sponsorship cards instead of 1.', sponsorships: 0, press: ['B', 'C'], historic: { season: 1964, round: 1, track: 'Japan' }, effects: { pressGives: 2 } },
  { id: 'storm', name: 'Storm Warning', set: 'exp', rule: 'You can only slipstream in 3rd or 4th gear.', sponsorships: 1, press: ['B'], historic: { season: 1964, round: 2, track: 'France' }, effects: { slipstreamGears: [3, 4] } },
  { id: 'chicanes', name: 'Chicanes for more Safety', set: 'exp', rule: 'You may discard Heat from your hand in the discard phase.', sponsorships: 1, press: ['C'], historic: { season: 1964, round: 3, track: 'Mexico' }, effects: { discardHeat: true } },
  { id: 'heavyRain', name: 'Heavy Rain Expected', set: 'exp', rule: 'No adrenaline in this race.', sponsorships: 1, press: [], historic: { season: 1964, round: 4, track: 'Japan' }, effects: { noAdrenaline: true } },
  { id: 'holdOn', name: 'Hold on Tight', set: 'exp', rule: 'At most 1 card may be discarded per turn.', sponsorships: 2, press: ['D'], historic: { season: 1965, round: 1, track: 'Great Britain' }, effects: { maxDiscard: 1 } },
  { id: 'smile', name: 'Smile and Wave', set: 'exp', rule: 'In Press Corners you only gain a Sponsorship card if driving at or under the speed limit.', sponsorships: 0, press: ['C'], historic: { season: 1965, round: 2, track: 'USA' }, effects: { pressOnlyAtOrUnderLimit: true }, unconfirmed: 'The wiki says "lower than" the limit; read as at or under.' },
  { id: 'tunnel', name: 'Tunnel Vision', set: 'exp', rule: 'You may discard Stress cards in step 8.', sponsorships: 0, press: ['A', 'C'], historic: { season: 1965, round: 3, track: 'Spain' }, effects: { discardStress: true } },
  { id: 'cooker', name: 'The Pressure Cooker', set: 'exp', rule: 'One lap longer than usual; each time you complete a lap, remove a Heat card from the game (step 8, taking from the engine first, then the hand, the discard pile, the draw deck).', sponsorships: 1, press: ['B'], historic: { season: 1965, round: 4, track: 'Netherlands' }, effects: { lapsDelta: 1, pressureCooker: true } },
]

/** The events a player can draw: the base box, plus the expansion events when `exp` is on (off until the user owns those boxes). */
export const eventsFor = (exp = false): HeatEvent[] => HEAT_EVENTS.filter((e) => e.set === 'base' || exp)
