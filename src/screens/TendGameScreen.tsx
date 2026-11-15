// Tend's play screen: a stand-in until the sheets are built. It shows the round and the seat's task picks so a started
// room is not a dead end, and lets anyone leave. (The farm and cargo sheet screens come next, docs/games/tend.md.)
import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { TendFrame } from '../components/tend/Lobby'
import { TEND, TEND_FONT } from '../components/tend/theme'
import { Icon } from '../design/icons'

type GameHook = ReturnType<typeof useGame>

export function TendGameScreen({ game }: { game: GameHook }) {
  const st = game.tendGameState
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  if (!st) return null
  const amHost = game.tendAmHost
  return (
    <TendFrame>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, textAlign: 'center' }}>
        <span style={{ color: TEND.mint }}><Icon name="tend" size={48} detail="full" /></span>
        <div style={{ fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 28 }}>Round {st.table?.round ?? 1} of 12</div>
        <p style={{ margin: 0, maxWidth: 300, fontSize: 15, lineHeight: 1.4, color: TEND.paperTextSoft }}>
          The farm and cargo sheets aren’t on screen yet. The table is dealt and saved; this room is ready for them.
        </p>
        <button type="button" onClick={() => setConfirming(amHost ? 'close' : 'leave')}
          style={{ appearance: 'none', minHeight: 48, padding: '0 22px', borderRadius: 12, cursor: 'pointer', background: 'transparent', color: TEND.paperText,
            border: `1.5px solid ${TEND.fieldEdge}`, fontFamily: TEND_FONT.ui, fontWeight: 700, fontSize: 15 }}>
          {amHost ? 'Close room' : 'Leave room'}
        </button>
      </div>
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? game.closeRoom() : game.leaveGame()) }} />
      )}
    </TendFrame>
  )
}
