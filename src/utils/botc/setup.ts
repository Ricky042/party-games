// Clocktower's rules engine. Starting a game, and resetting a finished one to the lobby.
import { BotcScript, GameState, NightLogEntry, Player } from '../../types/game'
import { ROLES } from '../../data/roles'
import { assignRoles } from '../roleAssignment'

// ── GAME INIT ─────────────────────────────────────────────────────────────────

export function initializeGame(
  roomCode: string,
  players: { id: string; name: string; isHost: boolean }[],
  script: BotcScript = 'troubleBrewing',
): GameState {
  const playerIds = players.map(p => p.id)
  const { roles, displayRoles, demonBluffs, fortuneTellerRedHerringIndex, cryptographerMarkedIndex, seatOrder } = assignRoles(playerIds, script)

  const playerMap: Record<string, Player> = {}
  seatOrder.forEach((id, seatIndex) => {
    const roleIdx = playerIds.indexOf(id)
    playerMap[id] = {
      id,
      name: players.find(p => p.id === id)!.name,
      role: roles[roleIdx],
      displayRole: displayRoles[roleIdx],
      alive: true,
      ghostVoteUsed: false,
      poisoned: false,
      protected: false,
      seatIndex,
      isHost: players.find(p => p.id === id)!.isHost,
      connected: true,
      roleRevealed: false,
      hasActedThisNight: false,
      butlerMasterId: null,
      neuromodCurrency: 1,
      installedTier: 0,
    }
  })

  const impOwner = seatOrder.find(id => ROLES[playerMap[id].role]?.type === 'demon') ?? null

  return {
    roomCode,
    gameId: `${roomCode}-${Date.now().toString(36)}`,
    phase: 'roleReveal',
    script,
    dayNumber: 0,
    players: playerMap,
    seatOrder,
    nightStep: 0,
    nightActors: [],
    nightInfoMap: {},
    nominations: {},
    dayTimerEndsAt: null,
    dayTimerPausedMs: null,
    executedTodayId: null,
    executedTodayRole: null,
    killedLastNightIds: [], eventLog: [],
    scarletWomanActivatedId: null,
    winner: null,
    winReason: null,
    demonBluffs,
    fortuneTellerRedHerringId: fortuneTellerRedHerringIndex !== null ? seatOrder[fortuneTellerRedHerringIndex] : null,
    impOwnerId: impOwner,
    slayerUsed: false,
    virginNominated: false,
    ravenKeeperPromptId: null,
    ravenKeeperChoiceId: null,
    nightLog: {},
    nightChoices: {},
    nightTimerEndsAt: null,
    nightResolved: false,
    dawnTimerEndsAt: null,
    pukkaVictimId: null,
    poSkippedLastNight: false,
    lunaticPoSkippedLastNight: false,
    zombuulFakeDead: false,
    shabalothLastTargetIds: [],
    shabalothRegurgitationsUsed: 0,
    shabalothMinionRegurgitated: false,
    outsiderKilledLastNight: false,
    devilsAdvocateProtectedId: null,
    assassinUsed: false,
    mastermindActive: false,
    goonDrunkedId: null,
    goonIsEvil: false,
    moonchildRevengePending: false,
    moonchildChosenTargetId: null,
    moonchildChosenTargetWasGood: null,
    grandmotherGrandchildId: null,
    foolUsed: false,
    pacifistUsed: false,
    pacifistMissedAttempts: 0,
    sailorDrunkId: null,
    exorcistLastTargetId: null,
    innkeeperProtectedIds: [],
    innkeeperDrunkId: null,
    minstrelDrunkActive: false,
    courtierUsed: false,
    courtierDrunkRole: null,
    courtierNightsLeft: 0,
    professorUsed: false,
    soothsayerGuessedIds: [],
    cannibalRoleId: null,
    cannibalPoisoned: false,
    cannibalOnceUsed: false,
    survivedExecutionId: null,
    survivedExecutionPending: false,
    // Prey state
    overseerBlockedId: null,
    nullwaveLinkIds: null,
    custodianLockedIds: [],
    custodianDiscountIds: [],
    distillerDrunkId: null,
    phantomPoisonedId: null,
    bulwarkProtectedId: null,
    bulwarkUsed: false,
    volunteerSubstituteActive: false,
    volunteerUsed: false,
    recyclerUsed: false,
    cryptographerMarkedId: cryptographerMarkedIndex !== null ? seatOrder[cryptographerMarkedIndex] : null,
    cryptographerUsed: false,
    recodedUsed: false,
    mimicDisguiseRoleId: null,
    transfusionSwapPending: false,
    neuromodHeirPromptId: null,
    neuromodHeirChoiceId: null,
    nightmareTieCandidateIds: [],
  }
}

