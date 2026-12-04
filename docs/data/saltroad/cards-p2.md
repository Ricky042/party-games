# Saltroad P2: the rest of the card list (design)

116 new designs (120 copies) for `src/data/dcSaltroadCards.ts`, on top of P1's 64. Spec: `docs/games/dc-saltroad.md`.
Every P1 card stays as is. Text is the card text exactly (`\n` is a line break, as in the data). Ops use P1's helpers
(`W`, `DRAW`, `OMEN`, `MIRAGE`, `CACHE`, `UNEARTH`, `ALIGN`, `TRAIL`, `OFFER`, `THIRST_RAID`, `TOP_RAID`, `at`, `WARD`,
`ONLY`) plus these shorthands, all made from ops that exist:

- `PER(n, count, max, div?)` = `{ k: 'power', n, per: count, max, div }` (counts: `{of:'caravan'}`, `{of:'caravan',self:true}`,
  `{of:'cachedCards'}`, `{of:'crypt'}`, `{of:'mem',key:'miragePlayed'|'offer'|'trail'}`)
- `IFC(n, ops)` = `{ k: 'if', c: { caravan: n }, then: ops }` · `IFM(key, min, ops)` = `{ k: 'if', c: { mem: key, min }, then: ops }`
- `BANK(n)` = `{ k: 'cache', n, bank: true }` · `BANKSELF(n)` = `{ k: 'cache', n, bank: true, self: true }`
- `C` = `caravan: true`, `CO` = `caravan: true, caravanOnly: true`, `cam1` = `camels: 1`

**Budget** column: `fx` = the one-shot effect in W, `C` = the Caravan line over a game, then `/ B` (B = cost − 0.5).
Printed Legend (1 at 5-6, 2 at 7-8) is on top, as in P1. Prices from the spec, plus these working assumptions (P1 implies
them; the P4 sim sets them): Unearth = 1 W; a camel = 2 W; "if you have N cards in your Caravan" × 0.6 (N = 3), 0.5
(N = 4-5), 0.35 (N = 6); a Caravan line triggering off a neighbouring House × 0.8; "up to 2 times" = 1.2 fires; an Omen
on a Caravan line ≈ 2 W × 4 turns × the chance a turn meets it. Cost 1-2 cards sit at P1's norm (1.5-2.5 W), not
cost − 0.5; a camel line on a cheap card runs over B as P1's do (Well-Digger 2.5 at cost 2).

Tags in the Notes column: **A** Align · **K** the House keyword (see the count check for what counts) · **N** a Caravan
line off a neighbouring House · **O** makes Omens · **D** draws · **R** Raid · **Wd** Ward.

## Wardens of the Stone Well (26 new: 5 / 10 / 8 / 3)

