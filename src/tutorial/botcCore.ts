// What every Clocktower tutorial (Trouble Brewing, Bad Moon Rising, Prey) shares: the table (Sam you, the host, and
// six bots), time kept still (clock.ts), and the bots: a Plan says who chooses what at night and who nominates and
// votes how; `botMove` plays whichever bot is due, one move at a time, through the engine. Pure (no React).
// Every move that calls the engine runs under a seed (the engine shuffles with Math.random) and on the thawed table.
import type { BotcScript, GameState, NightInfoPayload } from '../types/game'
import {
  addNomination, castVote, getPlayersForChoice, initializeGame, resolveAllNightChoices, resolveMoonchildRevenge, resolveRavenKeeper,
  resolveVote, startNight,
} from '../utils/gameLogic'
import { buildRandomChoice } from '../utils/botc/nightChoices'
import { applyBotc, botcLobby, withSeed } from '../screens/botcLabScenarios'
import { isChoice } from '../components/botc/Night'
import { freeze, onClock } from './clock'
import type { TutorialRules } from './types'
import { normalize } from '../hooks/normalize'

export const ME = 'sam'
/** Townsfolk with nothing to protect them and nothing that asks for a prompt when they die */
export const PLAIN_TOWN = ['washerwoman', 'librarian', 'investigator', 'chef', 'empath', 'fortuneTeller', 'undertaker']
export type NightChoice = { t1: string; t2?: string; t3?: string }

export interface NomPlan {
  from: string
  to: string
  /** the bots who vote yes, in this order (Sam's own vote is his to make) */
  yes: string[]
  /** the vote stays open until Sam has voted yes (the screen has no "no" he could tap first) */
  sam?: boolean
}

export interface Plan {
  seed: number
  /** a scripted night choice; null or undefined leaves it to the engine's own random pick */
  choose?: (gs: GameState, id: string, info: NightInfoPayload) => NightChoice | null | undefined
  /** the day's nominations, by day number, in order; the ones from Sam are his to make */
  noms?: Record<number, NomPlan[]>
  /** anything a script needs on top (a prompt a bot answers): the engine's updates, or null */
  extra?: (gs: GameState) => Partial<GameState> | null
}

export const seatName = (gs: GameState, id: string) => gs.players[id]?.name ?? id

/** a table of Sam and six, dealt from `seed`, at the role reveal (time frozen) */
export function botcDeal(seed: number, script: BotcScript): GameState {
  return freeze(withSeed(seed, () => {
    const lobby = botcLobby(script)
    return {
      ...initializeGame(lobby.roomCode, lobby.seatOrder.map(id => ({ id, name: lobby.players[id].name, isHost: lobby.players[id].isHost })), script),
      createdAt: 0,
    } as GameState
  }))
}

/** everyone has seen their role and the first night is on (time frozen) */
export function botcFirstNight(seed: number, script: BotcScript): GameState {
  const dealt = botcDeal(seed, script)
  return onClock(dealt, gs => {
    const seen = applyBotc(gs, { players: Object.fromEntries(Object.entries(gs.players).map(([id, p]) => [id, { ...p, roleRevealed: true }])) } as Partial<GameState>)
    return withSeed(seed, () => applyBotc(seen, startNight(seen)))
  })!
}

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 100003, 7)

/** the engine's random pick for a bot's night choice, under a seed of its own */
function randomChoice(plan: Plan, gs: GameState, id: string, info: NightInfoPayload): NightChoice | null {
  return withSeed(plan.seed + gs.dayNumber * 101 + hash(id), () => buildRandomChoice(gs, id, info))
}

function nightChoiceUpdate(id: string, c: NightChoice): Partial<GameState> {
  return { nightChoices: { [id]: { t1: c.t1, t2: c.t2 ?? null, t3: c.t3 ?? null } } } as unknown as Partial<GameState>
}

