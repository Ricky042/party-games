import { BotcScript, GameEvent, GameState, NightInfoPayload, NightLogEntry, Player, RoleId } from '../types/game'
import { ROLES, MINIONS, BMR_TOWNSFOLK, BMR_OUTSIDERS, BMR_MINIONS, BMR_DEMONS } from '../data/roles'
import { assignRoles } from './roleAssignment'
import { nightEntryFor, curseEntry } from './nightEntries'

import {
  computeAllNightInfo, computeEmpathInfo, computeFortuneTellerResult, summarizeNightInfo,
  computeWasherwomanInfo, computeLibrarianInfo, computeInvestigatorInfo, computeChefInfo,
  computeSpyInfo, computeUndertakerInfo, computeChamberMaidInfo, isDrunk, ravenkeeperInfo,
} from './nightInfo'
import { votesNeeded } from '../data/setup'

// Belt and braces for the structured night entries: Firebase rejects any undefined value (it has frozen a
// night before), so whatever nightEntryFor builds is passed through JSON, which drops undefined keys.
const cleanEntry = <T,>(e: T | undefined): T | undefined => (e === undefined ? undefined : JSON.parse(JSON.stringify(e)) as T)

// Shabaloth's regurgitation should be a rare, memorable event — not a coin flip every eligible
// night. Capped at how many times it can happen per game, with a low per-attempt chance.
// Special case: if a regurgitated player turns out to be a Minion, that unlocks one additional
// regurgitation for the rest of the game, at a higher chance — but that bonus attempt can only
// bring back a Townsfolk.
const SHABALOTH_MAX_REGURGITATIONS = 1
const SHABALOTH_REGURGITATION_CHANCE = 0.2
const SHABALOTH_MINION_BONUS_CHANCE = 0.35

// Tinker: the chance of dying each night (from night TINKER_FIRST_NIGHT on) while good leads 2:1 or better.
const TINKER_CHANCE = 0.4
const TINKER_FIRST_NIGHT = 3

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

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

// ── NIGHT ORDER ───────────────────────────────────────────────────────────────

// Returns IDs of players who need to make an active choice this night.
// Passive info roles (Washerwoman, Empath, etc.) are NOT included — they see
// their pre-computed info but don't submit a choice.
export function buildNightActors(gs: GameState, isFirstNight: boolean): string[] {
  const actors: string[] = []
  for (const player of Object.values(gs.players)) {
    // Fake-dead Zombuul still acts at night
    if (!player.alive && !(gs.zombuulFakeDead && player.id === gs.impOwnerId && player.role === 'zombuul')) continue
    // The Imp role may have transferred — look up effective role
    const effectiveRole: RoleId = player.id === gs.impOwnerId ? player.role : player.displayRole

    // Cannibal: the Cannibal's OWN role def has hasNightChoice: false (they have no ability of
    // their own), so they must be evaluated against the GAINED ability's def instead, never the
    // generic checks below. If poisoned, they still act — on a fake, meaningless prompt — every
    // night they have any gained ability at all, regardless of what that ability actually is.
    if (effectiveRole === 'cannibal') {
      if (!gs.cannibalRoleId) continue
      if (gs.cannibalPoisoned) { actors.push(player.id); continue }
      const gainedDef = ROLES[gs.cannibalRoleId]
      if (!gainedDef?.hasNightChoice || !gainedDef.otherNights) continue
      const isOnce = gs.cannibalRoleId === 'courtier' || gs.cannibalRoleId === 'professor'
      if (isOnce && (gs.cannibalOnceUsed ?? false)) continue
      if (gs.cannibalRoleId === 'professor' && !Object.values(gs.players).some(p => !p.alive)) continue
      actors.push(player.id)
      continue
    }

    const def = ROLES[effectiveRole]
    if (!def?.hasNightChoice) continue
    const active = isFirstNight ? def.firstNight : def.otherNights
    if (!active) continue
    // Zombuul can't kill if someone was executed today (alive or fake-dead)
    if (!isFirstNight && effectiveRole === 'zombuul' && gs.executedTodayId) continue
    // Assassin only acts if ability not yet used
    if (!isFirstNight && effectiveRole === 'assassin' && (gs.assassinUsed ?? false)) continue
    // Godfather on first night is info-only (no kill choice)
    if (isFirstNight && effectiveRole === 'godfather') continue
    // Godfather only acts on other nights if an outsider died (night kill or day execution)
    if (!isFirstNight && effectiveRole === 'godfather') {
      const executedIsOutsider = gs.executedTodayId
        ? ROLES[gs.players[gs.executedTodayId]?.role]?.type === 'outsider'
        : false
      if (!(gs.outsiderKilledLastNight ?? false) && !executedIsOutsider) continue
    }
    // Courtier only acts if once-per-game not yet used
    if (effectiveRole === 'courtier' && (gs.courtierUsed ?? false)) continue
    // Professor only acts if once-per-game not yet used, and there are dead players to resurrect
    if (effectiveRole === 'professor' && (gs.professorUsed ?? false)) continue
    if (effectiveRole === 'professor' && !Object.values(gs.players).some(p => !p.alive)) continue

    // Prey once-per-game discretionary abilities
    if (effectiveRole === 'volunteer' && (gs.volunteerUsed ?? false)) continue
    if (effectiveRole === 'bulwark' && (gs.bulwarkUsed ?? false)) continue
    if (effectiveRole === 'cryptographer' && (gs.cryptographerUsed ?? false)) continue
    if (effectiveRole === 'recoded' && (gs.recodedUsed ?? false)) continue
    if (effectiveRole === 'recoded' && !Object.values(gs.players).some(p => !p.alive)) continue
    // Recycler is a day-phase ability (Slayer-style), never a night actor
    if (effectiveRole === 'recycler') continue
    // Phantom only acts if at least one living player (besides herself) is still at tier 0
    if (effectiveRole === 'phantom' && !Object.values(gs.players).some(p => p.alive && p.id !== player.id && (p.installedTier ?? 0) === 0)) continue
    // The Nightmare only gets an active prompt on the rare night the highest effective tier is
    // tied — otherwise its kill is fully automatic (see resolveAllNightChoices).
    if (effectiveRole === 'nightmare' && (gs.nightmareTieCandidateIds ?? []).length === 0) continue
    actors.push(player.id)
  }
  return actors
}

// Valid target pool for a player's night choice. Single source of truth for both the live picker
// UI (NightScreen.tsx sorts this by seating before rendering) and the random-fallback fill-in
// below — both must agree on what's a legal pick.
export function getPlayersForChoice(gs: GameState, myPlayerId: string): Player[] {
  const myPlayer = gs.players[myPlayerId]
  if (!myPlayer) return []
  const isImp = myPlayer.role === 'imp' || gs.impOwnerId === myPlayerId
  const isGambler = myPlayer.role === 'gambler' ||
    (myPlayer.role === 'cannibal' && gs.cannibalRoleId === 'gambler')
  const isFortuneTeller = myPlayer.displayRole === 'fortuneTeller'
  const isInnkeeper = myPlayer.role === 'innkeeper' ||
    (myPlayer.role === 'cannibal' && gs.cannibalRoleId === 'innkeeper')
  const isGodfather = myPlayer.role === 'godfather'
  const isAssassin = myPlayer.role === 'assassin'
  const isNightmareTieBreak = myPlayer.role === 'nightmare' && (gs.nightmareTieCandidateIds ?? []).length > 0
  const isAttacker = isImp || isGodfather || isAssassin || isNightmareTieBreak
  const allPlayersForChoice = Object.values(gs.players).filter(p => (p.alive || isAttacker) && (isImp || isGambler || isFortuneTeller || isInnkeeper || p.id !== myPlayerId))
  if (myPlayer.role === 'soothsayer') {
    const guessed = new Set(gs.soothsayerGuessedIds ?? [])
    return allPlayersForChoice.filter(p => !guessed.has(p.id))
  }
  const isProfessor = myPlayer.role === 'professor' || myPlayer.displayRole === 'professor' ||
    (myPlayer.role === 'cannibal' && gs.cannibalRoleId === 'professor')
  const isRecoded = myPlayer.role === 'recoded'
  const isPhantom = myPlayer.role === 'phantom'
  const isVolunteer = myPlayer.role === 'volunteer'

  let pool = allPlayersForChoice
  if (isProfessor || isRecoded) pool = Object.values(gs.players).filter(p => !p.alive)
  else if (isPhantom) pool = Object.values(gs.players).filter(p => p.alive && p.id !== myPlayerId && (p.installedTier ?? 0) === 0)
  else if (isVolunteer) pool = Object.values(gs.players).filter(p => p.id === myPlayerId)
  else if (isNightmareTieBreak) pool = Object.values(gs.players).filter(p => (gs.nightmareTieCandidateIds ?? []).includes(p.id))

  // Exorcist can't pick the same player two nights in a row
  const isExorcist = myPlayer.role === 'exorcist' ||
    (myPlayer.role === 'cannibal' && gs.cannibalRoleId === 'exorcist')
  return (isExorcist && gs.exorcistLastTargetId) ? pool.filter(p => p.id !== gs.exorcistLastTargetId) : pool
}

// Night actions that are still force-filled with a random choice when the timer runs out.
// Only characters whose own choice is a debuff on themselves — sitting the timer out would
// otherwise be a free escape from it:
//  - Butler: must pick a master every night; the master drives their voting restriction.
//  - Gambler: a wrong guess kills them, so not guessing can't be a way to dodge the risk.
// Every other night actor who runs out of time simply does nothing and learns nothing that
// night. Checked against the GAINED ability for a Cannibal, since their own `role` is always
// 'cannibal'.
const FORCED_ON_TIMEOUT: ReadonlySet<string> = new Set(['butler', 'gambler'])

export function isForcedNightAction(gs: GameState, myPlayer: Player): boolean {
  const effectiveRoleId = myPlayer.role === 'cannibal' ? gs.cannibalRoleId : myPlayer.role
  return !!effectiveRoleId && FORCED_ON_TIMEOUT.has(effectiveRoleId)
}

// Generates a fully random valid choice for a player who ran out of time without submitting one.
function buildRandomChoice(
  gs: GameState,
  myPlayerId: string,
  info: NightInfoPayload
): { t1: string; t2?: string; t3?: string } | null {
  const pool = getPlayersForChoice(gs, myPlayerId).map(p => p.id)
  const pickRandom = (excl: string[]): string | null => {
    const avail = pool.filter(id => !excl.includes(id))
    if (avail.length === 0) return null
    return avail[Math.floor(Math.random() * avail.length)]
  }

  switch (info.kind) {
    case 'chooseTarget': {
      const t1 = pickRandom([])
      return t1 ? { t1 } : null
    }
    case 'chooseTwoTargets': {
      const t1 = pickRandom([])
      if (!t1) return null
      const t2 = pickRandom([t1])
      if (!t2) return null
      return { t1, t2 }
    }
    case 'chooseThreeTargets': {
      const t1 = pickRandom([])
      if (!t1) return null
      const t2 = pickRandom([t1])
      if (!t2) return null
      const t3 = pickRandom([t1, t2])
      if (!t3) return null
      return { t1, t2, t3 }
    }
    case 'chooseRole': {
      const roles = info.roles ?? []
      if (roles.length === 0) return null
      return { t1: roles[Math.floor(Math.random() * roles.length)].id }
    }
    case 'chooseTargetAndRole': {
      const roles = info.roles ?? []
      const t1 = pickRandom([])
      if (!t1 || roles.length === 0) return null
      return { t1, t2: roles[Math.floor(Math.random() * roles.length)].id }
    }
    case 'chooseTargetAndOption': {
      const options = info.options ?? []
      const t1 = pickRandom([])
      if (!t1 || options.length === 0) return null
      return { t1, t2: options[Math.floor(Math.random() * options.length)].id }
    }
    default:
      return null
  }
}

// Fills in a random choice for a forced night actor (see isForcedNightAction) who ran out of time.
// Runs host-side, as part of resolution itself — NOT client-side — so it can't race a Firebase
// round-trip the way per-client self-submission did (that approach was removed: the host almost
// always resolved before another client's own timeout write had propagated back to it, so their
// action silently never happened). Everyone else who timed out is left without a choice.
function fillMissingChoices(gs: GameState): Record<string, { t1: string | null; t2: string | null; t3?: string | null }> {
  const choices: Record<string, { t1: string | null; t2: string | null; t3?: string | null }> = { ...(gs.nightChoices ?? {}) }
  for (const actorId of gs.nightActors ?? []) {
    if (choices[actorId]?.t1) continue
    const player = gs.players[actorId]
    const info = gs.nightInfoMap?.[actorId]
    if (!player || !info) continue
    if (!isForcedNightAction(gs, player)) continue
    const built = buildRandomChoice(gs, actorId, info)
    if (built) choices[actorId] = { t1: built.t1, t2: built.t2 ?? null, t3: built.t3 ?? null }
  }
  return choices
}

// ── PREY — NEUROMOD ECONOMY ───────────────────────────────────────────────────
// Flat 1-neuromod-per-tier install cost (confirmed with the user — easy to rebalance later, but
// that would also mean rebalancing minting/player-count). Tally is computed, never stored, to
// avoid any desync risk: sum of every player's installed tier, living or dead.

const NEUROMOD_INSTALL_COST = 1

export function getNeuromodTally(gs: GameState): number {
  return Object.values(gs.players).reduce((sum, p) => sum + (p.installedTier ?? 0), 0)
}

// Strength band scales with the tally relative to starting supply (1 neuromod per player) —
// fractional thresholds, not fixed counts, so they auto-scale with player count.
export function getNightmareBand(gs: GameState): 0 | 1 | 2 | 3 {
  const tally = getNeuromodTally(gs)
  const supply = (gs.seatOrder ?? Object.keys(gs.players)).length
  if (supply <= 0) return 0
  if (tally >= supply) return 3
  if (tally >= (supply * 2) / 3) return 2
  if (tally >= supply / 3) return 1
  return 0
}

// Operator's passive: her own installed tier never counts as more than 1 for the Nightmare's
// targeting math, no matter how high she's actually upgraded.
function effectiveTierForTargeting(player: Player): number {
  const tier = player.installedTier ?? 0
  return player.role === 'operator' ? Math.min(tier, 1) : tier
}

// Returns the living players tied for the highest effective tier — length > 1 means the
// Nightmare's kill needs a tie-break choice; length <= 1 means it's fully automatic.
function getNightmareTieCandidates(gs: GameState): string[] {
  const living = Object.values(gs.players).filter(p => p.alive)
  if (living.length === 0) return []
  const maxTier = Math.max(0, ...living.map(effectiveTierForTargeting))
  const tied = living.filter(p => effectiveTierForTargeting(p) === maxTier)
  return tied.length > 1 ? tied.map(p => p.id) : []
}

export function installNeuromodTier(gs: GameState, playerId: string): Partial<GameState> {
  const player = gs.players[playerId]
  if (!player || !player.alive) return {}
  if ((gs.custodianLockedIds ?? []).includes(playerId)) return {}
  const tier = player.installedTier ?? 0
  if (tier >= 3) return {}
  const discounted = (gs.custodianDiscountIds ?? []).includes(playerId)
  const cost = discounted ? Math.max(0, NEUROMOD_INSTALL_COST - 1) : NEUROMOD_INSTALL_COST
  if ((player.neuromodCurrency ?? 0) < cost) return {}

  const players = { ...gs.players }
  players[playerId] = {
    ...player,
    neuromodCurrency: player.neuromodCurrency - cost,
    installedTier: (tier + 1) as 0 | 1 | 2 | 3,
  }
  const updates: Partial<GameState> = { players }
  if (discounted) {
    updates.custodianDiscountIds = (gs.custodianDiscountIds ?? []).filter(id => id !== playerId)
  }
  return updates
}

// Recycler: once per game, strip ALL of a player's installed tiers down to 0. No refund — the
// tally drops by the full amount removed (buffed from an earlier single-tier/refunded version).
export function recyclerStrip(gs: GameState, recyclerId: string, targetId: string): Partial<GameState> {
  if (gs.recyclerUsed) return {}
  const target = gs.players[targetId]
  if (!target) return {}
  void recyclerId
  const players = { ...gs.players }
  players[targetId] = { ...target, installedTier: 0 }
  return { players, recyclerUsed: true }
}

// Death-transfer: called once the dying player chooses an heir for their unspent neuromods
// (Ravenkeeper-style dawn-window prompt), or the host auto-picks a random living player if they
// don't respond in time.
export function resolveNeuromodHeir(gs: GameState, dyingId: string, heirId: string): Partial<GameState> {
  const dying = gs.players[dyingId]
  if (!dying || (dying.neuromodCurrency ?? 0) <= 0) return { neuromodHeirPromptId: null, neuromodHeirChoiceId: null }
  const heir = gs.players[heirId]
  if (!heir || !heir.alive) return { neuromodHeirPromptId: null, neuromodHeirChoiceId: null }
  const players = { ...gs.players }
  players[dyingId] = { ...dying, neuromodCurrency: 0 }
  players[heirId] = { ...heir, neuromodCurrency: (heir.neuromodCurrency ?? 0) + dying.neuromodCurrency }
  return { players, neuromodHeirPromptId: null, neuromodHeirChoiceId: heirId }
}

