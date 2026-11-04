// The Rework set: the user's own redesign of the DC Deck-Building Game (build spec "DC Deck-Building Rework",
// 2026-11-04; docs/games/dc-rework.md). Every card's effect is data (RwFx, src/types/dc.ts), run by
// src/utils/dc/rework.ts; the printed text beside it is written by hand to say the same. The 17 cards the spec
// designed are marked "spec"; the rest were designed to its guardrails (section 12).
//
// Ids all start with `rw` so none repeats a base-set or Justice League Dark id (one lookup, dcCard, serves every set).
// Punch, Vulnerability, Kick and Weakness are the base set's own cards (same numbers): see RW_STACK_FX.
import type { DcCard, DcCardType, RwFx, RwInfo, RwRarity, RwSource, RwSubtype } from '../types/dc'

// ── Shorthand for effects ───────────────────────────────────────────────────────────────────────────────────────
const pw = (n: number): RwFx => ({ op: 'power', n })
const dr = (n: number): RwFx => ({ op: 'draw', n })
const rally = (sub: RwSubtype, ...then: RwFx[]): RwFx => ({ op: 'rally', sub, then })
const rampage = (x: number, ...then: RwFx[]): RwFx => ({ op: 'rampage', x, then })
const conquer = (...then: RwFx[]): RwFx => ({ op: 'conquer', then })
const corrupt = (...then: RwFx[]): RwFx => ({ op: 'corrupt', then })
const mutate = (a: RwFx[], b: RwFx[]): RwFx => ({ op: 'mutate', a, b })
const attack = (hit: Extract<RwFx, { op: 'attack' }>['hit']): RwFx => ({ op: 'attack', hit })
const TRAINING: RwFx = { op: 'training' }
const ACCEL: RwFx = { op: 'accelerate' }
const mimic = (x: number): RwFx => ({ op: 'mimic', x })

const COPIES: Record<RwRarity, number> = { common: 3, uncommon: 2, rare: 1, backstory: 1, superVillain: 1, starter: 1, stack: 1 }
const C: RwRarity = 'common', U: RwRarity = 'uncommon', R: RwRarity = 'rare', B: RwRarity = 'backstory'

type Src = RwInfo['source']
type More = Partial<Omit<RwInfo, 'source' | 'pips' | 'rarity' | 'keywords' | 'fx'>> & { keywords?: string[]; superVillain?: true; firstAppearance?: string }

/** A card. `text` is as printed (lines split with \n); `kw` its keywords as shown. */
function card(id: string, name: string, type: RwSubtype, source: Src, cost: number, pips: number, vp: number | null, rarity: RwRarity,
  text: string, fx: RwFx[], more: More = {}): DcCard {
  const { keywords, superVillain, firstAppearance, ...rest } = more
  const rw: RwInfo = { source, pips, rarity, keywords: keywords ?? [], fx, ...rest }
  return {
    id, name, type: type as DcCardType, cost, vp, copies: COPIES[rarity], text, rw,
    ...(rest.defend ? { defense: true as const } : {}),
    ...(JSON.stringify(fx).includes('"attack"') ? { attack: true as const } : {}),
    ...(superVillain ? { superVillain: true as const } : {}),
    ...(firstAppearance ? { firstAppearance } : {}),
  }
}

/** A Transform card's back: never in the main deck, only ever the other face of `front`. */
function back(id: string, name: string, type: RwSubtype, source: Src, vp: number, front: string, text: string, fx: RwFx[], more: More = {}): DcCard {
  const c = card(id, name, type, source, 0, 0, vp, 'stack', text, fx, { ...more, front })
  return { ...c, copies: 0 }
}

const tf = (cost: number, to: string, weakness?: true) => ({ transform: { cost, to, ...(weakness ? { weakness } : {}) } })

// ── Street: skill and grit; cheap, efficient cards (Training, Mimic) ────────────────────────────────────────────
export const RW_STREET: DcCard[] = [
  // spec
  card('rwAlfredPennyworth', 'Alfred Pennyworth', 'hero', 'street', 3, 1, 1, C, 'Draw 1.\nThe next card you transform this turn costs 2 less to transform.', [dr(1), { op: 'tfDiscount', n: 2 }]),
  card('rwCommissionerGordon', 'Commissioner Gordon', 'hero', 'street', 4, 0, 1, C, '+2 Power.\nYou may destroy a card in your discard pile.', [pw(2), { op: 'destroy', from: 'discard' }]),
  card('rwRiddler', 'The Riddler', 'villain', 'street', 5, 1, 1, C, '+2 Power.\nAttack: Each foe chooses a transformed card in their discard pile and flips it back.', [pw(2), attack('flipBackDiscard')], { keywords: ['Attack'] }),
  card('rwHarveyDent', 'Harvey Dent', 'hero', 'street', 5, 1, 1, U, '+2 Power.\nTransform 3.', [pw(2)], { keywords: ['Transform 3'], ...tf(3, 'rwTwoFace') }),
  card('rwBruceWayne', 'Bruce Wayne', 'hero', 'street', 6, 1, 1, U, '+1 Power. Draw 1.\nTransform 4.', [pw(1), dr(1)], { keywords: ['Transform 4'], ...tf(4, 'rwBatman') }),
  card('rwBillyBatson', 'Billy Batson', 'hero', 'street', 8, 2, 2, R, 'Draw 2.\nTransform 4.', [dr(2)], { keywords: ['Transform 4'], pipSource: 'magic', ...tf(4, 'rwShazam') }),
  card('rwWayneManor', 'Wayne Manor', 'location', 'street', 8, 2, 2, R, 'Ongoing: The first time you play a transformed card each turn, draw 1.', [], { ongoing: { first: { transformed: true }, fx: [dr(1)] } }),
  // new
  card('rwNightwing', 'Nightwing', 'hero', 'street', 3, 1, 1, C, 'Training.\nRally Hero: Draw 1.', [TRAINING, rally('hero', dr(1))], { keywords: ['Training', 'Rally Hero'] }),
  card('rwBlackCanary', 'Black Canary', 'hero', 'street', 3, 1, 1, C, 'Training.\nDefend: Draw 1.', [TRAINING], { keywords: ['Training', 'Defend'], defend: [dr(1)] }),
  card('rwRobin', 'Robin', 'hero', 'street', 2, 0, 1, C, 'Mimic 3.', [mimic(3)], { keywords: ['Mimic 3'] }),
  card('rwLadyShiva', 'Lady Shiva', 'villain', 'street', 3, 1, 1, C, '+1 Power.\n+1 Power for each other Training card you\'ve played this turn.', [pw(1), { op: 'per', count: 'trainingPlayed', n: 1 }]),
  card('rwBatarang', 'Batarang', 'equipment', 'street', 2, 0, 1, C, '+1 Power.\nRally Equipment: +1 Power.', [pw(1), rally('equipment', pw(1))], { keywords: ['Rally Equipment'] }),
  card('rwTheQuestion', 'The Question', 'hero', 'street', 4, 1, 1, C, 'Mimic 4.', [mimic(4)], { keywords: ['Mimic 4'] }),
  card('rwBronzeTiger', 'Bronze Tiger', 'villain', 'street', 5, 1, 1, U, '+2 Power.\n+1 Power for each Training counter on cards you\'ve played this turn (max 3).', [pw(2), { op: 'per', count: 'trainingCounters', n: 1, max: 3 }]),
  card('rwPenguin', 'The Penguin', 'villain', 'street', 5, 1, 1, U, '+2 Power.\nRally Villain: Draw 1.', [pw(2), rally('villain', dr(1))], { keywords: ['Rally Villain'] }),
  card('rwRichardDragon', 'Richard Dragon', 'hero', 'street', 5, 1, 1, U, '+2 Power.\nAdd a +1 counter to each other Training card you\'ve played this turn.', [pw(2), { op: 'counterUp' }]),
  card('rwJoker', 'The Joker', 'villain', 'street', 7, 2, 2, R, '+3 Power.\nAttack: Each foe gains a Weakness.', [pw(3), attack('weakness')], { keywords: ['Attack'] }),
]

