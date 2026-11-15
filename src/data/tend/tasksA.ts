// Tend: task cards, batch A (starter deck and Season 1). Transcribed from photos of the physical copy.
// Starters: one entry per printed card (copies 1 each). 'check' = icon match or faint text to compare with the card.
import type { TendTaskCard } from '../../types/tendData'

export const TASK_CARDS_A: TendTaskCard[] = [
  // Starter deck (9)
  { id: 'starter-tending-1', name: 'Tending', deck: 'starter', advanced: false, top: ['tend'], copies: 1, confidence: 'sure' },
  { id: 'starter-tending-2', name: 'Tending', deck: 'starter', advanced: false, top: ['tend'], copies: 1, confidence: 'sure' },
  { id: 'starter-chopping-1', name: 'Chopping', deck: 'starter', advanced: false, top: ['chop'], copies: 1, confidence: 'sure' },
  { id: 'starter-chopping-2', name: 'Chopping', deck: 'starter', advanced: false, top: ['chop'], copies: 1, confidence: 'sure' },
  { id: 'starter-fishing-1', name: 'Fishing', deck: 'starter', advanced: false, top: ['fish'], copies: 1, confidence: 'sure' },
  { id: 'starter-fishing-2', name: 'Fishing', deck: 'starter', advanced: false, top: ['fish'], copies: 1, confidence: 'sure' },
  { id: 'starter-mining-1', name: 'Mining', deck: 'starter', advanced: false, top: ['mine'], copies: 1, confidence: 'sure' },
  { id: 'starter-mining-2', name: 'Mining', deck: 'starter', advanced: false, top: ['mine'], copies: 1, confidence: 'sure' },
  { id: 'starter-zenith-orders', name: 'Zenith Orders', deck: 'starter', advanced: false, top: [{ gain: { coins: 2 } }], copies: 1, confidence: 'sure' },

  // Season 1 (20)
  { id: 's1-farm-fisher', name: 'Farm Fisher', deck: 's1', advanced: true, top: ['tend', 'fish'], condition: { kind: 'trellises', atLeast: 1 }, bottom: { items: ['yellow-fish'] }, copies: 1, confidence: 'check' }, // reward fish icon match is a guess
  { id: 's1-grower', name: 'Grower', deck: 's1', advanced: true, top: ['tend', 'fish'], condition: { kind: 'cargoColumns', atLeast: 1 }, bottom: { coins: 3 }, copies: 1, confidence: 'sure' },
  { id: 's1-nature-collector', name: 'Nature Collector', deck: 's1', advanced: true, top: ['tend', 'chop'], condition: { kind: 'other', text: '1+ ANIMALS OWNED AND 2+ CHOPPING LEVELS' }, bottom: { items: ['blue-sea-creature', 'orange-rock'] }, copies: 1, confidence: 'check' }, // blue icon match is a guess
  { id: 's1-axe-miner', name: 'Axe Miner', deck: 's1', advanced: true, top: ['mine', 'chop'], condition: { kind: 'mineLevels', atLeast: 3 }, bottom: { items: ['wood', 'wood'] }, copies: 1, confidence: 'sure' },
  { id: 's1-gatherer', name: 'Gatherer', deck: 's1', advanced: true, top: ['mine', 'chop'], condition: { kind: 'cargoColumns', atLeast: 1 }, bottom: { coins: 3 }, copies: 1, confidence: 'sure' },
  { id: 's1-novice-collector', name: 'Novice Collector', deck: 's1', advanced: true, top: ['tend', 'mine', 'fish'], condition: { kind: 'cargoBoxes', atLeast: 8 }, bottom: { items: ['wood', 'exo-wood'] }, copies: 1, confidence: 'check' }, // faint print
  { id: 's1-social-butterfly', name: 'Social Butterfly', deck: 's1', advanced: true, top: ['tend', 'chop', 'fish'], condition: { kind: 'neighborRewards', atLeast: 2 }, bottom: { items: ['red-card'] }, copies: 1, confidence: 'check' }, // card icon: red vs purple band
  { id: 's1-energy-enthusiast', name: 'Energy Enthusiast', deck: 's1', advanced: true, top: [{ gain: { coins: 2 } }], condition: { kind: 'energyBars', atLeast: 1 }, bottom: { task: 'any' }, copies: 1, confidence: 'sure' },
  { id: 's1-skilled-fisher', name: 'Skilled Fisher', deck: 's1', advanced: true, top: ['chop', 'fish'], condition: { kind: 'rodUpgrade' }, bottom: { coins: 2 }, copies: 1, confidence: 'sure' },
  { id: 's1-novice-fisher', name: 'Novice Fisher', deck: 's1', advanced: false, top: ['chop', 'fish'], condition: { kind: 'rodUpgrade' }, bottom: { items: ['blue-rock'] }, copies: 1, confidence: 'check' }, // blue rock vs blue gem
  { id: 's1-novice-forager', name: 'Novice Forager', deck: 's1', advanced: false, top: ['tend', 'chop'], condition: { kind: 'chopLevels', atLeast: 2 }, bottom: { items: ['purple-flower'] }, copies: 1, confidence: 'check' }, // dark purple blob, unclear icon
  { id: 's1-river-dredger', name: 'River Dredger', deck: 's1', advanced: false, top: ['chop', 'fish'], condition: { kind: 'chopLevels', atLeast: 2 }, bottom: { items: ['rainbow-rock'] }, copies: 1, confidence: 'check' }, // red skull-like rock; rainbow-rock or pink-jar?
  { id: 's1-wood-scrapper', name: 'Wood Scrapper', deck: 's1', advanced: true, top: ['mine', 'chop'], condition: { kind: 'chopLevels', atLeast: 3 }, bottom: { items: ['blue-rock', 'orange-rock'] }, copies: 1, confidence: 'check' }, // blue rock vs blue gem
  { id: 's1-cave-fisher', name: 'Cave Fisher', deck: 's1', advanced: false, top: ['mine', 'fish'], condition: { kind: 'mineLevels', atLeast: 2 }, bottom: { items: ['purple-crystal'] }, copies: 1, confidence: 'check' }, // pink-purple crystal/coral, unclear
  { id: 's1-novice-miner', name: 'Novice Miner', deck: 's1', advanced: false, top: ['tend', 'mine'], condition: { kind: 'mineLevels', atLeast: 2 }, bottom: { anyOf: [['pineapple'], ['orange-nest']] }, copies: 1, confidence: 'check' }, // left icon (green leafy fruit) match is a guess
  { id: 's1-farm-clearer', name: 'Farm Clearer', deck: 's1', advanced: false, top: ['tend', 'chop'], condition: { kind: 'animals', atLeast: 1 }, bottom: { items: ['wood', 'wood'] }, copies: 1, confidence: 'sure' },
  { id: 's1-shiny-collector', name: 'Shiny Collector', deck: 's1', advanced: true, top: ['mine', 'fish'], condition: { kind: 'other', text: '2+ MINING LEVELS AND RIVER FISHING UNLOCKED' }, bottom: { items: ['orange-nest', 'wood'] }, copies: 1, confidence: 'check' }, // second reward icon: pink cylinder, wood or bone?
  { id: 's1-skilled-apprentice', name: 'Skilled Apprentice', deck: 's1', advanced: true, top: ['tend', 'mine', 'chop'], condition: { kind: 'other', text: '1+ UPGRADED EQUIPMENT' }, bottom: { items: ['purple-card'] }, copies: 1, confidence: 'sure' },
  { id: 's1-river-fisher', name: 'River Fisher', deck: 's1', advanced: false, top: ['mine', 'fish'], condition: { kind: 'other', text: 'RIVER FISHING UNLOCKED' }, bottom: { items: ['yellow-fish'] }, copies: 1, confidence: 'check' }, // fish icon match is a guess
  { id: 's1-farm-miner', name: 'Farm Miner', deck: 's1', advanced: false, top: ['tend', 'mine'], condition: { kind: 'other', text: '12+ TILLED SOIL' }, bottom: { items: ['rainbow-rock'] }, copies: 1, confidence: 'check' }, // red skull-like rock; rainbow-rock or pink-jar?
]
