import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { startTRBGame, TRB_MIN_PLAYERS } from '../utils/twoRoomsLogic'
import { ConfirmRoomExit } from '../components/shared'
import { LobbyLayout, TokenGrid, SecondaryButton, Sheet, DoorsScene, openSeatCount } from '../design/components'
import { C, T } from '../design/tokens'

type GameHook = ReturnType<typeof useGame>

function RulesSheet({ onClose }: { onClose: () => void }) {
  const p = { ...T.body, color: C.chalk, margin: 0 }
  return (
    <Sheet title="How to play" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8 }}>
        <p style={p}>You need two separate rooms. Everyone gets a secret room, team and role on their phone.</p>
        <p style={p}>Each room elects its own leader out loud. At the end of each timed round, the leaders swap some players between rooms as hostages.</p>
        <p style={p}>There are 3 rounds, each shorter than the last. When time’s up, if the President and the Bomber are in the same room, the Red team wins. Otherwise the Blue team wins.</p>
        <p style={{ ...T.small, color: C.smoke, margin: 0 }}>The app deals roles, splits the rooms and runs the clock. Everything else happens at the table.</p>
      </div>
    </Sheet>
  )
}

export function TwoRoomsLobbyScreen({ game }: { game: GameHook }) {
  const { trbGameState, trbAmHost, myPlayerId, updateRoom, leaveGame, closeRoom } = game
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [showRules, setShowRules] = useState(false)

  if (!trbGameState) return null
  const { players, seatOrder, roomCode } = trbGameState
  const ordered = seatOrder.filter(id => players[id])
  const canStart = ordered.length >= TRB_MIN_PLAYERS
  const host = Object.values(players).find(p => p.isHost)
  const need = TRB_MIN_PLAYERS - ordered.length

  const grid = (
    <TokenGrid
      seats={ordered.map(id => ({ id, name: players[id].name, you: id === myPlayerId, away: players[id].connected === false }))}
      openSeats={openSeatCount(ordered.length, TRB_MIN_PLAYERS, 30)}
      padding="10px 8px 0"
    />
  )

  async function handleStart() {
    if (!trbGameState) return
    await updateRoom(startTRBGame(trbGameState) as Record<string, unknown>)
  }

  return (
    <>
      <LobbyLayout
        code={roomCode}
        joined={ordered.length}
        rangeText={`${TRB_MIN_PLAYERS} or more players`}
        isHost={trbAmHost}
        hostName={host?.name}
        onExit={() => setConfirming(trbAmHost ? 'close' : 'leave')}
        scene={
          <DoorsScene code={roomCode} rangeText={`${TRB_MIN_PLAYERS} or more players`} joined={ordered.length} note={trbAmHost ? 'You’re the host.' : undefined}>
            {grid}
          </DoorsScene>
        }
        strip={<SecondaryButton compact icon="book" label="How to play" onClick={() => setShowRules(true)} />}
        start={{
          label: canStart ? 'Start game' : `Need ${need} more ${need === 1 ? 'player' : 'players'}`,
          onClick: handleStart,
          disabled: !canStart,
        }}
      />
      {showRules && <RulesSheet onClose={() => setShowRules(false)} />}
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </>
  )
}
