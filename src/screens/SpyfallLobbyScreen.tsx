import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { addLocation, removeLocation, canStartSpyfall, startSpyfallRound, MIN_PLAYERS, MIN_LOCATIONS } from '../utils/spyfallLogic'
import { SpyfallGameState } from '../types/spyfall'

type GameHook = ReturnType<typeof useGame>

export const BG_SPYFALL = 'radial-gradient(ellipse 120% 60% at 50% -8%, #0a1620 0%, #05080c 58%)'
export const SPYFALL_GOLD = '#c9a84c'

function minutesLabel(seconds: number): string {
  const m = Math.round(seconds / 60)
  return `${m} min`
}

// Dedicated full screen for building the shared location pool — kept separate from the main
// lobby so the player list / discussion-length / Start Game controls aren't buried under a
// growing list of locations, and so "go add some locations" reads as a clear, distinct step.
function SpyfallLocationsScreen({ game, onBack }: { game: GameHook; onBack: () => void }) {
  const { spyfallGameState, spyfallAmHost, myPlayerId, updateRoom } = game
  const [locationText, setLocationText] = useState('')

  if (!spyfallGameState) return null
  const gs: SpyfallGameState = spyfallGameState
  const { locations } = gs

  async function handleAddLocation() {
    if (!locationText.trim()) return
    await updateRoom(addLocation(gs, locationText, myPlayerId) as Record<string, unknown>)
    setLocationText('')
  }

  async function handleRemoveLocation(locationId: string) {
    await updateRoom(removeLocation(gs, locationId) as Record<string, unknown>)
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_SPYFALL, paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="starfield absolute inset-0 pointer-events-none animate-twinkle" />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(45,212,191,.12), transparent 70%)' }} />

      <div className="flex-1 flex flex-col z-10 px-[18px] gap-4 overflow-y-auto" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)', paddingTop: 16 }}>
        <div className="flex items-center flex-shrink-0">
          <button onClick={onBack} className="touch-manipulation" style={{ color: SPYFALL_GOLD, fontFamily: 'Georgia, serif', fontSize: 20, lineHeight: 1, minWidth: 28 }}>←</button>
          <span className="flex-1 text-center" style={{ fontFamily: '"Cinzel",serif', fontSize: 14, color: SPYFALL_GOLD, letterSpacing: 2 }}>LOCATIONS</span>
          <span style={{ minWidth: 28 }} />
        </div>

        <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(201,185,220,.75)', lineHeight: 1.6, textAlign: 'center' }}>
          Everyone builds this pool together before playing — the more you add, the more variety across rounds.
        </p>

        <div className="flex items-baseline justify-between flex-shrink-0">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>Location Pool</p>
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: locations.length >= MIN_LOCATIONS ? 'rgba(45,212,191,.8)' : 'rgba(239,68,68,.7)' }}>
            {locations.length} added (min {MIN_LOCATIONS})
          </p>
        </div>

        <div className="flex gap-2 flex-shrink-0">
          <input
            className="flex-1"
            value={locationText}
            onChange={e => setLocationText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAddLocation()}
            placeholder="e.g. Submarine, Grandma's Kitchen…"
            maxLength={40}
            autoFocus
            style={{
              height: 44, borderRadius: 10, padding: '0 12px',
              background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.1)',
              color: '#e8d5b0', fontFamily: 'Georgia,serif', fontSize: 14,
            }}
          />
          <button
            onClick={handleAddLocation}
            disabled={!locationText.trim()}
            className="touch-manipulation active:scale-95 transition-transform"
            style={{
              width: 68, height: 44, borderRadius: 10, flexShrink: 0,
              background: locationText.trim() ? 'linear-gradient(145deg,#e2c97e,#c9a84c)' : 'rgba(136,120,168,.2)',
              color: locationText.trim() ? '#16101f' : 'rgba(136,120,168,.4)',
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
          {locations.map(loc => {
            const canRemove = loc.addedBy === myPlayerId || spyfallAmHost
            return (
              <div key={loc.id} className="flex items-center gap-2" style={{ height: 40, padding: '0 12px', borderRadius: 8, background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
                <span style={{ fontFamily: 'Georgia,serif', fontSize: 14, color: 'rgba(232,213,176,.9)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{loc.text}</span>
                {canRemove && (
                  <button onClick={() => handleRemoveLocation(loc.id)} className="touch-manipulation flex-shrink-0" style={{ color: 'rgba(239,68,68,.7)', fontSize: 14 }}>✕</button>
                )}
              </div>
            )
          })}
        </div>

        <div className="flex-1" />

        <button
          onClick={onBack}
          className="w-full flex-shrink-0 touch-manipulation active:scale-[.97] transition-transform"
          style={{ height: 52, borderRadius: 14, border: 'none', background: 'linear-gradient(145deg,#e2c97e,#c9a84c)', color: '#16101f', fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 15 }}
        >
          Done
        </button>
      </div>
    </div>
  )
}

export function SpyfallLobbyScreen({ game }: { game: GameHook }) {
  const { spyfallGameState, spyfallAmHost, updateRoom, leaveGame } = game
  const [view, setView] = useState<'lobby' | 'locations'>('lobby')

  if (!spyfallGameState) return null
  const gs: SpyfallGameState = spyfallGameState
  const { players, seatOrder, roomCode, locations } = gs
  const ordered = seatOrder.filter(id => players[id])

  if (view === 'locations') {
    return <SpyfallLocationsScreen game={game} onBack={() => setView('lobby')} />
  }

  async function handleDiscussionSeconds(seconds: number) {
    await updateRoom({ discussionSeconds: seconds })
  }

  async function handleStart() {
    await updateRoom(startSpyfallRound(gs) as Record<string, unknown>)
  }

  const ready = canStartSpyfall(gs)
  const locationsReady = locations.length >= MIN_LOCATIONS

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_SPYFALL, paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="starfield absolute inset-0 pointer-events-none animate-twinkle" />
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(45,212,191,.12), transparent 70%)' }} />

      <div className="flex-1 flex flex-col z-10 px-[18px] gap-5 overflow-y-auto" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)', paddingTop: 16 }}>

        {/* Header */}
        <div className="text-center flex-shrink-0 pt-2">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 5, color: SPYFALL_GOLD, opacity: .5, textTransform: 'uppercase', marginBottom: 8 }}>WELCOME TO</p>
          <div style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 40, letterSpacing: 8, lineHeight: 1, color: SPYFALL_GOLD }}>SPYFALL</div>
          <p style={{ fontFamily: 'Georgia,serif', fontStyle: 'italic', fontSize: 12, color: '#8878a8', marginTop: 8 }}>🕵️ One of you doesn't belong here</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '16px 0' }}>
            <div style={{ flex: 1, height: 1, background: 'linear-gradient(90deg, transparent, rgba(201,168,76,.3))' }} />
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 14, color: 'rgba(201,168,76,.45)' }}>✦</span>
            <div style={{ flex: 1, height: 1, background: 'linear-gradient(90deg, rgba(201,168,76,.3), transparent)' }} />
          </div>
        </div>

        {/* Room code */}
        <div className="text-center flex-shrink-0">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 4, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>ROOM CODE</p>
          <div style={{ fontFamily: '"Courier New",monospace', fontWeight: 700, fontSize: 36, letterSpacing: 8, color: SPYFALL_GOLD }}>{roomCode}</div>
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(136,120,168,.6)', marginTop: 6 }}>Share to invite · {ordered.length} joined (min {MIN_PLAYERS})</p>
        </div>

        {/* Players */}
        <div className="flex-shrink-0">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>PLAYERS</p>
          <div className="grid grid-cols-2 gap-1.5">
            {ordered.map(id => {
              const p = players[id]
              return (
                <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 6, height: 40, padding: '0 10px', borderRadius: 8, borderLeft: `3px solid ${p.color}`, background: 'rgba(255,255,255,.03)', minWidth: 0 }}>
                  <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: '#e8d5b0', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                  {p.isHost && <span style={{ fontFamily: 'Georgia,serif', fontSize: 9, color: SPYFALL_GOLD, flexShrink: 0 }}>HOST</span>}
                </div>
              )
            })}
          </div>
        </div>

        {/* Locations summary — tap through to the dedicated Locations screen */}
        <button
          onClick={() => setView('locations')}
          className="w-full flex-shrink-0 touch-manipulation active:scale-[.98] transition-transform text-left"
          style={{
            display: 'flex', alignItems: 'center', gap: 10, height: 56, padding: '0 14px', borderRadius: 12,
            background: 'rgba(255,255,255,.03)', border: `1.5px solid ${locationsReady ? 'rgba(45,212,191,.35)' : 'rgba(239,68,68,.35)'}`,
          }}
        >
          <span style={{ fontSize: 18 }}>📍</span>
          <div style={{ flex: 1 }}>
            <p style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: '#e8d5b0' }}>Locations</p>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: locationsReady ? 'rgba(45,212,191,.8)' : 'rgba(239,68,68,.7)' }}>
              {locations.length} added (min {MIN_LOCATIONS})
            </p>
          </div>
          <span style={{ color: 'rgba(136,120,168,.6)', fontSize: 18 }}>→</span>
        </button>

        {/* Discussion length (host only) */}
        {spyfallAmHost && (
          <div className="rounded-[16px] p-4 flex-shrink-0" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
            <div className="flex items-baseline justify-between" style={{ marginBottom: 8 }}>
              <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>Discussion Length</p>
              <p style={{ fontFamily: '"Cinzel",serif', fontSize: 14, color: SPYFALL_GOLD }}>{minutesLabel(gs.discussionSeconds)}</p>
            </div>
            <input
              type="range" min={240} max={900} step={60} value={gs.discussionSeconds}
              onChange={e => handleDiscussionSeconds(Number(e.target.value))}
              className="w-full accent-yellow-500"
            />
          </div>
        )}

        {/* Rules */}
        <div className="rounded-[16px] p-4 flex-shrink-0" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: SPYFALL_GOLD, marginBottom: 9, letterSpacing: .5 }}>How to Play</p>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(201,185,220,.72)', lineHeight: 1.65 }}>
            <p>Everyone secretly builds the <span style={{ color: '#e8d5b0' }}>location pool</span> (tap "Locations" above) before playing — the more you add, the more variety across rounds.</p>
            <p className="mt-[5px]">Each round, one random player is secretly the <span style={{ color: '#ef4444' }}>Spy</span>. Everyone else is told the secret location and asks each other questions to sniff out who doesn't know it.</p>
            <p className="mt-[5px]">Anyone can <em style={{ color: '#f0dca0' }}>call a vote</em> to accuse a suspect. The Spy sees the full location list during play and can privately <em style={{ color: '#f0dca0' }}>guess the location</em> at any time to win instantly.</p>
          </div>
        </div>

        <div className="flex-1" />

        {/* Bottom CTAs */}
        <div className="flex-shrink-0 flex flex-col gap-3">
          {spyfallAmHost ? (
            <button className="w-full touch-manipulation active:scale-[.97] transition-transform"
              style={{ height: 52, borderRadius: 14, border: 'none', background: ready ? 'linear-gradient(145deg,#e2c97e,#c9a84c)' : 'rgba(136,120,168,.2)', color: ready ? '#16101f' : 'rgba(136,120,168,.4)', fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 15, letterSpacing: 1, boxShadow: ready ? '0 8px 22px rgba(201,168,76,.28)' : 'none' }}
              onClick={handleStart} disabled={!ready}>
              {ordered.length < MIN_PLAYERS ? `Need ${MIN_PLAYERS}+ Players` : locations.length < MIN_LOCATIONS ? `Need ${MIN_LOCATIONS}+ Locations` : 'Start Game'}
            </button>
          ) : (
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(136,120,168,.6)', textAlign: 'center' }}>Waiting for host to start…</p>
          )}
          <button style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center' }} className="touch-manipulation py-1" onClick={leaveGame}>
            Leave Game
          </button>
        </div>
      </div>
    </div>
  )
}
