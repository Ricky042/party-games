// The passives' numbers (wolPassives.ts), in a module of their own that imports nothing: wolPassives.ts, saltroad.ts and
// wol.ts import each other in a cycle, and wol.ts reads these while it loads (WL_RULES), whichever of them loads first.
/** The passives' numbers, in one place: merged into WL_RULES (wol.ts) so a simulator patch can change them. */
export const WL_PASSIVE_RULES = {
  /** The Butcher: Power for a card destroyed from your hand, once a turn */
  feedPower: 3,
  /** Atrocitus: Power for each Weakness played (it goes to the player on your left) */
  plaguePower: 2,
  /** Superboy-Prime: more Power than this made in a turn and the dearest card gained is destroyed */
  tantrumOver: 10,
  /** Agent Orange: the Line-Up's slots while he is on top (the 5th isn't refilled) */
  hoardLineUp: 4,
  /** Agent Orange: the cards from under him the player who beats him takes (the rest go back to their owners) */
  hoardTake: 2,
  /** The Anti-Monitor: his health for each player in the game, in Power; his price is that less the damage dealt */
  amHealthPer: 11,
  /** Parallax: every parallaxEvery-th Power a player makes goes to the player who made the least */
  parallaxEvery: 5,
  /** The Anti-Monitor: VP for each other player tied for the most damage when he falls */
  amAssistVp: 4,
  /** Nekron: VP to a foe for each card bought out of their Crypt */
  graveVp: 1,
  /** Krona: the card that makes the clock strike (the cards played by anyone) */
  kronaClock: 24,
  /** Relic: he costs this much less for each different colour you played this turn */
  relicOff: 2,
}

/** Saltroad's Calamities' own numbers (docs/games/dc-saltroad.md "Calamities"), apart from WL_RULES so War of Light's rules
 *  (and the az encoder's rule slots) stay as they are; a sim patch may change them in place. */
export const SR_PASSIVE_RULES = {
  /** Hathrax: more Water than this made in a turn and the dearest card gained is destroyed */
  srTantrumOver: 12,
  /** the Simoom: health for each player */
  srAmHealthPer: 10,
  /** the Simoom: Legend for each other player tied for the most damage */
  srAmAssistVp: 3,
  /** the Sphinx: Water for a player's first Align line each turn */
  riddleWater: 1,
  /** Zahir: he costs this much less for each House that met Align zahirAlign this turn */
  zahirOff: 2,
  zahirAlign: 3,
}

export type Rules = typeof WL_PASSIVE_RULES
export type AllRules = Rules & typeof SR_PASSIVE_RULES
/** The rules as the engine reads them now (wol.ts's WL_RULES, which a patch changes, holds the same keys). */
let rules: () => Rules = () => WL_PASSIVE_RULES
/** wol.ts hands over its merged WL_RULES, so a patch to it reaches here. */
export function wolPassiveRulesFrom(get: () => Rules) { rules = get }
/** The numbers a Saltroad Calamity reads in place of its War of Light villain's. */
const SR_OVER: Partial<Record<keyof Rules, keyof typeof SR_PASSIVE_RULES>> = { tantrumOver: 'srTantrumOver', amHealthPer: 'srAmHealthPer', amAssistVp: 'srAmAssistVp' }
/** A passive's number as this game reads it (Saltroad's own where it has one). */
export const passiveNum = (st: { wlPool?: string }, k: keyof AllRules): number => {
  if (k in SR_PASSIVE_RULES) return SR_PASSIVE_RULES[k as keyof typeof SR_PASSIVE_RULES]
  const o = st.wlPool === 'saltroad' ? SR_OVER[k as keyof Rules] : undefined
  return o ? SR_PASSIVE_RULES[o] : rules()[k as keyof Rules]
}
