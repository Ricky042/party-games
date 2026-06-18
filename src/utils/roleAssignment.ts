import { RoleId } from '../types/game'
import { TOWNSFOLK, OUTSIDERS, MINIONS, DEMONS } from '../data/roles'
import { getSetup, SetupDistribution } from '../data/setup'

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export interface Assignment {
  roles: RoleId[]           // parallel to playerIds
  displayRoles: RoleId[]    // what each player sees (Drunk sees fake Townsfolk)
  demonBluffs: RoleId[]
  fortuneTellerRedHerringIndex: number | null
  seatOrder: string[]       // playerIds in shuffled seat order
}

export function assignRoles(playerIds: string[]): Assignment {
  const count = playerIds.length
  const setup = getSetup(count)

  const roles = buildRolePool(setup)
  const shuffledRoles = shuffle(roles)
  const shuffledPlayers = shuffle(playerIds)

  // Identify if Baron is in the minion slots
  // Baron already increased outsiders in buildRolePool, so we're good

  // Build display roles — Drunk gets a fake Townsfolk role not already in play
  const rolesInPlay = new Set(shuffledRoles)
  const drunkIndex = shuffledRoles.indexOf('drunk')
  let drunkDisplayRole: RoleId | null = null
  if (drunkIndex !== -1) {
    const unusedTownsfolk = TOWNSFOLK.filter(r => !rolesInPlay.has(r))
    drunkDisplayRole = unusedTownsfolk.length > 0
      ? shuffle(unusedTownsfolk)[0]
      : shuffle(TOWNSFOLK)[0]  // fallback: reuse if all TF in play (edge case with large counts)
  }

  const displayRoles: RoleId[] = shuffledRoles.map(r =>
    r === 'drunk' && drunkDisplayRole ? drunkDisplayRole : r
  )

  // Demon bluffs: 3 Townsfolk/Outsider roles NOT in play (excluding Drunk's fake role)
  const displayRolesSet = new Set(displayRoles)
  const bluffPool = [...TOWNSFOLK, ...OUTSIDERS].filter(r => !displayRolesSet.has(r) && r !== 'drunk')
  const demonBluffs = shuffle(bluffPool).slice(0, 3)

  // Fortune Teller red herring: one non-Demon player who always registers as Demon
  const demonPlayerIndex = shuffledRoles.indexOf('imp')
  let fortuneTellerRedHerringIndex: number | null = null
  const nonDemonIndices = shuffledRoles
    .map((_, i) => i)
    .filter(i => shuffledRoles[i] !== 'imp')
  if (nonDemonIndices.length > 0) {
    fortuneTellerRedHerringIndex = shuffle(nonDemonIndices)[0]
    // Ensure it's not the Drunk (they may already confuse info)
    const drunkIdx = shuffledRoles.indexOf('drunk')
    if (fortuneTellerRedHerringIndex === drunkIdx && nonDemonIndices.length > 1) {
      fortuneTellerRedHerringIndex = nonDemonIndices.filter(i => i !== drunkIdx)[0]
    }
  }

  // impOwnerId is the player at demonPlayerIndex
  void demonPlayerIndex

  return {
    roles: shuffledRoles,
    displayRoles,
    demonBluffs,
    fortuneTellerRedHerringIndex,
    seatOrder: shuffledPlayers,
  }
}

function buildRolePool(setup: SetupDistribution): RoleId[] {
  // Randomly pick minions first — if Baron is chosen, adjust TF/outsider counts
  const selectedMinions = shuffle(MINIONS).slice(0, setup.minions)
  const hasBaron = selectedMinions.includes('baron')

  let tfCount = setup.townsfolk
  let outCount = setup.outsiders
  if (hasBaron) {
    tfCount = Math.max(0, tfCount - 2)
    outCount = outCount + 2
  }

  const selectedTF       = shuffle(TOWNSFOLK).slice(0, tfCount)
  const selectedOutsiders = shuffle(OUTSIDERS).slice(0, outCount)
  const selectedDemons   = shuffle(DEMONS).slice(0, setup.demons)

  return [...selectedTF, ...selectedOutsiders, ...selectedMinions, ...selectedDemons]
}
