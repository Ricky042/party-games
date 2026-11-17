// Heat: the track as this race plays it. With every module off it is the printed track; weather and road tokens (steps 11 on)
// add sector and corner effects to a copy, memoized so the screens and the bots can ask for it freely. Pure.
import type { HeatRace, HeatState } from '../../types/heat'
import { HEAT_WEATHER } from '../../data/heat/weather'
import { roadBag } from '../../data/heat/road'
import { spaceOf } from './heatTrack'
import type { HeatTrack } from '../../types/heatData'
import { HEAT_TRACKS } from '../../data/heat/tracks'

/** Which modules are fully built and playable. The lobby's Modes sheet lists only these, so main never shows a dead toggle. */
export const HEAT_MODULES_READY = { garageQuick: true, garageDraft: true, legends: false, weather: true, road: true, tournament: false, champ: false }

/** The ready flags the screens read. The play lab (`/#/heat-play?...&ready=all`) can show every module, to check its screens. */
export function readyModules(): typeof HEAT_MODULES_READY {
  if (typeof window !== 'undefined' && /\/heat-play/.test(window.location.hash) && /[?&]ready=all/.test(window.location.hash)) {
    return { garageQuick: true, garageDraft: true, legends: true, weather: true, road: true, tournament: true, champ: true }
  }
  return HEAT_MODULES_READY
}

const memo = new Map<string, HeatTrack>()

/** The effective track of this race: the printed track with the road tokens' limit changes and Overheat (memoized). */
export function trackOf(st: Pick<HeatState, 'settings'> & { race?: HeatRace }): HeatTrack {
  const base = HEAT_TRACKS[st.settings.track]
  const road = st.race?.road ?? []
  if (!road.some((k) => k === 0 || k === 1 || k === 2)) return base
  const key = `${base.id}|${road.join(',')}`
  let t = memo.get(key)
  if (!t) {
    t = { ...base, corners: base.corners.map((c, i) => (road[i] === 0 ? { ...c, limit: c.limit + 1 } : road[i] === 1 ? { ...c, limit: Math.max(0, c.limit - 1) } : road[i] === 2 ? { ...c, overheat: true } : c)) }
    memo.set(key, t)
  }
  return t
}

/** The sector a car at `dist` is in: the corner whose line it last passed (before the first corner of a lap, the last corner's sector). */
export function sectorIndex(t: HeatTrack, dist: number): number {
  const s = spaceOf(t, dist)
  let at = t.corners.length - 1
  t.corners.forEach((c, i) => { if (c.at <= s) at = i })
  return at
}

export interface SectorFx { slipAdd: number; noSlip: boolean; freeBoost: boolean; coolBonus: number; noCool: boolean }
const NO_FX: SectorFx = { slipAdd: 0, noSlip: false, freeBoost: false, coolBonus: 0, noCool: false }

/** What the road and weather do to a car at `dist` (read when it slipstreams, boosts, or opens its react step). */
export function sectorFx(st: Pick<HeatState, 'settings'> & { race?: HeatRace }, dist: number): SectorFx {
  const race = st.race
  if (!race) return NO_FX
  const i = sectorIndex(HEAT_TRACKS[st.settings.track], dist)
  const kind = race.road[i] ?? -1
  const fx = { ...NO_FX }
  if (kind === 3) fx.slipAdd += 1
  if (kind === 4) fx.freeBoost = true
  const wet = (kind === 5 && st.settings.modules.weather) || race.wsec === i
  const w = wet && race.weather >= 0 ? HEAT_WEATHER[race.weather] : null
  if (w) {
    if (w.sector === 'slip2') fx.slipAdd += 2
    else if (w.sector === 'noSlip') fx.noSlip = true
    else if (w.sector === 'cool1') fx.coolBonus += 1
    else fx.noCool = true
  }
  return fx
}

/** Draw this race's weather and road tokens (one per corner, from the bag of 12), for the modules that are on. Null when neither is. */
export function drawRace(st: Pick<HeatState, 'settings'>, rand: () => number): HeatRace | null {
  const m = st.settings.modules
  if (!m.weather && !m.road) return null
  const t = HEAT_TRACKS[st.settings.track]
  const bag = roadBag()
  for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]] }
  return {
    weather: m.weather ? Math.floor(rand() * HEAT_WEATHER.length) : -1,
    road: m.road ? t.corners.map((_, i) => bag[i]) : [],
    wsec: m.weather && !m.road ? Math.floor(rand() * t.corners.length) : -1,
  }
}
