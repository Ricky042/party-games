// The TAP and ON pill bars' words (final_A/dc-pass, Round B 16, option E; Round W W3): each card that stays in play
// (and each Haunt in your Crypt, and a card that works from your pile) as a short name and what it does, in a few
// words. Design's own words where its frames have them (dcp-g.js, dcp-w2.js); the rest written the same way.

import { wlPoolKey } from '../../utils/dc/wolPatch'

/** [short name, what it does] by card id. A card not here shows its name in capitals and no words. */
export const PILL: Record<string, [string, string]> = {
  // the base set's Locations
  arkhamAsylum: ['ARKHAM ASYLUM', '1st Villain: draw'],
  batcave: ['THE BATCAVE', '1st Equipment: draw'],
  fortressOfSolitude: ['FORTRESS', '1st Super Power: draw'],
  titansTower: ['TITANS TOWER', '1st cost 2 or 3: draw'],
  watchtower: ['WATCHTOWER', '1st Hero: draw'],
  utilityBelt: ['UTILITY BELT', 'Equipment from pile'],
  // Blackest Night
  bnPrecognition: ['PRECOGNITION', 'Card on top: surveil 2'],
  bnTomarRe: ['TOMAR-RE', 'Surveiled = discarded'],
  bnBlackMarket: ['BLACK MARKET', 'Draw 2, discard 2'],
  bnClockTower: ['CLOCK TOWER', 'Turn start: surveil 2'],
  bnKillerCroc: ['KILLER CROC', 'Turn start: discard 1, draw 2'],
  bnMadLove: ['MAD LOVE', 'Discard: a new type from pile'],
  bnLazarusPit: ['LAZARUS PIT', 'From pile: +1'],
  bnCentralBattery: ['CENTRAL BATTERY', 'Pile cards ≤ 3 rise'],
  bnRisingDead: ['RISING DEAD', 'Destroy: rise free'],
  bnArkhamFiles: ['ARKHAM FILES', '1st discard: by its type'],
  bnSector666: ['SECTOR 666', 'Threshold at 5'],
  bnZsasz: ['ZSASZ', 'Discard: +1 Power'],
  bnKobra: ['KOBRA', 'Destroy 2 from pile: +2'],
  bnEclipso: ['ECLIPSO', 'Destroy from hand: +2 Power'],
  bnCoastCity: ['COAST CITY', '1st surveil: draw'],
  bnRyut: ['RYUT', 'Turn start: +1 per 3 in Crypt'],
  bnBlackLanternBattery: ['BL BATTERY', 'Destroy: destroy 3, draw 3'],
  bnSolarAbsorption: ['SOLAR ABSORPTION', 'Kicks give +3'],
  bnSteel: ['STEEL', '3rd Hero: a Hero from pile'],
  bnMountJustice: ['MOUNT JUSTICE', 'Discard a Hero: draw'],
  bnIcebergLounge: ['ICEBERG LOUNGE', 'Discard a Villain: gain one'],
  bnUnburied: ['UNBURIED', 'Discard: to your hand'],
  // Blackest Night's Haunts (in your Crypt)
  bnGentlemanGhost: ['GENT. GHOST', '1st from pile: +1'],
  bnUndyingWill: ['UNDYING WILL', '1st rise: draw'],
  bnBlackLanternRing: ['BL RING', 'Turn start: top card to pile'],
  bnJade: ['JADE', '1st surveil: 1 more'],
  bnVandalSavage: ['VANDAL SAVAGE', '1st Villain: +1'],
  bnSuperboy: ['SUPERBOY', '1st Hero: +1'],
  bnLostSoul: ['LOST SOUL', '1st destroy: +1'],
  doomsday: ['DOOMSDAY', '1st destroyed: +2'],
  // War of Light
  wlBookOfParallax: ['BOOK OF PARALLAX', 'Discard: +1 Power'],
  wlQward: ['QWARD', '1st discard: draw'],
  wlYellowBattery: ['YELLOW BATTERY', 'Discard 1: draw, +1'],
  wlLazarusPit: ['LAZARUS PIT', 'Each from pile: +2'],
  wlRyut: ['RYUT', 'Pile card to deck top'],
  wlScythe: ['SCYTHE', '2nd Undying a turn'],
  wlBlackBattery: ['BLACK BATTERY', 'Pile cards ≤ 3 Undying'],
  wlBloodAltar: ['BLOOD ALTAR', 'Destroy: +its cost (to 4)'],
  wlYsmault: ['YSMAULT', 'Destroy: gain one 2 dearer'],
  wlRedBattery: ['RED BATTERY', '1st destroyed: draw'],
  wlLifeEntity: ['LIFE ENTITY', '1st Resurrect: draw'],
  wlStarCity: ['STAR CITY FOREST', 'Turn start: Resurrect 2'],
  wlWhiteBattery: ['WHITE BATTERY', 'Discard: Resurrect 4'],
  wlResurrection: ['RESURRECTION', '1st destroyed: Resurrect 3'],
  wlPrecognition: ['PRECOGNITION', 'Surveil: +1 (up to 2)'],
  wlEbbingHope: ['EBBING HOPE', 'Turn start: surveil 1'],
  wlOdym: ['ODYM', 'Top 2 to pile: draw'],
  wlBlueBattery: ['BLUE BATTERY', '3 to pile: draw 2'],
  wlZamaron: ['ZAMARON', 'Draw 2, discard 2'],
  wlChamber: ['CRYSTAL CHAMBER', 'Turn start: 2 to pile'],
  wlVioletBattery: ['VIOLET BATTERY', 'Delirium needs 1 fewer type'],
  wlHoard: ['LARFLEEZE’S HOARD', 'Super-Villains cost 1 less'],
  wlOa: ['OA', '3rd card type: draw'],
  wlCrystal: ['SAPPHIRE CRYSTAL', 'In your pile · 1st card +1'],
}

