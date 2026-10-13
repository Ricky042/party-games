// Clocktower's rules engine. The day: the Moonchild, nominations, votes, the execution at dusk, the Slayer.
import { GameState, NightLogEntry, RoleId } from '../../types/game'
import { ROLES } from '../../data/roles'
import { curseEntry } from '../nightEntries'
import { isDrunk } from '../nightInfo'
import { votesNeeded } from '../../data/setup'
import { startNight } from './night'
import { checkSaintExecution, checkWinConditions, tryScarletWoman } from './win'

// Called after Moonchild submits their day choice.
// Does NOT kill immediately — kill resolves at night start, checked against Moonchild's night drunk state.
// Goon's alignment is captured NOW (at choice time), per the rule that the Goon is killed if
// they were good when chosen, regardless of what alignment they have by the following night.
export function resolveMoonchildRevengeInner(gs: GameState, targetId: string): Partial<GameState> {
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

export function addNominationInner(gs: GameState, nominatorId: string, nominatedId: string): Partial<GameState> | null {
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
export function resolveVoteInner(gs: GameState, nominationId: string): Partial<GameState> | null {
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

export function endDayInner(gs: GameState): Partial<GameState> {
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

// ── SLAYER ────────────────────────────────────────────────────────────────────

export function slayerShootInner(gs: GameState, slayerId: string, targetId: string): Partial<GameState> {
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
