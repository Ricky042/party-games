// War of Light ML bot (docs/ml.md "Habits"): the games the checklist is counted over. A pool task: one bot at every
// seat, watched move by move (habits.ts). The bot plays as it does in a test: no look-ahead.
import { baseId, ownedCards } from '../../../utils/dc/core'
import type { Bot } from '../../../utils/dc/bots/types'
import { botOf } from '../bots'
import { runGame } from '../runGame'
import { HabitWatch, addSums, tallySeats, type Habits, type Sums } from './habits'

export interface HabitsTask {
  ml: 'habits'
  id?: number
  set: 'wol'
  players: number
  seed: number
  from: number
  to: number
  /** one bot spec, which plays every seat */
  bots: string[]
}

/** Play a habits task in this process. A game with a problem is counted and its numbers left out. */
export function playHabits(t: HabitsTask): Habits {
  const bot = botOf(t.bots[0], 'wol')
  if (!bot.plan) throw new Error(`habits: ${t.bots[0]} is not a bot that plans its moves (a net)`)
  const out: Habits = { games: 0, errors: 0, sums: {} }
  for (let g = t.from; g < t.to; g++) {
    const sums: Sums = {}
    const watch = new HabitWatch(sums)
    const watched: Bot = {
      ...bot,
      plan(st, pid, legal, rng) {
        const move = bot.plan!(st, pid, legal, rng)
        watch.chose(pid, legal, move)
        return move
      },
    }
    const rec = runGame({ set: 'wol', players: t.players, seed: t.seed, game: g, bots: watched, setup: { draft: false }, roundTripEvery: 0, keepLog: false, keepEnd: true,
      stats: true, answerFirst: 0, moveCap: 6000, onState: st => watch.state(st) })
    out.games += 1
    if (rec.issues.length) {
      out.errors += 1
      out.firstIssue ??= `${rec.issues[0].kind}: ${rec.issues[0].message} (seed ${t.seed} game ${g} ${t.players}p)`.slice(0, 300)
      continue
    }
    tallySeats(sums, rec.seats.map((pid, i) => ({
      hero: rec.heroes[i], buys: rec.stats![i].buys, called: rec.stats![i].called, spoils: rec.stats![i].spoils ?? [],
      weaknesses: ownedCards(rec.end!.players[pid]).filter(c => baseId(c) === 'weakness').length, leftover: watch.leftover[pid] ?? 0,
    })))
    addSums(out.sums, sums)
  }
  return out
}