/** A commander's short name (its place's header) and its pill words (W3; design's CMD table). */
export const CMD_SHORT: Record<string, [string, string]> = {
  wlcPsychoPirate: ['PSYCHO-P.', '1st two discards: +1'],
  wlcSinestro: ['SINESTRO', 'Madness twice'],
  wlcHawkman: ['HAWKMAN', '1st from pile: +2'],
  wlcBlackHand: ['BLACK HAND', 'Undying: no limit'],
  wlcMera: ['MERA', 'Devour needs 2 less'],
  wlcBlackRacer: ['BLK RACER', '1st destroyed: draw'],
  wlcChampion: ['CHAMPION', 'Resurrect 3'],
  wlcKyle: ['KYLE', 'Resurrect: +1, draw (×2)'],
  wlcAtom: ['THE ATOM', '1st card: 2 to pile'],
  wlcAquaman: ['AQUAMAN', 'Mill counts 2 more'],
  wlcStarSapphire: ['STAR SAPPH.', 'Discard 1, draw 1'],
  wlcWonderWoman: ['W. WOMAN', 'Turn start: +1 a type (to 3)'],
}

/** How the call note and tray name a commander (W4a: CALL HER · 4 POWER): [object, subject] pronouns, or the name. */
export const CMD_WORDS: Record<string, [string, string]> = {
  wlcPsychoPirate: ['him', 'he'], wlcSinestro: ['him', 'he'], wlcHawkman: ['him', 'he'], wlcBlackHand: ['him', 'he'],
  wlcMera: ['her', 'she'], wlcBlackRacer: ['him', 'he'], wlcChampion: ['the Champion', 'the Champion'], wlcKyle: ['him', 'he'],
  wlcAtom: ['him', 'he'], wlcAquaman: ['him', 'he'], wlcStarSapphire: ['her', 'she'], wlcWonderWoman: ['her', 'she'],
}

// ── War of Light Balanced (docs/games/dc-war-of-light-rework.md): the cards were remade, so the old pill words never show.
/** What a Balanced card does, in a few words, by card id; a card not here gets its Ongoing line cut short (pillWords). */
export const PILL_WLB: Record<string, string> = {
  wlFearLantern: '1st Madness: +1', wlRageLantern: '1st Delve: +2', wlBookOfLife: 'Entomb: Resurrect 2', wlHopeLantern: 'Recalled: turn +2',
  wlOdym: 'Recall 1 more', wlBlueBattery: 'Recall 1 fewer', wlFatalDevotion: 'Spend 1 Will: +2', wlUnrequited: 'Gain Will: +1 (2)',
  wlZamaron: 'Turn start: destroy 1', wlChamber: 'Spend 2 Will: draw', wlVioletBattery: '1st Will: 1 more',
}
/** A Balanced commander's short name and pill words where the overlay changed them (Mera, the Atom, Aquaman, Hal, John). */
export const CMD_SHORT_WLB: Record<string, [string, string]> = {
  ...CMD_SHORT,
  wlcMera: ['MERA', 'Delve counts 3 more'], wlcAtom: ['THE ATOM', '1st card: surveil 1'], wlcAquaman: ['AQUAMAN', 'Recall 1 more'],
  wlcStarSapphire: ['HAL J.', 'Spend 2 Will: +3'], wlcWonderWoman: ['J. STEWART', 'Will: +1 Power (3)'],
}
export const CMD_WORDS_WLB: Record<string, [string, string]> = { ...CMD_WORDS, wlcStarSapphire: ['him', 'he'], wlcWonderWoman: ['him', 'he'] }
const balanced = () => wlPoolKey() === 'balanced'
/** A commander's short name and pill words, in this room's pool. */
export const cmdShort = (id: string): [string, string] | undefined => (balanced() ? CMD_SHORT_WLB : CMD_SHORT)[id]
/** How the call note names a commander, in this room's pool. */
export const cmdWords = (id: string): [string, string] | undefined => (balanced() ? CMD_WORDS_WLB : CMD_WORDS)[id]
/** The words of a card's Ongoing line, cut to a pill's size. */
const shorten = (text: string): string => {
  const line = text.split('\n').find(l => /^Ongoing:/.test(l)) ?? text.split('\n').find(l => !/^When you play this card/.test(l)) ?? ''
  const s = line.replace(/^Ongoing:\s*/, '').replace(/^The first time you/i, '1st time you').replace(/^At the start of your turn,\s*/i, 'Turn start: ')
    .replace(/^Once each turn,\s*/i, '').replace(/ this turn/g, '').replace(/\.$/, '')
  return s.length > 30 ? s.slice(0, 29).trimEnd() + '…' : s
}

export const pillWords = (id: string, name: string, text?: string): [string, string] => {
  if (balanced() && id.startsWith('wl') && !id.startsWith('wlc')) return [name.toUpperCase(), PILL_WLB[id] ?? (text ? shorten(text) : '')]
  return PILL[id] ?? [name.toUpperCase(), '']
}
