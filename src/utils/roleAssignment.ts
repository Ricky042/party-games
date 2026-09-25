import { BotcScript, RoleId } from '../types/game'
import { getRoleArrays, ROLES } from '../data/roles'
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
  cryptographerMarkedIndex: number | null  // Prey: who Cryptographer is secretly trying to guess
  seatOrder: string[]       // playerIds in shuffled seat order
}

export function assignRoles(playerIds: string[], script: BotcScript = 'troubleBrewing'): Assignment {
  const count = playerIds.length
  const setup = getSetup(count)
  const { townsfolk, outsiders, minions, demons } = getRoleArrays(script)

  const roles = buildRolePool(setup, townsfolk, outsiders, minions, demons, script)
  const shuffledRoles = shuffle(roles)

  // Build display roles — Drunk (and Prey's Malfunction, the same idea under a different name)
  // gets a fake Townsfolk role not already in play
  const rolesInPlay = new Set(shuffledRoles)
  const fakeAbilityIndex = shuffledRoles.findIndex(r => r === 'drunk' || r === 'malfunction')
  let fakeDisplayRole: RoleId | null = null
  if (fakeAbilityIndex !== -1) {
    const unusedTownsfolk = townsfolk.filter(r => !rolesInPlay.has(r))
    fakeDisplayRole = unusedTownsfolk.length > 0
      ? shuffle(unusedTownsfolk)[0]
      : shuffle(townsfolk)[0]
  }

  // Lunatic thinks they're the Demon — show them the demon role
  const demonRole = shuffledRoles.find(r => ROLES[r]?.type === 'demon') ?? null

  const displayRoles: RoleId[] = shuffledRoles.map(r => {
    if ((r === 'drunk' || r === 'malfunction') && fakeDisplayRole) return fakeDisplayRole
    if (r === 'lunatic' && demonRole) return demonRole
    return r
  })

  // Demon bluffs: 3 Townsfolk/Outsider roles NOT in play
  const displayRolesSet = new Set(displayRoles)
  const bluffPool = [...townsfolk, ...outsiders].filter(r => !displayRolesSet.has(r) && r !== 'drunk')
  const demonBluffs = shuffle(bluffPool).slice(0, 3)

  // Fortune Teller red herring (TB only; BMR has no Fortune Teller): a random good player, or the
  // Spy (who can register as good). Never the Demon, any other Minion, the Drunk, or the Fortune
  // Teller themselves.
  const isDemon = (r: RoleId) => ROLES[r]?.type === 'demon'
  const demonIndex = shuffledRoles.findIndex(isDemon)
  let fortuneTellerRedHerringIndex: number | null = null
  if (script === 'troubleBrewing') {
    const candidates = shuffledRoles.map((_, i) => i).filter(i => {
      const r = shuffledRoles[i]
      const type = ROLES[r]?.type
      const eligible = type === 'townsfolk' || type === 'outsider' || r === 'spy'
      return eligible && r !== 'drunk' && r !== 'fortuneTeller'
    })
    if (candidates.length > 0) fortuneTellerRedHerringIndex = shuffle(candidates)[0]
  }

  void demonIndex

  // Cryptographer (Prey): one other random living player is secretly marked at game start.
  let cryptographerMarkedIndex: number | null = null
  const cryptographerIdx = shuffledRoles.indexOf('cryptographer')
  if (cryptographerIdx !== -1) {
    const otherIndices = shuffledRoles.map((_, i) => i).filter(i => i !== cryptographerIdx)
    if (otherIndices.length > 0) cryptographerMarkedIndex = shuffle(otherIndices)[0]
  }

  return {
    roles: shuffledRoles,
    displayRoles,
    demonBluffs,
    fortuneTellerRedHerringIndex,
    cryptographerMarkedIndex,
    seatOrder: playerIds,
  }
}

function buildRolePool(
  setup: SetupDistribution,
  townsfolk: RoleId[], outsiders: RoleId[], minions: RoleId[], demons: RoleId[],
  script: BotcScript,
): RoleId[] {
  const selectedMinions = shuffle(minions).slice(0, setup.minions)
  const hasBaron = script === 'troubleBrewing' && selectedMinions.includes('baron')
  const hasGodfather = script === 'badMoonRising' && selectedMinions.includes('godfather')
  const hasMimic = script === 'prey' && selectedMinions.includes('mimic')

  let tfCount = setup.townsfolk
  let outCount = setup.outsiders
  if (hasBaron) {
    tfCount = Math.max(0, tfCount - 2)
    outCount = outCount + 2
  }
  if (hasMimic) {
    // Mimic secretly adds 0-2 extra Outsiders at setup (variable, unlike Baron's fixed +2).
    const extraOutsiders = Math.floor(Math.random() * 3) // 0, 1, or 2
    const applied = Math.min(extraOutsiders, tfCount)
    tfCount = Math.max(0, tfCount - applied)
    outCount = outCount + applied
  }
  if (hasGodfather) {
    if (Math.random() < 0.5 && tfCount >= 1) {
      tfCount--; outCount++          // +1 outsider
    } else if (outCount >= 1) {
      outCount--; tfCount++          // -1 outsider
    } else if (tfCount >= 1) {
      tfCount--; outCount++          // fallback to +1 when 0 outsiders
    }
  }

  const selectedTF        = shuffle(townsfolk).slice(0, tfCount)
  const selectedOutsiders = shuffle(outsiders).slice(0, outCount)
  const selectedDemons    = shuffle(demons).slice(0, setup.demons)

  return [...selectedTF, ...selectedOutsiders, ...selectedMinions, ...selectedDemons]
}