| id | name | House | type | cost | cp | text | ops | budget | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| srCairnBuilder | Cairn-Builder | Wardens | hero | 1 | 2 | +1 Water.\nIf you have 3 or more cards in your Caravan, +1 Water. | `fx: [W(1), IFC(3,[W(1)])]` | 1.6 / 0.5 | K |
| srMuleSkinner | Mule-Skinner | Wardens | hero | 2 | 1 | +1 Water.\nCaravan — Whenever you play a Dunerunner card, +1 Water (once a turn). | `fx: [W(1)], C, on: [at('play',[W(1)],{house:'runners'})]` | fx 1 · C 2.0 / 1.5 | N |
| srWellRope | Well-Rope | Wardens | equipment | 2 | 1 | +1 Water.\nAlign 2 — +1 Water.\nCaravan — When you hitch another card, +1 Water (once a turn). | `fx: [W(1), ALIGN(2,[W(1)])], C, on: [at('hitch',[W(1)])]` | fx 1.75 · C 2.5 / 1.5 | A K |
| srSandbagWall | Sandbag Wall | Wardens | superPower | 2 | 1 | +1 Water.\nWard — Discard this to avoid a Raid; then you may hitch it.\nCaravan — Whenever you play a card costing 1 or less, +1 Water (once a turn). | `fx: [W(1)], defend: [{k:'hitchSelf'}], C, on: [at('play',[W(1)],{costMax:1})]`, defense | fx 1 + Ward · C 2.5 / 1.5 | Wd |
| srTetherLine | Tether-Line | Wardens | equipment | 2 | 1 | +2 Water.\nCaravan — When you hitch another card, +1 Water (once a turn). | `fx: [W(2)], C, on: [at('hitch',[W(1)])]` | fx 2 · C 2.5 / 1.5 | K |
| srCisternKeeper | Cistern-Keeper | Wardens | hero | 3 | 1 | +2 Water.\nCaravan — At the start of your turn, +1 Water. | `fx: [W(2)], C, on: [at('turnStart',[W(1)])]` | fx 2 · C 2.5 / 2.5 | |
| srStonecutter | Stonecutter | Wardens | hero | 3 | 1 | +2 Water.\nAlign 2 — +1 Water. | `fx: [W(2), ALIGN(2,[W(1)])]` | 2.75 / 2.5 | A |
| srThornSentry | Thorn-Wall Sentry | Wardens | villain | 3 | 1 | +1 Water.\nRaid: each foe gains a Thirst.\nAlign 2 — +1 Water. | `fx: [W(1), THIRST_RAID, ALIGN(2,[W(1)])]`, attack | 2.75 / 2.5 | A R (≤2 Water) |
| srBlessingOfStone | Blessing of the Stone | Wardens | superPower | 3 | 1 | +1 Water, and +1 Water for each card in your Caravan (up to +2). | `fx: [PER(1,{of:'caravan'},2)]` | 2.5 / 2.5 | K |
| srTileSetter | Tile-Setter | Wardens | hero | 4 | 1 | +2 Water.\nAlign 2 — +1 Water for every 2 cards in your Caravan (up to +2). | `fx: [W(2), ALIGN(2,[PER(0,{of:'caravan'},2,2)])]` | 3.1 / 3.5 | A K |
| srCourtyardSteward | Courtyard Steward | Wardens | hero | 4 | 1 | +2 Water.\nAlign 3 — +2 Water. | `fx: [W(2), ALIGN(3,[W(2)])]` | 3.1 / 3.5 | A |
| srDroverCaptain | Drover-Captain | Wardens | hero | 4 | 1 | +2 Water.\nCaravan — When you Unearth, +2 Water (once a turn). | `fx: [W(2)], C, on: [at('unearth',[W(2)])]` | fx 2 · C 3.0 / 3.5 | N |
| srWaterWheel | Water-Wheel | Wardens | equipment | 4 | 1 | +2 Water.\nCaravan — Whenever you play a card costing 1 or less, +1 Water (up to 2 times a turn). | `fx: [W(2)], C, on: [at('play',[W(1)],{costMax:1,limit:2})]` | fx 2 · C 3.0 / 3.5 | |
| srCaravanCook | Caravan Cook | Wardens | hero | 4 | 1 | +2 Water.\nCaravan — At the start of your turn, if you have 5 or more cards in your Caravan, draw a card. | `fx: [W(2)], C, on: [at('turnStart',[IFC(5,[DRAW(1)])])]` | fx 2 · C 3.0 / 3.5 | K D (Caravan draw) |
| srWateringTrough | Watering Trough | Wardens | location | 4 | 1 | Caravan only. While this is in your Caravan, you have 1 more camel. Whenever you play a Mirage, +1 Water (once a turn). | `CO, cam1, on: [at('play',[W(1)],{costMax:0,house:'runners'})]` | C 2 + 2.0 = 4.0 / 3.5 | K N |
| srCaravanHerald | Caravan Herald | Wardens | hero | 5 | 1 | +3 Water.\nCaravan — Whenever you play a Dunerunner card, +1 Water (up to 3 times a turn). | `fx: [W(3)], C, on: [at('play',[W(1)],{house:'runners',limit:3})]` | fx 3 · C 3.75 / 4.5 | N |
| srMasterMason | Master Mason | Wardens | hero | 5 | 1 | +3 Water.\nAlign 3 — +1 Omen. | `fx: [W(3), ALIGN(3,[OMEN()])]` | 4.1 / 4.5 | A O |
| srSpringFinder | Spring-Finder | Wardens | hero | 5 | 1 | +3 Water.\nAlign 3 — draw a card. | `fx: [W(3), ALIGN(3,[DRAW(1)])]` | 3.8 / 4.5 | A D |
| srRouteSurveyor | Route-Surveyor | Wardens | hero | 5 | 1 | +2 Water.\nAlign 2 — +1 Water.\nCaravan — At the start of your turn, +2 Water. | `fx: [W(2), ALIGN(2,[W(1)])], C, on: [at('turnStart',[W(2)])]` | fx 2.75 · C 5.0 / 4.5 | A |
| srStoneGranary | Stone Granary | Wardens | location | 5 | 1 | +3 Water.\nCaravan — At the start of your turn, +1 Water. When you hitch another card, +1 Water (once a turn). | `fx: [W(3)], C, on: [at('turnStart',[W(1)]), at('hitch',[W(1)])]` | fx 3 · C 5.0 / 4.5 | K |
| srDeepCistern | Deep Cistern | Wardens | location | 6 | 1 | Caravan only. At the start of your turn, +1 Water, and +1 Omen if you have 6 or more cards in your Caravan. | `CO, on: [at('turnStart',[W(1), IFC(6,[OMEN()])])]` | C 2.5 + 2.8 = 5.3 / 5.5 | K O |
| srMatriarch | Caravan Matriarch | Wardens | hero | 6 | 1 | +3 Water.\nAlign 2 — +1 Water for each card in your Caravan (up to +3). | `fx: [W(3), ALIGN(2,[PER(0,{of:'caravan'},3)])]` | 4.9 / 5.5 | A K |
| srGateHouse | Gate-House | Wardens | location | 6 | 1 | Caravan only. While this is in your Caravan, you have 1 more camel. At the start of your turn, +1 Water, and +1 more if you have 6 or more cards in your Caravan. | `CO, cam1, on: [at('turnStart',[W(1), IFC(6,[W(1)])])]` | C 2 + 3.4 = 5.4 / 5.5 | K |
| srThousandCamels | The Thousand Camels | Wardens | hero | 7 | 1 | +3 Water, and +1 Water for each card in your Caravan (up to +3).\nAlign 3 — +1 Omen. | `fx: [PER(3,{of:'caravan'},3), ALIGN(3,[OMEN()])]` | 6.6 / 6.5 | A K O |
| srGrandCaravanserai | The Grand Caravanserai | Wardens | location | 7 | 1 | +4 Water.\nCaravan — While this is in your Caravan, you have 1 more camel. When you hitch another card, +2 Water (once a turn). | `fx: [W(4)], C, cam1, on: [at('hitch',[W(2)])]` | fx 4 · C 2 + 5 = 7 / 6.5 | K |
| srFirstWell | The First Well | Wardens | location | 8 | 1 | Caravan only. While this is in your Caravan, you have 1 more camel. At the start of your turn, +2 Water. | `CO, cam1, on: [at('turnStart',[W(2)])]` | C 2 + 5 = 7 / 7.5 | K |

## The Dunerunners (26 new: 5 / 10 / 8 / 3)

