// The base set's cards described for the bots, in War of Light's effect words (WlOp). The base set's effects are engine
// code (base.ts), so the Expert's play-order search and its buy features had nothing to read on a base card: this gives
// them what each card roughly does. Only the bots read it; the engine never does.
//   · A card that looks at a hidden card (Power Ring, Nth Metal, Two-Face, X-Ray Vision, Sinestro) carries a 'surveil' or
//     'eachFoe' word, so the search treats it as one that shows something and never looks ahead through it.
//   · A card whose Power depends on the turn (High-Tech Hero, Mera, Swamp Thing, Clayface, Parallax…) is in TRICKY: its
//     Power here is a rough average, and the search plays it out on the real engine to find where it goes in the turn.
import type { WlOp } from '../../../data/dcWolCards'
import type { DcCard } from '../../../types/dc'

const p = (n: number): WlOp => ({ k: 'power', n })
const draw = (n: number): WlOp => ({ k: 'draw', n })
const peek: WlOp = { k: 'surveil', n: 1 }

export const BASE_OPS: Record<string, WlOp[]> = {
  // starters and the stacks
  punch: [p(1)], kick: [p(2)], vulnerability: [], weakness: [],
  // Heroes
  blueBeetle: [p(3)], catwoman: [p(2)],
  darkKnight: [p(2), { k: 'gain', costMax: 99, type: 'equipment' }],
  emeraldKnight: [{ k: 'play', from: 'pile', n: 1, after: 'return' }],
  fastestManAlive: [draw(2)], greenArrow: [p(2)],
  highTechHero: [p(2)],
  jonnJonnz: [p(2.5)],
  kidFlash: [draw(1)],
  kingOfAtlantis: [{ k: 'destroy', from: 'pile', n: 1, may: true, then: [p(2)] }, p(1)],
  manOfSteel: [p(3), { k: 'take', from: 'pile', n: 1, to: 'hand', type: 'superPower' }],
  mera: [p(3)],
  princessDianaOfThemyscira: [{ k: 'gain', costMax: 7, type: 'villain' }],
  robin: [p(1), { k: 'take', from: 'pile', n: 1, to: 'hand', type: 'equipment' }],
  supergirl: [p(2)],
  swampThing: [p(3.5)],
  zatannaZatara: [p(1.4)],
  // Villains
  bane: [p(2), { k: 'attack', foe: [{ k: 'topdeckHand' }] }],
  bizarro: [p(3)],
  cheetah: [{ k: 'gain', costMax: 4 }],
  clayface: [p(2)],
  doomsday: [p(4)], gorillaGrodd: [p(3)],
  harleyQuinn: [p(1), { k: 'attack', foe: [{ k: 'topdeckStarter' }] }],
  lobo: [p(3), { k: 'destroy', from: 'both', n: 2, may: true }],
  penguin: [draw(2), { k: 'discard', n: 2 }],
  poisonIvy: [p(1), { k: 'attack', foe: [{ k: 'mill', n: 1 }, { k: 'weakness' }] }],
  riddler: [p(1)],
  scarecrow: [p(2), { k: 'attack', foe: [{ k: 'weakness' }] }],
  solomonGrundy: [p(3)],
  starro: [{ k: 'attack', foe: [{ k: 'playTop' }] }],
  suicideSquad: [p(2)],
  twoFace: [p(1), peek],
  // Super Powers
  bulletproof: [p(2)], heatVision: [p(3), { k: 'destroy', from: 'both', n: 1, may: true }],
  superSpeed: [draw(1)], superStrength: [p(5)],
  xRayVision: [{ k: 'eachFoe', foe: [{ k: 'playTop' }] }],
  // Equipment
  aquamansTrident: [p(2)],
  batmobile: [p(1)],
  batSignal: [p(1), { k: 'take', from: 'pile', n: 1, to: 'hand', type: 'hero' }],
  capeAndCowl: [p(2)], greenArrowsBow: [p(2), { k: 'svDiscount', n: 2 }], lassoOfTruth: [p(1)],
  nthMetal: [p(1), peek],
  powerRing: [peek, p(2.6)],
  utilityBelt: [p(2)],
  // Locations (they stay in play; their draws come later in the turn)
  arkhamAsylum: [], batcave: [], fortressOfSolitude: [], titansTower: [], watchtower: [],
  // Super-Villains
  rasAlGhul: [p(3)],
  antiMonitor: [p(2)],
  atrocitus: [p(2), { k: 'destroy', from: 'pile', n: 2, may: true }],
  blackManta: [p(3), draw(1)],
  brainiac: [{ k: 'eachFoe', foe: [{ k: 'playTop' }] }],
  captainCold: [p(3)],
  darkseid: [p(3), { k: 'destroy', from: 'hand', n: 2, may: true, exact: true, then: [p(2)] }],
  deathstroke: [p(3)],
  joker: [p(2), { k: 'eachFoe', foe: [{ k: 'discardRandom', n: 1 }] }],
  lexLuthor: [draw(3)],
  parallax: [p(5)],
  sinestro: [peek, p(1.5)],
}

