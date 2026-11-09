// The TAP and ON pill bars' words (final_A/dc-pass, Round B 16, option E; Round W W3): each card that stays in play
// (and each Haunt in your Crypt, and a card that works from your pile) as a short name and what it does, in a few
// words. Design's own words where its frames have them (dcp-g.js, dcp-w2.js); the rest written the same way.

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
  wlYellowBattery: ['YELLOW BATTERY', 'Each Madness: +1 (up to 3)'],
  wlLazarusPit: ['LAZARUS PIT', '1st from pile: +2'],
  wlRyut: ['RYUT', 'Turn start: 2 to pile'],
  wlScythe: ['SCYTHE', '2nd Undying a turn'],
  wlBlackBattery: ['BLACK BATTERY', 'Pile cards ≤ 3 Undying'],
  wlBloodAltar: ['BLOOD ALTAR', 'Destroy from hand: +its cost'],
  wlYsmault: ['YSMAULT', 'Each destroyed: +1 (up to 3)'],
  wlRedBattery: ['RED BATTERY', '1st destroyed: draw'],
  wlLifeEntity: ['LIFE ENTITY', '1st back from Crypt: draw'],
  wlStarCity: ['STAR CITY FOREST', 'Turn start: Crypt card on top'],
  wlWhiteBattery: ['WHITE BATTERY', 'Discard: Crypt card to hand'],
  wlResurrection: ['RESURRECTION', 'Each back from Crypt: +1'],
  wlPrecognition: ['PRECOGNITION', 'Card on top: surveil 2'],
  wlEbbingHope: ['EBBING HOPE', 'Turn start: top card to pile'],
  wlOdym: ['ODYM', 'Turn start: surveil 2'],
  wlBlueBattery: ['BLUE BATTERY', '3 to pile: draw 2'],
  wlZamaron: ['ZAMARON', 'Discard 2, draw 2'],
  wlChamber: ['CRYSTAL CHAMBER', 'Turn start: 2 to pile'],
  wlVioletBattery: ['VIOLET BATTERY', 'Delirium: 1st card +2'],
  wlHoard: ['LARFLEEZE’S HOARD', 'Super-Villains cost 1 less'],
  wlOa: ['OA', '3rd card type: draw'],
  wlCrystal: ['SAPPHIRE CRYSTAL', 'In your pile · 1st card +1'],
}

/** A commander's short name (its place's header) and its pill words (W3; design's CMD table). */
export const CMD_SHORT: Record<string, [string, string]> = {
  wlcPsychoPirate: ['PSYCHO-P.', 'Discard: +2 / draw / +1'],
  wlcSinestro: ['SINESTRO', 'Madness twice'],
  wlcHawkman: ['HAWKMAN', '1st from pile: +2'],
  wlcBlackHand: ['BLACK HAND', 'Undying: no limit'],
  wlcMera: ['MERA', 'Destroy: gain +2'],
  wlcBlackRacer: ['BLK RACER', 'Destroyed: draw'],
  wlcChampion: ['CHAMPION', 'Destroy: Crypt to hand'],
  wlcKyle: ['KYLE', 'Play from Crypt'],
  wlcAtom: ['THE ATOM', '1st card: 2 to pile'],
  wlcAquaman: ['AQUAMAN', '2 to pile, play a foe’s'],
  wlcStarSapphire: ['STAR SAPPH.', 'Draw 2, discard 3'],
  wlcWonderWoman: ['W. WOMAN', 'Turn start: +1 a type'],
}

/** How the call note and tray name a commander (W4a: CALL HER · 4 POWER): [object, subject] pronouns, or the name. */
export const CMD_WORDS: Record<string, [string, string]> = {
  wlcPsychoPirate: ['him', 'he'], wlcSinestro: ['him', 'he'], wlcHawkman: ['him', 'he'], wlcBlackHand: ['him', 'he'],
  wlcMera: ['her', 'she'], wlcBlackRacer: ['him', 'he'], wlcChampion: ['the Champion', 'the Champion'], wlcKyle: ['him', 'he'],
  wlcAtom: ['him', 'he'], wlcAquaman: ['him', 'he'], wlcStarSapphire: ['her', 'she'], wlcWonderWoman: ['her', 'she'],
}

export const pillWords = (id: string, name: string): [string, string] => PILL[id] ?? [name.toUpperCase(), '']
