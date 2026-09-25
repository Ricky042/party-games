import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { canBeginSpyfallSetup, beginSpyfallSetup, MIN_PLAYERS, MAX_LOCATIONS } from '../utils/spyfallLogic'
import { SPYFALL_PRESET_LOCATIONS } from '../data/spyfallLocations'
import { SpyfallGameState, SpyfallLocationMode } from '../types/spyfall'
import { ConfirmRoomExit } from '../components/shared'
import { LobbyLayout, TokenGrid, Segmented, Stepper, SettingRow, openSeatCount } from '../design/components'
import { C, T, chalkA } from '../design/tokens'

type GameHook = ReturnType<typeof useGame>

const MAX_PLAYERS = 10
const MODE_OPTIONS: { value: SpyfallLocationMode; label: string }[] = [
  { value: 'custom', label: 'Build your own' },
  { value: 'preset', label: 'Built-in' },
]

export function SpyfallLobbyScreen({ game }: { game: GameHook }) {
  const { spyfallGameState, spyfallAmHost, myPlayerId, updateRoom, leaveGame, closeRoom } = game
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)

  if (!spyfallGameState) return null
  const gs: SpyfallGameState = spyfallGameState
  const { players, seatOrder, roomCode } = gs
  const ordered = seatOrder.filter(id => players[id])
  const hasScores = ordered.some(id => (players[id].score ?? 0) > 0)
  const host = Object.values(players).find(p => p.isHost)
  const minutes = Math.round(gs.discussionSeconds / 60)
  const need = MIN_PLAYERS - ordered.length

  async function handleStart() {
    await updateRoom(beginSpyfallSetup(gs) as Record<string, unknown>)
  }

  const modeDetail = gs.locationMode === 'custom'
    ? `Everyone adds locations before the first round, up to ${MAX_LOCATIONS}.`
    : `${SPYFALL_PRESET_LOCATIONS.length} built-in locations.`

  const settings = (
    <>
      {hasScores && (
        <div style={{ padding: '6px 0' }}>
          <div style={{ ...T.label, color: C.chalk, marginBottom: 4 }}>Scores so far</div>
          {[...ordered].sort((a, b) => (players[b].score ?? 0) - (players[a].score ?? 0)).map(id => (
            <div key={id} style={{ display: 'flex', alignItems: 'center', minHeight: 32, borderBottom: `1px solid ${chalkA(0.08)}` }}>
              <span style={{ ...T.small, color: C.chalk, flex: 1 }}>{players[id].name}{id === myPlayerId ? ' (you)' : ''}</span>
              <span style={{ ...T.tally, fontSize: 16, color: C.chalk }}>{players[id].score ?? 0}</span>
            </div>
          ))}
        </div>
      )}
      <div style={{ padding: '6px 0' }}>
        <div style={{ ...T.label, color: C.chalk, marginBottom: 8 }}>Locations</div>
        {spyfallAmHost
          ? <Segmented label="Locations" value={gs.locationMode} options={MODE_OPTIONS} onChange={m => updateRoom({ locationMode: m })} />
          : <div style={{ ...T.label, color: C.smoke }}>{MODE_OPTIONS.find(o => o.value === gs.locationMode)?.label}</div>}
        <div style={{ ...T.small, color: C.smoke, marginTop: 6 }}>{modeDetail}</div>
      </div>
      {spyfallAmHost
        ? <Stepper label="Discussion minutes" value={minutes} min={4} max={15}
            onChange={m => updateRoom({ discussionSeconds: m * 60 })} />
        : <SettingRow label="Discussion" value={`${minutes} min`} />}
    </>
  )

  return (
    <>
      <LobbyLayout
        code={roomCode}
        joined={ordered.length}
        rangeText={`${MIN_PLAYERS} to ${MAX_PLAYERS} players`}
        isHost={spyfallAmHost}
        hostName={host?.name}
        onExit={() => setConfirming(spyfallAmHost ? 'close' : 'leave')}
        seats={
          <TokenGrid
            seats={ordered.map(id => ({ id, name: players[id].name, you: id === myPlayerId }))}
            openSeats={openSeatCount(ordered.length, MIN_PLAYERS, MAX_PLAYERS)}
          />
        }
        settings={settings}
        start={{
          label: need > 0 ? `Need ${need} more ${need === 1 ? 'player' : 'players'}` : 'Start game',
          onClick: handleStart,
          disabled: !canBeginSpyfallSetup(gs),
        }}
      />
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </>
  )
}
