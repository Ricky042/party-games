import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import {
  addLocation, removeLocation, canProceedFromSpyfallLocations, startSpyfallRound,
  MIN_LOCATIONS, MAX_LOCATIONS,
} from '../utils/spyfallLogic'
import { SpyfallGameState } from '../types/spyfall'
import { BG_SPYFALL, SPYFALL_GOLD } from './SpyfallLobbyScreen'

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
      <div className="starfield absolute inset-0 pointer-events-none animate-twinkle" />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(45,212,191,.12), transparent 70%)' }} />

      <div className="flex-1 flex flex-col z-10 px-[18px] gap-4 overflow-y-auto" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)', paddingTop: 16 }}>
        <div className="text-center flex-shrink-0 pt-2">
          <span style={{ fontFamily: '"Cinzel",serif', fontSize: 14, color: SPYFALL_GOLD, letterSpacing: 2 }}>📍 BUILD THE LOCATION POOL</span>
        </div>

        <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(201,185,220,.75)', lineHeight: 1.6, textAlign: 'center' }}>
          Everyone adds locations to the same shared list — the more you add, the more variety across rounds.
        </p>

        <div className="flex items-baseline justify-between flex-shrink-0">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>Location Pool</p>
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: ready ? 'rgba(45,212,191,.8)' : 'rgba(239,68,68,.7)' }}>
            {locations.length} / {MAX_LOCATIONS} {full ? '(pool full)' : `(min ${MIN_LOCATIONS})`}
          </p>
        </div>

        <div className="flex gap-2 flex-shrink-0">
          <input
            className="flex-1"
            value={locationText}
            onChange={e => setLocationText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddLocation()}
            placeholder={full ? 'Location pool is full' : "e.g. Submarine, Grandma's Kitchen…"}
            maxLength={40}
            disabled={full}
            autoFocus
            style={{
              height: 44, borderRadius: 10, padding: '0 12px',
              background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.1)',
              color: '#e8d5b0', fontFamily: 'Georgia,serif', fontSize: 14,
              opacity: full ? 0.5 : 1,
            }}
          />
          <button
            onClick={handleAddLocation}
            disabled={!locationText.trim() || full}
            className="touch-manipulation active:scale-95 transition-transform"
            style={{
              width: 68, height: 44, borderRadius: 10, flexShrink: 0,
              background: (locationText.trim() && !full) ? 'linear-gradient(145deg,#e2c97e,#c9a84c)' : 'rgba(136,120,168,.2)',
              color: (locationText.trim() && !full) ? '#16101f' : 'rgba(136,120,168,.4)',
              fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 13,
            }}
          >
            Add
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          {locations.length === 0 && (
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center', marginTop: 16 }}>
              No locations yet — add the first one above.
            </p>
          )}
          {locations.map(loc => (
            <div key={loc.id} className="flex items-center gap-2" style={{ height: 40, padding: '0 12px', borderRadius: 8, background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
              <span style={{ fontFamily: 'Georgia,serif', fontSize: 14, color: 'rgba(232,213,176,.9)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{loc.text}</span>
              {spyfallAmHost && (
                <button onClick={() => handleRemoveLocation(loc.id)} className="touch-manipulation flex-shrink-0" style={{ color: 'rgba(239,68,68,.7)', fontSize: 14 }}>✕</button>
              )}
            </div>
          ))}
        </div>

        <div className="flex-1" />

        {spyfallAmHost ? (
          <button
            onClick={handleNext}
            disabled={!ready}
            className="w-full flex-shrink-0 touch-manipulation active:scale-[.97] transition-transform"
            style={{
              height: 52, borderRadius: 14, border: 'none',
              background: ready ? 'linear-gradient(145deg,#e2c97e,#c9a84c)' : 'rgba(136,120,168,.2)',
              color: ready ? '#16101f' : 'rgba(136,120,168,.4)',
              fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 15,
              boxShadow: ready ? '0 8px 22px rgba(201,168,76,.28)' : 'none',
            }}
          >
            {ready ? 'Next →' : `Need ${MIN_LOCATIONS - locations.length} More`}
          </button>
        ) : (
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(136,120,168,.6)', textAlign: 'center', flexShrink: 0 }}>
            Waiting for host to continue…
          </p>
        )}
        <button style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center' }} className="touch-manipulation py-1 flex-shrink-0" onClick={leaveGame}>
          Leave Game
        </button>
      </div>
    </div>
  )
}
