import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { startRound } from '../utils/skullLogic'
import { ConfirmRoomExit } from '../components/shared'
import { LobbyLayout, SecondaryButton, Sheet, PubScene, openSeatCount } from '../design/components'
import { C, T } from '../design/tokens'

type GameHook = ReturnType<typeof useGame>

const MIN_PLAYERS = 2
const MAX_PLAYERS = 6

export function SkullRulesSheet({ onClose }: { onClose: () => void }) {
  const p = { ...T.body, color: C.chalk, margin: 0 }
  return (
    <Sheet title="How to play" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8 }}>
        <p style={p}>Everyone starts with 3 roses and 1 skull.</p>
        <p style={p}>On your turn, place a coaster face down, or start a bid: how many coasters you’ll flip without hitting a skull.</p>
        <p style={p}>The highest bidder flips their own stack first, then anyone’s.</p>
        <p style={p}>Hit a skull and you lose a coaster. Succeed and you earn a token. Two tokens wins.</p>
      </div>
    </Sheet>
  )
}

export function SkullLobbyScreen({ game }: { game: GameHook }) {
  const { skullGameState, skullAmHost, myPlayerId, updateRoom, leaveGame, closeRoom } = game
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [showRules, setShowRules] = useState(false)

  if (!skullGameState) return null
  const { players, seatOrder, roomCode } = skullGameState
  const ordered = seatOrder.filter(id => players[id])
  const host = Object.values(players).find(p => p.isHost)
  const need = MIN_PLAYERS - ordered.length

  async function handleStart() {
    if (!skullGameState) return
    const order = skullGameState.seatOrder
    const randomStarter = order[Math.floor(Math.random() * order.length)]
    const roundState = startRound(skullGameState, randomStarter)
    await updateRoom(roundState as Record<string, unknown>)
  }

  return (
    <>
      <LobbyLayout
        code={roomCode}
        joined={ordered.length}
        rangeText={`${MIN_PLAYERS} to ${MAX_PLAYERS} players`}
        isHost={skullAmHost}
        scene={
          <PubScene code={roomCode} rangeText={`${MIN_PLAYERS} to ${MAX_PLAYERS} players`} joined={ordered.length}
            note={skullAmHost ? 'You’re the host.' : undefined}
            seats={ordered.map(id => ({ id, name: players[id].name, you: id === myPlayerId, away: players[id].connected === false }))}
            open={openSeatCount(ordered.length, MIN_PLAYERS, MAX_PLAYERS)} />
        }
        hostName={host?.name}
        onExit={() => setConfirming(skullAmHost ? 'close' : 'leave')}
        strip={<SecondaryButton compact icon="book" label="How to play" onClick={() => setShowRules(true)} />}
        start={{
          label: need > 0 ? `Need ${need} more ${need === 1 ? 'player' : 'players'}` : 'Start game',
          onClick: handleStart,
          disabled: need > 0,
        }}
      />
      {showRules && <SkullRulesSheet onClose={() => setShowRules(false)} />}
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </>
  )
}