// ── Science: gear and tech (Deploy, Mod) ────────────────────────────────────────────────────────────────────────
export const RW_SCIENCE: DcCard[] = [
  // spec
  card('rwPrototypeArmour', 'Prototype Armour', 'equipment', 'science', 3, 0, 1, C, 'Draw 1.\nTransform 3.', [dr(1)], { keywords: ['Transform 3'], ...tf(3, 'rwBattleSuit') }),
  card('rwKirkLangstrom', 'Kirk Langstrom', 'villain', 'science', 4, 1, 1, C, '+1 Power.\nTransform 1. When you flip this, you also gain a Weakness.', [pw(1)], { keywords: ['Transform 1'], ...tf(1, 'rwManBat', true) }),
  card('rwGrapplingGun', 'Grappling Gun', 'equipment', 'science', 3, 0, 1, C, '+1 Power. Draw 1.', [pw(1), dr(1)]),
  // new
  card('rwSurveillanceDrone', 'Surveillance Drone', 'equipment', 'science', 3, 1, 1, C, 'Deploy.\n+1 Power.\nRally Equipment: +1 Power.', [pw(1), rally('equipment', pw(1))], { keywords: ['Deploy', 'Rally Equipment'], deploy: true }),
  card('rwTargetingScope', 'Targeting Scope', 'equipment', 'science', 2, 0, 1, C, 'Mod.\n+1 Power.', [pw(1)], { keywords: ['Mod'], mod: true }),
  card('rwBlueBeetle', 'Blue Beetle', 'hero', 'science', 3, 1, 1, C, '+2 Power.\nDefend: Draw 1.', [pw(2)], { keywords: ['Defend'], defend: [dr(1)] }),
  card('rwCaptainCold', 'Captain Cold', 'villain', 'science', 3, 1, 1, C, '+1 Power.\nRally Equipment: +2 Power.', [pw(1), rally('equipment', pw(2))], { keywords: ['Rally Equipment'] }),
  card('rwBrainiac', 'Brainiac', 'villain', 'science', 5, 1, 1, C, '+2 Power.\nAttack: Each foe reveals the top card of their deck and discards it if it costs 1 or more.', [pw(2), attack('millCost1')], { keywords: ['Attack'] }),
  card('rwPlasmaCoil', 'Plasma Coil', 'equipment', 'science', 4, 1, 1, C, 'Mod.\n+2 Power.', [pw(2)], { keywords: ['Mod'], mod: true }),
  card('rwStarLabs', 'S.T.A.R. Labs', 'location', 'science', 5, 1, 1, U, 'Ongoing: The first time you play an Equipment each turn, draw 1.', [], { ongoing: { first: { sub: 'equipment' }, fx: [dr(1)] } }),
  card('rwMrTerrific', 'Mister Terrific', 'hero', 'science', 5, 1, 1, U, '+2 Power.\n+1 Power for each Deployed card and Mod you have in play (max 3).', [pw(2), { op: 'per', count: 'deployedAndMods', n: 1, max: 3 }]),
  card('rwVictorStone', 'Victor Stone', 'hero', 'science', 5, 1, 1, U, '+1 Power. Draw 1.\nTransform 3.', [pw(1), dr(1)], { keywords: ['Transform 3'], ...tf(3, 'rwCyborg') }),
  card('rwSteel', 'Steel', 'hero', 'science', 5, 1, 1, U, '+3 Power.\nDefend: Draw 2.', [pw(3)], { keywords: ['Defend'], defend: [dr(2)] }),
  card('rwNaniteUpgrade', 'Nanite Upgrade', 'equipment', 'science', 6, 1, 1, U, 'Mod.\n+1 Power. Draw 1.', [pw(1), dr(1)], { keywords: ['Mod'], mod: true }),
  card('rwLexLuthor', 'Lex Luthor', 'villain', 'science', 8, 2, 2, R, '+4 Power.\nDraw 1 for each Deployed card and Mod you have in play (max 2).', [pw(4), { op: 'per', count: 'deployedAndMods', n: 1, max: 2, draw: true }]),
  card('rwLexcorpWarsuit', 'LexCorp Warsuit', 'equipment', 'science', 7, 2, 2, R, 'Deploy.\n+3 Power.', [pw(3)], { keywords: ['Deploy'], deploy: true }),
  card('rwDoctorSivana', 'Doctor Sivana', 'villain', 'science', 7, 2, 2, R, '+4 Power. Draw 1.', [pw(4), dr(1)]),
]