// Resets a finished game back to lobby phase, keeping the same players and seat order.
// Called by the host on the WinScreen to start a fresh game with the same group.
export function resetToLobby(gs: GameState): Partial<GameState> {
  const players: Record<string, Player> = {}
  for (const [id, p] of Object.entries(gs.players)) {
    players[id] = {
      id: p.id, name: p.name, isHost: p.isHost, connected: p.connected ?? true,
      seatIndex: p.seatIndex,
      role: 'washerwoman', displayRole: 'washerwoman',
      alive: true, ghostVoteUsed: false, poisoned: false, protected: false,
      roleRevealed: false, hasActedThisNight: false, butlerMasterId: null,
      neuromodCurrency: 1, installedTier: 0,
    }
  }
  return {
    phase: 'lobby', players, dayNumber: 0, nightStep: 0,
    nightActors: [], nightInfoMap: {}, nominations: {}, nightLog: {} as Record<string, NightLogEntry[]>,
    impOwnerId: null, executedTodayId: null, executedTodayRole: null,
    winner: null, winReason: null, killedLastNightIds: [], eventLog: [], nightTruth: {},
    goonDrunkedId: null, sailorDrunkId: null,
    innkeeperProtectedIds: [], innkeeperDrunkId: null, exorcistLastTargetId: null,
    minstrelDrunkActive: false, courtierUsed: false, courtierDrunkRole: null, courtierNightsLeft: 0,
    professorUsed: false, soothsayerGuessedIds: [], foolUsed: false, pacifistUsed: false, pacifistMissedAttempts: 0,
    cannibalRoleId: null, cannibalPoisoned: false, cannibalOnceUsed: false,
    grandmotherGrandchildId: null, pukkaVictimId: null, poSkippedLastNight: false,
    lunaticPoSkippedLastNight: false,
    zombuulFakeDead: false, shabalothLastTargetIds: [], shabalothRegurgitationsUsed: 0, shabalothMinionRegurgitated: false, outsiderKilledLastNight: false,
    devilsAdvocateProtectedId: null, assassinUsed: false,
    mastermindActive: false, scarletWomanActivatedId: null,
    moonchildRevengePending: false, moonchildChosenTargetId: null, moonchildChosenTargetWasGood: null,
    survivedExecutionId: null, survivedExecutionPending: false,
    dayTimerEndsAt: null, dayTimerPausedMs: null,
    overseerBlockedId: null, nullwaveLinkIds: null, custodianLockedIds: [], custodianDiscountIds: [],
    distillerDrunkId: null, phantomPoisonedId: null, bulwarkProtectedId: null, bulwarkUsed: false,
    volunteerSubstituteActive: false, volunteerUsed: false, recyclerUsed: false,
    cryptographerMarkedId: null, cryptographerUsed: false, recodedUsed: false, mimicDisguiseRoleId: null,
    transfusionSwapPending: false, neuromodHeirPromptId: null, neuromodHeirChoiceId: null,
    nightmareTieCandidateIds: [],
  }
}
