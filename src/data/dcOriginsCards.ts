// DC Origins: a game of its own on the DC engine (docs/games/dc-origins.md). Every card of the set: its text as
// printed, its type (two for a card of a hybrid that has both), its archetype and its role. The effects are written in
// the engine's step 2; this file is what the cards say. Ids all start with `or`; Punch, Vulnerability and Weakness are
// the base set's own cards.
//
// The four engines, one per card type:
//   The Team (Heroes, Ally) · Gear (Equipment, Attach) · Powers (Super Powers, Charge) · Corruption (Villains, Corrupt)
// and the six hybrids where two engines meet:
//   Bat-Family (Ally + Attach) · Tech (Attach + Charge) · Super Team (Ally + Charge)
//   Monsters (Charge + Corrupt) · Redemption (Corrupt + Ally) · Black Market (Attach + Corrupt)

import type { DcCard, DcCardType, DcSuperHero } from '../types/dc'

export type OrArch =
  | 'team' | 'gear' | 'powers' | 'corruption'
  | 'batFamily' | 'tech' | 'superTeam' | 'monsters' | 'redemption' | 'blackMarket'
  | 'neutral'

/** What a card does for its engine. */
export type OrRole =
  /** cheap; builds the engine's resource */
  | 'maker'
  /** spends the resource for value */
  | 'outlet'
  /** scales with what you've built */
  | 'payoff'
  /** turns the engine into one big turn */
  | 'finisher'
  /** scores at the end */
  | 'vp'
  /** stays in play (a Location) */
  | 'fixture'
  /** a card for any deck: draw, thin, defend, attack */
  | 'utility'

export interface OrInfo {
  arch: OrArch
  role: OrRole
  /** a hybrid's card with both types: it's a card of each */
  type2?: DcCardType
  /** the engine keywords on the card, as shown */
  keywords: OrKeyword[]
  /** a Super-Villain's one-time reward, resolved when it's defeated (it goes beside you as a trophy) */
  reward?: string
}

export type OrKeyword = 'Ally' | 'Attach' | 'Charge' | 'Corrupt' | 'Stays' | 'Origin' | 'Transform'

export type OrCard = DcCard & { or: OrInfo }

export const OR_ARCH_NAME: Record<OrArch, string> = {
  team: 'The Team', gear: 'Gear', powers: 'Powers', corruption: 'Corruption',
  batFamily: 'Bat-Family', tech: 'Tech', superTeam: 'Super Team', monsters: 'Monsters', redemption: 'Redemption',
  blackMarket: 'Black Market', neutral: 'Any deck',
}

/** Printed VP by cost: 1, 2 from cost 6, 3 at 8. */
const vpFor = (cost: number) => (cost >= 8 ? 3 : cost >= 6 ? 2 : 1)

const KW = (text: string): OrKeyword[] => {
  const out: OrKeyword[] = []
  if (/\bAlly\b/.test(text)) out.push('Ally')
  if (/\bAttach\b/.test(text)) out.push('Attach')
  if (/Charge/.test(text)) out.push('Charge')
  if (/\bCorrupt\b/.test(text)) out.push('Corrupt')
  if (/^Stays\./m.test(text)) out.push('Stays')
  return out
}

interface Opts { type2?: DcCardType; vp?: number | null; defense?: true; attack?: true }

function c(id: string, name: string, type: DcCardType, cost: number, copies: number, arch: OrArch, role: OrRole,
  text: string, o: Opts = {}): OrCard {
  return {
    id: `or${id}`, name, type, cost, vp: o.vp === undefined ? vpFor(cost) : o.vp, copies, text,
    ...(o.defense ? { defense: true as const } : {}), ...(o.attack ? { attack: true as const } : {}),
    or: { arch, role, keywords: KW(text), ...(o.type2 ? { type2: o.type2 } : {}) },
  }
}

const H = 'hero', V = 'villain', S = 'superPower', E = 'equipment', L = 'location'

// ── The Team: Heroes · Ally ─────────────────────────────────────────────────────────────────────────────────────
// Goal: fill your Team with Allies that feed each other, then cash the Team in with flicker and a finisher.

