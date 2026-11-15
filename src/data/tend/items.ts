// Tend: the Corporate Commissary board. Transcribed from a photo of the user's physical copy.
// One item per printed icon; every icon in a row shares the row's coins and manifest shape.
import type { TendFamily, TendItem } from '../../types/tendData'

const S1 = [[1]]
const S2 = [[1, 1]]
const S3 = [[1, 1, 1]]
const L3 = [[1, 0], [1, 1]]
const U5 = [[1, 0, 1], [1, 1, 1]]
const T4 = [[0, 1, 0], [1, 1, 1]]
const Q4 = [[1, 1], [1, 1]]

export interface TendRow {
  family: TendFamily | 'wood'
  coins: number
  shape: number[][] | null
  itemIds: string[]
}

const U = 'icon unclear'

export const TEND_ITEMS: TendItem[] = [
  // Farm
  { id: 'tiny-orange-sprout', name: 'Tiny orange sprout', family: 'farm', coins: 1, shape: S1, note: `${U}: very small` },
  { id: 'pineapple', name: 'Pineapple-like fruit', family: 'farm', coins: 2, shape: S1, note: 'icon unclear: yellow fruit with green leaves' },
  { id: 'purple-flower', name: 'Purple flower', family: 'farm', coins: 2, shape: L3 },
  { id: 'blue-bird', name: 'Blue bird', family: 'farm', coins: 2, shape: L3, note: 'icon unclear: small blue and red creature' },
  { id: 'pink-lotus', name: 'Pink lotus flower', family: 'farm', coins: 3, shape: S3 },
  { id: 'orange-nest', name: 'Orange nest with flower', family: 'farm', coins: 4, shape: U5, note: U },
  { id: 'white-bucket', name: 'White bucket', family: 'farm', coins: 4, shape: U5, note: 'icon unclear: white container, maybe a milk churn' },
  // Mining
  { id: 'blue-rock', name: 'Blue rock', family: 'mining', coins: 1, shape: S1 },
  { id: 'orange-rock', name: 'Orange rock', family: 'mining', coins: 1, shape: S1 },
  { id: 'purple-crystal', name: 'Purple crystal', family: 'mining', coins: 1, shape: S1 },
  { id: 'fossil', name: 'Fossil', family: 'mining', coins: 2, shape: S2, note: 'icon unclear: brown spotted rock' },
  { id: 'bone', name: 'Bone', family: 'mining', coins: 2, shape: S3 },
  { id: 'orange-shell', name: 'Orange shell', family: 'mining', coins: 2, shape: S3, note: 'icon unclear: orange shell or fossil' },
  { id: 'blue-gem', name: 'Blue gem', family: 'mining', coins: 3, shape: T4 },
  { id: 'rainbow-rock', name: 'Rainbow rock', family: 'mining', coins: 4, shape: Q4, note: U },
  { id: 'pink-jar', name: 'Pink jar', family: 'mining', coins: 4, shape: Q4, note: U },
  // Fish
  { id: 'blue-sea-creature', name: 'Blue sea creature', family: 'fish', coins: 1, shape: S1, note: U },
  { id: 'purple-sea-creature', name: 'Purple sea creature', family: 'fish', coins: 1, shape: S1, note: U },
  { id: 'yellow-fish', name: 'Yellow fish', family: 'fish', coins: 2, shape: S2, note: U },
  { id: 'pink-fish', name: 'Pink fish', family: 'fish', coins: 2, shape: S2, note: U },
  { id: 'white-duck-fish', name: 'White and orange bird-like fish', family: 'fish', coins: 2, shape: S2, note: U },
  { id: 'blue-orb-creature', name: 'Blue orb creature', family: 'fish', coins: 2, shape: S2, note: U },
  { id: 'red-mask-fish', name: 'Red-orange masked fish', family: 'fish', coins: 3, shape: S3, note: U },
  { id: 'green-seahorse', name: 'Green sea serpent', family: 'fish', coins: 3, shape: S3, note: U },
  { id: 'pink-squid', name: 'Pink and white creature', family: 'fish', coins: 3, shape: S3, note: U },
  { id: 'grey-green-creature', name: 'Grey-green creature', family: 'fish', coins: 3, shape: S3, note: U },
  { id: 'green-dragonfly', name: 'Green dragonfly-like creature', family: 'fish', coins: 4, shape: Q4, note: U },
  { id: 'pink-axolotl', name: 'Pink axolotl', family: 'fish', coins: 4, shape: Q4, note: U },
  // Social
  { id: 'red-card', name: 'Red-white card', family: 'social', coins: 1, shape: S1, note: 'icon unclear: card with red band' },
  { id: 'purple-card', name: 'Purple-white card', family: 'social', coins: 2, shape: S2, note: 'icon unclear: card with purple band' },
  { id: 'heart', name: 'Red heart', family: 'social', coins: 0, shape: Q4, note: 'value printed as a dash' },
  // Wood
  { id: 'wood', name: 'Log', family: 'wood', coins: 1, shape: null },
  { id: 'exo-wood', name: 'Stump', family: 'wood', coins: 2, shape: null },
  // Badge
  { id: 'orange-badge', name: 'Orange-red medal', family: 'badge', coins: 3, shape: S2, note: U },
  { id: 'blue-red-badge', name: 'Blue and red medal', family: 'badge', coins: 3, shape: S3, note: U },
  { id: 'blue-ribbon-badge', name: 'Blue ribbon medal', family: 'badge', coins: 5, shape: T4, note: 'value printed as 3 coins over 2 coins' },
  { id: 'purple-badge', name: 'Purple medal', family: 'badge', coins: 6, shape: U5, note: 'value printed as 3 coins over 3 coins' },
]

