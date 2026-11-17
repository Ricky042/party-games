// Heat Weather module: one Weather token per race. Each has a CAR SETUP effect (applied once, at the start) and a SECTOR effect
// (only in a sector holding a Weather road token). The six tokens are the real ones (wiki, pasted 2026-11-17,
// docs/data/heat-events-weather-road.md). Ids are the order below; races store the id.
export type WeatherSetup = { kind: 'stress'; n: 1 | -1 } | { kind: 'engine'; n: 1 | -1 } | { kind: 'heatToDeck' } | { kind: 'heatToDiscard' }
export type WeatherSector = 'slip2' | 'noSlip' | 'cool1' | 'noCool'
export interface HeatWeatherToken { id: number; name: string; setup: WeatherSetup; sector: WeatherSector; /** one line for the screens */ text: string }

export const HEAT_WEATHER_CONFIRMED = true

export const HEAT_WEATHER: HeatWeatherToken[] = [
  { id: 0, name: 'Freezing Cold', setup: { kind: 'stress', n: -1 }, sector: 'cool1', text: 'One less Stress card in every deck. One more Cooldown in this sector.' },
  { id: 1, name: 'Heavy Rain', setup: { kind: 'stress', n: 1 }, sector: 'slip2', text: 'One more Stress card in every deck. Slipstream is 2 spaces longer in this sector.' },
  { id: 2, name: 'Rain', setup: { kind: 'heatToDeck' }, sector: 'cool1', text: '3 Heat from every engine are shuffled into the draw deck. One more Cooldown in this sector.' },
  { id: 3, name: 'Fog', setup: { kind: 'engine', n: 1 }, sector: 'noSlip', text: 'One more Heat in every engine. No slipstream from this sector.' },
  { id: 4, name: 'Cloudy', setup: { kind: 'stress', n: -1 }, sector: 'noCool', text: 'One less Stress card in every deck. No cooldown in this sector.' },
  { id: 5, name: 'Sunny', setup: { kind: 'heatToDiscard' }, sector: 'slip2', text: '3 Heat from every engine go into the discard pile. Slipstream is 2 spaces longer in this sector.' },
]