// Auto-fallback: picks a random living player (other than the deceased) to inherit unspent
// currency, used when a death-transfer prompt's dawn window closes with no response.
export function autoResolveNeuromodHeir(gs: GameState, dyingId: string): Partial<GameState> {
  const dying = gs.players[dyingId]
  if (!dying || (dying.neuromodCurrency ?? 0) <= 0) return { neuromodHeirPromptId: null }
  const candidates = Object.values(gs.players).filter(p => p.alive && p.id !== dyingId)
  if (candidates.length === 0) return { neuromodHeirPromptId: null }
  const heir = shuffle(candidates)[0]
  return resolveNeuromodHeir(gs, dyingId, heir.id)
}

// ── NIGHT RESOLUTION ──────────────────────────────────────────────────────────

export function startNight(gs: GameState): Partial<GameState> {
  const isFirst = gs.phase === 'roleReveal' || gs.dayNumber === 0

  // Grandmother: pick grandchild on first night. This MUST happen before computeAllNightInfo()
  // below — it used to run after, so gs.grandmotherGrandchildId was always still null at the
  // moment Night 1's info was built, and the Grandmother never actually learned her grandchild.
  let grandmotherGrandchildId = gs.grandmotherGrandchildId ?? null
  if (isFirst && !grandmotherGrandchildId && gs.script === 'badMoonRising') {
    const grandmother = Object.values(gs.players).find(p => p.role === 'grandmother' && p.alive)
    if (grandmother) {
      const candidates = Object.values(gs.players).filter(p =>
        p.alive && p.id !== grandmother.id && ROLES[p.role]?.alignment === 'good'
      )
      if (candidates.length > 0) {
        grandmotherGrandchildId = shuffle(candidates)[0].id
      }
    }
  }
  // Prey: precompute which players (if any) are tied for highest effective tier — this decides
  // whether the Nightmare gets an active tie-break prompt tonight, or acts fully automatically.
  const nightmareTieCandidateIds = gs.script === 'prey' ? getNightmareTieCandidates(gs) : []
  const gsForInfo = { ...gs, grandmotherGrandchildId, nightmareTieCandidateIds } as GameState

  // Preserve the night log — entries are appended during resolveAllNightChoices
  const nightLog: Record<string, NightLogEntry[]> = {}
  for (const [id, entries] of Object.entries(gs.nightLog ?? {})) {
    nightLog[id] = Array.isArray(entries) ? [...entries] : Object.values(entries ?? {})
  }

  // Clear old nightInfoMap keys before writing new ones — Firebase update() merges
  // rather than replacing, so stale entries from previous nights must be explicitly nulled.
  const nulledOldInfoMap = Object.fromEntries(Object.keys(gs.nightInfoMap ?? {}).map(k => [k, null]))
  const nightInfoMap = { ...nulledOldInfoMap, ...computeAllNightInfo(gsForInfo, isFirst) } as Record<string, NightInfoPayload>
  const nightActors  = buildNightActors(gsForInfo, isFirst)

  const clearedPlayers: Record<string, Player> = {}
  for (const [id, p] of Object.entries(gs.players)) {
    clearedPlayers[id] = { ...p, protected: false, hasActedThisNight: false }
  }

  // Courtier: decrement drunk countdown each night start
  let courtierDrunkRole = gs.courtierDrunkRole ?? null
  let courtierNightsLeft = gs.courtierNightsLeft ?? 0
  if (courtierNightsLeft > 0) {
    courtierNightsLeft--
    if (courtierNightsLeft === 0) courtierDrunkRole = null
  }

  return {
    phase: isFirst ? 'firstNight' : 'night',
    nightStep: 0,
    nightActors,
    nightInfoMap,
    nightLog,
    players: clearedPlayers,
    killedLastNightIds: [],
    scarletWomanActivatedId: null,
    goonDrunkedId: null,
    sailorDrunkId: null,
    innkeeperProtectedIds: [],
    innkeeperDrunkId: null,
    minstrelDrunkActive: false,
    moonchildRevengePending: false,
    // Do NOT reset moonchildChosenTargetId here — it must survive into resolveAllNightChoices
    // so the curse can be resolved at night with the correct drunk state check.
    ravenKeeperPromptId: null,
    ravenKeeperChoiceId: null,
    executedTodayId: null,
    executedTodayRole: null,
    grandmotherGrandchildId,
    courtierDrunkRole,
    courtierNightsLeft,
    nightChoices: {},
    nightTimerEndsAt: Date.now() + 30_000,
    nightResolved: false,
    dawnTimerEndsAt: null,
    survivedExecutionId: null,
    survivedExecutionPending: false,
    nullwaveLinkIds: null,
    nightmareTieCandidateIds,
  }
}

// Called when a player submits their night action choice
export function resolveNightAction(
  gs: GameState,
  actorId: string,
  targetId: string | null,
  target2Id?: string | null
): Partial<GameState> {
  const actor = gs.players[actorId]
  if (!actor) return {}

  const effectiveRole = actor.id === gs.impOwnerId ? actor.role : actor.displayRole

  const updates: Partial<GameState> = {}
  const players = { ...gs.players }

  switch (effectiveRole) {
    case 'poisoner': {
      if (targetId) {
        // Clear previous poison first
        for (const p of Object.values(players)) p.poisoned = false
        players[targetId] = { ...players[targetId], poisoned: true }
        updates.players = players
      }
      break
    }

    case 'monk': {
      if (targetId && targetId !== actorId && !isDrunk(actor, gs)) {
        players[targetId] = { ...players[targetId], protected: true }
        updates.players = players
      }
      break
    }

    case 'butler': {
      players[actorId] = { ...players[actorId], butlerMasterId: targetId }
      updates.players = players
      break
    }

    case 'imp': {
      if (!targetId) break
      if (isDrunk(actor, gs)) {
        updates.killedLastNightIds = []  // poisoned/drunk Imp's kill fails silently
        break
      }
      const { newPlayers, killedIds, scarletWomanId, ravenKeeperId, newDemonId } = resolveImpKill(gs, players, actorId, targetId)
      updates.players = newPlayers
      updates.killedLastNightIds = killedIds
      updates.scarletWomanActivatedId = scarletWomanId
      if (newDemonId) updates.impOwnerId = newDemonId

      if (scarletWomanId) {
        // Transfer Imp role to Scarlet Woman
        updates.impOwnerId = scarletWomanId
        updates.players[scarletWomanId] = { ...updates.players[scarletWomanId], role: 'imp' as RoleId, displayRole: 'imp' as RoleId }
      }

      if (ravenKeeperId) {
        updates.ravenKeeperPromptId = ravenKeeperId
      }
      break
    }

    case 'fortuneTeller': {
      if (targetId && target2Id) {
        const result = computeFortuneTellerResult(gs, actor, targetId, target2Id)
        const currentMap = { ...gs.nightInfoMap }
        currentMap[actorId] = result
        updates.nightInfoMap = currentMap
      }
      break
    }

    case 'ravenkeeper': {
      if (targetId) {
        const target = gs.players[targetId]
        const result = ravenkeeperInfo(gs, actor, target)
        const currentMap = { ...gs.nightInfoMap }
        currentMap[actorId] = result
        updates.nightInfoMap = currentMap
        updates.ravenKeeperChoiceId = targetId
      }
      break
    }
  }

  // Mark actor as done
  if (!updates.players) updates.players = { ...gs.players }
  if (updates.players[actorId]) {
    updates.players[actorId] = { ...updates.players[actorId], hasActedThisNight: true }
  }

  return updates
}

// ── SIMULTANEOUS NIGHT RESOLUTION ─────────────────────────────────────────────

// BotC Trouble Brewing night order (simultaneous submission, resolved in order):
// Night 1:  Poisoner → WW → Librarian → Investigator → Chef → Empath → FT → Butler → Spy
// Other:    Poisoner → Monk → Imp (+ Scarlet Woman + Ravenkeeper if killed) → Empath → FT → Undertaker → Butler → Spy
// Note: Ravenkeeper wakes interactively after Imp kills them, before Empath is shown at dawn.
/** A killer's dawn line: who they attacked, never whether it worked ("You attacked Sam", "… Sam & Iris",
 *  "… Sam, Iris & Kai"). The dawn deaths tell everyone who died, so this gives nothing extra away; the same
 *  wording for every Demon, the Lunatic and the Godfather keeps the Lunatic from learning it isn't the Demon. */