| id | name | House | type | cost | cp | text | ops | budget | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| srSandStrider | Sand-Strider | Dunerunners | hero | 1 | 2 | +1 Water.\nTrail — Mirage 1. | `fx: [W(1), TRAIL([MIRAGE(1)])]` | 1.5 / 0.5 | K (Trail) |
| srWhisperScout | Whisper-Scout | Dunerunners | hero | 2 | 1 | +1 Water.\nCaravan — When you hitch another card, +1 Water (once a turn). | `fx: [W(1)], C, on: [at('hitch',[W(1)])]` | fx 1 · C 2.0 / 1.5 | N |
| srDuneHare | Dune-Hare | Dunerunners | villain | 2 | 1 | +1 Water.\nAlign 2 — +1 Water. | `fx: [W(1), ALIGN(2,[W(1)])]` | 1.75 / 1.5 | A |
| srCamelRacer | Camel-Racer | Dunerunners | hero | 2 | 1 | +1 Water.\nCaravan — Whenever you meet Trail, +1 Water (once a turn). | `fx: [W(1)], C, on: [at('trail',[W(1)])]` | fx 1 · C 2.25 / 1.5 | |
| srVeilOfDust | Veil of Dust | Dunerunners | superPower | 2 | 1 | +1 Water.\nTrail — +1 Water.\nWard — Discard this to avoid a Raid; then Mirage 2. | `fx: [W(1), TRAIL([W(1)])], defend: [MIRAGE(2)]`, defense | 1.6 + Ward / 1.5 | K (Trail, Mirage) Wd |
| srSandViper | Sand-Viper Band | Dunerunners | villain | 3 | 1 | +1 Water.\nRaid: each foe gains a Thirst.\nTrail — +1 Water. | `fx: [W(1), THIRST_RAID, TRAIL([W(1)])]`, attack | 2.6 / 2.5 | K (Trail) R (≤2 Water) |
| srPathfinder | Pathfinder | Dunerunners | hero | 3 | 1 | +2 Water.\nAlign 2 — +1 Water.\nCaravan — Whenever you play a Dunerunner card, +1 Water (once a turn). | `fx: [W(2), ALIGN(2,[W(1)])], C, on: [at('play',[W(1)],{house:'runners'})]` | fx 2.75 · C 2.5 / 2.5 | A |
| srMirrorDancer | Mirror-Dancer | Dunerunners | hero | 3 | 1 | +2 Water.\nCaravan — When you Offer, +1 Water (once a turn). | `fx: [W(2)], C, on: [at('offer',[W(1)])]` | fx 2 · C 2.0 / 2.5 | N |
| srTrailMarker | Trail-Marker | Dunerunners | equipment | 3 | 1 | Caravan only. Whenever you meet Trail, +1 Water (up to 2 times a turn). | `CO, on: [at('trail',[W(1)],{limit:2})]` | C 3.0 / 2.5 | |
| srShiftingSigns | Shifting Signs | Dunerunners | superPower | 3 | 1 | +1 Water, and +1 Water for each time you've met Trail this turn (up to +3). | `fx: [PER(1,{of:'mem',key:'trail'},3)]` | 2.5 / 2.5 | |
| srWindRunner | Wind-Runner | Dunerunners | hero | 4 | 1 | +2 Water.\nTrail — +2 Water. | `fx: [W(2), TRAIL([W(2)])]` | 3.2 / 3.5 | K (Trail) |
| srHoodedFalcon | Hooded Falcon | Dunerunners | villain | 4 | 1 | +2 Water.\nCaravan — Whenever you play a Warden card, +1 Water (up to 3 times a turn). | `fx: [W(2)], C, on: [at('play',[W(1)],{house:'wardens',limit:3})]` | fx 2 · C 3.0 / 3.5 | N |
| srMirageWell | Mirage Well | Dunerunners | equipment | 4 | 1 | +2 Water.\nCaravan — At the start of your turn, Mirage 2. | `fx: [W(2)], C, on: [at('turnStart',[MIRAGE(2)])]` | fx 2 · C 4.0 / 3.5 | K (Mirage) |
| srDuneCourier | Dune Courier | Dunerunners | hero | 4 | 1 | +2 Water.\nTrail — +1 Water and draw a card. | `fx: [W(2), TRAIL([W(1), DRAW(1)])]` | 3.5 / 3.5 | K (Trail) D |
| srSandSeer | Sand-Seer | Dunerunners | hero | 4 | 1 | +2 Water.\nCaravan — Whenever you play a Mirage, +1 Water (up to 2 times a turn). | `fx: [W(2)], C, on: [at('play',[W(1)],{costMax:0,house:'runners',limit:2})]` | fx 2 · C 3.0 / 3.5 | |
| srGhostCaravan | Ghost Caravan | Dunerunners | location | 5 | 1 | Caravan only. Whenever you meet Trail, +1 Water (once a turn). Whenever you play a Mirage, +1 Water (once a turn). | `CO, on: [at('trail',[W(1)],{key:'t'}), at('play',[W(1)],{costMax:0,house:'runners',key:'m'})]` | C 4.5 / 4.5 | |
| srMirageTeller | Mirage-Teller | Dunerunners | hero | 5 | 1 | +3 Water.\nAlign 3 — +2 Water. | `fx: [W(3), ALIGN(3,[W(2)])]` | 4.1 / 4.5 | A |
| srGlassCaravan | The Glass Caravan | Dunerunners | equipment | 5 | 1 | +3 Water.\nCaravan — Whenever you play a Dunerunner card, +1 Water (up to 2 times a turn). | `fx: [W(3)], C, on: [at('play',[W(1)],{house:'runners',limit:2})]` | fx 3 · C 4.0 (fires often) / 4.5 | |
| srCinderPath | Cinder-Path Runner | Dunerunners | hero | 5 | 1 | +3 Water.\nCaravan — When you Offer, +1 Water (up to 3 times a turn). | `fx: [W(3)], C, on: [at('offer',[W(1)],{limit:3})]` | fx 3 · C 3.0 / 4.5 | N |
| srSandFox | The Sand-Fox | Dunerunners | villain | 5 | 1 | +3 Water.\nAlign 2 — +1 Water for each Mirage you've played this turn (up to +2). | `fx: [W(3), ALIGN(2,[PER(0,{of:'mem',key:'miragePlayed'},2)])]` | 4.1 / 4.5 | A |
| srDustWalker | Dust-Walker | Dunerunners | hero | 6 | 1 | +4 Water.\nAlign 2 — +1 Water. | `fx: [W(4), ALIGN(2,[W(1)])]` | 4.75 / 5.5 | A |
| srMirageQueen | The Mirage-Queen | Dunerunners | hero | 6 | 1 | +3 Water. Mirage 2.\nAlign 3 — +1 Water. | `fx: [W(3), MIRAGE(2), ALIGN(3,[W(1)])]` | 5.15 / 5.5 | A K (Mirage) |
| srNightCompass | The Night Compass | Dunerunners | location | 6 | 1 | Caravan only. Whenever you meet Trail, +1 Water (once a turn). The third time you meet Trail each turn, +1 Omen. | `CO, on: [at('trail',[W(1)],{key:'w'}), at('trail',[IFM('trail',3,[OMEN()])],{limit:3,key:'o'})]` | C 2.25 + 3.2 = 5.45 / 5.5 | O (fires on Trails 1-3; only the 3rd pays) |
| srWanderingOasis | The Wandering Oasis | Dunerunners | location | 7 | 1 | Caravan only. At the start of your turn, Mirage 2. Whenever you play a Mirage, +1 Water (up to 2 times a turn). | `CO, on: [at('turnStart',[MIRAGE(2)]), at('play',[W(1)],{costMax:0,house:'runners',limit:2})]` | C 4 + 3 = 7 / 6.5 | K (Mirage) |
| srWindQueen | Queen of the Four Winds | Dunerunners | hero | 7 | 1 | +4 Water.\nTrail — +1 Water.\nAlign 3 — +1 Omen. | `fx: [W(4), TRAIL([W(1)]), ALIGN(3,[OMEN()])]` | 5.7 / 6.5 | A K (Trail) O |
| srGreatMigration | The Great Migration | Dunerunners | superPower | 8 | 1 | +5 Water. Mirage 1.\nAlign 3 — Mirage 2. | `fx: [W(5), MIRAGE(1), ALIGN(3,[MIRAGE(2)])]` | 6.7 / 7.5 | A K (Mirage) |

