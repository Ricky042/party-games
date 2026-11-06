// DC Origins: what each card does, as data the engine (src/utils/dc/origins.ts) runs. The printed text is in
// dcOriginsCards.ts; each script here does what that text says. Generic steps cover most cards; a card with a rule
// of its own has a `special` step, written out in the engine.

import type { DcCardType } from '../types/dc'

/** What a "+N for each …" counts. */
export type OrCount =
  | 'allies' | 'otherAllies' | 'joinedTurn' | 'attached' | 'otherAttached' | 'charge'
  | 'weaknessDiscard' | 'weaknessOwned' | 'weaknessGainedTurn' | 'alliesWithCharge' | 'underAllies' | 'underSelf'
  | 'chargeOnSelf'

/** Where a destroy picks from. */
export type OrFrom = 'hand' | 'discard' | 'handOrDiscard'

/** What an Attack does to each foe it hits. */
export type OrHit = 'weakness' | 'discardRandom' | 'returnAlly' | 'discardGear' | 'gear2' | 'loseCharge2'

export type OrFx =
  | { op: 'power'; n: number }
  | { op: 'draw'; n: number }
  /** +n Charge on your Super Hero (to the cap) */
  | { op: 'charge'; n: number }
  /** put n Charge on a card: an Ally (yours, chosen), an Ally or your Super Hero, this card, another Ally */
  | { op: 'chargeOn'; n: number; target: 'ally' | 'allyOrHero' | 'self' | 'otherAlly' }
  /** you may spend n Charge: then */
  | { op: 'spend'; n: number; then: OrFx[] }
  /** spend up to n Charge: `each` for each one */
  | { op: 'spendUpTo'; n: number; each: OrFx[] }
  /** spend all your Charge: `each` for each, up to max */
  | { op: 'spendAll'; each: OrFx[]; max: number }
  /** with 3 or more Charge */
  | { op: 'charged'; then: OrFx[] }
  /** you may gain a Weakness: then */
  | { op: 'corrupt'; then: OrFx[] }
  /** +n Power (or a draw, or Charge) for each of `count`; the bonus at most `max` */
  | { op: 'per'; count: OrCount; n: number; max?: number; draw?: true; charge?: true }
  /** draw n, then discard m */
  | { op: 'loot'; draw: number; discard: number }
  /** you may discard a card from your hand: then */
  | { op: 'mayDiscard'; then: OrFx[] }
  /** destroy up to n cards (Weaknesses only, if `weakness`); `each` for each one destroyed; `must`: exactly n if able */
  | { op: 'destroy'; n: number; from: OrFrom; weakness?: true; each?: OrFx[]; must?: true }
  /** gain a card from the Line-Up costing maxCost or less (of these types, if given) */
  | { op: 'gain'; maxCost: number; types?: DcCardType[] }
  /** a card of this type (or an Ally) from your discard pile into your hand */
  | { op: 'fromDiscard'; kind: DcCardType | 'ally' }
  /** return Allies to your hand: one (another one, if `other`), or any number (`any`); `each` for each */
  | { op: 'returnAlly'; any?: true; other?: true; each?: OrFx[] }
  /** an Attack on each foe */
  | { op: 'attack'; hit: OrHit }
  /** a rule of the card's own, written in the engine */
  | { op: 'special'; id: string }

/** When a standing ability goes off. */
export type OrEvent =
  /** the start of your turn */
  | 'start'
  /** an Ally joins your Team (another one, with `other`) */
  | 'join'
  /** an Ally leaves your Team */
  | 'leave'
  /** an Ally with a Weakness under it leaves your Team */
  | 'leaveUnder'
  /** you play a Hero / an Equipment (another one, with `other`) */
  | 'playHero' | 'playEquip'
  /** you attach an Equipment (another one, with `other`) */
  | 'attach'
  /** you gain a Weakness */
  | 'gainWeakness'
  /** an Equipment of yours moves to another holder; `moved`: this one */
  | 'move' | 'moved'
  /** you return an Ally to your hand; `returnSelf`: this one */
  | 'returnAlly' | 'returnSelf'
  /** an Ally with Charge on it returns to your hand */
  | 'returnCharged'
  /** another Ally gets Charge */
  | 'chargeAlly'
  /** you gain a card without buying it */
  | 'gainFree'

