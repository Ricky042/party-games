// Cards and heroes that show another card's picture, by id, until they have their own: Blackest Night's Hawkman,
// Nightwing and Black Canary borrow the Rework's. A card's own picture always wins. Not written by
// tools/dc-art/make-webp.py, which rewrites artImages.ts.
import { ART_IMAGES } from './artImages'
import { wlPoolKey, wlbRemade } from '../../utils/dc/wolPatch'

const ALIASES: Record<string, string> = {
  bnHawkman: 'rwHawkman',
  bnNightwing: 'rwNightwing',
  bnBlackCanary: 'rwBlackCanary',
}

/** War of Light Balanced: the cards the overlay remade (a new name), cached per pool. */
let remade: { key: string; ids: Set<string> } | null = null
const remadeIds = (): Set<string> => {
  const key = wlPoolKey()
  if (!remade || remade.key !== key) remade = { key, ids: key === 'balanced' ? wlbRemade() : new Set() }
  return remade.ids
}
/** A remade card's own picture: wlCarol is wlbCarol, a remade hero wlhStarSapphire is wlbhStarSapphire. */
const balancedFile = (id: string): string | undefined => {
  if (wlPoolKey() !== 'balanced') return undefined
  if (id.startsWith('wlh')) return 'wlbh' + id.slice(3)
  if (id.startsWith('wl') && remadeIds().has(id)) return 'wlb' + id.slice(2)
  return undefined
}
/** The heroes the Balanced overlay remade (wolBalanced.json patch.heroes): the old Star Sapphire pictures never show there */
const REMADE_HEROES = new Set(['wlhPsychoPirate', 'wlhSinestro', 'wlhAtom', 'wlhAquaman', 'wlhHawkman', 'wlhBlackHand', 'wlhBlackRacer', 'wlhMera', 'wlhStarSapphire', 'wlhWonderWoman', 'wlhDeadEarth', 'wlhKyle'])

/** The picture file a card or hero shows (its own id, or the one it borrows), or undefined when it has none. In a
 *  Balanced room a remade card never shows the old picture: its new one, or the type drawing. */
export function artFile(id: string): string | undefined {
  const own = balancedFile(id)
  if (own && ART_IMAGES.has(own)) return own
  if (own && (REMADE_HEROES.has(id) || remadeIds().has(id))) return undefined
  if (ART_IMAGES.has(id)) return id
  const file = ALIASES[id]
  return file && ART_IMAGES.has(file) ? file : undefined
}
