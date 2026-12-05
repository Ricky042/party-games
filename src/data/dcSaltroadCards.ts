// Saltroad: our own world on the War of Light engine, played in place of its cards (docs/games/dc-saltroad.md). Four
// merchant Houses in a ring (Wardens → Dunerunners → Embers → Ledgers → Wardens), each with its keyword; every player
// a Caravan Master whose Boon unlocks when their Vow is kept. Every card's effect is data (`wl`), run by
// src/utils/dc/wol.ts and src/utils/dc/saltroad.ts; the text says the same. Ids start with `sr`.
//
// Engine words → Saltroad's: Power → Water, VP → Legend, Super-Villain → Calamity, First Appearance → Rising, hero →
// Wayfarer, villain → Outlaw, superPower → Rite, equipment → Wares, location → Oasis, Kick → Waterskin, Weakness →
// Thirst, Punch / Vulnerability → Ration / Dust, Attack / Defense → Raid / Ward, Crypt → Tomb, Line-Up → Bazaar.
//
// The Road is the full list: P1's 64 designs and P2's 116 (docs/data/saltroad/cards-p2.md), 180 designs, 192 copies;
// ten Calamities, each with its passive while risen (P3; src/utils/dc/wolPassives.ts), eight a game.
//
// Type imports only: dcWolCards.ts imports this file's values, so a value import back would be circular.
import type { DcCard, DcCardType } from '../types/dc'
import type { WlColour, WlCount, WlFoeOp, WlHero, WlInfo, WlMem, WlOp, WlTrigger } from './dcWolCards'
import { srText } from './srText'

export type SrHouse = 'wardens' | 'runners' | 'embers' | 'ledgers'
/** The ring: each House's neighbours are the ones beside it (the last wraps to the first). */
export const SR_RING: SrHouse[] = ['wardens', 'runners', 'embers', 'ledgers']
export const SR_HOUSES: Record<SrHouse, { name: string; short: string; people: string }> = {
  wardens: { name: 'Wardens of the Stone Well', short: 'Wardens', people: 'well-keepers, caravanserai builders' },
  runners: { name: 'The Dunerunners', short: 'Dunerunners', people: 'scouts, mirage-weavers' },
  embers: { name: 'The Ember Cult', short: 'Embers', people: 'scarab priests, sun-burners' },
  ledgers: { name: 'The Ledger Houses', short: 'Ledgers', people: 'treasurers, smugglers' },
}

type Opt = { attack?: true; defense?: true }
/** Printed Legend by cost: 1 at 6-8, else 0 (P4 round 2; round 1 had 1 at 5-7 and 2 at 8, P1 1 at 5-6 and 2 at 7-8) */
const legendOf = (cost: number) => (cost >= 6 ? 1 : 0)
/** A Road card; its text is written from its data (srText). */
const card = (id: string, name: string, house: SrHouse, type: DcCardType, cost: number, copies: number, wl: Omit<WlInfo, 'colour'>, o: Opt = {}): DcCard => ({
  id, name, type, cost, vp: legendOf(cost), copies, text: srText(wl, o),
  ...(o.attack ? { attack: true as const } : {}), ...(o.defense ? { defense: true as const } : {}),
  wl: { colour: house, ...wl },
})
const W = (n: number): WlOp => ({ k: 'power', n })
const DRAW = (n: number): WlOp => ({ k: 'draw', n })
const OMEN = (n = 1): WlOp => ({ k: 'omen', n })
const MIRAGE = (n: number): WlOp => ({ k: 'mirage', n })
const CACHE = (n: number): WlOp => ({ k: 'cache', n })
const UNEARTH: WlOp = { k: 'unearth' }
const ALIGN = (n: number, then: WlOp[]): WlOp => ({ k: 'if', c: { align: n }, then })
const TRAIL = (then: WlOp[]): WlOp => ({ k: 'if', c: { trail: true }, then })
const OFFER = (n: number, then: WlOp[]): WlOp => ({ k: 'devour', n, then })
const THIRST_RAID: WlOp = { k: 'attack', foe: [{ k: 'weakness' }] }
const TOP_RAID: WlOp = { k: 'attack', foe: [{ k: 'topdeckHand' }] }
/** +n Water, and +1 for each (or every `div`) counted (up to +max). */
const PER = (n: number, per: WlCount, max?: number, div?: number): WlOp => ({ k: 'power', ...(n ? { n } : {}), per, ...(max ? { max } : {}), ...(div ? { div } : {}) })
const IFC = (n: number, then: WlOp[]): WlOp => ({ k: 'if', c: { caravan: n }, then })
const IFM = (mem: WlMem, min: number, then: WlOp[]): WlOp => ({ k: 'if', c: { mem, min }, then })
const BANK = (n: number): WlOp => ({ k: 'cache', n, bank: true })
const BANKSELF = (n: number): WlOp => ({ k: 'cache', n, bank: true, self: true })
/** A Caravan card; a Caravan-only card. */
const C = { caravan: true } as const
const CO = { caravan: true, caravanOnly: true } as const
const at = (when: WlTrigger['when'], ops: WlOp[], o: Omit<WlTrigger, 'when' | 'ops'> = {}): WlTrigger => ({ when, ops, ...o })

