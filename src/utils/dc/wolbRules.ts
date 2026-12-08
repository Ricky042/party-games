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
}
export type WlbRule = keyof typeof WLB_RULES
