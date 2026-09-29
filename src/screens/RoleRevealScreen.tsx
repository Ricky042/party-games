import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ROLES } from '../data/roles'
import { startNight } from '../utils/gameLogic'
import { RoomSettingsSheet } from '../components/shared'
import {
  Screen, TopStrip, IconButton, ActionTray, PrimaryButton, SecondaryButton, WaitingTray, SecretCard, AlignmentChip, LampPool,
} from '../design/components'
import { useGameTheme } from '../design/theme'
import { C, T, CLOCKTOWER, typeFor } from '../design/tokens'

type GameHook = ReturnType<typeof useGame>

export function RoleRevealScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, amHost, isSoloMode, updateGame, leaveGame, closeRoom } = game
  const [showMenu, setShowMenu]   = useState(false)
  const [seen, setSeen]           = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [starting, setStarting]   = useState(false)
  const { lamp } = useGameTheme()

  if (!gameState || !myPlayer) return null

  // The Drunk sees the Townsfolk they think they are, so everything here uses displayRole.
  const role = ROLES[myPlayer.displayRole]
  const isEvil = role.alignment === 'evil'
  const players = Object.values(gameState.players)
  const allConfirmed = players.every(p => p.roleRevealed)
  const waitingOn = (gameState.seatOrder ?? players.map(p => p.id))
    .map(id => gameState.players[id]).filter(p => p && !p.roleRevealed).map(p => p.name)
  const typeLabel = role.type.charAt(0).toUpperCase() + role.type.slice(1)

  async function confirmRole() {
    if (!gameState || !myPlayer) return
    setConfirmed(true)
    // Only write this player's node — spreading gameState.players would cause last-write-wins
    // when multiple players confirm simultaneously, overwriting each other's confirmations.
    await updateGame({
      players: { [myPlayer.id]: { ...myPlayer, roleRevealed: true } }
    } as Parameters<typeof updateGame>[0])
  }

  async function confirmAll() {
    if (!gameState) return
    const updatedPlayers = Object.fromEntries(
      Object.entries(gameState.players).map(([id, p]) => [id, { ...p, roleRevealed: true }])
    )
    await updateGame({ players: updatedPlayers } as Parameters<typeof updateGame>[0])
  }

  async function startFirstNight() {
    if (!gameState) return
    setStarting(true)
    try {
      const updates = startNight(gameState)
      await updateGame(updates as Parameters<typeof updateGame>[0])
    } finally { setStarting(false) }
  }

  const done = confirmed || myPlayer.roleRevealed
  // 240 × 336 on Reveal, shrinking to fit short screens (min 190 wide).
  // (the "Your role" title above the card takes 48 px of the height)
  const cardWidth = Math.min(240, Math.max(190, Math.round((window.innerHeight - 378) * 5 / 7)))
  const ct = lamp.display === 'cinzel'

  return (
    <Screen fixedHeight>
      <TopStrip phase="Your role" right={<IconButton icon="sliders" label="Settings" onClick={() => setShowMenu(true)} />} />

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '12px 16px 24px', position: 'relative' }}>
        <h1 style={{ ...typeFor(lamp).title, color: ct ? CLOCKTOWER.brass : C.chalk, margin: '0 0 8px', position: 'relative' }}>Your role</h1>
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
        <LampPool width={Math.min(window.innerWidth, 480) - 24} height={Math.round(cardWidth * 1.4 * 1.2)} />
        <SecretCard
          kind="Your role"
          value={role.name}
          detail={<><span style={{ fontWeight: 560 }}>{typeLabel}.</span> {role.ability}</>}
          chip={<AlignmentChip alignment={isEvil ? 'evil' : 'good'} />}
          width={cardWidth}
          deal hint holdRing hintNoun="role" hintExtra="Tilt your phone away from your neighbours."
          onFirstSeen={() => setSeen(true)}
        />
        </div>
      </div>

      <ActionTray safeBottom>
        {!done && (
          <>
            <PrimaryButton label="I’ve seen my role" onClick={confirmRole} disabled={!seen} />
            {!seen && <div style={{ ...T.small, color: C.smoke, textAlign: 'center', marginTop: -2 }}>Unlocks after you’ve looked once.</div>}
          </>
        )}
        {done && !allConfirmed && <WaitingTray names={waitingOn} />}
        {amHost && allConfirmed && (
          <PrimaryButton label={starting ? 'Starting…' : 'Start first night'} onClick={startFirstNight} disabled={starting} />
        )}
        {!amHost && allConfirmed && (
          <WaitingTray names={[]} label="Everyone’s ready. Waiting for the host to start the night." />
        )}
        {isSoloMode && !allConfirmed && (
          <SecondaryButton compact label="Confirm every role (solo test)" onClick={confirmAll} />
        )}
      </ActionTray>

      {showMenu && (
        <RoomSettingsSheet amHost={amHost} onLeave={leaveGame} onCloseRoom={closeRoom} onClose={() => setShowMenu(false)} />
      )}
    </Screen>
  )
}
