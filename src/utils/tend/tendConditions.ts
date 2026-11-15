// Tend: the condition on the bottom half of a conditional task card. Cards carry either a structured condition or the
// printed text; this reads both and checks them against a plain set of numbers taken from a player's sheets.
import type { TendCondition, TendTaskCard } from '../../types/tendData'

/** Everything a task card can ask about. Built by sheetMetrics() in tendSheet.ts. */
export interface TendMetrics {
  chopLevels: number
  mineLevels: number
  animals: number // animal dice bought
  trellises: number
  tilled: number
  cargoColumns: number
  cargoRows: number
  cargoBoxes: number
  boxesFarm: number
  boxesMining: number
  boxesFish: number
  neighborRewards: number // boxes crossed on both neighbor tracks
  energyBars: number
  rod: boolean // either fishing rod upgrade
  lure: boolean
  river: boolean
  lake: boolean
  grotto: boolean
  upgradedEquipment: number // tools + hatchet + pick axe
  badges: number // badges earned (two completed lines)
  projects: number // special projects plus badge lines completed
  medals: { woods: number; mines: number; fishing: number; plants: number; animals: number; generalist: number }
  badgeGroups: { basicWoods: boolean; basicMines: boolean; advWoods: boolean; advMines: boolean; fishing: boolean; plants: boolean; animals: boolean }
}

export type TendPredicate = (m: TendMetrics) => boolean

const n = (s: string) => parseInt(s, 10)

type Atom = [RegExp, (g: RegExpMatchArray) => TendPredicate]

const ATOMS: Atom[] = [
  [/^(\d+)\+ CHOPPING LEVELS$/, (g) => (m) => m.chopLevels >= n(g[1])],
  [/^(\d+)\+ MINING LEVELS$/, (g) => (m) => m.mineLevels >= n(g[1])],
  [/^(\d+)\+ ANIMALS OWNED$/, (g) => (m) => m.animals >= n(g[1])],
  [/^(\d+)\+ TILLED SOIL$/, (g) => (m) => m.tilled >= n(g[1])],
  [/^(\d+)\+ BOXES COVERED WITH FARMING GOODS$/, (g) => (m) => m.boxesFarm >= n(g[1])],
  [/^(\d+)\+ BOXES COVERED WITH MINING GOODS$/, (g) => (m) => m.boxesMining >= n(g[1])],
  [/^(\d+)\+ BOXES COVERED WITH FISHING GOODS$/, (g) => (m) => m.boxesFish >= n(g[1])],
  [/^(\d+)\+ COMPLETED COLUMNS IN CARGO MANIFEST$/, (g) => (m) => m.cargoColumns >= n(g[1])],
  [/^(\d+)\+ COMPLETED ROWS IN CARGO MANIFEST$/, (g) => (m) => m.cargoRows >= n(g[1])],
  [/^(\d+)\+ BADGES UNLOCKED$/, (g) => (m) => m.badges >= n(g[1])],
  [/^(\d+)\+ PROJECTS COMPLETED$/, (g) => (m) => m.projects >= n(g[1])],
  [/^(\d+)\+ UPGRADED EQUIPMENT$/, (g) => (m) => m.upgradedEquipment >= n(g[1])],
  [/^RIVER FISHING UNLOCKED$/, () => (m) => m.river],
  [/^LAKE FISHING UNLOCKED$/, () => (m) => m.lake],
  [/^GROTTO FISHING UNLOCKED$/, () => (m) => m.grotto],
  [/^LAKE AND GROTTO FISHING UNLOCKED$/, () => (m) => m.lake && m.grotto],
  [/^EITHER FISHING ROD UPGRADE UNLOCKED$/, () => (m) => m.rod],
  [/^EITHER FISHING LURE UNLOCKED$/, () => (m) => m.lure],
  [/^(\d+)\+ FISHING, PLANT OR ANIMAL MEDALS$/, (g) => (m) => m.medals.fishing + m.medals.plants + m.medals.animals >= n(g[1])],
  [/^(\d+)\+ GENERALIST MEDAL$/, (g) => (m) => m.medals.generalist >= n(g[1])],
  [/^BASIC WOOD OR MINE BADGE UNLOCKED$/, () => (m) => m.badgeGroups.basicWoods || m.badgeGroups.basicMines],
  [/^ADVANCED WOOD OR MINE BADGE UNLOCKED$/, () => (m) => m.badgeGroups.advWoods || m.badgeGroups.advMines],
  [/^FISHING, PLANT OR ANIMAL BADGE UNLOCKED$/, () => (m) => m.badgeGroups.fishing || m.badgeGroups.plants || m.badgeGroups.animals],
]

function atom(text: string): TendPredicate | null {
  for (const [re, make] of ATOMS) {
    const g = text.match(re)
    if (g) return make(g)
  }
  return null
}

/** Parse the printed text ('1+ ANIMALS OWNED AND 2+ CHOPPING LEVELS'); null when some part is not understood. */
export function parseConditionText(raw: string): TendPredicate | null {
  const text = raw.trim().replace(/\s+/g, ' ').toUpperCase()
  const whole = atom(text)
  if (whole) return whole
  const ands = text.split(' AND ')
  const parts: TendPredicate[] = []
  for (const a of ands) {
    const direct = atom(a)
    if (direct) { parts.push(direct); continue }
    const ors = a.split(' OR ').map(atom)
    if (ors.length < 2 || ors.some((o) => o === null)) return null
    const list = ors as TendPredicate[]
    parts.push((m) => list.some((p) => p(m)))
  }
  if (parts.length === 0) return null
  return (m) => parts.every((p) => p(m))
}

export function conditionPredicate(cond: TendCondition): TendPredicate | null {
  switch (cond.kind) {
    case 'chopLevels': return (m) => m.chopLevels >= cond.atLeast
    case 'mineLevels': return (m) => m.mineLevels >= cond.atLeast
    case 'animals': return (m) => m.animals >= cond.atLeast
    case 'trellises': return (m) => m.trellises >= cond.atLeast
    case 'cargoColumns': return (m) => m.cargoColumns >= cond.atLeast
    case 'cargoBoxes': return (m) => m.cargoBoxes >= cond.atLeast
    case 'neighborRewards': return (m) => m.neighborRewards >= cond.atLeast
    case 'energyBars': return (m) => m.energyBars >= cond.atLeast
    case 'rodUpgrade': return (m) => m.rod
    case 'other': return parseConditionText(cond.text)
  }
}

/** Is the card's bottom half available? A basic card (no condition) has none, so false. Unreadable text counts as not met. */
export function conditionMet(card: TendTaskCard, m: TendMetrics): boolean {
  if (!card.condition) return false
  const p = conditionPredicate(card.condition)
  return p ? p(m) : false
}