// ── Cosmic: raw might, big turns, villain hunting (Rampage, Conquer) ────────────────────────────────────────────
export const RW_COSMIC: DcCard[] = [
  // spec
  card('rwClarkKent', 'Clark Kent', 'hero', 'cosmic', 9, 2, 2, R, '+1 Power. Draw 1.\nTransform 4.', [pw(1), dr(1)], { keywords: ['Transform 4'], ...tf(4, 'rwSuperman') }),
  // new
  card('rwPowerRing', 'Power Ring', 'equipment', 'cosmic', 3, 1, 1, C, '+2 Power.\nRampage 6: +1 Power.', [pw(2), rampage(6, pw(1))], { keywords: ['Rampage 6'] }),
  card('rwKilowog', 'Kilowog', 'hero', 'cosmic', 3, 1, 1, C, '+1 Power.\nConquer: +2 Power. Draw 1.', [pw(1), conquer(pw(2), dr(1))], { keywords: ['Conquer'] }),
  card('rwGuyGardner', 'Guy Gardner', 'hero', 'cosmic', 2, 0, 1, C, '+1 Power.\nRampage 5: +2 Power.', [pw(1), rampage(5, pw(2))], { keywords: ['Rampage 5'] }),
  card('rwHawkgirl', 'Hawkgirl', 'hero', 'cosmic', 3, 1, 1, C, '+2 Power.\nThe top Super-Villain costs 1 less this turn.', [pw(2), { op: 'svLess', n: 1 }]),
  card('rwZetaBeam', 'Zeta Beam', 'superPower', 'cosmic', 3, 1, 1, C, '+2 Power.\nDefend: Draw 1.', [pw(2)], { keywords: ['Defend'], defend: [dr(1)] }),
  card('rwParademon', 'Parademon', 'villain', 'cosmic', 2, 0, 1, C, '+1 Power.\nRally Villain: +1 Power.', [pw(1), rally('villain', pw(1))], { keywords: ['Rally Villain'] }),
  card('rwJohnJones', 'John Jones', 'hero', 'cosmic', 4, 1, 1, C, '+1 Power. Draw 1.\nTransform 3.', [pw(1), dr(1)], { keywords: ['Transform 3'], ...tf(3, 'rwMartianManhunter') }),
  card('rwSinestro', 'Sinestro', 'villain', 'cosmic', 5, 1, 1, C, '+2 Power.\nAttack: Each foe discards a card.', [pw(2), attack('discard')], { keywords: ['Attack'] }),
  card('rwOrion', 'Orion', 'hero', 'cosmic', 5, 1, 1, C, '+3 Power.\nDefend: Draw 1.', [pw(3)], { keywords: ['Defend'], defend: [dr(1)] }),
  card('rwFortressOfSolitude', 'Fortress of Solitude', 'location', 'cosmic', 5, 1, 1, U, 'Ongoing: Super-Villains cost you 1 less.', [], { ongoing: { svLess: 1 } }),
  card('rwHalJordan', 'Hal Jordan', 'hero', 'cosmic', 5, 1, 1, U, '+2 Power.\nRampage 8: +3 Power.', [pw(2), rampage(8, pw(3))], { keywords: ['Rampage 8'] }),
  card('rwMongul', 'Mongul', 'villain', 'cosmic', 4, 1, 1, U, '+2 Power.\nConquer: +3 Power.', [pw(2), conquer(pw(3))], { keywords: ['Conquer'] }),
  card('rwBigBarda', 'Big Barda', 'hero', 'cosmic', 4, 1, 1, U, '+2 Power.\nRampage 6: Draw 1.', [pw(2), rampage(6, dr(1))], { keywords: ['Rampage 6'] }),
  card('rwMotherBox', 'Mother Box', 'equipment', 'cosmic', 6, 1, 1, U, '+3 Power. Draw 1.', [pw(3), dr(1)]),
  card('rwDarkseid', 'Darkseid', 'villain', 'cosmic', 8, 2, 2, R, '+4 Power.\nConquer: Attack: Each foe gains a Weakness.', [pw(4), conquer(attack('weakness'))], { keywords: ['Conquer', 'Attack'] }),
  card('rwDoomsday', 'Doomsday', 'villain', 'cosmic', 7, 2, 2, R, '+4 Power.\nRampage 10: +3 Power.', [pw(4), rampage(10, pw(3))], { keywords: ['Rampage 10'] }),
]