/** The Road: the four Houses' cards and the pair cards. */
export const SR_MAIN_DECK: DcCard[] = [
  // ── Wardens of the Stone Well · the Caravan itself: camels, hitch payoffs ──
  card('srTentPegger', 'Tent-Pegger', 'wardens', 'hero', 1, 2, { fx: [W(1), ALIGN(2, [W(1)])] }),
  card('srWellDigger', 'Well-Digger', 'wardens', 'hero', 2, 2, { fx: [W(2)], caravan: true, on: [at('turnStart', [W(1)])] }),
  card('srWellMason', 'Well-Mason', 'wardens', 'hero', 2, 1, { fx: [W(1)], caravan: true, on: [at('hitch', [W(1)])] }),
  card('srWaterBearer', 'Water-Bearer', 'wardens', 'hero', 1, 1, { fx: [W(1)], caravan: true, on: [at('play', [W(1)], { costMax: 1 })] }),
  card('srLeadCamel', 'Lead Camel', 'wardens', 'equipment', 3, 1, { fx: [W(2)], caravan: true, on: [at('play', [W(1)], { costMax: 1, limit: 2 })] }),
  card('srShadeCloth', 'Shade-Cloth Ward', 'wardens', 'superPower', 3, 1, { fx: [W(2)], defend: [{ k: 'hitchSelf' }], caravan: true, on: [at('turnStart', [W(1)])] }, { defense: true }),
  card('srHitchingPost', 'Hitching Post', 'wardens', 'equipment', 4, 1, { fx: [{ k: 'power', n: 2, per: { of: 'caravan' }, max: 2 }] }),
  card('srCaravanMarshal', 'Caravan Marshal', 'wardens', 'hero', 4, 1, { fx: [W(2), ALIGN(3, [OMEN()])] }),
  card('srWellbreaker', 'Wellbreaker', 'wardens', 'villain', 4, 1, { fx: [W(2), TOP_RAID] }, { attack: true }),
  card('srCaravanserai', 'Caravanserai Gate', 'wardens', 'location', 5, 1, { caravan: true, caravanOnly: true, camels: 1, on: [at('hitch', [W(1)])] }),
  card('srWaystone', 'Waystone Shrine', 'wardens', 'superPower', 5, 1, { fx: [W(3)], caravan: true, on: [at('turnStart', [{ k: 'power', per: { of: 'caravan', self: true }, div: 2, max: 2 }])] }),
  card('srWellKeeper', 'Keeper of the Stone Well', 'wardens', 'hero', 6, 1, { fx: [{ k: 'power', n: 2, per: { of: 'caravan' }, max: 3 }] }),
  card('srSevenWells', 'The Seven Wells', 'wardens', 'location', 7, 1, { caravan: true, caravanOnly: true, on: [at('turnStart', [{ k: 'power', per: { of: 'caravan' }, max: 3 }, { k: 'if', c: { caravan: 5 }, then: [OMEN()] }])] }),
  card('srGreatCaravan', 'The Great Caravan', 'wardens', 'hero', 8, 1, { fx: [W(4), OMEN(), ALIGN(3, [OMEN()])] }),
  card('srCairnBuilder', 'Cairn-Builder', 'wardens', 'hero', 1, 2, { fx: [W(1), IFC(3, [W(1)])] }),
  card('srMuleSkinner', 'Mule-Skinner', 'wardens', 'hero', 2, 1, { fx: [W(1)], ...C, on: [at('play', [W(1)], { house: 'runners' })] }),
  card('srWellRope', 'Well-Rope', 'wardens', 'equipment', 2, 1, { fx: [W(1), ALIGN(2, [W(1)])], ...C, on: [at('hitch', [W(1)])] }),
  card('srSandbagWall', 'Sandbag Wall', 'wardens', 'superPower', 2, 1, { fx: [W(1)], defend: [{ k: 'hitchSelf' }], ...C, on: [at('play', [W(1)], { costMax: 1 })] }, { defense: true }),
  card('srTetherLine', 'Tether-Line', 'wardens', 'equipment', 2, 1, { fx: [W(2)], ...C, on: [at('hitch', [W(1)])] }),
  card('srCisternKeeper', 'Cistern-Keeper', 'wardens', 'hero', 3, 1, { fx: [W(2)], ...C, on: [at('turnStart', [W(1)])] }),
  card('srStonecutter', 'Stonecutter', 'wardens', 'hero', 3, 1, { fx: [W(2), ALIGN(2, [W(1)])] }),
  card('srThornSentry', 'Thorn-Wall Sentry', 'wardens', 'villain', 3, 1, { fx: [W(1), THIRST_RAID, ALIGN(2, [W(1)])] }, { attack: true }),
  card('srBlessingOfStone', 'Blessing of the Stone', 'wardens', 'superPower', 3, 1, { fx: [PER(1, { of: 'caravan' }, 2)] }),
  card('srTileSetter', 'Tile-Setter', 'wardens', 'hero', 4, 1, { fx: [W(2), ALIGN(2, [PER(0, { of: 'caravan' }, 2, 2)])] }),
  card('srCourtyardSteward', 'Courtyard Steward', 'wardens', 'hero', 4, 1, { fx: [W(2), ALIGN(3, [W(2)])] }),
  card('srDroverCaptain', 'Drover-Captain', 'wardens', 'hero', 4, 1, { fx: [W(2)], ...C, on: [at('unearth', [W(2)])] }),
  card('srWaterWheel', 'Water-Wheel', 'wardens', 'equipment', 4, 1, { fx: [W(2)], ...C, on: [at('play', [W(1)], { costMax: 1, limit: 2 })] }),
  card('srCaravanCook', 'Caravan Cook', 'wardens', 'hero', 4, 1, { fx: [W(2)], ...C, on: [at('turnStart', [IFC(5, [DRAW(1)])])] }),
  card('srWateringTrough', 'Watering Trough', 'wardens', 'location', 4, 1, { ...CO, camels: 1, on: [at('play', [W(1)], { costMax: 0, house: 'runners' })] }),
  card('srCaravanHerald', 'Caravan Herald', 'wardens', 'hero', 5, 1, { fx: [W(3)], ...C, on: [at('play', [W(1)], { house: 'runners', limit: 3 })] }),
  card('srMasterMason', 'Master Mason', 'wardens', 'hero', 5, 1, { fx: [W(3), ALIGN(3, [OMEN()])] }),
  card('srSpringFinder', 'Spring-Finder', 'wardens', 'hero', 5, 1, { fx: [W(3), ALIGN(3, [DRAW(1)])] }),
  card('srRouteSurveyor', 'Route-Surveyor', 'wardens', 'hero', 5, 1, { fx: [W(2), ALIGN(2, [W(1)])], ...C, on: [at('turnStart', [W(2)])] }),
  card('srStoneGranary', 'Stone Granary', 'wardens', 'location', 5, 1, { fx: [W(3)], ...C, on: [at('turnStart', [W(1)]), at('hitch', [W(1)])] }),
  card('srDeepCistern', 'Deep Cistern', 'wardens', 'location', 6, 1, { ...CO, on: [at('turnStart', [W(1), IFC(6, [OMEN()])])] }),
  card('srMatriarch', 'Caravan Matriarch', 'wardens', 'hero', 6, 1, { fx: [W(3), ALIGN(2, [PER(0, { of: 'caravan' }, 3)])] }),
  card('srGateHouse', 'Gate-House', 'wardens', 'location', 6, 1, { ...CO, camels: 1, on: [at('turnStart', [W(1), IFC(6, [W(1)])])] }),
  card('srThousandCamels', 'The Thousand Camels', 'wardens', 'hero', 7, 1, { fx: [PER(3, { of: 'caravan' }, 3), ALIGN(3, [OMEN()])] }),
  card('srGrandCaravanserai', 'The Grand Caravanserai', 'wardens', 'location', 7, 1, { fx: [W(4)], ...C, camels: 1, on: [at('hitch', [W(2)])] }),
  card('srFirstWell', 'The First Well', 'wardens', 'location', 8, 1, { ...CO, camels: 1, on: [at('turnStart', [W(2)])] }),

  // ── The Dunerunners · play order and tokens: Trail, Mirage ──
  card('srDuneRunner', 'Dune Runner', 'runners', 'hero', 1, 2, { fx: [W(1), TRAIL([W(1)])] }),
  card('srMirageCaller', 'Mirage-Caller', 'runners', 'superPower', 2, 2, { fx: [MIRAGE(2)] }),
  card('srSandSkipper', 'Sand-Skipper', 'runners', 'hero', 2, 1, { fx: [W(1)], caravan: true, on: [at('play', [W(1)], { costMax: 0, house: 'runners' })] }),
  card('srOutrider', 'Outrider', 'runners', 'villain', 2, 1, { fx: [W(1), TRAIL([MIRAGE(1)])], caravan: true, on: [at('play', [W(1)], { house: 'runners' })] }),
  card('srJackal', 'Glass-Eyed Jackal', 'runners', 'villain', 3, 1, { fx: [{ k: 'power', n: 1, per: { of: 'mem', key: 'miragePlayed' }, max: 3 }] }),
  card('srWindReader', 'Wind-Reader', 'runners', 'superPower', 3, 1, { fx: [W(2)], defend: [MIRAGE(2)], caravan: true, on: [at('turnStart', [MIRAGE(1)])] }, { defense: true }),
  card('srStarCompass', 'Star-Compass', 'runners', 'equipment', 4, 1, { fx: [W(2)], caravan: true, on: [at('play', [W(1)], { house: 'runners', limit: 3 })] }),
  card('srDustDevil', 'Dust-Devil', 'runners', 'villain', 4, 1, { fx: [W(2), TOP_RAID, TRAIL([MIRAGE(1)])] }, { attack: true }),
  card('srHeatShimmer', 'Heat-Shimmer', 'runners', 'superPower', 4, 1, { fx: [MIRAGE(2), ALIGN(2, [W(1)])] }),
  card('srRoadSinger', 'Road-Singer', 'runners', 'hero', 5, 1, { fx: [W(2), TRAIL([MIRAGE(1)]), ALIGN(3, [OMEN()])] }),
  card('srMirageMarket', 'Mirage Market', 'runners', 'location', 5, 1, { caravan: true, caravanOnly: true, on: [at('play', [W(1)], { costMax: 0, house: 'runners', limit: 3 })] }),
  card('srScoutCaptain', 'Scout-Captain', 'runners', 'hero', 6, 1, { fx: [W(3), TRAIL([W(1)]), ALIGN(3, [OMEN()])] }),
  card('srLongRoad', 'The Long Road', 'runners', 'location', 7, 1, { caravan: true, caravanOnly: true, on: [at('trail', [W(1)], { limit: 3, key: 'w' }), at('trail', [OMEN()], { key: 'o' })] }),
  card('srSandstormRider', 'Sandstorm Rider', 'runners', 'hero', 8, 1, { fx: [W(4), MIRAGE(2), ALIGN(3, [OMEN()])] }),
  card('srSandStrider', 'Sand-Strider', 'runners', 'hero', 1, 2, { fx: [W(1), TRAIL([MIRAGE(1)])] }),
  card('srWhisperScout', 'Whisper-Scout', 'runners', 'hero', 2, 1, { fx: [W(1)], ...C, on: [at('hitch', [W(1)])] }),
  card('srDuneHare', 'Dune-Hare', 'runners', 'villain', 2, 1, { fx: [W(1), ALIGN(2, [W(1)])] }),
  card('srCamelRacer', 'Camel-Racer', 'runners', 'hero', 2, 1, { fx: [W(1)], ...C, on: [at('trail', [W(1)])] }),
  card('srVeilOfDust', 'Veil of Dust', 'runners', 'superPower', 2, 1, { fx: [W(1), TRAIL([W(1)])], defend: [MIRAGE(2)] }, { defense: true }),
  card('srSandViper', 'Sand-Viper Band', 'runners', 'villain', 3, 1, { fx: [W(1), THIRST_RAID, TRAIL([W(1)])] }, { attack: true }),
  card('srPathfinder', 'Pathfinder', 'runners', 'hero', 3, 1, { fx: [W(2), ALIGN(2, [W(1)])], ...C, on: [at('play', [W(1)], { house: 'runners' })] }),
  card('srMirrorDancer', 'Mirror-Dancer', 'runners', 'hero', 3, 1, { fx: [W(2)], ...C, on: [at('offer', [W(1)])] }),
  card('srTrailMarker', 'Trail-Marker', 'runners', 'equipment', 3, 1, { ...CO, on: [at('trail', [W(1)], { limit: 2 })] }),
  card('srShiftingSigns', 'Shifting Signs', 'runners', 'superPower', 3, 1, { fx: [PER(1, { of: 'mem', key: 'trail' }, 3)] }),
  card('srWindRunner', 'Wind-Runner', 'runners', 'hero', 4, 1, { fx: [W(2), TRAIL([W(2)])] }),
  card('srHoodedFalcon', 'Hooded Falcon', 'runners', 'villain', 4, 1, { fx: [W(2)], ...C, on: [at('play', [W(1)], { house: 'wardens', limit: 3 })] }),
  card('srMirageWell', 'Mirage Well', 'runners', 'equipment', 4, 1, { fx: [W(2)], ...C, on: [at('turnStart', [MIRAGE(2)])] }),
  card('srDuneCourier', 'Dune Courier', 'runners', 'hero', 4, 1, { fx: [W(2), TRAIL([W(1), DRAW(1)])] }),
  card('srSandSeer', 'Sand-Seer', 'runners', 'hero', 4, 1, { fx: [W(2)], ...C, on: [at('play', [W(1)], { costMax: 0, house: 'runners', limit: 2 })] }),
  card('srGhostCaravan', 'Ghost Caravan', 'runners', 'location', 5, 1, { ...CO, on: [at('trail', [W(1)], { key: 't' }), at('play', [W(1)], { costMax: 0, house: 'runners', key: 'm' })] }),
  card('srMirageTeller', 'Mirage-Teller', 'runners', 'hero', 5, 1, { fx: [W(3), ALIGN(3, [W(2)])] }),
  card('srGlassCaravan', 'The Glass Caravan', 'runners', 'equipment', 5, 1, { fx: [W(3)], ...C, on: [at('play', [W(1)], { house: 'runners', limit: 2 })] }),
  card('srCinderPath', 'Cinder-Path Runner', 'runners', 'hero', 5, 1, { fx: [W(3)], ...C, on: [at('offer', [W(1)], { limit: 3 })] }),
  card('srSandFox', 'The Sand-Fox', 'runners', 'villain', 5, 1, { fx: [W(3), ALIGN(2, [PER(0, { of: 'mem', key: 'miragePlayed' }, 2)])] }),
  card('srDustWalker', 'Dust-Walker', 'runners', 'hero', 6, 1, { fx: [W(4), ALIGN(2, [W(1)])] }),
  card('srMirageQueen', 'The Mirage-Queen', 'runners', 'hero', 6, 1, { fx: [W(3), MIRAGE(2), ALIGN(3, [W(1)])] }),
  card('srNightCompass', 'The Night Compass', 'runners', 'location', 6, 1, { ...CO, on: [at('trail', [W(1)], { key: 'w' }), at('trail', [IFM('trail', 3, [OMEN()])], { limit: 3, key: 'o' })] }),
  card('srWanderingOasis', 'The Wandering Oasis', 'runners', 'location', 7, 1, { ...CO, on: [at('turnStart', [MIRAGE(2)]), at('play', [W(1)], { costMax: 0, house: 'runners', limit: 2 })] }),
  card('srWindQueen', 'Queen of the Four Winds', 'runners', 'hero', 7, 1, { fx: [W(4), TRAIL([W(1)]), ALIGN(3, [OMEN()])] }),
  card('srGreatMigration', 'The Great Migration', 'runners', 'superPower', 8, 1, { fx: [W(5), MIRAGE(1), ALIGN(3, [MIRAGE(2)])] }),

  // ── The Ember Cult · burning your own cards into your Tomb: Offer ──
  card('srAshSweeper', 'Ash-Sweeper', 'embers', 'hero', 1, 2, { fx: [W(1), OFFER(1, [W(1)])] }),
  card('srPyreAcolyte', 'Pyre-Acolyte', 'embers', 'villain', 2, 2, { fx: [W(1), OFFER(2, [W(1)])] }),
  card('srEmberTender', 'Ember-Tender', 'embers', 'hero', 2, 1, { fx: [W(1)], caravan: true, on: [at('offer', [W(1)])] }),
  card('srScarabRunner', 'Scarab-Runner', 'embers', 'villain', 2, 1, { fx: [W(1), ALIGN(2, [W(1)])], caravan: true, on: [at('play', [W(1)], { house: 'embers' })] }),
  card('srCinderPriest', 'Cinder-Priest', 'embers', 'hero', 3, 1, { fx: [W(1), OFFER(3, [W(1), DRAW(1)])] }),
  card('srSootWard', 'Soot-Ward', 'embers', 'superPower', 3, 1, { fx: [W(2)], defend: [OFFER(0, [])] }, { defense: true }),
  card('srScarabCenser', 'Scarab Censer', 'embers', 'equipment', 4, 1, { fx: [W(2)], caravan: true, on: [at('offer', [W(1)], { limit: 2 })] }),
  card('srHymn', 'Hymn of the Scarab', 'embers', 'superPower', 4, 1, { fx: [{ k: 'power', n: 2, per: { of: 'crypt' }, div: 4, max: 2 }, ALIGN(3, [OMEN()])] }),
  card('srAshRaider', 'Ash-Veiled Raider', 'embers', 'villain', 4, 1, { fx: [W(2), THIRST_RAID] }, { attack: true }),
  card('srCinderPit', 'Cinder Pit', 'embers', 'location', 5, 1, { caravan: true, caravanOnly: true, on: [at('turnStart', [OFFER(2, [W(2)])])] }),
  card('srTombScribe', 'Tomb-Scribe', 'embers', 'superPower', 5, 1, { fx: [W(2)], caravan: true, on: [at('turnStart', [{ k: 'power', per: { of: 'crypt' }, div: 4, max: 2 }])] }),
  card('srBurningHour', 'The Burning Hour', 'embers', 'superPower', 6, 1, { fx: [W(3), OFFER(3, [W(2)]), ALIGN(3, [OMEN()])] }),
  card('srSunAltar', 'The Sun Altar', 'embers', 'location', 7, 1, { caravan: true, caravanOnly: true, on: [at('offer', [OMEN()], { min: 2, key: 'o' }), at('offer', [W(2)], { min: 4, key: 'w' })] }),
  card('srAshCrowned', 'The Ash-Crowned', 'embers', 'hero', 8, 1, { fx: [W(4), OFFER(5, [OMEN()]), ALIGN(3, [OMEN()])] }),
  card('srCinderChild', 'Cinder-Child', 'embers', 'hero', 1, 2, { fx: [W(1), ALIGN(2, [W(1)])] }),
  card('srSmokeVeil', 'Smoke-Veil', 'embers', 'superPower', 2, 1, { fx: [W(1), ALIGN(2, [W(1)])], defend: [OFFER(0, [])] }, { defense: true }),
  card('srTombBeetle', 'Tomb-Beetle', 'embers', 'villain', 2, 1, { fx: [W(1)], ...C, on: [at('play', [W(1)], { costMax: 0, house: 'runners' })] }),
  card('srAshGatherer', 'Ash-Gatherer', 'embers', 'hero', 2, 1, { fx: [W(1)], ...C, on: [at('turnStart', [OFFER(1, [W(1)])])] }),
  card('srKindler', 'Kindler', 'embers', 'hero', 2, 1, { fx: [W(1), OFFER(3, [DRAW(1)])] }),
  card('srIncenseBearer', 'Incense-Bearer', 'embers', 'hero', 3, 1, { fx: [W(2)], ...C, on: [at('play', [W(1)], { house: 'embers' })] }),
  card('srSmokePriest', 'Smoke-Priest', 'embers', 'villain', 3, 1, { fx: [W(1), TOP_RAID, OFFER(2, [W(1)])] }, { attack: true }),
  card('srBoneBrazier', 'Bone Brazier', 'embers', 'equipment', 3, 1, { fx: [W(2)], ...C, on: [at('offer', [W(1)], { min: 3 })] }),
  card('srPyreKeeper', 'Pyre-Keeper', 'embers', 'hero', 3, 1, { fx: [W(1), OFFER(2, [W(1)]), ALIGN(2, [W(1)])] }),
  card('srAshUrn', 'Ash-Urn', 'embers', 'equipment', 3, 1, { ...CO, on: [at('offer', [W(1)], { limit: 2 })] }),
  card('srSunBurner', 'Sun-Burner', 'embers', 'villain', 4, 1, { fx: [W(2), OFFER(3, [W(1)]), ALIGN(2, [W(1)])] }),
  card('srTombLantern', 'Tomb-Lantern', 'embers', 'equipment', 4, 1, { fx: [W(2)], ...C, on: [at('trail', [W(1)], { limit: 3 })] }),
  card('srScarabSwarm', 'Scarab Swarm', 'embers', 'villain', 4, 1, { fx: [PER(1, { of: 'mem', key: 'offer' }, 3)] }),
  card('srFireDancer', 'Fire-Dancer', 'embers', 'hero', 4, 1, { fx: [W(2), OFFER(2, [W(1)])], ...C, on: [at('offer', [W(1)])] }),
  card('srCinderJackal', 'Cinder-Jackal', 'embers', 'villain', 4, 1, { fx: [W(3), ALIGN(2, [OFFER(2, [W(1)])])] }),
  card('srEmberSaint', 'The Ember-Saint', 'embers', 'hero', 5, 1, { fx: [W(3), ALIGN(3, [OMEN()])] }),
  card('srAshPhoenix', 'Ash-Phoenix', 'embers', 'villain', 5, 1, { fx: [W(3), OFFER(4, [DRAW(1)])] }),
  card('srSunWheel', 'Sun-Wheel', 'embers', 'equipment', 5, 1, { fx: [W(3)], ...C, on: [at('turnStart', [OFFER(2, [W(1)])]), at('offer', [W(1)])] }),
  card('srDuneBurner', 'Dune-Burner', 'embers', 'villain', 5, 1, { fx: [W(3)], ...C, on: [at('play', [W(1)], { costMax: 0, house: 'runners', limit: 2 })] }),
  card('srEmbalmingHouse', 'Embalming House', 'embers', 'location', 5, 1, { fx: [W(3)], ...C, on: [at('unearth', [W(2)])] }),
  card('srHighPyre', 'The High Pyre', 'embers', 'location', 6, 1, { ...CO, on: [at('offer', [W(1)], { key: 'w' }), at('offer', [OMEN()], { min: 4, key: 'o' })] }),
  card('srOssuary', 'The Ossuary', 'embers', 'location', 6, 1, { ...CO, on: [at('turnStart', [PER(0, { of: 'crypt' }, 2, 4)])] }),
  card('srSootDjinn', 'Soot-Djinn', 'embers', 'villain', 6, 1, { fx: [W(4), OFFER(3, [W(1)]), ALIGN(3, [W(1)])] }),
  card('srPyreOfAges', 'The Pyre of Ages', 'embers', 'location', 7, 1, { ...CO, on: [at('turnStart', [OFFER(2, [W(2)])]), at('offer', [W(1)], { limit: 2 })] }),
  card('srSunPriestess', 'High Priestess of the Sun', 'embers', 'hero', 7, 1, { fx: [W(4), OFFER(4, [W(2)]), ALIGN(3, [W(1)])] }),
  card('srScarabSun', 'The Scarab Sun', 'embers', 'superPower', 8, 1, { fx: [PER(4, { of: 'crypt' }, 2, 4)] }),

  // ── The Ledger Houses · Water stored on Caravan cards: Cache, Unearth ──
  card('srCoinCounter', 'Coin-Counter', 'ledgers', 'hero', 1, 2, { fx: [W(1), ALIGN(2, [BANK(1)])] }),
  card('srSandDiver', 'Sand-Diver', 'ledgers', 'hero', 2, 2, { fx: [W(1), BANK(1)] }),
  card('srTallyClerk', 'Tally-Clerk', 'ledgers', 'hero', 2, 1, { fx: [W(1)], caravan: true, on: [at('unearth', [W(2)])] }),
  card('srPurseCutter', 'Purse-Cutter', 'ledgers', 'villain', 2, 1, { fx: [W(1), ALIGN(2, [W(1)])] }),
  card('srStrongbox', 'Strongbox Camel', 'ledgers', 'equipment', 3, 1, { fx: [W(2)], caravan: true, on: [at('turnStart', [{ k: 'cache', n: 2, bank: true, self: true }])] }),
  card('srLedgerSeal', 'Ledger-Seal', 'ledgers', 'superPower', 3, 1, { fx: [W(2)], defend: [{ k: 'cache', n: 2, bank: true }] }, { defense: true }),
  card('srDuneSmuggler', 'Dune Smuggler', 'ledgers', 'villain', 3, 1, { fx: [W(2), ALIGN(2, [CACHE(1)])] }),
  card('srFalseFloor', 'Smuggler\'s False Floor', 'ledgers', 'equipment', 4, 1, { fx: [W(2), TOP_RAID, CACHE(1)] }, { attack: true }),
  card('srTreasurer', 'Treasurer', 'ledgers', 'hero', 3, 1, { fx: [W(2), UNEARTH] }),
  card('srCountingHouse', 'Counting House', 'ledgers', 'equipment', 5, 1, { fx: [W(2)], caravan: true, on: [at('cache', [W(1)], { limit: 2 })] }),
  card('srHouseOfScales', 'The House of Scales', 'ledgers', 'location', 6, 1, { caravan: true, caravanOnly: true, use: { cost: { k: 'none' }, ops: [UNEARTH, { k: 'if', c: { mem: 'unearthLast', min: 5 }, then: [OMEN()] }], label: 'The House of Scales: Unearth' } }),
  card('srGoldscale', 'Goldscale Factor', 'ledgers', 'hero', 6, 1, { fx: [W(3), UNEARTH, ALIGN(3, [OMEN()])] }),
  card('srVaultKey', 'The Vault-Key', 'ledgers', 'equipment', 7, 1, { fx: [W(3), OMEN(), UNEARTH] }),
  card('srGreatVault', 'The Great Vault', 'ledgers', 'location', 8, 1, { caravan: true, caravanOnly: true, on: [at('turnStart', [{ k: 'cache', n: 2, bank: true, self: true }]), at('unearth', [OMEN()], { min: 6 })] }),
  card('srTallystick', 'Tallystick', 'ledgers', 'equipment', 1, 2, { fx: [W(1)], ...C, on: [at('turnStart', [BANKSELF(1)])] }),
  card('srMoneyChanger', 'Money-Changer', 'ledgers', 'hero', 2, 1, { fx: [W(1)], ...C, on: [at('offer', [W(2)])] }),
  card('srSaltWeigher', 'Salt-Weigher', 'ledgers', 'hero', 2, 1, { fx: [W(1), ALIGN(2, [UNEARTH])] }),
  card('srBondedGuard', 'Bonded Guard', 'ledgers', 'superPower', 2, 1, { fx: [W(1), CACHE(1)], defend: [BANK(2)] }, { defense: true }),
  card('srCamelBroker', 'Camel-Broker', 'ledgers', 'villain', 2, 1, { fx: [W(1)], ...C, on: [at('hitch', [W(2)])] }),
  card('srSpiceTrader', 'Spice-Trader', 'ledgers', 'hero', 3, 1, { fx: [W(2), ALIGN(2, [UNEARTH])] }),
  card('srBuriedJar', 'Buried Jar', 'ledgers', 'equipment', 3, 1, { fx: [W(2)], ...C, on: [at('play', [W(1)], { house: 'wardens' })] }),
  card('srSmugglersMap', 'Smuggler\'s Map', 'ledgers', 'equipment', 3, 1, { fx: [W(2), ALIGN(2, [W(1)])], ...C, on: [at('cache', [W(1)])] }),
  card('srHiddenCellar', 'Hidden Cellar', 'ledgers', 'location', 4, 1, { ...CO, on: [at('cache', [W(1)], { key: 'c' }), at('unearth', [W(1)], { key: 'u' })] }),
  card('srDebtCollector', 'Debt-Collector', 'ledgers', 'villain', 4, 1, { fx: [W(2), THIRST_RAID, ALIGN(2, [BANK(1)])] }, { attack: true }),
  card('srAssayer', 'Assayer', 'ledgers', 'hero', 4, 1, { fx: [PER(2, { of: 'cachedCards' }, 2)] }),
  card('srCaravanBanker', 'Caravan Banker', 'ledgers', 'hero', 4, 1, { fx: [W(2)], ...C, on: [at('unearth', [DRAW(1)], { min: 4 })] }),
  card('srSilverTongue', 'Silver-Tongue', 'ledgers', 'villain', 4, 1, { fx: [W(3), ALIGN(3, [W(1)])] }),
  card('srBullionCamel', 'Bullion Camel', 'ledgers', 'equipment', 4, 1, { fx: [W(2)], ...C, on: [at('turnStart', [PER(0, { of: 'cachedCards' }, 3)])] }),
  card('srDeadDrop', 'Dead Drop', 'ledgers', 'equipment', 4, 1, { fx: [W(2)], ...C, on: [at('play', [W(1)], { house: 'embers', limit: 3 })] }),
  card('srPaymaster', 'Paymaster', 'ledgers', 'hero', 5, 1, { fx: [W(3), UNEARTH, ALIGN(2, [W(1)])] }),
  card('srSealedTreasury', 'Sealed Treasury', 'ledgers', 'location', 5, 1, { ...CO, on: [at('turnStart', [BANKSELF(2)])] }),
  card('srWaterBroker', 'Water-Broker', 'ledgers', 'villain', 5, 1, { fx: [W(3), CACHE(1), ALIGN(3, [UNEARTH])] }),
  card('srCaravanPurser', 'Caravan Purser', 'ledgers', 'hero', 5, 1, { fx: [W(3)], ...C, on: [at('unearth', [W(2)], { min: 4 })] }),
  card('srMerchantPrince', 'Merchant-Prince', 'ledgers', 'hero', 6, 1, { fx: [W(4), ALIGN(3, [OMEN()])] }),
  card('srAssayHall', 'The Assay-Hall', 'ledgers', 'location', 6, 1, { ...CO, on: [at('cache', [W(1)], { key: 'w' }), at('unearth', [OMEN()], { min: 4, key: 'o' })] }),
  card('srSpiceCaravan', 'Spice Caravan', 'ledgers', 'equipment', 6, 1, { fx: [W(3)], ...C, on: [at('turnStart', [W(2)])] }),
  card('srSaltMerchant', 'Salt-Merchant', 'ledgers', 'hero', 6, 1, { fx: [W(4), ALIGN(2, [UNEARTH])] }),
  card('srBuriedTreasury', 'The Buried Treasury', 'ledgers', 'location', 7, 1, { ...CO, on: [at('turnStart', [BANKSELF(2)]), at('unearth', [W(2)])] }),
  card('srGildedThrone', 'The Gilded Throne', 'ledgers', 'equipment', 7, 1, { fx: [W(4), UNEARTH, ALIGN(3, [W(1)])] }),
  card('srSaltKingsHoard', 'The Salt King\'s Hoard', 'ledgers', 'superPower', 8, 1, { fx: [W(5), UNEARTH, ALIGN(3, [BANK(2)])] }),

  // ── Pair cards: the four neighbouring shells ──
  // Wardens + Dunerunners, "The Long Column"
  card('srColumnDrummer', 'Column Drummer', 'wardens', 'hero', 2, 1, { pair: 'runners', fx: [W(1), TRAIL([W(1)])], caravan: true, on: [at('play', [W(1)], { costMax: 1, limit: 2 })] }),
  card('srBeaconTower', 'Beacon Tower', 'wardens', 'location', 5, 1, { pair: 'runners', caravan: true, caravanOnly: true, camels: 1, on: [at('play', [W(1)], { house: 'runners', limit: 2 })] }),
  // Dunerunners + Embers, "Ashes of Mirage"
  card('srMiragePyre', 'Mirage Pyre', 'runners', 'superPower', 3, 1, { pair: 'embers', fx: [W(1), MIRAGE(1), OFFER(0, [W(1)])] }),
  card('srAshDancer', 'Ash-Mirage Dancer', 'runners', 'hero', 4, 1, { pair: 'embers', fx: [W(2)], caravan: true, on: [at('offer', [MIRAGE(1)])] }),
  // Embers + Ledgers, "Grave Goods"
  card('srEmbalmer', 'Gilded Embalmer', 'embers', 'hero', 3, 1, { pair: 'ledgers', fx: [W(1), OFFER(2, [W(1), { k: 'cache', n: 1, bank: true }])] }),
  card('srGraveGoods', 'Grave-Goods Keeper', 'embers', 'equipment', 4, 1, { pair: 'ledgers', fx: [W(2)], caravan: true, on: [at('unearth', [OFFER(2, [W(2)])])] }),
  // Ledgers + Wardens, "The Treasury Train"
  card('srTollGate', 'Toll-Gate Keeper', 'ledgers', 'hero', 3, 1, { pair: 'wardens', fx: [W(2)], caravan: true, on: [at('cache', [W(1)])] }),
  card('srTreasuryWagon', 'Treasury Wagon', 'ledgers', 'equipment', 5, 1, { pair: 'wardens', fx: [W(2)], caravan: true, on: [at('turnStart', [{ k: 'power', per: { of: 'cachedCards' }, max: 3 }])] }),
  // Wardens + Dunerunners, "The Long Column"
  card('srBellCamel', 'Bell-Camel', 'wardens', 'equipment', 3, 1, { pair: 'runners', fx: [W(1), MIRAGE(1)], ...C, on: [at('play', [W(1)], { costMax: 1 })] }),
  card('srColumnBanner', 'Banner of the Long Column', 'runners', 'location', 5, 1, { pair: 'wardens', fx: [W(3), TRAIL([W(1)])], ...C, on: [at('play', [W(1)], { costMax: 1, limit: 3 })] }),
  // Dunerunners + Embers, "Ashes of Mirage"
  card('srGlassPyre', 'Glass Pyre', 'embers', 'location', 5, 1, { pair: 'runners', ...CO, on: [at('turnStart', [MIRAGE(1)]), at('offer', [W(1)])] }),
  card('srCinderSeer', 'Cinder-Mirage Seer', 'embers', 'hero', 3, 1, { pair: 'runners', fx: [W(2), TRAIL([OFFER(1, [W(1)])])] }),
  // Embers + Ledgers, "Grave Goods"
  card('srTombRobber', 'Tomb-Robber', 'ledgers', 'villain', 3, 1, { pair: 'embers', fx: [W(2), OFFER(2, [BANK(1)])] }),
  card('srMortuaryVault', 'Mortuary Vault', 'ledgers', 'location', 4, 1, { pair: 'embers', ...CO, on: [at('unearth', [{ k: 'devour', n: 3, from: 'caravan', then: [W(2)] }])] }),
  // Ledgers + Wardens, "The Treasury Train"
  card('srStrongroomGate', 'Strongroom Gate', 'wardens', 'location', 5, 1, { pair: 'ledgers', ...CO, camels: 1, on: [at('cache', [W(1)], { limit: 2 })] }),
  card('srTollRoadWarden', 'Toll-Road Warden', 'wardens', 'hero', 3, 1, { pair: 'ledgers', fx: [W(1), CACHE(1)], ...C, on: [at('turnStart', [BANK(1)])] }),

  // ── Pair cards: the two non-neighbouring shells (across the ring) ──
  // Wardens + Embers, "Funeral Procession"
  card('srFuneralCaravan', 'Funeral Caravan', 'wardens', 'location', 5, 1, { pair: 'embers', ...CO, camels: 1, on: [at('offer', [W(1)])] }),
  card('srBoneDrover', 'Bone-Drover', 'embers', 'hero', 4, 1, { pair: 'wardens', fx: [W(2), OFFER(1, [W(1), IFC(4, [W(1)])])] }),
  // Dunerunners + Ledgers, "Smuggler's Run"
  card('srNightSmuggler', 'Night-Smuggler', 'runners', 'villain', 2, 1, { pair: 'ledgers', fx: [W(1), TRAIL([CACHE(1)])] }),
  card('srSmugglersLantern', 'Smuggler\'s Lantern', 'ledgers', 'equipment', 4, 1, { pair: 'runners', fx: [W(2)], ...C, on: [at('trail', [CACHE(1)], { limit: 3 })] }),
]

