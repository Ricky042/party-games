import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ROLES } from '../data/roles'
import { startNight } from '../utils/gameLogic'
import { RoomSettingsSheet } from '../components/shared'
import {
  Screen, TopStrip, IconButton, ActionTray, PrimaryButton, SecondaryButton, WaitingTray, SecretCard, AlignmentChip, LampPool, Medallion,
} from '../design/components'
import { useGameTheme } from '../design/theme'
import { C, T, CLOCKTOWER, typeFor } from '../design/tokens'
import { SeanceLobby, SeanceStart } from '../components/botc/Seance'
import { lobbyTollPending, markLobbyShowing } from '../components/botc/SeatRing'
import { seanceFor } from './LobbyScreen'
import { viewH, viewW } from '../design/simulate'

type GameHook = ReturnType<typeof useGame>

export function RoleRevealScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, amHost, isSoloMode, updateGame, leaveGame, closeRoom } = game
  const [showMenu, setShowMenu]   = useState(false)
  const [seen, setSeen]           = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [starting, setStarting]   = useState(false)
  const { lamp } = useGameTheme()
  const [held, setHeld] = useState(false)
  // Round 8: when the reveal follows the lobby, it opens with the séance over it, the candles being snuffed (#S6)
  const [toll, setToll] = useState(lobbyTollPending)
  useEffect(() => { markLobbyShowing(false) }, [])
  const endToll = useCallback(() => setToll(false), [])
  // The space between the title and the hint, measured, so the card and pool can fill it
  const areaRef = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = areaRef.current
    if (!el) return
    const measure = () => setArea({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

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
  const ct = lamp.display === 'cinzel'
  // The card is as big as the space allows less a touch (5:7, 32 px clear above and below, 40 px each side), max 320 wide;
  // the pool fills the space around it.
  const areaW = area.w || Math.min(viewW(), 480)
  const areaH = area.h || Math.max(360, viewH() - 330)
  const cardWidth = Math.max(180, Math.min(320, areaW - 80, Math.floor((areaH - 64) * 5 / 7)))
  const cardHeight = Math.round(cardWidth * 7 / 5)

  return (
    <Screen fixedHeight>
      <TopStrip phase="Your role" right={<IconButton icon="sliders" label="Settings" onClick={() => setShowMenu(true)} />} />

      {/* S05/S06: the title, then the card in the lamp pool, then the hold hint at the bottom */}
      <h1 style={{ ...typeFor(lamp).title, color: ct ? CLOCKTOWER.brass : C.chalk, margin: '13px 16px 0', flex: 'none' }}>Your role</h1>
      <div ref={areaRef} style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', isolation: 'isolate' }}>
        {/* the pool fills most of the space (24 px in from each side), behind the card */}
        <LampPool width={areaW - 48} height={Math.max(cardHeight + 40, areaH - 44)} style={{ zIndex: -1 }} />
        <div data-botc="reveal-card" style={{ position: 'relative' }} className={toll ? (gameState.script === 'prey' ? 'pg-after-start--prey' : 'pg-after-start') : undefined}>
          <SecretCard
            kind="Your role"
            value={role.name}
            medallion={<Medallion roleId={myPlayer.displayRole} size={76} surface="bone" />}
            faceLabel={typeLabel}
            detail={ct ? role.ability : <><span style={{ fontWeight: 560 }}>{typeLabel}.</span> {role.ability}</>}
            chip={<AlignmentChip alignment={isEvil ? 'evil' : 'good'} />}
            width={cardWidth}
            deal holdRing onHeldChange={setHeld}
            onFirstSeen={() => setSeen(true)}
          />
        </div>
      </div>
      <div aria-live="polite" style={{ flex: 'none', textAlign: 'center', padding: '10px 16px 12px' }}>
        <div style={{ ...T.lead, color: C.chalk }}>{held ? 'Holding' : 'Hold the card to see your role'}</div>
        <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>{held ? 'Let go to hide it.' : 'Let go and it turns back over. Tap to see it for 5 seconds.'}</div>
      </div>

      <ActionTray safeBottom>
        {!done && (
          <>
            <PrimaryButton label="I’ve seen my role" onClick={confirmRole} disabled={!seen} tut="role-ok" />
            {!seen && <div style={{ ...T.small, color: C.smoke, textAlign: 'center', marginTop: -2 }}>Unlocks after you’ve looked once.</div>}
          </>
        )}
        {done && !allConfirmed && <WaitingTray names={waitingOn} />}
        {amHost && allConfirmed && (
          <PrimaryButton label={starting ? 'Starting…' : 'Start first night'} onClick={startFirstNight} disabled={starting} tut="begin-night" />
        )}
        {!amHost && allConfirmed && (
          <WaitingTray names={[]} label="Everyone’s ready. Waiting for the host to start the night." />
        )}
        {isSoloMode && !allConfirmed && (
          <SecondaryButton compact label="Confirm every role (solo test)" onClick={confirmAll} />
        )}
      </ActionTray>

      {toll && (() => {
        const sq = seanceFor(gameState, myPlayer.id)
        return (
          <SeanceStart onDone={endToll}>
            {starting => <SeanceLobby still starting={starting} code={gameState.roomCode} seats={sq.seats} openSeats={0} joined={sq.count}
              rangeText={sq.rangeText} isHost={amHost} onExit={() => {}} script={gameState.script} counts={sq.counts}
              pendingNote={sq.pendingNote} hint="" />}
          </SeanceStart>
        )
      })()}

      {showMenu && (
        <RoomSettingsSheet amHost={amHost} onLeave={leaveGame} onCloseRoom={closeRoom} onClose={() => setShowMenu(false)} />
      )}
    </Screen>
  )
}