const TEAM: OrCard[] = [
  c('KidFlash', 'Kid Flash', H, 2, 2, 'team', 'maker', 'Draw a card.\nAlly — The first time each turn you play another Hero, draw a card.'),
  c('Catwoman', 'Catwoman', H, 2, 2, 'team', 'maker', '+2 Power.\nAlly — Whenever another Ally joins your Team, +1 Power.'),
  c('BeastBoy', 'Beast Boy', H, 2, 2, 'team', 'maker', '+1 Power.\nAlly — Once per turn, discard a card: +2 Power.'),
  c('Mera', 'Mera', H, 3, 2, 'team', 'maker', '+2 Power.\nAlly — At the start of your turn, if your Team is full, +2 Power.'),
  c('Starfire', 'Starfire', H, 3, 2, 'team', 'maker', '+1 Power.\nAlly — At the start of your turn, +1 Power for each other Ally on your Team.'),
  c('Raven', 'Raven', H, 3, 2, 'team', 'maker', 'Draw a card.\nAlly — The first time each turn an Ally leaves your Team, +2 Power.'),
  c('Huntress', 'Huntress', H, 3, 1, 'team', 'outlet', '+1 Power. Put an Ally from your discard pile into your hand.'),
  c('Zatanna', 'Zatanna Zatara', H, 4, 1, 'team', 'outlet', '+2 Power.\nAlly — Once per turn, return another Ally to your hand.'),
  c('SwampThing', 'Swamp Thing', H, 4, 1, 'team', 'outlet', 'Return any number of Allies to your hand: +2 Power for each.'),
  c('KingOfAtlantis', 'King of Atlantis', H, 5, 1, 'team', 'outlet', '+1 Power.\nAlly — Once per turn, destroy a card from your discard pile: +1 Power.'),
  c('Atom', 'The Atom', H, 4, 1, 'team', 'payoff', '+1 Power.\nAlly — The first time each turn you return an Ally to your hand, draw a card.'),
  c('BlueBeetle', 'Blue Beetle', H, 5, 1, 'team', 'payoff', '+2 Power.\nAlly — Whenever an Ally leaves your Team, draw a card (up to 2 a turn).\nDefense: You may reveal this card from your hand to avoid an Attack. (It stays in your hand.)', { defense: true }),
  c('DonnaTroy', 'Donna Troy', H, 5, 1, 'team', 'payoff', '+2 Power.\nAlly — Your Team has one more slot.'),
  c('Hawkgirl', 'Hawkgirl', H, 5, 1, 'team', 'payoff', '+1 Power, and +1 Power for each Ally on your Team.'),
  c('JonnJonnz', 'J\'onn J\'onnz', H, 6, 1, 'team', 'payoff', 'Ally. When J\'onn joins your Team, the play text of each other Ally on it happens again.'),
  c('BlackLightning', 'Black Lightning', H, 6, 1, 'team', 'finisher', '+2 Power, and +3 Power for each Ally that joined your Team this turn (up to +6).'),
  c('PowerGirl', 'Power Girl', H, 7, 1, 'team', 'finisher', '+2 Power, and +2 Power for each Ally on your Team (up to +8).'),
  c('GreenArrow', 'Green Arrow', H, 5, 1, 'team', 'vp', '+2 Power.\nAlly.\nAt the end of the game: 1 VP for each Ally on your Team, and 1 VP for every 3 Heroes you own (up to 5 VP).', { vp: null }),
  c('Watchtower', 'The Watchtower', L, 5, 1, 'team', 'fixture', 'Stays.\nYour Team has one more slot.'),
]

// ── Gear: Equipment · Attach ────────────────────────────────────────────────────────────────────────────────────
// Goal: kit out your Super Hero so each turn starts with Power and a better hand, then cash the gear in.

const GEAR: OrCard[] = [
  c('Batarang', 'Batarang', E, 2, 2, 'gear', 'maker', '+1 Power.\nAttach. Equipped — At the start of your turn, +1 Power.'),
  c('LassoOfTruth', 'Lasso of Truth', E, 2, 2, 'gear', 'maker', '+1 Power.\nAttach. Equipped — Defense: you may discard a card from your hand to avoid an Attack.', { defense: true }),
  c('SmokePellets', 'Smoke Pellets', E, 2, 2, 'gear', 'maker', 'Draw a card, then discard a card.\nAttach. Equipped — At the start of your turn, you may discard a card: draw a card.'),
  c('NthMetal', 'Nth Metal', E, 3, 2, 'gear', 'maker', '+1 Power. Look at the top card of your deck; you may destroy it.\nAttach. Equipped — At the start of your turn, look at the top card of your deck; you may discard it.'),
  c('Trident', 'Aquaman\'s Trident', E, 3, 2, 'gear', 'maker', '+2 Power.\nAttach. Equipped — Once per turn, a card you buy may go on top of your deck.'),
  c('GrapplingGun', 'Grappling Gun', E, 3, 2, 'gear', 'maker', 'Draw a card.\nAttach. Equipped — Once per turn, discard a card: draw a card.'),
  c('Batmobile', 'Batmobile', E, 2, 1, 'gear', 'outlet', '+1 Power. Return an attached Equipment to your hand.'),
  c('SpareParts', 'Spare Parts', E, 3, 1, 'gear', 'outlet', '+1 Power. Put an Equipment from your discard pile into your hand.'),
  c('ExplosiveGel', 'Explosive Gel', E, 3, 1, 'gear', 'outlet', 'Discard any number of your attached Equipment: +3 Power for each.'),
  c('Bolas', 'Bolas', E, 3, 1, 'gear', 'outlet', '+2 Power.\nAttack: Each foe with two or more attached Equipment discards one of them.', { attack: true }),
  c('CapeAndCowl', 'The Cape and Cowl', E, 4, 1, 'gear', 'payoff', '+2 Power.\nAttach. Equipped — Whenever you attach another Equipment, draw a card (up to 2 a turn).\nDefense: You may discard this card from your hand to avoid an Attack. If you do, draw two cards.', { defense: true }),
  c('GreenArrowsBow', 'Green Arrow\'s Bow', E, 4, 1, 'gear', 'payoff', '+2 Power.\nAttach. Equipped — Super-Villains cost you 1 less for each attached Equipment.'),
  c('FlightRing', 'Legion Flight Ring', E, 4, 1, 'gear', 'payoff', '+1 Power.\nAttach. Equipped — The first time each turn you play an Equipment, +2 Power.'),
  c('SteelsHammer', 'Steel\'s Hammer', E, 5, 1, 'gear', 'payoff', 'Attach. Equipped — At the start of your turn, +1 Power for each other attached Equipment.'),
  c('ScarabArmor', 'Scarab Armor', E, 6, 1, 'gear', 'payoff', '+2 Power.\nAttach. Equipped — Its holder carries one more Equipment. At the start of your turn, if you have four or more attached Equipment, draw a card.'),
  c('Batwing', 'Batwing', E, 7, 1, 'gear', 'finisher', '+2 Power, and +2 Power for each attached Equipment (up to +8).'),
  c('OmacSatellite', 'OMAC Satellite', E, 6, 1, 'gear', 'finisher', 'The Equipped ability of each of your attached Equipment happens now.'),
  c('UtilityBelt', 'Utility Belt', E, 5, 1, 'gear', 'vp', 'Attach. Equipped — Its holder carries two more Equipment.\nAt the end of the game: 1 VP for each different Equipment you own (up to 5 VP).', { vp: null }),
  c('Batcave', 'The Batcave', L, 5, 1, 'gear', 'fixture', 'Stays.\nYour Super Hero carries one more Equipment. The first time each turn you attach an Equipment, +1 Power.'),
]

