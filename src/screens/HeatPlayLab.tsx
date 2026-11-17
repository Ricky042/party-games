// Heat play lab at /#/heat-play: the REAL lobby and race screens on a room held in this page (no Firebase), so a whole race
// can be played in a browser. ?bots=N (default 3) ?humans=N (extra driver seats you switch between, default 0) ?track=usa|gb
// ?level=easy|medium|hard ?start=1 (skip the lobby) ?garage=quick&pool=regular|advanced|all ?me=<seat id>. Dev only; not linked from the app.
import { useCallback, useMemo, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { HeatBotLevel, HeatState } from '../types/heat'
import { addBot, buildHeatPlayer, buildInitialHeatState, setModules, setTrack, startRace } from '../utils/heat/heatLogic'
import { HeatGameScreen } from './HeatGameScreen'
import { HeatLobbyScreen } from './HeatLobbyScreen'

type GameHook = ReturnType<typeof useGame>

function initial(q: URLSearchParams): HeatState {
  let s = buildInitialHeatState(q.get('code') ?? 'LAB123', 'me', 'Eric')
  if (q.get('track') === 'gb') s = setTrack(s, 'gb') ?? s
  for (let i = 0; i < +(q.get('humans') ?? 0); i++) {
    const id = `h${i + 1}`
    s = { ...s, players: { ...s.players, [id]: buildHeatPlayer(id, `Driver ${i + 2}`, false, s.seatOrder.length) }, seatOrder: [...s.seatOrder, id] }
  }
  const level = (q.get('level') as HeatBotLevel) || 'medium'
  for (let i = 0; i < +(q.get('bots') ?? 3); i++) s = addBot(s, level) ?? s
  if (q.get('garage') === 'quick') s = setModules(s, { garage: 'quick', pool: (q.get('pool') as 'regular' | 'advanced' | 'all') || 'all' }) ?? s
  if (q.get('start') === '1') s = startRace(s) ?? s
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