## The Ember Cult (26 new: 5 / 10 / 8 / 3)

| id | name | House | type | cost | cp | text | ops | budget | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| srCinderChild | Cinder-Child | Embers | hero | 1 | 2 | +1 Water.\nAlign 2 — +1 Water. | `fx: [W(1), ALIGN(2,[W(1)])]` | 1.75 / 0.5 | A |
| srSmokeVeil | Smoke-Veil | Embers | superPower | 2 | 1 | +1 Water.\nAlign 2 — +1 Water.\nWard — Discard this to avoid a Raid; then Offer. | `fx: [W(1), ALIGN(2,[W(1)])], defend: [OFFER(0,[])]`, defense | 1.75 + Ward / 1.5 | A K Wd |
| srTombBeetle | Tomb-Beetle | Embers | villain | 2 | 1 | +1 Water.\nCaravan — Whenever you play a Mirage, +1 Water (once a turn). | `fx: [W(1)], C, on: [at('play',[W(1)],{costMax:0,house:'runners'})]` | fx 1 · C 2.0 / 1.5 | N |
| srAshGatherer | Ash-Gatherer | Embers | hero | 2 | 1 | +1 Water.\nCaravan — At the start of your turn, Offer 1 — +1 Water. | `fx: [W(1)], C, on: [at('turnStart',[OFFER(1,[W(1)])])]` | fx 1 · C 1.75 + thinning / 1.5 | K |
| srKindler | Kindler | Embers | hero | 2 | 1 | +1 Water.\nOffer 3 — draw a card. | `fx: [W(1), OFFER(3,[DRAW(1)])]` | 2.05 / 1.5 | K D |
| srIncenseBearer | Incense-Bearer | Embers | hero | 3 | 1 | +2 Water.\nCaravan — Whenever you play an Ember card, +1 Water (once a turn). | `fx: [W(2)], C, on: [at('play',[W(1)],{house:'embers'})]` | fx 2 · C 2.25 / 2.5 | |
| srSmokePriest | Smoke-Priest | Embers | villain | 3 | 1 | +1 Water.\nRaid: each foe puts a card from their hand on top of their deck.\nOffer 2 — +1 Water. | `fx: [W(1), TOP_RAID, OFFER(2,[W(1)])]`, attack | 2.7 / 2.5 | K R (≤2 Water) |
| srBoneBrazier | Bone Brazier | Embers | equipment | 3 | 1 | +2 Water.\nCaravan — When you Offer a card costing 3 or more, +2 Water (once a turn). | `fx: [W(2)], C, on: [at('offer',[W(2)],{min:3})]` | fx 2 · C 2.5 / 2.5 | |
| srPyreKeeper | Pyre-Keeper | Embers | hero | 3 | 1 | +1 Water.\nOffer 2 — +1 Water.\nAlign 2 — +1 Water. | `fx: [W(1), OFFER(2,[W(1)]), ALIGN(2,[W(1)])]` | 2.45 / 2.5 | A K |
| srAshUrn | Ash-Urn | Embers | equipment | 3 | 1 | Caravan only. When you Offer, +1 Water (up to 2 times a turn). | `CO, on: [at('offer',[W(1)],{limit:2})]` | C 3.0 / 2.5 | |
| srSunBurner | Sun-Burner | Embers | villain | 4 | 1 | +2 Water.\nOffer 3 — +1 Water.\nAlign 2 — +1 Water. | `fx: [W(2), OFFER(3,[W(1)]), ALIGN(2,[W(1)])]` | 3.45 / 3.5 | A K |
| srTombLantern | Tomb-Lantern | Embers | equipment | 4 | 1 | +2 Water.\nCaravan — Whenever you meet Trail, +1 Water (up to 3 times a turn). | `fx: [W(2)], C, on: [at('trail',[W(1)],{limit:3})]` | fx 2 · C 3.0 / 3.5 | N |
| srScarabSwarm | Scarab Swarm | Embers | villain | 4 | 1 | +1 Water, and +1 Water for each time you've Offered this turn (up to +3). | `fx: [PER(1,{of:'mem',key:'offer'},3)]` | 3.0 / 3.5 | |
| srFireDancer | Fire-Dancer | Embers | hero | 4 | 1 | +2 Water.\nOffer 2 — +1 Water.\nCaravan — When you Offer, +1 Water (once a turn). | `fx: [W(2), OFFER(2,[W(1)])], C, on: [at('offer',[W(1)])]` | fx 2.7 · C 2.5 / 3.5 | K |
| srCinderJackal | Cinder-Jackal | Embers | villain | 4 | 1 | +3 Water.\nAlign 2 — Offer 2 — +1 Water. | `fx: [W(3), ALIGN(2,[OFFER(2,[W(1)])])]` | 3.5 / 3.5 | A K |
| srEmberSaint | The Ember-Saint | Embers | hero | 5 | 1 | +3 Water.\nAlign 3 — +1 Omen. | `fx: [W(3), ALIGN(3,[OMEN()])]` | 4.1 / 4.5 | A O |
| srAshPhoenix | Ash-Phoenix | Embers | villain | 5 | 1 | +3 Water.\nOffer 4 — draw a card. | `fx: [W(3), OFFER(4,[DRAW(1)])]` | 4.05 / 4.5 | K D |
| srSunWheel | Sun-Wheel | Embers | equipment | 5 | 1 | +3 Water.\nCaravan — At the start of your turn, Offer 1 — +1 Water. When you Offer, +1 Water (once a turn). | `fx: [W(3)], C, on: [at('turnStart',[OFFER(1,[W(1)])]), at('offer',[W(1)])]` | fx 3 · C 4.25 / 4.5 | K |
| srDuneBurner | Dune-Burner | Embers | villain | 5 | 1 | +3 Water.\nCaravan — Whenever you play a Mirage, +1 Water (up to 2 times a turn). | `fx: [W(3)], C, on: [at('play',[W(1)],{costMax:0,house:'runners',limit:2})]` | fx 3 · C 2.4 / 4.5 | N |
| srEmbalmingHouse | Embalming House | Embers | location | 5 | 1 | +3 Water.\nCaravan — When you Unearth, +2 Water (once a turn). | `fx: [W(3)], C, on: [at('unearth',[W(2)])]` | fx 3 · C 2.4 / 4.5 | N |
| srHighPyre | The High Pyre | Embers | location | 6 | 1 | Caravan only. When you Offer, +1 Water (once a turn). When you Offer a card costing 4 or more, +1 Omen (once a turn). | `CO, on: [at('offer',[W(1)],{key:'w'}), at('offer',[OMEN()],{min:4,key:'o'})]` | C 2.5 + 3.2 = 5.7 / 5.5 | O |
| srOssuary | The Ossuary | Embers | location | 6 | 1 | Caravan only. At the start of your turn, +1 Water for every 3 cards in your Tomb (up to +3). | `CO, on: [at('turnStart',[PER(0,{of:'crypt'},3,3)])]` | C ~5.0 / 5.5 | |
| srSootDjinn | Soot-Djinn | Embers | villain | 6 | 1 | +4 Water.\nOffer 3 — +1 Water.\nAlign 3 — +1 Water. | `fx: [W(4), OFFER(3,[W(1)]), ALIGN(3,[W(1)])]` | 5.25 / 5.5 | A K |
| srPyreOfAges | The Pyre of Ages | Embers | location | 7 | 1 | Caravan only. At the start of your turn, Offer 2 — +2 Water. When you Offer, +1 Water (up to 2 times a turn). | `CO, on: [at('turnStart',[OFFER(2,[W(2)])]), at('offer',[W(1)],{limit:2})]` | C 3.5 + 3.0 = 6.5 / 6.5 | K |
| srSunPriestess | High Priestess of the Sun | Embers | hero | 7 | 1 | +4 Water.\nOffer 4 — +2 Water.\nAlign 3 — +1 Water. | `fx: [W(4), OFFER(4,[W(2)]), ALIGN(3,[W(1)])]` | 5.95 / 6.5 | A K |
| srScarabSun | The Scarab Sun | Embers | superPower | 8 | 1 | +5 Water, and +1 Water for every 4 cards in your Tomb (up to +2). | `fx: [PER(5,{of:'crypt'},2,4)]` | ~6.5 / 7.5 | |