// ── Magic: pacts, rituals, power at a cost (Corrupt, Ritual) ────────────────────────────────────────────────────
export const RW_MAGIC: DcCard[] = [
  card('rwZatanna', 'Zatanna', 'hero', 'magic', 3, 1, 1, C, 'Ritual: +1 Power. Draw 1.', [], { keywords: ['Ritual'], ritual: [pw(1), dr(1)] }),
  card('rwFelixFaust', 'Felix Faust', 'villain', 'magic', 2, 0, 1, C, '+1 Power.\nCorrupt: +2 Power.', [pw(1), corrupt(pw(2))], { keywords: ['Corrupt'] }),
  card('rwMysticBolt', 'Mystic Bolt', 'superPower', 'magic', 3, 1, 1, C, 'Ritual: +3 Power.', [], { keywords: ['Ritual'], ritual: [pw(3)] }),
  card('rwBlueDevil', 'Blue Devil', 'hero', 'magic', 3, 1, 1, C, '+1 Power.\n+1 Power for each Weakness you own (max 3).', [pw(1), { op: 'per', count: 'weaknessesOwned', n: 1, max: 3 }]),
  card('rwMadameXanadu', 'Madame Xanadu', 'hero', 'magic', 2, 0, 1, C, 'Look at the top card of your deck. You may discard it.\nDraw 1.', [{ op: 'peek' }, dr(1)]),
  card('rwHexWard', 'Hex Ward', 'superPower', 'magic', 2, 0, 1, C, '+1 Power.\nDefend: Draw 1.', [pw(1)], { keywords: ['Defend'], defend: [dr(1)] }),
  card('rwJasonBlood', 'Jason Blood', 'hero', 'magic', 4, 1, 1, C, '+2 Power.\nTransform 3.', [pw(2)], { keywords: ['Transform 3'], ...tf(3, 'rwEtrigan') }),
  card('rwCirce', 'Circe', 'villain', 'magic', 5, 1, 1, C, '+2 Power.\nAttack: Each foe gains a Weakness.', [pw(2), attack('weakness')], { keywords: ['Attack'] }),
  card('rwDeadman', 'Deadman', 'hero', 'magic', 4, 1, 1, C, '+1 Power.\nRitual: +1 Power. Draw 1.', [pw(1)], { keywords: ['Ritual'], ritual: [pw(1), dr(1)] }),
  card('rwHouseOfMystery', 'House of Mystery', 'location', 'magic', 5, 1, 1, U, 'Ongoing: The first time you play a Ritual or Corrupt card each turn, +2 Power.', [], { ongoing: { first: { keyword: ['ritual', 'corrupt'] }, fx: [pw(2)] } }),
  card('rwJohnConstantine', 'John Constantine', 'hero', 'magic', 5, 1, 1, U, '+2 Power.\nCorrupt: Draw 2.', [pw(2), corrupt(dr(2))], { keywords: ['Corrupt'] }),
  card('rwRaven', 'Raven', 'hero', 'magic', 4, 1, 1, U, '+2 Power.\nIf you own 2 or more Weaknesses, +1 Power and draw 1.', [pw(2), { op: 'ifWeak2', then: [pw(1), dr(1)] }]),
  card('rwKentNelson', 'Kent Nelson', 'hero', 'magic', 5, 1, 1, U, '+1 Power. Draw 1.\nTransform 4.', [pw(1), dr(1)], { keywords: ['Transform 4'], ...tf(4, 'rwDoctorFate') }),
  card('rwZatara', 'Zatara', 'hero', 'magic', 6, 1, 1, U, 'Ritual: +3 Power. Draw 2.', [], { keywords: ['Ritual'], ritual: [pw(3), dr(2)] }),
  card('rwSpectre', 'The Spectre', 'hero', 'magic', 8, 2, 2, R, '+5 Power.\nAttack: Each foe gains a Weakness.', [pw(5), attack('weakness')], { keywords: ['Attack'] }),
  card('rwTrigon', 'Trigon', 'villain', 'magic', 7, 2, 2, R, '+3 Power.\nCorrupt: +3 Power. Draw 1.', [pw(3), corrupt(pw(3), dr(1))], { keywords: ['Corrupt'] }),
  card('rwHelmetOfFate', 'Helmet of Fate', 'equipment', 'magic', 7, 2, 2, R, '+4 Power.\nRitual: Draw 2.', [pw(4)], { keywords: ['Ritual'], ritual: [dr(2)] }),
]

// ── Metahuman: speed, mutation, chain turns (Accelerate, Mutate) ────────────────────────────────────────────────
export const RW_METAHUMAN: DcCard[] = [
  // spec
  card('rwLatentPower', 'Latent Power', 'superPower', 'metahuman', 2, 0, 1, C, '+1 Power.\nTransform 3.', [pw(1)], { keywords: ['Transform 3'], ...tf(3, 'rwAwakenedPower') }),
  // new
  card('rwKidFlash', 'Kid Flash', 'hero', 'metahuman', 3, 1, 1, C, 'Accelerate.', [ACCEL], { keywords: ['Accelerate'] }),
  card('rwSuperSpeed', 'Super Speed', 'superPower', 'metahuman', 3, 1, 1, C, 'Mutate: +2 Power, or draw 1.', [mutate([pw(2)], [dr(1)])], { keywords: ['Mutate'] }),
  card('rwImpulse', 'Impulse', 'hero', 'metahuman', 2, 0, 1, C, '+1 Power.\n+1 Power for each other Metahuman card you\'ve played this turn (max 3).', [pw(1), { op: 'per', count: 'metaPlayed', n: 1, max: 3 }]),
  card('rwKillerCroc', 'Killer Croc', 'villain', 'metahuman', 3, 1, 1, C, '+2 Power.\nDefend: Draw 1.', [pw(2)], { keywords: ['Defend'], defend: [dr(1)] }),
  card('rwPlasticMan', 'Plastic Man', 'hero', 'metahuman', 2, 0, 1, C, '+1 Power.\nRally Hero: +1 Power.', [pw(1), rally('hero', pw(1))], { keywords: ['Rally Hero'] }),
  card('rwGorillaGrodd', 'Gorilla Grodd', 'villain', 'metahuman', 5, 1, 1, C, '+2 Power.\nAttack: Each foe puts a card from their hand on top of their deck.', [pw(2), attack('topdeck')], { keywords: ['Attack'] }),
  card('rwReverseFlash', 'Reverse-Flash', 'villain', 'metahuman', 4, 1, 1, C, 'Accelerate.\n+1 Power.', [ACCEL, pw(1)], { keywords: ['Accelerate'] }),
  card('rwStarfire', 'Starfire', 'hero', 'metahuman', 4, 1, 1, C, 'Mutate: +3 Power, or +1 Power and draw 1.', [mutate([pw(3)], [pw(1), dr(1)])], { keywords: ['Mutate'] }),
  card('rwTheFlash', 'The Flash', 'hero', 'metahuman', 5, 1, 1, U, 'Accelerate.\nMutate: +2 Power, or draw 1.', [ACCEL, mutate([pw(2)], [dr(1)])], { keywords: ['Accelerate', 'Mutate'] }),
  card('rwJeffersonPierce', 'Jefferson Pierce', 'hero', 'metahuman', 4, 1, 1, U, '+1 Power. Draw 1.\nTransform 3.', [pw(1), dr(1)], { keywords: ['Transform 3'], ...tf(3, 'rwBlackLightning') }),
  card('rwBeastBoy', 'Beast Boy', 'hero', 'metahuman', 5, 1, 1, U, '+2 Power.\n+1 Power for each other Metahuman card you\'ve played this turn (max 3).', [pw(2), { op: 'per', count: 'metaPlayed', n: 1, max: 3 }]),
  card('rwCheetah', 'Cheetah', 'villain', 'metahuman', 4, 1, 1, U, '+2 Power.\nAttack: Each foe discards a card.', [pw(2), attack('discard')], { keywords: ['Attack'] }),
  card('rwGorillaCity', 'Gorilla City', 'location', 'metahuman', 6, 1, 1, U, 'Ongoing: The first time you play a card with Accelerate each turn, draw 1.', [], { ongoing: { first: { keyword: ['accelerate'] }, fx: [dr(1)] } }),
  card('rwSpeedForce', 'The Speed Force', 'superPower', 'metahuman', 7, 2, 2, R, 'Accelerate. Accelerate.\n+2 Power.', [ACCEL, ACCEL, pw(2)], { keywords: ['Accelerate'] }),
  card('rwMetamorpho', 'Metamorpho', 'hero', 'metahuman', 7, 2, 2, R, 'Mutate: +4 Power, or draw 2.', [mutate([pw(4)], [dr(2)])], { keywords: ['Mutate'] }),
  card('rwCaptainAtom', 'Captain Atom', 'hero', 'metahuman', 8, 2, 2, R, '+5 Power.\nDefend: Draw 2.', [pw(5)], { keywords: ['Defend'], defend: [dr(2)] }),
]

