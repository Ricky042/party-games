// Heat Weather module: one Weather token per race. Each has a CAR SETUP effect (applied once, at the start) and a SECTOR effect
// (only in a sector holding a Weather road token). The real token table is not legible in the rulebook scan, so these six
// are PROVISIONAL, built from the four setup effects and four sector effects the rulebook lists. When the real table is
// known only this file changes; `HEAT_WEATHER_CONFIRMED` goes true. docs/games/heat-modules-plan.md
export type WeatherSetup = { kind: 'stress'; n: 1 | -1 } | { kind: 'engine'; n: 1 | -1 } | { kind: 'heatToDeck' } | { kind: 'heatToDiscard' }
export type WeatherSector = 'slip2' | 'noSlip' | 'cool1' | 'noCool'
export interface HeatWeatherToken { id: number; name: string; setup: WeatherSetup; sector: WeatherSector; /** one line for the screens */ text: string }

export const HEAT_WEATHER_CONFIRMED = false

export const HEAT_WEATHER: HeatWeatherToken[] = [
  { id: 0, name: 'Heavy Rain', setup: { kind: 'stress', n: 1 }, sector: 'noSlip', text: 'One more Stress card in every deck. No slipstream in wet sectors.' },
  { id: 1, name: 'Clear Sky', setup: { kind: 'stress', n: -1 }, sector: 'cool1', text: 'One less Stress card in every deck. One more Cooldown in clear sectors.' },
  { id: 2, name: 'Tailwind', setup: { kind: 'engine', n: 1 }, sector: 'slip2', text: 'One more Heat in every engine. Slipstream is 2 spaces longer in windy sectors.' },
  { id: 3, name: 'Heatwave', setup: { kind: 'engine', n: -1 }, sector: 'noCool', text: 'One less Heat in every engine. No cooldown in hot sectors.' },
  { id: 4, name: 'Fog', setup: { kind: 'heatToDeck' }, sector: 'slip2', text: '3 Heat from every engine go into the draw deck. Slipstream is 2 spaces longer in foggy sectors.' },
  { id: 5, name: 'Storm', setup: { kind: 'heatToDiscard' }, sector: 'noSlip', text: '3 Heat from every engine go into the discard pile. No slipstream in stormy sectors.' },
]