/** A standing rule while the card is on your Team, attached, or in front of you. */
export type OrMod =
  /** one more Team slot */
  | 'teamSlot'
  /** one more Team slot, for a Villain */
  | 'villainSlot'
  /** your Super Hero carries one more Equipment */
  | 'heroCarry'
  /** its holder (or this Ally) carries n more */
  | 'carry'
  /** you may hold n more Charge */
  | 'chargeCap'
  /** Charge on your Equipment counts as yours for Charged */
  | 'equipCharge'
  /** Super-Villains cost 1 less for each attached Equipment */
  | 'svPerAttached'
  /** a card you buy may go on top of your deck (once a turn) */
  | 'topBuy'
  /** Weaknesses you gain may go under one of your Allies */
  | 'weaknessUnder'
  /** when its holder leaves your Team, it moves to another holder */
  | 'signal'
  /** Defense while attached: discard a card from your hand to avoid an Attack */
  | 'lasso'

/** The cost of an ability used from the table, once per turn. */
export type OrCost =
  | 'none' | 'discard' | 'corrupt' | 'destroyDiscard' | 'destroyWeaknessHand' | 'returnOther' | 'spendSelf1'
  | 'spendEquip2' | 'move' | 'moveToSelf' | 'moveMany'

export type OrAbility =
  | { on: OrEvent; fx: OrFx[]; max?: number; other?: true; cond?: 'teamFull' | 'attached4' }
  | { act: OrCost; fx: OrFx[]; label: string }
  | { mod: OrMod; n?: number }

export interface OrScript {
  /** what playing it does */
  fx?: OrFx[]
  /** it can join your Team (Ally) */
  ally?: true
  /** it can be attached (Attach) */
  attach?: true
  /** Ally or Attach, chosen as it's played */
  either?: true
  /** what happens when it joins your Team */
  join?: OrFx[]
  /** what happens when it's attached */
  onAttach?: OrFx[]
  /** its Ally — abilities, on your Team */
  team?: OrAbility[]
  /** its Equipped — abilities, attached */
  equipped?: OrAbility[]
  /** a Stays. card's standing abilities */
  stays?: OrAbility[]
  /** how it avoids an Attack from your hand */
  defend?: 'reveal' | 'draw2' | 'draw1' | 'spend2'
}

const pw = (n: number): OrFx => ({ op: 'power', n })
const dr = (n: number): OrFx => ({ op: 'draw', n })
const ch = (n: number): OrFx => ({ op: 'charge', n })
const sp = (id: string): OrFx => ({ op: 'special', id })

