import type { useGame } from '../hooks/useGame'
import { canBeginSpyfallSetup, beginSpyfallSetup, MIN_PLAYERS, MAX_LOCATIONS } from '../utils/spyfallLogic'
import { SPYFALL_PRESET_LOCATIONS } from '../data/spyfallLocations'
import { SpyfallGameState, SpyfallLocationMode } from '../types/spyfall'

type GameHook = ReturnType<typeof useGame>

export const BG_SPYFALL = 'radial-gradient(ellipse 120% 60% at 50% -8%, #0a1620 0%, #05080c 58%)'
export const SPYFALL_GOLD = '#c9a84c'

function minutesLabel(seconds: number): string {
  const m = Math.round(seconds / 60)
  return `${m} min`
}

export function SpyfallLobbyScreen({ game }: { game: GameHook }) {
  const { spyfallGameState, spyfallAmHost, updateRoom, leaveGame } = game

  if (!spyfallGameState) return null
  const gs: SpyfallGameState = spyfallGameState
  const { players, seatOrder, roomCode } = gs
  const ordered = seatOrder.filter(id => players[id])
  const hasScores = ordered.some(id => (players[id].score ?? 0) > 0)

  async function handleDiscussionSeconds(seconds: number) {
    await updateRoom({ discussionSeconds: seconds })
  }

  async function handleLocationMode(mode: SpyfallLocationMode) {
    await updateRoom({ locationMode: mode })
  }

  async function handleStart() {
    await updateRoom(beginSpyfallSetup(gs) as Record<string, unknown>)
  }

  const ready = canBeginSpyfallSetup(gs)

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
                  {hasScores && <span style={{ fontFamily: '"Cinzel",serif', fontSize: 12, color: SPYFALL_GOLD, flexShrink: 0 }}>{p.score ?? 0}</span>}
                  {p.isHost && <span style={{ fontFamily: 'Georgia,serif', fontSize: 9, color: SPYFALL_GOLD, flexShrink: 0 }}>HOST</span>}
                </div>
              )
            })}
          </div>
        </div>

        {/* Location mode */}
        <div className="flex-shrink-0">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Locations</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={!spyfallAmHost}
              onClick={() => handleLocationMode('custom')}
              className="touch-manipulation active:scale-[.98] transition-transform text-left"
              style={{
                padding: 12, borderRadius: 12,
                background: gs.locationMode === 'custom' ? 'rgba(201,168,76,.12)' : 'rgba(255,255,255,.03)',
                border: gs.locationMode === 'custom' ? '1.5px solid rgba(201,168,76,.5)' : '1px solid rgba(255,255,255,.08)',
              }}
            >
              <p style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: gs.locationMode === 'custom' ? SPYFALL_GOLD : '#e8d5b0' }}>✏️ Custom</p>
              <p style={{ fontFamily: 'Georgia,serif', fontSize: 10.5, color: 'rgba(136,120,168,.65)', marginTop: 4, lineHeight: 1.4 }}>
                Everyone contributes locations together after Start Game (up to {MAX_LOCATIONS})
              </p>
            </button>
            <button
              disabled={!spyfallAmHost}
              onClick={() => handleLocationMode('preset')}
              className="touch-manipulation active:scale-[.98] transition-transform text-left"
              style={{
                padding: 12, borderRadius: 12,
                background: gs.locationMode === 'preset' ? 'rgba(201,168,76,.12)' : 'rgba(255,255,255,.03)',
                border: gs.locationMode === 'preset' ? '1.5px solid rgba(201,168,76,.5)' : '1px solid rgba(255,255,255,.08)',
              }}
            >
              <p style={{ fontFamily: '"Cinzel",serif', fontSize: 13, color: gs.locationMode === 'preset' ? SPYFALL_GOLD : '#e8d5b0' }}>🎲 Preset</p>
              <p style={{ fontFamily: 'Georgia,serif', fontSize: 10.5, color: 'rgba(136,120,168,.65)', marginTop: 4, lineHeight: 1.4 }}>
                Jump straight in with {SPYFALL_PRESET_LOCATIONS.length} built-in locations
              </p>
            </button>
          </div>
        </div>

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
            <p>Each round, one random player is secretly the <span style={{ color: '#ef4444' }}>Spy</span>. Everyone else is told the secret location and asks each other questions to sniff out who doesn't know it.</p>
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
              {ordered.length < MIN_PLAYERS ? `Need ${MIN_PLAYERS}+ Players` : 'Start Game'}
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