## The Ledger Houses (26 new: 5 / 10 / 8 / 3)

| id | name | House | type | cost | cp | text | ops | budget | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| srTallystick | Tallystick | Ledgers | equipment | 1 | 2 | +1 Water.\nCaravan — At the start of your turn, Cache 1 on this card (from the bank). | `fx: [W(1)], C, on: [at('turnStart',[BANKSELF(1)])]` | fx 1 · C 2.0 / 0.5 | K |
| srMoneyChanger | Money-Changer | Ledgers | hero | 2 | 1 | +1 Water.\nCaravan — When you Offer, +1 Water (once a turn). | `fx: [W(1)], C, on: [at('offer',[W(1)])]` | fx 1 · C 1.75 / 1.5 | N |
| srSaltWeigher | Salt-Weigher | Ledgers | hero | 2 | 1 | +1 Water.\nAlign 2 — +1 Water. | `fx: [W(1), ALIGN(2,[W(1)])]` | 1.75 / 1.5 | A |
| srBondedGuard | Bonded Guard | Ledgers | superPower | 2 | 1 | +1 Water. Cache 1.\nWard — Discard this to avoid a Raid; then Cache 2 (from the bank). | `fx: [W(1), CACHE(1)], defend: [BANK(2)]`, defense | 1.8 + Ward / 1.5 | K Wd |
| srCamelBroker | Camel-Broker | Ledgers | villain | 2 | 1 | +1 Water.\nCaravan — When you hitch another card, +1 Water (once a turn). | `fx: [W(1)], C, on: [at('hitch',[W(1)])]` | fx 1 · C 2.0 / 1.5 | N |
| srSpiceTrader | Spice-Trader | Ledgers | hero | 3 | 1 | +2 Water.\nAlign 2 — +1 Water. | `fx: [W(2), ALIGN(2,[W(1)])]` | 2.75 / 2.5 | A |
| srBuriedJar | Buried Jar | Ledgers | equipment | 3 | 1 | +2 Water.\nCaravan — Whenever you play a Warden card, +1 Water (once a turn). | `fx: [W(2)], C, on: [at('play',[W(1)],{house:'wardens'})]` | fx 2 · C 2.0 / 2.5 | N |
| srSmugglersMap | Smuggler's Map | Ledgers | equipment | 3 | 1 | +2 Water.\nAlign 2 — +1 Water.\nCaravan — When you Cache, +1 Water (once a turn). | `fx: [W(2), ALIGN(2,[W(1)])], C, on: [at('cache',[W(1)])]` | fx 2.75 · C 2.0 / 2.5 | A |
| srHiddenCellar | Hidden Cellar | Ledgers | location | 4 | 1 | Caravan only. When you Cache, +1 Water (once a turn). When you Unearth, +1 Water (once a turn). | `CO, on: [at('cache',[W(1)],{key:'c'}), at('unearth',[W(1)],{key:'u'})]` | C 3.5 / 3.5 | |
| srDebtCollector | Debt-Collector | Ledgers | villain | 4 | 1 | +2 Water.\nRaid: each foe gains a Thirst.\nAlign 2 — Cache 1 (from the bank). | `fx: [W(2), THIRST_RAID, ALIGN(2,[BANK(1)])]`, attack | 3.6 / 3.5 | A K R (2 Water; the Cache is stored) |
| srAssayer | Assayer | Ledgers | hero | 4 | 1 | +2 Water, and +1 Water for each of your Caravan cards with Water Cached on it (up to +2). | `fx: [PER(2,{of:'cachedCards'},2)]` | ~3.2 / 3.5 | |
| srCaravanBanker | Caravan Banker | Ledgers | hero | 4 | 1 | +2 Water.\nCaravan — When you Unearth 4 or more, draw a card (once a turn). | `fx: [W(2)], C, on: [at('unearth',[DRAW(1)],{min:4})]` | fx 2 · C 3.0 / 3.5 | D (Caravan draw) |
| srSilverTongue | Silver-Tongue | Ledgers | villain | 4 | 1 | +3 Water.\nAlign 3 — +1 Water. | `fx: [W(3), ALIGN(3,[W(1)])]` | 3.55 / 3.5 | A |
| srBullionCamel | Bullion Camel | Ledgers | equipment | 4 | 1 | +2 Water.\nCaravan — At the start of your turn, +1 Water for each of your Caravan cards with Water Cached on it (up to +2). | `fx: [W(2)], C, on: [at('turnStart',[PER(0,{of:'cachedCards'},2)])]` | fx 2 · C 3.0 / 3.5 | |
| srDeadDrop | Dead Drop | Ledgers | equipment | 4 | 1 | +2 Water.\nCaravan — Whenever you play an Ember card, +1 Water (up to 3 times a turn). | `fx: [W(2)], C, on: [at('play',[W(1)],{house:'embers',limit:3})]` | fx 2 · C 3.0 / 3.5 | N |
| srPaymaster | Paymaster | Ledgers | hero | 5 | 1 | +3 Water. Unearth.\nAlign 2 — +1 Water. | `fx: [W(3), UNEARTH, ALIGN(2,[W(1)])]` | 4.75 / 4.5 | A K |
| srSealedTreasury | Sealed Treasury | Ledgers | location | 5 | 1 | Caravan only. At the start of your turn, Cache 2 on this card (from the bank). | `CO, on: [at('turnStart',[BANKSELF(2)])]` | C 4.0 / 4.5 | K |
| srWaterBroker | Water-Broker | Ledgers | villain | 5 | 1 | +3 Water. Cache 1.\nAlign 3 — Unearth. | `fx: [W(3), CACHE(1), ALIGN(3,[UNEARTH])]` | 4.35 / 4.5 | A K |
| srCaravanPurser | Caravan Purser | Ledgers | hero | 5 | 1 | +3 Water.\nCaravan — When you Unearth 4 or more, +2 Water (once a turn). | `fx: [W(3)], C, on: [at('unearth',[W(2)],{min:4})]` | fx 3 · C 3.0 / 4.5 | |
| srMerchantPrince | Merchant-Prince | Ledgers | hero | 6 | 1 | +4 Water.\nAlign 3 — +1 Omen. | `fx: [W(4), ALIGN(3,[OMEN()])]` | 5.1 / 5.5 | A O |
| srAssayHall | The Assay-Hall | Ledgers | location | 6 | 1 | Caravan only. When you Cache, +1 Water (once a turn). When you Unearth 5 or more, +1 Omen (once a turn). | `CO, on: [at('cache',[W(1)],{key:'w'}), at('unearth',[OMEN()],{min:5,key:'o'})]` | C 2.0 + 3.2 = 5.2 / 5.5 | O |
| srSpiceCaravan | Spice Caravan | Ledgers | equipment | 6 | 1 | +3 Water.\nCaravan — At the start of your turn, +2 Water. | `fx: [W(3)], C, on: [at('turnStart',[W(2)])]` | fx 3 · C 5.0 / 5.5 | |
| srSaltMerchant | Salt-Merchant | Ledgers | hero | 6 | 1 | +4 Water.\nAlign 3 — +2 Water. | `fx: [W(4), ALIGN(3,[W(2)])]` | 5.1 / 5.5 | A |
| srBuriedTreasury | The Buried Treasury | Ledgers | location | 7 | 1 | Caravan only. At the start of your turn, Cache 2 on this card (from the bank). When you Unearth, +2 Water (once a turn). | `CO, on: [at('turnStart',[BANKSELF(2)]), at('unearth',[W(2)])]` | C 4 + 3 = 7 / 6.5 | K |
| srGildedThrone | The Gilded Throne | Ledgers | equipment | 7 | 1 | +4 Water. Unearth.\nAlign 3 — +1 Water. | `fx: [W(4), UNEARTH, ALIGN(3,[W(1)])]` | 5.55 / 6.5 | A K |
| srSaltKingsHoard | The Salt King's Hoard | Ledgers | superPower | 8 | 1 | +5 Water. Unearth.\nAlign 3 — Cache 2 (from the bank). | `fx: [W(5), UNEARTH, ALIGN(3,[BANK(2)])]` | 6.9 / 7.5 | A K |