// ── Starters and stacks ─────────────────────────────────────────────────────────────────────────────────────────

const plain = (id: string, name: string, type: DcCardType, cost: number, vp: number, copies: number, text: string, fx: WlOp[], colour: WlColour = 'wardens'): DcCard =>
  ({ id, name, type, cost, vp, copies, text, wl: { colour, fx } })
/** Starters, Thirst and Waterskins have no House: `wl.colour` is a placeholder the House rules never read (saltroad.ts
 *  houseOf gives them none). */
export const SR_RATION = plain('srRation', 'Ration', 'starter', 0, 0, 70, '+1 Water.', [W(1)])
export const SR_DUST = plain('srDust', 'Dust', 'starter', 0, 0, 30, '', [])
export const SR_THIRST = plain('srThirst', 'Thirst', 'weakness', 0, -1, 20, '-1 Legend at the end of the game.', [])
export const SR_WATERSKIN = plain('srWaterskin', 'Waterskin', 'superPower', 3, 0, 16, '+2 Water.', [W(2)])
/** The Mirage: cost 0, a Dunerunner card; at the end of the turn it goes back to the stack (an Offered one too). */
export const SR_MIRAGE = plain('srMirage', 'Mirage', 'superPower', 0, 0, 20, '+1 Water.\nAt the end of the turn it goes back to the stack.', [W(1)], 'runners')
/** Cards with no House (Align, Trail and the House cap pass them by). */
export const SR_NO_HOUSE = new Set(['srRation', 'srDust', 'srThirst', 'srWaterskin'])

