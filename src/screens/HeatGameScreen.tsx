// Heat's race: the Autumn Touge design (src/screens/heat/, spec in docs/design/heat-autumn-touge/SPEC.md) on the live room.
// Which screen shows follows the state: start lights, plan, locked in and waiting, cars move (react, slipstream, discard,
// or someone else's turn), you finished and are watching, the podium; with the lap banner and the spin-out stamp over them.
// The host's phone (any seat in solo test mode) makes the bots' moves and turns the cards over once everyone has put
// theirs down, one step at a time so it can be watched. docs/games/heat.md
import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { HeatState } from '../types/heat'
import { botMoveFor, botStep } from '../utils/heat/heatBot'
import { applyHeatMove, mustAct } from '../utils/heat/heatLogic'
import { standings } from '../utils/heat/heatView'
import { HeatShell } from './heat/HeatShell'
import { LapOverlay, Lights, Podium, SpinOverlay, WaitingBody, WatchingBody } from './heat/Extras'
import { Plan, Resolve } from './heat/PlanResolve'
import { Stage } from './heat/u/sheet'
import { THEMES, ThemeCtx } from './heat/u/theme'

type GameHook = ReturnType<typeof useGame>

/** After this long away, the host's phone drives for a human who holds the race up (they can still drive sooner by hand). */
export const HEAT_AWAY_AUTO_MS = 60_000
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const Waiting = (p: { state: HeatState; me: string }) => <Stage track={p.state.settings.track}>{(s) => <WaitingBody {...p} {...s} />}</Stage>
const Watching = (p: { state: HeatState; me: string }) => <Stage track={p.state.settings.track}>{(s) => <WatchingBody {...p} {...s} />}</Stage>

/** An overlay that goes away by itself after `ms`. */
function useFlash<T>(ms: number): [T | null, (v: T) => void] {
  const [v, setV] = useState<T | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return [v, (x: T) => { setV(x); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setV(null), ms) }]
}

function Game({ game, st }: { game: GameHook; st: HeatState }) {
  const me = game.myPlayerId
  const mine = st.players[me]
  const runsRoom = game.heatAmHost || game.isSoloMode
  const { heatMove } = game

  // ── the host's clock: a bot's move, or the reveal, one step at a time (heatMove reads the newest state) ──
  const stepKey = `${st.phase}-${st.round}-${st.turnIdx}-${JSON.stringify(st.turn ?? null)}-${mustAct(st).join()}`
  const next = runsRoom ? botStep(st) : null
  const due = !!next
  const delay = st.phase === 'plan' ? (next?.t === 'begin' ? 1100 : 350) : st.turn?.step === 'react' ? 650 : 450
  // a step skipped because the last write was still on its way is tried again once it lands (the tick), never dropped
  const busy = useRef(false)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!due) return
    const timer = window.setTimeout(() => {
      if (busy.current) return
      busy.current = true
      void heatMove((s) => { const m = botStep(s); return m ? applyHeatMove(s, m) : null }).finally(() => { busy.current = false; setTick((n) => n + 1) })
    }, delay)
    return () => window.clearTimeout(timer)
  }, [stepKey, due, delay, heatMove, tick])

  // a human who is away and holds the race up: a bot drives for them after a while (the host can also tap Drive)
  // The wait is once per driver per turn: after it, the rest of that turn goes at bot speed. In the plan it is not restarted
  // when other cars lock in.
  const awayWaiting = runsRoom ? mustAct(st).find((id) => !st.players[id].bot && st.players[id].connected === false) : undefined
  const awayKey = awayWaiting ? `${st.round}-${st.phase === 'plan' ? 'plan' : st.turnIdx}-${awayWaiting}` : ''
  const awayFired = useRef(new Set<string>())
  useEffect(() => {
    if (!awayWaiting) return
    const quick = awayFired.current.has(awayKey)
    const timer = window.setTimeout(() => {
      awayFired.current.add(awayKey)
      void heatMove((s) => { const m = botMoveFor(s, awayWaiting, 'medium'); return m ? applyHeatMove(s, m) : null })
    }, quick ? 600 : HEAT_AWAY_AUTO_MS)
    return () => window.clearTimeout(timer)
  }, [awayWaiting, awayKey, st.phase === 'plan' ? '' : stepKey, heatMove]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── moments: the start lights, the lap banner, the spin-out stamp ──
  const lightsKey = `heat_lights_${st.roomCode}`
  const [lights, setLights] = useState(() => {
    if (st.round !== 1 || st.phase !== 'plan' || Object.values(st.players).some((p) => p.plan)) return false
    try { return sessionStorage.getItem(lightsKey) !== 'seen' } catch { return true }
  })
  useEffect(() => {
    if (!lights) return
    try { sessionStorage.setItem(lightsKey, 'seen') } catch { /* private window */ }
    const timer = window.setTimeout(() => setLights(false), reduced() ? 2400 : 7300)
    return () => window.clearTimeout(timer)
  }, [lights, lightsKey])

  const lap = standings(st).find((r) => r.id === me)?.lap ?? 1
  const lapSeen = useRef(lap)
  const [lapBanner, flashLap] = useFlash<number>(2900)
  useEffect(() => {
    if (lap > lapSeen.current && mine?.rank === 0) flashLap(lap)
    lapSeen.current = lap
  })

  const logSeen = useRef(st.log[st.log.length - 1]?.n ?? 0)
  const [spin, flashSpin] = useFlash<{ pid: string; corner: number }>(3000)
  useEffect(() => {
    const fresh = st.log.filter((e) => e.n > logSeen.current)
    logSeen.current = Math.max(logSeen.current, st.log[st.log.length - 1]?.n ?? 0)
    const s = fresh.find((e) => e.k === 'spin')
    if (s) flashSpin({ pid: s.pid, corner: s.c })
  })

  if (!mine) return null
  const turn = st.turn
  let screen: React.ReactNode
  if (st.phase === 'ended') screen = <Podium state={st} me={me} />
  else if (lights) screen = <Lights state={st} me={me} play />
  else if (mine.rank > 0) screen = <Watching state={st} me={me} />
  else if (st.phase === 'plan') screen = mine.plan ? <Waiting state={st} me={me} /> : <Plan key={`plan-${st.round}`} state={st} me={me} />
  else if (turn) screen = <Resolve key={`res-${st.round}-${st.turnIdx}-${turn.pid}-${turn.step}`} state={st} me={me} />
  else screen = <Waiting state={st} me={me} />

  return (
    <>
      {screen}
      {lapBanner !== null && st.phase !== 'ended' && <LapOverlay state={st} me={me} lapNo={lapBanner} />}
      {spin && st.phase !== 'ended' && <SpinOverlay state={st} me={me} spin={spin} />}
    </>
  )
}

export function HeatGameScreen({ game }: { game: GameHook }) {
  const st = game.heatGameState
  if (!st || !st.players[game.myPlayerId]) return null
  return (
    <HeatShell game={game} st={st}>
      <ThemeCtx.Provider value={THEMES[st.settings.track]}>
        <Game game={game} st={st} />
      </ThemeCtx.Provider>
    </HeatShell>
  )
}
