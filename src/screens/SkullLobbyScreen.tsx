import type { useGame } from '../hooks/useGame'
import { HomeIndicator, BG_BOTC } from '../components/shared'
import { startRound } from '../utils/skullLogic'

type GameHook = ReturnType<typeof useGame>

export function SkullLobbyScreen({ game }: { game: GameHook }) {
  const { skullGameState, skullMyPlayer, skullAmHost, updateRoom, leaveGame } = game

  if (!skullGameState) return null
  const { players, seatOrder, roomCode } = skullGameState
  const ordered = seatOrder.filter(id => players[id])

  async function handleStart() {
    if (!skullGameState) return
    const firstId = skullGameState.seatOrder[0]
    const roundState = startRound(skullGameState, firstId)
    await updateRoom(roundState as Record<string, unknown>)
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_BOTC }}>
      <div className="starfield absolute inset-0 pointer-events-none" />

      <div className="flex-1 flex flex-col z-10 px-[18px] pt-6 pb-4 gap-5 overflow-y-auto">
        {/* Header */}
        <div className="text-center">
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, color: '#f0dca0', letterSpacing: 1 }}>
            Skull
          </p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', letterSpacing: 3, textTransform: 'uppercase', marginTop: 4 }}>
            Room · {roomCode}
          </p>
        </div>

        {/* Players list */}
        <div className="rounded-[16px] overflow-hidden" style={{ background: 'rgba(28,18,56,.5)', border: '1px solid rgba(201,168,76,.2)' }}>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', letterSpacing: 2, textTransform: 'uppercase', padding: '10px 14px 6px' }}>
            Players · {ordered.length}/6
          </p>
          {ordered.map((id, idx) => {
            const p = players[id]
            return (
              <div
                key={id}
                className="flex items-center gap-3"
                style={{ padding: '10px 14px', borderTop: idx === 0 ? 'none' : '1px solid rgba(136,120,168,.1)' }}
              >
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 15, color: '#e0d8f0', flex: 1 }}>
                  {p.name}
                </p>
                {p.isHost && (
                  <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#c9a84c' }}>host</p>
                )}
              </div>
            )
          })}
        </div>

        {/* Rules summary */}
        <div className="rounded-[16px] p-4" style={{ background: 'rgba(28,18,56,.3)', border: '1px solid rgba(136,120,168,.2)' }}>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#c9a84c', marginBottom: 8 }}>How to Play</p>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(201,185,220,.7)', lineHeight: 1.7 }}>
            <p>Each player has 4 coasters: 3 flowers and 1 skull.</p>
            <p className="mt-2">On your turn: <b style={{ color: '#e0d8f0' }}>place</b> a coaster face-down, or <b style={{ color: '#e0d8f0' }}>start a bid</b> (how many coasters you'll flip without hitting a skull).</p>
            <p className="mt-2">The highest bidder flips that many coasters — starting from their own stack.</p>
            <p className="mt-2">Flip your bid safely → win a token. Hit a skull → lose a coaster. <b style={{ color: '#f0dca0' }}>2 tokens wins the game.</b></p>
          </div>
        </div>

        {/* Waiting message if not host */}
        {!skullAmHost && (
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(136,120,168,.6)', textAlign: 'center' }}>
            Waiting for host to start…
          </p>
        )}

        {/* Start button */}
        {skullAmHost && (
          <button
            className="w-full flex items-center justify-center active:scale-95 transition-transform touch-manipulation"
            style={{
              height: 54, borderRadius: 14,
              background: ordered.length >= 2
                ? 'linear-gradient(145deg, #e2c97e, #c9a84c)'
                : 'rgba(136,120,168,.2)',
              color: ordered.length >= 2 ? '#16101f' : 'rgba(136,120,168,.4)',
              fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 16,
              border: 'none',
            }}
            onClick={handleStart}
            disabled={ordered.length < 2}
          >
            {ordered.length < 2 ? 'Need 2+ Players' : 'Start Game'}
          </button>
        )}

        {/* Leave */}
        <button
          className="touch-manipulation"
          style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.45)', textAlign: 'center' }}
          onClick={leaveGame}
        >
          Leave Game
        </button>

        {!skullMyPlayer && (
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(239,68,68,.6)', textAlign: 'center' }}>
            You are spectating.
          </p>
        )}
      </div>

      <HomeIndicator />
    </div>
  )
}
