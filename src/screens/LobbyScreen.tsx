import { useEffect, useState } from 'react'
import { clearRoleGuesses } from '../utils/roleGuesses'
import type { useGame } from '../hooks/useGame'
import { initializeGame } from '../utils/gameLogic'
import { ConfirmRoomExit } from '../components/shared'
import {
  LobbyLayout, TokenGrid, SelectRow, SettingNote, Sheet, Field, PrimaryButton, openSeatCount,
} from '../design/components'
import { C, T, CLOCKTOWER, chalkA } from '../design/tokens'
import { useGameTheme } from '../design/theme'
import { NAME_RULE } from '../design/copy'
import { BotcScript } from '../types/game'
import { storeName, validateName } from '../utils/roomCode'
import { getSetup } from '../data/setup'

type GameHook = ReturnType<typeof useGame>

const SCRIPT_OPTIONS: { value: BotcScript; label: string }[] = [
  { value: 'troubleBrewing', label: 'Trouble Brewing' },
  { value: 'badMoonRising',  label: 'Bad Moon Rising' },
]

type CountType = 'townsfolk' | 'outsider' | 'minion' | 'demon'
// The role-type frames (A's plain icons, 32 grid): the shape carries the type, the colour the alignment
const COUNT_FRAME: Record<CountType, string> = {
  townsfolk: 'M16 3a13 13 0 1 1 0 26a13 13 0 1 1 0-26z',
  outsider: 'M20.3 3.7A13 13 0 1 0 28.3 11.7',
  minion: 'M4.5 4h23v13.5L16 29.5 4.5 17.5z',
  demon: 'M16 30.5L4 20V5l5.3 4L16 4.5 22.7 9 28 5v15z',
}

/** S04: four boxes, one per character type: its frame icon, the count and the type. */
function RoleCounts({ counts }: { counts: { type: CountType; n: number; one: string; many: string }[] }) {
  const { lamp } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, marginTop: 4 }}>
      {counts.map(c => {
        const evil = c.type === 'minion' || c.type === 'demon'
        return (
          <div key={c.type} style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '10px 0', borderRadius: 10,
            background: ct ? CLOCKTOWER.raised : lamp.raised, boxShadow: `inset 0 0 0 1px ${ct ? CLOCKTOWER.brassHair : chalkA(0.1)}`,
          }}>
            <svg width={22} height={22} viewBox="0 0 32 32" fill="none" stroke={evil ? C.evil : C.good} strokeWidth={2.4}
              strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={COUNT_FRAME[c.type]} />
            </svg>
            <span style={{ ...T.tally, color: C.chalk }}>{c.n}</span>
            <span style={{ ...T.small, fontSize: 12, lineHeight: '16px', color: C.smoke }}>{c.n === 1 ? c.one : c.many}</span>
          </div>
        )
      })}
    </div>
  )
}

export function LobbyScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, amHost, roomCode, isSoloMode, setGame, updateGame, leaveGame, closeRoom } = game
  const [starting, setStarting]     = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [err, setErr]               = useState('')
  const [selectedScript, setSelectedScript] = useState<BotcScript>(gameState?.script ?? 'troubleBrewing')
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput]     = useState('')
  const [nameErr, setNameErr]         = useState('')

  // A new game starts from the lobby: forget the last game's private role guesses
  useEffect(() => { if (roomCode) clearRoleGuesses(roomCode) }, [roomCode])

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
        <>
          <RoleCounts counts={[
            { type: 'townsfolk', n: setup.townsfolk, one: 'Townsfolk', many: 'Townsfolk' },
            { type: 'outsider', n: setup.outsiders, one: 'Outsider', many: 'Outsiders' },
            { type: 'minion', n: setup.minions, one: 'Minion', many: 'Minions' },
            { type: 'demon', n: 1, one: 'Demon', many: 'Demons' },
          ]} />
          <p style={{ ...T.small, color: C.smoke, margin: '2px 0 0' }}>Counts follow the number of players.</p>
        </>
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
