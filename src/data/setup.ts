// Official Trouble Brewing player count distribution
// Source: Blood on the Clocktower almanac
export interface SetupDistribution {
  townsfolk: number
  outsiders: number
  minions: number
  demons: number
}

const BASE_SETUP: Record<number, SetupDistribution> = {
  5:  { townsfolk: 3, outsiders: 0, minions: 1, demons: 1 },
  6:  { townsfolk: 3, outsiders: 1, minions: 1, demons: 1 },
  7:  { townsfolk: 5, outsiders: 0, minions: 1, demons: 1 },
  8:  { townsfolk: 5, outsiders: 1, minions: 1, demons: 1 },
  9:  { townsfolk: 5, outsiders: 2, minions: 1, demons: 1 },
  10: { townsfolk: 7, outsiders: 0, minions: 2, demons: 1 },
  11: { townsfolk: 7, outsiders: 1, minions: 2, demons: 1 },
  12: { townsfolk: 7, outsiders: 2, minions: 2, demons: 1 },
  13: { townsfolk: 9, outsiders: 0, minions: 3, demons: 1 },
  14: { townsfolk: 9, outsiders: 1, minions: 3, demons: 1 },
  15: { townsfolk: 9, outsiders: 2, minions: 3, demons: 1 },
}

export function getSetup(playerCount: number): SetupDistribution {
  const setup = BASE_SETUP[playerCount]
  if (!setup) throw new Error(`Invalid player count: ${playerCount}`)
  return { ...setup }
}

// Minimum votes needed to execute (majority of alive players, rounded up)
export function votesNeeded(alivePlayers: number): number {
  return Math.ceil(alivePlayers / 2)
}