// ── Powers: Super Powers · Charge ───────────────────────────────────────────────────────────────────────────────
// Goal: build a steady Charge income, keep 3 or more banked so your Charged cards stay on, then dump the bank into a
// finisher on the turn it counts.

const POWERS: OrCard[] = [
  c('Flight', 'Flight', S, 2, 2, 'powers', 'maker', '+1 Power, +1 Charge.'),
  c('SolarEnergy', 'Solar Energy', S, 2, 2, 'powers', 'maker', '+2 Charge.'),
  c('HealingFactor', 'Healing Factor', S, 2, 2, 'powers', 'maker', '+1 Charge. Spend 1 Charge: destroy a card from your discard pile.'),
  c('SuperSpeed', 'Super Speed', S, 3, 2, 'powers', 'maker', 'Draw a card, +1 Charge.\nDefense: You may discard this card from your hand to avoid an Attack. If you do, draw two cards.', { defense: true }),
  c('SuperBreath', 'Super Breath', S, 3, 2, 'powers', 'maker', '+1 Charge. Spend 1 Charge: draw a card.'),
  c('Telepathy', 'Telepathy', S, 3, 2, 'powers', 'maker', '+1 Charge.\nCharged — Look at the top two cards of your deck. Put one into your hand and the other into your discard pile.'),
  c('XRayVision', 'X-Ray Vision', S, 3, 1, 'powers', 'outlet', 'Spend 1 Charge: each foe reveals the top card of their deck. Play one of them (not a Location), then return it.'),
  c('SuperHearing', 'Super Hearing', S, 3, 1, 'powers', 'outlet', '+1 Charge. Spend 1 Charge: look at the top three cards of your deck and put them back in any order.'),
  c('Shapeshift', 'Shapeshift', S, 4, 1, 'powers', 'outlet', 'Spend 2 Charge: the play text of a card in the Line-Up (not a Location) happens for you.'),
  c('HeatVision', 'Heat Vision', S, 6, 1, 'powers', 'outlet', '+2 Power. Spend 1 Charge for each: destroy up to two cards from your hand or discard pile.'),
  c('FreezeBreath', 'Freeze Breath', S, 4, 1, 'powers', 'payoff', '+1 Charge.\nCharged — +3 Power.'),
  c('Bulletproof', 'Bulletproof', S, 4, 1, 'powers', 'payoff', '+2 Power.\nDefense: You may spend 2 Charge to avoid an Attack. (This card stays in your hand.)', { defense: true }),
  c('ElectricBlast', 'Electric Blast', S, 4, 1, 'powers', 'payoff', '+2 Power.\nCharged — Draw a card.'),
  c('Magnetism', 'Magnetism', S, 5, 1, 'powers', 'payoff', '+1 Power for each Charge you have (up to +5).'),
  c('Phasing', 'Phasing', S, 5, 1, 'powers', 'payoff', '+2 Power.\nCharged — You may put this card on top of your deck at the end of the turn.'),
  c('SuperStrength', 'Super Strength', S, 7, 1, 'powers', 'finisher', '+2 Power. Spend up to 3 Charge: +2 Power for each.'),
  c('SolarFlare', 'Solar Flare', S, 8, 1, 'powers', 'finisher', 'Spend all your Charge: +2 Power for each (up to +10).'),
  c('Invulnerability', 'Invulnerability', S, 5, 1, 'powers', 'vp', '+1 Charge.\nCharged — +2 Power.\nAt the end of the game: 1 VP for each different Super Power you own (up to 5 VP).', { vp: null }),
  c('Fortress', 'Fortress of Solitude', L, 5, 1, 'powers', 'fixture', 'Stays.\nAt the start of your turn, +1 Charge.'),
]

// ── Corruption: Villains · Corrupt ──────────────────────────────────────────────────────────────────────────────
// Goal: take Weaknesses for big turns and destroy them faster than they clog your deck; or keep them for Bizarro.

