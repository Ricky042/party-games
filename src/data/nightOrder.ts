import { RoleId } from '../types/game'

// Roles that have a first-night action, in order
export const FIRST_NIGHT_ROLES: (RoleId | 'EVIL_REVEAL')[] = [
  'EVIL_REVEAL' as const,   // Minions see Demon; Demon sees Minions + bluffs
  'poisoner',
  'spy',
  'washerwoman',
  'librarian',
  'investigator',
  'chef',
  'empath',
  'fortuneTeller',
  'butler',
]

// Roles that have an other-night action, in order
// scarletWoman is handled automatically (no player choice)
export const OTHER_NIGHT_ROLES: (RoleId | 'RAVENKEEPER_CONDITIONAL')[] = [
  'poisoner',
  'monk',
  'imp',
  'RAVENKEEPER_CONDITIONAL' as const,  // only if RK was killed tonight
  'undertaker',
  'empath',
  'fortuneTeller',
  'butler',
  'spy',
]
