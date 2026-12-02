// DC Comics Deck-Building Game: the rules engine, in src/utils/dc/: core.ts (what every set shares: the turn, buying,
// prompts, attacks, undo, the Firebase patch), base.ts (the base set's cards, heroes and deal), jld.ts (Justice
// League Dark's), bn.ts (Blackest Night's) and wol.ts (War of Light's). This file re-exports what the screens and
// tests use.
import type { DcState } from '../types/dc'
import { activateDcAbility as activateJld, dcAbilities as jldAbilities } from './dc/jld'
import { activateBnAbility, bnAbilities } from './dc/bn'
import { activateWolAbility, wolAbilities } from './dc/wol'

export {
  DC_MAX_PLAYERS, DC_MIN_PLAYERS, HAND_SIZE, LINE_UP_SIZE, UNDO_MAX,
  answerDc, answerForAway, voteKick, kickNeed, baseId, buildDcBot, buildDcPlayer, buildInitialDcState, buyCard, canAct, cardOf, dcPatch, dcToLobby,
  answerNext, attackOn, defaultAnswer, endTurn, foesOf, gradesOn, hintsOn, liveLog, nextPlayAll, nextToPlay, normalizeDc, ownedCards, passAway, playAll, playCard, playerSummary, priceOf, promptOf, scoresOf,
  setDcBaseOptions, setDcOptions, settleDc, startDc, startDcRandomOrder, superVillainCost, trackSettler, undoTo, undoable, vpGroups, vpIn, vpOf, waitingOn, zonesHash, zonesSig,
} from './dc/core'
export type { DcBuy, VpGroup } from './dc/core'
export { SUPER_VILLAINS_IN_GAME, fivesOf, printedPower, riddlerGain } from './dc/base'
export { characterName, lentBy, nemesisCounts, transformReady, transformSource, transforms } from './dc/jld'
export type { DcAbility } from './dc/jld'
export { jldPrintedPower } from './dc/jldCards'
export { abilityUsed, hauntWent, crypts, draftOf, draftPool, draftWith, playsNth, hasRise, risesFree, threshold, thresholdLine } from './dc/bn'
export { KO_TAX, WL_RULES, wolHolds, wolWent, WL_CYCLE_COST, WL_SWEEP, wolCanCycle, wolCycle, wolCallCost, wolCommanderInst, wolSvExtra, wolPileTypeList, wolDeliriumLess, wolPileTypes, wolMillCount, wolTithe, wolEvolve, wolDredgeCards, wolWorksFromPile, wolUndyingPlayable, wolUndyingCards, wolUndyingLeft } from './dc/wol'

export { passiveChips, passiveCryptPrice, wolAmHealth, wolLocked, wolPassive, wolPlagueTo, wolStolenFrom } from './dc/wolPassives'

/** The abilities pid can use now: Justice League Dark's characters and Locations, Blackest Night's Cycling and
 *  Flashback, War of Light's. */
export const dcAbilities = (st: DcState, pid: string) => (st.wol ? wolAbilities(st, pid) : st.bn ? bnAbilities(st, pid) : jldAbilities(st, pid))
export const activateDcAbility = (st: DcState, pid: string, key: string) =>
  (st.wol ? activateWolAbility(st, pid, key) : st.bn ? activateBnAbility(st, pid, key) : activateJld(st, pid, key))
