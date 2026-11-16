// Heat design lab: three pretend situations built with the real engine (seeded), shared by every design.
import type { HeatState } from '../../types/heat'
import { addBot, applyHeatMove, beginResolve, buildInitialHeatState, startRace, setTrack } from '../../utils/heat/heatLogic'
import { botMoveFor, botStep } from '../../utils/heat/heatBot'

export const ME = 'me'
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const must = (s: HeatState | null): HeatState => { if (!s) throw new Error('sample move refused'); return s }

/** The grid: a room of 5 before the lights go out. */
export function lobbySample(): HeatState {
  let s = buildInitialHeatState('DEMO', ME, 'Eric')
  s = must(setTrack(s, 'usa'))
  for (const lvl of ['medium', 'hard', 'easy', 'medium'] as const) s = must(addBot(s, lvl))
  return s
}

function raceStart(): { s: HeatState; rand: () => number } {
  const rand = seeded(7)
  return { s: must(startRace(lobbySample(), rand)), rand }
}

/** A few rounds in, everyone else has planned and it is your turn to plan (you have not locked in). */
export function planSample(): HeatState {
  const start = raceStart()
  const rand = start.rand
  let s = start.s
  const run = (rounds: number) => {
    for (let guard = 0; guard < 400 && s.round <= rounds; guard++) {
      if (s.phase !== 'plan' && s.phase !== 'resolve') break
      if (s.phase === 'plan' && s.round >= rounds) break
      const mv = botStep(s, rand)
      if (!mv) {
        // the human seat: let a bot policy drive it
        const me = s.players[ME]
        const m = me && botMoveFor(s, ME, 'medium', rand)
        if (!m) break
        s = must(applyHeatMove(s, m, rand))
        continue
      }
      s = must(applyHeatMove(s, mv, rand))
    }
  }
  run(3)
  // others plan, you do not
  for (const id of s.seatOrder) {
    if (id === ME || s.players[id].plan) continue
    const m = botMoveFor(s, id, s.players[id].bot ?? 'medium', rand)
    if (m && m.t === 'plan') s = must(applyHeatMove(s, m, rand))
  }
  return s
}

/** Mid-resolve: the cars are revealed and moving; the situation stops when it is your turn in the React step if it reaches one. */
export function resolveSample(): HeatState {
  const rand = seeded(11)
  let s = planSample()
  const me = s.players[ME]
  const m = botMoveFor(s, ME, 'medium', rand)
  if (m && m.t === 'plan' && !me.plan) s = must(applyHeatMove(s, m, rand))
  if (s.phase === 'plan') s = must(beginResolve(s, rand))
  for (let guard = 0; guard < 200; guard++) {
    if (s.phase !== 'resolve') break
    if (s.turn?.pid === ME && s.turn.step === 'react') break
    const mv = botStep(s, rand)
    if (!mv) break
    s = must(applyHeatMove(s, mv, rand))
  }
  return s
}

/** Drives the whole room with the bot policy (your seat too) and hands back the first state `stop` likes, or the last one reached. */
function drive(seed: number, stop: (s: HeatState) => boolean): HeatState {
  const rand = seeded(seed)
  let s = must(startRace(lobbySample(), rand))
  for (let guard = 0; guard < 6000; guard++) {
    if (stop(s) || s.phase === 'ended') return s
    let mv = botStep(s, rand)
    if (!mv) {
      const me = s.players[ME]
      mv = s.phase === 'plan' && me && !me.plan && me.rank === 0 ? botMoveFor(s, ME, 'medium', rand) : null
      if (!mv && s.turn?.pid === ME) mv = botMoveFor(s, ME, 'medium', rand)
      if (!mv) break
    }
    s = must(applyHeatMove(s, mv, rand))
  }
  return s
}

/** The race is over: the podium is filled and every heat card left is on show. */
export function endedSample(): HeatState { return drive(5, () => false) }

/** You have crossed the line and watch the rest race on (the plan phase, nothing for you to do). */
export function watchingSample(): HeatState {
  let best: HeatState | null = null
  for (let seed = 5; seed < 40 && !best; seed++) {
    const s = drive(seed, (x) => x.phase === 'plan' && x.players[ME].rank > 0 && x.podium.length < x.starters - 1)
    if (s.phase === 'plan' && s.players[ME].rank > 0) best = s
  }
  return best ?? planSample()
}

/** A car has just spun out at a corner (turn.spun is set), seen on the cars-move screen. */
export function spinSample(): HeatState {
  let best: HeatState | null = null
  for (let seed = 3; seed < 60 && !best; seed++) {
    const s = drive(seed, (x) => x.phase === 'resolve' && !!x.turn && x.turn.spun >= 0)
    if (s.turn && s.turn.spun >= 0) best = s
  }
  return best ?? resolveSample()
}

/** You have locked in and wait for the others (one of them is away). */
export function waitingSample(): HeatState {
  let s = planSample()
  const m = botMoveFor(s, ME, 'medium', seeded(5))
  if (m && m.t === 'plan') s = must(applyHeatMove(s, m, seeded(5)))
  const last = s.seatOrder.filter((id) => id !== ME).pop()
  if (last) { const { plan: _plan, ...away } = s.players[last]; void _plan; s = { ...s, players: { ...s.players, [last]: { ...away, connected: false } } } }
  return s
}

/** The grid before the first round: every car at its slot, nothing planned. */
export function startSample(): HeatState { return raceStart().s }
