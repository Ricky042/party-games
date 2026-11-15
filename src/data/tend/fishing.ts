// Tend: the five fishing / geode grids. Transcribed from photos of the user's physical copy.
// Rows = black-numbered labels down the left (black die 1..5); columns = white-numbered labels across the top (white die 1..5).
// Item ids come from items.ts; icon-to-id matches are best guesses, flagged 'check'.
import type { TendFishCard } from '../../types/tendData'

const n = null

export const FISH_CARDS: TendFishCard[] = [
  {
    id: 'pond',
    name: 'Pond Fishing',
    // Printed on the farm sheet; no unlock text (the Broken Bridge box beside it reads "Unlocks River Fishing.")
    unlock: '',
    grid: [
      ['blue-sea-creature', 'blue-sea-creature', 'wood', 'red-mask-fish', 'blue-sea-creature'],
      ['blue-sea-creature', 'red-mask-fish', n, n, 'blue-sea-creature'],
      ['blue-sea-creature', n, n, 'blue-sea-creature', 'blue-sea-creature'],
      [n, 'yellow-fish', 'blue-sea-creature', 'blue-sea-creature', 'yellow-fish'],
      ['yellow-fish', 'blue-sea-creature', n, 'yellow-fish', n],
    ],
    confidence: 'check', // blue coral = blue-sea-creature, flame-haired = red-mask-fish, orange goldfish = yellow-fish are guesses
  },
  {
    id: 'lake',
    name: 'Lake Fishing',
    unlock: 'Unlock in the woods.',
    grid: [
      ['pink-squid', n, 'bone', 'green-dragonfly', 'pink-squid'],
      ['white-duck-fish', 'white-duck-fish', 'white-duck-fish', n, 'white-duck-fish'],
      ['pink-squid', n, 'pink-squid', 'white-duck-fish', n],
      [n, 'white-duck-fish', 'white-duck-fish', 'white-duck-fish', 'white-duck-fish'],
      ['green-dragonfly', 'bone', 'white-duck-fish', n, 'green-dragonfly'],
    ],
    confidence: 'check', // flower-hat fish -> pink-squid and purple-crested bird fish -> white-duck-fish are guesses
  },
  {
    id: 'river',
    name: 'River Fishing',
    unlock: 'Unlock by bridge repair.',
    grid: [
      ['purple-sea-creature', 'exo-wood', 'pink-squid', 'purple-sea-creature', 'green-seahorse'],
      ['purple-sea-creature', 'purple-sea-creature', n, 'purple-sea-creature', n],
      ['pink-squid', 'purple-sea-creature', n, 'purple-sea-creature', 'pink-squid'],
      ['purple-sea-creature', n, 'purple-sea-creature', 'fossil', 'purple-sea-creature'],
      ['green-seahorse', n, 'pink-squid', n, 'green-seahorse'],
    ],
    confidence: 'check', // purple horned creature, pink curled creature, green fish with orange tail, brown spotted rock are guesses
  },
  {
    id: 'grotto',
    name: 'Grotto Fishing',
    unlock: 'Unlock in the mines.',
    grid: [
      ['blue-rock', 'pink-fish', n, 'blue-orb-creature', 'blue-rock'],
      ['blue-orb-creature', 'blue-orb-creature', 'blue-orb-creature', n, 'pink-fish'],
      [n, 'blue-orb-creature', n, 'blue-orb-creature', 'grey-green-creature'],
      ['blue-orb-creature', 'grey-green-creature', 'blue-orb-creature', 'blue-orb-creature', 'blue-orb-creature'],
      ['grey-green-creature', n, 'grey-green-creature', 'pink-fish', n],
    ],
    confidence: 'check', // dark geode-like rock -> blue-rock; pink shrimp, blue-white fish, green creature are guesses
  },
  {
    id: 'geode',
    name: 'Geode',
    unlock: 'Obtained from the mines.',
    grid: [
      ['orange-shell', 'bone', 'orange-shell', 'blue-gem', 'orange-shell'],
      ['orange-shell', 'bone', 'orange-shell', 'blue-gem', 'orange-shell'],
      ['bone', 'rainbow-rock', 'rainbow-rock', 'rainbow-rock', 'blue-gem'],
      ['bone', 'fossil', 'fossil', 'fossil', 'blue-gem'],
      ['fossil', 'bone', 'fossil', 'blue-gem', 'fossil'],
    ],
    confidence: 'check', // pale blue crystal could be blue-gem or purple-crystal; orange clam -> orange-shell
  },
]