const CORRUPTION: OrCard[] = [
  c('HarleyQuinn', 'Harley Quinn', V, 2, 2, 'corruption', 'maker', '+1 Power.\nCorrupt — +2 more Power.'),
  c('TwoFace', 'Two-Face', V, 2, 2, 'corruption', 'maker', '+1 Power.\nCorrupt — Draw two cards.'),
  c('Ventriloquist', 'The Ventriloquist', V, 2, 2, 'corruption', 'maker', '+1 Power.\nCorrupt — +1 more Power, and draw a card.'),
  c('MadHatter', 'Mad Hatter', V, 3, 2, 'corruption', 'maker', '+1 Power.\nCorrupt — Each foe discards a card at random.'),
  c('Riddler', 'The Riddler', V, 3, 2, 'corruption', 'maker', '+1 Power.\nCorrupt — Gain a card costing 4 or less from the Line-Up.'),
  c('PoisonIvy', 'Poison Ivy', V, 3, 2, 'corruption', 'maker', '+2 Power. You may put a Weakness from your hand on top of a foe\'s deck.'),
  c('Penguin', 'The Penguin', V, 3, 1, 'corruption', 'outlet', 'Draw two cards, then discard two cards. +1 Power for each Weakness discarded this way.'),
  c('HugoStrange', 'Hugo Strange', V, 3, 1, 'corruption', 'outlet', 'Discard any number of Weaknesses from your hand: draw that many cards, and +1 Power for each.'),
  c('MrFreeze', 'Mr. Freeze', V, 4, 1, 'corruption', 'outlet', '+2 Power. You may put a Weakness from your hand or discard pile into a foe\'s discard pile.'),
  c('Talia', 'Talia al Ghul', V, 4, 1, 'corruption', 'outlet', 'Destroy a Weakness from your discard pile: draw two cards.'),
  c('Clayface', 'Clayface', V, 4, 1, 'corruption', 'payoff', 'This turn, you may play Weaknesses: each gives +2 Power.'),
  c('Cheetah', 'Cheetah', V, 4, 1, 'corruption', 'payoff', '+2 Power.\nCorrupt — Gain a Villain costing 5 or less from the Line-Up.'),
  c('Scarecrow', 'Scarecrow', V, 5, 1, 'corruption', 'payoff', '+2 Power.\nAttack: Each foe gains a Weakness.\nCorrupt — Each foe gains one more.', { attack: true }),
  c('GorillaGrodd', 'Gorilla Grodd', V, 5, 1, 'corruption', 'payoff', '+2 Power, and +1 Power for each Weakness in your discard pile (up to +4).'),
  c('KillerCroc', 'Killer Croc', V, 6, 1, 'corruption', 'payoff', '+2 Power.\nCorrupt — +4 more Power.'),
  c('Bane', 'Bane', V, 6, 1, 'corruption', 'finisher', '+2 Power, and +2 Power for each Weakness you gained this turn (up to +6).'),
  c('Lobo', 'Lobo', V, 7, 1, 'corruption', 'finisher', 'Destroy up to two Weaknesses from your hand or discard pile: +3 Power for each.'),
  c('Bizarro', 'Bizarro', V, 7, 1, 'corruption', 'vp', '+2 Power.\nAt the end of the game: 2 VP for each Weakness you own (up to 10 VP).', { vp: null }),
  c('Arkham', 'Arkham Asylum', L, 5, 1, 'corruption', 'fixture', 'Stays.\nOnce per turn, destroy a Weakness from your hand: draw two cards.'),
]

// ── The six hybrids ─────────────────────────────────────────────────────────────────────────────────────────────
// No hybrid card checks card types. Each hybrid has a new action that only exists where its two keywords meet.

/** Bat-Family (Ally + Attach): Equipment moves between holders, and its Attach text happens again each time. */
const BAT_FAMILY: OrCard[] = [
  c('Robin', 'Robin', H, 3, 2, 'batFamily', 'maker', 'Draw a card.\nAlly — Robin carries two Equipment. Once per turn, move an Equipment to Robin from another holder.'),
  c('EscrimaSticks', 'Escrima Sticks', E, 2, 2, 'batFamily', 'maker', '+1 Power.\nAttach. Equipped — Whenever this moves, +2 Power.'),
  c('Alfred', 'Alfred Pennyworth', H, 3, 1, 'batFamily', 'payoff', '+1 Power.\nAlly — Whenever an Equipment moves, +1 Power (up to 3 a turn).'),
  c('BatSignal', 'The Bat-Signal', E, 5, 1, 'batFamily', 'payoff', '+2 Power. Put a Hero from your discard pile into your hand.\nAttach. Equipped — When its holder leaves your Team, move this to another holder instead of the discard pile.'),
  c('LuciusFox', 'Lucius Fox', H, 4, 1, 'batFamily', 'outlet', '+1 Power.\nAlly — Once per turn, move any number of Equipment between your holders.'),
  c('Batsuit', 'The Batsuit', H, 4, 1, 'batFamily', 'payoff', '+2 Power.\nAlly or Attach (choose one).\nAlly — Carries two Equipment.\nEquipped — At the start of your turn, +1 Power for each Ally on your Team.', { type2: E }),
  c('Signal', 'Signal', H, 3, 1, 'batFamily', 'payoff', 'Draw a card.\nAlly or Attach (choose one).\nAlly — The first time each turn an Equipment moves, draw a card.\nEquipped — Whenever this moves, draw a card.', { type2: E }),
  c('WayneManor', 'Wayne Manor', L, 5, 1, 'batFamily', 'fixture', 'Stays.\nOnce per turn, move an Equipment to another holder.'),
]

