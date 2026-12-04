// Saltroad: our own world on the War of Light engine, played in place of its cards (docs/games/dc-saltroad.md). Four
// merchant Houses in a ring (Wardens → Dunerunners → Embers → Ledgers → Wardens), each with its keyword; every player
// a Caravan Master whose Boon unlocks when their Vow is kept. Every card's effect is data (`wl`), run by
// src/utils/dc/wol.ts and src/utils/dc/saltroad.ts; the text says the same. Ids start with `sr`.
//
// Engine words → Saltroad's: Power → Water, VP → Legend, Super-Villain → Calamity, First Appearance → Rising, hero →
// Wayfarer, villain → Outlaw, superPower → Rite, equipment → Wares, location → Oasis, Kick → Waterskin, Weakness →
// Thirst, Punch / Vulnerability → Ration / Dust, Attack / Defense → Raid / Ward, Crypt → Tomb, Line-Up → Bazaar.
//
// Phase 1 (P1): 64 designs, 72 copies in the Road; four Calamities, no passives yet.
//
// Type imports only: dcWolCards.ts imports this file's values, so a value import back would be circular.
import type { DcCard, DcCardType } from '../types/dc'
import type { WlColour, WlHero, WlInfo, WlOp, WlTrigger } from './dcWolCards'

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
/** Printed Legend by cost: 0 at 1-4, 1 at 5-6, 2 at 7-8. */
const legendOf = (cost: number) => (cost >= 7 ? 2 : cost >= 5 ? 1 : 0)
const card = (id: string, name: string, house: SrHouse, type: DcCardType, cost: number, copies: number, text: string, wl: Omit<WlInfo, 'colour'>, o: Opt = {}): DcCard => ({
  id, name, type, cost, vp: legendOf(cost), copies, text,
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
const at = (when: WlTrigger['when'], ops: WlOp[], o: Omit<WlTrigger, 'when' | 'ops'> = {}): WlTrigger => ({ when, ops, ...o })
const WARD = 'Ward — Discard this to avoid a Raid; then '
const ONLY = 'Caravan only. '

/** The Road: the four Houses' cards and the pair cards. */
export const SR_MAIN_DECK: DcCard[] = [
  // ── Wardens of the Stone Well · the Caravan itself: camels, hitch payoffs ──
  card('srTentPegger', 'Tent-Pegger', 'wardens', 'hero', 1, 2, '+1 Water.\nAlign 2 — +1 Water.', { fx: [W(1), ALIGN(2, [W(1)])] }),
  card('srWellDigger', 'Well-Digger', 'wardens', 'hero', 2, 2, '+2 Water.\nCaravan — At the start of your turn, +1 Water.', { fx: [W(2)], caravan: true, on: [at('turnStart', [W(1)])] }),
  card('srWellMason', 'Well-Mason', 'wardens', 'hero', 2, 1, '+1 Water.\nCaravan — When you hitch another card, +1 Water (once a turn).', { fx: [W(1)], caravan: true, on: [at('hitch', [W(1)])] }),
  card('srWaterBearer', 'Water-Bearer', 'wardens', 'hero', 1, 1, '+1 Water.\nCaravan — Whenever you play a card costing 1 or less, +1 Water (once a turn).', { fx: [W(1)], caravan: true, on: [at('play', [W(1)], { costMax: 1 })] }),
  card('srLeadCamel', 'Lead Camel', 'wardens', 'equipment', 3, 1, '+2 Water.\nCaravan — Whenever you play a card costing 1 or less, +1 Water (up to 3 times a turn).', { fx: [W(2)], caravan: true, on: [at('play', [W(1)], { costMax: 1, limit: 3 })] }),
  card('srShadeCloth', 'Shade-Cloth Ward', 'wardens', 'superPower', 3, 1, `+2 Water.\n${WARD}you may hitch it.\nCaravan — At the start of your turn, +1 Water.`, { fx: [W(2)], defend: [{ k: 'hitchSelf' }], caravan: true, on: [at('turnStart', [W(1)])] }, { defense: true }),
  card('srHitchingPost', 'Hitching Post', 'wardens', 'equipment', 4, 1, '+2 Water, and +1 Water for each card in your Caravan (up to +2).', { fx: [{ k: 'power', n: 2, per: { of: 'caravan' }, max: 2 }] }),
  card('srCaravanMarshal', 'Caravan Marshal', 'wardens', 'hero', 4, 1, '+2 Water.\nAlign 3 — +1 Omen.', { fx: [W(2), ALIGN(3, [OMEN()])] }),
  card('srWellbreaker', 'Wellbreaker', 'wardens', 'villain', 4, 1, '+2 Water.\nRaid: each foe puts a card from their hand on top of their deck.', { fx: [W(2), TOP_RAID] }, { attack: true }),
  card('srCaravanserai', 'Caravanserai Gate', 'wardens', 'location', 5, 1, `${ONLY}While this is in your Caravan, you have 1 more camel. The first time you hitch a card each turn, +1 Water.`, { caravan: true, caravanOnly: true, camels: 1, on: [at('hitch', [W(1)])] }),
  card('srWaystone', 'Waystone Shrine', 'wardens', 'superPower', 5, 1, '+3 Water.\nCaravan — At the start of your turn, +1 Water for every 2 cards in your Caravan (up to +2).', { fx: [W(3)], caravan: true, on: [at('turnStart', [{ k: 'power', per: { of: 'caravan', self: true }, div: 2, max: 2 }])] }),
  card('srWellKeeper', 'Keeper of the Stone Well', 'wardens', 'hero', 6, 1, '+2 Water, and +1 Water for each card in your Caravan (up to +3).', { fx: [{ k: 'power', n: 2, per: { of: 'caravan' }, max: 3 }] }),
  card('srSevenWells', 'The Seven Wells', 'wardens', 'location', 7, 1, `${ONLY}At the start of your turn, +1 Water for each other card in your Caravan (up to +4), and +1 Omen if you have 5 or more cards in your Caravan.`, { caravan: true, caravanOnly: true, on: [at('turnStart', [{ k: 'power', per: { of: 'caravan' }, max: 4 }, { k: 'if', c: { caravan: 5 }, then: [OMEN()] }])] }),
  card('srGreatCaravan', 'The Great Caravan', 'wardens', 'hero', 8, 1, '+4 Water and +1 Omen.\nAlign 3 — +1 Omen.', { fx: [W(4), OMEN(), ALIGN(3, [OMEN()])] }),

  // ── The Dunerunners · play order and tokens: Trail, Mirage ──
  card('srDuneRunner', 'Dune Runner', 'runners', 'hero', 1, 2, '+1 Water.\nTrail — +1 Water.', { fx: [W(1), TRAIL([W(1)])] }),
  card('srMirageCaller', 'Mirage-Caller', 'runners', 'superPower', 2, 2, 'Mirage 2.', { fx: [MIRAGE(2)] }),
  card('srSandSkipper', 'Sand-Skipper', 'runners', 'hero', 2, 1, '+1 Water.\nCaravan — Whenever you play a Mirage, +1 Water (once a turn).', { fx: [W(1)], caravan: true, on: [at('play', [W(1)], { costMax: 0, house: 'runners' })] }),
  card('srOutrider', 'Outrider', 'runners', 'villain', 2, 1, '+1 Water.\nTrail — Mirage 1.\nCaravan — Whenever you play a Dunerunner card, +1 Water (once a turn).', { fx: [W(1), TRAIL([MIRAGE(1)])], caravan: true, on: [at('play', [W(1)], { house: 'runners' })] }),
  card('srJackal', 'Glass-Eyed Jackal', 'runners', 'villain', 3, 1, '+1 Water, and +1 Water for each Mirage you\'ve played this turn (up to +3).', { fx: [{ k: 'power', n: 1, per: { of: 'mem', key: 'miragePlayed' }, max: 3 }] }),
  card('srWindReader', 'Wind-Reader', 'runners', 'superPower', 3, 1, `+2 Water.\n${WARD}Mirage 2.\nCaravan — At the start of your turn, Mirage 1.`, { fx: [W(2)], defend: [MIRAGE(2)], caravan: true, on: [at('turnStart', [MIRAGE(1)])] }, { defense: true }),
  card('srStarCompass', 'Star-Compass', 'runners', 'equipment', 4, 1, '+2 Water.\nCaravan — Whenever you play a Dunerunner card, +1 Water (up to 3 times a turn).', { fx: [W(2)], caravan: true, on: [at('play', [W(1)], { house: 'runners', limit: 3 })] }),
  card('srDustDevil', 'Dust-Devil', 'runners', 'villain', 4, 1, '+2 Water.\nRaid: each foe puts a card from their hand on top of their deck.\nTrail — +1 Water.', { fx: [W(2), TOP_RAID, TRAIL([W(1)])] }, { attack: true }),
  card('srHeatShimmer', 'Heat-Shimmer', 'runners', 'superPower', 4, 1, 'Mirage 2.\nAlign 2 — +1 Water.', { fx: [MIRAGE(2), ALIGN(2, [W(1)])] }),
  card('srRoadSinger', 'Road-Singer', 'runners', 'hero', 5, 1, '+2 Water.\nTrail — Mirage 1.\nAlign 3 — +1 Omen.', { fx: [W(2), TRAIL([MIRAGE(1)]), ALIGN(3, [OMEN()])] }),
  card('srMirageMarket', 'Mirage Market', 'runners', 'location', 5, 1, `${ONLY}Whenever you play a Mirage, +1 Water (up to 3 times a turn).`, { caravan: true, caravanOnly: true, on: [at('play', [W(1)], { costMax: 0, house: 'runners', limit: 3 })] }),
  card('srScoutCaptain', 'Scout-Captain', 'runners', 'hero', 6, 1, '+3 Water.\nTrail — +1 Water.\nAlign 3 — +1 Omen.', { fx: [W(3), TRAIL([W(1)]), ALIGN(3, [OMEN()])] }),
  card('srLongRoad', 'The Long Road', 'runners', 'location', 7, 1, `${ONLY}Whenever you meet Trail, +1 Water (up to 3 times a turn). The first time each turn, also +1 Omen.`, { caravan: true, caravanOnly: true, on: [at('trail', [W(1)], { limit: 3, key: 'w' }), at('trail', [OMEN()], { key: 'o' })] }),
  card('srSandstormRider', 'Sandstorm Rider', 'runners', 'hero', 8, 1, '+4 Water. Mirage 2.\nAlign 3 — +1 Omen.', { fx: [W(4), MIRAGE(2), ALIGN(3, [OMEN()])] }),

  // ── The Ember Cult · burning your own cards into your Tomb: Offer ──
  card('srAshSweeper', 'Ash-Sweeper', 'embers', 'hero', 1, 2, '+1 Water.\nOffer 1 — +1 Water.', { fx: [W(1), OFFER(1, [W(1)])] }),
  card('srPyreAcolyte', 'Pyre-Acolyte', 'embers', 'villain', 2, 2, '+1 Water.\nOffer 2 — +2 Water.', { fx: [W(1), OFFER(2, [W(2)])] }),
  card('srEmberTender', 'Ember-Tender', 'embers', 'hero', 2, 1, '+1 Water.\nCaravan — When you Offer, +1 Water (once a turn).', { fx: [W(1)], caravan: true, on: [at('offer', [W(1)])] }),
  card('srScarabRunner', 'Scarab-Runner', 'embers', 'villain', 2, 1, '+1 Water.\nAlign 2 — +1 Water.\nCaravan — Whenever you play an Ember card, +1 Water (once a turn).', { fx: [W(1), ALIGN(2, [W(1)])], caravan: true, on: [at('play', [W(1)], { house: 'embers' })] }),
  card('srCinderPriest', 'Cinder-Priest', 'embers', 'hero', 3, 1, '+1 Water.\nOffer 3 — +1 Water and draw a card.', { fx: [W(1), OFFER(3, [W(1), DRAW(1)])] }),
  card('srSootWard', 'Soot-Ward', 'embers', 'superPower', 3, 1, `+2 Water.\n${WARD}Offer.`, { fx: [W(2)], defend: [OFFER(0, [])] }, { defense: true }),
  card('srScarabCenser', 'Scarab Censer', 'embers', 'equipment', 4, 1, '+2 Water.\nCaravan — When you Offer, +1 Water (up to 3 times a turn).', { fx: [W(2)], caravan: true, on: [at('offer', [W(1)], { limit: 3 })] }),
  card('srHymn', 'Hymn of the Scarab', 'embers', 'superPower', 4, 1, '+2 Water, and +1 Water for every 4 cards in your Tomb (up to +2).\nAlign 3 — +1 Omen.', { fx: [{ k: 'power', n: 2, per: { of: 'crypt' }, div: 4, max: 2 }, ALIGN(3, [OMEN()])] }),
  card('srAshRaider', 'Ash-Veiled Raider', 'embers', 'villain', 4, 1, '+2 Water.\nRaid: each foe gains a Thirst.', { fx: [W(2), THIRST_RAID] }, { attack: true }),
  card('srCinderPit', 'Cinder Pit', 'embers', 'location', 5, 1, `${ONLY}At the start of your turn, Offer 2 — +2 Water.`, { caravan: true, caravanOnly: true, on: [at('turnStart', [OFFER(2, [W(2)])])] }),
  card('srTombScribe', 'Tomb-Scribe', 'embers', 'superPower', 5, 1, '+2 Water.\nCaravan — At the start of your turn, +1 Water for every 4 cards in your Tomb (up to +2).', { fx: [W(2)], caravan: true, on: [at('turnStart', [{ k: 'power', per: { of: 'crypt' }, div: 4, max: 2 }])] }),
  card('srBurningHour', 'The Burning Hour', 'embers', 'superPower', 6, 1, '+3 Water.\nOffer 3 — +2 Water.\nAlign 3 — +1 Omen.', { fx: [W(3), OFFER(3, [W(2)]), ALIGN(3, [OMEN()])] }),
  card('srSunAltar', 'The Sun Altar', 'embers', 'location', 7, 1, `${ONLY}The first time you Offer each turn, +1 Omen. When you Offer a card costing 4 or more, +2 Water (once a turn).`, { caravan: true, caravanOnly: true, on: [at('offer', [OMEN()], { key: 'o' }), at('offer', [W(2)], { min: 4, key: 'w' })] }),
  card('srAshCrowned', 'The Ash-Crowned', 'embers', 'hero', 8, 1, '+4 Water.\nOffer 5 — +1 Omen.\nAlign 3 — +1 Omen.', { fx: [W(4), OFFER(5, [OMEN()]), ALIGN(3, [OMEN()])] }),

  // ── The Ledger Houses · Water stored on Caravan cards: Cache, Unearth ──
  card('srCoinCounter', 'Coin-Counter', 'ledgers', 'hero', 1, 2, '+1 Water.\nAlign 2 — Cache 1.', { fx: [W(1), ALIGN(2, [CACHE(1)])] }),
  card('srSandDiver', 'Sand-Diver', 'ledgers', 'hero', 2, 2, '+1 Water. Cache 1.', { fx: [W(1), CACHE(1)] }),
  card('srTallyClerk', 'Tally-Clerk', 'ledgers', 'hero', 2, 1, '+1 Water.\nCaravan — When you Unearth, +1 Water (once a turn).', { fx: [W(1)], caravan: true, on: [at('unearth', [W(1)])] }),
  card('srPurseCutter', 'Purse-Cutter', 'ledgers', 'villain', 2, 1, '+1 Water.\nAlign 2 — +1 Water.', { fx: [W(1), ALIGN(2, [W(1)])] }),
  card('srStrongbox', 'Strongbox Camel', 'ledgers', 'equipment', 3, 1, '+2 Water.\nCaravan — At the start of your turn, Cache 1 on this card (from the bank).', { fx: [W(2)], caravan: true, on: [at('turnStart', [{ k: 'cache', n: 1, bank: true, self: true }])] }),
  card('srLedgerSeal', 'Ledger-Seal', 'ledgers', 'superPower', 3, 1, `+2 Water.\n${WARD}Cache 2 (from the bank).`, { fx: [W(2)], defend: [{ k: 'cache', n: 2, bank: true }] }, { defense: true }),
  card('srDuneSmuggler', 'Dune Smuggler', 'ledgers', 'villain', 3, 1, '+2 Water.\nAlign 2 — Cache 1.', { fx: [W(2), ALIGN(2, [CACHE(1)])] }),
  card('srFalseFloor', 'Smuggler\'s False Floor', 'ledgers', 'equipment', 4, 1, '+2 Water.\nRaid: each foe puts a card from their hand on top of their deck.\nCache 1.', { fx: [W(2), TOP_RAID, CACHE(1)] }, { attack: true }),
  card('srTreasurer', 'Treasurer', 'ledgers', 'hero', 4, 1, '+2 Water. Unearth.', { fx: [W(2), UNEARTH] }),
  card('srCountingHouse', 'Counting House', 'ledgers', 'equipment', 5, 1, '+2 Water.\nCaravan — When you Cache, +1 Water (up to 2 times a turn).', { fx: [W(2)], caravan: true, on: [at('cache', [W(1)], { limit: 2 })] }),
  card('srHouseOfScales', 'The House of Scales', 'ledgers', 'location', 6, 1, `${ONLY}Once each turn: Unearth. If you Unearthed 5 or more, +1 Omen.`, { caravan: true, caravanOnly: true, use: { cost: { k: 'none' }, ops: [UNEARTH, { k: 'if', c: { mem: 'unearthLast', min: 5 }, then: [OMEN()] }], label: 'The House of Scales: Unearth' } }),
  card('srGoldscale', 'Goldscale Factor', 'ledgers', 'hero', 6, 1, '+3 Water. Unearth.\nAlign 3 — +1 Omen.', { fx: [W(3), UNEARTH, ALIGN(3, [OMEN()])] }),
  card('srVaultKey', 'The Vault-Key', 'ledgers', 'equipment', 7, 1, '+3 Water and +1 Omen. Unearth.', { fx: [W(3), OMEN(), UNEARTH] }),
  card('srGreatVault', 'The Great Vault', 'ledgers', 'location', 8, 1, `${ONLY}At the start of your turn, Cache 2 on this card (from the bank). When you Unearth 6 or more, +1 Omen (once a turn).`, { caravan: true, caravanOnly: true, on: [at('turnStart', [{ k: 'cache', n: 2, bank: true, self: true }]), at('unearth', [OMEN()], { min: 6 })] }),

  // ── Pair cards: the four neighbouring shells ──
  // Wardens + Dunerunners, "The Long Column"
  card('srColumnDrummer', 'Column Drummer', 'wardens', 'hero', 2, 1, '+1 Water.\nTrail — +1 Water.\nCaravan — Whenever you play a card costing 1 or less, +1 Water (up to 2 times a turn).', { pair: 'runners', fx: [W(1), TRAIL([W(1)])], caravan: true, on: [at('play', [W(1)], { costMax: 1, limit: 2 })] }),
  card('srBeaconTower', 'Beacon Tower', 'wardens', 'location', 5, 1, `${ONLY}While this is in your Caravan, you have 1 more camel. Whenever you play a Dunerunner card, +1 Water (up to 2 times a turn).`, { pair: 'runners', caravan: true, caravanOnly: true, camels: 1, on: [at('play', [W(1)], { house: 'runners', limit: 2 })] }),
  // Dunerunners + Embers, "Ashes of Mirage"
  card('srMiragePyre', 'Mirage Pyre', 'runners', 'superPower', 3, 1, '+1 Water. Mirage 1.\nOffer 0 — +1 Water.', { pair: 'embers', fx: [W(1), MIRAGE(1), OFFER(0, [W(1)])] }),
  card('srAshDancer', 'Ash-Mirage Dancer', 'runners', 'hero', 4, 1, '+2 Water.\nCaravan — When you Offer, Mirage 1 (once a turn).', { pair: 'embers', fx: [W(2)], caravan: true, on: [at('offer', [MIRAGE(1)])] }),
  // Embers + Ledgers, "Grave Goods"
  card('srEmbalmer', 'Gilded Embalmer', 'embers', 'hero', 3, 1, '+1 Water.\nOffer 2 — +1 Water and Cache 1 (from the bank).', { pair: 'ledgers', fx: [W(1), OFFER(2, [W(1), { k: 'cache', n: 1, bank: true }])] }),
  card('srGraveGoods', 'Grave-Goods Keeper', 'embers', 'equipment', 4, 1, '+2 Water.\nCaravan — When you Unearth, Offer 2 — +2 Water (once a turn).', { pair: 'ledgers', fx: [W(2)], caravan: true, on: [at('unearth', [OFFER(2, [W(2)])])] }),
  // Ledgers + Wardens, "The Treasury Train"
  card('srTollGate', 'Toll-Gate Keeper', 'ledgers', 'hero', 3, 1, '+2 Water.\nCaravan — When you Cache, +1 Water (once a turn).', { pair: 'wardens', fx: [W(2)], caravan: true, on: [at('cache', [W(1)])] }),
  card('srTreasuryWagon', 'Treasury Wagon', 'ledgers', 'equipment', 5, 1, '+2 Water.\nCaravan — At the start of your turn, +1 Water for each of your Caravan cards with Water Cached on it (up to +3).', { pair: 'wardens', fx: [W(2)], caravan: true, on: [at('turnStart', [{ k: 'power', per: { of: 'cachedCards' }, max: 3 }])] }),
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
const calamity = (id: string, name: string, cost: number, toll: number, legend: number, text: string, rising: string, wl: Omit<WlInfo, 'colour' | 'toll'>, colour: SrHouse): DcCard =>
  ({ id, name, type: 'villain', cost, vp: legend, copies: 1, superVillain: true, text: `${text}\nBeaten: a Trophy (${legend} Legend) or a Weapon in your deck (${SR_WEAPON_LEGEND} Legend).`, firstAppearance: rising, wl: { colour, toll, ...wl } })

/** The Calamities: the Sphinx risen first, the rest shuffled under it. P1 has four, none with its passive yet. */
export const SR_CALAMITIES: DcCard[] = [
  calamity('srcSphinx', 'The Sleeping Sphinx of Amaru', 11, 1, 4, '+3 Water.', '', { fx: [W(3)] }, 'wardens'),
  calamity('srcThirstMother', 'The Thirst-Mother', 12, 2, 5, '+3 Water.\nOffer 3 — +2 Water.', 'Each player gains a Thirst.', { fx: [W(3), OFFER(3, [W(2)])], fa: [{ k: 'weakness' }] }, 'embers'),
  calamity('srcTollDjinn', 'The Toll-Djinn', 14, 3, 6, '+4 Water. Unearth.', 'Each player puts a card from their hand on top of their deck.', { fx: [W(4), UNEARTH], fa: [{ k: 'topdeckHand' }] }, 'ledgers'),
  calamity('srcZahir', 'Zahir, Djinn-King of Brass', 15, 2, 6, '+4 Water. Mirage 2.', 'Each player gains a Thirst.', { fx: [W(4), MIRAGE(2)], fa: [{ k: 'weakness' }] }, 'runners'),
]
/** How many Calamities a game uses (P1: all four). */
export const SR_CALAMITIES_IN_GAME = 4

// ── Caravan Masters: Vows and Boons ─────────────────────────────────────────────────────────────────────────────

/** A Vow: a requirement on the House's engine. `turn`: within one turn; `game`: over the game; `state`: at once. */
export type SrVowKind = 'caravanAt' | 'hitchGame' | 'trailTurn' | 'mirageTurn' | 'playTurn' | 'tombAt' | 'offerCost' | 'offerTurn' | 'cachedAt' | 'unearthAt'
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
  boon('srbIshkar', 'Ishkar the Pyre-Sworn', 'embers', 'At the start of your turn, +1 Water for every 3 cards in your Tomb (up to +3).', { on: [at('turnStart', [{ k: 'power', per: { of: 'crypt' }, div: 3, max: 3 }])] }),
  boon('srbMerit', 'Merit Goldscale', 'ledgers', 'Each time you Cache, Cache 1 more from the bank (twice a turn).', { on: [at('cache', [{ k: 'cache', n: 1, bank: true }], { limit: 2 })] }),
  boon('srbVizier', 'The Vizier of Scales', 'ledgers', 'When you Unearth 5 or more: +2 Water and +1 Omen.', { on: [at('unearth', [W(2), OMEN()], { min: 5 })] }),
]

const master = (id: string, name: string, house: SrHouse, cmd: string, vow: SrVow): SrMaster => {
  const b = SR_BOONS.find(x => x.id === cmd)!
  return { id, name, text: `Vow: ${vow.text}\n${b.text}`, wl: { colour: house, on: [] }, cmd, vow, boon: b.text.replace(/^Boon: /, '') }
}

/** Ten Caravan Masters, drafted (players + 1 on the rack) or dealt. The Vows are sized to be kept around turns 4 to 8. */
export const SR_MASTERS: SrMaster[] = [
  master('srmHadra', 'Hadra Stonewell', 'wardens', 'srbHadra', { kind: 'caravanAt', n: 5, text: 'Have 5 cards in your Caravan at once.' }),
  master('srmTamun', 'Old Tamun of the Seven Wells', 'wardens', 'srbTamun', { kind: 'hitchGame', n: 6, text: 'Hitch your 6th card of the game.' }),
  master('srmSefa', 'Sefa Quickfoot', 'runners', 'srbSefa', { kind: 'trailTurn', n: 3, text: 'Meet Trail 3 times in one turn.' }),
  master('srmIlun', 'Ilun the Mirage-Weaver', 'runners', 'srbIlun', { kind: 'mirageTurn', n: 4, text: 'Play 4 Mirages in one turn.' }),
  master('srmKesh', 'Kesh of the Long Road', 'runners', 'srbKesh', { kind: 'playTurn', n: 10, text: 'Play 10 cards in one turn.' }),
  master('srmNakhet', 'Nakhet Ashveil', 'embers', 'srbNakhet', { kind: 'tombAt', n: 6, text: 'Have 6 cards in your Tomb.' }),
  master('srmOmbe', 'Ombe, Scarab Priestess', 'embers', 'srbOmbe', { kind: 'offerCost', n: 5, text: 'Offer a card costing 5 or more.' }),
  master('srmIshkar', 'Ishkar the Pyre-Sworn', 'embers', 'srbIshkar', { kind: 'offerTurn', n: 3, text: 'Offer 3 times in one turn.' }),
  master('srmMerit', 'Merit Goldscale', 'ledgers', 'srbMerit', { kind: 'cachedAt', n: 6, text: 'Have 6 Water Cached at once.' }),
  master('srmVizier', 'The Vizier of Scales', 'ledgers', 'srbVizier', { kind: 'unearthAt', n: 8, text: 'Unearth 8 or more Water at once.' }),
]

/** Every Saltroad card, by id. */
export const SR_ALL: DcCard[] = [...SR_MAIN_DECK, ...SR_CALAMITIES, ...SR_BOONS, SR_RATION, SR_DUST, SR_THIRST, SR_WATERSKIN, SR_MIRAGE]
