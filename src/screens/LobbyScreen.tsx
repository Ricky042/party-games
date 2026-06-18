import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { initializeGame } from '../utils/gameLogic'

type GameHook = ReturnType<typeof useGame>

export function LobbyScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, amHost, roomCode, isSoloMode, setGame, leaveGame, closeRoom } = game
  const [starting, setStarting]   = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [err, setErr] = useState('')

  if (!gameState) return null

  const players    = Object.values(gameState.players)
  const connected  = players.filter(p => p.connected !== false)
  const count      = connected.length
  const minPlayers = isSoloMode ? 1 : 5
  const maxPlayers = 15
  const canStart   = amHost && count >= minPlayers && count <= maxPlayers

  async function handleStart() {
    if (!gameState || !canStart) return
    setStarting(true)
    try {
      // Only use connected players
      const playerList = connected.map(p => ({ id: p.id, name: p.name, isHost: p.isHost }))
      const newState = initializeGame(gameState.roomCode, playerList)
      await setGame(newState)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setStarting(false)
    }
  }

  async function handleLeave() {
    setConfirming(null)
    await leaveGame()
  }

  async function handleClose() {
    setConfirming(null)
    await closeRoom()
  }

  return (
    <div className="screen items-center px-4 py-8 gap-6 animate-fade-in">
      <div className="stars" />

      {/* Room code */}
      <div className="text-center z-10">
        <p className="text-muted text-sm mb-1">Room Code</p>
        <div className="text-gold font-gothic text-5xl font-bold tracking-widest"
             style={{ textShadow: '0 0 20px #c9a84c55' }}>
          {roomCode}
        </div>
        <p className="text-muted/60 text-xs mt-1">Share this with your friends</p>
      </div>

      {/* Player list */}
      <div className="w-full max-w-sm z-10">
        <div className="flex justify-between items-center mb-3">
          <p className="text-parchment/70 text-sm">Players ({count}/{maxPlayers})</p>
          {count < minPlayers && (
            <p className="text-muted text-xs">Need at least {minPlayers}</p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          {players.map(p => {
            const isOffline = p.connected === false
            return (
              <div key={p.id} className={`card flex items-center gap-3 ${isOffline ? 'opacity-40' : ''}`}>
                <div className="w-8 h-8 rounded-full bg-gold/20 border border-gold/40 flex items-center justify-center text-gold font-bold text-sm">
                  {p.name[0].toUpperCase()}
                </div>
                <span className="text-parchment flex-1">{p.name}</span>
                {p.isHost && <span className="text-gold text-xs">Host</span>}
                {p.id === myPlayer?.id && <span className="text-muted text-xs">(you)</span>}
                {isOffline && <span className="text-muted text-xs">offline</span>}
              </div>
            )
          })}
        </div>
      </div>

      {/* Non-host waiting */}
      {!amHost && (
        <p className="text-muted text-sm z-10 text-center">
          Waiting for the host to start the game…
        </p>
      )}

      {/* Host controls */}
      {amHost && (
        <div className="w-full max-w-sm z-10 flex flex-col gap-3">
          {err && <p className="text-blood-light text-sm text-center">{err}</p>}
          {count < minPlayers && (
            <p className="text-muted text-sm text-center">
              Waiting for {minPlayers - count} more player{minPlayers - count > 1 ? 's' : ''}…
            </p>
          )}
          <button
            className="btn-primary py-4 text-lg"
            onClick={handleStart}
            disabled={!canStart || starting}
          >
            {starting ? 'Assigning roles…' : `⚔️ Start Game (${count} players)`}
          </button>
        </div>
      )}

      <p className="text-muted/40 text-xs z-10 text-center px-4">
        Everyone should join before you start. Roles are assigned automatically.
      </p>

      {/* Leave / Close actions */}
      <div className="w-full max-w-sm z-10 flex flex-col gap-2 mt-2">
        {!amHost && (
          <button className="btn-secondary py-2 text-sm" onClick={() => setConfirming('leave')}>
            ← Leave Room
          </button>
        )}
        {amHost && (
          <button className="btn-danger py-2 text-sm" onClick={() => setConfirming('close')}>
            ✕ Close Room
          </button>
        )}
      </div>

      {/* Confirmation modal */}
      {confirming && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center px-6"
             onClick={() => setConfirming(null)}>
          <div className="card w-full max-w-xs text-center flex flex-col gap-4"
               onClick={e => e.stopPropagation()}>
            <p className="text-parchment font-bold">
              {confirming === 'leave' ? 'Leave the room?' : 'Close the room for everyone?'}
            </p>
            <p className="text-muted text-sm">
              {confirming === 'leave'
                ? 'You can rejoin later with the room code.'
                : 'All players will be returned to the main menu.'}
            </p>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1 py-2 text-sm" onClick={() => setConfirming(null)}>Cancel</button>
              <button
                className={confirming === 'leave' ? 'btn-secondary flex-1 py-2 text-sm' : 'btn-danger flex-1 py-2 text-sm'}
                onClick={confirming === 'leave' ? handleLeave : handleClose}
              >
                {confirming === 'leave' ? 'Leave' : 'Close Room'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