/** Tech (Attach + Charge): Equipment holds its own Charge (up to 4 each, outside your bank's cap) and spends it. */
const TECH: OrCard[] = [
  c('PowerCell', 'Power Cell', E, 2, 2, 'tech', 'maker', '+1 Power.\nAttach. Equipped — At the start of your turn, put 1 Charge on this.'),
  c('EnergyAbsorption', 'Energy Absorption', S, 2, 2, 'tech', 'maker', '+1 Charge. You may move up to 2 Charge from your Super Hero onto an attached Equipment.'),
  c('BattleSuit', 'Battle Suit', E, 6, 1, 'tech', 'payoff', '+2 Power.\nAttach. Equipped — Once per turn, spend 2 Charge from an Equipment: the Equipped ability of another attached Equipment happens again.'),
  c('Overclock', 'Overclock', S, 4, 1, 'tech', 'payoff', 'Move up to 3 Charge from your Super Hero onto an attached Equipment, and put 1 more on it.'),
  c('Discharge', 'Discharge', S, 3, 1, 'tech', 'outlet', 'Remove all the Charge from one of your Equipment: +2 Power for each.'),
  c('PowerRing', 'Power Ring', E, 3, 1, 'tech', 'payoff', '+1 Charge.\nAttach. Equipped — Once per turn, spend 1 Charge from this: +2 Power.', { type2: S }),
  c('FirestormMatrix', 'Firestorm Matrix', S, 5, 1, 'tech', 'payoff', '+2 Charge.\nAttach. Equipped — You may hold 2 more Charge, and Charge on your Equipment counts as yours for Charged.', { type2: E }),
  c('StarLabs', 'S.T.A.R. Labs', L, 5, 1, 'tech', 'fixture', 'Stays.\nAt the start of your turn, put 1 Charge on each of up to two attached Equipment.'),
]

/** Super Team (Ally + Charge): Allies carry Charge; returning one to your hand cashes its Charge out. */
const SUPER_TEAM: OrCard[] = [
  c('Superboy', 'Superboy', H, 3, 2, 'superTeam', 'maker', '+1 Power.\nAlly — At the start of your turn, put 1 Charge on another Ally.'),
  c('SunDip', 'Sun Dip', S, 2, 2, 'superTeam', 'maker', 'Put 2 Charge on an Ally or your Super Hero.'),
  c('Krypto', 'Krypto', H, 2, 1, 'superTeam', 'payoff', '+1 Power.\nAlly — Whenever another Ally gets Charge, +1 Power (up to 2 a turn).'),
  c('Supergirl', 'Supergirl', H, 4, 1, 'superTeam', 'payoff', 'Put 2 Charge on an Ally.\nAlly — When Supergirl returns to your hand, +2 Power for each Charge on her.'),
  c('SharedStrength', 'Shared Strength', S, 3, 1, 'superTeam', 'outlet', 'You may move all your Charge onto an Ally. Then +1 Power for each Ally with Charge on it.'),
  c('MonEl', 'Mon-El', H, 5, 1, 'superTeam', 'payoff', '+1 Charge.\nAlly — At the start of your turn, +1 Power for each Ally with Charge on it.', { type2: S }),
  c('Shazam', 'Shazam!', H, 6, 1, 'superTeam', 'finisher', '+2 Power.\nAlly. When Shazam! joins your Team, put 3 Charge on him.\nAlly — Once per turn, spend 1 Charge from him: +2 Power.', { type2: S }),
  c('HallOfJustice', 'Hall of Justice', L, 5, 1, 'superTeam', 'fixture', 'Stays.\nThe first time each turn an Ally with Charge on it returns to your hand, draw a card.'),
]

/** Monsters (Charge + Corrupt): Weaknesses turn into Charge, and Charge pays for Corrupt. */
const MONSTERS: OrCard[] = [
  c('Parasite', 'Parasite', V, 2, 2, 'monsters', 'maker', '+1 Charge.\nCorrupt — +2 more Charge.'),
  c('UnstableMutation', 'Unstable Mutation', S, 2, 2, 'monsters', 'maker', '+1 Charge.\nCorrupt — +1 Power for each Charge you have (up to +4).'),
  c('SolomonGrundy', 'Solomon Grundy', V, 6, 1, 'monsters', 'payoff', '+2 Power, and +1 Power for each Weakness you own (up to +4).\nCharged — Destroy a Weakness from your discard pile.'),
  c('Doomsday', 'Doomsday', V, 6, 1, 'monsters', 'payoff', '+2 Power. Destroy up to two Weaknesses from your hand: +2 Charge for each.'),
  c('Berserk', 'Berserk', S, 4, 1, 'monsters', 'outlet', 'Spend 3 Charge: for the rest of this turn, you Corrupt without gaining a Weakness.'),
  c('ManBat', 'Man-Bat', V, 4, 1, 'monsters', 'payoff', 'Corrupt — +3 Charge.\nCharged — +2 Power.', { type2: S }),
  c('Metallo', 'Metallo', V, 5, 1, 'monsters', 'payoff', '+2 Power. Spend 2 Charge: destroy a Weakness from your hand or discard pile, and draw a card.', { type2: S }),
  c('Cadmus', 'Project Cadmus', L, 5, 1, 'monsters', 'fixture', 'Stays.\nThe first time each turn you gain a Weakness, +2 Charge.'),
]

/** Redemption (Corrupt + Ally): Allies hold Weaknesses out of your deck, destroyed when the Ally leaves; some Villains
 *  are Allies. */
