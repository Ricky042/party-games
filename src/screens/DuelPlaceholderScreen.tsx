import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { Screen, SecondaryButton } from '../design/components'
import { C, T, chalkA } from '../design/tokens'

type GameHook = ReturnType<typeof useGame>

/**
 * 7 Wonders Duel, step 2 (HANDOFF_SEVENWONDERS.md §9): a stand-in so a room can be created and joined before the
 * game's own screens exist. The lobby (step 4) replaces it.
 */
export function DuelPlaceholderScreen({ game }: { game: GameHook }) {
  const { duelGameState: gs, duelAmHost, myPlayerId, leaveGame, closeRoom } = game
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  if (!gs) return null
  const seats = gs.seatOrder.filter(id => gs.players[id])
  return (
    <Screen contentStyle={{ padding: 16, gap: 16, justifyContent: 'center' }}>
      <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>7 Wonders Duel</h1>
      <p style={{ ...T.body, color: C.smoke, margin: 0 }}>Being built. The Wonder draft and the game arrive in the next steps.</p>
      <div>
        <div style={{ ...T.label, color: C.smoke }}>Room code</div>
        <div style={{ ...T.tally, fontSize: 32, lineHeight: '40px', letterSpacing: '0.12em', color: C.chalk }}>{gs.roomCode}</div>
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {seats.map(id => {
          const p = gs.players[id]
          return (
            <li key={id} style={{ ...T.lead, color: C.chalk, opacity: p.connected === false ? 0.45 : 1 }}>
              {p.name}{id === myPlayerId ? ' (you)' : ''}{p.isHost ? ' · host' : ''}{p.connected === false ? ' · away' : ''}
            </li>
          )
        })}
        {seats.length < 2 && <li style={{ ...T.lead, color: chalkA(0.5) }}>Waiting for a second player</li>}
      </ul>
      <SecondaryButton label={duelAmHost ? 'Close room' : 'Leave room'} onClick={() => setConfirming(duelAmHost ? 'close' : 'leave')} />
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </Screen>
  )
}
