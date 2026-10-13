// Clocktower's rules engine. The night around its resolution: starting it, a submitted choice, the Ravenkeeper, dawn.
import { GameState, NightInfoPayload, NightLogEntry, Player } from '../../types/game'
import { ROLES } from '../../data/roles'
import { nightEntryFor } from '../nightEntries'
import { computeAllNightInfo, summarizeNightInfo, ravenkeeperInfo } from '../nightInfo'
import { buildNightActors } from './nightChoices'
import { autoResolveNeuromodHeir, getNightmareTieCandidates } from './prey'
import { cleanEntry, shuffle } from './shared'
import { checkWinConditions } from './win'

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

// Called by host after a survived-execution announcement to transition to the next night
export function proceedToNight(gs: GameState): Partial<GameState> {
  const nightUpdates = startNight(gs)
  return { ...nightUpdates, survivedExecutionId: null, survivedExecutionPending: false }
}