// ── Colourless: fits any deck (Transform, Rally, Duo, Attack, Defend) ───────────────────────────────────────────
export const RW_COLOURLESS: DcCard[] = [
  // spec
  card('rwSecretIdentity', 'Secret Identity', 'superPower', 'colourless', 3, 0, 1, C, '+1 Power, plus +1 Power for each transformed card you have in play.', [pw(1), { op: 'per', count: 'transformedInPlay', n: 1 }]),
  card('rwQuickChange', 'Quick Change', 'superPower', 'colourless', 5, 0, 1, U, 'Transform a card in your hand without paying its Transform cost.', [{ op: 'freeTransform' }]),
  card('rwUtilityCostume', 'Utility Costume', 'equipment', 'colourless', 5, 0, 1, C, '+2 Power.\nCosts 1 less for each transformed card you have in play (max 2 less).', [pw(2)], { costLess: 'transformedInPlay2' }),
  card('rwDoubleLife', 'Double Life', 'superPower', 'colourless', 4, 0, null, U, '+2 Power.\nGame end: 1 VP for each transformed card you own (max 5).', [pw(2)], { gameEnd: 'transformedOwned5' }),
  // new
  card('rwDominoMask', 'Domino Mask', 'equipment', 'colourless', 2, 0, 1, C, '+1 Power.\nTransform 2.', [pw(1)], { keywords: ['Transform 2'], ...tf(2, 'rwFullCowl') }),
  card('rwTeamUp', 'Team-Up', 'superPower', 'colourless', 3, 0, 1, C, '+1 Power.\nRally Hero: +1 Power. Draw 1.', [pw(1), rally('hero', pw(1), dr(1))], { keywords: ['Rally Hero'] }),
  card('rwLoisLane', 'Lois Lane', 'hero', 'colourless', 3, 0, 1, C, '+2 Power.\nDuo Clark Kent: Draw 1.', [pw(2), { op: 'duo', name: 'Clark Kent', then: [dr(1)] }], { keywords: ['Duo Clark Kent'] }),
  card('rwJimmyOlsen', 'Jimmy Olsen', 'hero', 'colourless', 2, 0, 1, C, '+1 Power.\nDuo Lois Lane: +2 Power.', [pw(1), { op: 'duo', name: 'Lois Lane', then: [pw(2)] }], { keywords: ['Duo Lois Lane'] }),
  card('rwAmbush', 'Ambush', 'superPower', 'colourless', 4, 0, 1, C, '+2 Power.\nAttack: Each foe discards a card.', [pw(2), attack('discard')], { keywords: ['Attack'] }),
  card('rwBulletproofVest', 'Bulletproof Vest', 'equipment', 'colourless', 3, 0, 1, C, '+2 Power.\nDefend: Draw 1.', [pw(2)], { keywords: ['Defend'], defend: [dr(1)] }),
  card('rwWatchtower', 'The Watchtower', 'location', 'colourless', 6, 0, 1, U, 'Ongoing: The first time you play a Hero each turn, draw 1.', [], { ongoing: { first: { sub: 'hero' }, fx: [dr(1)] } }),
  card('rwJusticeLeague', 'Justice League', 'superPower', 'colourless', 7, 0, 2, R, '+2 Power.\n+1 Power for each different source you\'ve played this turn (max 5).', [pw(2), { op: 'per', count: 'sourcesPlayed', n: 1, max: 5 }]),
]

