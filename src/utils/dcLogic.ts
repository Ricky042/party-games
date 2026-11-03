// DC Comics Deck-Building Game: the rules engine, in src/utils/dc/: core.ts (what both sets share: the turn, buying,
// prompts, attacks, undo, the Firebase patch), base.ts (the base set's cards, heroes and deal) and jld.ts (Justice
// League Dark's). This file re-exports what the screens and tests use.
export {
  DC_MAX_PLAYERS, DC_MIN_PLAYERS, HAND_SIZE, LINE_UP_SIZE, UNDO_MAX,
  answerDc, answerForAway, baseId, buildDcPlayer, buildInitialDcState, buyCard, canAct, cardOf, dcPatch, dcToLobby,
  answerNext, attackOn, defaultAnswer, endTurn, foesOf, liveLog, nextPlayAll, nextToPlay, normalizeDc, ownedCards, passAway, playAll, playCard, playerSummary, priceOf, promptOf, scoresOf,
  setDcOptions, settleDc, startDc, superVillainCost, trackSettler, undoTo, undoable, vpGroups, vpOf, waitingOn,
} from './dc/core'
export type { DcBuy, VpGroup } from './dc/core'
export { SUPER_VILLAINS_IN_GAME, fivesOf, printedPower, riddlerGain } from './dc/base'
export { characterName, dcAbilities, lentBy, nemesisCounts, transformReady, transformSource, transforms, activateDcAbility } from './dc/jld'
export type { DcAbility } from './dc/jld'
export { jldPrintedPower } from './dc/jldCards'
