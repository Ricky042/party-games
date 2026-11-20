import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { RulesPanel } from '../components/duel/Views'
import { NileLobby } from '../components/duel/nile/screens'
import { ListedChip } from '../components/openRooms/Listing'
import { duelPatch, shortName, startDuel } from '../utils/duelLogic'

type GameHook = ReturnType<typeof useGame>

/**
 * 7 Wonders Duel's lobby (HANDOFF_SEVENWONDERS.md §4 L1–L4, §9 step 4): two cities on one horizon, the room code in
 * the dawn sky. The host starts the draft once the other player has joined.
 */
export function DuelLobbyScreen({ game }: { game: GameHook }) {
  const { duelGameState: gs, duelAmHost, myPlayerId, updateRoomPaths, leaveGame, closeRoom } = game
  const [rules, setRules] = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [error, setError] = useState<string | undefined>()
  if (!gs) return null
  const seats = gs.seatOrder.filter(id => gs.players[id])
  const host = gs.players[gs.hostId] ?? gs.players[seats[0]]
  const guest = seats.map(id => gs.players[id]).find(p => p.id !== host?.id)
  const other = myPlayerId === host?.id ? guest : host

  async function start() {
    if (!gs) return
    const next = startDuel(gs, Math.random)
    if (!next) { setError('Both players need to be here to start.'); return }
    setError(undefined)
    try { await updateRoomPaths(duelPatch(gs, next)) } catch { setError('Couldn’t start the game. Check your connection and try again.') }
  }

  return (
    <>
      <NileLobby
        code={gs.roomCode} host={shortName(host?.name ?? '')} guest={guest && shortName(guest.name)} isHost={duelAmHost}
        away={other?.connected === false} error={error}
        extra={<div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0 0' }}><ListedChip skin={{ font: 'system-ui, sans-serif', surface: 'rgba(36,16,46,.74)', under: '#2a1636', ink: '#fbeed8' }} /></div>}
        onStart={start} onRules={() => setRules(true)} onLeave={() => setConfirming(duelAmHost ? 'close' : 'leave')}
      />
      {rules && <RulesPanel onClose={() => setRules(false)} />}
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </>
  )
}