function attackedLine(names: string[]): string {
  const list = names.length <= 1 ? (names[0] ?? '?') : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`
  return `You attacked ${list}`
}

function resolveAllNightChoicesInner(gs: GameState): Partial<GameState> {
  const choices = fillMissingChoices(gs)
  const isFirstNight = gs.phase === 'firstNight'
  let players: Record<string, Player> = {}
  for (const [id, p] of Object.entries(gs.players)) players[id] = { ...p }

  const nightInfoMap = { ...gs.nightInfoMap }
  let killedLastNightIds: string[] = []
  let scarletWomanActivatedId: string | null = null
  let ravenKeeperPromptId: string | null = null
  let impOwnerId = gs.impOwnerId
  let newPukkaVictimId = gs.pukkaVictimId ?? null
  let newPoSkippedLastNight = gs.poSkippedLastNight ?? false
  let newLunaticPoSkippedLastNight = gs.lunaticPoSkippedLastNight ?? false
  let newShabalothLastTargetIds: string[] = gs.shabalothLastTargetIds ?? []
  let newShabalothRegurgitationsUsed = gs.shabalothRegurgitationsUsed ?? 0
  let newShabalothMinionRegurgitated = gs.shabalothMinionRegurgitated ?? false
  let shabalothRevivedId: string | null = null
  let newAssassinUsed = gs.assassinUsed ?? false
  let newDevilsAdvocateProtectedId: string | null = null
  let newOutsiderKilledLastNight = false
  let newGoonDrunkedId: string | null = null
  let newGoonIsEvil = gs.goonIsEvil ?? false
  let moonchildRevengePending = false
  let newFoolUsed = gs.foolUsed ?? false
  let newSailorDrunkId: string | null = null
  let newExorcistLastTargetId = gs.exorcistLastTargetId ?? null
  let newInnkeeperProtectedIds: string[] = []
  let newInnkeeperDrunkId: string | null = null
  let exorcistBlockedDemon = false
  let blockingExorcistId: string | null = null
  let newCourtierUsed = gs.courtierUsed ?? false
  let newCourtierDrunkRole: RoleId | null = gs.courtierDrunkRole ?? null
  let newCourtierNightsLeft = gs.courtierNightsLeft ?? 0
  let newProfessorUsed = gs.professorUsed ?? false
  let newSoothsayerGuessedIds: string[] = [...(gs.soothsayerGuessedIds ?? [])]
  const newCannibalPoisoned = gs.cannibalPoisoned ?? false
  let newCannibalOnceUsed = gs.cannibalOnceUsed ?? false
  const demonKillIds: string[] = []

  // Prey state trackers
  let newOverseerBlockedId: string | null = null
  let newNullwaveLinkIds: [string, string] | null = null
  let newCustodianLockedIds: string[] = []
  let newCustodianDiscountIds: string[] = [...(gs.custodianDiscountIds ?? [])]
  let newDistillerDrunkId: string | null = null
  let newPhantomPoisonedId: string | null = null
  let newBulwarkProtectedId: string | null = gs.bulwarkProtectedId ?? null
  let newBulwarkUsed = gs.bulwarkUsed ?? false
  let newVolunteerSubstituteActive = false
  let newVolunteerUsed = gs.volunteerUsed ?? false
  let newCryptographerUsed = gs.cryptographerUsed ?? false
  let newRecodedUsed = gs.recodedUsed ?? false
  let newMimicDisguiseRoleId: RoleId | null = gs.mimicDisguiseRoleId ?? null
  let newTransfusionSwapPending = false
  let newNeuromodHeirPromptId: string | null = null

  // 1. Clear poison from previous night
  for (const id of Object.keys(players)) players[id] = { ...players[id], poisoned: false }

  // 1b. Goon: scan all submitted choices (seat order) to find first player who targeted the Goon.
  //     That player becomes goon-drunk for the rest of the night + following day.
  if (gs.script === 'badMoonRising') {
    const goon = Object.values(gs.players).find(p => p.role === 'goon' && p.alive)
    if (goon) {
      const turnOrder = gs.nightActors.length > 0 ? gs.nightActors : (gs.seatOrder ?? Object.keys(gs.players))
      for (const seatId of turnOrder) {
        if (seatId === goon.id) continue
        const ch = choices[seatId]
        if (!ch) continue
        if (ch.t1 === goon.id || ch.t2 === goon.id || ch.t3 === goon.id) {
          newGoonDrunkedId = seatId
          const targeter = gs.players[seatId]
          if (targeter) {
            const prevGoonIsEvil = gs.goonIsEvil ?? false
            newGoonIsEvil = ROLES[targeter.role]?.alignment === 'evil'
            // Goon never learns who targeted them, and learns nothing at all if their alignment didn't change
            if (newGoonIsEvil !== prevGoonIsEvil) {
              nightInfoMap[goon.id] = {
                kind: 'activeResult',
                headline: `You are now ${newGoonIsEvil ? 'evil' : 'good'}.`,
              }
            }
          }
          break
        }
      }
    }
  }

  // 2. Apply Poisoner's choice
  const poisoner = Object.values(gs.players).find(p => p.alive && p.role === 'poisoner')
  if (poisoner && choices[poisoner.id]?.t1) {
    const tid = choices[poisoner.id].t1!
    if (players[tid]) players[tid] = { ...players[tid], poisoned: true }
  }

  // Helper: check if a player is drunk from any source (using current-night local state)
  const isEffDrunk = (p: Player): boolean =>
    isDrunk(p, { ...gs, goonDrunkedId: newGoonDrunkedId, sailorDrunkId: newSailorDrunkId,
                 innkeeperDrunkId: newInnkeeperDrunkId, courtierDrunkRole: newCourtierDrunkRole,
                 cannibalPoisoned: newCannibalPoisoned,
                 distillerDrunkId: newDistillerDrunkId, phantomPoisonedId: newPhantomPoisonedId } as GameState)

  // ── 2c. PREY — all 21 base role mechanics ────────────────────────────────────
  // Everything here is additive and script-gated; TB/BMR resolution above/below is untouched.
  if (gs.script === 'prey') {
    // Telepath: hijacks another player's night choice before anything else reads it. Scoped to
    // chooseTarget-shaped abilities only for this pass (single-target override).
    const telepath = Object.values(gs.players).find(p => p.alive && p.role === 'telepath')
    if (telepath && choices[telepath.id]?.t1 && choices[telepath.id]?.t2) {
      const controlledId = choices[telepath.id].t1!
      const forcedTargetId = choices[telepath.id].t2!
      if (choices[controlledId]) {
        choices[controlledId] = { ...choices[controlledId], t1: forcedTargetId }
      }
    }

    // Weaver: force-installs a neuromod into an unwilling target (raises the tally).
    const weaver = Object.values(gs.players).find(p => p.alive && p.role === 'weaver')
    if (weaver && choices[weaver.id]?.t1) {
      const tid = choices[weaver.id].t1!
      const target = players[tid]
      if (target) {
        const tier = target.installedTier ?? 0
        if (tier < 3) players[tid] = { ...target, installedTier: (tier + 1) as 0 | 1 | 2 | 3 }
      }
    }

    // Technician: mint a free neuromod, or audit a target's exact tier (dawn feedback below).
    const technician = Object.values(gs.players).find(p => p.alive && p.role === 'technician')
    if (technician && choices[technician.id]?.t1 && choices[technician.id]?.t2) {
      const tid = choices[technician.id].t1!
      const option = choices[technician.id].t2!
      if (option === 'mint' && players[tid]) {
        players[tid] = { ...players[tid], neuromodCurrency: (players[tid].neuromodCurrency ?? 0) + 1 }
      }
      // 'audit' feedback is built in the dawn activeResult pass below (needs the final tier).
    }

    // Distiller: chosen player becomes drunk until dusk.
    const distiller = Object.values(gs.players).find(p => p.alive && p.role === 'distiller')
    if (distiller && choices[distiller.id]?.t1) {
      newDistillerDrunkId = choices[distiller.id].t1!
    }

    // Phantom: poisons a player still at tier 0 for the night.
    const phantom = Object.values(gs.players).find(p => p.alive && p.role === 'phantom')
    if (phantom && choices[phantom.id]?.t1) {
      newPhantomPoisonedId = choices[phantom.id].t1!
    }

    // Overseer: chosen player can't be nominated tomorrow.
    const overseer = Object.values(gs.players).find(p => p.alive && p.role === 'overseer')
    if (overseer && choices[overseer.id]?.t1) {
      newOverseerBlockedId = choices[overseer.id].t1!
    }

    // Nullwave: any ability targeting one of these two tonight hits the other instead.
    const nullwave = Object.values(gs.players).find(p => p.alive && p.role === 'nullwave')
    if (nullwave && choices[nullwave.id]?.t1 && choices[nullwave.id]?.t2) {
      const [a, b] = [choices[nullwave.id].t1!, choices[nullwave.id].t2!]
      newNullwaveLinkIds = [a, b]
      const swap = (id: string) => (id === a ? b : id === b ? a : id)
      for (const [actorId, c] of Object.entries(choices)) {
        if (actorId === nullwave.id) continue
        choices[actorId] = { ...c, t1: c.t1 ? swap(c.t1) : c.t1, t2: c.t2 ? swap(c.t2) : c.t2, t3: c.t3 ? swap(c.t3) : c.t3 }
      }
    }

    // Custodian: locks a player's install for tomorrow, or applies their saved discount.
    const custodian = Object.values(gs.players).find(p => p.alive && p.role === 'custodian')
    if (custodian && choices[custodian.id]?.t1) {
      const tid = choices[custodian.id].t1!
      newCustodianLockedIds = [tid]
      if (!newCustodianDiscountIds.includes(tid)) newCustodianDiscountIds = [...newCustodianDiscountIds, tid]
    }

    // Mimic: disguises as a chosen living Townsfolk role for detection purposes.
    const mimic = Object.values(gs.players).find(p => p.alive && p.role === 'mimic')
    if (mimic && choices[mimic.id]?.t1) {
      newMimicDisguiseRoleId = choices[mimic.id].t1 as RoleId
    }

    // Volunteer: once per game, offers herself as tonight's Nightmare target.
    const volunteer = Object.values(gs.players).find(p => p.alive && p.role === 'volunteer')
    if (volunteer && !gs.volunteerUsed && choices[volunteer.id]?.t1 === volunteer.id) {
      newVolunteerSubstituteActive = true
      newVolunteerUsed = true
    }

    // Bulwark: once per game, marks a standing protection that survives until it triggers.
    const bulwark = Object.values(gs.players).find(p => p.alive && p.role === 'bulwark')
    if (bulwark && !gs.bulwarkUsed && choices[bulwark.id]?.t1) {
      newBulwarkProtectedId = choices[bulwark.id].t1!
      newBulwarkUsed = true
    }

    // Cryptographer: once per game, guesses who was secretly marked at game start.
    const cryptographer = Object.values(gs.players).find(p => p.alive && p.role === 'cryptographer')
    if (cryptographer && !gs.cryptographerUsed && choices[cryptographer.id]?.t1) {
      newCryptographerUsed = true
      const guess = choices[cryptographer.id].t1!
      if (guess === gs.cryptographerMarkedId) {
        const nm = Object.values(gs.players).find(p => p.role === 'nightmare' || p.id === gs.impOwnerId)
        nightInfoMap[cryptographer.id] = { kind: 'activeResult', headline: 'Correct!', detail: `The Nightmare is ${nm?.name ?? '?'}.` }
      } else {
        const fakeTarget = shuffle(Object.values(gs.players).filter(p => p.id !== cryptographer.id))[0]
        nightInfoMap[cryptographer.id] = { kind: 'activeResult', headline: 'Wrong.', detail: `You're told (falsely) that the Nightmare is ${fakeTarget?.name ?? '?'}.` }
      }
    }

    // Recoded: once per game, becomes a dead player's role and alignment, fresh at tier 0.
    const recoded = Object.values(gs.players).find(p => p.alive && p.role === 'recoded')
    if (recoded && !gs.recodedUsed && choices[recoded.id]?.t1) {
      const tid = choices[recoded.id].t1!
      const deadTarget = gs.players[tid]
      if (deadTarget && !deadTarget.alive) {
        newRecodedUsed = true
        players[recoded.id] = { ...players[recoded.id], role: deadTarget.role, displayRole: deadTarget.role, installedTier: 0 }
        if (ROLES[deadTarget.role]?.type === 'demon') impOwnerId = recoded.id
        nightInfoMap[recoded.id] = { kind: 'activeResult', headline: `You are now the ${ROLES[deadTarget.role]?.name ?? '?'}.` }
      }
    }

    // Psychologist: same/different alignment for 2 chosen players.
    const psychologist = Object.values(gs.players).find(p => p.alive && p.role === 'psychologist')
    if (psychologist && choices[psychologist.id]?.t1 && choices[psychologist.id]?.t2) {
      const t1 = gs.players[choices[psychologist.id].t1!]
      const t2 = gs.players[choices[psychologist.id].t2!]
      const same = t1 && t2 && ROLES[t1.role]?.alignment === ROLES[t2.role]?.alignment
      nightInfoMap[psychologist.id] = { kind: 'yesno', question: 'Do they share the same alignment?', answer: !!same }
    }

    // Surveyor: evil-player count in the shorter seating arc to a chosen player.
    const surveyor = Object.values(gs.players).find(p => p.alive && p.role === 'surveyor')
    if (surveyor && choices[surveyor.id]?.t1) {
      const order = gs.seatOrder ?? Object.keys(gs.players)
      const iIdx = order.indexOf(surveyor.id)
      const tIdx = order.indexOf(choices[surveyor.id].t1!)
      if (iIdx !== -1 && tIdx !== -1) {
        const n = order.length
        const forward = (tIdx - iIdx + n) % n
        const backward = (iIdx - tIdx + n) % n
        const shortArcIds = forward <= backward
          ? Array.from({ length: forward - 1 }, (_, k) => order[(iIdx + 1 + k) % n])
          : Array.from({ length: backward - 1 }, (_, k) => order[(tIdx + 1 + k) % n])
        const evilCount = shortArcIds.filter(id => ROLES[gs.players[id]?.role]?.alignment === 'evil').length
        nightInfoMap[surveyor.id] = { kind: 'count', label: 'evil players between you', count: evilCount }
      }
    }

    // Cartographer: passive — direction/distance to the current highest-tier living player.
    const cartographer = Object.values(gs.players).find(p => p.alive && p.role === 'cartographer')
    if (cartographer) {
      const order = gs.seatOrder ?? Object.keys(gs.players)
      const living = Object.values(gs.players).filter(p => p.alive && p.id !== cartographer.id)
      const maxTier = Math.max(0, ...living.map(effectiveTierForTargeting))
      const topPlayers = living.filter(p => effectiveTierForTargeting(p) === maxTier)
      const target = topPlayers.length > 0 ? shuffle(topPlayers)[0] : null
      if (target) {
        const n = order.length
        const iIdx = order.indexOf(cartographer.id)
        const tIdx = order.indexOf(target.id)
        const forward = (tIdx - iIdx + n) % n
        const backward = (iIdx - tIdx + n) % n
        const dist = Math.min(forward, backward)
        const dir = forward <= backward ? 'clockwise' : 'counter-clockwise'
        nightInfoMap[cartographer.id] = { kind: 'count', label: `seats away, ${dir}`, count: dist }
      }
    }

    // Transfusion: if she died by execution today, the Nightmare's death-swap triggers — simplified
    // to an automatic random swap rather than an interactive Nightmare choice (see design doc).
    if (gs.executedTodayId && gs.players[gs.executedTodayId]?.role === 'transfusion') {
      const livingOthers = Object.values(players).filter(p => p.alive)
      if (livingOthers.length >= 2) {
        const [a, b] = shuffle(livingOthers).slice(0, 2)
        const aRole = players[a.id].role, aDisplay = players[a.id].displayRole
        players[a.id] = { ...players[a.id], role: players[b.id].role, displayRole: players[b.id].displayRole }
        players[b.id] = { ...players[b.id], role: aRole, displayRole: aDisplay }
      }
      newTransfusionSwapPending = false
    }
  }

  // 2b. BMR roles that act on BOTH first night and other nights
  if (gs.script === 'badMoonRising') {
    // Sailor: decide who is drunk (Townsfolk/Outsider target → target drunk; Minion/Demon target
    // → Sailor drunk instead). Only the Sailor is ever protected from dying at night — the ability
    // does not protect the chosen target from anything.
    const sailor = Object.values(gs.players).find(p => p.role === 'sailor' && p.alive)
    if (sailor && choices[sailor.id]?.t1 && !isEffDrunk(players[sailor.id])) {
      const tid = choices[sailor.id].t1!
      const targetRoleType = ROLES[gs.players[tid]?.role]?.type
      newSailorDrunkId = (targetRoleType === 'minion' || targetRoleType === 'demon') ? sailor.id : tid
      if (newSailorDrunkId !== sailor.id && players[sailor.id]) {
        players[sailor.id] = { ...players[sailor.id], protected: true }
      }
    }

    // Devil's Advocate on first night (existing else-block code only runs on other nights)
    if (isFirstNight) {
      const da = Object.values(gs.players).find(p => p.alive && p.role === 'devilsAdvocate' && !p.poisoned && p.id !== newGoonDrunkedId)
      if (da && choices[da.id]?.t1) {
        const chosen = choices[da.id].t1!
        if (chosen !== gs.devilsAdvocateProtectedId) newDevilsAdvocateProtectedId = chosen
      }
    }

    // Courtier: once per game, drunk a role for 3 nights
    const courtier = Object.values(gs.players).find(p => p.role === 'courtier' && p.alive)
    if (courtier && !gs.courtierUsed && choices[courtier.id]?.t1) {
      // Ability is always consumed when activated (drunk or not)
      newCourtierUsed = true
      if (!isEffDrunk(players[courtier.id])) {
        newCourtierDrunkRole = choices[courtier.id].t1! as RoleId
        newCourtierNightsLeft = 3
      }
      // If drunk: shot consumed, no effect applied
    }
  }

  if (isFirstNight) {
    // Night 1 order (after Poisoner): WW → Librarian → Investigator → Chef → Empath → FT → Butler → Spy
    const gs1 = { ...gs, players } as GameState
    const ww = Object.values(gs.players).find(p => p.alive && p.displayRole === 'washerwoman')
    if (ww) nightInfoMap[ww.id] = computeWasherwomanInfo(gs1, players[ww.id])

    const lib = Object.values(gs.players).find(p => p.alive && p.displayRole === 'librarian')
    if (lib) nightInfoMap[lib.id] = computeLibrarianInfo(gs1, players[lib.id])

    const inv = Object.values(gs.players).find(p => p.alive && p.displayRole === 'investigator')
    if (inv) nightInfoMap[inv.id] = computeInvestigatorInfo(gs1, players[inv.id])

    const chef = Object.values(gs.players).find(p => p.alive && p.displayRole === 'chef')
    if (chef) nightInfoMap[chef.id] = computeChefInfo(gs1, players[chef.id])

    const empath = Object.values(gs.players).find(p => p.alive && p.displayRole === 'empath')
    if (empath) nightInfoMap[empath.id] = computeEmpathInfo(gs1, players[empath.id])

    // FT (night 1)
    const ftN1 = Object.values(gs.players).find(p => p.alive && (p.role === 'fortuneTeller' || p.displayRole === 'fortuneTeller'))
    if (ftN1 && choices[ftN1.id]?.t1 && choices[ftN1.id]?.t2) {
      nightInfoMap[ftN1.id] = computeFortuneTellerResult(gs1, players[ftN1.id], choices[ftN1.id].t1!, choices[ftN1.id].t2!)
    }

    // Butler master choice (night 1) — random if not submitted
    const butlerN1 = Object.values(gs.players).find(p => p.alive && (p.role === 'butler' || p.displayRole === 'butler'))
    if (butlerN1) {
      let masterId = choices[butlerN1.id]?.t1 ?? null
      if (!masterId) {
        const others = Object.values(players).filter(p => p.alive && p.id !== butlerN1.id)
        if (others.length > 0) masterId = others[Math.floor(Math.random() * others.length)].id
      }
      players[butlerN1.id] = { ...players[butlerN1.id], butlerMasterId: masterId }
    }

    const spy = Object.values(gs.players).find(p => p.alive && p.role === 'spy')
    if (spy) nightInfoMap[spy.id] = computeSpyInfo(gs1)

    // Pukka night 1: poison the chosen victim and record them for next-night kill
    if (gs.script === 'badMoonRising') {
      const pukkaP = gs.impOwnerId ? gs.players[gs.impOwnerId] : null
      if (pukkaP?.role === 'pukka' && choices[pukkaP.id]?.t1) {
        newPukkaVictimId = choices[pukkaP.id].t1!
        if (players[newPukkaVictimId]) {
          players[newPukkaVictimId] = { ...players[newPukkaVictimId], poisoned: true }
        }
      }
      // Chambermaid on first night
      const cmN1 = Object.values(gs.players).find(p => p.role === 'chambermaid' && p.alive)
      if (cmN1 && choices[cmN1.id]?.t1 && choices[cmN1.id]?.t2) {
        const gs1cm = { ...gs, players, nightActors: gs.nightActors } as GameState
        nightInfoMap[cmN1.id] = computeChamberMaidInfo(gs1cm, players[cmN1.id], choices[cmN1.id].t1!, choices[cmN1.id].t2!)
      }
    }

  } else {
    // Other nights order: Monk → Imp (+ Scarlet Woman) → Empath → FT → Undertaker → Butler → Spy

    // 2c. BMR other-night townsfolk (Innkeeper, Exorcist) — before Monk and demon kills
    if (gs.script === 'badMoonRising') {
      // Innkeeper: protect 2 players, drunk one randomly. Can choose themselves — but if that
      // coin flip makes the Innkeeper the drunk one, their own ability has malfunctioned, so
      // NEITHER chosen player is protected that night.
      const innkeeper = Object.values(gs.players).find(p => p.role === 'innkeeper' && p.alive)
      if (innkeeper && choices[innkeeper.id]?.t1 && choices[innkeeper.id]?.t2 && !isEffDrunk(players[innkeeper.id])) {
        const tid1 = choices[innkeeper.id].t1!
        const tid2 = choices[innkeeper.id].t2!
        const drunkPick = Math.random() < 0.5 ? tid1 : tid2
        newInnkeeperDrunkId = drunkPick
        if (drunkPick !== innkeeper.id) {
          newInnkeeperProtectedIds = [tid1, tid2]
          if (players[tid1]) players[tid1] = { ...players[tid1], protected: true }
          if (players[tid2]) players[tid2] = { ...players[tid2], protected: true }
        }
      }

      // Exorcist: if demon chosen, block their kill this night
      const exorcist = Object.values(gs.players).find(p => p.role === 'exorcist' && p.alive)
      if (exorcist && choices[exorcist.id]?.t1 && !isEffDrunk(players[exorcist.id])) {
        const tid = choices[exorcist.id].t1!
        if (tid !== gs.exorcistLastTargetId) {
          newExorcistLastTargetId = tid
          if (tid === gs.impOwnerId) { exorcistBlockedDemon = true; blockingExorcistId = exorcist.id }
        }
      }
    }

    // Tea Lady: compute protected IDs before any kills
    const teaLadyProtected = new Set<string>()
    if (gs.script === 'badMoonRising') {
      const teaLady = Object.values(gs.players).find(p =>
        (p.role === 'teaLady' || (p.role === 'cannibal' && gs.cannibalRoleId === 'teaLady')) &&
        p.alive && !isEffDrunk(players[p.id])
      )
      if (teaLady) {
        const aliveOrder = (gs.seatOrder ?? []).filter(id => players[id]?.alive)
        const idx = aliveOrder.indexOf(teaLady.id)
        if (idx !== -1 && aliveOrder.length >= 3) {
          const leftId  = aliveOrder[(idx - 1 + aliveOrder.length) % aliveOrder.length]
          const rightId = aliveOrder[(idx + 1) % aliveOrder.length]
          if (leftId !== teaLady.id && rightId !== teaLady.id) {
            const leftGood  = ROLES[players[leftId]?.role]?.alignment === 'good'
            const rightGood = ROLES[players[rightId]?.role]?.alignment === 'good'
            if (leftGood && rightGood) { teaLadyProtected.add(leftId); teaLadyProtected.add(rightId) }
          }
        }
      }
    }

    // Kill helper: checks generic protection (Innkeeper/Sailor/etc.) + Tea Lady + Fool, then kills
    const attemptKill = (targetId: string, bypassProtection = false): boolean => {
      if (!players[targetId]?.alive) return false
      if (!bypassProtection) {
        if (players[targetId].protected) return false
        if (teaLadyProtected.has(targetId)) return false
        if (players[targetId].role === 'fool' && !newFoolUsed && !isEffDrunk(players[targetId])) {
          newFoolUsed = true
          nightInfoMap[targetId] = { kind: 'activeResult', headline: 'Your fool ability saved you!', detail: 'The first time you would have died, you didn\'t.' }
          return false
        }
        if (players[targetId].role === 'cannibal' && gs.cannibalRoleId === 'fool' && !newCannibalOnceUsed && !isEffDrunk(players[targetId])) {
          newCannibalOnceUsed = true
          nightInfoMap[targetId] = { kind: 'activeResult', headline: 'Your Fool ability saved you!', detail: 'You will die next time.' }
          return false
        }
      }
      players[targetId] = { ...players[targetId], alive: false }
      killedLastNightIds.push(targetId)
      return true
    }

    // 3. Apply Monk's protection (real role only; skip if goon-drunk)
    const monk = Object.values(gs.players).find(p => p.alive && p.role === 'monk')
    if (monk && monk.id !== newGoonDrunkedId && choices[monk.id]?.t1) {
      const tid = choices[monk.id].t1!
      if (tid !== monk.id && players[tid]) players[tid] = { ...players[tid], protected: true }
    }

    // 4. Resolve demon kills
    // Zombuul may still act while publicly fake-dead
    const demonPlayer = gs.impOwnerId ? gs.players[gs.impOwnerId] ?? null : null
    const demonIsActive = demonPlayer != null && (demonPlayer.alive || (gs.zombuulFakeDead && demonPlayer.role === 'zombuul'))
    if (demonIsActive && !exorcistBlockedDemon && demonPlayer.id !== newGoonDrunkedId && gs.script === 'badMoonRising' && !isEffDrunk(demonPlayer)) {
      const choice = choices[demonPlayer.id]
      switch (demonPlayer.role) {
        case 'zombuul': {
          if (!gs.executedTodayId && choice?.t1) {
            if (attemptKill(choice.t1)) demonKillIds.push(choice.t1)
          }
          break
        }
        case 'pukka': {
          // Resolve last night's poisoned victim: dies if still poisoned and not otherwise
          // protected (e.g. by the Innkeeper) — either way the poison is spent and cured, so a
          // saved victim doesn't stay poisoned (and isn't mistaken for drunk) afterward.
          if (gs.pukkaVictimId) {
            if (attemptKill(gs.pukkaVictimId)) demonKillIds.push(gs.pukkaVictimId)
            if (players[gs.pukkaVictimId]) players[gs.pukkaVictimId] = { ...players[gs.pukkaVictimId], poisoned: false }
          }
          newPukkaVictimId = choice?.t1 ?? null
          if (newPukkaVictimId && players[newPukkaVictimId]) {
            players[newPukkaVictimId] = { ...players[newPukkaVictimId], poisoned: true }
          }
          break
        }
        case 'shabaloth': {
          // Revival candidates are both of last night's targets, dead now — whether they died
          // from that attack or were already dead when targeted (a decoy, including a dead
          // teammate eaten to try to bring them back). Kept rare: low per-attempt chance, capped
          // per game — UNLESS a previous revival turned out to be a Minion, which unlocks one
          // extra (higher-chance, Townsfolk-only) revival for the rest of the game.
          const bonusAttempt = newShabalothMinionRegurgitated && newShabalothRegurgitationsUsed >= SHABALOTH_MAX_REGURGITATIONS
          const regurgitationCap = SHABALOTH_MAX_REGURGITATIONS + (newShabalothMinionRegurgitated ? 1 : 0)
          const regurgitationChance = bonusAttempt ? SHABALOTH_MINION_BONUS_CHANCE : SHABALOTH_REGURGITATION_CHANCE
          let revivePool = newShabalothLastTargetIds.filter(id => players[id] && !players[id].alive)
          if (bonusAttempt) revivePool = revivePool.filter(id => ROLES[players[id].role]?.type === 'townsfolk')
          if (revivePool.length > 0 && newShabalothRegurgitationsUsed < regurgitationCap &&
              Math.random() < regurgitationChance) {
            shabalothRevivedId = revivePool[Math.floor(Math.random() * revivePool.length)]
            newShabalothRegurgitationsUsed++
            players[shabalothRevivedId] = { ...players[shabalothRevivedId], alive: true, ghostVoteUsed: false }
            // The regurgitated player regains their ability, even a once-per-game one already
            // spent (and, if they're the Cannibal, whatever once-per-game ability they'd gained).
            const revived = players[shabalothRevivedId]
            if (revived.role === 'courtier') newCourtierUsed = false
            if (revived.role === 'professor') newProfessorUsed = false
            if (revived.role === 'assassin') newAssassinUsed = false
            if (revived.role === 'cannibal') newCannibalOnceUsed = false
            if (ROLES[revived.role]?.type === 'minion') newShabalothMinionRegurgitated = true
          }
          const nextTargets: string[] = []
          for (const tid of [choice?.t1, choice?.t2].filter(Boolean) as string[]) {
            nextTargets.push(tid)
            if (attemptKill(tid)) demonKillIds.push(tid)
          }
          newShabalothLastTargetIds = nextTargets
          break
        }
        case 'po': {
          if (gs.poSkippedLastNight) {
            for (const tid of [choice?.t1, choice?.t2, choice?.t3].filter(Boolean) as string[]) {
              if (attemptKill(tid)) demonKillIds.push(tid)
            }
            newPoSkippedLastNight = false
          } else if (choice?.t1) {
            if (attemptKill(choice.t1)) demonKillIds.push(choice.t1)
            newPoSkippedLastNight = false
          } else {
            newPoSkippedLastNight = true
          }
          break
        }
      }
    } else if (demonPlayer?.alive && gs.script === 'prey' && !isEffDrunk(demonPlayer)) {
      // Real rule: auto-targets whichever living player holds the highest EFFECTIVE installed
      // tier (Operator's passive cap applied) — no free choice, except to break a genuine tie.
      // Volunteer's substitution (if active) overrides the computed target entirely.
      const band = getNightmareBand(gs)
      const livingNow = () => Object.values(players).filter(p => p.alive)
      const volunteer = Object.values(gs.players).find(p => p.role === 'volunteer')

      let primaryTargetId: string | null = null
      if (volunteer && newVolunteerSubstituteActive && players[volunteer.id]?.alive) {
        primaryTargetId = volunteer.id
      } else {
        const living = livingNow()
        const maxTier = Math.max(0, ...living.map(effectiveTierForTargeting))
        const candidates = living.filter(p => effectiveTierForTargeting(p) === maxTier)
        if (candidates.length === 1) {
          primaryTargetId = candidates[0].id
        } else if (candidates.length > 1) {
          const choice = choices[demonPlayer.id]
          const submitted = choice?.t1 && candidates.some(c => c.id === choice.t1) ? choice.t1 : null
          primaryTargetId = submitted ?? shuffle(candidates)[0].id
        }
      }

      if (primaryTargetId) {
        const bypass = band >= 3
        const wasBulwarkProtected = newBulwarkProtectedId === primaryTargetId
        if (wasBulwarkProtected && !bypass) {
          // Bulwark's standing protection: survive, but lose all tier progress instead.
          players[primaryTargetId] = { ...players[primaryTargetId], installedTier: 0 }
          newBulwarkProtectedId = null
          nightInfoMap[primaryTargetId] = { kind: 'activeResult', headline: 'Bulwark saved you from the Nightmare!', detail: 'You lost all installed tier progress.' }
        } else {
          if (wasBulwarkProtected) newBulwarkProtectedId = null
          if (attemptKill(primaryTargetId, bypass)) {
            demonKillIds.push(primaryTargetId)
            // Death-transfer: dying player with unspent currency gets a dawn-window heir prompt.
            if ((players[primaryTargetId].neuromodCurrency ?? 0) > 0) newNeuromodHeirPromptId = primaryTargetId
          }
        }
      }

      // Band 2+: also kill the second-highest effective-tier living player (excluding the primary).
      if (band >= 2) {
        const remaining = livingNow().filter(p => p.id !== primaryTargetId)
        if (remaining.length > 0) {
          const maxTier2 = Math.max(0, ...remaining.map(effectiveTierForTargeting))
          const secondCandidates = remaining.filter(p => effectiveTierForTargeting(p) === maxTier2)
          const secondTargetId = shuffle(secondCandidates)[0]?.id
          if (secondTargetId) {
            const secondBulwark = newBulwarkProtectedId === secondTargetId
            if (secondBulwark && band < 3) {
              players[secondTargetId] = { ...players[secondTargetId], installedTier: 0 }
              newBulwarkProtectedId = null
              nightInfoMap[secondTargetId] = { kind: 'activeResult', headline: 'Bulwark saved you from the Nightmare!', detail: 'You lost all installed tier progress.' }
            } else {
              if (secondBulwark) newBulwarkProtectedId = null
              if (attemptKill(secondTargetId, band >= 3)) {
                demonKillIds.push(secondTargetId)
                if ((players[secondTargetId].neuromodCurrency ?? 0) > 0) newNeuromodHeirPromptId = secondTargetId
              }
            }
          }
        }
      }

      // Dawn feedback for the Nightmare — set directly here since on most nights she never
      // submits a choice at all (fully automatic), so the choices-driven activeResult switch
      // below would never fire for her.
      if (primaryTargetId) {
        const killedNames = [primaryTargetId, ...(band >= 2 ? demonKillIds.filter(id => id !== primaryTargetId) : [])]
          .filter(id => killedLastNightIds.includes(id))
          .map(id => gs.players[id]?.name ?? '?')
        // Firebase rejects explicit `undefined` values — omit `detail` entirely when band is 0
        // rather than setting it to undefined.
        // Told only who she attacked, never whether it worked (the dawn deaths tell everyone that)
        const attacked = attackedLine([gs.players[primaryTargetId]?.name ?? '?'])
        nightInfoMap[demonPlayer.id] = killedNames.length > 0 && band >= 1
          ? { kind: 'activeResult', headline: attacked, detail: `Tally band ${band} — strength is escalating.` }
          : { kind: 'activeResult', headline: attacked }
      }

      // Transfusion: if she died to the Nightmare tonight, trigger her death-swap immediately
      // (simplified to an automatic random swap — see design doc).
      const transfusionPlayer = Object.values(gs.players).find(p => p.role === 'transfusion')
      if (transfusionPlayer && killedLastNightIds.includes(transfusionPlayer.id)) {
        const livingOthers = Object.values(players).filter(p => p.alive)
        if (livingOthers.length >= 2) {
          const [a, b] = shuffle(livingOthers).slice(0, 2)
          const aRole = players[a.id].role, aDisplay = players[a.id].displayRole
          players[a.id] = { ...players[a.id], role: players[b.id].role, displayRole: players[b.id].displayRole }
          players[b.id] = { ...players[b.id], role: aRole, displayRole: aDisplay }
        }
      }
    } else if (demonPlayer?.alive && gs.script === 'troubleBrewing') {
      // Trouble Brewing: Imp kill (with Scarlet Woman / Ravenkeeper).
      // Must stay TB-only: without this check, a BMR demon blocked by the Exorcist (or
      // goon-drunk, or otherwise drunk) fell through into this branch and got treated as an
      // Imp — wrongly killing via their auto-filled t1 alone (ignoring t2/t3) and leaving
      // BMR-specific state (e.g. Po's poSkippedLastNight charge) stuck unresolved.
      if (choices[demonPlayer.id]?.t1) {
        const { newPlayers, killedIds, scarletWomanId, ravenKeeperId, newDemonId } = resolveImpKill(
          { ...gs, players } as GameState, players, demonPlayer.id, choices[demonPlayer.id].t1!
        )
        players = newPlayers
        killedLastNightIds = killedIds
        if (scarletWomanId) {
          scarletWomanActivatedId = scarletWomanId
          impOwnerId = scarletWomanId
          nightInfoMap[scarletWomanId] = { kind: 'becameDemon', note: 'The Demon died. You are now the Imp.' }
        }
        if (newDemonId) {
          impOwnerId = newDemonId
          nightInfoMap[newDemonId] = { kind: 'becameDemon', note: 'The Demon died. You are now the Imp.' }
        }
        if (ravenKeeperId) ravenKeeperPromptId = ravenKeeperId
      }
    }

    // Lunatic mimicking Po: tracks its own charge state independently of the real Po's —
    // their kills never land, but the picker (1 vs. 3 targets) must reflect what the Lunatic
    // themselves did last night, not what the real demon did.
    if (gs.script === 'badMoonRising') {
      const lunatic = Object.values(gs.players).find(p => p.role === 'lunatic' && p.alive)
      if (lunatic && lunatic.displayRole === 'po') {
        const lChoice = choices[lunatic.id]
        newLunaticPoSkippedLastNight = !(gs.lunaticPoSkippedLastNight ?? false) && !lChoice?.t1
      }
    }

    // 4b. BMR minion kills (Godfather, Assassin) + DA tracking
    if (gs.script === 'badMoonRising') {
      // Godfather: kills if outsider died (day execution OR prior night kill)
      const executedIsOutsider = gs.executedTodayId
        ? ROLES[gs.players[gs.executedTodayId]?.role]?.type === 'outsider'
        : false
      if ((gs.outsiderKilledLastNight ?? false) || executedIsOutsider) {
        const godfather = Object.values(gs.players).find(p => p.alive && p.role === 'godfather' && !p.poisoned && p.id !== newGoonDrunkedId)
        if (godfather && choices[godfather.id]?.t1) {
          attemptKill(choices[godfather.id].t1!)
        }
      }
      // Assassin: one-shot kill bypassing ALL protection — including Goon's drunk-the-targeter
      // defence. If Assassin targets the Goon: Goon's alignment flips AND Assassin's kill fires.
      const assassin = Object.values(gs.players).find(p => p.alive && p.role === 'assassin')
      if (assassin && !gs.assassinUsed && choices[assassin.id]?.t1) {
        const tid = choices[assassin.id].t1!
        if (players[tid]) {
          // A drunk or poisoned Assassin kills no one, but the ability is still spent (as in the real game),
          // so a second prompt the next night can't tell them they were poisoned.
          if (!isEffDrunk(players[assassin.id])) attemptKill(tid, true)  // bypasses all protection including Fool + Tea Lady + Goon
          newAssassinUsed = true
        }
      }
      // Devil's Advocate: record who is protected (full isDrunk check)
      const daGs = { ...gs, goonDrunkedId: newGoonDrunkedId, sailorDrunkId: newSailorDrunkId,
                     innkeeperDrunkId: newInnkeeperDrunkId, courtierDrunkRole: newCourtierDrunkRole } as GameState
      const da = Object.values(gs.players).find(p => p.alive && p.role === 'devilsAdvocate' && !isDrunk(p, daGs))
      if (da && choices[da.id]?.t1) {
        const chosen = choices[da.id].t1!
        // Can't protect same player two nights in a row
        if (chosen !== gs.devilsAdvocateProtectedId) {
          newDevilsAdvocateProtectedId = chosen
        }
      }
    }

    // Track outsider night kills so Godfather can act next night
    for (const killedId of killedLastNightIds) {
      if (ROLES[gs.players[killedId]?.role]?.type === 'outsider') {
        newOutsiderKilledLastNight = true
        break
      }
    }

    // 4c. BMR townsfolk post-kill resolutions
    if (gs.script === 'badMoonRising') {
      // Grandmother: if grandchild was killed by demon tonight, Grandmother also dies
      // (only if Grandmother is not drunk/poisoned — drunk Grandmother loses the co-death link)
      if (gs.grandmotherGrandchildId && demonKillIds.includes(gs.grandmotherGrandchildId)) {
        const grandmother = Object.values(gs.players).find(p => p.role === 'grandmother' && p.alive)
        if (grandmother && !isEffDrunk(players[grandmother.id])) attemptKill(grandmother.id)
      }

      // Professor: once per game, resurrect a dead Townsfolk (ability consumed even when drunk)
      const professor = Object.values(gs.players).find(p => p.role === 'professor' && p.alive)
      if (professor && !gs.professorUsed && choices[professor.id]?.t1) {
        newProfessorUsed = true
        if (!isEffDrunk(players[professor.id])) {
          const tid = choices[professor.id].t1!
          const target = players[tid]
          if (target && !target.alive && ROLES[target.role]?.type === 'townsfolk') {
            players[tid] = { ...players[tid], alive: true }
            killedLastNightIds = killedLastNightIds.filter(id => id !== tid)
            // Professor is never told the resurrected player's role — only that they're back.
            nightInfoMap[professor.id] = { kind: 'activeResult', headline: `${target.name} was resurrected` }
          } else {
            nightInfoMap[professor.id] = { kind: 'activeResult', headline: 'No resurrection', detail: 'Your target was not a Townsfolk.' }
          }
        } else {
          nightInfoMap[professor.id] = { kind: 'activeResult', headline: 'Your ability malfunctioned.', detail: 'Ability consumed — no resurrection occurred.' }
        }
      }

      // Gambler: t1 = target player, t2 = guessed role ID — must pick every night; if wrong (or no pick), dies.
      // Never reveal whether the guess was right or the Gambler was simply drunk — only whether
      // they lived or died, so a drunk Gambler can never be distinguished from a correct one.
      const gambler = Object.values(gs.players).find(p => p.role === 'gambler' && p.alive)
      if (gambler) {
        const gamblerDrunk = isEffDrunk(players[gambler.id])
        if (choices[gambler.id]?.t1 && choices[gambler.id]?.t2) {
          const targetId    = choices[gambler.id].t1!
          const guessedRole = choices[gambler.id].t2! as RoleId
          const actualRole  = players[targetId]?.role
          const died = !gamblerDrunk && actualRole !== guessedRole && attemptKill(gambler.id, true)
          nightInfoMap[gambler.id] = { kind: 'activeResult', headline: died ? 'You do not wake up.' : 'You wake up, alive.' }
        } else if (!gamblerDrunk) {
          // Gambler must act every night — failure to pick is treated as a wrong guess
          attemptKill(gambler.id, true)
          nightInfoMap[gambler.id] = { kind: 'activeResult', headline: 'You do not wake up.' }
        }
      }

      // Soothsayer: t1 = player, t2 = guessed character. Right and sober: a random living Townsfolk or
      // Outsider (never the Soothsayer) dies, with the normal protections (Tea Lady, Innkeeper, the Fool...).
      // The guess is used up either way, and the Soothsayer is told only what they guessed, never whether it
      // was right: the dawn deaths say who died.
      const soothsayer = Object.values(gs.players).find(p => p.role === 'soothsayer' && p.alive)
      if (soothsayer && choices[soothsayer.id]?.t1 && choices[soothsayer.id]?.t2) {
        const targetId    = choices[soothsayer.id].t1!
        const guessedRole = choices[soothsayer.id].t2! as RoleId
        if (!newSoothsayerGuessedIds.includes(targetId)) newSoothsayerGuessedIds = [...newSoothsayerGuessedIds, targetId]
        if (!isEffDrunk(players[soothsayer.id]) && players[targetId]?.role === guessedRole) {
          const good = Object.values(players).filter(p => p.alive && p.id !== soothsayer.id &&
            (ROLES[p.role]?.type === 'townsfolk' || ROLES[p.role]?.type === 'outsider'))
          if (good.length > 0) attemptKill(shuffle(good)[0].id)
        }
        nightInfoMap[soothsayer.id] = {
          kind: 'activeResult',
          headline: `You guessed ${players[targetId]?.name ?? '?'} is the ${ROLES[guessedRole]?.name ?? '?'}`,
        }
      }

      // Chambermaid: count how many of chosen 2 players are in nightActors
      const chambermaid = Object.values(gs.players).find(p => p.role === 'chambermaid' && p.alive)
      if (chambermaid && choices[chambermaid.id]?.t1 && choices[chambermaid.id]?.t2) {
        const gs2cm = { ...gs, players, nightActors: gs.nightActors } as GameState
        nightInfoMap[chambermaid.id] = computeChamberMaidInfo(gs2cm, players[chambermaid.id], choices[chambermaid.id].t1!, choices[chambermaid.id].t2!)
      }

      // Cannibal: resolve gained active ability. As in real BOTC, the Cannibal is never told
      // WHICH ability they have — they only ever see an echo of their own pick (a bare count for
      // info-gathering abilities, never names/roles/effect specifics). If poisoned, the ability
      // doesn't function at all: their pick has no effect and the "feedback" is fabricated
      // nonsense about random players — exactly like a Drunk Townsfolk's fake info.
      const cannibal = Object.values(gs.players).find(p => p.role === 'cannibal' && p.alive)
      if (cannibal && gs.cannibalRoleId && choices[cannibal.id]?.t1) {
        const cc = choices[cannibal.id]
        if (isEffDrunk(players[cannibal.id])) {
          const randomAlivePlayer = () => {
            const pool = Object.values(players).filter(p => p.alive && p.id !== cannibal.id)
            return pool.length > 0 ? shuffle(pool)[0].name : '?'
          }
          const randomRoleName = () => {
            const pool = [...BMR_TOWNSFOLK, ...BMR_OUTSIDERS, ...BMR_MINIONS, ...BMR_DEMONS]
            return ROLES[shuffle(pool)[0]]?.name ?? '?'
          }
          switch (gs.cannibalRoleId) {
            case 'chambermaid':
              nightInfoMap[cannibal.id] = { kind: 'count', label: '', count: Math.floor(Math.random() * 3) }
              break
            case 'gambler':
              nightInfoMap[cannibal.id] = { kind: 'activeResult', headline: 'You survive.' }
              break
            case 'innkeeper':
              nightInfoMap[cannibal.id] = { kind: 'activeResult', headline: `You chose ${randomAlivePlayer()} & ${randomAlivePlayer()}.` }
              break
            case 'courtier':
              nightInfoMap[cannibal.id] = { kind: 'activeResult', headline: `You chose ${randomRoleName()}.` }
              break
            default:
              nightInfoMap[cannibal.id] = { kind: 'activeResult', headline: `You chose ${randomAlivePlayer()}.` }
          }
        } else {
          switch (gs.cannibalRoleId) {
            case 'sailor': {
              const tid = cc.t1!
              const tType = ROLES[gs.players[tid]?.role]?.type
              newSailorDrunkId = (tType === 'minion' || tType === 'demon') ? cannibal.id : tid
              if (newSailorDrunkId !== cannibal.id && players[cannibal.id]) players[cannibal.id] = { ...players[cannibal.id], protected: true }
              nightInfoMap[cannibal.id] = { kind: 'activeResult', headline: `You chose ${players[tid]?.name ?? '?'}.` }
              break
            }
            case 'monk': {
              const tid = cc.t1!
              if (players[tid]) players[tid] = { ...players[tid], protected: true }
              nightInfoMap[cannibal.id] = { kind: 'activeResult', headline: `You chose ${players[tid]?.name ?? '?'}.` }
              break
            }
            case 'exorcist': {
              const tid = cc.t1!
              if (tid !== gs.exorcistLastTargetId && tid === gs.impOwnerId) { exorcistBlockedDemon = true; blockingExorcistId = cannibal.id }
              newExorcistLastTargetId = tid
              nightInfoMap[cannibal.id] = { kind: 'activeResult', headline: `You chose ${players[tid]?.name ?? '?'}.` }
              break
            }
            case 'innkeeper': {
              if (cc.t2) {
                const tid1 = cc.t1!, tid2 = cc.t2
                const drunkPick = Math.random() < 0.5 ? tid1 : tid2
                newInnkeeperDrunkId = drunkPick
                if (drunkPick !== cannibal.id) {
                  newInnkeeperProtectedIds = [tid1, tid2]
                  if (players[tid1]) players[tid1] = { ...players[tid1], protected: true }
                  if (players[tid2]) players[tid2] = { ...players[tid2], protected: true }
                }
                nightInfoMap[cannibal.id] = { kind: 'activeResult', headline: `You chose ${players[tid1]?.name ?? '?'} & ${players[tid2]?.name ?? '?'}.` }
              }
              break
            }
            case 'gambler': {
              if (cc.t2) {
                const targetId = cc.t1!, guessedRole = cc.t2 as RoleId
                const actualRole = players[targetId]?.role
                if (actualRole !== guessedRole) attemptKill(cannibal.id, true)
                nightInfoMap[cannibal.id] = { kind: 'activeResult', headline: actualRole === guessedRole ? 'You survive.' : 'You die.' }
              }
              break
            }
            case 'chambermaid': {
              if (cc.t2) {
                const gs2cc = { ...gs, players, nightActors: gs.nightActors } as GameState
                const info = computeChamberMaidInfo(gs2cc, players[cannibal.id], cc.t1!, cc.t2)
                nightInfoMap[cannibal.id] = info.kind === 'count' ? { kind: 'count', label: '', count: info.count } : info
              }
              break
            }
            case 'courtier': {
              if (!newCannibalOnceUsed) {
                const roleId = cc.t1 as RoleId
                newCourtierDrunkRole = roleId
                newCourtierNightsLeft = 3
                newCannibalOnceUsed = true
                nightInfoMap[cannibal.id] = { kind: 'activeResult', headline: `You chose ${ROLES[roleId]?.name ?? '?'}.` }
              }
              break
            }
            case 'professor': {
              if (!newCannibalOnceUsed) {
                const tid = cc.t1!
                const target = players[tid]
                if (target && !target.alive && ROLES[target.role]?.type === 'townsfolk') {
                  players[tid] = { ...players[tid], alive: true }
                  killedLastNightIds = killedLastNightIds.filter(id => id !== tid)
                }
                nightInfoMap[cannibal.id] = { kind: 'activeResult', headline: `You chose ${target?.name ?? '?'}.` }
                newCannibalOnceUsed = true
              }
              break
            }
          }
        }
      }
    }

    // 4d. BMR outsider passive triggers
    if (gs.script === 'badMoonRising') {
      // Moonchild: if killed tonight, set pending dawn revenge choice
      const moonchild = Object.values(gs.players).find(p => p.role === 'moonchild')
      if (moonchild && killedLastNightIds.includes(moonchild.id)) {
        moonchildRevengePending = true
      }
      // Tinker: a TINKER_CHANCE death each night while the good team is well ahead (≥2:1 alive). Never on
      // nights 1 and 2 (almost every game starts at 2:1 or better, so it would be a likely death before the
      // town has properly talked). Drunk/poisoned Tinker is immune to this random death.
      const tinker = Object.values(players).find(p => p.role === 'tinker' && p.alive)
      const tinkerNight = gs.dayNumber + 1
      if (tinker && tinkerNight >= TINKER_FIRST_NIGHT && !isEffDrunk(players[tinker.id])) {
        const aliveGood = Object.values(players).filter(p => p.alive && ROLES[p.role]?.alignment === 'good').length
        const aliveEvil = Object.values(players).filter(p => p.alive && ROLES[p.role]?.alignment === 'evil').length
        if (aliveEvil > 0 && aliveGood >= aliveEvil * 2 && Math.random() < TINKER_CHANCE) {
          players[tinker.id] = { ...players[tinker.id], alive: false }
          killedLastNightIds.push(tinker.id)
        }
      }
    }

    // 4e. Moonchild curse: resolve kill stored from previous day choice
    // The kill lands only if the Moonchild is SOBER at night (not when they chose during day).
    // Goon's alignment is captured at choice time and stored in moonchildChosenTargetWasGood.
    if (gs.moonchildChosenTargetId) {
      const moonchild = Object.values(gs.players).find(p => p.role === 'moonchild')
      if (moonchild) {
        const currGsForMoon = { ...gs, players, goonDrunkedId: newGoonDrunkedId, sailorDrunkId: newSailorDrunkId,
                                innkeeperDrunkId: newInnkeeperDrunkId, courtierDrunkRole: newCourtierDrunkRole } as GameState
        const moonchildSober = !isDrunk(moonchild, currGsForMoon)
        if (moonchildSober && (gs.moonchildChosenTargetWasGood ?? false)) {
          attemptKill(gs.moonchildChosenTargetId)
        }
        nightInfoMap[moonchild.id] = { kind: 'activeResult',
          headline: !moonchildSober ? 'Your curse was broken — you were drunk at night.'
                  : (gs.moonchildChosenTargetWasGood ? `${gs.players[gs.moonchildChosenTargetId]?.name ?? '?'} died from your curse.` : 'Your target was not good — no kill.'),
        }
      }
    }

    const gs2 = { ...gs, players } as GameState

    // 5. Empath (post-kill)
    const empath = Object.values(gs.players).find(p => p.alive && p.displayRole === 'empath')
    if (empath) nightInfoMap[empath.id] = computeEmpathInfo(gs2, players[empath.id])

    // 6. Fortune Teller (post-poison, post-kill)
    const ftN = Object.values(gs.players).find(p => p.alive && (p.role === 'fortuneTeller' || p.displayRole === 'fortuneTeller'))
    if (ftN && choices[ftN.id]?.t1 && choices[ftN.id]?.t2) {
      nightInfoMap[ftN.id] = computeFortuneTellerResult(gs2, players[ftN.id], choices[ftN.id].t1!, choices[ftN.id].t2!)
    }

    // 7. Undertaker (sees last execution)
    const undertaker = Object.values(gs.players).find(p => p.alive && p.displayRole === 'undertaker')
    if (undertaker) {
      const ut = computeUndertakerInfo(gs2, players[undertaker.id])
      if (ut) nightInfoMap[undertaker.id] = ut
    }

    // 8. Butler master choice — random if not submitted
    const butler = Object.values(gs.players).find(p => p.alive && (p.role === 'butler' || p.displayRole === 'butler'))
    if (butler) {
      let masterId = choices[butler.id]?.t1 ?? null
      if (!masterId) {
        const others = Object.values(players).filter(p => p.alive && p.id !== butler.id)
        if (others.length > 0) masterId = others[Math.floor(Math.random() * others.length)].id
      }
      players[butler.id] = { ...players[butler.id], butlerMasterId: masterId }
    }

    // 9. Spy (sees post-kill grimoire)
    const spy = Object.values(gs.players).find(p => p.alive && p.role === 'spy')
    if (spy) nightInfoMap[spy.id] = computeSpyInfo(gs2)

    // 10. Uplink (Prey) — resolves LAST, after every other target has been finalized (including
    // Telepath's override and Nullwave's redirect), so "who targeted them tonight" is accurate.
    if (gs.script === 'prey') {
      const uplink = Object.values(gs.players).find(p => p.alive && p.role === 'uplink')
      if (uplink && choices[uplink.id]?.t1) {
        const watched = choices[uplink.id].t1!
        const targeters = Object.entries(choices)
          .filter(([actorId, c]) => actorId !== uplink.id && (c.t1 === watched || c.t2 === watched || c.t3 === watched))
          .map(([actorId]) => gs.players[actorId]?.name ?? '?')
        nightInfoMap[uplink.id] = targeters.length > 0
          ? { kind: 'count', label: `player(s) targeted ${gs.players[watched]?.name ?? '?'} tonight`, count: targeters.length, names: targeters }
          : { kind: 'count', label: `player(s) targeted ${gs.players[watched]?.name ?? '?'} tonight`, count: 0 }
      }
    }
  }

  // 7. Build activeResult payloads for active roles that submitted choices.
  //    Replaces their choice prompt with a rich result shown during the dawn window.
  for (const [pid, choice] of Object.entries(choices)) {
    const p = gs.players[pid]
    if (!p || !choice.t1) continue
    const effectiveRole: RoleId = p.id === gs.impOwnerId ? p.role : p.displayRole
    const t1Name = players[choice.t1]?.name ?? '?'
    const t2Name = choice.t2 ? (players[choice.t2]?.name ?? '?') : null

    // Lunatic: their "kills" never actually happen. Every Demon (and the Lunatic) is told only who
    // it attacked, never whether it worked, so nothing in the Lunatic's own feedback shows it isn't
    // the real Demon. The dawn deaths tell everyone who died.
    // A Lunatic who thinks they're the Pukka gets the Pukka's own line.
    if (p.role === 'lunatic') {
      const targets = [choice.t1, choice.t2, choice.t3].filter(Boolean) as string[]
      nightInfoMap[pid] = p.displayRole === 'pukka'
        ? { kind: 'activeResult', headline: `${t1Name} is poisoned`, detail: 'They will die next night.' }
        : { kind: 'activeResult', headline: attackedLine(targets.map(tid => players[tid]?.name ?? '?')) }
      continue
    }

    // The Demon only learns they were blocked at dawn — not during the night — and is told
    // who the Exorcist is (a rules deviation from the base game, deliberately requested: the
    // Exorcist stays silent on whether they hit, the Demon gets the direct callout instead).
    if (exorcistBlockedDemon && pid === gs.impOwnerId) {
      const exorcistName = blockingExorcistId ? (players[blockingExorcistId]?.name ?? '?') : '?'
      nightInfoMap[pid] = { kind: 'activeResult', headline: 'You were blocked by the Exorcist!', detail: `The Exorcist is ${exorcistName}.` }
      continue
    }

    switch (effectiveRole) {
      case 'poisoner':
        nightInfoMap[pid] = { kind: 'activeResult', headline: `You poisoned ${t1Name}` }
        break
      case 'monk':
        nightInfoMap[pid] = { kind: 'activeResult', headline: `You protected ${t1Name}` }
        break
      case 'butler':
        nightInfoMap[pid] = { kind: 'activeResult', headline: `${t1Name} is your Master for tomorrow` }
        break
      case 'imp': {
        if (choice.t1 === pid) {
          const newImpName = players[impOwnerId ?? '']?.name
          // Firebase rejects explicit `undefined` values — omit `detail` entirely rather than
          // setting it to undefined when there's no new Imp to name.
          nightInfoMap[pid] = newImpName
            ? { kind: 'activeResult', headline: 'You killed yourself', detail: `${newImpName} is now the Imp.` }
            : { kind: 'activeResult', headline: 'You killed yourself' }
        } else {
          nightInfoMap[pid] = { kind: 'activeResult', headline: attackedLine([t1Name]) }
        }
        break
      }
      case 'fortuneTeller': {
        if (t2Name) {
          const yesno = nightInfoMap[pid]
          const answer = yesno?.kind === 'yesno' ? yesno.answer : false
          nightInfoMap[pid] = {
            kind: 'activeResult',
            headline: `You divined ${t1Name} & ${t2Name}`,
            detail: answer ? 'Yes. One of them is the Demon.' : 'No. Neither of them is the Demon.',
          }
        }
        break
      }
      case 'zombuul': {
        if (gs.executedTodayId) {
          nightInfoMap[pid] = { kind: 'activeResult', headline: 'Someone died today — you could not kill' }
        } else {
          nightInfoMap[pid] = { kind: 'activeResult', headline: attackedLine([t1Name]) }
        }
        break
      }
      case 'nightmare': {
        // Feedback already set directly in the Prey targeting block above (covers both the
        // fully-automatic case and the rare tie-break case) — don't overwrite it here.
        break
      }
      case 'technician': {
        if (choice.t2 === 'audit') {
          nightInfoMap[pid] = { kind: 'activeResult', headline: `${t1Name} is at tier ${players[choice.t1]?.installedTier ?? 0}` }
        } else {
          nightInfoMap[pid] = { kind: 'activeResult', headline: `You minted a neuromod for ${t1Name}` }
        }
        break
      }
      case 'overseer':
        nightInfoMap[pid] = { kind: 'activeResult', headline: `${t1Name} cannot be nominated tomorrow` }
        break
      case 'nullwave':
        if (t2Name) nightInfoMap[pid] = { kind: 'activeResult', headline: `Linked ${t1Name} & ${t2Name}`, detail: 'Any ability aimed at one hits the other tonight.' }
        break
      case 'custodian':
        nightInfoMap[pid] = { kind: 'activeResult', headline: `${t1Name} is locked out of installing tomorrow`, detail: 'Their next install will cost 1 less.' }
        break
      case 'distiller':
        nightInfoMap[pid] = { kind: 'activeResult', headline: `You chose ${t1Name}.` }
        break
      case 'weaver':
        nightInfoMap[pid] = { kind: 'activeResult', headline: `You force-installed a neuromod into ${t1Name}` }
        break
      case 'phantom':
        nightInfoMap[pid] = { kind: 'activeResult', headline: `You poisoned ${t1Name}` }
        break
      case 'mimic':
        nightInfoMap[pid] = { kind: 'activeResult', headline: `You are disguised as the ${ROLES[choice.t1 as RoleId]?.name ?? '?'}` }
        break
      case 'telepath':
        if (t2Name) nightInfoMap[pid] = { kind: 'activeResult', headline: `You forced ${t1Name} to target ${t2Name}` }
        break
      case 'volunteer':
        nightInfoMap[pid] = { kind: 'activeResult', headline: 'You offered yourself to the Nightmare tonight.' }
        break
      case 'bulwark':
        nightInfoMap[pid] = { kind: 'activeResult', headline: `${t1Name} is now protected`, detail: 'The next time they would die, they survive but lose all tier progress.' }
        break
      case 'pukka': {
        nightInfoMap[pid] = { kind: 'activeResult', headline: `${t1Name} is poisoned`, detail: 'They will die next night.' }
        break
      }
      case 'shabaloth': {
        const t2n = choice.t2 ? (players[choice.t2]?.name ?? '?') : null
        const headline = attackedLine(t2n ? [t1Name, t2n] : [t1Name])
        // Firebase rejects explicit `undefined` values — this bug froze the game at night forever
        // (the resolve write always failed) whenever the real demon was Shabaloth and no one was
        // revived: omit `detail` entirely instead of setting it to undefined.
        nightInfoMap[pid] = shabalothRevivedId
          ? { kind: 'activeResult', headline, detail: `${players[shabalothRevivedId]?.name ?? '?'} was regurgitated — they came back to life!` }
          : { kind: 'activeResult', headline }
        break
      }
      case 'po': {
        if (newPoSkippedLastNight) {
          nightInfoMap[pid] = { kind: 'activeResult', headline: 'You chose to wait', detail: 'You will kill 3 players next night.' }
        } else {
          const kills = [choice.t1, choice.t2, choice.t3].filter(Boolean).map(id => players[id as string]?.name ?? '?')
          nightInfoMap[pid] = { kind: 'activeResult', headline: attackedLine(kills) }
        }
        break
      }
      case 'godfather': {
        nightInfoMap[pid] = { kind: 'activeResult', headline: attackedLine([t1Name]) }
        break
      }
      case 'assassin': {
        nightInfoMap[pid] = { kind: 'activeResult', headline: attackedLine([t1Name]) }
        break
      }
      case 'devilsAdvocate': {
        nightInfoMap[pid] = { kind: 'activeResult', headline: `${t1Name} is protected from execution tomorrow` }
        break
      }
      case 'sailor': {
        // Never reveal who ended up drunk — just echo the Sailor's own choice.
        nightInfoMap[pid] = { kind: 'activeResult', headline: `You chose ${t1Name}.` }
        break
      }
      case 'innkeeper': {
        if (choice.t2) {
          const t2n = players[choice.t2]?.name ?? '?'
          // The Innkeeper is never told which of the two ends up drunk
          nightInfoMap[pid] = { kind: 'activeResult',
            headline: `${t1Name} & ${t2n} are protected tonight`,
            detail: 'One of them is drunk until dusk.' }
        }
        break
      }
      case 'exorcist': {
        // The Exorcist is never told whether they picked the Demon — same "echo your own
        // choice, no mechanism reveal" treatment as Sailor/Innkeeper. They have to infer
        // success from the day's body count, not a direct confirmation.
        nightInfoMap[pid] = { kind: 'activeResult', headline: `You chose ${t1Name}.` }
        break
      }
      case 'courtier': {
        if (newCourtierUsed && newCourtierDrunkRole) {
          nightInfoMap[pid] = { kind: 'activeResult', headline: `${ROLES[newCourtierDrunkRole]?.name ?? '?'} is drunk for 3 nights` }
        }
        break
      }
      case 'professor': {
        // Feedback already set in resolution block above; don't overwrite
        break
      }
      case 'chambermaid': {
        // Feedback already set in resolution block above; don't overwrite
        break
      }
      case 'gambler':
      case 'soothsayer': {
        // Feedback already set in resolution block above; don't overwrite
        break
      }
    }
  }

  // Build night log entries
  const nightNumber = gs.dayNumber + 1

  // The night's truth, kept for the end-of-game story (never shown during play): who was poisoned or drunk
  const truthPoisoned = Object.values(players).filter(p => p.alive && (p.poisoned || newPhantomPoisonedId === p.id)).map(p => p.id)
  const truthDrunk = Object.values(players).filter(p => p.alive && !truthPoisoned.includes(p.id) && isEffDrunk(p)).map(p => p.id)
  const nightTruth = { ...(gs.nightTruth ?? {}), [`n${nightNumber}`]: { poisoned: truthPoisoned, drunk: truthDrunk } }
  const nightLog: Record<string, NightLogEntry[]> = {}
  for (const [id, entries] of Object.entries(gs.nightLog ?? {})) {
    nightLog[id] = Array.isArray(entries) ? [...entries] : Object.values(entries ?? {})
  }

  // Each line also carries its structured form `e` (final_A/log): the history is drawn in symbols from it.
  // `e` is left out, never undefined, when it can't be built (Firebase rejects undefined).
  const logCtx = { players: gs.players, nightChoices: gs.nightChoices }
  for (const [key, info] of Object.entries(nightInfoMap)) {
    if (!key.startsWith('evil_')) continue
    const pid = key.slice(5)
    const s = summarizeNightInfo(info)
    const e = s ? cleanEntry(nightEntryFor(logCtx, pid, info)) : undefined
    if (s) nightLog[pid] = [...(nightLog[pid] ?? []), { night: nightNumber, summary: s, ...(e ? { e } : {}) }]
  }

  for (const [pid, info] of Object.entries(nightInfoMap)) {
    if (pid.startsWith('evil_')) continue
    if (info === null || info.kind === 'chooseTarget' || info.kind === 'chooseTwoTargets') continue
    const s = summarizeNightInfo(info)
    const e = s ? cleanEntry(nightEntryFor(logCtx, pid, info)) : undefined
    if (s) nightLog[pid] = [...(nightLog[pid] ?? []), { night: nightNumber, summary: s, ...(e ? { e } : {}) }]
  }

  // Your own death goes in your history too (everyone sees it at dawn, so nothing private)
  for (const pid of killedLastNightIds) {
    if (gs.players[pid]) nightLog[pid] = [...(nightLog[pid] ?? []), { night: nightNumber, summary: 'You died in the night.', e: { k: 'died' } }]
  }

  return {
    players,
    killedLastNightIds,
    scarletWomanActivatedId,
    impOwnerId,
    ravenKeeperPromptId,
    nightInfoMap,
    nightResolved: true,
    dawnTimerEndsAt: Date.now() + 20_000,
    nightChoices: {},
    nightLog,
    nightTruth,
    pukkaVictimId: newPukkaVictimId,
    poSkippedLastNight: newPoSkippedLastNight,
    lunaticPoSkippedLastNight: newLunaticPoSkippedLastNight,
    shabalothLastTargetIds: newShabalothLastTargetIds,
    shabalothRegurgitationsUsed: newShabalothRegurgitationsUsed,
    shabalothMinionRegurgitated: newShabalothMinionRegurgitated,
    assassinUsed: newAssassinUsed,
    devilsAdvocateProtectedId: newDevilsAdvocateProtectedId,
    outsiderKilledLastNight: newOutsiderKilledLastNight,
    goonDrunkedId: newGoonDrunkedId,
    goonIsEvil: newGoonIsEvil,
    moonchildRevengePending,
    moonchildChosenTargetId: null,
    moonchildChosenTargetWasGood: null,
    foolUsed: newFoolUsed,
    sailorDrunkId: newSailorDrunkId,
    exorcistLastTargetId: newExorcistLastTargetId,
    innkeeperProtectedIds: newInnkeeperProtectedIds,
    innkeeperDrunkId: newInnkeeperDrunkId,
    courtierUsed: newCourtierUsed,
    courtierDrunkRole: newCourtierDrunkRole,
    courtierNightsLeft: newCourtierNightsLeft,
    professorUsed: newProfessorUsed,
    soothsayerGuessedIds: newSoothsayerGuessedIds,
    cannibalPoisoned: newCannibalPoisoned,
    cannibalOnceUsed: newCannibalOnceUsed,
    survivedExecutionId: null,
    survivedExecutionPending: false,
    overseerBlockedId: newOverseerBlockedId,
    nullwaveLinkIds: newNullwaveLinkIds,
    custodianLockedIds: newCustodianLockedIds,
    custodianDiscountIds: newCustodianDiscountIds,
    distillerDrunkId: newDistillerDrunkId,
    phantomPoisonedId: newPhantomPoisonedId,
    bulwarkProtectedId: newBulwarkProtectedId,
    bulwarkUsed: newBulwarkUsed,
    volunteerSubstituteActive: newVolunteerSubstituteActive,
    volunteerUsed: newVolunteerUsed,
    cryptographerUsed: newCryptographerUsed,
    recodedUsed: newRecodedUsed,
    mimicDisguiseRoleId: newMimicDisguiseRoleId,
    transfusionSwapPending: newTransfusionSwapPending,
    neuromodHeirPromptId: newNeuromodHeirPromptId,
  }
}