export const TEND_ITEM_BY_ID: Record<string, TendItem> = Object.fromEntries(TEND_ITEMS.map((i) => [i.id, i]))

/** Commissary rows in board order: left column top to bottom, then right column. */
export const TEND_ROWS: TendRow[] = [
  { family: 'farm', coins: 1, shape: S1, itemIds: ['tiny-orange-sprout'] },
  { family: 'farm', coins: 2, shape: S1, itemIds: ['pineapple'] },
  { family: 'farm', coins: 2, shape: L3, itemIds: ['purple-flower', 'blue-bird'] },
  { family: 'farm', coins: 3, shape: S3, itemIds: ['pink-lotus'] },
  { family: 'farm', coins: 4, shape: U5, itemIds: ['orange-nest', 'white-bucket'] },
  { family: 'mining', coins: 1, shape: S1, itemIds: ['blue-rock', 'orange-rock', 'purple-crystal'] },
  { family: 'mining', coins: 2, shape: S2, itemIds: ['fossil'] },
  { family: 'mining', coins: 2, shape: S3, itemIds: ['bone', 'orange-shell'] },
  { family: 'mining', coins: 3, shape: T4, itemIds: ['blue-gem'] },
  { family: 'mining', coins: 4, shape: Q4, itemIds: ['rainbow-rock', 'pink-jar'] },
  { family: 'fish', coins: 1, shape: S1, itemIds: ['blue-sea-creature', 'purple-sea-creature'] },
  { family: 'fish', coins: 2, shape: S2, itemIds: ['yellow-fish', 'pink-fish', 'white-duck-fish', 'blue-orb-creature'] },
  { family: 'fish', coins: 3, shape: S3, itemIds: ['red-mask-fish', 'green-seahorse', 'pink-squid', 'grey-green-creature'] },
  { family: 'fish', coins: 4, shape: Q4, itemIds: ['green-dragonfly', 'pink-axolotl'] },
  { family: 'social', coins: 1, shape: S1, itemIds: ['red-card'] },
  { family: 'social', coins: 2, shape: S2, itemIds: ['purple-card'] },
  { family: 'social', coins: 0, shape: Q4, itemIds: ['heart'
] },
  { family: 'wood', coins: 1, shape: null, itemIds: ['wood'] },
  { family: 'wood', coins: 2, shape: null, itemIds: ['exo-wood'] },
  { family: 'badge', coins: 3, shape: S2, itemIds: ['orange-badge'] },
  { family: 'badge', coins: 3, shape: S3, itemIds: ['blue-red-badge'] },
  { family: 'badge', coins: 5, shape: T4, itemIds: ['blue-ribbon-badge'] },
  { family: 'badge', coins: 6, shape: U5, itemIds: ['purple-badge'] },
]