const REDEMPTION: OrCard[] = [
  c('KillerFrost', 'Killer Frost', V, 3, 2, 'redemption', 'maker', '+1 Power.\nAlly — At the start of your turn, +1 Power for each Weakness under your Allies (up to +3).'),
  c('Katana', 'Katana', H, 2, 2, 'redemption', 'maker', '+1 Power.\nAlly — Once per turn, Corrupt: +2 Power, and put that Weakness under an Ally.'),
  c('Deadshot', 'Deadshot', V, 4, 1, 'redemption', 'payoff', '+2 Power.\nAlly. When Deadshot joins your Team, put a Weakness from your hand or discard pile under him.'),
  c('CaptainBoomerang', 'Captain Boomerang', V, 3, 1, 'redemption', 'payoff', '+1 Power.\nAlly — Whenever an Ally with a Weakness under it leaves your Team, +3 Power.'),
  c('JasonTodd', 'Jason Todd', H, 5, 1, 'redemption', 'outlet', 'Return an Ally to your hand. Destroy the Weaknesses under it: +2 Power and draw a card for each.'),
  c('RedHood', 'Red Hood', H, 5, 1, 'redemption', 'payoff', '+2 Power.\nCorrupt — +2 more Power.\nAlly — Weaknesses you gain during your turn go under Red Hood instead of your discard pile.', { type2: V }),
  c('Enchantress', 'Enchantress', V, 4, 1, 'redemption', 'payoff', 'Ally. When Enchantress joins your Team, put up to two Weaknesses from your discard pile under her.\nAlly — Once per turn, +1 Power for each Weakness under her.', { type2: H }),
  c('BelleReve', 'Belle Reve', L, 5, 1, 'redemption', 'fixture', 'Stays.\nYour Team has one more slot, for a Villain only.'),
]

/** Black Market (Attach + Corrupt): Weaknesses pay for gear, and cursed gear carries them. */
const BLACK_MARKET: OrCard[] = [
  c('StolenTech', 'Stolen Tech', E, 2, 2, 'blackMarket', 'maker', '+1 Power.\nAttach. Equipped — The first time each turn you gain a Weakness, +1 Power.'),
  c('TobiasWhale', 'Tobias Whale', V, 2, 2, 'blackMarket', 'maker', '+1 Power.\nCorrupt — The next Equipment you buy this turn costs 2 less.'),
  c('CursedBlade', 'Cursed Blade', E, 4, 1, 'blackMarket', 'payoff', '+2 Power.\nAttach, and put a Weakness from your hand under it. Equipped — At the start of your turn, +1 Power for each Weakness under it.'),
  c('BlackMask', 'Black Mask', V, 5, 1, 'blackMarket', 'payoff', '+2 Power.\nCorrupt — Gain an Equipment costing 4 or less from the Line-Up.'),
  c('Intergang', 'Intergang', V, 3, 1, 'blackMarket', 'outlet', 'Discard one of your attached Equipment: gain a card from the Line-Up costing up to 2 more than it.'),
  c('PenguinsUmbrella', 'Penguin\'s Umbrella', E, 3, 1, 'blackMarket', 'payoff', '+1 Power.\nAttach. Equipped — Once per turn, Corrupt: an Equipment costs you 2 less this turn.', { type2: V }),
  c('CursedGauntlet', 'Cursed Gauntlet', E, 5, 1, 'blackMarket', 'payoff', 'Attach. Equipped — Its holder carries one more Equipment. Whenever you attach an Equipment, you may Corrupt: +2 Power.', { type2: V }),
  c('IcebergLounge', 'Iceberg Lounge', L, 5, 1, 'blackMarket', 'fixture', 'Stays.\nThe first time each turn you gain a card without buying it, +2 Power.'),
]

// ── For any deck: draw, thin, defend, and Attacks that hit what foes have built ─────────────────────────────────

const NEUTRAL: OrCard[] = [
  c('FastestManAlive', 'The Fastest Man Alive', H, 5, 1, 'neutral', 'utility', 'Draw two cards.'),
  c('DoctorFate', 'Doctor Fate', H, 6, 1, 'neutral', 'utility', '+1 Power. Draw two cards.'),
  c('EmeraldKnight', 'Emerald Knight', H, 5, 1, 'neutral', 'utility', 'Play a card from the Line-Up (not a Location), then return it.'),
  c('Constantine', 'John Constantine', H, 4, 1, 'neutral', 'utility', 'Look at the top three cards of your deck. Put one into your hand and the rest into your discard pile.'),
  c('BoosterGold', 'Booster Gold', H, 3, 2, 'neutral', 'utility', '+1 Power. Gain a card costing 2 or less from the Line-Up.'),
  c('Metamorpho', 'Metamorpho', H, 4, 1, 'neutral', 'utility', '+2 Power. Metamorpho counts as every card type this turn.'),
  c('Spectre', 'The Spectre', H, 7, 1, 'neutral', 'utility', '+2 Power. Destroy up to two cards from your hand or discard pile.'),
  c('OceanMaster', 'Ocean Master', V, 3, 1, 'neutral', 'utility', '+2 Power.\nAttack: Each foe returns an Ally from their Team to their hand.', { attack: true }),
  c('MirrorMaster', 'Mirror Master', V, 4, 1, 'neutral', 'utility', '+1 Power.\nAttack: Each foe discards one of their attached Equipment.', { attack: true }),
  c('Etrigan', 'Etrigan', V, 5, 1, 'neutral', 'utility', '+2 Power. You may destroy a card from your hand. If you do, draw two cards.'),
  c('Kryptonite', 'Kryptonite', E, 4, 1, 'neutral', 'utility', '+2 Power.\nAttack: Each foe discards a card at random.', { attack: true }),
  c('Teleporter', 'Teleporter', E, 3, 2, 'neutral', 'utility', '+1 Power.\nDefense: You may discard this card from your hand to avoid an Attack. If you do, draw two cards.', { defense: true }),
  c('HoloMap', 'Holographic Map', E, 2, 2, 'neutral', 'utility', 'Draw a card.'),
  c('EnergyDrain', 'Energy Drain', S, 4, 1, 'neutral', 'utility', '+2 Power.\nAttack: Each foe loses 2 Charge.', { attack: true }),
  c('ForceField', 'Force Field', S, 3, 2, 'neutral', 'utility', '+1 Power.\nDefense: You may discard this card from your hand to avoid an Attack. If you do, draw a card.', { defense: true }),
  c('Teleportation', 'Teleportation', S, 4, 1, 'neutral', 'utility', 'Draw a card. Put a card from your hand on top of your deck.'),
]