// Called after Ravenkeeper submits their choice (they act after their own death is resolved)
export function resolveRavenKeeper(gs: GameState, rkId: string, targetId: string): Partial<GameState> {
  const target = gs.players[targetId]
  const rkInfo = ravenkeeperInfo(gs, gs.players[rkId], target)

  const nightLog: Record<string, NightLogEntry[]> = {}
  for (const [id, entries] of Object.entries(gs.nightLog ?? {})) {
    nightLog[id] = Array.isArray(entries) ? [...entries] : Object.values(entries ?? {})
  }
  const s = summarizeNightInfo(rkInfo)
  const e = s ? cleanEntry(nightEntryFor(gs, rkId, rkInfo)) : undefined
  if (s) nightLog[rkId] = [...(nightLog[rkId] ?? []), { night: gs.dayNumber + 1, summary: s, ...(e ? { e } : {}) }]

  return {
    nightInfoMap: { ...gs.nightInfoMap, [rkId]: rkInfo },
    ravenKeeperChoiceId: targetId,
    nightLog,
  }
}

function resolveImpKill(
  _gs: GameState,
  players: Record<string, Player>,
  impId: string,
  targetId: string
): { newPlayers: Record<string, Player>; killedIds: string[]; scarletWomanId: string | null; ravenKeeperId: string | null; newDemonId: string | null } {
  const newPlayers = { ...players }
  const killedIds: string[] = []
  let scarletWomanId: string | null = null
  let ravenKeeperId: string | null = null
  let newDemonId: string | null = null

  // Imp kills themselves — transfer to a Minion
  if (targetId === impId) {
    newPlayers[impId] = { ...newPlayers[impId], alive: false }
    killedIds.push(impId)

    const alivePlayers = Object.values(newPlayers).filter(p => p.alive)
    const aliveCount = alivePlayers.length

    // Check Scarlet Woman first (5+ alive when Demon dies)
    const sw = Object.values(newPlayers).find(p => p.role === 'scarletWoman' && p.alive)
    if (sw && aliveCount + 1 >= 5) {  // +1 because Imp just died
      scarletWomanId = sw.id
      newPlayers[sw.id] = { ...newPlayers[sw.id], role: 'imp' as RoleId, displayRole: 'imp' as RoleId }
    } else {
      // Transfer to random alive minion
      const aliveMinions = alivePlayers.filter(p => MINIONS.includes(p.role as RoleId) && p.id !== impId)
      if (aliveMinions.length > 0) {
        const newImp = shuffle(aliveMinions)[0]
        newPlayers[newImp.id] = { ...newPlayers[newImp.id], role: 'imp' as RoleId, displayRole: 'imp' as RoleId }
        newDemonId = newImp.id
      }
    }
    return { newPlayers, killedIds, scarletWomanId, ravenKeeperId, newDemonId }
  }

  const target = newPlayers[targetId]
  if (!target || !target.alive) return { newPlayers, killedIds: [], scarletWomanId, ravenKeeperId, newDemonId }

  // Soldier is immune to Demon (not if drunk or poisoned)
  if (target.role === 'soldier' && !target.poisoned) {
    return { newPlayers, killedIds: [], scarletWomanId, ravenKeeperId, newDemonId }
  }

  // Monk protection
  if (target.protected) {
    return { newPlayers, killedIds: [], scarletWomanId, ravenKeeperId, newDemonId }
  }

  // Mayor bounce: redirects to a random alive non-Demon player (not if drunk or poisoned)
  if (target.role === 'mayor' && !target.poisoned) {
    const aliveNonDemon = Object.values(newPlayers).filter(
      p => p.alive && p.role !== 'imp' && p.id !== impId && p.id !== targetId
    )
    if (aliveNonDemon.length > 0) {
      const bounceTarget = shuffle(aliveNonDemon)[0]
      newPlayers[bounceTarget.id] = { ...newPlayers[bounceTarget.id], alive: false }
      killedIds.push(bounceTarget.id)
      if (bounceTarget.role === 'ravenkeeper') ravenKeeperId = bounceTarget.id
      return { newPlayers, killedIds, scarletWomanId, ravenKeeperId, newDemonId }
    }
    // If no one to bounce to, Mayor lives
    return { newPlayers, killedIds: [], scarletWomanId, ravenKeeperId, newDemonId }
  }

  // Normal kill
  newPlayers[targetId] = { ...newPlayers[targetId], alive: false }
  killedIds.push(targetId)
  if (target.role === 'ravenkeeper') ravenKeeperId = targetId

  return { newPlayers, killedIds, scarletWomanId, ravenKeeperId, newDemonId }
}

