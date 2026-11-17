// Heat play lab at /#/heat-play: the REAL lobby and race screens on a room held in this page (no Firebase), so a whole race
// can be played in a browser. ?bots=N (default 3) ?humans=N (extra driver seats you switch between, default 0) ?track=usa|gb
// ?level=easy|medium|hard ?start=1 (skip the lobby) ?eng=<n>&gear=<1-4> ?wtok=<0-5> ?tournament=1 ?weather=1 ?road=1 ?garage=quick|draft&pool=regular|advanced|all ?scene=pick|direct|accel|salvage|refresh|calm|limits|slip ?me=<seat id>. Dev only; not linked from the app.
import { useCallback, useMemo, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { HeatBotLevel, HeatCard, HeatState } from '../types/heat'
import { addBot, applyHeatMove, beginResolve, buildHeatPlayer, buildInitialHeatState, setModules, setTrack, startRace, submitPlan } from '../utils/heat/heatLogic'
import { HeatGameScreen } from './HeatGameScreen'
import { HeatLobbyScreen } from './HeatLobbyScreen'

type GameHook = ReturnType<typeof useGame>

/** ?scene=pick|direct|accel|salvage|refresh|calm|limits|slip puts the car 'me' in a state that shows that upgrade's screen (a constructed room, Garage quick). */
const SCENES: Record<string, { hand: HeatCard[]; gear: 1 | 2 | 3 | 4; play: HeatCard[]; discard?: HeatCard[]; to?: 'plan' | 'discard'; engine?: number }> = {
  pick: { hand: ['g7', 'g8', 's1', 's2', 's3', 's4', 's1'], gear: 2, play: ['g7', 'g8'] },
  direct: { hand: ['g25', 'g27', 's1', 's2', 's3', 's1', 's2'], gear: 1, play: ['s1'], engine: 4 },
  accel: { hand: ['g47', 's1', 's2', 's3', 's1', 's2', 's3'], gear: 1, play: ['g47'] },
  salvage: { hand: ['g22', 's1', 's2', 's3', 's1', 's2', 's3'], gear: 1, play: ['g22'], discard: ['s4', 'H', 's3', 's4'] },
  refresh: { hand: ['g34', 's1', 's2', 's3', 's1', 's2', 's3'], gear: 1, play: ['g34'], to: 'discard' },
  calm: { hand: ['g4', 'X', 'X', 's1', 's2', 's3', 's1'], gear: 1, play: ['g4'] },
  limits: { hand: ['g36', 'g37', 'g39', 's1', 's2', 's3', 's1'], gear: 2, play: [], to: 'plan' },
  slip: { hand: ['g14', 'g15', 's1', 's2', 's3', 's1', 's2'], gear: 2, play: ['g14', 'g15'] },
}
function scene(st: HeatState, name: string): HeatState {
  const c = SCENES[name]
  if (!c || st.phase !== 'plan') return st
  const next: HeatState = JSON.parse(JSON.stringify(st))
  next.seatOrder.forEach((id, i) => {
    const pl = next.players[id]
    if (id === 'me') Object.assign(pl, { dist: 22, lane: 0, gear: c.gear, hand: c.hand, deck: ['s2', 's3', 's4', 's1', 's2', 's3', 's4', 's1'], discard: c.discard ?? [], upgrades: c.hand.filter((x) => x.startsWith('g')), engine: c.engine ?? 5 })
    else Object.assign(pl, { dist: 22 - 3 * i, lane: i % 2 })
  })
  if (c.to === 'plan') return next
  let cur: HeatState | null = next
  for (const id of next.seatOrder) {
    const pl = cur!.players[id]
    cur = submitPlan(cur!, id, id === 'me' ? c.gear : pl.gear, id === 'me' ? c.play : pl.hand.filter((x) => x !== 'H').slice(0, pl.gear))
  }
  cur = cur && beginResolve(cur, () => 0.3)
  if (cur && c.to === 'discard') cur = applyHeatMove(cur, { t: 'endReact', pid: 'me' }) ?? cur
  return cur ?? st
}

function initial(q: URLSearchParams): HeatState {
  let s = buildInitialHeatState(q.get('code') ?? 'LAB123', 'me', 'Eric')
  if (q.get('track') === 'gb') s = setTrack(s, 'gb') ?? s
  for (let i = 0; i < +(q.get('humans') ?? 0); i++) {
    const id = `h${i + 1}`
    s = { ...s, players: { ...s.players, [id]: buildHeatPlayer(id, `Driver ${i + 2}`, false, s.seatOrder.length) }, seatOrder: [...s.seatOrder, id] }
  }
  const level = (q.get('level') as HeatBotLevel) || 'medium'
  for (let i = 0; i < +(q.get('bots') ?? 3); i++) s = addBot(s, level) ?? s
  if (q.get('tournament') === '1') s = setModules(s, { ...s.settings.modules, tournament: true }) ?? s
  if (q.get('weather') === '1' || q.get('road') === '1') s = setModules(s, { weather: q.get('weather') === '1', road: q.get('road') === '1' }) ?? s
  if (q.get('garage') === 'quick' || q.get('garage') === 'draft') s = setModules(s, { garage: q.get('garage') as 'quick' | 'draft', pool: (q.get('pool') as 'regular' | 'advanced' | 'all') || 'all' }) ?? s
  if (q.get('start') === '1' || q.get('scene')) s = startRace(s) ?? s
  if (q.get('eng') !== null && s.players.me) s = { ...s, players: { ...s.players, me: { ...s.players.me, engine: +q.get('eng')!, gear: (+(q.get('gear') ?? 1) as 1 | 2 | 3 | 4) } } } // my engine and gear (Tournament fallback warning)
  const wtok = q.get('wtok') // force the weather token (0-5); with road on every corner carries the Weather road token
  if (wtok !== null && s.race) s = { ...s, race: { ...s.race, weather: +wtok, road: s.race.road.map(() => 5) } }
  if (q.get('scene')) s = scene(s, q.get('scene')!)
  return s
}

export default function HeatPlayLab() {
  const q = useMemo(() => new URLSearchParams(window.location.hash.split('?')[1] ?? ''), [])
  const [st, setSt] = useState(() => initial(q))
  const ref = useRef(st)
  ref.current = st
  const [me, setMe] = useState(q.get('me') ?? 'me')
  const away = useRef(new Set<string>((q.get('away') ?? '').split(',').filter(Boolean)))
  const heatMove = useCallback(async (fn: (s: HeatState) => HeatState | null) => {
    const n = fn(ref.current)
    if (!n) return false
    ref.current = n
    setSt(n)
    return true
  }, [])
  const view: HeatState = { ...st, players: Object.fromEntries(Object.entries(st.players).map(([id, p]) => [id, away.current.has(id) ? { ...p, connected: false } : p])) }
  const game = {
    heatGameState: view, myPlayerId: me, heatAmHost: me === 'me', isSoloMode: st.seatOrder.some((id) => id.startsWith('h')), heatMove,
    closeRoom: async () => { window.location.hash = '#/heat-play' }, leaveGame: async () => { window.location.hash = '#/heat-play' },
  } as unknown as GameHook
  const humans = st.seatOrder.filter((id) => !st.players[id].bot)
  return (
    <div style={{ width: '100%', height: '100vh', background: '#111' }}>
      {humans.length > 1 && (
        <div style={{ position: 'fixed', right: 4, top: 120, zIndex: 99, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {humans.map((id) => <button key={id} onClick={() => setMe(id)} style={{ opacity: me === id ? 1 : 0.5, fontSize: 11 }}>{id}</button>)}
        </div>
      )}
      <div style={{ ['--pg-app-h' as string]: '100vh', height: '100vh', ...(q.get('notch') === '1' ? { ['--pg-safe-top' as string]: '59px', ['--pg-safe-bottom' as string]: '34px' } : {}) }}>
        {st.phase === 'lobby' ? <HeatLobbyScreen game={game} /> : <HeatGameScreen key={me} game={game} />}
      </div>
    </div>
  )
}