// ── Calamities ──────────────────────────────────────────────────────────────────────────────────────────────────

/** A Calamity taken as a weapon (into your deck) is worth this much Legend. */
export const SR_WEAPON_LEGEND = 1
/** A Calamity: its effect as a weapon (text written from the data), what its passive does while it is risen, its Rising. */
const calamity = (id: string, name: string, cost: number, toll: number, legend: number, risen: string, rising: string, wl: Omit<WlInfo, 'colour' | 'toll' | 'risen'>, colour: SrHouse): DcCard =>
  ({ id, name, type: 'villain', cost, vp: legend, copies: 1, superVillain: true,
    // Trophy or Weapon is a known rule (the Helper's Calamities tip), not a line on every card (the user, 2026-12-06)
    text: `${srText(wl)}\nWhile risen: ${risen}`,
    firstAppearance: rising, wl: { colour, toll, risen, ...wl } })
const THIRST: WlFoeOp[] = [{ k: 'weakness' }]

/** The ten Calamities, each with a passive while risen (src/utils/dc/wolPassives.ts): the Sphinx risen first, five of the
 *  other nine shuffled under it. */
export const SR_CALAMITIES: DcCard[] = [
  calamity('srcSphinx', 'The Sleeping Sphinx of Amaru', 7, 1, 4, 'The Riddle. Each player\'s first Align line each turn also gives +1 Water.', '', { fx: [W(3)] }, 'wardens'),
  calamity('srcGhulrath', 'Ghulrath the Dune-Wyrm', 8, 1, 5, 'The Bazaar has 4 cards. Swept cards go under it; whoever beats it takes 2 of them (the rest go home, or to the bottom of the Road).', 'Takes a random card from each hand and puts it under itself.', { fx: [W(4), ALIGN(3, [DRAW(1)])], fa: [{ k: 'hoardSteal' }] }, 'wardens'),
  calamity('srcThirstMother', 'The Thirst-Mother', 8, 1, 5, 'Playing a Thirst gives +2 Water and passes it to the player on your left.', 'Each player gains a Thirst.', { fx: [W(3), OFFER(3, [W(2)])], fa: THIRST }, 'embers'),
  calamity('srcGluttonSands', 'The Glutton Sands', 9, 1, 5, 'Once a turn, destroy a card in your hand for +3 Water. It costs 1 more each time anyone does.', 'Each player puts the top card of their deck into their Tomb.', { fx: [W(4), OFFER(3, [W(2)])], fa: [{ k: 'buryTop' }] }, 'embers'),
  calamity('srcSethakar', 'Sethakar, the King Under the Dune', 9, 1, 5, 'Anyone may buy a card from any Tomb at its cost. A foe\'s Tomb pays its owner 1 Legend.', 'Each player may Offer a card from their hand.', { fx: [W(4), CACHE(2)], fa: [{ k: 'offerHand' }] }, 'ledgers'),
  calamity('srcTollDjinn', 'The Toll-Djinn', 10, 1, 6, 'Every 5th Water you make goes to the foe with the least Legend (if you have more), paid at the start of their next turn.', 'Each player puts a card from their hand on top of their deck.', { fx: [W(4), UNEARTH], fa: [{ k: 'topdeckHand' }] }, 'ledgers'),
  calamity('srcZahir', 'Zahir, Djinn-King of Brass', 11, 1, 6, 'Costs 2 less for each House in which you met Align 3 this turn.', 'Each player gains a Thirst.', { fx: [W(4), MIRAGE(2)], fa: THIRST }, 'runners'),
  calamity('srcHathrax', 'Hathrax the Sun-Eater', 11, 1, 6, 'End a turn having made more than 12 Water: destroy the dearest card you bought or gained that turn (never a Thirst, a Mirage or a Calamity).', 'Each player sends one of their Caravan cards to their discard pile.', { fx: [W(4), OFFER(4, [OMEN(2)])], fa: [{ k: 'sendAwayCaravan' }] }, 'embers'),
  calamity('srcUlQamar', 'Ul-Qamar, the Mirage City', 11, 1, 6, 'Each player uses the Boon of the player on their left in place of their own. A Boon its owner hasn\'t unlocked stays locked.', 'Each player gains a Thirst.', { fx: [W(3), MIRAGE(2), TRAIL([OMEN()])], fa: THIRST }, 'runners'),
  calamity('srcSimoom', 'The Simoom, Storm That Walks', 10, 1, 7, 'It has 10 health per player: strike it with Water, and the damage stays. When it falls, the other players tied for the most damage get 3 Legend.', 'Each player gains a Thirst.', { fx: [W(5)], fa: THIRST }, 'wardens'),
]
/** How many Calamities a game uses: the Sphinx and five more (P4: 8 ran games to 25 rounds). */
export const SR_CALAMITIES_IN_GAME = 6

