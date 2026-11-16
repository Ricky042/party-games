import type { HelperSkin } from '../../helper/HelperLayer'
import { color, font } from './tokens'

/** The DC helper: Newsstand paper, Bangers headings, a gold go button; its dark ink for Justice League Dark comes from the tokens. */
export const DC_HELPER_SKIN: HelperSkin = {
  font: font.body, ring: color.gold, card: color.card, ink: color.ink, soft: color.muted, edge: color.ink,
  go: color.gold, goInk: color.ink, under: color.ink, foot: 84, head: 64, rest: 'top',
}