// ── DAWN: transition from night to day ───────────────────────────────────────

export function endNight(gs: GameState): Partial<GameState> {
  // Prey: if the dying player never picked a neuromod heir before dawn closed, auto-fall-back
  // to a random living player now, so it never gets stuck open into the day phase.
  let heirUpdates: Partial<GameState> = {}
  if (gs.script === 'prey' && gs.neuromodHeirPromptId) {
    heirUpdates = autoResolveNeuromodHeir(gs, gs.neuromodHeirPromptId)
  }
  const gsForWin = { ...gs, ...heirUpdates } as GameState
  const win = checkWinConditions(gsForWin)
  return {
    ...heirUpdates,
    phase: win ? 'ended' : 'day',
    dayNumber: gs.dayNumber + 1,
    nominations: {},
    dayTimerEndsAt: Date.now() + 150_000,
    dayTimerPausedMs: null,
    winner: win?.winner ?? null,
    winReason: win?.reason ?? null,
    nightResolved: false,
    dawnTimerEndsAt: null,
    moonchildRevengePending: false,
  }
}

// Called after Moonchild submits their day choice.
// Does NOT kill immediately — kill resolves at night start, checked against Moonchild's night drunk state.
// Goon's alignment is captured NOW (at choice time), per the rule that the Goon is killed if
// they were good when chosen, regardless of what alignment they have by the following night.
function resolveMoonchildRevengeInner(gs: GameState, targetId: string): Partial<GameState> {
  const target = gs.players[targetId]
  const moonchild = Object.values(gs.players).find(p => p.role === 'moonchild')

  // For the Goon, check alignment at time of choice; for everyone else, check normal good/evil.
  const targetWasGood = target?.role === 'goon'
    ? !(gs.goonIsEvil ?? false)
    : ROLES[target?.role]?.alignment === 'good'

  // Broadcast the choice to all players via night log (outcome revealed at next night)
  const nightLog: Record<string, NightLogEntry[]> = {}
  for (const [id, entries] of Object.entries(gs.nightLog ?? {})) {
    nightLog[id] = Array.isArray(entries) ? [...entries] : Object.values(entries ?? {})
  }
  const logEntry: NightLogEntry = {
    night: gs.dayNumber,
    summary: `${moonchild?.name ?? 'Moonchild'} chose ${target?.name ?? '?'} as their final curse.`,
    e: curseEntry(moonchild?.id, targetId),
  }
  for (const pid of Object.keys(gs.players)) {
    nightLog[pid] = [...(nightLog[pid] ?? []), logEntry]
  }

  return {
    moonchildRevengePending: false,
    moonchildChosenTargetId: targetId,
    moonchildChosenTargetWasGood: targetWasGood,
    nightLog,
  }
}

