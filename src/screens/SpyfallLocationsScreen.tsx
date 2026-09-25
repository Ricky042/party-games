import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import {
  addLocation, removeLocation, canProceedFromSpyfallLocations, startSpyfallRound,
  MIN_LOCATIONS, MAX_LOCATIONS,
} from '../utils/spyfallLogic'
import { SpyfallGameState } from '../types/spyfall'
import { ConfirmRoomExit } from '../components/shared'
import {
  Screen, TopStrip, IconButton, ActionTray, PrimaryButton, SecondaryButton, WaitingTray, Field,
} from '../design/components'
import { C, T, chalkA } from '../design/tokens'

type GameHook = ReturnType<typeof useGame>

// Shared screen every player lands on together the moment the host starts a 'custom' game —
// everyone contributes locations to the same pool here before the round actually begins.
export function SpyfallLocationsScreen({ game }: { game: GameHook }) {
  const { spyfallGameState, spyfallAmHost, myPlayerId, updateRoom, leaveGame, closeRoom } = game
  const [locationText, setLocationText] = useState('')
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)

  if (!spyfallGameState) return null
  const gs: SpyfallGameState = spyfallGameState
  const { locations } = gs
  const full = locations.length >= MAX_LOCATIONS
  const ready = canProceedFromSpyfallLocations(gs)
  const host = Object.values(gs.players).find(p => p.isHost)

  async function handleAddLocation() {
    if (!locationText.trim() || full) return
    await updateRoom(addLocation(gs, locationText, myPlayerId) as Record<string, unknown>)
    setLocationText('')
  }

  async function handleRemoveLocation(locationId: string) {
    await updateRoom(removeLocation(gs, locationId) as Record<string, unknown>)
  }

  async function handleNext() {
    await updateRoom(startSpyfallRound(gs) as Record<string, unknown>)
  }

  const status = full
    ? `${locations.length} of ${MAX_LOCATIONS}. The list is full.`
    : `${locations.length} of ${MAX_LOCATIONS}, at least ${MIN_LOCATIONS} to start.`

  return (
    <>
      <Screen fixedHeight>
        <TopStrip phase="Locations" right={<IconButton icon="leave" secondary label={spyfallAmHost ? 'Close room' : 'Leave room'} onClick={() => setConfirming(spyfallAmHost ? 'close' : 'leave')} />} />
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px 16px 16px' }}>
          <h1 style={{ ...T.lead, color: C.chalk, margin: 0 }}>Add locations</h1>
          <p style={{ ...T.small, color: C.smoke, margin: '2px 0 16px' }}>
            Everyone adds places the round could happen. One of them will be the secret location.
          </p>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <Field
                label="Location" value={locationText} onChange={setLocationText} maxLength={40}
                placeholder={full ? 'The list is full' : 'Submarine, Grandma’s kitchen…'}
                disabled={full} autoFocus helper={status}
                onKeyDown={e => { if (e.key === 'Enter') handleAddLocation() }}
              />
            </div>
          </div>
          <div style={{ marginTop: 10 }}>
            <SecondaryButton compact icon="plus" label="Add location" onClick={handleAddLocation} disabled={!locationText.trim() || full} />
          </div>

          <div style={{ marginTop: 16 }}>
            {locations.length === 0 && (
              <p style={{ ...T.small, color: C.smoke, margin: 0 }}>No locations yet. Add the first one above.</p>
            )}
            {locations.map(loc => (
              <div key={loc.id} style={{ display: 'flex', alignItems: 'center', minHeight: 44, borderBottom: `1px solid ${chalkA(0.08)}` }}>
                <span style={{ ...T.body, color: C.chalk, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{loc.text}</span>
                {spyfallAmHost && (
                  <IconButton icon="close" secondary label={`Remove ${loc.text}`} onClick={() => handleRemoveLocation(loc.id)} />
                )}
              </div>
            ))}
          </div>
        </div>
        <ActionTray safeBottom>
          {spyfallAmHost
            ? <PrimaryButton label={ready ? 'Next' : `Add ${MIN_LOCATIONS - locations.length} more`} onClick={handleNext} disabled={!ready} />
            : <WaitingTray names={host ? [host.name] : []} label={host ? `Waiting for ${host.name} to continue` : 'Waiting for the host to continue'} />}
        </ActionTray>
      </Screen>
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </>
  )
}
