// The dungeon builder prototype (/#/dungeon-lab): what a dungeon is. A square grid of cells; each is solid rock or
// dug out, and a dug cell may hold one prop (a trap, a monster, treasure, decor). No rules yet: this is the stepping
// stone for Hoard Rush (docs/games/hoard-rush.md).

export const N = 7

export type PropId =
  | 'spikes' | 'pit' | 'flames'
  | 'goblin' | 'skeleton' | 'slime' | 'ogre' | 'spider'
  | 'chest' | 'mimic' | 'hoard' | 'crystals'
  | 'entrance' | 'portal' | 'fountain' | 'altar'
  | 'brazier' | 'barrels' | 'bones' | 'pillar' | 'banner' | 'mushrooms'

export type ShapeTool = 'dig' | 'wall' | 'erase'
export type Tool = ShapeTool | PropId

export interface Cell { dug: boolean; prop?: PropId; stamp: number }

export const PROP_NAMES: Record<PropId, string> = {
  spikes: 'Spike Floor', pit: 'Pit', flames: 'Flame Vent',
  goblin: 'Goblin', skeleton: 'Skeleton', slime: 'Slime', ogre: 'Ogre', spider: 'Spider',
  chest: 'Chest', mimic: 'Mimic', hoard: 'The Hoard', crystals: 'Crystals',
  entrance: 'Entrance', portal: 'Portal', fountain: 'Fountain', altar: 'Altar',
  brazier: 'Brazier', barrels: 'Barrels', bones: 'Bones', pillar: 'Pillar', banner: 'Banner', mushrooms: 'Mushrooms',
}

export const SHAPE_NAMES: Record<ShapeTool, string> = { dig: 'Dig', wall: 'Rock', erase: 'Clear' }

export const TRAY: { id: string; label: string; tools: Tool[] }[] = [
  { id: 'shape', label: 'Shape', tools: ['dig', 'wall', 'erase'] },
  { id: 'traps', label: 'Traps', tools: ['spikes', 'pit', 'flames'] },
  { id: 'monsters', label: 'Beasts', tools: ['goblin', 'skeleton', 'slime', 'ogre', 'spider'] },
  { id: 'treasure', label: 'Loot', tools: ['chest', 'mimic', 'hoard', 'crystals'] },
  { id: 'special', label: 'Magic', tools: ['entrance', 'portal', 'fountain', 'altar'] },
  { id: 'decor', label: 'Decor', tools: ['brazier', 'barrels', 'bones', 'pillar', 'banner', 'mushrooms'] },
]

export const toolName = (t: Tool): string => (t in SHAPE_NAMES ? SHAPE_NAMES[t as ShapeTool] : PROP_NAMES[t as PropId])

export const emptyGrid = (): Cell[] => Array.from({ length: N * N }, () => ({ dug: false, stamp: 0 }))
export const idx = (x: number, y: number) => y * N + x

/** Applies a tool to one cell. Returns the new grid, or null when nothing changes (so a drag doesn't flicker). */
export function applyTool(cells: Cell[], i: number, tool: Tool, stamp: number): Cell[] | null {
  const c = cells[i]
  let next: Cell
  if (tool === 'dig') { if (c.dug) return null; next = { dug: true, stamp } }
  else if (tool === 'wall') { if (!c.dug) return null; next = { dug: false, stamp } }
  else if (tool === 'erase') { if (!c.prop) return null; next = { dug: true, stamp } }
  else { if (c.dug && c.prop === tool) return null; next = { dug: true, prop: tool, stamp } }
  const out = cells.slice()
  out[i] = next
  return out
}

/** Turning the camera: where world cell (x, y) shows on screen at rotation r (quarter turns clockwise). */
export function worldToView(x: number, y: number, r: number): [number, number] {
  switch (((r % 4) + 4) % 4) {
    case 1: return [N - 1 - y, x]
    case 2: return [N - 1 - x, N - 1 - y]
    case 3: return [y, N - 1 - x]
    default: return [x, y]
  }
}

