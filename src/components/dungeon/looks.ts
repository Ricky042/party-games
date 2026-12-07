// The dungeon builder's looks: five worlds the same dungeon can be dressed in. Each sets the stone, the light and
// the air (the particles drifting over the board). The game has its own world, apart from Home's lamps.

export type Particle = 'embers' | 'motes' | 'fireflies' | 'ash' | 'snow'
export type TopDecor = 'none' | 'crystal' | 'moss' | 'lava' | 'snow'

export interface Look {
  id: string
  name: string
  blurb: string
  /** the void behind the island: centre glow, then the edge */
  bg: [string, string]
  /** rock: top face, top-face rim highlight, the two outward cliff faces (lit left, shaded right) */
  rockTop: string; rockRim: string; cliffL: string; cliffR: string
  /** carved walls facing a room: brick colours for the lit and shaded faces, and the mortar */
  wallL: string; wallR: string; mortar: string
  /** floor flagstones: two stone tones and the seam */
  floorA: string; floorB: string; seam: string
  /** the earth slab under the island */
  slabL: string; slabR: string; roots: string
  /** the colour every light gives off, and the crystals' and accents' colour */
  light: string; accent: string
  /** the outline around every block */
  ink: string
  particle: Particle
  topDecor: TopDecor
  /** the swatch in the picker */
  swatch: [string, string]
  /** UI chrome tint for this look */
  ui: string
}

export const LOOKS: Look[] = [
  {
    id: 'keep', name: 'Torchlit Keep', blurb: 'Smoky stone halls under a castle.',
    bg: ['#3b2416', '#0a0605'],
    rockTop: '#5e4d42', rockRim: '#7d6a5c', cliffL: '#4a3b31', cliffR: '#33281f',
    wallL: '#8b6f58', wallR: '#634e3e', mortar: '#3a2c22',
    floorA: '#8f7d68', floorB: '#7f6d5a', seam: '#4b3d31',
    slabL: '#4b3527', slabR: '#33231a', roots: '#2a1c13',
    light: '#ffb35c', accent: '#ffcf6b', ink: '#1c130d',
    particle: 'embers', topDecor: 'none', swatch: ['#ffb35c', '#5e4d42'], ui: '#ffb35c',
  },
  {
    id: 'crystal', name: 'Crystal Caverns', blurb: 'Violet rock threaded with crystal.',
    bg: ['#272059', '#05040f'],
    rockTop: '#3e3970', rockRim: '#5a54a0', cliffL: '#2e2a58', cliffR: '#201d40',
    wallL: '#54509a', wallR: '#3a3672', mortar: '#1e1a3d',
    floorA: '#5d5b98', floorB: '#4f4c86', seam: '#2a2752',
    slabL: '#2b2650', slabR: '#1b1735', roots: '#151230',
    light: '#6ff0ff', accent: '#8ef7ff', ink: '#0c0a20',
    particle: 'motes', topDecor: 'crystal', swatch: ['#6ff0ff', '#3e3970'], ui: '#7ff2ff',
  },
  {
    id: 'ruins', name: 'Overgrown Ruins', blurb: 'A temple the forest took back.',
    bg: ['#264632', '#07120b'],
    rockTop: '#6c7a58', rockRim: '#8aa06a', cliffL: '#56604a', cliffR: '#3c4434',
    wallL: '#9a957c', wallR: '#706c59', mortar: '#3e3c30',
    floorA: '#a39d84', floorB: '#918b72', seam: '#5a5644',
    slabL: '#4d3d2a', slabR: '#33281b', roots: '#2b3a1c',
    light: '#ffe9a0', accent: '#b6f06a', ink: '#151a10',
    particle: 'fireflies', topDecor: 'moss', swatch: ['#b6f06a', '#6c7a58'], ui: '#c7f27c',
  },
  {
    id: 'forge', name: 'Molten Forge', blurb: 'Black basalt over a river of fire.',
    bg: ['#5e1c0a', '#0c0403'],
    rockTop: '#4c3f3b', rockRim: '#6e5a52', cliffL: '#3b2f2c', cliffR: '#2a211f',
    wallL: '#655149', wallR: '#463832', mortar: '#1c1412',
    floorA: '#75625a', floorB: '#66554e', seam: '#2a1c18',
    slabL: '#2a1a16', slabR: '#1a0f0c', roots: '#ff5a1f',
    light: '#ff7a2a', accent: '#ff9a3c', ink: '#0a0606',
    particle: 'ash', topDecor: 'lava', swatch: ['#ff6a24', '#2f2828'], ui: '#ff8a3a',
  },
  {
    id: 'frost', name: 'Frozen Crypt', blurb: 'A tomb locked in ice.',
    bg: ['#22406a', '#050b16'],
    rockTop: '#e8f3ff', rockRim: '#ffffff', cliffL: '#7d9ab8', cliffR: '#5a7796',
    wallL: '#93b5d0', wallR: '#6d8fab', mortar: '#3d5670',
    floorA: '#9dbbd3', floorB: '#8cadc8', seam: '#557591',
    slabL: '#4f6c8a', slabR: '#36506a', roots: '#a8e4ff',
    light: '#9fe6ff', accent: '#c8f3ff', ink: '#13233a',
    particle: 'snow', topDecor: 'snow', swatch: ['#c8f3ff', '#5a7796'], ui: '#b8eeff',
  },
]

export const lookById = (id: string): Look => LOOKS.find(l => l.id === id) ?? LOOKS[0]

/** Mixes a hex colour toward another (t = 0 keeps a, 1 gives b). */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string) => {
    const x = h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h
    return [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16))
  }
  const [r1, g1, b1] = p(a), [r2, g2, b2] = p(b)
  const c = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0')
  return `#${c(r1, r2)}${c(g1, g2)}${c(b1, b2)}`
}