// ── Caravan Masters: Vows and Boons ─────────────────────────────────────────────────────────────────────────────

/** A Vow: a requirement on the House's engine. `turn`: within one turn; `game`: over the game; `state`: at once. */
export type SrVowKind = 'caravanAt' | 'hitchGame' | 'trailTurn' | 'trailGame' | 'mirageTurn' | 'playTurn' | 'tombAt' | 'offerCost' | 'offerTurn' | 'cachedAt' | 'cacheGame'
export interface SrVow { kind: SrVowKind; n: number; text: string }
export interface SrMaster extends WlHero { vow: SrVow; boon: string }

const boon = (id: string, name: string, house: SrHouse, text: string, wl: Omit<WlInfo, 'colour'>): DcCard =>
  ({ id, name, type: 'hero', cost: 0, vp: 0, copies: 1, ongoing: true, text: `Boon: ${text}`, wl: { colour: house, ...wl } })

/** The Boons: each Master's card, locked beside them until the Vow is kept, then in play for the rest of the game. It
 *  can't be bought, destroyed or knocked out, and it takes no camel. */
export const SR_BOONS: DcCard[] = [
  boon('srbHadra', 'Hadra Stonewell', 'wardens', '+1 camel. The first card you hitch each turn: +1 Water.', { camels: 1, on: [at('hitch', [W(1)])] }),
  boon('srbTamun', 'Old Tamun of the Seven Wells', 'wardens', 'The first time you hitch each turn, +1 Omen.', { on: [at('hitch', [OMEN()])] }),
  boon('srbSefa', 'Sefa Quickfoot', 'runners', 'Your first Trail each turn also gives +1 Water.', { on: [at('trail', [W(1)])] }),
  boon('srbIlun', 'Ilun the Mirage-Weaver', 'runners', 'At the start of your turn, Mirage 1.', { on: [at('turnStart', [MIRAGE(1)])] }),
  boon('srbKesh', 'Kesh of the Long Road', 'runners', 'Once each turn, return another Dunerunner card you played this turn to your hand.', { use: { cost: { k: 'none' }, ops: [{ k: 'recall', house: 'runners' }], label: 'Kesh: a Dunerunner card you played back to your hand' } }),
  boon('srbNakhet', 'Nakhet Ashveil', 'embers', 'The first time you Offer each turn, draw a card.', { on: [at('offer', [DRAW(1)])] }),
  boon('srbOmbe', 'Ombe, Scarab Priestess', 'embers', 'Your Offer lines happen if the card cost 2 less.', { devourLess: 2 }),
  boon('srbIshkar', 'Ishkar the Pyre-Sworn', 'embers', 'At the start of your turn, +1 Water for every 3 cards in your Tomb (up to +2).', { on: [at('turnStart', [{ k: 'power', per: { of: 'crypt' }, div: 3, max: 2 }])] }),
  boon('srbMerit', 'Merit Goldscale', 'ledgers', 'Each time you Cache, Cache 1 more from the bank (twice a turn).', { on: [at('cache', [{ k: 'cache', n: 1, bank: true }], { limit: 2 })] }),
  boon('srbVizier', 'The Vizier of Scales', 'ledgers', 'Once each turn, you may Unearth. If you Unearthed 5 or more, +1 Omen.', { use: { cost: { k: 'none' }, ops: [UNEARTH, { k: 'if', c: { mem: 'unearthLast', min: 5 }, then: [OMEN()] }], label: 'The Vizier of Scales: Unearth' } }),
]

