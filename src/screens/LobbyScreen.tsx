import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { initializeGame } from '../utils/gameLogic'
import { ConfirmRoomExit } from '../components/shared'
import {
  LobbyLayout, TokenGrid, SelectRow, SettingNote, Sheet, Field, PrimaryButton, openSeatCount,
} from '../design/components'
import { C, T } from '../design/tokens'
import { NAME_RULE } from '../design/copy'
import { BotcScript } from '../types/game'
import { storeName, validateName } from '../utils/roomCode'
import { getSetup } from '../data/setup'

type GameHook = ReturnType<typeof useGame>

const SCRIPT_OPTIONS: { value: BotcScript; label: string }[] = [
  { value: 'troubleBrewing', label: 'Trouble Brewing' },
  { value: 'badMoonRising',  label: 'Bad Moon Rising' },
]

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function LobbyScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, amHost, roomCode, isSoloMode, setGame, updateGame, leaveGame, closeRoom } = game
  const [starting, setStarting]     = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [err, setErr]               = useState('')
  const [selectedScript, setSelectedScript] = useState<BotcScript>(gameState?.script ?? 'troubleBrewing')
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput]     = useState('')
  const [nameErr, setNameErr]         = useState('')

  if (!gameState) return null

  // Prey is its own entry point (Home → More games → Prey) and can't be switched to or from here.
  const isPrey = selectedScript === 'prey'

  const players    = gameState.players
  const seatOrder  = gameState.seatOrder ?? []
  const connected  = seatOrder.filter(id => players[id]?.connected !== false)
  const count      = connected.length
  const minPlayers = isSoloMode ? 1 : 5
  const maxPlayers = 15
  const canStart   = amHost && count >= minPlayers && count <= maxPlayers
  const host       = Object.values(players).find(p => p.isHost)

  const seated = seatOrder.filter(id => players[id])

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

  async function handleLeave() { setConfirming(null); await leaveGame() }
  async function handleClose() { setConfirming(null); await closeRoom() }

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

  const setup = count >= 5 && count <= 15 ? getSetup(count) : null

  const settings = (
    <>
      {amHost && !isPrey && (
        <SelectRow label="Script" value={selectedScript} options={SCRIPT_OPTIONS} onChange={setSelectedScript} />
      )}
      {setup ? (
        <SettingNote
          label={`Roles for ${count} players`}
          detail={`${plural(setup.townsfolk, 'Townsfolk', 'Townsfolk')}, ${plural(setup.outsiders, 'Outsider', 'Outsiders')}, ${plural(setup.minions, 'Minion', 'Minions')}, 1 Demon`}
        />
      ) : (
        <SettingNote label="Roles" detail={`Roles are dealt once there are ${minPlayers} to ${maxPlayers} players.`} />
      )}
      {amHost && <p style={{ ...T.small, color: C.smoke, margin: '2px 0 0' }}>Drag a player to change where they sit. Tap yourself to change your name.</p>}
      {!amHost && <p style={{ ...T.small, color: C.smoke, margin: '2px 0 0' }}>Tap yourself to change your name.</p>}
    </>
  )

  return (
    <>
      <LobbyLayout
        code={roomCode}
        joined={count}
        rangeText={`${minPlayers === 1 ? 5 : minPlayers} to ${maxPlayers} players`}
        isHost={amHost}
        hostName={host?.name}
        onExit={() => setConfirming(amHost ? 'close' : 'leave')}
        seats={
          <TokenGrid
            seats={seated.map(id => ({
              id, name: players[id].name, you: id === myPlayer?.id, away: players[id].connected === false,
            }))}
            openSeats={openSeatCount(count, minPlayers === 1 ? 5 : minPlayers, maxPlayers)}
            onReorder={amHost ? reorder : undefined}
            onTap={id => { if (id === myPlayer?.id) startEditName() }}
          />
        }
        settings={settings}
        start={{
          label: starting ? 'Starting…' : count < minPlayers ? `Need ${minPlayers - count} more ${minPlayers - count === 1 ? 'player' : 'players'}` : 'Start game',
          onClick: handleStart,
          disabled: !canStart || starting,
        }}
        error={err || null}
      />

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