// ── Bridge cards: two per neighbouring pair, one hybrid pip ─────────────────────────────────────────────────────
// The wheel: Street → Science → Cosmic → Magic → Metahuman → back to Street.
export const RW_BRIDGES: DcCard[] = [
  card('rwOracle', 'Oracle', 'hero', ['street', 'science'], 4, 1, 1, U, 'Training.\nRally Equipment: Draw 1.', [TRAINING, rally('equipment', dr(1))], { keywords: ['Training', 'Rally Equipment'] }),
  card('rwBatmobile', 'The Batmobile', 'equipment', ['street', 'science'], 5, 1, 1, U, 'Deploy.\n+2 Power.', [pw(2)], { keywords: ['Deploy'], deploy: true }),
  card('rwBoosterGold', 'Booster Gold', 'hero', ['science', 'cosmic'], 4, 1, 1, U, '+1 Power. Draw 1.\nRampage 7: +2 Power.', [pw(1), dr(1), rampage(7, pw(2))], { keywords: ['Rampage 7'] }),
  card('rwMobiusChair', 'Mobius Chair', 'equipment', ['science', 'cosmic'], 5, 1, 1, U, 'Mod.\n+1 Power.\nRampage 8: +2 Power.', [pw(1), rampage(8, pw(2))], { keywords: ['Mod', 'Rampage 8'], mod: true }),
  card('rwHawkman', 'Hawkman', 'hero', ['cosmic', 'magic'], 5, 1, 1, U, '+2 Power.\nConquer: Draw 2.', [pw(2), conquer(dr(2))], { keywords: ['Conquer'] }),
  card('rwEclipso', 'Eclipso', 'villain', ['cosmic', 'magic'], 5, 1, 1, U, '+2 Power.\nCorrupt: +3 Power.', [pw(2), corrupt(pw(3))], { keywords: ['Corrupt'] }),
  card('rwSwampThing', 'Swamp Thing', 'hero', ['magic', 'metahuman'], 4, 1, 1, U, '+1 Power.\nMutate: +2 Power, or draw 1.', [pw(1), mutate([pw(2)], [dr(1)])], { keywords: ['Mutate'] }),
  card('rwBlackAdam', 'Black Adam', 'villain', ['magic', 'metahuman'], 6, 1, 1, U, '+3 Power.\nCorrupt: +2 Power. Draw 1.', [pw(3), corrupt(pw(2), dr(1))], { keywords: ['Corrupt'] }),
  card('rwBane', 'Bane', 'villain', ['metahuman', 'street'], 5, 1, 1, U, '+2 Power.\nTraining.', [pw(2), TRAINING], { keywords: ['Training'] }),
  card('rwHarleyQuinn', 'Harley Quinn', 'villain', ['metahuman', 'street'], 4, 1, 1, U, 'Accelerate.\nRally Villain: +2 Power.', [ACCEL, rally('villain', pw(2))], { keywords: ['Accelerate', 'Rally Villain'] }),
]

/** Every card in the main deck, by design (copies come from rarity: commons 3, uncommons 2, rares 1). */
export const RW_MAIN_DECK: DcCard[] = [...RW_STREET, ...RW_SCIENCE, ...RW_COSMIC, ...RW_MAGIC, ...RW_METAHUMAN, ...RW_COLOURLESS, ...RW_BRIDGES]

// ── Transform backs ─────────────────────────────────────────────────────────────────────────────────────────────
export const RW_BACKS: DcCard[] = [
  back('rwTwoFace', 'Two-Face', 'villain', 'street', 1, 'rwHarveyDent', 'Reveal the top card of your deck: if it costs 4 or more, +5 Power; otherwise +2 Power and flip this back.', [{ op: 'twoFace' }]),
  back('rwBatman', 'Batman', 'hero', 'street', 1, 'rwBruceWayne', '+3 Power. Draw 1.\nYou may destroy a card in your hand or discard pile.', [pw(3), dr(1), { op: 'destroy', from: 'handOrDiscard' }]),
  back('rwShazam', 'Shazam!', 'hero', 'magic', 2, 'rwBillyBatson', '+5 Power.\nYou may flip this back; if you do, draw 2.', [pw(5), { op: 'mayFlipBack', then: [dr(2)] }]),
  back('rwSuperman', 'Superman', 'hero', 'cosmic', 2, 'rwClarkKent', '+5 Power.\nAttack: Each foe discards a card.', [pw(5), attack('discard')], { keywords: ['Attack'] }),
  back('rwMaskedVigilante', 'Masked Vigilante', 'hero', 'colourless', 0, 'rwOrdinaryCitizen', '+2 Power.', [pw(2)]),
  back('rwAwakenedPower', 'Awakened Power', 'superPower', 'metahuman', 1, 'rwLatentPower', '+3 Power.', [pw(3)]),
  back('rwBattleSuit', 'Battle Suit', 'equipment', 'science', 1, 'rwPrototypeArmour', '+2 Power. Draw 1.', [pw(2), dr(1)]),
  back('rwManBat', 'Man-Bat', 'villain', 'science', 1, 'rwKirkLangstrom', '+3 Power.', [pw(3)]),
  back('rwCyborg', 'Cyborg', 'hero', 'science', 1, 'rwVictorStone', '+3 Power.\nRally Equipment: Draw 1.', [pw(3), rally('equipment', dr(1))], { keywords: ['Rally Equipment'] }),
  back('rwMartianManhunter', 'Martian Manhunter', 'hero', 'cosmic', 1, 'rwJohnJones', '+3 Power.\nDefend: Draw 2.', [pw(3)], { keywords: ['Defend'], defend: [dr(2)] }),
  back('rwEtrigan', 'Etrigan the Demon', 'villain', 'magic', 1, 'rwJasonBlood', '+4 Power.\nCorrupt: Draw 1.', [pw(4), corrupt(dr(1))], { keywords: ['Corrupt'] }),
  back('rwDoctorFate', 'Doctor Fate', 'hero', 'magic', 1, 'rwKentNelson', '+4 Power.\nRitual: Draw 2.', [pw(4)], { keywords: ['Ritual'], ritual: [dr(2)] }),
  back('rwBlackLightning', 'Black Lightning', 'hero', 'metahuman', 1, 'rwJeffersonPierce', '+3 Power.\nAccelerate.', [pw(3), ACCEL], { keywords: ['Accelerate'] }),
  back('rwFullCowl', 'Full Cowl', 'equipment', 'colourless', 1, 'rwDominoMask', '+2 Power. Draw 1.', [pw(2), dr(1)]),
  // Backstories' backs
  back('rwMaskedAcrobat', 'Masked Acrobat', 'hero', 'street', 0, 'rwCircusAcrobat', '+2 Power. Draw 1.', [pw(2), dr(1)]),
  back('rwPoweredGauntlet', 'Powered Gauntlet', 'equipment', 'science', 0, 'rwTinkeredGauntlet', '+2 Power.\nRally Equipment: +1 Power.', [pw(2), rally('equipment', pw(1))], { keywords: ['Rally Equipment'] }),
  back('rwCosmicAwakening', 'Cosmic Awakening', 'superPower', 'cosmic', 0, 'rwCosmicExposure', '+3 Power.\nRampage 8: Draw 1.', [pw(3), rampage(8, dr(1))], { keywords: ['Rampage 8'] }),
  back('rwPactFulfilled', 'Pact Fulfilled', 'superPower', 'magic', 0, 'rwBloodlinePact', '+3 Power.', [pw(3)]),
  back('rwGeneActive', 'Gene Active', 'superPower', 'metahuman', 0, 'rwGeneBombSurvivor', 'Mutate: +2 Power, or draw 1.', [mutate([pw(2)], [dr(1)])], { keywords: ['Mutate'] }),
]

