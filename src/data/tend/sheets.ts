// Tend: the farm sheet and the cargo sheet. Transcribed from photos IMG_4264/4287/4286/4288/4289-4293 and rulebook
// pages 6-9 and 18-23. Costs, tracks and the grid are read from the sheet; the icon ids are best guesses (see
// items.ts): a slot matches a good by id, so a wrong icon here means a slot that takes the wrong good.
import type { TendCostArea, TendDieDef, TendDieKind, TendLineReward, TendTask } from '../../types/tendData'

const c = 'coin'
const coins = (n: number) => Array<string>(n).fill(c)

// ---------------------------------------------------------------- farm grid

export const FARM_ROWS = 12
export const FARM_COLS = 11

/** '#' is a square of the farm area, '.' is off the board. Read from IMG_4293 (107 squares). */
export const FARM_LAYOUT: string[] = [
  '#########..', // 0
  '#########..', // 1
  '##########.', // 2
  '##########.', // 3
  '##########.', // 4
  '#########..', // 5
  '###########', // 6
  '###########', // 7
  '..#########', // 8
  '..#########', // 9
  '....#####..', // 10
  '....#####..', // 11
]

/** Printed on a fresh sheet: fence squares along the top-left edge, and six tilled squares at the bottom. */
export const FARM_PRINTED_FENCES: Array<[number, number]> = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [2, 0], [3, 0]]
export const FARM_PRINTED_TILLED: Array<[number, number]> = [[10, 4], [10, 5], [10, 6], [11, 4], [11, 5], [11, 6]]

// ---------------------------------------------------------------- dice

const F = (label: '1' | '2' | '3' | 'X' | 'R', yields = false) => ({ label, yields })

// Faces with a white symbol give their good when a tick reaches them (growth phase or watering). Rulebook pp. 16, 20, 21.
export const TEND_DICE: Record<TendDieKind, TendDieDef> = {
  'crop-s': { kind: 'crop-s', size: 2, good: 'pineapple', animal: false, faces: [F('1'), F('2', true), F('3'), F('X', true)] },
  'crop-m': { kind: 'crop-m', size: 3, good: 'pink-lotus', animal: false, faces: [F('1'), F('2', true), F('X', true)] },
  'crop-l': { kind: 'crop-l', size: 4, good: 'orange-nest', animal: false, faces: [F('1'), F('2', true), F('X', true)] },
  'crop-t': { kind: 'crop-t', size: 2, good: 'blue-bird', animal: false, faces: [F('1'), F('2', true), F('3'), F('X', true)] },
  'animal-s': { kind: 'animal-s', size: 2, good: 'tiny-orange-sprout', animal: true, faces: [F('1'), F('2', true), F('3'), F('R', true)] },
  'animal-m': { kind: 'animal-m', size: 3, good: 'purple-flower', animal: true, faces: [F('1'), F('2', true), F('R', true)] },
  'animal-l': { kind: 'animal-l', size: 4, good: 'white-bucket', animal: true, faces: [F('1'), F('2', true), F('R', true)] },
}

// ---------------------------------------------------------------- tracks

export const CHOP_TRACK: string[] = ['coin', 'coin', 'wood', 'wood', 'wood', 'wood', 'exo-wood', 'exo-wood', 'bone', 'pink-jar']
/** 'geode' is a special good: roll the rolling dice on the Geode card. */
export const MINE_TRACK: string[] = ['coin', 'coin', 'blue-rock', 'blue-rock', 'orange-rock', 'orange-rock', 'purple-crystal', 'purple-crystal', 'geode', 'geode']

/** Neighbor reward tracks: crossing a box gives the good printed in it. */
export const LEFT_NEIGHBOR_TRACK: string[] = ['wood', 'purple-card', 'exo-wood', 'fossil', 'bone', 'red-card', 'heart', 'pink-jar']
export const RIGHT_NEIGHBOR_TRACK: string[] = ['blue-rock', 'red-card', 'orange-rock', 'purple-crystal', 'geode', 'purple-card', 'heart', 'rainbow-rock']

/** Groundskeeping: spend one of these to till or fence. Squares of soil (~) or fence segments (=) gained. */
export const GROUNDSKEEPING: Array<{ goods: string[]; fences: number; tills?: number }> = [
  { goods: ['coin'], fences: 1, tills: 1 }, // one coin: one ~ or one =
  { goods: ['blue-rock', 'wood'], fences: 3 },
  { goods: ['orange-rock'], fences: 4 },
  { goods: ['exo-wood', 'purple-crystal'], fences: 5 },
]

/** Fishing rods modify the catch area around the rolled square: offsets from the centre. */
export const ROD_AREAS: Record<'base' | 'rod-1' | 'rod-2', Array<[number, number]>> = {
  base: [[0, 0]],
  'rod-1': [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]], // a plus
  'rod-2': [[0, 0], [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]], // the 3x3
}

