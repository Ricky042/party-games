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