## Pair cards (12 new)

`wl.colour` is the first House, `wl.pair` the second. Each neighbouring pair gets one card led by the House P1 didn't
lead with.

| id | name | House (pair) | type | cost | cp | text | ops | budget | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| srBellCamel | Bell-Camel | Wardens (Dunerunners) | equipment | 3 | 1 | +1 Water. Mirage 1.\nCaravan — Whenever you play a card costing 1 or less, +1 Water (once a turn). | `pair:'runners', fx: [W(1), MIRAGE(1)], C, on: [at('play',[W(1)],{costMax:1})]` | fx 1.8 · C 2.5 / 2.5 | The Long Column |
| srColumnBanner | Banner of the Long Column | Dunerunners (Wardens) | location | 5 | 1 | +3 Water.\nTrail — +1 Water.\nCaravan — Whenever you play a card costing 1 or less, +1 Water (up to 3 times a turn). | `pair:'wardens', fx: [W(3), TRAIL([W(1)])], C, on: [at('play',[W(1)],{costMax:1,limit:3})]` | fx 3.6 · C 3.75 / 4.5 | The Long Column |
| srGlassPyre | Glass Pyre | Embers (Dunerunners) | location | 5 | 1 | Caravan only. At the start of your turn, Mirage 1. When you Offer, +1 Water (once a turn). | `pair:'runners', CO, on: [at('turnStart',[MIRAGE(1)]), at('offer',[W(1)])]` | C 2.5 + 2.5 = 5.0 / 4.5 | Ashes of Mirage |
| srCinderSeer | Cinder-Mirage Seer | Embers (Dunerunners) | hero | 3 | 1 | +2 Water.\nTrail — Offer 1 — +1 Water. | `pair:'runners', fx: [W(2), TRAIL([OFFER(1,[W(1)])])]` | 2.42 / 2.5 | Ashes of Mirage |
| srTombRobber | Tomb-Robber | Ledgers (Embers) | villain | 3 | 1 | +2 Water.\nOffer 2 — Cache 1 (from the bank). | `pair:'embers', fx: [W(2), OFFER(2,[BANK(1)])]` | 2.56 / 2.5 | Grave Goods |
| srMortuaryVault | Mortuary Vault | Ledgers (Embers) | location | 4 | 1 | Caravan only. When you Unearth, you may Offer another of your Caravan cards holding no Water. If it cost 3 or more, +2 Water (once a turn). | `pair:'embers', CO, on: [at('unearth',[{k:'devour',n:3,from:'caravan',then:[W(2)]}])]` **new op** | C ~2.5 + a freed camel / 3.5 | Grave Goods, the shell's own rule |
| srStrongroomGate | Strongroom Gate | Wardens (Ledgers) | location | 5 | 1 | Caravan only. While this is in your Caravan, you have 1 more camel. When you Cache, +1 Water (up to 2 times a turn). | `pair:'ledgers', CO, cam1, on: [at('cache',[W(1)],{limit:2})]` | C 2 + 2.4 = 4.4 / 4.5 | The Treasury Train |
| srTollRoadWarden | Toll-Road Warden | Wardens (Ledgers) | hero | 3 | 1 | +1 Water. Cache 1.\nCaravan — At the start of your turn, Cache 1 (from the bank). | `pair:'ledgers', fx: [W(1), CACHE(1)], C, on: [at('turnStart',[BANK(1)])]` | fx 1.8 · C 2.0 / 2.5 | The Treasury Train |
| srFuneralCaravan | Funeral Caravan | Wardens (Embers) | location | 5 | 1 | Caravan only. While this is in your Caravan, you have 1 more camel. When you Offer, +1 Water (once a turn). | `pair:'embers', CO, cam1, on: [at('offer',[W(1)])]` | C 2 + 2.5 = 4.5 / 4.5 | Funeral Procession |
| srBoneDrover | Bone-Drover | Embers (Wardens) | hero | 4 | 1 | +2 Water.\nOffer 1 — +1 Water, and +1 more if you have 4 or more cards in your Caravan. | `pair:'wardens', fx: [W(2), OFFER(1,[W(1), IFC(4,[W(1)])])]` | 3.1 / 3.5 | Funeral Procession |
| srNightSmuggler | Night-Smuggler | Dunerunners (Ledgers) | villain | 2 | 1 | +1 Water.\nTrail — Cache 1. | `pair:'ledgers', fx: [W(1), TRAIL([CACHE(1)])]` | 1.48 / 1.5 | Smuggler's Run |
| srSmugglersLantern | Smuggler's Lantern | Ledgers (Dunerunners) | equipment | 4 | 1 | +2 Water.\nCaravan — Whenever you meet Trail, Cache 1 (up to 3 times a turn). | `pair:'runners', fx: [W(2)], C, on: [at('trail',[CACHE(1)],{limit:3})]` | fx 2 · C 3.0 / 3.5 | Smuggler's Run |