export function viewToWorld(vx: number, vy: number, r: number): [number, number] {
  switch (((r % 4) + 4) % 4) {
    case 1: return [vy, N - 1 - vx]
    case 2: return [N - 1 - vx, N - 1 - vy]
    case 3: return [N - 1 - vy, vx]
    default: return [vx, vy]
  }
}

/** A small seeded random (mulberry32), so a "Surprise me" dungeon can be replayed in a test. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Is every dug cell reachable from every other (four-way)? */
export function connected(cells: Cell[]): boolean {
  const dug = cells.map((c, i) => (c.dug ? i : -1)).filter(i => i >= 0)
  if (dug.length === 0) return true
  const seen = new Set([dug[0]])
  const stack = [dug[0]]
  while (stack.length) {
    const i = stack.pop()!
    const x = i % N, y = Math.floor(i / N)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue
      const j = idx(nx, ny)
      if (cells[j].dug && !seen.has(j)) { seen.add(j); stack.push(j) }
    }
  }
  return seen.size === dug.length
}

/** "Surprise me": a winding dungeon dug by a random walk from an entrance on the front edge, then dressed. */
export function generateDungeon(seed: number): Cell[] {
  const r = rng(seed)
  const cells = emptyGrid()
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)]
  let x = 1 + Math.floor(r() * (N - 2)), y = N - 1
  const start = idx(x, y)
  cells[start] = { dug: true, prop: 'entrance', stamp: 0 }
  const target = Math.floor(N * N * (0.45 + r() * 0.12))
  let dugCount = 1, guard = 0
  while (dugCount < target && guard++ < 4000) {
    const [dx, dy] = pick([[1, 0], [-1, 0], [0, -1], [0, -1], [0, 1]])
    const nx = x + dx, ny = y + dy
    if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue
    x = nx; y = ny
    const i = idx(x, y)
    if (!cells[i].dug) { cells[i] = { dug: true, stamp: 0 }; dugCount++ }
  }
  // the hoard goes in the dug cell farthest (Manhattan) from the entrance
  const sx = start % N, sy = Math.floor(start / N)
  const free = () => cells.map((c, i) => (c.dug && !c.prop ? i : -1)).filter(i => i >= 0)
  const far = free().sort((a, b) => (Math.abs(b % N - sx) + Math.abs(Math.floor(b / N) - sy)) - (Math.abs(a % N - sx) + Math.abs(Math.floor(a / N) - sy)))[0]
  if (far !== undefined) cells[far] = { dug: true, prop: 'hoard', stamp: 0 }
  const dress: PropId[] = ['spikes', 'pit', 'flames', 'goblin', 'skeleton', 'slime', 'ogre', 'spider', 'chest', 'mimic', 'crystals', 'portal', 'fountain', 'altar', 'brazier', 'barrels', 'bones', 'pillar', 'banner', 'mushrooms']
  const count = Math.floor(dugCount * 0.55)
  for (let k = 0; k < count; k++) {
    const f = free()
    if (!f.length) break
    cells[pick(f)] = { dug: true, prop: pick(dress), stamp: 0 }
  }
  return cells
}

/** The dungeon the lab opens on the first time: hand-laid so the first look is a good one. */
export function starterDungeon(): Cell[] {
  const map = [
    'R R R R R R R',
    'R brz . hrd . R R',
    'R . R spd R R R',
    'R gob . . cry . R',
    'R R R spk R . R',
    'R chs . . . slm R',
    'R R R ent R R R',
  ]
  const codes: Record<string, PropId> = { brz: 'brazier', hrd: 'hoard', spd: 'spider', gob: 'goblin', cry: 'crystals', spk: 'spikes', chs: 'chest', slm: 'slime', ent: 'entrance' }
  const cells = emptyGrid()
  map.forEach((row, y) => {
    row.split(' ').slice(0, N).forEach((t, x) => {
      if (t === 'R') return
      cells[idx(x, y)] = t === '.' ? { dug: true, stamp: 0 } : { dug: true, prop: codes[t], stamp: 0 }
    })
  })
  return cells
}
