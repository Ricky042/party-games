// Heat's race: the Autumn Touge design (src/screens/heat/, spec in docs/design/heat-autumn-touge/SPEC.md) on the live room.
// Which screen shows follows the state: start lights, plan, locked in and waiting, cars move (react, slipstream, discard,
// or someone else's turn), you finished and are watching, the podium; with the lap banner and the spin-out stamp over them.
// The host's phone (any seat in solo test mode) makes the bots' moves and turns the cards over once everyone has put
// theirs down, one step at a time so it can be watched. docs/games/heat.md
import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { HeatState } from '../types/heat'
import { botStep } from '../utils/heat/heatBot'
import { applyHeatMove, mustAct } from '../utils/heat/heatLogic'
import { standings } from '../utils/heat/heatView'
import { trackOf } from '../utils/heat/heatRace'
import { heatAuto, heatCue, heatReady, lobbySeen, resetHeatKeys, sawRace } from './heat/sound'
import { HeatShell } from './heat/HeatShell'
import { LapOverlay, Lights, Podium, WaitingBody, WatchingBody } from './heat/Extras'
import { Draft } from './heat/Draft'
import { PlanBody, ResolveBody } from './heat/PlanResolve'
import { Stage } from './heat/u/sheet'
import { FxViewCtx } from './heat/u/drive'
import { FxOverlay, useFxDirector } from './heat/FxLayer'
import { THEMES, ThemeCtx } from './heat/u/theme'

type GameHook = ReturnType<typeof useGame>

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches


/** An overlay that goes away by itself after `ms`. */
function useFlash<T>(ms: number): [T | null, (v: T) => void] {
  const [v, setV] = useState<T | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return [v, (x: T) => { setV(x); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setV(null), ms) }]
}

