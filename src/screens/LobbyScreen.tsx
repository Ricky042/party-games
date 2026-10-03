import { useEffect, useState } from 'react'
import { clearRoleGuesses } from '../utils/roleGuesses'
import type { useGame } from '../hooks/useGame'
import { initializeGame } from '../utils/gameLogic'
import { ConfirmRoomExit } from '../components/shared'
import { Sheet, Field, PrimaryButton } from '../design/components'
import { NAME_RULE } from '../design/copy'
import type { BotcScript, GameState } from '../types/game'
import { storeName, validateName } from '../utils/roomCode'
import { SeanceLobby, DeckSheet } from '../components/botc/Seance'
import { markLobbyShowing } from '../components/botc/SeatRing'
import type { SquareSeat } from '../components/botc/SeatRing'
import { roleCounts, LOBBY_MIN as MIN_PLAYERS, LOBBY_MAX as MAX_PLAYERS } from '../components/botc/lobbyCircleLayout'

type GameHook = ReturnType<typeof useGame>

export { MIN_PLAYERS, MAX_PLAYERS }

/** Everything the séance needs from the game state (the lobby, and the Start that opens the reveal). */
export function seanceFor(gs: GameState, myId: string | undefined, isSoloMode = false) {
  const players = gs.players
  const seatOrder = gs.seatOrder ?? []
  const seated = seatOrder.filter(id => players[id])
  const connected = seatOrder.filter(id => players[id]?.connected !== false)
  const count = connected.length
  const seats: SquareSeat[] = seated.map(id => ({ id, name: players[id].name, you: id === myId, away: players[id].connected === false }))
  const minPlayers = isSoloMode ? 1 : MIN_PLAYERS
  return {
    seated, connected, count, seats, minPlayers,
    // Only the players at the table: no empty chairs. A new arrival is slotted in and the circle turns to make room.
    openSeats: 0,
    counts: roleCounts(count),
    pendingNote: `Roles are dealt once there are ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`,
    rangeText: `${MIN_PLAYERS} to ${MAX_PLAYERS} players`,
  }
}

export function LobbyScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, amHost, roomCode, isSoloMode, setGame, updateGame, leaveGame, closeRoom } = game
  const [starting, setStarting]     = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [err, setErr]               = useState('')
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput]     = useState('')
  const [nameErr, setNameErr]         = useState('')
  const [pickingScript, setPickingScript] = useState(false)

  // The reveal plays the toll only when it follows this screen
  useEffect(() => { markLobbyShowing(true) }, [])

  // A new game starts from the lobby: forget the last game's private role guesses
  useEffect(() => { if (roomCode) clearRoleGuesses(roomCode) }, [roomCode])

  if (!gameState) return null

  // The script lives in the game, so every phone sees the host's pick (the deck, the moonlight) as it happens
  const selectedScript: BotcScript = gameState.script ?? 'troubleBrewing'
  function pickScript(script: BotcScript) {
    if (script !== selectedScript) updateGame({ script }).catch(e => setErr((e as Error).message))
  }

  // Prey is its own entry point (Home → More games → Prey) and can't be switched to or from here.
  const isPrey = selectedScript === 'prey'

  const sq         = seanceFor(gameState, myPlayer?.id, isSoloMode)
  const { seated, connected, count, minPlayers } = sq
  const maxPlayers = MAX_PLAYERS
  const players    = gameState.players
  const seatOrder  = gameState.seatOrder ?? []
  const canStart   = amHost && count >= minPlayers && count <= maxPlayers
  const host       = Object.values(players).find(p => p.isHost)

  // `from`/`to` index the seats shown; map them back to positions in the full seatOrder.
  function reorder(from: number, to: number) {
    const fromIdx = seatOrder.indexOf(seated[from])
    const toIdx   = seatOrder.indexOf(seated[to])
    const next = [...seatOrder]
    const [item] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, item)
    updateGame({ seatOrder: next })
  }

  async function handleStart() {
    if (!gameState || !canStart) return
    setStarting(true)
    try {
      const playerList = connected.map(id => {
        const p = players[id]
        return { id: p.id, name: p.name, isHost: p.isHost }
      })
      const newState = initializeGame(gameState.roomCode, playerList, selectedScript)
      await setGame(newState)
    } catch (e) {
      setErr((e as Error).message)
    } finally { setStarting(false) }
  }

  async function handleLeave() { setConfirming(null); markLobbyShowing(false); await leaveGame() }
  async function handleClose() { setConfirming(null); markLobbyShowing(false); await closeRoom() }

  function startEditName() {
    setNameInput(myPlayer?.name ?? '')
    setNameErr('')
    setEditingName(true)
  }

  async function handleSaveName() {
    if (!myPlayer) return
    const existingNames = Object.values(players).filter(p => p.id !== myPlayer.id).map(p => p.name)
    const error = validateName(nameInput, existingNames, roomCode, myPlayer.name)
    if (error) {
      setNameErr(error.startsWith('Name can only') ? NAME_RULE : error.includes('taken') ? 'Someone here already has that name.' : error)
      return
    }
    const clean = nameInput.trim().replace(/\s+/g, ' ')
    storeName(clean)
    await updateGame({ players: { ...players, [myPlayer.id]: { ...myPlayer, name: clean } } })
    setEditingName(false)
    setNameErr('')
  }

  return (
    <>
      <SeanceLobby
        code={roomCode}
        seats={sq.seats}
        openSeats={sq.openSeats}
        joined={count}
        rangeText={sq.rangeText}
        isHost={amHost}
        hostName={host?.name}
        onExit={() => setConfirming(amHost ? 'close' : 'leave')}
        onReorder={amHost ? reorder : undefined}
        onTap={id => { if (id === myPlayer?.id) startEditName() }}
        script={selectedScript}
        onScript={amHost && !isPrey ? () => setPickingScript(true) : undefined}
        counts={sq.counts}
        pendingNote={sq.pendingNote}
        hint={amHost ? 'Drag a player to change their seat.' : 'Tap yourself to change your name.'}
        start={{
          label: starting ? 'Starting…' : count < minPlayers ? `Need ${minPlayers - count} more ${minPlayers - count === 1 ? 'player' : 'players'}` : 'Start game',
          onClick: handleStart,
          disabled: !canStart || starting,
        }}
        error={err || null}
      />

      {pickingScript && (
        <DeckSheet value={selectedScript} onChange={pickScript} onClose={() => setPickingScript(false)} />
      )}

      {editingName && (
        <Sheet title="Your name" onClose={() => setEditingName(false)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 8 }}>
            <Field
              label="Your name" value={nameInput} maxLength={20} autoFocus autoComplete="nickname"
              onChange={v => { setNameInput(v); setNameErr('') }}
              onKeyDown={e => { if (e.key === 'Enter') handleSaveName() }}
              helper="Everyone will see this." error={nameErr || null}
            />
            <PrimaryButton label="Save name" onClick={handleSaveName} />
          </div>
        </Sheet>
      )}

      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)} onConfirm={confirming === 'leave' ? handleLeave : handleClose} />
      )}
    </>
  )
}
