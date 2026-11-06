// Cards and heroes that show another card's picture, by id, until they have their own: Blackest Night's Hawkman,
// Nightwing and Black Canary borrow the Rework's. A card's own picture always wins. Not written by
// tools/dc-art/make-webp.py, which rewrites artImages.ts.
import { ART_IMAGES } from './artImages'

const ALIASES: Record<string, string> = {
  bnHawkman: 'rwHawkman',
  bnNightwing: 'rwNightwing',
  bnBlackCanary: 'rwBlackCanary',
}

/** The picture file a card or hero shows (its own id, or the one it borrows), or undefined when it has none. */
export function artFile(id: string): string | undefined {
  if (ART_IMAGES.has(id)) return id
  const file = ALIASES[id]
  return file && ART_IMAGES.has(file) ? file : undefined
}