// ── DAY PHASE ────────────────────────────────────────────────────────────────

function addNominationInner(gs: GameState, nominatorId: string, nominatedId: string): Partial<GameState> | null {
  const nominator = gs.players[nominatorId]
  const nominated = gs.players[nominatedId]

  if (!nominator?.alive && nominator?.ghostVoteUsed) return null
  // Dead players can be nominated too — lets living players "waste" an execution on a corpse to
  // hide info, and lets Zombuul's fake-death be exposed by executing them a second time.
  if (!nominated) return null
  // Overseer (Prey): blocked player cannot be nominated today
  if (gs.script === 'prey' && gs.overseerBlockedId === nominatedId) return null

  // Check existing nominations — can only nominate once per day; each player can only be nominated once
  const existing = Object.values(gs.nominations)
  if (existing.some(n => n.nominatorId === nominatorId)) return null
  if (existing.some(n => n.nominatedId === nominatedId)) return null

  const id = `nom_${Date.now()}_${Math.random().toString(36).slice(2)}`
  const nomination = { id, nominatorId, nominatedId, votes: [], complete: false, voteDeadlineAt: Date.now() + 20_000 }

  const updates: Partial<GameState> = {
    nominations: { ...gs.nominations, [id]: nomination }
  }

  // Pause the main discussion timer while voting happens
  if (gs.dayTimerEndsAt != null) {
    updates.dayTimerPausedMs = Math.max(0, gs.dayTimerEndsAt - Date.now())
    updates.dayTimerEndsAt = null
  }

  // Virgin ability: if Virgin nominated and nominator is Townsfolk, execute nominator
  // virginNominated is set regardless so the ability can't fire a second time if triggered while poisoned
  if (nominated.role === 'virgin' && !gs.virginNominated) {
    updates.virginNominated = true
    if ((ROLES[nominator.role].type === 'townsfolk' || nominator.role === 'spy') && !nominated.poisoned) {
      // Nominator is immediately executed
      const players = { ...gs.players }
      players[nominatorId] = { ...players[nominatorId], alive: false }
      updates.players = players

      // Check Saint
      const saintCheck = checkSaintExecution(nominatorId, gs)
      if (saintCheck) {
        updates.winner = saintCheck.winner
        updates.winReason = saintCheck.reason
        updates.phase = 'ended'
      }
    }
  }

  return updates
}