function Game({ game, st, onSettled }: { game: GameHook; st: HeatState; onSettled?: (settled: boolean) => void }) {
  const me = game.myPlayerId
  const mine = st.players[me]
  const runsRoom = game.heatAmHost || game.isSoloMode
  const { heatMove } = game

  // ── what just happened, played back on every phone (cars driving, flips, corners, spin outs) ──
  const fx = useFxDirector(st, me)

  // ── the host's clock: a bot's move, or the reveal, one step at a time (heatMove reads the newest state) ──
  const stepKey = `${st.phase}-${st.round}-${st.turnIdx}-${JSON.stringify(st.turn ?? null)}-${mustAct(st).join()}`
  // in a tutorial (`onSettled` given) its own scripted opponent moves, so this loop stands down
  const next = runsRoom && !onSettled ? botStep(st) : null
  const due = !!next && !fx.busy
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


  // ── moments: the start lights, the lap banner, the spin-out stamp ──
  const lightsKey = `heat_lights_${st.roomCode}`
  const [lights, setLights] = useState(() => {
    if (st.round !== 1 || st.phase !== 'plan' || Object.values(st.players).some((p) => p.plan)) return false
    try { return sessionStorage.getItem(lightsKey) !== 'seen' } catch { return true }
  })
  // a tutorial's guide waits until nothing is playing: no replay, no start lights
  const settled = !fx.busy && !lights
  useEffect(() => { onSettled?.(settled) }, [settled, onSettled])
  useEffect(() => {
    if (!lights) return
    try { sessionStorage.setItem(lightsKey, 'seen') } catch { /* private window */ }
    const timer = window.setTimeout(() => setLights(false), reduced() ? 2400 : 7300)
    return () => window.clearTimeout(timer)
  }, [lights, lightsKey])

  // after a draft the lights show when the draft ends and the first round opens
  const phaseSeen = useRef(st.phase)
  useEffect(() => {
    if (phaseSeen.current === 'draft' && st.phase === 'plan' && st.round === 1) setLights(true)
    // Race again goes from the podium straight to a new race: its once-per-race sounds start over
    if (phaseSeen.current === 'ended' && st.phase !== 'ended') resetHeatKeys()
    phaseSeen.current = st.phase
  }, [st.phase, st.round])

  // ── the race's sounds (heat/sound.ts; the replay's own are FxLayer's): the lights for a phone that was in the lobby ──
  const room = st.roomCode
  useEffect(() => {
    if (lights && lobbySeen.has(room)) heatAuto(reduced() ? 'go1' : 'lights', `lights:${room}`)
  }, [lights, room])

  const lap = standings(st).find((r) => r.id === me)?.lap ?? 1
  const lapSeen = useRef(lap)
  const [lapBanner, flashLap] = useFlash<number>(2900)
  useEffect(() => {
    if (lap > lapSeen.current && mine?.rank === 0) {
      flashLap(lap)
      heatAuto(lap >= trackOf(st).laps ? 'finalLap' : 'lap', `lap:${room}:${lap}`)
    }
    lapSeen.current = lap
  })

  // the race's beats, each once as it happens and after the replay has shown how it came about: the reveal, a new round,
  // Heat landing in your hand, your turn, a slipstream on offer, another driver locking in, the draft's turns
  const beats = {
    phase: st.phase, round: st.round,
    heat: mine ? mine.hand.filter((c) => c === 'H').length : 0,
    engine: mine?.engine ?? 0,
    turn: st.turn?.pid === me && (st.turn.step === 'pick' || st.turn.step === 'react') ? `${st.round}:${st.turnIdx}` : '',
    slip: st.turn?.pid === me && st.turn.step === 'slipstream',
    locked: Object.values(st.players).filter((p) => p.id !== me && p.plan).length,
    draft: st.phase === 'draft' && st.draft ? st.draft.idx + st.draft.round * 100 : -1,
    draftMe: st.phase === 'draft' && !!st.draft && st.draft.order[st.draft.idx] === me,
  }
  const beatsSeen = useRef(beats)
  useEffect(() => {
    if (st.phase === 'plan' || st.phase === 'resolve') sawRace.add(room)
    if (fx.busy) return
    const p = beatsSeen.current, b = beats
    beatsSeen.current = b
    if (!heatReady() || (mine?.rank ?? 0) > 0) return
    if (p.phase === 'plan' && b.phase === 'resolve') heatCue('reveal')
    else if (b.phase === 'plan' && b.round > p.round && b.round > 1) heatCue('roundStart')
    if (b.heat > p.heat && b.phase !== 'draft') heatCue('heatIn', { pitch: Math.min(5, b.heat - p.heat) })
    if (b.engine === 0 && p.engine > 0) heatCue('engineEmpty')
    if (b.turn && b.turn !== p.turn) heatCue('yourTurn')
    if (b.slip && !p.slip) heatCue('slipOffer')
    if (b.phase === 'plan' && b.round === p.round && b.locked > p.locked) heatCue('otherLocked')
    if (b.draft !== p.draft && b.draft >= 0) { if (b.draftMe) heatCue('draftTurn'); else if (!p.draftMe) heatCue('draftOther') }
  })

  if (!mine) return null
  const turn = st.turn
  let screen: React.ReactNode
  const raceBody = (s: { w: number; h: number; st: number; sb: number }): React.ReactNode => {
    if (mine.rank > 0) return <WatchingBody state={st} me={me} {...s} />
    if (st.phase === 'plan' && !mine.plan) return <PlanBody key={`plan-${st.round}`} state={st} me={me} {...s} />
    if (st.phase !== 'plan' && turn) return <ResolveBody state={st} me={me} {...s} />
    return <WaitingBody state={st} me={me} {...s} />
  }
  if (st.phase === 'ended') screen = <Podium state={st} me={me} />
  else if (lights) screen = <Lights state={st} me={me} play />
  else if (st.phase === 'draft' && mine.rank === 0) screen = <Draft key={`draft-${st.draft?.round}`} state={st} me={me} />
  else screen = <Stage track={st.settings.track}>{raceBody}</Stage>

  return (
    <>
      <FxViewCtx.Provider value={fx.view}>{screen}</FxViewCtx.Provider>
      {lapBanner !== null && st.phase !== 'ended' && <LapOverlay state={st} me={me} lapNo={lapBanner} />}
      {st.phase !== 'ended' && <FxOverlay state={st} me={me} active={fx.active} advance={fx.advance} />}
    </>
  )
}

export function HeatGameScreen({ game, onSettled }: { game: GameHook; onSettled?: (settled: boolean) => void }) {
  const st = game.heatGameState
  if (!st || !st.players[game.myPlayerId]) return null
  return (
    <HeatShell game={game} st={st}>
      <ThemeCtx.Provider value={THEMES[st.settings.track]}>
        <Game game={game} st={st} onSettled={onSettled} />
      </ThemeCtx.Provider>
    </HeatShell>
  )
}
