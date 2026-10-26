// Clocktower's rules engine. Who acts at night, who they may pick, and what happens when the timer runs out.
import { GameState, NightInfoPayload, Player, RoleId } from '../../types/game'
import { ROLES } from '../../data/roles'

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

// Generates a fully random valid choice for a player who ran out of time without submitting one. (Also what a
// player picks in the design previews' set situations, screens/botcLabScenarios.ts.)
export function buildRandomChoice(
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
export function fillMissingChoices(gs: GameState): Record<string, { t1: string | null; t2: string | null; t3?: string | null }> {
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
