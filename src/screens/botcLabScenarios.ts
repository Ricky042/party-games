// Clocktower's set situations: a table played to a known moment through the real rules engine, for Claude Design's
// previews of the real screens (design-system/) and for a motion lab. Local only: nothing is written to Firebase.
// Rule (#140): a situation uses only the moves the screens make, never hand-made state changes.
//
// The table: Sam (you, the host), Priya, Dela, Marcus, Jo, Kit, Noor. The engine shuffles with Math.random, so a
// situation is built with Math.random seeded: that makes the deal and every pick repeatable, and changes nothing else.
import type { BotcScript, GameState } from '../types/game'
import {
  addNomination, castVote, endDay, endNight, initializeGame, proceedToNight, resolveAllNightChoices,
  resolveMoonchildRevenge, resolveRavenKeeper, resolveVote, startNight,
} from '../utils/gameLogic'
import { buildRandomChoice, getPlayersForChoice } from '../utils/botc/nightChoices'
import { GAME_DEFS } from '../hooks/gameDefs'
import { flattenForFirebase } from '../utils/firebasePaths'
import { normalize } from '../hooks/normalize'
import { applyPaths } from './labPaths'
import { seeded } from './duelLabScenarios'

export const BOTC_LAB_ME = 'sam'
const TABLE: [string, string][] = [['sam', 'Sam'], ['priya', 'Priya'], ['dela', 'Dela'], ['marcus', 'Marcus'], ['jo', 'Jo'], ['kit', 'Kit'], ['noor', 'Noor']]

/** What useGame's updateGame does (Firebase update() of the flattened paths), on a local copy. */
export function applyBotc(gs: GameState, updates: Partial<GameState>): GameState {
  return applyPaths(gs, flattenForFirebase(updates as Record<string, unknown>), normalize)
}

/** Run `fn` with Math.random seeded, so the engine's shuffles and picks are the same every time. */
export function withSeed<T>(seed: number, fn: () => T): T {
  const was = Math.random
  Math.random = seeded(seed)
  try { return fn() } finally { Math.random = was }
}

/** The séance: Sam hosting, the other six joined. */
export function botcLobby(script: BotcScript = 'troubleBrewing'): GameState {
  const def = GAME_DEFS.botc
  let gs = normalize(def.initial('K7QM2X', TABLE[0][0], TABLE[0][1]))
  TABLE.slice(1).forEach(([id, name], i) => {
    gs = applyBotc(gs, { players: { [id]: def.player(id, name, false, i + 1) }, seatOrder: [...gs.seatOrder, id] } as Partial<GameState>)
  })
  return applyBotc({ ...gs, createdAt: 0 } as GameState, { script } as Partial<GameState>)
}

/** Everyone's night choices, as each player would make them (the engine's own random pick), then the night resolved. */
function playNight(gs: GameState): GameState {
  for (const id of gs.nightActors ?? []) {
    const info = gs.nightInfoMap?.[id]
    if (!info || gs.nightChoices?.[id]) continue
    const c = buildRandomChoice(gs, id, info)
    if (c) gs = applyBotc(gs, { nightChoices: { [id]: { t1: c.t1, t2: c.t2 ?? null, t3: c.t3 ?? null } } } as unknown as Partial<GameState>)
  }
  gs = applyBotc(gs, resolveAllNightChoices(gs))
  if (gs.ravenKeeperPromptId && !gs.ravenKeeperChoiceId) {
    const pool = getPlayersForChoice(gs, gs.ravenKeeperPromptId)
    if (pool.length) gs = applyBotc(gs, resolveRavenKeeper(gs, gs.ravenKeeperPromptId, pool[Math.floor(Math.random() * pool.length)].id))
  }
  return gs
}

