import type { useGame } from '../hooks/useGame'
import { BG_SKULL } from '../components/shared'
import { startRound } from '../utils/skullLogic'

type GameHook = ReturnType<typeof useGame>

function TokenDots({ count }: { count: number }) {
  return (
    <div className="flex gap-1">
      {[0, 1].map(i => (
        <div key={i} style={{
          width: 14, height: 14, borderRadius: '50%', flexShrink: 0,
          background: i < count ? 'linear-gradient(145deg, #e2c97e, #c9a84c)' : 'transparent',
          border: i < count ? 'none' : '1.5px solid rgba(201,168,76,.3)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 8, color: '#16101f',
        }}>
          {i < count ? '★' : ''}
        </div>
      ))}
    </div>
  )
}

export function SkullLobbyScreen({ game }: { game: GameHook }) {
  const { skullGameState, skullAmHost, updateRoom, leaveGame } = game

  if (!skullGameState) return null
  const { players, seatOrder, roomCode } = skullGameState
  const ordered = seatOrder.filter(id => players[id])

  async function handleStart() {
    if (!skullGameState) return
    const roundState = startRound(skullGameState, skullGameState.seatOrder[0])
    await updateRoom(roundState as Record<string, unknown>)
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_SKULL }}>
      <div className="starfield absolute inset-0 pointer-events-none" />
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 70% 100% at 50% 0%, rgba(201,130,20,.14), transparent 70%)',
      }} />

      <div className="flex-1 flex flex-col z-10 px-[18px] pb-5 gap-5 overflow-y-auto" style={{ paddingTop: 'max(env(safe-area-inset-top), 32px)' }}>

        {/* Title + room pill */}
        <div className="text-center flex-shrink-0">
          <div className="text-gold-gradient"
            style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 32, letterSpacing: 7 }}>
            SKULL
          </div>
          <div className="inline-flex items-center gap-2 mt-3" style={{
            background: 'rgba(28,18,56,.5)', border: '1px solid rgba(201,168,76,.25)',
            borderRadius: 20, padding: '5px 14px',
          }}>
            <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8' }}>ROOM</span>
            <span style={{ fontFamily: '"Courier New", monospace', fontSize: 18, fontWeight: 700, letterSpacing: 5, color: '#f0dca0' }}>{roomCode}</span>
          </div>
        </div>

        {/* Players */}
        <div className="rounded-[16px] overflow-hidden flex-shrink-0" style={{ background: 'rgba(28,18,56,.45)', border: '1px solid rgba(201,168,76,.2)' }}>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', padding: '9px 14px 6px' }}>
            PLAYERS · {ordered.length} / 6
          </p>
          {ordered.map(id => {
            const p = players[id]
            return (
              <div key={id} className="flex items-center gap-[10px]"
                style={{ padding: '9px 14px', borderTop: '1px solid rgba(136,120,168,.1)' }}>
                <div style={{ width: 11, height: 11, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
                <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#e8d5b0', flex: 1 }}>
                  {p.name}
                </span>
                <TokenDots count={p.tokens} />
                {p.isHost
                  ? <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#c9a84c', marginLeft: 6 }}>host</span>
                  : <span style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 1, color: 'rgba(34,197,94,.8)', marginLeft: 6 }}>● JOINED</span>
                }
              </div>
            )
          })}
        </div>

        {/* Rules */}
        <div className="rounded-[16px] p-4 flex-shrink-0" style={{ background: 'rgba(14,10,28,.4)', border: '1px solid rgba(136,120,168,.18)' }}>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#c9a84c', marginBottom: 9, letterSpacing: .5 }}>How to Play</p>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(201,185,220,.72)', lineHeight: 1.65 }}>
            <p>Each player starts with <span style={{ color: '#e8d5b0' }}>3 flowers</span> and <span style={{ color: '#e8d5b0' }}>1 skull</span>.</p>
            <p className="mt-[5px]">On your turn: <em style={{ color: '#f0dca0' }}>place</em> a coaster face-down, or <em style={{ color: '#f0dca0' }}>start a bid</em> — how many you'll flip without hitting a skull.</p>
            <p className="mt-[5px]">The highest bidder flips their own stack first, then anyone's.</p>
            <p className="mt-[5px]" style={{ color: '#f0dca0' }}>Hit a skull → lose a coaster. Succeed → earn a token. <b>2 tokens wins.</b></p>
          </div>
        </div>

        <div className="flex-1" />

        {skullAmHost ? (
          <button
            className="w-full touch-manipulation active:scale-[.97] transition-transform flex-shrink-0"
            style={{
              height: 52, borderRadius: 14, border: 'none',
              background: ordered.length >= 2 ? 'linear-gradient(145deg, #e2c97e, #c9a84c)' : 'rgba(136,120,168,.2)',
              color: ordered.length >= 2 ? '#16101f' : 'rgba(136,120,168,.4)',
              fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 16, letterSpacing: 1,
              boxShadow: ordered.length >= 2 ? '0 8px 22px rgba(201,168,76,.28)' : 'none',
            }}
            onClick={handleStart}
            disabled={ordered.length < 2}
          >
            {ordered.length < 2 ? 'Need 2+ Players' : 'Start Game'}
          </button>
        ) : (
          <p className="flex-shrink-0" style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(136,120,168,.6)', textAlign: 'center' }}>
            Waiting for host to start…
          </p>
        )}

        <button className="flex-shrink-0 touch-manipulation"
          style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center' }}
          onClick={leaveGame}>
          Leave Game
        </button>
      </div>
    </div>
  )
}