export function castVote(gs: GameState, nominationId: string, voterId: string, vote: boolean): Partial<GameState> | null {
  const nomination = gs.nominations[nominationId]
  if (!nomination || nomination.complete) return null

  const voter = gs.players[voterId]
  if (!voter) return null

  // Dead players: only one YES vote total (ghost vote). Clicking NO has no effect.
  if (!voter.alive) {
    if (voter.ghostVoteUsed) return null
    if (!vote) return null  // Dead player clicking NO does nothing (haven't used ghost vote yet)
  }

  // Butler can only vote YES if their master has also voted YES
  if (voter.role === 'butler' && voter.butlerMasterId && vote) {
    const master = gs.players[voter.butlerMasterId]
    const masterVoted = master && nomination.votes.includes(voter.butlerMasterId)
    if (!masterVoted) return null
  }

  const newVotes = vote
    ? [...nomination.votes.filter(v => v !== voterId), voterId]  // avoid duplicates
    : nomination.votes.filter(v => v !== voterId)

  const nominations = {
    ...gs.nominations,
    [nominationId]: { ...nomination, votes: newVotes }
  }

  const updates: Partial<GameState> = { nominations }

  // Consume ghost vote immediately when dead player votes YES
  if (!voter.alive && vote) {
    updates.players = { ...gs.players, [voterId]: { ...gs.players[voterId], ghostVoteUsed: true } }
  }

  return updates
}

// Closes the vote on a nomination. Execution happens in endDay, not here.
function resolveVoteInner(gs: GameState, nominationId: string): Partial<GameState> | null {
  const nomination = gs.nominations[nominationId]
  if (!nomination) return null
  return {
    nominations: {
      ...gs.nominations,
      [nominationId]: { ...nomination, complete: true }
    },
    ...(gs.dayTimerPausedMs != null
      ? { dayTimerEndsAt: Date.now() + gs.dayTimerPausedMs, dayTimerPausedMs: null }
      : {}),
  }
}

function endDayInner(gs: GameState): Partial<GameState> {
  const alivePlayers = Object.values(gs.players).filter(p => p.alive)
  const needed = votesNeeded(alivePlayers.length)

  // Find who's on the block: completed nomination with most votes meeting threshold.
  // Ties keep the earlier nomination (strictly more votes required to replace).
  const blockNom = Object.values(gs.nominations)
    .filter(n => n.complete && n.votes.length >= needed)
    .sort((a, b) => b.votes.length !== a.votes.length
      ? b.votes.length - a.votes.length
      : a.id.localeCompare(b.id))[0] ?? null

  let players = { ...gs.players }
  let executedTodayId: string | null = null
  let executedTodayRole: RoleId | null = null
  let scarletWomanActivatedId: string | null = null
  let impOwnerId = gs.impOwnerId
  const newZombuulFakeDead = gs.zombuulFakeDead ?? false
  let demonWasReallyExecuted = false
  let newFoolUsed = gs.foolUsed ?? false
  let newCannibalPoisoned = gs.cannibalPoisoned ?? false
  let newCannibalOnceUsed = gs.cannibalOnceUsed ?? false
  let survivedExecutionId: string | null = null
  let survivedExecutionPending = false
  let pacifistSaved = false
  let newPacifistUsed = gs.pacifistUsed ?? false
  // no longer used (the Pacifist saves the first Townsfolk executed); kept so older rooms read cleanly
  const newPacifistMissedAttempts = gs.pacifistMissedAttempts ?? 0
  let newCannibalRoleId = gs.cannibalRoleId ?? null
  let newMinstrelDrunkActive = false
  let executionHeirPromptId: string | null = null

  // Grace day: Mastermind already triggered last execution — check if a good player was executed.
  // If the Mastermind has since become drunk/poisoned (or died), their trap fizzles — fall through
  // to a normal day resolution instead of forcing a loss on execution.
  const graceMastermind = (gs.mastermindActive ?? false)
    ? Object.values(gs.players).find(p => p.role === 'mastermind' && p.alive && !isDrunk(p, gs))
    : undefined
  if (graceMastermind) {
    if (blockNom) {
      const executed = players[blockNom.nominatedId]
      if (executed?.alive) {
        const daProtects = gs.script === 'badMoonRising' &&
          gs.devilsAdvocateProtectedId === blockNom.nominatedId &&
          Object.values(gs.players).some(p => p.role === 'devilsAdvocate' && p.alive && !isDrunk(p, gs))
        if (!daProtects) {
          players[blockNom.nominatedId] = { ...players[blockNom.nominatedId], alive: false }
          executedTodayId = blockNom.nominatedId
          executedTodayRole = executed.role
          if (ROLES[executed.role]?.alignment === 'good') {
            return { players, executedTodayId, executedTodayRole, mastermindActive: false, winner: 'evil', winReason: "The Mastermind's trap succeeded — a good player was executed!", phase: 'ended' }
          }
        }
      }
    }
    return { players, executedTodayId, executedTodayRole, mastermindActive: false, winner: 'good', winReason: 'The Demon has been slain — good wins!', phase: 'ended' }
  }

  if (blockNom) {
    const executed = players[blockNom.nominatedId]
    const isZombuulExecution = gs.script === 'badMoonRising' &&
      blockNom.nominatedId === gs.impOwnerId &&
      executed?.role === 'zombuul'

    if (executed?.alive) {
      // Zombuul first-death interception: fake death (not if drunk/poisoned by any source —
      // a malfunctioning Zombuul just dies for real, same as any other disabled passive)
      if (isZombuulExecution && !gs.zombuulFakeDead && !isDrunk(executed, gs)) {
        players[blockNom.nominatedId] = { ...players[blockNom.nominatedId], alive: false }
        executedTodayId = blockNom.nominatedId
        executedTodayRole = 'zombuul'
        // Skip win check — Zombuul is still the active demon
        const gsForNight = { ...gs, players, executedTodayId, executedTodayRole, impOwnerId, zombuulFakeDead: true,
                              cannibalRoleId: newCannibalRoleId, cannibalPoisoned: newCannibalPoisoned, cannibalOnceUsed: newCannibalOnceUsed } as GameState
        const nightUpdates = startNight(gsForNight)
        // executedTodayId placed after ...nightUpdates so startNight's null doesn't overwrite it
        return { scarletWomanActivatedId, impOwnerId, zombuulFakeDead: true, ...nightUpdates, executedTodayId, executedTodayRole, nominations: {},
                 foolUsed: newFoolUsed, pacifistUsed: newPacifistUsed, pacifistMissedAttempts: newPacifistMissedAttempts, cannibalRoleId: newCannibalRoleId, cannibalPoisoned: newCannibalPoisoned, cannibalOnceUsed: newCannibalOnceUsed }
      }

      // Devil's Advocate protection (BMR only; skip if DA is goon-drunk)
      const daProtects = gs.script === 'badMoonRising' &&
        gs.devilsAdvocateProtectedId === blockNom.nominatedId &&
        Object.values(gs.players).some(p => p.role === 'devilsAdvocate' && p.alive && !isDrunk(p, gs))
      if (daProtects) {
        return { players, executedTodayId: null, executedTodayRole: null,
                 scarletWomanActivatedId, impOwnerId, zombuulFakeDead: newZombuulFakeDead, mastermindActive: false,
                 nominations: {}, cannibalRoleId: newCannibalRoleId, cannibalPoisoned: newCannibalPoisoned,
                 cannibalOnceUsed: newCannibalOnceUsed, foolUsed: newFoolUsed, pacifistUsed: newPacifistUsed, pacifistMissedAttempts: newPacifistMissedAttempts,
                 survivedExecutionId: blockNom.nominatedId,
                 survivedExecutionPending: true }
      }

      // Sailor: sober Sailor cannot be executed by any means
      if (executed.role === 'sailor' && gs.sailorDrunkId !== blockNom.nominatedId && !executed.poisoned) {
        return { players, executedTodayId: null, executedTodayRole: null,
                 scarletWomanActivatedId, impOwnerId, zombuulFakeDead: newZombuulFakeDead, mastermindActive: false,
                 nominations: {}, cannibalRoleId: newCannibalRoleId, cannibalPoisoned: newCannibalPoisoned,
                 cannibalOnceUsed: newCannibalOnceUsed, foolUsed: newFoolUsed, pacifistUsed: newPacifistUsed, pacifistMissedAttempts: newPacifistMissedAttempts,
                 survivedExecutionId: blockNom.nominatedId, survivedExecutionPending: true }
      }

      // Tea Lady: if both alive neighbours are good, they cannot be executed
      if (gs.script === 'badMoonRising') {
        const teaLady = Object.values(players).find(p =>
          (p.role === 'teaLady' || (p.role === 'cannibal' && gs.cannibalRoleId === 'teaLady')) &&
          p.alive && !isDrunk(p, gs))
        if (teaLady) {
          const aliveOrder = (gs.seatOrder ?? []).filter(id => players[id]?.alive)
          const tlIdx = aliveOrder.indexOf(teaLady.id)
          if (tlIdx !== -1) {
            const leftId  = aliveOrder[(tlIdx - 1 + aliveOrder.length) % aliveOrder.length]
            const rightId = aliveOrder[(tlIdx + 1) % aliveOrder.length]
            const leftGood  = ROLES[players[leftId]?.role]?.alignment === 'good'
            const rightGood = ROLES[players[rightId]?.role]?.alignment === 'good'
            if (leftGood && rightGood && (blockNom.nominatedId === leftId || blockNom.nominatedId === rightId)) {
              return { players, executedTodayId: null, executedTodayRole: null,
                       scarletWomanActivatedId, impOwnerId, zombuulFakeDead: newZombuulFakeDead, mastermindActive: false,
                       nominations: {}, cannibalRoleId: newCannibalRoleId, cannibalPoisoned: newCannibalPoisoned,
                       cannibalOnceUsed: newCannibalOnceUsed, foolUsed: newFoolUsed, pacifistUsed: newPacifistUsed, pacifistMissedAttempts: newPacifistMissedAttempts,
                       survivedExecutionId: blockNom.nominatedId, survivedExecutionPending: true }
            }
          }
        }
      }

      // Normal execution
      players[blockNom.nominatedId] = { ...players[blockNom.nominatedId], alive: false }
      executedTodayId = blockNom.nominatedId
      executedTodayRole = executed.role

      // Prey: death-transfer prompt if the executed player is holding unspent neuromods. Set
      // here (before Fool/Pacifist might reverse the death) and only kept if they truly die.
      if (gs.script === 'prey' && (executed.neuromodCurrency ?? 0) > 0) {
        executionHeirPromptId = blockNom.nominatedId
      }

      // Track role for Cannibal (even if player survives)
      const executedRole = executed.role

      // Cannibal: update role (tracks who was on the block regardless of survival)
      const cannibalPlayer = Object.values(players).find(p => p.role === 'cannibal' && p.alive)
      if (cannibalPlayer) {
        newCannibalRoleId = executedRole
        newCannibalPoisoned = ROLES[executedRole]?.alignment === 'evil'
        if (newCannibalRoleId !== (gs.cannibalRoleId ?? null)) newCannibalOnceUsed = false
      }

      // Fool: first execution is survived if not drunk and ability unused
      let foolSaved = false
      if (executed.role === 'fool' && !newFoolUsed && !isDrunk(executed, gs)) {
        players[blockNom.nominatedId] = { ...players[blockNom.nominatedId], alive: true }
        foolSaved = true
        newFoolUsed = true
        survivedExecutionId = blockNom.nominatedId
        survivedExecutionPending = true
        executedTodayId = null
        executedTodayRole = null
      }

      // Pacifist (BMR; also Cannibal-as-Pacifist): the first Townsfolk executed while the Pacifist
      // is alive and sober doesn't die. Once per game; Outsiders and evil players are never saved.
      if (!foolSaved && !newPacifistUsed && gs.script === 'badMoonRising' && ROLES[executedRole]?.type === 'townsfolk') {
        const pacifist = Object.values(players).find(p =>
          (p.role === 'pacifist' || (p.role === 'cannibal' && gs.cannibalRoleId === 'pacifist')) &&
          p.alive && !isDrunk(p, gs))
        if (pacifist) {
          players[blockNom.nominatedId] = { ...players[blockNom.nominatedId], alive: true }
          pacifistSaved = true
          newPacifistUsed = true
          survivedExecutionId = blockNom.nominatedId
          survivedExecutionPending = true
          executedTodayId = null
          executedTodayRole = null
        }
      }

      // Minstrel (and Cannibal-as-Minstrel): all drunk if Minion executed AND actually died
      if (!foolSaved && !pacifistSaved && executedTodayRole && ROLES[executedTodayRole]?.type === 'minion') {
        const minstrel = Object.values(players).find(p =>
          (p.role === 'minstrel' || (p.role === 'cannibal' && gs.cannibalRoleId === 'minstrel')) &&
          p.alive && !isDrunk(p, gs))
        if (minstrel) newMinstrelDrunkActive = true
      }

      if (!foolSaved && !pacifistSaved) {
        const saintCheck = checkSaintExecution(blockNom.nominatedId, gs)
        if (saintCheck) {
          return { players, executedTodayId, executedTodayRole, winner: saintCheck.winner, winReason: saintCheck.reason, phase: 'ended' }
        }
      }

      // Scarlet Woman — promote her if the Imp was executed and 5+ were alive
      const executedWasImp = !pacifistSaved && !foolSaved && (executed.role === 'imp' || gs.impOwnerId === blockNom.nominatedId)
      if (executedWasImp) {
        const sw = tryScarletWoman(players)
        if (sw.scarletWomanId) {
          players = sw.players
          scarletWomanActivatedId = sw.scarletWomanId
          impOwnerId = sw.scarletWomanId
        }
      }

      if (!pacifistSaved && !foolSaved && gs.impOwnerId === blockNom.nominatedId && !scarletWomanActivatedId) {
        demonWasReallyExecuted = true
      }

    } else {
      // Dead player executed (any script)
      if (isZombuulExecution && gs.zombuulFakeDead) {
        // Zombuul's real second death — resolve immediately with win or Mastermind grace
        executedTodayId = blockNom.nominatedId
        executedTodayRole = 'zombuul'
        const sharedFields = { players, executedTodayId, executedTodayRole, scarletWomanActivatedId, impOwnerId,
                               zombuulFakeDead: false, nominations: {}, foolUsed: newFoolUsed, pacifistUsed: newPacifistUsed, pacifistMissedAttempts: newPacifistMissedAttempts,
                               cannibalRoleId: newCannibalRoleId, cannibalPoisoned: newCannibalPoisoned, cannibalOnceUsed: newCannibalOnceUsed }
        const mm2 = !(gs.mastermindActive ?? false) &&
          Object.values(players).find(p => p.role === 'mastermind' && p.alive && !isDrunk(p, gs))
        if (mm2) {
          const gsForNight = { ...gs, players, executedTodayId, executedTodayRole, impOwnerId, zombuulFakeDead: false, mastermindActive: true,
                                cannibalRoleId: newCannibalRoleId, cannibalPoisoned: newCannibalPoisoned, cannibalOnceUsed: newCannibalOnceUsed } as GameState
          const nightUpdates = startNight(gsForNight)
          return { ...sharedFields, mastermindActive: true, minstrelDrunkActive: newMinstrelDrunkActive,
                   ...nightUpdates, executedTodayId, executedTodayRole }
        }
        return { ...sharedFields, mastermindActive: false, minstrelDrunkActive: newMinstrelDrunkActive,
                 winner: 'good', winReason: 'The Zombuul has truly died — good wins!', phase: 'ended' }
      }
      // Dead non-Zombuul: no effect — a player who is already dead can't die again.
      // Don't set executedTodayId so demons/nightly abilities still resolve normally.
    }
  }

  // Mayor passive win: 3 alive, no execution
  const aliveNow = Object.values(players).filter(p => p.alive)
  if (aliveNow.length === 3 && !executedTodayId && aliveNow.some(p => p.role === 'mayor' && !p.poisoned)) {
    return { players, winner: 'good', winReason: 'The Mayor guided the village to victory — 3 players remain with no execution.', phase: 'ended' }
  }

  // Mastermind (BMR): if demon truly died by execution, play continues for one grace day
  if (gs.script === 'badMoonRising' && demonWasReallyExecuted && !(gs.mastermindActive ?? false)) {
    const mm = Object.values(players).find(p => p.role === 'mastermind' && p.alive && !isDrunk(p, gs))
    if (mm) {
      const gsForNight = { ...gs, players, executedTodayId, executedTodayRole, impOwnerId, zombuulFakeDead: newZombuulFakeDead, mastermindActive: true,
                            cannibalRoleId: newCannibalRoleId, cannibalPoisoned: newCannibalPoisoned, cannibalOnceUsed: newCannibalOnceUsed } as GameState
      const nightUpdates = startNight(gsForNight)
      return { scarletWomanActivatedId, impOwnerId, mastermindActive: true, zombuulFakeDead: newZombuulFakeDead,
               ...nightUpdates, executedTodayId, executedTodayRole, nominations: {},
               cannibalRoleId: newCannibalRoleId, minstrelDrunkActive: newMinstrelDrunkActive,
               foolUsed: newFoolUsed, pacifistUsed: newPacifistUsed, pacifistMissedAttempts: newPacifistMissedAttempts, cannibalPoisoned: newCannibalPoisoned, cannibalOnceUsed: newCannibalOnceUsed }
    }
  }

  // mastermindActive is forced false here: if it was genuinely active (non-drunk Mastermind) the
  // grace-day block above already returned; reaching this point means any grace period is resolved
  // or voided, so it must not suppress a good win here.
  const win = checkWinConditions({ ...gs, players, impOwnerId, zombuulFakeDead: newZombuulFakeDead, mastermindActive: false } as GameState)
  if (win) return { players, executedTodayId, executedTodayRole, scarletWomanActivatedId, impOwnerId, zombuulFakeDead: newZombuulFakeDead, mastermindActive: false, winner: win.winner, winReason: win.reason, phase: 'ended',
                    foolUsed: newFoolUsed, pacifistUsed: newPacifistUsed, pacifistMissedAttempts: newPacifistMissedAttempts, cannibalRoleId: newCannibalRoleId, cannibalPoisoned: newCannibalPoisoned, cannibalOnceUsed: newCannibalOnceUsed,
                    neuromodHeirPromptId: executionHeirPromptId }

  // If someone survived execution, stay in day phase to announce it to all players
  if (survivedExecutionPending) {
    return { players, executedTodayId, executedTodayRole, scarletWomanActivatedId, impOwnerId,
             zombuulFakeDead: newZombuulFakeDead, mastermindActive: false, nominations: {},
             foolUsed: newFoolUsed, pacifistUsed: newPacifistUsed, pacifistMissedAttempts: newPacifistMissedAttempts, cannibalRoleId: newCannibalRoleId,
             cannibalPoisoned: newCannibalPoisoned, cannibalOnceUsed: newCannibalOnceUsed,
             minstrelDrunkActive: newMinstrelDrunkActive,
             survivedExecutionId, survivedExecutionPending: true }
  }

  // Moonchild executed during day: pause before night so they can choose a revenge target
  if (executedTodayRole === 'moonchild' && gs.script === 'badMoonRising') {
    return { players, executedTodayId, executedTodayRole, scarletWomanActivatedId, impOwnerId,
             zombuulFakeDead: newZombuulFakeDead, mastermindActive: false,
             moonchildRevengePending: true, nominations: {},
             cannibalRoleId: newCannibalRoleId, foolUsed: newFoolUsed, pacifistUsed: newPacifistUsed, pacifistMissedAttempts: newPacifistMissedAttempts,
             cannibalPoisoned: newCannibalPoisoned, cannibalOnceUsed: newCannibalOnceUsed }
  }

  const nightUpdates = startNight({ ...gs, players, executedTodayId, executedTodayRole, impOwnerId, zombuulFakeDead: newZombuulFakeDead,
                                    cannibalRoleId: newCannibalRoleId, cannibalPoisoned: newCannibalPoisoned, cannibalOnceUsed: newCannibalOnceUsed } as GameState)
  // executedTodayId placed after ...nightUpdates so startNight's null doesn't overwrite it —
  // resolveAllNightChoices needs it to check whether the Zombuul can kill tonight
  return { scarletWomanActivatedId, impOwnerId, zombuulFakeDead: newZombuulFakeDead, mastermindActive: false,
           ...nightUpdates, executedTodayId, executedTodayRole, nominations: {},
           cannibalRoleId: newCannibalRoleId, minstrelDrunkActive: newMinstrelDrunkActive,
           foolUsed: newFoolUsed, pacifistUsed: newPacifistUsed, pacifistMissedAttempts: newPacifistMissedAttempts, cannibalPoisoned: newCannibalPoisoned, cannibalOnceUsed: newCannibalOnceUsed,
           survivedExecutionId: null, survivedExecutionPending: false,
           neuromodHeirPromptId: executionHeirPromptId }
}

