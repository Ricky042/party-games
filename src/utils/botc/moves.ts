// Clocktower's rules engine. The public moves that also write the Game log.
import { GameEvent, GameState } from '../../types/game'
import { votesNeeded } from '../../data/setup'
import { addNominationInner, endDayInner, resolveMoonchildRevengeInner, resolveVoteInner, slayerShootInner } from './day'
import { resolveAllNightChoicesInner } from './resolveNight'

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
