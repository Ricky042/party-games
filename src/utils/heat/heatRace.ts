// Heat: the track as this race plays it. With every module off it is the printed track; weather and road tokens (steps 11 on)
// add sector and corner effects to a copy, memoized so the screens and the bots can ask for it freely. Pure.
import type { HeatState } from '../../types/heat'
import type { HeatTrack } from '../../types/heatData'
import { HEAT_TRACKS } from '../../data/heat/tracks'

/** Which modules are fully built and playable. The lobby's Modes sheet lists only these, so main never shows a dead toggle. */
export const HEAT_MODULES_READY = { garageQuick: false, garageDraft: false, legends: false, weather: false, road: false, tournament: false, champ: false }

/** The ready flags the screens read. The play lab (`/#/heat-play?...&ready=all`) can show every module, to check its screens. */
export function readyModules(): typeof HEAT_MODULES_READY {
  if (typeof window !== 'undefined' && /\/heat-play/.test(window.location.hash) && /[?&]ready=all/.test(window.location.hash)) {
    return { garageQuick: true, garageDraft: true, legends: true, weather: true, road: true, tournament: true, champ: true }
  }
  return HEAT_MODULES_READY
}

/** The effective track of this race. */
export function trackOf(st: Pick<HeatState, 'settings'>): HeatTrack {
  return HEAT_TRACKS[st.settings.track]
}