/** The main deck: 180 cards. */
export const OR_MAIN_DECK: OrCard[] = [...TEAM, ...GEAR, ...POWERS, ...CORRUPTION, ...BAT_FAMILY, ...TECH, ...SUPER_TEAM,
  ...MONSTERS, ...REDEMPTION, ...BLACK_MARKET, ...NEUTRAL]

// ── Unknown Origin and the four Origins ─────────────────────────────────────────────────────────────────────────

export const OR_UNKNOWN_ORIGIN: OrCard = {
  id: 'orUnknownOrigin', name: 'Unknown Origin', type: 'starter', cost: 0, vp: 0, copies: 2,
  text: '+1 Power.\nTransform: You may pay 3 Power instead. If you do, put any Origin into your hand, and remove this card from the game.',
  or: { arch: 'neutral', role: 'utility', keywords: ['Transform'] },
}

/** Never in the main deck: each is taken by transforming an Unknown Origin. Two per player of each. */
export const OR_ORIGINS: OrCard[] = [
  c('TeenTitan', 'Teen Titan', H, 0, 0, 'team', 'fixture', '+1 Power.\nAlly — Your Team has one more slot. The first time each turn another Ally joins your Team, +1 Power.', { vp: 1 }),
  c('WayneTech', 'Wayne Tech Prototype', E, 0, 0, 'gear', 'fixture', 'Draw a card.\nAttach. Equipped — Its holder carries one more Equipment. At the start of your turn, +1 Power.', { vp: 1 }),
  c('Birthright', 'Kryptonian Birthright', S, 0, 0, 'powers', 'fixture', 'Stays.\n+2 Charge. You may hold 2 more Charge. At the start of your turn, +1 Charge.', { vp: 1 }),
  c('ChemicalBath', 'Chemical Bath', V, 0, 0, 'corruption', 'fixture', 'Stays.\n+2 Power. The first time each turn you gain a Weakness, draw a card.', { vp: 1 }),
].map(o => ({ ...o, ...(/^Stays./.test(o.text) ? { ongoing: true as const } : {}), or: { ...o.or, keywords: [...o.or.keywords, 'Origin' as const] } }))
export const OR_ORIGINS_PER_PLAYER = 2

// ── The four stacks, always for sale (in place of Kicks) ────────────────────────────────────────────────────────
// Each is its engine's smallest piece: fuel, never an engine of its own.

export const OR_STACKS: OrCard[] = [
  c('Sidekick', 'Sidekick', H, 3, 8, 'team', 'maker', '+1 Power.\nAlly.'),
  c('Henchman', 'Henchman', V, 3, 8, 'corruption', 'maker', '+1 Power.\nCorrupt — +2 more Power.'),
  c('Kick', 'Kick', S, 3, 8, 'powers', 'maker', '+1 Power, +1 Charge.'),
  c('Gadget', 'Gadget', E, 3, 8, 'gear', 'maker', '+1 Power.\nAttach.'),
]

// ── Super-Villains: trophies with a one-time reward; their First Appearances hit what you've built ──────────────

function sv(id: string, name: string, cost: number, vp: number, reward: string, firstAppearance?: string): OrCard {
  return {
    id: `or${id}`, name, type: 'villain', cost, vp, copies: 1, superVillain: true, text: `Reward: ${reward}`,
    ...(firstAppearance ? { firstAppearance } : {}),
    or: { arch: 'neutral', role: 'finisher', keywords: [], reward },
  }
}

