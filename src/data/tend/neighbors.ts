// Tend: the 36 neighbor cards, grouped by identical art. Transcribed from two photos (25 in a 5x5 grid, 11 loose).
// Counts: grid 25 + loose 11 = 36, matching the rulebook; no card is thought to appear in both photos.
// Icon-to-id matches for the blobs and the two rocks are guesses: see 'check'.
import type { TendNeighborCard } from '../../types/tendData'

export const NEIGHBOR_CARDS: TendNeighborCard[] = [
  // Blue footer: bonus 1
  { id: 'nb-blue-sea-creature-or-yellow-fish', items: ['blue-sea-creature', 'yellow-fish'], bonus: 1, copies: 6, confidence: 'sure' }, // blue coral creature OR yellow fish
  { id: 'nb-purple-sea-creature-or-yellow-fish', items: ['purple-sea-creature', 'yellow-fish'], bonus: 1, copies: 6, confidence: 'sure' }, // purple creature OR yellow fish
  { id: 'nb-pineapple', items: ['pineapple'], bonus: 1, copies: 6, confidence: 'sure' },
  { id: 'nb-orange-nest', items: ['orange-nest'], bonus: 1, copies: 6, confidence: 'check' }, // purple egg in a nest; nest id guessed
  // Pink footer: bonus 2
  { id: 'nb-red-mask-fish-or-pink-squid', items: ['red-mask-fish', 'pink-squid'], bonus: 2, copies: 4, confidence: 'check' }, // red-orange crested creature OR pink-white winged creature
  { id: 'nb-exo-wood', items: ['exo-wood'], bonus: 2, copies: 2, confidence: 'sure' }, // purple stump
  { id: 'nb-blue-bird-or-purple-flower', items: ['blue-bird', 'purple-flower'], bonus: 2, copies: 2, confidence: 'check' }, // blue-red leaf creature OR dark purple blob; blob id guessed
  { id: 'nb-pink-lotus-or-purple-flower', items: ['pink-lotus', 'purple-flower'], bonus: 2, copies: 2, confidence: 'check' }, // pink flower with green orb OR dark purple blob; both ids guessed
  { id: 'nb-rainbow-rock-or-fossil', items: ['rainbow-rock', 'fossil'], bonus: 2, copies: 2, confidence: 'check' }, // red-white mushroom-like rock OR red rock with holes; both ids guessed
]
