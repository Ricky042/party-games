import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import {
  addLocation, removeLocation, canProceedFromSpyfallLocations, startSpyfallRound,
  MIN_LOCATIONS, MAX_LOCATIONS,
} from '../utils/spyfallLogic'
import { SpyfallGameState } from '../types/spyfall'
import { SPYFALL, SPYFALL_FONT_DISPLAY, SPYFALL_FONT_BODY, BG_SPYFALL, DeskLampGlow, DustMotes, SpyfallCTA } from '../components/spyfallShared'

type GameHook = ReturnType<typeof useGame>

// Shared screen every player lands on together the moment the host starts a 'custom' game —
// everyone contributes locations to the same pool here before the round actually begins.
export function SpyfallLocationsScreen({ game }: { game: GameHook }) {
  const { spyfallGameState, spyfallAmHost, myPlayerId, updateRoom, leaveGame } = game
  const [locationText, setLocationText] = useState('')

  if (!spyfallGameState) return null
  const gs: SpyfallGameState = spyfallGameState
  const { locations } = gs
  const full = locations.length >= MAX_LOCATIONS
  const ready = canProceedFromSpyfallLocations(gs)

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

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_SPYFALL, paddingTop: 'env(safe-area-inset-top)' }}>
      <DustMotes />
      <DeskLampGlow />

      <div className="flex-1 flex flex-col z-10 px-[18px] gap-4 overflow-y-auto" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)', paddingTop: 16 }}>
        <div className="text-center flex-shrink-0 pt-2">
          <span style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 14, color: SPYFALL.cream, letterSpacing: 1 }}>📍 EVIDENCE LOCKER</span>
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 11, color: 'rgba(156,143,116,.85)', marginTop: 4 }}>
            every witness files a location before the case opens
          </p>
        </div>

        <div className="flex items-baseline justify-between flex-shrink-0">
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 2, color: SPYFALL.muted, textTransform: 'uppercase' }}>Filed Locations</p>
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 11, color: ready ? SPYFALL.inkBlue : SPYFALL.stampRedBright }}>
            {locations.length} / {MAX_LOCATIONS} {full ? '(pool full)' : `(min ${MIN_LOCATIONS})`}
          </p>
        </div>

        <div className="flex gap-2 flex-shrink-0">
          <input
            className="spyfall-paper-grain flex-1"
            value={locationText}
            onChange={e => setLocationText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddLocation()}
            placeholder={full ? 'Location pool is full' : "e.g. Submarine, Grandma's Kitchen…"}
            maxLength={40}
            disabled={full}
            autoFocus
            style={{
              height: 44, borderRadius: 3, padding: '0 12px',
              background: SPYFALL.paper, border: 'none',
              color: SPYFALL.ink, fontFamily: SPYFALL_FONT_BODY, fontSize: 13,
              opacity: full ? 0.5 : 1,
            }}
          />
          <button
            onClick={handleAddLocation}
            disabled={!locationText.trim() || full}
            className="touch-manipulation active:scale-95 transition-transform"
            style={{
              width: 64, height: 44, borderRadius: 3, flexShrink: 0,
              background: (locationText.trim() && !full) ? `linear-gradient(145deg, ${SPYFALL.stampRedLight}, ${SPYFALL.stampRedDeep})` : 'rgba(156,143,116,.15)',
              color: (locationText.trim() && !full) ? '#f2e6d0' : 'rgba(156,143,116,.4)',
              fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 12,
            }}
          >
            FILE
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          {locations.length === 0 && (
            <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 12, color: 'rgba(156,143,116,.6)', textAlign: 'center', marginTop: 16 }}>
              No locations yet — file the first one above.
            </p>
          )}
          {locations.map((loc, i) => (
            <div key={loc.id} className="flex items-center gap-2" style={{ height: 36, padding: '0 12px', borderRadius: 3, background: SPYFALL.paper }}>
              <span style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 12.5, color: SPYFALL.ink, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{loc.text}</span>
              <span style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 9, color: 'rgba(90,79,60,.5)' }}>#{String(i + 1).padStart(3, '0')}</span>
              {spyfallAmHost && (
                <button onClick={() => handleRemoveLocation(loc.id)} className="touch-manipulation flex-shrink-0" style={{ color: SPYFALL.stampRed, fontSize: 13, fontFamily: SPYFALL_FONT_BODY }}>✕</button>
              )}
            </div>
          ))}
        </div>

        <div className="flex-1" />

        {spyfallAmHost ? (
          <SpyfallCTA
            label={ready ? 'SEAL THE FILE →' : `Need ${MIN_LOCATIONS - locations.length} More`}
            onClick={handleNext}
            disabled={!ready}
          />
        ) : (
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 13, color: 'rgba(156,143,116,.7)', textAlign: 'center', flexShrink: 0 }}>
            Waiting for host to continue…
          </p>
        )}
        <button style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 11, color: 'rgba(156,143,116,.6)', textAlign: 'center' }} className="touch-manipulation py-1 flex-shrink-0" onClick={leaveGame}>
          Leave Game
        </button>
      </div>
    </div>
  )
}