const master = (id: string, name: string, house: SrHouse, cmd: string, vow: SrVow): SrMaster => {
  const b = SR_BOONS.find(x => x.id === cmd)!
  return { id, name, text: `Vow: ${vow.text}\n${b.text}`, wl: { colour: house, on: [] }, cmd, vow, boon: b.text.replace(/^Boon: /, '') }
}

/** Ten Caravan Masters, drafted (players + 1 on the rack) or dealt. The Vows are sized to be kept around turns 4 to 8. */
export const SR_MASTERS: SrMaster[] = [
  master('srmHadra', 'Hadra Stonewell', 'wardens', 'srbHadra', { kind: 'caravanAt', n: 4, text: 'Have 4 cards in your Caravan at once.' }),
  master('srmTamun', 'Old Tamun of the Seven Wells', 'wardens', 'srbTamun', { kind: 'hitchGame', n: 5, text: 'Hitch your 5th card of the game.' }),
  master('srmSefa', 'Sefa Quickfoot', 'runners', 'srbSefa', { kind: 'trailGame', n: 2, text: 'Meet Trail 2 times in the game.' }),
  master('srmIlun', 'Ilun the Mirage-Weaver', 'runners', 'srbIlun', { kind: 'mirageTurn', n: 2, text: 'Play 2 Mirages in one turn.' }),
  master('srmKesh', 'Kesh of the Long Road', 'runners', 'srbKesh', { kind: 'playTurn', n: 6, text: 'Play 6 cards in one turn.' }),
  master('srmNakhet', 'Nakhet Ashveil', 'embers', 'srbNakhet', { kind: 'tombAt', n: 7, text: 'Have 7 cards in your Tomb.' }),
  master('srmOmbe', 'Ombe, Scarab Priestess', 'embers', 'srbOmbe', { kind: 'offerCost', n: 4, text: 'Offer a card costing 4 or more.' }),
  master('srmIshkar', 'Ishkar the Pyre-Sworn', 'embers', 'srbIshkar', { kind: 'offerTurn', n: 2, text: 'Offer 2 times in one turn.' }),
  master('srmMerit', 'Merit Goldscale', 'ledgers', 'srbMerit', { kind: 'cachedAt', n: 3, text: 'Have 3 Water Cached at once.' }),
  master('srmVizier', 'The Vizier of Scales', 'ledgers', 'srbVizier', { kind: 'cacheGame', n: 4, text: 'Cache 4 times in the game.' }),
]

/** Every Saltroad card, by id. */
export const SR_ALL: DcCard[] = [...SR_MAIN_DECK, ...SR_CALAMITIES, ...SR_BOONS, SR_RATION, SR_DUST, SR_THIRST, SR_WATERSKIN, SR_MIRAGE]