/** Ra's al Ghul starts on top; seven of the other eleven are used. */
export const OR_STARTER_VILLAIN = 'orRasAlGhul'
export const OR_SUPER_VILLAINS: OrCard[] = [
  sv('RasAlGhul', 'Ra\'s al Ghul', 8, 4, 'Draw two cards.'),
  sv('BlackManta', 'Black Manta', 9, 5, 'Gain a card costing 5 or less from the Line-Up.', 'Each player discards the top two cards of their deck.'),
  sv('CaptainCold', 'Captain Cold', 9, 5, '+2 Charge, and draw a card.', 'Each player\'s Super Hero is turned face down until Captain Cold is defeated: its ability is off.'),
  sv('LexLuthor', 'Lex Luthor', 10, 5, 'Gain an Equipment costing 6 or less from the Line-Up.', 'Each player discards one of their attached Equipment.'),
  sv('Joker', 'The Joker', 10, 5, 'Each foe gains a Weakness.', 'Each player gains a Weakness.'),
  sv('Deathstroke', 'Deathstroke', 10, 5, 'Gain a Hero or a Villain costing 6 or less from the Line-Up.', 'Each player discards an Ally from their Team.'),
  sv('Atrocitus', 'Atrocitus', 10, 5, 'Destroy up to two Weaknesses you own.', 'Each player puts a card from their hand at random under their Super Hero. When Atrocitus is defeated, each goes back on top of its owner\'s deck.'),
  sv('Sinestro', 'Sinestro', 11, 6, '+3 Charge.', 'Each player loses 3 Charge. A player who had none discards a card at random.'),
  sv('Brainiac', 'Brainiac', 11, 6, 'Draw three cards.', 'Each player discards one of their attached Equipment at random, and loses 1 Charge.'),
  sv('Darkseid', 'Darkseid', 12, 6, 'Destroy up to two cards from your hand or discard pile.', 'Each player returns an Ally from their Team to their hand, and loses 2 Charge.'),
  sv('Parallax', 'Parallax', 12, 6, '+2 Charge, and draw a card.', 'Each player reveals their hand and discards every card costing 2 or less.'),
  sv('AntiMonitor', 'The Anti-Monitor', 12, 6, 'Put every card in the Line-Up on the bottom of the main deck, and deal a new Line-Up.', 'Each player chooses one: return an Ally to their hand, discard an attached Equipment, or lose 3 Charge.'),
]
export const OR_VILLAIN_COUNT = 8

// ── The Super Heroes: one for each archetype ────────────────────────────────────────────────────────────────────

export interface OrHero extends DcSuperHero {
  arch: OrArch
  /** the end-of-game scoring line (at most 5 VP) */
  scoring: string
}

const hero = (id: string, name: string, arch: OrArch, text: string, scoring: string): OrHero =>
  ({ id: `or${id}`, name, arch, text, scoring })

export const OR_HEROES: OrHero[] = [
  hero('Nightwing', 'Nightwing', 'team', 'The first time each turn an Ally joins your Team, draw a card.',
    'At the end of the game: 1 VP for each Ally on your Team, and 1 VP for every 4 Heroes you own (up to 5 VP).'),
  hero('Cyborg', 'Cyborg', 'gear', 'At the start of your turn, +1 Power for each attached Equipment (up to +3).',
    'At the end of the game: 1 VP for every 2 Equipment you own (up to 5 VP).'),
  hero('Flash', 'The Flash', 'powers', 'You may hold 2 more Charge. The first time each turn you spend Charge, draw a card.',
    'At the end of the game: 1 VP for every 2 Charge you have (up to 5 VP).'),
  hero('BlackCanary', 'Black Canary', 'corruption', 'Whenever a foe gains a Weakness during your turn, +1 Power (up to +3 a turn).',
    'At the end of the game: 1 VP for every 2 Weaknesses you destroyed during the game (up to 5 VP).'),
  hero('Batman', 'Batman', 'batFamily', 'Your Allies each carry one more Equipment.',
    'At the end of the game: 1 VP for each Ally carrying an Equipment (up to 5 VP).'),
  hero('GreenLantern', 'Green Lantern', 'tech', 'At the start of your turn, put 1 Charge on one of your attached Equipment.',
    'At the end of the game: 1 VP for every 2 Charge on your Equipment (up to 5 VP).'),
  hero('Superman', 'Superman', 'superTeam', 'Whenever an Ally joins your Team, put 1 Charge on it.',
    'At the end of the game: 1 VP for each Ally with Charge on it (up to 5 VP).'),
  hero('BlackAdam', 'Black Adam', 'monsters', 'Whenever you gain a Weakness, +1 Charge.',
    'At the end of the game: 1 VP for every 2 Weaknesses you own (up to 5 VP).'),
  hero('WonderWoman', 'Wonder Woman', 'redemption', 'Villains you play may join your Team as Allies.',
    'At the end of the game: 2 VP for each Villain on your Team (up to 5 VP).'),
  hero('Aquaman', 'Aquaman', 'blackMarket', 'Once per turn, Corrupt: an Equipment costs you 2 less this turn.',
    'At the end of the game: 1 VP for every 2 Equipment costing 4 or more you own (up to 5 VP).'),
]

// ── Every card of the set, by id ────────────────────────────────────────────────────────────────────────────────

export const OR_ALL: OrCard[] = [...OR_MAIN_DECK, OR_UNKNOWN_ORIGIN, ...OR_ORIGINS, ...OR_STACKS, ...OR_SUPER_VILLAINS]
const BY_ID = new Map<string, OrCard>(OR_ALL.map(card => [card.id, card]))
export const orCardOrNull = (id: string): OrCard | null => BY_ID.get(id) ?? null

/** The ten archetypes in order: the four lanes, then the six hybrids. */
export const OR_ARCHES: OrArch[] = ['team', 'gear', 'powers', 'corruption', 'batFamily', 'tech', 'superTeam', 'monsters', 'redemption', 'blackMarket']
