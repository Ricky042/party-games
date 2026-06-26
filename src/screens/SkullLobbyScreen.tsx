import type { useGame } from '../hooks/useGame'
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
    const order = skullGameState.seatOrder
    const randomStarter = order[Math.floor(Math.random() * order.length)]
    const roundState = startRound(skullGameState, randomStarter)
    await updateRoom(roundState as Record<string, unknown>)
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: 'radial-gradient(ellipse 120% 65% at 50% -8%, #1e1808 0%, #0c0814 55%)', paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="starfield absolute inset-0 pointer-events-none animate-twinkle" />
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(201,130,20,.2), transparent 70%)',
      }} />
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 50% 60% at 50% 0%, rgba(201,168,76,.12), transparent 75%)',
      }} />

      <div className="flex-1 flex flex-col z-10 px-[18px] gap-6 overflow-y-auto" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)', paddingTop: 16 }}>

        {/* Header */}
        <div className="text-center flex-shrink-0 pt-4">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 5, color: '#c9a84c', opacity: .5, textTransform: 'uppercase', marginBottom: 8 }}>WELCOME TO</p>
          <div className="text-gold-gradient" style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 44, letterSpacing: 10, lineHeight: 1 }}>SKULL</div>
          <p style={{ fontFamily: 'Georgia,serif', fontStyle: 'italic', fontSize: 12, color: '#8878a8', marginTop: 8 }}>Roses &amp; Skulls · The art of the bluff</p>
          {/* Decorative divider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '16px 0' }}>
            <div style={{ flex: 1, height: 1, background: 'linear-gradient(90deg, transparent, rgba(201,168,76,.3))' }} />
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 14, color: 'rgba(201,168,76,.45)' }}>✦</span>
            <div style={{ flex: 1, height: 1, background: 'linear-gradient(90deg, rgba(201,168,76,.3), transparent)' }} />
          </div>
        </div>

        {/* Room code */}
        <div className="text-center flex-shrink-0">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 4, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>ROOM CODE</p>
          <div className="text-gold-gradient" style={{ fontFamily: '"Courier New",monospace', fontWeight: 700, fontSize: 38, letterSpacing: 8 }}>{roomCode}</div>
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(136,120,168,.6)', marginTop: 6 }}>Share to invite · {ordered.length} / 6 joined</p>
        </div>

        {/* Players */}
        <div className="flex-shrink-0">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>PLAYERS</p>
          <div className="flex flex-col gap-1.5">
            {ordered.map(id => {
              const p = players[id]
              return (
                <div key={id} style={{ display: 'flex', alignItems: 'center', height: 48, padding: '0 12px', borderRadius: 8, borderLeft: `3px solid ${p.color}`, background: 'rgba(255,255,255,.03)' }}>
                  <span style={{ fontFamily: '"Cinzel",serif', fontSize: 14, color: '#e8d5b0', flex: 1 }}>{p.name}</span>
                  <TokenDots count={p.tokens} />
                  {p.isHost
                    ? <span style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#c9a84c', marginLeft: 10 }}>host</span>
                    : <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: 'rgba(34,197,94,.7)', marginLeft: 10 }}>joined</span>}
                </div>
              )
            })}
          </div>
        </div>

        {/* Rules */}
        <div className="rounded-[16px] p-4 flex-shrink-0" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#c9a84c', marginBottom: 9, letterSpacing: .5 }}>How to Play</p>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(201,185,220,.72)', lineHeight: 1.65 }}>
            <p>Each player starts with <span style={{ color: '#e8d5b0' }}>3 flowers</span> and <span style={{ color: '#e8d5b0' }}>1 skull</span>.</p>
            <p className="mt-[5px]">On your turn: <em style={{ color: '#f0dca0' }}>place</em> a coaster face-down, or <em style={{ color: '#f0dca0' }}>start a bid</em> — how many you'll flip without hitting a skull.</p>
            <p className="mt-[5px]">The highest bidder flips their own stack first, then anyone's.</p>
            <p className="mt-[5px]" style={{ color: '#f0dca0' }}>Hit a skull → lose a coaster. Succeed → earn a token. <b>2 tokens wins.</b></p>
          </div>
        </div>

        <div className="flex-1" />

        {/* Bottom CTAs */}
        <div className="flex-shrink-0 flex flex-col gap-3">
          {skullAmHost ? (
            <button className="w-full touch-manipulation active:scale-[.97] transition-transform"
              style={{ height: 52, borderRadius: 14, border: 'none', background: ordered.length >= 2 ? 'linear-gradient(145deg,#e2c97e,#c9a84c)' : 'rgba(136,120,168,.2)', color: ordered.length >= 2 ? '#16101f' : 'rgba(136,120,168,.4)', fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 15, letterSpacing: 1, boxShadow: ordered.length >= 2 ? '0 8px 22px rgba(201,168,76,.28)' : 'none' }}
              onClick={handleStart} disabled={ordered.length < 2}>
              {ordered.length < 2 ? 'Need 2+ Players' : 'Start Game'}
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