// Promotes Scarlet Woman to Imp if 5+ players were alive when the Demon died.
// Call AFTER the dying Imp is already marked dead in `players`.
function tryScarletWoman(
  players: Record<string, Player>
): { players: Record<string, Player>; scarletWomanId: string | null } {
  const aliveAfterDeath = Object.values(players).filter(p => p.alive).length
  if (aliveAfterDeath + 1 < 5) return { players, scarletWomanId: null }  // +1 = was alive before
  const sw = Object.values(players).find(p => p.role === 'scarletWoman' && p.alive)
  if (!sw) return { players, scarletWomanId: null }
  return {
    players: { ...players, [sw.id]: { ...players[sw.id], role: 'imp' as RoleId, displayRole: 'imp' as RoleId } },
    scarletWomanId: sw.id,
  }
}

// ── SLAYER ────────────────────────────────────────────────────────────────────

function slayerShootInner(gs: GameState, slayerId: string, targetId: string): Partial<GameState> {
  if (gs.slayerUsed) return {}
  const slayer = gs.players[slayerId]
  const target = gs.players[targetId]
  if (!target?.alive) return {}

  const updates: Partial<GameState> = { slayerUsed: true }  // shot always consumed

  const slayerMalfunctions = slayer ? isDrunk(slayer, gs) : false
  const isDemon = !slayerMalfunctions && (target.role === 'imp' || gs.impOwnerId === targetId)
  if (isDemon) {
    let players = { ...gs.players }
    players[targetId] = { ...players[targetId], alive: false }

    const sw = tryScarletWoman(players)
    if (sw.scarletWomanId) {
      players = sw.players
      updates.scarletWomanActivatedId = sw.scarletWomanId
      updates.impOwnerId = sw.scarletWomanId
    }
    updates.players = players

    const win = checkWinConditions({ ...gs, ...updates } as GameState)
    if (win) {
      updates.winner = win.winner
      updates.winReason = win.reason
      updates.phase = 'ended'
    }
  }
  else if (!slayerMalfunctions && target.role === 'recluse') {
    // The Recluse always registers as evil, and to the Slayer as the Demon: they die, and the game goes on
    updates.players = { ...gs.players, [targetId]: { ...target, alive: false } }
    const win = checkWinConditions({ ...gs, ...updates } as GameState)
    if (win) {
      updates.winner = win.winner
      updates.winReason = win.reason
      updates.phase = 'ended'
    }
  }
  // Otherwise: nothing happens (Slayer wasted their shot)

  return updates
}

// ── WIN CONDITIONS ────────────────────────────────────────────────────────────

function checkSaintExecution(executedId: string, gs: GameState): { winner: 'good' | 'evil'; reason: string } | null {
  const executed = gs.players[executedId]
  if (executed?.role === 'saint' && !executed.poisoned) {
    return { winner: 'evil', reason: 'The Saint was executed — evil wins!' }
  }
  return null
}

export function checkWinConditions(gs: GameState): { winner: 'good' | 'evil'; reason: string } | null {
  const alivePlayers = Object.values(gs.players).filter(p => p.alive)

  // Zombuul fake-death: publicly dead but still the active demon
  const zombuulIsActiveDemon = (gs.zombuulFakeDead ?? false) &&
    gs.impOwnerId != null &&
    gs.players[gs.impOwnerId]?.role === 'zombuul' &&
    !gs.players[gs.impOwnerId]?.alive

  // Is the Demon alive (or fake-dead as Zombuul)?
  const demonAlive = alivePlayers.some(p => p.id === gs.impOwnerId) || zombuulIsActiveDemon
  if (!demonAlive) {
    if (gs.mastermindActive ?? false) return null  // Grace night in progress — don't end yet
    return { winner: 'good', reason: 'The Demon has been slain — good wins!' }
  }

  // Evil wins when ≤2 effective players remain; fake-dead Zombuul counts toward evil's total
  const effectiveAliveCount = alivePlayers.length + (zombuulIsActiveDemon ? 1 : 0)
  if (effectiveAliveCount <= 2) {
    return { winner: 'evil', reason: 'Evil has taken over the village — only 2 remain!' }
  }

  return null
}

// ── HELPERS ───────────────────────────────────────────────────────────────────

export function getImpOwner(gs: GameState): Player | null {
  if (!gs.impOwnerId) return null
  return gs.players[gs.impOwnerId] ?? null
}

export function isEvilTeam(player: Player): boolean {
  return ROLES[player.role].alignment === 'evil'
}

// Called by host after a survived-execution announcement to transition to the next night
export function proceedToNight(gs: GameState): Partial<GameState> {
  const nightUpdates = startNight(gs)
  return { ...nightUpdates, survivedExecutionId: null, survivedExecutionPending: false }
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

// ── EVENT LOG ────────────────────────────────────────────────────────────────
// The public moves below each append what the table saw to `eventLog` (the Game log's history).

function withEvents<U extends Partial<GameState> | null>(gs: GameState, updates: U, events: GameEvent[]): U {
  if (!updates || events.length === 0) return updates
  return { ...updates, eventLog: [...(gs.eventLog ?? []), ...events] }
}

export function resolveAllNightChoices(gs: GameState): Partial<GameState> {
  const updates = resolveAllNightChoicesInner(gs)
  const deaths = updates.killedLastNightIds ?? []
  return withEvents(gs, updates, [{ t: 'nightDeaths', phase: 'night', n: gs.dayNumber + 1, deaths }])
}

export function resolveMoonchildRevenge(gs: GameState, targetId: string): Partial<GameState> {
  const updates = resolveMoonchildRevengeInner(gs, targetId)
  const moonchild = Object.values(gs.players).find(p => p.role === 'moonchild')
  const night = gs.phase === 'night'
  return withEvents(gs, updates, [{
    t: 'moonchild', phase: night ? 'night' : 'day', n: night ? gs.dayNumber + 1 : gs.dayNumber,
    moonchildId: moonchild?.id ?? null, targetId,
  }])
}

export function addNomination(gs: GameState, nominatorId: string, nominatedId: string): Partial<GameState> | null {
  const updates = addNominationInner(gs, nominatorId, nominatedId)
  // The Virgin's trigger: the nominator died on the spot
  const virginFired = !!updates?.players && updates.players[nominatorId]?.alive === false && gs.players[nominatorId]?.alive
  return withEvents(gs, updates, virginFired
    ? [{ t: 'virgin', phase: 'day', n: gs.dayNumber, nominatorId, virginId: nominatedId }]
    : [])
}

export function resolveVote(gs: GameState, nominationId: string): Partial<GameState> | null {
  const nom = gs.nominations[nominationId]
  const updates = resolveVoteInner(gs, nominationId)
  if (!nom || nom.complete) return updates
  const needed = votesNeeded(Object.values(gs.players).filter(p => p.alive).length)
  return withEvents(gs, updates, [{
    t: 'nomination', phase: 'day', n: gs.dayNumber, nominatorId: nom.nominatorId, nomineeId: nom.nominatedId,
    votes: [...nom.votes], needed, passed: nom.votes.length >= needed,
  }])
}

export function endDay(gs: GameState): Partial<GameState> {
  const updates = endDayInner(gs)
  // endDay runs a second time after a pause (someone survived, or the Moonchild chose): the day's
  // outcome is already logged by then
  const logged = (gs.eventLog ?? []).some(ev => (ev.t === 'execution' || ev.t === 'noExecution') && ev.n === gs.dayNumber)
  if (logged) return updates
  const needed = votesNeeded(Object.values(gs.players).filter(p => p.alive).length)
  const block = Object.values(gs.nominations)
    .filter(nom => nom.complete && nom.votes.length >= needed)
    .sort((a, b) => b.votes.length - a.votes.length || a.id.localeCompare(b.id))[0]
  const executedId = updates.executedTodayId ?? null
  const survivedId = updates.survivedExecutionId ?? null
  const n = gs.dayNumber
  const events: GameEvent[] = executedId
    ? [{ t: 'execution', phase: 'day', n, id: executedId, survived: false }]
    : survivedId
      ? [{ t: 'execution', phase: 'day', n, id: survivedId, survived: true }]
      : block
        ? [gs.players[block.nominatedId]?.alive
          ? { t: 'execution', phase: 'day', n, id: block.nominatedId, survived: true }
          : { t: 'execution', phase: 'day', n, id: block.nominatedId, survived: false, alreadyDead: true }]
        : [{ t: 'noExecution', phase: 'day', n }]
  return withEvents(gs, updates, events)
}

export function slayerShoot(gs: GameState, slayerId: string, targetId: string): Partial<GameState> {
  const updates = slayerShootInner(gs, slayerId, targetId)
  if (!updates.slayerUsed) return updates
  const killed = updates.players?.[targetId]?.alive === false
  return withEvents(gs, updates, [{ t: 'slayer', phase: 'day', n: gs.dayNumber, shooterId: slayerId, targetId, killed }])
}
