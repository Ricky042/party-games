import type { useGame } from '../hooks/useGame'
import { canBeginSpyfallSetup, beginSpyfallSetup, MIN_PLAYERS, MAX_LOCATIONS } from '../utils/spyfallLogic'
import { SPYFALL_PRESET_LOCATIONS } from '../data/spyfallLocations'
import { SpyfallGameState, SpyfallLocationMode } from '../types/spyfall'
import { SPYFALL, SPYFALL_FONT_DISPLAY, SPYFALL_FONT_BODY, BG_SPYFALL, DeskLampGlow, DustMotes, PaperCard, FolderTab, SpyfallCTA } from '../components/spyfallShared'

type GameHook = ReturnType<typeof useGame>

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
  const discussionPct = Math.round(((gs.discussionSeconds - 240) / (900 - 240)) * 100)

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_SPYFALL, paddingTop: 'env(safe-area-inset-top)' }}>
      <DustMotes />
      <DeskLampGlow />

      <div className="flex-1 flex flex-col z-10 px-[18px] gap-4 overflow-y-auto" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)', paddingTop: 16 }}>

        {/* Header */}
        <div className="text-center flex-shrink-0 pt-1">
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 9, letterSpacing: 5, color: 'rgba(156,143,116,.8)', textTransform: 'uppercase' }}>CASE FILE — OPEN</p>
          <div style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 38, letterSpacing: 2, color: SPYFALL.stampRed, transform: 'rotate(-3deg)', display: 'inline-block', marginTop: 6, textShadow: '1px 1px 0 rgba(0,0,0,.5)' }}>SPYFALL</div>
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontStyle: 'italic', fontSize: 12, color: 'rgba(156,143,116,.9)', marginTop: 6 }}>one of you doesn't belong at this table</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0' }}>
            <div style={{ flex: 1, height: 1, background: 'repeating-linear-gradient(90deg, rgba(156,133,88,.4) 0 4px, transparent 4px 8px)' }} />
            <span style={{ fontSize: 12, color: 'rgba(156,133,88,.6)' }}>📎</span>
            <div style={{ flex: 1, height: 1, background: 'repeating-linear-gradient(90deg, rgba(156,133,88,.4) 0 4px, transparent 4px 8px)' }} />
          </div>
        </div>

        {/* Case number / folder tab */}
        <div className="text-center flex-shrink-0">
          <FolderTab label="CASE FILE NO." />
          <PaperCard torn style={{ padding: '14px 10px' }}>
            <div style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 32, letterSpacing: 8, color: SPYFALL.ink }}>{roomCode}</div>
          </PaperCard>
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 10.5, color: 'rgba(156,143,116,.9)', marginTop: 6 }}>Share to invite · {ordered.length} joined (min {MIN_PLAYERS})</p>
        </div>

        {/* Witness roster */}
        <div className="flex-shrink-0">
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: SPYFALL.muted, textTransform: 'uppercase', marginBottom: 8 }}>Witness Roster</p>
          <div className="grid grid-cols-2 gap-1.5">
            {ordered.map(id => {
              const p = players[id]
              return (
                <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 6, height: 38, padding: '0 9px', borderRadius: 3, borderLeft: `4px solid ${p.color}`, background: SPYFALL.paper, minWidth: 0 }}>
                  <span style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 12, color: SPYFALL.ink, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                  {hasScores && <span style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 11, color: SPYFALL.stampRed, flexShrink: 0 }}>{p.score ?? 0}</span>}
                  {p.isHost && (
                    <span style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 8, color: SPYFALL.stampRed, border: `1px solid ${SPYFALL.stampRed}`, padding: '1px 4px', borderRadius: 2, transform: 'rotate(-4deg)', flexShrink: 0 }}>HOST</span>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Location mode */}
        <div className="flex-shrink-0">
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: SPYFALL.muted, textTransform: 'uppercase', marginBottom: 8 }}>Location Source</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={!spyfallAmHost}
              onClick={() => handleLocationMode('custom')}
              className="touch-manipulation active:scale-[.98] transition-transform text-left"
              style={{
                padding: 10, borderRadius: '4px 4px 0 0',
                background: gs.locationMode === 'custom' ? SPYFALL.paper : 'rgba(230,220,192,.35)',
                borderBottom: gs.locationMode === 'custom' ? `3px solid ${SPYFALL.stampRed}` : '3px solid rgba(156,133,88,.4)',
              }}
            >
              <p style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 12, color: gs.locationMode === 'custom' ? SPYFALL.stampRed : '#8a7d68' }}>✏️ Custom</p>
              <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 9.5, color: gs.locationMode === 'custom' ? '#5a4f3c' : 'rgba(156,143,116,.85)', marginTop: 4, lineHeight: 1.4 }}>
                Build the pool together (up to {MAX_LOCATIONS})
              </p>
            </button>
            <button
              disabled={!spyfallAmHost}
              onClick={() => handleLocationMode('preset')}
              className="touch-manipulation active:scale-[.98] transition-transform text-left"
              style={{
                padding: 10, borderRadius: '4px 4px 0 0',
                background: gs.locationMode === 'preset' ? SPYFALL.paper : 'rgba(230,220,192,.35)',
                borderBottom: gs.locationMode === 'preset' ? `3px solid ${SPYFALL.stampRed}` : '3px solid rgba(156,133,88,.4)',
              }}
            >
              <p style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 12, color: gs.locationMode === 'preset' ? SPYFALL.stampRed : '#8a7d68' }}>🎲 Preset</p>
              <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 9.5, color: gs.locationMode === 'preset' ? '#5a4f3c' : 'rgba(156,143,116,.85)', marginTop: 4, lineHeight: 1.4 }}>
                {SPYFALL_PRESET_LOCATIONS.length} built-in locations
              </p>
            </button>
          </div>
        </div>

        {/* Interrogation length (host only) */}
        {spyfallAmHost && (
          <div className="flex-shrink-0" style={{ borderRadius: 4, padding: 12, background: 'rgba(230,220,192,.06)', border: '1px solid rgba(156,133,88,.2)' }}>
            <div className="flex items-baseline justify-between" style={{ marginBottom: 8 }}>
              <p style={{ fontFamily: SPYFALL_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 2, color: SPYFALL.muted, textTransform: 'uppercase' }}>Interrogation Length</p>
              <p style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 13, color: SPYFALL.cream }}>{minutesLabel(gs.discussionSeconds)}</p>
            </div>
            <div style={{ position: 'relative' }}>
              <div style={{ height: 3, borderRadius: 2, background: 'rgba(156,133,88,.25)' }}>
                <div style={{ position: 'absolute', top: -4, left: `calc(${discussionPct}% - 5.5px)`, width: 11, height: 11, borderRadius: '50%', background: SPYFALL.brass }} />
              </div>
              <input
                type="range" min={240} max={900} step={60} value={gs.discussionSeconds}
                onChange={e => handleDiscussionSeconds(Number(e.target.value))}
                className="w-full"
                style={{ position: 'absolute', inset: '-10px 0', opacity: 0, cursor: 'pointer' }}
              />
            </div>
          </div>
        )}

        {/* Case briefing */}
        <PaperCard className="flex-shrink-0" style={{ padding: 14 }}>
          <p style={{ fontFamily: SPYFALL_FONT_DISPLAY, fontSize: 12, color: SPYFALL.stampRed, marginBottom: 8 }}>CASE BRIEFING</p>
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 11.5, color: SPYFALL.ink, lineHeight: 1.6 }}>
            Every round, one of you is <strong>the Mole</strong> — planted without knowledge of the location. Everyone else is briefed and must ask questions to expose whoever's <span className="spyfall-redact" style={{ padding: '1px 5px' }}>faking it</span>.
          </p>
          <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 11.5, color: SPYFALL.ink, lineHeight: 1.6, marginTop: 6 }}>
            Anyone may call an interrogation. The Mole may privately guess the location at any time to close the case instantly.
          </p>
        </PaperCard>

        <div className="flex-1" />

        {/* Bottom CTAs */}
        <div className="flex-shrink-0 flex flex-col gap-3">
          {spyfallAmHost ? (
            <SpyfallCTA
              label={ordered.length < MIN_PLAYERS ? `Need ${MIN_PLAYERS}+ Players` : 'OPEN THE CASE'}
              onClick={handleStart}
              disabled={!ready}
              fontSize={14}
            />
          ) : (
            <p style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 13, color: 'rgba(156,143,116,.7)', textAlign: 'center' }}>Waiting for host to start…</p>
          )}
          <button style={{ fontFamily: SPYFALL_FONT_BODY, fontSize: 11, color: 'rgba(156,143,116,.6)', textAlign: 'center' }} className="touch-manipulation py-1" onClick={leaveGame}>
            Leave Game
          </button>
        </div>
      </div>
    </div>
  )
}
