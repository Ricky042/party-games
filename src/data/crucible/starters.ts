// Every player's first ten cards. Instances are `<id>.<n>` (cr0-spark.1); a drafted card is unique and is its own id.
import { R } from './make'
import type { CrRecipe } from './types'

export const CR_STARTERS: CrRecipe[] = [
  R(0, 'spark', 'Ember Spark', ['core'], {}, [{ make: { ember: 1 } }]),
  R(0, 'drop', 'Tide Drop', ['core'], {}, [{ make: { tide: 1 } }]),
  R(0, 'sprig', 'Bloom Sprig', ['core'], {}, [{ make: { bloom: 1 } }]),
  R(0, 'copper', 'Copper Bit', ['core'], {}, [{ make: { gold: 1 } }]),
  R(0, 'ladle', 'Ladle', ['core'], {}, [{ make: { any: 1 } }]),
]
/** The starting deck: each starter id and how many. */
export const CR_START_DECK: Array<[string, number]> = [['cr0-spark', 2], ['cr0-drop', 2], ['cr0-sprig', 2], ['cr0-copper', 3], ['cr0-ladle', 1]]