/** One nomination: a random living player nominates another, everyone votes (living, or a dead one's ghost vote). */
function nominateAndVote(gs: GameState): GameState {
  const alive = gs.seatOrder.filter(id => gs.players[id]?.alive)
  const who = alive[Math.floor(Math.random() * alive.length)]
  const target = alive.filter(id => id !== who)[Math.floor(Math.random() * (alive.length - 1))]
  const added = addNomination(gs, who, target)
  if (!added) return gs
  gs = applyBotc(gs, added)
  const nomId = Object.values(gs.nominations).find(n => !n.complete)?.id
  if (!nomId) return gs
  for (const id of gs.seatOrder) {
    const v = castVote(gs, nomId, id, Math.random() < 0.6)
    if (v) gs = applyBotc(gs, v)
  }
  const r = resolveVote(gs, nomId)
  return r ? applyBotc(gs, r) : gs
}

function endTheDay(gs: GameState): GameState {
  gs = applyBotc(gs, endDay(gs))
  if (gs.survivedExecutionPending) gs = applyBotc(gs, proceedToNight(gs))
  if (gs.moonchildRevengePending) {
    const alive = gs.seatOrder.filter(id => gs.players[id]?.alive)
    gs = applyBotc(gs, resolveMoonchildRevenge(gs, alive[Math.floor(Math.random() * alive.length)]))
    if (gs.phase === 'day') gs = applyBotc(gs, proceedToNight(gs))
  }
  return gs
}

export type BotcStop = (gs: GameState) => boolean

/** Play from the séance until `stop` holds (checked between moves), or null if the game ends first. */
export function playBotcUntil(seed: number, script: BotcScript, stop: BotcStop): GameState | null {
  return withSeed(seed, () => {
    let gs = botcLobby(script)
    if (stop(gs)) return gs
    gs = { ...initializeGame(gs.roomCode, gs.seatOrder.map(id => ({ id, name: gs.players[id].name, isHost: gs.players[id].isHost })), script), createdAt: 0 } as GameState
    if (stop(gs)) return gs
    gs = applyBotc(gs, { players: Object.fromEntries(Object.entries(gs.players).map(([id, p]) => [id, { ...p, roleRevealed: true }])) } as Partial<GameState>)
    gs = applyBotc(gs, startNight(gs))
    for (let n = 0; n < 40; n++) {
      if (stop(gs)) return gs
      if (gs.phase === 'ended') return null
      if (gs.phase === 'firstNight' || gs.phase === 'night') {
        if (!gs.nightResolved) gs = playNight(gs)
        else gs = applyBotc(gs, endNight(gs))
        continue
      }
      if (gs.phase === 'day') {
        // the day: up to two nominations, stopping at any open one, then end it
        for (let k = 0; k < 2 && gs.phase === 'day'; k++) {
          if (stop(gs)) return gs
          gs = nominateAndVote(gs)
        }
        if (stop(gs)) return gs
        if (gs.phase === 'day') gs = endTheDay(gs)
      }
    }
    return stop(gs) ? gs : null
  })
}

const me = (gs: GameState) => gs.players[BOTC_LAB_ME]
const isNight = (gs: GameState) => gs.phase === 'firstNight' || gs.phase === 'night'

export interface BotcSituation { id: string; title: string; note: string; build: () => GameState }

function must(gs: GameState | null, id: string): GameState {
  if (!gs) throw new Error(`clocktower situation ${id}: its seed no longer reaches it`)
  return gs
}

// Seeds found once by searching (botcLabScenarios.test.ts checks each still reaches its moment).
export const BOTC_SEEDS = {
  reveal: 2, nightChoice: 2, dawnInfo: 6, evilTeam: 1, day: 1, demonNight: 1, endGood: 1, endEvil: 5, bmrNight: 1, bmrDay: 1,
}

