// The frame both Heat screens sit in: a phone-filling box, the live context the shared components call (moves, menu,
// leaving, driving for an away driver) and the leave / close confirmation. docs/games/heat.md
import { useMemo, useState, type ReactNode } from 'react'
import type { useGame } from '../../hooks/useGame'
import type { HeatState } from '../../types/heat'
import { ConfirmRoomExit } from '../../components/shared'
import { botMoveFor } from '../../utils/heat/heatBot'
import { applyHeatMove } from '../../utils/heat/heatLogic'
import { Menu } from './Extras'
import { HeatLiveCtx, type HeatLive } from './live'

type GameHook = ReturnType<typeof useGame>

export function HeatShell({ game, st, children }: { game: GameHook; st: HeatState; children: ReactNode }) {
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [menu, setMenu] = useState(false)
  const closes = game.heatAmHost || game.isSoloMode
  const runsRoom = game.heatAmHost || game.isSoloMode
  const { heatMove } = game
  const live: HeatLive = useMemo(() => ({
    move: heatMove,
    runsRoom,
    amHost: game.heatAmHost,
    openMenu: () => setMenu(true),
    onLeave: () => setConfirming(closes ? 'close' : 'leave'),
    leaveLabel: closes ? 'Close the room' : 'Leave the race',
    driveFor: (pid: string) => { void heatMove((s) => { const m = botMoveFor(s, pid, 'medium'); return m ? applyHeatMove(s, m) : null }) },
  }), [heatMove, runsRoom, game.heatAmHost, closes])

  return (
    <HeatLiveCtx.Provider value={live}>
      <div style={{ position: 'relative', width: '100%', height: 'var(--pg-app-h)', overflow: 'hidden' }}>
        {children}
        {menu && <div style={{ position: 'absolute', inset: 0, zIndex: 30 }}><Menu state={st} me={game.myPlayerId} ui={{ onClose: () => setMenu(false) }} /></div>}
      </div>
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); setMenu(false); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />
      )}
    </HeatLiveCtx.Provider>
  )
}
