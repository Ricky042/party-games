// The Crucible lab at /#/crucible-lab (?s=<scenario> picks one): the real screens on a local table built from real play
// (crucibleLabScenarios.ts). You sit as Ada ('h'); with "Bots play" on, this page runs the host's steps so the bots take
// their picks and turns. Nothing reaches Firebase.
import { useMemo, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { CrState } from '../types/crucible'
import { applyCrMove } from '../utils/crucible/crucibleLogic'
import type { CrMove } from '../utils/crucible/crucibleLogic'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { CrLobbyScreen } from './CrLobbyScreen'
import { CrGameScreen } from './CrGameScreen'
import { CR_SCENARIOS, crScenario } from './crucibleLabScenarios'

type GameHook = ReturnType<typeof useGame>

function hashScenario(): string | null {
  const q = window.location.hash.split('?')[1] ?? ''
  return new URLSearchParams(q).get('s')
}

export default function CrucibleLab() {
  const [id, setId] = useState(() => crScenario(hashScenario()).id)
  const scenario = crScenario(id)
  const [round, setRound] = useState(0)
  const [st, setSt] = useState<CrState>(() => scenario.build())
  const ref = useRef(st)
  ref.current = st
  const [bots, setBots] = useState(false)
  const [open, setOpen] = useState(false)

  function pick(next: string) {
    const s = crScenario(next)
    setId(s.id)
    const built = s.build()
    ref.current = built
    setSt(built)
    setRound(r => r + 1)
    window.history.replaceState(null, '', `#/crucible-lab?s=${s.id}`)
  }

  const game = useMemo(() => {
    const crUpdate = async (fn: (s: CrState) => CrState | null) => {
      const next = fn(ref.current)
      if (!next) return false
      ref.current = next
      setSt(next)
      return true
    }
    return {
      crucibleGameState: st, myPlayerId: 'h', crucibleAmHost: bots, isSoloMode: false,
      crucibleMyPlayer: st.players.h ?? null,
      crUpdate, crMove: (m: CrMove) => crUpdate(s => applyCrMove(s, m)),
      leaveGame: async () => {}, closeRoom: async () => {},
    } as unknown as GameHook
  }, [st, bots])

  return (
    <GameThemeProvider flavor={getGame('crucible') ?? null}>
      {st.phase === 'lobby'
        ? <CrLobbyScreen game={game} />
        : <CrGameScreen key={round} game={game} lab={scenario.open} />}
      <div style={{ position: 'fixed', zIndex: 200, left: 0, top: 0, fontFamily: 'system-ui, sans-serif', fontSize: 12 }}>
        {open ? (
          <div style={{ width: 210, padding: 8, borderRadius: 10, background: 'rgba(8,9,18,.94)', color: '#eee', boxShadow: '0 0 0 1px #555', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <b>Crucible lab</b>
            <select data-sfx-ignore="" value={id} onChange={e => pick(e.target.value)}>
              {CR_SCENARIOS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input type="checkbox" checked={bots} onChange={e => setBots(e.target.checked)} /> Bots play (run the host steps)
            </label>
            <button type="button" onClick={() => pick(id)} style={{ padding: 4, borderRadius: 6, background: '#333' }}>Reset this scenario</button>
            <button type="button" onClick={() => setOpen(false)} style={{ padding: 4, borderRadius: 6, background: '#222' }}>Hide</button>
          </div>
        ) : (
          <button type="button" onClick={() => setOpen(true)} aria-label="Open the lab panel"
            style={{ width: 22, height: 22, borderRadius: '0 0 11px 0', fontSize: 12, background: 'rgba(8,9,18,.8)', color: '#dcb878', boxShadow: '0 0 0 1px #555' }}>⚗</button>
        )}
      </div>
    </GameThemeProvider>
  )
}