export const OR_FX: Record<string, OrScript> = {
  // ── The Team ──
  orKidFlash: { fx: [dr(1)], ally: true, team: [{ on: 'playHero', other: true, max: 1, fx: [dr(1)] }] },
  orCatwoman: { fx: [pw(2)], ally: true, team: [{ on: 'join', other: true, fx: [pw(1)] }] },
  orBeastBoy: { fx: [pw(1)], ally: true, team: [{ act: 'discard', fx: [pw(2)], label: 'Discard a card: +2 Power' }] },
  orMera: { fx: [pw(2)], ally: true, team: [{ on: 'start', cond: 'teamFull', fx: [pw(2)] }] },
  orStarfire: { fx: [pw(1)], ally: true, team: [{ on: 'start', fx: [{ op: 'per', count: 'otherAllies', n: 1 }] }] },
  orRaven: { fx: [dr(1)], ally: true, team: [{ on: 'leave', max: 1, fx: [pw(2)] }] },
  orHuntress: { fx: [pw(1), { op: 'fromDiscard', kind: 'ally' }] },
  orZatanna: { fx: [pw(2)], ally: true, team: [{ act: 'returnOther', fx: [], label: 'Return another Ally to your hand' }] },
  orSwampThing: { fx: [{ op: 'returnAlly', any: true, each: [pw(2)] }] },
  orKingOfAtlantis: { fx: [pw(1)], ally: true, team: [{ act: 'destroyDiscard', fx: [pw(1)], label: 'Destroy a card from your discard pile: +1 Power' }] },
  orAtom: { fx: [pw(1)], ally: true, team: [{ on: 'returnAlly', max: 1, fx: [dr(1)] }] },
  orBlueBeetle: { fx: [pw(2)], ally: true, team: [{ on: 'leave', other: true, max: 2, fx: [dr(1)] }], defend: 'reveal' },
  orDonnaTroy: { fx: [pw(2)], ally: true, team: [{ mod: 'teamSlot' }] },
  orHawkgirl: { fx: [pw(1), { op: 'per', count: 'allies', n: 1 }] },
  orJonnJonnz: { ally: true, join: [sp('jonn')] },
  orBlackLightning: { fx: [pw(2), { op: 'per', count: 'joinedTurn', n: 3, max: 6 }] },
  orPowerGirl: { fx: [pw(2), { op: 'per', count: 'allies', n: 2, max: 8 }] },
  orGreenArrow: { fx: [pw(2)], ally: true },
  orWatchtower: { stays: [{ mod: 'teamSlot' }] },

  // ── Gear ──
  orBatarang: { fx: [pw(1)], attach: true, equipped: [{ on: 'start', fx: [pw(1)] }] },
  orLassoOfTruth: { fx: [pw(1)], attach: true, equipped: [{ mod: 'lasso' }] },
  orSmokePellets: { fx: [{ op: 'loot', draw: 1, discard: 1 }], attach: true, equipped: [{ on: 'start', fx: [{ op: 'mayDiscard', then: [dr(1)] }] }] },
  orNthMetal: { fx: [pw(1), sp('nthDestroy')], attach: true, equipped: [{ on: 'start', fx: [sp('nthDiscard')] }] },
  orTrident: { fx: [pw(2)], attach: true, equipped: [{ mod: 'topBuy' }] },
  orGrapplingGun: { fx: [dr(1)], attach: true, equipped: [{ act: 'discard', fx: [dr(1)], label: 'Discard a card: draw a card' }] },
  orBatmobile: { fx: [pw(1), sp('returnGear')] },
  orSpareParts: { fx: [pw(1), { op: 'fromDiscard', kind: 'equipment' }] },
  orExplosiveGel: { fx: [sp('explosiveGel')] },
  orBolas: { fx: [pw(2), { op: 'attack', hit: 'gear2' }] },
  orCapeAndCowl: { fx: [pw(2)], attach: true, equipped: [{ on: 'attach', other: true, max: 2, fx: [dr(1)] }], defend: 'draw2' },
  orGreenArrowsBow: { fx: [pw(2)], attach: true, equipped: [{ mod: 'svPerAttached' }] },
  orFlightRing: { fx: [pw(1)], attach: true, equipped: [{ on: 'playEquip', other: true, max: 1, fx: [pw(2)] }] },
  orSteelsHammer: { attach: true, equipped: [{ on: 'start', fx: [{ op: 'per', count: 'otherAttached', n: 1 }] }] },
  orScarabArmor: { fx: [pw(2)], attach: true, equipped: [{ mod: 'carry', n: 1 }, { on: 'start', cond: 'attached4', fx: [dr(1)] }] },
  orBatwing: { fx: [pw(2), { op: 'per', count: 'attached', n: 2, max: 8 }] },
  orOmacSatellite: { fx: [sp('omac')] },
  orUtilityBelt: { attach: true, equipped: [{ mod: 'carry', n: 2 }] },
  orBatcave: { stays: [{ mod: 'heroCarry' }, { on: 'attach', max: 1, fx: [pw(1)] }] },

  // ── Powers ──
  orFlight: { fx: [pw(1), ch(1)] },
  orSolarEnergy: { fx: [ch(2)] },
  orHealingFactor: { fx: [ch(1), { op: 'spend', n: 1, then: [{ op: 'destroy', n: 1, from: 'discard', must: true }] }] },
  orSuperSpeed: { fx: [dr(1), ch(1)], defend: 'draw2' },
  orSuperBreath: { fx: [ch(1), { op: 'spend', n: 1, then: [dr(1)] }] },
  orTelepathy: { fx: [ch(1), { op: 'charged', then: [sp('telepathy')] }] },
  orXRayVision: { fx: [{ op: 'spend', n: 1, then: [sp('xray')] }] },
  orSuperHearing: { fx: [ch(1), { op: 'spend', n: 1, then: [sp('hearing')] }] },
  orShapeshift: { fx: [{ op: 'spend', n: 2, then: [sp('shapeshift')] }] },
  orHeatVision: { fx: [pw(2), { op: 'spendUpTo', n: 2, each: [{ op: 'destroy', n: 1, from: 'handOrDiscard', must: true }] }] },
  orFreezeBreath: { fx: [ch(1), { op: 'charged', then: [pw(3)] }] },
  orBulletproof: { fx: [pw(2)], defend: 'spend2' },
  orElectricBlast: { fx: [pw(2), { op: 'charged', then: [dr(1)] }] },
  orMagnetism: { fx: [{ op: 'per', count: 'charge', n: 1, max: 5 }] },
  orPhasing: { fx: [pw(2), { op: 'charged', then: [sp('phasing')] }] },
  orSuperStrength: { fx: [pw(2), { op: 'spendUpTo', n: 3, each: [pw(2)] }] },
  orSolarFlare: { fx: [{ op: 'spendAll', each: [pw(2)], max: 5 }] },
  orInvulnerability: { fx: [ch(1), { op: 'charged', then: [pw(2)] }] },
  orFortress: { stays: [{ on: 'start', fx: [ch(1)] }] },

  // ── Corruption ──
  orHarleyQuinn: { fx: [pw(1), { op: 'corrupt', then: [pw(2)] }] },
  orTwoFace: { fx: [pw(1), { op: 'corrupt', then: [dr(2)] }] },
  orVentriloquist: { fx: [pw(1), { op: 'corrupt', then: [pw(1), dr(1)] }] },
  orMadHatter: { fx: [pw(1), { op: 'corrupt', then: [sp('foesDiscardRandom')] }] },
  orRiddler: { fx: [pw(1), { op: 'corrupt', then: [{ op: 'gain', maxCost: 4 }] }] },
  orPoisonIvy: { fx: [pw(2), sp('ivy')] },
  orPenguin: { fx: [sp('penguin')] },
  orHugoStrange: { fx: [sp('hugo')] },
  orMrFreeze: { fx: [pw(2), sp('freeze')] },
  orTalia: { fx: [{ op: 'destroy', n: 1, from: 'discard', weakness: true, each: [dr(2)] }] },
  orClayface: { fx: [sp('clayface')] },
  orCheetah: { fx: [pw(2), { op: 'corrupt', then: [{ op: 'gain', maxCost: 5, types: ['villain'] }] }] },
  orScarecrow: { fx: [pw(2), { op: 'attack', hit: 'weakness' }, { op: 'corrupt', then: [sp('foesWeakness')] }] },
  orGorillaGrodd: { fx: [pw(2), { op: 'per', count: 'weaknessDiscard', n: 1, max: 4 }] },
  orKillerCroc: { fx: [pw(2), { op: 'corrupt', then: [pw(4)] }] },
  orBane: { fx: [pw(2), { op: 'per', count: 'weaknessGainedTurn', n: 2, max: 6 }] },
  orLobo: { fx: [{ op: 'destroy', n: 2, from: 'handOrDiscard', weakness: true, each: [pw(3)] }] },
  orBizarro: { fx: [pw(2)] },
  orArkham: { stays: [{ act: 'destroyWeaknessHand', fx: [dr(2)], label: 'Destroy a Weakness from your hand: draw two cards' }] },

  // ── Bat-Family ──
  orRobin: { fx: [dr(1)], ally: true, team: [{ mod: 'carry', n: 1 }, { act: 'moveToSelf', fx: [], label: 'Move an Equipment to Robin' }] },
  orEscrimaSticks: { fx: [pw(1)], attach: true, equipped: [{ on: 'moved', fx: [pw(2)] }] },
  orAlfred: { fx: [pw(1)], ally: true, team: [{ on: 'move', max: 3, fx: [pw(1)] }] },
  orBatSignal: { fx: [pw(2), { op: 'fromDiscard', kind: 'hero' }], attach: true, equipped: [{ mod: 'signal' }] },
  orLuciusFox: { fx: [pw(1)], ally: true, team: [{ act: 'moveMany', fx: [], label: 'Move Equipment between your holders' }] },
  orBatsuit: { fx: [pw(2)], either: true, team: [{ mod: 'carry', n: 1 }], equipped: [{ on: 'start', fx: [{ op: 'per', count: 'allies', n: 1 }] }] },
  orSignal: { fx: [dr(1)], either: true, team: [{ on: 'move', max: 1, fx: [dr(1)] }], equipped: [{ on: 'moved', fx: [dr(1)] }] },
  orWayneManor: { stays: [{ act: 'move', fx: [], label: 'Move an Equipment' }] },

  // ── Tech ──
  orPowerCell: { fx: [pw(1)], attach: true, equipped: [{ on: 'start', fx: [{ op: 'chargeOn', n: 1, target: 'self' }] }] },
  orEnergyAbsorption: { fx: [ch(1), sp('absorb')] },
  orBattleSuit: { fx: [pw(2)], attach: true, equipped: [{ act: 'spendEquip2', fx: [sp('refire')], label: 'Spend 2 Charge from an Equipment: another fires again' }] },
  orOverclock: { fx: [sp('overclock')] },
  orDischarge: { fx: [sp('discharge')] },
  orPowerRing: { fx: [ch(1)], attach: true, equipped: [{ act: 'spendSelf1', fx: [pw(2)], label: 'Spend 1 of its Charge: +2 Power' }] },
  orFirestormMatrix: { fx: [ch(2)], attach: true, equipped: [{ mod: 'chargeCap', n: 2 }, { mod: 'equipCharge' }] },
  orStarLabs: { stays: [{ on: 'start', fx: [sp('starLabs')] }] },

  // ── Super Team ──
  orSuperboy: { fx: [pw(1)], ally: true, team: [{ on: 'start', fx: [{ op: 'chargeOn', n: 1, target: 'otherAlly' }] }] },
  orSunDip: { fx: [{ op: 'chargeOn', n: 2, target: 'allyOrHero' }] },
  orKrypto: { fx: [pw(1)], ally: true, team: [{ on: 'chargeAlly', other: true, max: 2, fx: [pw(1)] }] },
  orSupergirl: { fx: [{ op: 'chargeOn', n: 2, target: 'ally' }], ally: true, team: [{ on: 'returnSelf', fx: [{ op: 'per', count: 'chargeOnSelf', n: 2 }] }] },
  orSharedStrength: { fx: [sp('share')] },
  orMonEl: { fx: [ch(1)], ally: true, team: [{ on: 'start', fx: [{ op: 'per', count: 'alliesWithCharge', n: 1 }] }] },
  orShazam: { fx: [pw(2)], ally: true, join: [{ op: 'chargeOn', n: 3, target: 'self' }], team: [{ act: 'spendSelf1', fx: [pw(2)], label: 'Spend 1 of his Charge: +2 Power' }] },
  orHallOfJustice: { stays: [{ on: 'returnCharged', max: 1, fx: [dr(1)] }] },

  // ── Monsters ──
  orParasite: { fx: [ch(1), { op: 'corrupt', then: [ch(2)] }] },
  orUnstableMutation: { fx: [ch(1), { op: 'corrupt', then: [{ op: 'per', count: 'charge', n: 1, max: 4 }] }] },
  orSolomonGrundy: { fx: [pw(2), { op: 'per', count: 'weaknessOwned', n: 1, max: 4 }, { op: 'charged', then: [{ op: 'destroy', n: 1, from: 'discard', weakness: true }] }] },
  orDoomsday: { fx: [pw(2), { op: 'destroy', n: 2, from: 'hand', weakness: true, each: [ch(2)] }] },
  orBerserk: { fx: [{ op: 'spend', n: 3, then: [sp('berserk')] }] },
  orManBat: { fx: [{ op: 'corrupt', then: [ch(3)] }, { op: 'charged', then: [pw(2)] }] },
  orMetallo: { fx: [pw(2), { op: 'spend', n: 2, then: [{ op: 'destroy', n: 1, from: 'handOrDiscard', weakness: true, must: true, each: [dr(1)] }] }] },
  orCadmus: { stays: [{ on: 'gainWeakness', max: 1, fx: [ch(2)] }] },

  // ── Redemption ──
  orKillerFrost: { fx: [pw(1)], ally: true, team: [{ on: 'start', fx: [{ op: 'per', count: 'underAllies', n: 1, max: 3 }] }] },
  orKatana: { fx: [pw(1)], ally: true, team: [{ act: 'corrupt', fx: [pw(2), sp('lastUnder')], label: 'Corrupt: +2 Power, the Weakness under an Ally' }] },
  orDeadshot: { fx: [pw(2)], ally: true, join: [sp('underOne')] },
  orCaptainBoomerang: { fx: [pw(1)], ally: true, team: [{ on: 'leaveUnder', fx: [pw(3)] }] },
  orJasonTodd: { fx: [sp('jason')] },
  orRedHood: { fx: [pw(2), { op: 'corrupt', then: [pw(2)] }], ally: true, team: [{ mod: 'weaknessUnder' }] },
  orEnchantress: { ally: true, join: [sp('underTwo')], team: [{ act: 'none', fx: [{ op: 'per', count: 'underSelf', n: 1 }], label: '+1 Power for each Weakness under her' }] },
  orBelleReve: { stays: [{ mod: 'villainSlot' }] },

  // ── Black Market ──
  orStolenTech: { fx: [pw(1)], attach: true, equipped: [{ on: 'gainWeakness', max: 1, fx: [pw(1)] }] },
  orTobiasWhale: { fx: [pw(1), { op: 'corrupt', then: [sp('equipDiscount')] }] },
  orCursedBlade: { fx: [pw(2)], attach: true, onAttach: [sp('underOneHand')], equipped: [{ on: 'start', fx: [{ op: 'per', count: 'underSelf', n: 1 }] }] },
  orBlackMask: { fx: [pw(2), { op: 'corrupt', then: [{ op: 'gain', maxCost: 4, types: ['equipment'] }] }] },
  orIntergang: { fx: [sp('intergang')] },
  orPenguinsUmbrella: { fx: [pw(1)], attach: true, equipped: [{ act: 'corrupt', fx: [sp('equipDiscount')], label: 'Corrupt: an Equipment costs 2 less' }] },
  orCursedGauntlet: { attach: true, equipped: [{ mod: 'carry', n: 1 }, { on: 'attach', other: true, fx: [{ op: 'corrupt', then: [pw(2)] }] }] },
  orIcebergLounge: { stays: [{ on: 'gainFree', max: 1, fx: [pw(2)] }] },

  // ── Any deck ──
  orFastestManAlive: { fx: [dr(2)] },
  orDoctorFate: { fx: [pw(1), dr(2)] },
  orEmeraldKnight: { fx: [sp('emerald')] },
  orConstantine: { fx: [sp('constantine')] },
  orBoosterGold: { fx: [pw(1), { op: 'gain', maxCost: 2 }] },
  orMetamorpho: { fx: [pw(2)] },
  orSpectre: { fx: [pw(2), { op: 'destroy', n: 2, from: 'handOrDiscard' }] },
  orOceanMaster: { fx: [pw(2), { op: 'attack', hit: 'returnAlly' }] },
  orMirrorMaster: { fx: [pw(1), { op: 'attack', hit: 'discardGear' }] },
  orEtrigan: { fx: [pw(2), { op: 'destroy', n: 1, from: 'hand', each: [dr(2)] }] },
  orKryptonite: { fx: [pw(2), { op: 'attack', hit: 'discardRandom' }] },
  orTeleporter: { fx: [pw(1)], defend: 'draw2' },
  orHoloMap: { fx: [dr(1)] },
  orEnergyDrain: { fx: [pw(2), { op: 'attack', hit: 'loseCharge2' }] },
  orForceField: { fx: [pw(1)], defend: 'draw1' },
  orTeleportation: { fx: [dr(1), sp('topFromHand')] },

  // ── Starters (the base set's own Punch and Vulnerability), Origins and the stacks ──
  punch: { fx: [pw(1)] },
  vulnerability: {},
  orUnknownOrigin: { fx: [sp('unknownOrigin')] },
  orTeenTitan: { fx: [pw(1)], ally: true, team: [{ mod: 'teamSlot' }, { on: 'join', other: true, max: 1, fx: [pw(1)] }] },
  orWayneTech: { fx: [dr(1)], attach: true, equipped: [{ mod: 'carry', n: 1 }, { on: 'start', fx: [pw(1)] }] },
  orBirthright: { fx: [ch(2)], stays: [{ mod: 'chargeCap', n: 2 }, { on: 'start', fx: [ch(1)] }] },
  orChemicalBath: { fx: [pw(2)], stays: [{ on: 'gainWeakness', max: 1, fx: [dr(1)] }] },
  orSidekick: { fx: [pw(1)], ally: true },
  orHenchman: { fx: [pw(1), { op: 'corrupt', then: [pw(2)] }] },
  orKick: { fx: [pw(1), ch(1)] },
  orGadget: { fx: [pw(1)], attach: true },

  // ── Super-Villains: as a card played (none is: they're trophies) their reward is run once, on defeat ──
}

/** Each Super-Villain's Reward, run once for the player who defeats it. */
export const OR_REWARD: Record<string, OrFx[]> = {
  orRasAlGhul: [dr(2)],
  orBlackManta: [{ op: 'gain', maxCost: 5 }],
  orCaptainCold: [ch(2), dr(1)],
  orLexLuthor: [{ op: 'gain', maxCost: 6, types: ['equipment'] }],
  orJoker: [sp('foesWeakness')],
  orDeathstroke: [{ op: 'gain', maxCost: 6, types: ['hero', 'villain'] }],
  orAtrocitus: [{ op: 'destroy', n: 2, from: 'handOrDiscard', weakness: true }],
  orSinestro: [ch(3)],
  orBrainiac: [dr(3)],
  orDarkseid: [{ op: 'destroy', n: 2, from: 'handOrDiscard' }],
  orParallax: [ch(2), dr(1)],
  orAntiMonitor: [sp('newLineUp')],
}