export const BOTC_SITUATIONS: BotcSituation[] = [
  { id: 'lobby', title: 'The séance (Trouble Brewing)', note: 'Seven at the table, Sam hosting.', build: () => withSeed(1, () => botcLobby('troubleBrewing')) },
  { id: 'lobbyBmr', title: 'The séance (Bad Moon Rising)', note: 'The same table with the other script chosen.', build: () => withSeed(1, () => botcLobby('badMoonRising')) },
  { id: 'reveal', title: 'Your role', note: 'Roles dealt: Sam has not looked yet.',
    build: () => must(playBotcUntil(BOTC_SEEDS.reveal, 'troubleBrewing', gs => gs.phase === 'roleReveal'), 'reveal') },
  { id: 'nightChoice', title: 'The first night: your choice', note: 'Sam has a choice to make tonight.',
    build: () => must(playBotcUntil(BOTC_SEEDS.nightChoice, 'troubleBrewing', gs => isNight(gs) && !gs.nightResolved && (gs.nightActors ?? []).includes(BOTC_LAB_ME) && me(gs).role !== 'imp'), 'nightChoice') },
  { id: 'dawnInfo', title: 'Dawn: what you learnt', note: 'The first night resolved: Sam reads his information.',
    build: () => must(playBotcUntil(BOTC_SEEDS.dawnInfo, 'troubleBrewing', gs => isNight(gs) && gs.nightResolved && gs.dayNumber === 0 && !!gs.nightInfoMap?.[BOTC_LAB_ME]), 'dawnInfo') },
  { id: 'evilTeam', title: 'The first night: the evil team', note: 'Sam is evil and meets his team.',
    build: () => must(playBotcUntil(BOTC_SEEDS.evilTeam, 'troubleBrewing', gs => isNight(gs) && gs.dayNumber === 0 && !gs.nightResolved && !!gs.nightInfoMap?.[`evil_${BOTC_LAB_ME}`]), 'evilTeam') },
  { id: 'day', title: 'Day: a nomination', note: 'Day 1, someone nominated, the votes in.',
    build: () => must(playBotcUntil(BOTC_SEEDS.day, 'troubleBrewing', gs => gs.phase === 'day' && Object.keys(gs.nominations ?? {}).length > 0), 'day') },
  { id: 'demonNight', title: 'A later night: the Demon chooses', note: 'Sam is the Imp, choosing who dies.',
    build: () => must(playBotcUntil(BOTC_SEEDS.demonNight, 'troubleBrewing', gs => gs.phase === 'night' && !gs.nightResolved && me(gs).role === 'imp' && me(gs).alive), 'demonNight') },
  { id: 'endGood', title: 'Good wins', note: 'The game over, good won.',
    build: () => must(playBotcUntil(BOTC_SEEDS.endGood, 'troubleBrewing', gs => gs.phase === 'ended' && gs.winner === 'good'), 'endGood') },
  { id: 'endEvil', title: 'Evil wins', note: 'The game over, evil won.',
    build: () => must(playBotcUntil(BOTC_SEEDS.endEvil, 'troubleBrewing', gs => gs.phase === 'ended' && gs.winner === 'evil'), 'endEvil') },
  { id: 'bmrNight', title: 'Bad Moon Rising: a night choice', note: 'Bad Moon Rising, Sam has a choice to make.',
    build: () => must(playBotcUntil(BOTC_SEEDS.bmrNight, 'badMoonRising', gs => isNight(gs) && !gs.nightResolved && (gs.nightActors ?? []).includes(BOTC_LAB_ME)), 'bmrNight') },
  { id: 'bmrDay', title: 'Bad Moon Rising: day', note: 'Bad Moon Rising, a day with a death behind it.',
    build: () => must(playBotcUntil(BOTC_SEEDS.bmrDay, 'badMoonRising', gs => gs.phase === 'day' && gs.dayNumber >= 2), 'bmrDay') },
]

export function botcSituation(id: string): GameState {
  const s = BOTC_SITUATIONS.find(x => x.id === id)
  if (!s) throw new Error(`no clocktower situation ${id}`)
  return s.build()
}