## Count check (each House over all 40: P1 + new)

| | Wardens | Dunerunners | Embers | Ledgers | Target |
| --- | --- | --- | --- | --- | --- |
| Designs / copies | 40 / 43 | 40 / 43 | 40 / 43 | 40 / 43 | 40 / 43 |
| Cost 1-2 / 3-4 / 5-6 / 7-8 | 9 / 15 / 11 / 5 | 9 / 15 / 11 / 5 | 9 / 15 / 11 / 5 | 9 / 15 / 11 / 5 | 9 / 15 / 11 / 5 |
| Doubles (all at 1-2) | Tent-Pegger, Well-Digger, Cairn-Builder | Dune Runner, Mirage-Caller, Sand-Strider | Ash-Sweeper, Pyre-Acolyte, Cinder-Child | Coin-Counter, Sand-Diver, Tallystick | 3 |
| Caravan cards | 8 + 16 = 24 | 6 + 13 = 19 | 6 + 13 = 19 | 5 + 14 = 19 | ~20 (Wardens 24) |
| Caravan only | 2 + 4 = 6 | 2 + 4 = 6 | 2 + 4 = 6 | 2 + 4 = 6 | ~6 |
| Caravan line off a neighbour | 0 + 4 | 0 + 4 | 0 + 4 | 0 + 4 | ~4 |
| Raids (cost 3+) | Wellbreaker, Thorn-Wall Sentry | Dust-Devil, Sand-Viper Band | Ash-Veiled Raider, Smoke-Priest | False Floor, Debt-Collector | 2 |
| Wards | Shade-Cloth, Sandbag Wall | Wind-Reader, Veil of Dust | Soot-Ward, Smoke-Veil | Ledger-Seal, Bonded Guard | 2 |
| Keyword copies | 6 + 16 = 22 | 11 + 11 = 22 (Trail 6 + 7 = 13, Mirage 5 + 5 = 10, Veil has both) | 9 + 13 = 22 | 13 + 10 = 23 | 18-22 |
| Align cards | 3 + 10 = 13 | 4 + 8 = 12 | 4 + 8 = 12 | 4 + 11 = 15 | 12-15 |
| Omen cards | 3 + 3 = 6 | 4 + 2 = 6 | 4 + 2 = 6 | 4 + 2 = 6 | 5-6 |
| Draw cards | 0 + 2 | 0 + 1 | 1 + 2 | 0 + 1 | scarce |