/** The next move of whichever bot is due, or null when it is Sam's turn (or nothing is left to do). */
export function botMove(st: GameState, plan: Plan): GameState | null {
  return onClock(st, gs => {
    const go = (u: Partial<GameState>) => applyBotc(gs, u)
    const extra = plan.extra?.(gs)
    if (extra) return go(extra)
    if (gs.phase === 'ended') return null

    // the role reveal: the others look at their cards
    if (gs.phase === 'roleReveal') {
      const id = gs.seatOrder.find(i => i !== ME && !gs.players[i].roleRevealed)
      return id ? go({ players: { [id]: { ...gs.players[id], roleRevealed: true } } } as Partial<GameState>) : null
    }

    // the night: each bot chooses, then (once Sam has too) the night resolves
    if ((gs.phase === 'firstNight' || gs.phase === 'night') && !gs.nightResolved) {
      for (const id of gs.nightActors ?? []) {
        if (id === ME || gs.nightChoices?.[id]) continue
        const info = gs.nightInfoMap?.[id]
        if (!info || !isChoice(info)) continue
        const c = plan.choose?.(gs, id, info) ?? randomChoice(plan, gs, id, info)
        if (c) return go(nightChoiceUpdate(id, c))
      }
      if ((gs.nightActors ?? []).includes(ME) && !gs.nightChoices?.[ME]) return null
      return withSeed(plan.seed + gs.dayNumber * 7, () => go(resolveAllNightChoices(gs)))
    }
    // dawn: a bot who died as the Ravenkeeper or the Moonchild answers; the rest is Sam starting the day
    if ((gs.phase === 'firstNight' || gs.phase === 'night') && gs.nightResolved) {
      const rk = gs.ravenKeeperPromptId
      if (rk && !gs.ravenKeeperChoiceId && rk !== ME) {
        const pool = getPlayersForChoice(gs, rk)
        if (pool.length) return withSeed(plan.seed, () => go(resolveRavenKeeper(gs, rk, pool[Math.floor(Math.random() * pool.length)].id)))
      }
      return null
    }

    // the day: Priya and the rest nominate and vote as the plan says
    if (gs.phase === 'day') {
      const noms = Object.values(gs.nominations ?? {})
      const open = noms.find(n => !n.complete)
      if (open) {
        const np = plan.noms?.[gs.dayNumber]?.find(n => n.from === open.nominatorId && n.to === open.nominatedId)
        const yes = (np?.yes ?? []).filter(id => !open.votes.includes(id))
        for (const id of yes) {
          const u = castVote(gs, open.id, id, true)
          if (u) return go(u)
        }
        if (np?.sam && !open.votes.includes(ME)) return null
        const done = resolveVote(gs, open.id)
        return done ? go(done) : null
      }
      const next = plan.noms?.[gs.dayNumber]?.[noms.length]
      if (next && next.from !== ME) {
        const u = withSeed(plan.seed + noms.length, () => addNomination(gs, next.from, next.to))
        return u ? go(u) : null
      }
      if (gs.moonchildRevengePending) {
        const mc = Object.values(gs.players).find(p => p.role === 'moonchild')
        const alive = gs.seatOrder.filter(i => gs.players[i].alive && i !== mc?.id)
        if (mc && mc.id !== ME && alive.length) return go(resolveMoonchildRevenge(gs, alive[0]))
      }
    }
    return null
  })
}

/** TutorialRules for a Clocktower table; `planFor` picks the plan for the table in front of it. */
export function botcRules(planFor: (st: GameState) => Plan): TutorialRules<GameState> {
  const bot = (st: GameState) => botMove(st, planFor(st))
  return {
    bot,
    freeBot: bot,
    // your move: no bot has anything left to do (their choices, votes and the night's resolving all come first)
    myMove: st => bot(st) === null,
    normalize: raw => freeze(normalize(raw)),
    ended: st => st.phase === 'ended',
    watchHint: 'The table is moving.',
  }
}
