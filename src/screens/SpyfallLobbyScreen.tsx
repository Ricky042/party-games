import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { canBeginSpyfallSetup, beginSpyfallSetup, MIN_PLAYERS, MAX_LOCATIONS } from '../utils/spyfallLogic'
import { SPYFALL_PRESET_LOCATIONS } from '../data/spyfallLocations'
import { SpyfallGameState, SpyfallLocationMode } from '../types/spyfall'
import { ConfirmRoomExit } from '../components/shared'
import {
  LobbyLayout, Segmented, Stepper, SettingsStrip, Sheet, DossierScene, openSeatCount,
} from '../design/components'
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
  const [sheet, setSheet] = useState<'settings' | 'scores' | null>(null)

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

  // Round 8: the settings in a sheet behind one strip (read-only for everyone but the host), scores behind a button
  const scores = (
    <div style={{ paddingTop: 4 }}>
      {[...ordered].sort((a, b) => (players[b].score ?? 0) - (players[a].score ?? 0)).map(id => (
        <div key={id} style={{ display: 'flex', alignItems: 'center', minHeight: 44, borderBottom: `1px solid ${chalkA(0.08)}` }}>
          <span style={{ ...T.body, color: C.chalk, flex: 1 }}>{players[id].name}{id === myPlayerId ? ' (you)' : ''}</span>
          <span style={{ ...T.tally, fontSize: 18, color: C.chalk }}>{players[id].score ?? 0}</span>
        </div>
      ))}
    </div>
  )
  const settingsBody = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8 }}>
      <div style={{ padding: '6px 0' }}>
        <div style={{ ...T.label, color: C.chalk, marginBottom: 8 }}>Locations</div>
        <Segmented label="Locations" value={gs.locationMode} options={MODE_OPTIONS} onChange={m => updateRoom({ locationMode: m })} />
        <div style={{ ...T.small, color: C.smoke, marginTop: 6 }}>{modeDetail}</div>
      </div>
      <Stepper label="Discussion minutes" value={minutes} min={4} max={15}
        onChange={m => updateRoom({ discussionSeconds: m * 60 })} />
    </div>
  )
  const modeLabel = MODE_OPTIONS.find(o => o.value === gs.locationMode)?.label ?? ''
  const strip = (
    <SettingsStrip
      summary={`${modeLabel} · ${minutes} min`}
      onOpen={spyfallAmHost ? () => setSheet('settings') : undefined}
      extra={hasScores ? { label: 'Scores', onClick: () => setSheet('scores') } : undefined}
    />
  )
  const seatList = ordered.map(id => ({ id, name: players[id].name, you: id === myPlayerId, away: players[id].connected === false }))
  const rangeText = `${MIN_PLAYERS} to ${MAX_PLAYERS} players`

  return (
    <>
      <LobbyLayout
        code={roomCode}
        joined={ordered.length}
        rangeText={rangeText}
        isHost={spyfallAmHost}
        hostName={host?.name}
        onExit={() => setConfirming(spyfallAmHost ? 'close' : 'leave')}
        scene={
          <DossierScene code={roomCode} rangeText={rangeText} joined={ordered.length} note={spyfallAmHost ? 'You’re the host.' : undefined}
            seats={seatList} open={openSeatCount(ordered.length, MIN_PLAYERS, MAX_PLAYERS)} />
        }
        strip={strip}
        start={{
          label: need > 0 ? `Need ${need} more ${need === 1 ? 'player' : 'players'}` : 'Start game',
          onClick: handleStart,
          disabled: !canBeginSpyfallSetup(gs),
        }}
      />
      {sheet === 'settings' && <Sheet title="Game settings" onClose={() => setSheet(null)}>{settingsBody}</Sheet>}
      {sheet === 'scores' && <Sheet title="Scores so far" onClose={() => setSheet(null)}>{scores}</Sheet>}
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </>
  )
}