// ---------------------------------------------------------------- cost areas: farm sheet

const unlock = (u: string): TendLineReward => ({ unlock: u })

export const FARM_AREAS: TendCostArea[] = [
  { id: 'trellis', title: 'Trellis', sheet: 'farm', confidence: 'sure',
    lines: [1, 2, 3, 4].map(() => ({ slots: ['wood', 'wood', c], reward: unlock('trellis') })) },
  { id: 'animals-s', title: 'Small animals', sheet: 'farm', confidence: 'sure',
    lines: [1, 2, 3, 4].map(() => ({ slots: coins(2), reward: unlock('animal-s') })) },
  { id: 'animals-m', title: 'Medium animals', sheet: 'farm', confidence: 'sure',
    lines: [1, 2, 3].map(() => ({ slots: coins(3), reward: unlock('animal-m') })) },
  { id: 'animals-l', title: 'Large animal', sheet: 'farm', confidence: 'sure',
    lines: [{ slots: coins(4), reward: unlock('animal-l') }] },
  // Equipment upgrades: copper, red blueprint, 2 coins on one row, iron, purple blueprint, 2 coins on the other; a bracket joins them.
  ...(['tend', 'chop', 'mine'] as const).map((t): TendCostArea => ({
    id: `tools-${t}`, title: `Upgraded ${t === 'tend' ? 'tools' : t === 'chop' ? 'hatchet' : 'pick axe'}`, sheet: 'farm', confidence: 'check',
    lines: [{ slots: ['orange-rock', 'red-card', c, c, 'purple-crystal', 'purple-card', c, c], reward: unlock(`tools-${t}`) }],
  })),
  { id: 'rod-1', title: 'Upgraded rod', sheet: 'farm', confidence: 'check',
    lines: [{ slots: ['wood', c, c, c], reward: unlock('rod-1') }] },
  { id: 'rod-2', title: 'Upgraded rod 2', sheet: 'farm', confidence: 'check',
    lines: [{ slots: ['exo-wood', 'exo-wood', c, c], reward: unlock('rod-2') }] },
  { id: 'lure', title: 'Lures (choose 1)', sheet: 'farm', exclusive: true, confidence: 'check',
    lines: [
      { slots: [c, c, c, 'pink-jar'], reward: unlock('lure-a') },
      { slots: [c, c, c, 'rainbow-rock'], reward: unlock('lure-b') },
    ] },
  { id: 'bridge', title: 'Broken bridge', sheet: 'farm', confidence: 'sure',
    lines: [{ slots: ['wood', c, 'blue-rock', 'wood', c, 'orange-rock'], reward: unlock('river') }] },
  ...[1, 2, 3].map((n): TendCostArea => ({
    id: `energy-${n}`, title: `Energy bar ${n}`, sheet: 'farm', confidence: 'sure',
    lines: [{ slots: coins(3), reward: unlock(`energy-${n}`) }],
  })),
]

// ---------------------------------------------------------------- cost areas: cargo sheet

const goods = (...items: string[]): TendLineReward => ({ goods: items })
const medal = (item: string): TendLineReward => ({ medal: item })

type Group = 'woods' | 'mines' | 'fishing' | 'plants' | 'animals' | 'generalist'
function badge(id: string, title: string, points: number, group: Group, advanced: boolean, lines: Array<[string[], string]>): TendCostArea {
  return { id, title, sheet: 'cargo', badge: { points, group, advanced }, confidence: 'check',
    lines: lines.map(([slots, m]) => ({ slots, reward: medal(m) })) }
}

const OR = 'orange-badge'
const BR = 'blue-red-badge'
const RB = 'blue-ribbon-badge'
const PU = 'purple-badge'