// ── Backstories: 3 per source and 3 colourless, drafted at setup, never in the Pack ─────────────────────────────
const bs = (id: string, name: string, type: RwSubtype, source: Src, text: string, fx: RwFx[], more: More = {}) =>
  card(id, name, type, source, 0, 0, 0, B, text, fx, more)
export const RW_BACKSTORIES: DcCard[] = [
  bs('rwOrdinaryCitizen', 'Ordinary Citizen', 'hero', 'colourless', '+1 Power.\nTransform 3.', [pw(1)], { keywords: ['Transform 3'], ...tf(3, 'rwMaskedVigilante') }),
  bs('rwSidekick', 'Sidekick', 'hero', 'colourless', '+1 Power.\nDefend: Draw 1.', [pw(1)], { keywords: ['Defend'], defend: [dr(1)] }),
  bs('rwDailyPlanetReporter', 'Daily Planet Reporter', 'hero', 'colourless', 'Look at the top card of your deck. You may discard it.\n+1 Power.', [{ op: 'peek' }, pw(1)]),
  bs('rwMartialArtsStudent', 'Martial Arts Student', 'hero', 'street', 'Training.', [TRAINING], { keywords: ['Training'] }),
  bs('rwStreetSmarts', 'Street Smarts', 'superPower', 'street', '+1 Power.\nRally Hero: +1 Power.', [pw(1), rally('hero', pw(1))], { keywords: ['Rally Hero'] }),
  bs('rwCircusAcrobat', 'Circus Acrobat', 'hero', 'street', '+1 Power.\nTransform 3.', [pw(1)], { keywords: ['Transform 3'], ...tf(3, 'rwMaskedAcrobat') }),
  bs('rwLabAssistant', 'Lab Assistant', 'hero', 'science', '+1 Power.\nRally Equipment: Draw 1.', [pw(1), rally('equipment', dr(1))], { keywords: ['Rally Equipment'] }),
  bs('rwSpareParts', 'Spare Parts', 'equipment', 'science', 'Mod.\n+1 Power.', [pw(1)], { keywords: ['Mod'], mod: true }),
  bs('rwTinkeredGauntlet', 'Tinkered Gauntlet', 'equipment', 'science', '+1 Power.\nTransform 3.', [pw(1)], { keywords: ['Transform 3'], ...tf(3, 'rwPoweredGauntlet') }),
  bs('rwRocketSurvivor', 'Rocket Survivor', 'hero', 'cosmic', '+1 Power.\nRampage 6: +1 Power.', [pw(1), rampage(6, pw(1))], { keywords: ['Rampage 6'] }),
  bs('rwLanternRecruit', 'Lantern Recruit', 'hero', 'cosmic', '+1 Power.\nConquer: Draw 1.', [pw(1), conquer(dr(1))], { keywords: ['Conquer'] }),
  bs('rwCosmicExposure', 'Cosmic Exposure', 'superPower', 'cosmic', '+1 Power.\nTransform 4.', [pw(1)], { keywords: ['Transform 4'], ...tf(4, 'rwCosmicAwakening') }),
  bs('rwApprenticeMage', 'Apprentice Mage', 'hero', 'magic', 'Ritual: +2 Power.', [], { keywords: ['Ritual'], ritual: [pw(2)] }),
  bs('rwCursedHeirloom', 'Cursed Heirloom', 'equipment', 'magic', '+1 Power.\nCorrupt: +2 Power.', [pw(1), corrupt(pw(2))], { keywords: ['Corrupt'] }),
  bs('rwBloodlinePact', 'Bloodline Pact', 'superPower', 'magic', '+1 Power.\nTransform 2. When you flip this, you also gain a Weakness.', [pw(1)], { keywords: ['Transform 2'], ...tf(2, 'rwPactFulfilled', true) }),
  bs('rwLabAccident', 'Lab Accident', 'superPower', 'metahuman', 'Mutate: +1 Power, or draw 1.', [mutate([pw(1)], [dr(1)])], { keywords: ['Mutate'] }),
  bs('rwSpeedsterSpark', 'Speedster Spark', 'superPower', 'metahuman', 'Accelerate.', [ACCEL], { keywords: ['Accelerate'] }),
  bs('rwGeneBombSurvivor', 'Gene Bomb Survivor', 'hero', 'metahuman', '+1 Power.\nTransform 3.', [pw(1)], { keywords: ['Transform 3'], ...tf(3, 'rwGeneActive') }),
]

// ── Super-Villains: the timer and the big prizes. Ra's al Ghul starts on top; the rest are drawn at random ──────
// A Super-Villain is a trophy (the user's call, 2026-11-04): defeated, it goes beside you, never into your deck; its VP
// count at the end and its text is a one-time reward, there and then.
const sv = (id: string, name: string, source: RwSource, cost: number, text: string, fx: RwFx[], fa: RwInfo['fa'] | undefined, faText: string | undefined, more: More = {}) =>
  card(id, name, 'villain', source, cost, 0, Math.floor(cost / 2), 'superVillain', 'Reward: ' + text, fx,
    { ...more, ...(fa ? { fa } : {}), superVillain: true, ...(faText ? { firstAppearance: faText } : {}) })