/** Cards whose effect depends on the rest of the turn: the search plays them out on the engine rather than trusting the
 *  average above. */
export const BASE_TRICKY: ReadonlySet<string> = new Set([
  'highTechHero', 'mera', 'swampThing', 'clayface', 'parallax', 'jonnJonnz', 'supergirl', 'zatannaZatara', 'riddler',
  'emeraldKnight', 'darkKnight', 'kingOfAtlantis', 'manOfSteel', 'robin', 'batSignal', 'darkseid', 'deathstroke',
  'captainCold', 'lobo', 'heatVision', 'atrocitus', 'antiMonitor', 'cheetah', 'princessDianaOfThemyscira', 'suicideSquad',
])

/** What a base card is about, for the buy features: the keywords it carries. */
export function baseTags(c: DcCard): Set<string> {
  const t = new Set<string>()
  const ops = BASE_OPS[c.id] ?? []
  const s = JSON.stringify(ops)
  if (s.includes('"k":"destroy"')) t.add('destroy')
  if (s.includes('"k":"draw"')) t.add('draw')
  if (c.attack) t.add('attack')
  if (c.defense) t.add('defense')
  if (s.includes('"k":"gain"') || s.includes('"k":"take"')) t.add('fetch')
  return t
}

/** What each card is fed by in a deck: a type or a card id it pays for (Batcave by Equipment, Swamp Thing by Locations,
 *  Suicide Squad by more Suicide Squads, Bizarro by Weaknesses…). */
export const BASE_FEEDS: Record<string, readonly string[]> = {
  batcave: ['equipment'], fortressOfSolitude: ['superPower'], arkhamAsylum: ['villain'], watchtower: ['hero'],
  titansTower: ['cost23'], swampThing: ['location'], highTechHero: ['superPower', 'equipment'],
  robin: ['equipment'], utilityBelt: ['equipment'], manOfSteel: ['superPower'], batSignal: ['hero'], greenArrow: ['hero'],
  suicideSquad: ['suicideSquad'], bizarro: ['weakness'], darkKnight: ['equipment', 'catwoman'], catwoman: ['darkKnight'],
  clayface: ['bigPower'], emeraldKnight: [],
}

/** The marks a card carries that BASE_FEEDS lists: its type, its id, cost 2 or 3, a big Power card. */
export function baseMarks(c: DcCard): Set<string> {
  const m = new Set<string>([c.type, c.id])
  if (c.cost === 2 || c.cost === 3) m.add('cost23')
  const pw = (BASE_OPS[c.id] ?? []).reduce((n, o) => n + (o.k === 'power' ? o.n ?? 0 : 0), 0)
  if (pw >= 3) m.add('bigPower')
  return m
}
/** a card that feeds the other, either way round */
export function baseLinked(a: DcCard, b: DcCard): boolean {
  const fa = BASE_FEEDS[a.id], fb = BASE_FEEDS[b.id]
  if (fa && fa.some(k => baseMarks(b).has(k))) return true
  if (fb && fb.some(k => baseMarks(a).has(k))) return true
  return false
}

/** What each base Super Hero rewards in a card. */
export function baseHeroFit(hero: string, c: DcCard, owned: readonly DcCard[]): boolean {
  switch (hero) {
    case 'batman': return c.type === 'equipment'
    case 'superman': return c.type === 'superPower' && !owned.some(q => q.id === c.id)
    case 'wonderWoman': return c.type === 'villain'
    case 'cyborg': return c.type === 'superPower' || c.type === 'equipment'
    case 'aquaman': return c.cost <= 5
    case 'flash': return JSON.stringify(BASE_OPS[c.id] ?? []).includes('"k":"draw"')
    case 'greenLantern': return c.cost >= 1 && !owned.some(q => q.id === c.id)
    default: return false
  }
}
export const BASE_HEROES = ['flash', 'superman', 'batman', 'wonderWoman', 'greenLantern', 'aquaman', 'cyborg'] as const

/** End-of-game VP cards and what they count: Green Arrow (4 other Heroes), Utility Belt (4 other Equipment), Suicide
 *  Squad (each Squad), Bizarro (each Weakness). */
export const BASE_VPSET: Record<string, string> = { greenArrow: 'hero', utilityBelt: 'equipment', suicideSquad: 'suicideSquad', bizarro: 'weakness' }
