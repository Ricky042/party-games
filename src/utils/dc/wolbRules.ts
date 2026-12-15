// War of Light Balanced's rules (docs/games/dc-war-of-light-rework.md), in a module of their own that imports nothing.
// Every one is 0 (off) as shipped, so War of Light plays exactly as it did; src/data/wolBalanced.json's `rules` turn them on
// in a Balanced room (wolPatch.ts binds this object like WL_RULES). Apart from WL_RULES so the az encoder's rule slots stay.
// Read them through `wlb(st, key)` (wolPatch.ts), which also checks the room is Balanced.
export const WLB_RULES = {
  /** no reshuffle in the middle of a turn: an empty deck draws nothing until the end-of-turn draw */
  wlbHold: 0,
  /** Madness set off during the end-of-turn draw (Recall's discards) waits for the start of your next turn */
  wlbMadDelay: 0,
  /** Undying: one more play from the pile for each card you discard on your own turn; each card at most once a turn */
  wlbUndying: 0,
  /** the Battery: this many Construct slots (0: no limit); playing one more destroys one of the others */
  constructSlots: 0,
  /** Locations are permanent: no card or Attack takes them out of play */
  wlbLocSafe: 0,
  /** a Black Lantern front destroyed flips into the Crypt (not the discard pile) */
  wlbBlCrypt: 0,
  /** Will: the most a player holds (0: no Will at all) */
  willMax: 0,
  /** at a reshuffle you may shuffle your Ember cards and Black Lantern sides back from your Crypt */
  wlbReturn: 0,
  /** commanders are unlocked by the cards you own (their `wl.unlock`) */
  wlbCmdUnlock: 0,
  /** commanders are open to everyone: no draft, any player may call any one (once a game) */
  wlbCmdOpen: 0,
  /** calling a commander clears your Punches and Vulnerabilities out of the game */
  wlbCallClears: 0,
  // ── the Super-Villains (src/data/wolbVillains.ts) ──
  /** the Balanced Super-Villains: dealt in tier order, no First Appearance, beaten without a question into the Battery's
   *  villain row (outside its slots), where they work every turn and nothing can take them */
  wlbSv: 0,
  /** the Reign, the anti-chain rule: a Super-Villain turned face up can't be beaten until everyone has had a turn at him */
  wlbReign: 0,
  /** how many Super-Villains a game has */
  svCount: 0,
  /** the next Super-Villain is picked to suit what the table is building (wol.ts wlbSvPick) */
  wlbSvAdapt: 0,
  /** every this-many-th villain (counting the first) is picked at random instead (decision 659); 0: none */
  svWildEvery: 0,
  /** his price is set as he turns face up: this many tenths of the middle Power made last turn, plus the villains beaten,
   *  kept between svPriceMin and svPriceMax; he is worth a third of it in VP, rounded up */
  svPriceMul: 0,
  svPriceMin: 0,
  svPriceMax: 0,
  /** once his Reign is over, the price falls 1 a turn, this far at most */
  svWearMax: 0,
  // numbers the villains' passives read (0 as shipped, like every rule here: wolBalanced.json sets them), only while that villain is up
  /** Ranx on top: the Battery holds this many Constructs */
  ranxSlots: 0,
  /** Sinestro on top: the end-of-turn draw is this many cards */
  sinestroHand: 0,
  /** Black Racer on top: the most cards a turn can play */
  racerPlays: 0,
  /** Lex Luthor on top: a Victory Point costs 1 more for each you own, this much at most */
  lexVpMax: 0,
  /** Brainiac on top: the first card bought each turn is bottled under him, this many at most */
  brainiacMax: 0,
  /** The Controllers on top: a Line-Up card costs 1 more for each turn it has sat there, this much at most */
  ageMax: 0,
  /** Trigon on top: Line-Up cards cost this much less, and each buy destroys a card from your discard pile */
  trigonOff: 0,
}
export type WlbRule = keyof typeof WLB_RULES