export const RW_STARTER_VILLAIN = 'rwRasAlGhul'
export const RW_SUPER_VILLAINS: DcCard[] = [
  sv('rwRasAlGhul', 'Ra\'s al Ghul', 'street', 8, '+3 Power. Draw 1.', [pw(3), dr(1)], undefined, undefined),
  sv('rwHush', 'Hush', 'street', 9, '+3 Power. Draw 1.\nTo defeat Hush, you must have a transformed card in play.', [pw(3), dr(1)],
    [{ op: 'flipBack' }], 'Each player flips back a transformed card they own.', { needsTransformed: true }),
  sv('rwDeathstroke', 'Deathstroke', 'street', 10, '+4 Power.\nMimic 6.', [pw(4), mimic(6)], [{ op: 'discard', n: 2 }], 'Each player discards 2 cards.', { keywords: ['Mimic 6'] }),
  sv('rwMisterFreeze', 'Mister Freeze', 'science', 9, '+3 Power.\nRally Equipment: +2 Power.', [pw(3), rally('equipment', pw(2))], [{ op: 'discard', n: 1 }], 'Each player discards a card.', { keywords: ['Rally Equipment'] }),
  sv('rwMetallo', 'Metallo', 'science', 9, '+3 Power. Draw 1.', [pw(3), dr(1)], [{ op: 'weakness' }], 'Each player gains a Weakness.'),
  sv('rwAmazo', 'Amazo', 'science', 11, '+4 Power.\nDraw 1 for each Equipment you\'ve played this turn (max 2).', [pw(4), { op: 'per', count: 'equipmentPlayed', n: 1, max: 2, draw: true }],
    [{ op: 'loseCounter' }], 'Each player loses a Training counter. A player with none discards a card.'),
  sv('rwDespero', 'Despero', 'cosmic', 10, '+4 Power.\nRampage 12: Draw 2.', [pw(4), rampage(12, dr(2))], [{ op: 'downTo', n: 3 }], 'Each player discards down to 3 cards.', { keywords: ['Rampage 12'] }),
  sv('rwParallax', 'Parallax', 'cosmic', 12, '+5 Power.\nConquer: Draw 2.', [pw(5), conquer(dr(2))], [{ op: 'weakness' }, { op: 'discard', n: 1 }], 'Each player gains a Weakness and discards a card.', { keywords: ['Conquer'] }),
  sv('rwAntiMonitor', 'The Anti-Monitor', 'cosmic', 13, '+6 Power.\nRampage 12: Draw 1.', [pw(6), rampage(12, dr(1))], [{ op: 'flipBackAll' }], 'Each player flips back every transformed card they own.', { keywords: ['Rampage 12'] }),
  sv('rwMorgaineLeFey', 'Morgaine le Fey', 'magic', 9, '+3 Power.\nCorrupt: Draw 2.', [pw(3), corrupt(dr(2))], [{ op: 'discard2OrWeakness' }], 'Each player chooses: discard 2 cards, or gain a Weakness.', { keywords: ['Corrupt'] }),
  sv('rwMordru', 'Mordru', 'magic', 10, '+5 Power. Draw 1.', [pw(5), dr(1)], [{ op: 'mill', n: 2 }], 'Each player discards the top 2 cards of their deck.'),
  sv('rwNeron', 'Neron', 'magic', 11, '+4 Power.\nCorrupt: +3 Power.', [pw(4), corrupt(pw(3))], [{ op: 'weaknessTop' }], 'Each player puts a Weakness on top of their deck.', { keywords: ['Corrupt'] }),
  sv('rwClayface', 'Clayface', 'metahuman', 9, 'Mutate: +5 Power, or draw 3.', [mutate([pw(5)], [dr(3)])], [{ op: 'discardRandom' }], 'Each player discards a card at random.', { keywords: ['Mutate'] }),
  sv('rwZoom', 'Zoom', 'metahuman', 10, '+3 Power.\nAccelerate. Accelerate.', [pw(3), ACCEL, ACCEL], [{ op: 'topdeck', n: 2 }], 'Each player puts 2 cards from their hand on top of their deck.', { keywords: ['Accelerate'] }),
]

/** Super-Villains in the stack by player count, the starter included. */
export const rwVillainCount = (players: number) => (players <= 2 ? 6 : players <= 4 ? 8 : 10)
/** The Pack: 2 cards per player. */
export const rwPackSize = (players: number) => 2 * players

/** Punch, Kick (the base set's cards, colourless here) and the cards with no effect. */
export const RW_STACK_FX: Record<string, RwFx[]> = { punch: [pw(1)], kick: [pw(2)], vulnerability: [], weakness: [] }

const BY_ID = new Map<string, DcCard>([...RW_MAIN_DECK, ...RW_BACKS, ...RW_BACKSTORIES, ...RW_SUPER_VILLAINS].map(c => [c.id, c]))

export function rwCardOrNull(id: string): DcCard | null {
  return BY_ID.get(id) ?? null
}

/** Every Rework card, by id (backs and Super-Villains too). */
export const RW_ALL: DcCard[] = [...BY_ID.values()]

/** A card's sources: none for colourless, two for a bridge. */
export function rwSources(c: DcCard): RwSource[] {
  const s = c.rw?.source
  if (!s || s === 'colourless') return []
  return Array.isArray(s) ? s : [s]
}

/** The source(s) whose play discounts this card's pips. */
export function rwPipSources(c: DcCard): RwSource[] {
  return c.rw?.pipSource ? [c.rw.pipSource] : rwSources(c)
}

export const RW_SOURCE_NAME: Record<RwSource | 'colourless', string> = {
  street: 'Street', science: 'Science', cosmic: 'Cosmic', magic: 'Magic', metahuman: 'Metahuman', colourless: 'Colourless',
}