export const CARGO_AREAS: TendCostArea[] = [
  // Special single-use projects (IMG_4287).
  { id: 'intern', title: 'Intern Program', sheet: 'cargo', confidence: 'sure', lines: [{ slots: coins(3), reward: { tasks: 'any' } }] },
  { id: 'explorer', title: 'Seasoned Explorer', sheet: 'cargo', confidence: 'check',
    lines: [{ slots: ['exo-wood', 'fossil', 'bone', 'pink-jar'], reward: { doubleBadge: true } }] },
  { id: 'buyback', title: 'Buyback Program', sheet: 'cargo', confidence: 'sure', lines: [{ slots: coins(3), reward: { wild: true } }] },
  { id: 'p-wood', title: 'Wood', sheet: 'cargo', confidence: 'sure', lines: [{ slots: coins(1), reward: goods('wood') }] },
  { id: 'p-exo-wood', title: 'Exo Wood', sheet: 'cargo', confidence: 'sure', lines: [{ slots: coins(3), reward: goods('exo-wood') }] },
  { id: 'p-red-blueprint', title: 'Red Blueprint', sheet: 'cargo', confidence: 'sure', lines: [{ slots: coins(3), reward: goods('red-card') }] },
  { id: 'p-copper', title: 'Copper', sheet: 'cargo', confidence: 'sure', lines: [{ slots: coins(1), reward: goods('orange-rock') }] },
  { id: 'p-iron', title: 'Iron', sheet: 'cargo', confidence: 'sure', lines: [{ slots: coins(3), reward: goods('purple-crystal') }] },
  { id: 'p-purple-blueprint', title: 'Purple Blueprint', sheet: 'cargo', confidence: 'sure', lines: [{ slots: coins(4), reward: goods('purple-card') }] },
  // Badge projects (IMG_4286). Line contents and medal kinds are read from a steep photo: compare with the sheet.
  badge('b-basic-woods', 'Basic Woods', 5, 'woods', false, [
    [['wood', 'wood', 'wood'], OR], [['wood', 'wood', 'fossil'], BR], [['wood', 'wood', 'fossil'], BR]]),
  badge('b-basic-mines', 'Basic Mines', 10, 'mines', false, [
    [['blue-rock', 'blue-rock', 'blue-rock'], OR], [['blue-rock', 'orange-rock', 'orange-rock'], OR], [['blue-rock', 'orange-rock', 'orange-rock'], OR]]),
  badge('b-basic-fishing', 'Basic Fishing', 5, 'fishing', false, [
    [['blue-sea-creature', 'blue-sea-creature', 'yellow-fish'], OR], [['blue-sea-creature', 'blue-sea-creature', 'red-mask-fish'], BR], [['blue-orb-creature', 'blue-orb-creature', 'pink-fish'], BR]]),
  badge('b-adv-woods', 'Adv. Woods', 5, 'woods', true, [
    [['exo-wood', 'exo-wood', 'exo-wood'], BR], [['exo-wood', 'exo-wood', 'bone'], RB], [['exo-wood', 'exo-wood', 'pink-jar'], PU]]),
  badge('b-adv-mines', 'Adv. Mines', 10, 'mines', true, [
    [['purple-crystal', 'purple-crystal', 'purple-crystal'], BR], [['purple-crystal', 'purple-crystal', 'orange-shell'], RB], [['purple-crystal', 'purple-crystal', 'blue-gem'], PU]]),
  badge('b-adv-fishing', 'Adv. Fishing', 10, 'fishing', true, [
    [['pink-axolotl', 'pink-axolotl', 'green-dragonfly'], RB], [['grey-green-creature', 'grey-green-creature', 'green-seahorse'], PU], [['pink-squid', 'pink-squid', 'green-seahorse'], PU]]),
  badge('b-plants', 'Plants', 15, 'plants', false, [
    [['pineapple', 'pineapple', 'pink-lotus'], BR], [['blue-bird', 'blue-bird', 'blue-bird'], RB], [['blue-bird', 'pink-lotus', 'orange-nest'], PU]]),
  badge('b-animals', 'Animals', 15, 'animals', false, [
    [['tiny-orange-sprout', 'tiny-orange-sprout', 'tiny-orange-sprout'], OR], [['purple-flower', 'purple-flower', 'purple-flower'], RB], [['tiny-orange-sprout', 'purple-flower', 'white-bucket'], PU]]),
  badge('b-generalist', 'Generalist', 20, 'generalist', false, [
    [['purple-flower', 'pink-lotus', 'blue-bird'], RB], [['fossil', 'orange-shell', 'bone'], RB], [['blue-sea-creature', 'blue-orb-creature', 'grey-green-creature'], RB]]),
]

export const TEND_AREAS: TendCostArea[] = [...FARM_AREAS, ...CARGO_AREAS]
export const TEND_AREA_BY_ID: Record<string, TendCostArea> = Object.fromEntries(TEND_AREAS.map((a) => [a.id, a]))

// ---------------------------------------------------------------- cargo manifest

/** The free task each manifest row earns when completely filled (top to bottom). */
export const MANIFEST_ROW_TASKS: TendTask[] = ['tend', 'fish', 'chop', 'mine', 'tend', 'fish', 'chop', 'mine']

export interface TendStall {
  cols: [number, number] // inclusive column range
  family: 'farm' | 'mining' | 'fish' | 'social' | 'badge'
  value: number // points per box of that family in this stall; every other box is worth 1
}

/** Printed under the manifest on this copy of the sheet: farm 0 | farm 2 | fish 0. Other print runs may differ. */
export const MANIFEST_STALLS: TendStall[] = [
  { cols: [0, 3], family: 'farm', value: 0 },
  { cols: [4, 7], family: 'farm', value: 2 },
  { cols: [8, 11], family: 'fish', value: 0 },
]

/** Rounds 1-5 are season 1, 6-9 season 2, 10-12 season 3. Season scoring is at the start of rounds 6 and 10 and the end. */
export const SEASON_OF_ROUND = (round: number): 1 | 2 | 3 => (round <= 5 ? 1 : round <= 9 ? 2 : 3)
