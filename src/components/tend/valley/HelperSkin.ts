import type { HelperSkin } from '../../../helper/HelperLayer'
import { FAMILY, VR, VR_FONT } from './palette'

/** Tend's helper: a cream card with an ink edge and a green go button, ringed in gold. */
export const TEND_HELPER_SKIN: HelperSkin = {
  font: VR_FONT.display, ring: VR.gold, card: VR.cream, ink: VR.ink, soft: '#5C5670', edge: VR.ink,
  go: FAMILY.farm, goInk: VR.ink, under: VR.ink, foot: 76, head: 64, rest: 'top',
}
