// DC Comics Deck-Building Game: the rules engine, in src/utils/dc/: core.ts (what every set shares: the turn, buying,
// prompts, attacks, undo, the Firebase patch), base.ts (the base set's cards, heroes and deal), jld.ts (Justice
// League Dark's) and rework.ts (the Rework's: the Pack, pips, Backstories, keywords). This file re-exports what the
// screens and tests use.
import type { DcState } from '../types/dc'
import { activateDcAbility as activateJld, dcAbilities as jldAbilities } from './dc/jld'
import { activateRwAbility, rwAbilities } from './dc/rework'
import { activateBnAbility, bnAbilities } from './dc/bn'
import { activateOrAbility, orAbilities } from './dc/origins'
import { activateWolAbility, wolAbilities } from './dc/wol'

export {
  DC_MAX_PLAYERS, DC_MIN_PLAYERS, HAND_SIZE, LINE_UP_SIZE, UNDO_MAX, dcMaxPlayers,
  answerDc, answerForAway, voteKick, kickNeed, baseId, buildDcPlayer, buildInitialDcState, buyCard, canAct, cardOf, dcPatch, dcToLobby,
  answerNext, attackOn, defaultAnswer, endTurn, foesOf, liveLog, nextPlayAll, nextToPlay, normalizeDc, ownedCards, passAway, playAll, playCard, playerSummary, priceOf, promptOf, scoresOf,
  buildInitialReworkState, normalizeRework, buildInitialOriginsState, normalizeOrigins,
  setDcBaseOptions, setDcOptions, settleDc, startDc, superVillainCost, trackSettler, undoTo, undoable, vpGroups, vpOf, waitingOn,
} from './dc/core'
export type { DcBuy, VpGroup } from './dc/core'
export { SUPER_VILLAINS_IN_GAME, fivesOf, printedPower, riddlerGain } from './dc/base'
export { characterName, lentBy, nemesisCounts, transformReady, transformSource, transforms } from './dc/jld'
export type { DcAbility } from './dc/jld'
export { jldPrintedPower } from './dc/jldCards'
export { abilityUsed, hauntWent, crypts, draftOf, draftPool, draftWith, hasRise, risesFree, threshold, thresholdLine } from './dc/bn'
export { KO_TAX, WL_CYCLE_COST, WL_SWEEP, wolCanCycle, wolCycle, wolCallCost, wolCommanderInst, wolPileTypeList, wolPileTypes, wolTideCount, wolTithe, wolEvolve, wolDredgeCards, wolWorksFromPile, wolUndyingPlayable, wolUndyingCards, wolUndyingLeft } from './dc/wol'
export {
  RW_MAX_PLAYERS, RW_MIN_PLAYERS, canClearPack, clearPack, countersOn, frontInst, isTransformed, modsOn, packPrice,
  packSize, pipsPlayed, sourceLine, transformCard, transformCost,
} from './dc/rework'
export {
  OR_MAX_PLAYERS, OR_MIN_PLAYERS, attachedOf, bankOf, carriedBy, carryOf, chargeCap, chargeOnCard, heroLine, holderOf, isCharged,
  orLineUpPrice, orSvPrice, orVpGroups, staysOf, teamSlots, underCards,
} from './dc/origins'
export type { OrAction } from './dc/origins'

/** The abilities pid can use now: Justice League Dark's characters and Locations, the Rework's Transforms and its
 *  clearing of the Pack, Blackest Night's Cycling and Flashback. */
export const dcAbilities = (st: DcState, pid: string) => (st.set === 'origins' ? orAbilities(st, pid) : st.set === 'rework' ? rwAbilities(st, pid) : st.wol ? wolAbilities(st, pid) : st.bn ? bnAbilities(st, pid) : jldAbilities(st, pid))
export const activateDcAbility = (st: DcState, pid: string, key: string) =>
  (st.set === 'origins' ? activateOrAbility(st, pid, key) : st.set === 'rework' ? activateRwAbility(st, pid, key) : st.wol ? activateWolAbility(st, pid, key) : st.bn ? activateBnAbility(st, pid, key) : activateJld(st, pid, key))
