// Cards and heroes that show another card's picture, by id: Blackest Night's (src/data/dcBnCards.ts) reuse the
// Rework's where the character is the same. Not written by tools/dc-art/make-webp.py, which rewrites artImages.ts.
import { ART_IMAGES } from './artImages'

const ALIASES: Record<string, string> = {
  bnBlackCanary: 'rwBlackCanary', bnNightwing: 'rwNightwing', bnMetamorpho: 'rwMetamorpho', bnKillerCroc: 'rwKillerCroc',
  bnMongul: 'rwMongul', bnBatarang: 'rwBatarang', hawkman: 'rwHawkman',
}

/** The picture file a card or hero shows (its own id, or the one it borrows), or undefined when it has none. */
export function artFile(id: string): string | undefined {
  const file = ALIASES[id] ?? id
  return ART_IMAGES.has(file) ? file : undefined
}