What counts as the keyword: **Wardens**, a line reading the Caravan (a hitch trigger, camels, "for each card in your
Caravan", "if you have N cards in your Caravan"); **Dunerunners**, a printed "Trail —" line or "Mirage N" (cards that
only read Mirages or Trails don't count); **Embers**, an "Offer N" line (the Ward's "Offer." too; "When you Offer"
triggers don't count); **Ledgers**, a printed Cache or Unearth (Cache triggers and Cached-card counts don't count).

Set-wide: the Road becomes 180 designs and **192 copies** (4 × 43 + 20 pair cards). Caravan cards that draw: 2 (Caravan
Cook, Caravan Banker; limit 8). Pair cards: 4 per neighbouring pair, 2 per non-neighbouring pair. No card both draws
and makes Omens; no card makes more than 1 Omen; every Raid gives at most +2 Water; every trigger has a printed limit
(3 at most); no card returns itself; no Legend for a count; every conditional card gives at least half its budget
unconditionally.

## New ops needed

1. **Offer from the Caravan** (Mortuary Vault, the Grave Goods shell): `devour` gains `from: 'caravan'`, picking one of
   your other Caravan cards with no Water Cached on it; it fires "When you Offer" as any Offer does and frees the camel.
2. **Not an op, a rule already in the spec:** Funeral Procession, "a Caravan card sent away by a full Caravan may be
   Offered instead of discarded" (the `sendAway` step in `saltroad.ts`; P1 left it for P2). Funeral Caravan and
   Bone-Drover are built to work with or without it.

Everything else is expressible with existing ops, triggers (`play` with `house` / `costMax`, `hitch`, `offer` / `unearth`
with `min`, `cache`, `trail`, `turnStart`) and counts. The Night Compass's "third time" uses a `trail` trigger with
`limit: 3` and `if { mem: 'trail', min: 3 }`, which pays once because `trail` is bumped before the trigger fires.
