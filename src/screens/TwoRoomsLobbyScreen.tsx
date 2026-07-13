import type { useGame } from '../hooks/useGame'
import { startTRBGame, TRB_MIN_PLAYERS } from '../utils/twoRoomsLogic'

type GameHook = ReturnType<typeof useGame>

export function TwoRoomsLobbyScreen({ game }: { game: GameHook }) {
  const { trbGameState, trbAmHost, updateRoom, leaveGame } = game

  if (!trbGameState) return null
  const { players, seatOrder, roomCode } = trbGameState
  const ordered = seatOrder.filter(id => players[id])
  const canStart = ordered.length >= TRB_MIN_PLAYERS

  async function handleStart() {
    if (!trbGameState) return
    await updateRoom(startTRBGame(trbGameState) as Record<string, unknown>)
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: 'radial-gradient(ellipse 120% 65% at 50% -8%, #1a1408 0%, #0c1420 55%)', paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="starfield absolute inset-0 pointer-events-none animate-twinkle" />
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(74,163,217,.16), transparent 70%)',
      }} />
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 50% 60% at 50% 0%, rgba(226,168,63,.12), transparent 75%)',
      }} />

      <div className="flex-1 flex flex-col z-10 px-[18px] gap-6 overflow-y-auto" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)', paddingTop: 16 }}>

        {/* Header */}
        <div className="text-center flex-shrink-0 pt-4">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 5, color: '#c9a84c', opacity: .5, textTransform: 'uppercase', marginBottom: 8 }}>WELCOME TO</p>
          <div className="text-gold-gradient" style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 34, letterSpacing: 3, lineHeight: 1.15 }}>TWO ROOMS<br />AND A BOOM</div>
          <p style={{ fontFamily: 'Georgia,serif', fontStyle: 'italic', fontSize: 12, color: '#8878a8', marginTop: 8 }}>Split into two rooms · Find the President · Dodge the Bomber</p>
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
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(136,120,168,.6)', marginTop: 6 }}>Share to invite · {ordered.length} joined (min {TRB_MIN_PLAYERS})</p>
        </div>

        {/* Players */}
        <div className="flex-shrink-0">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>PLAYERS</p>
          <div className="flex flex-col gap-1.5">
            {ordered.map(id => {
              const p = players[id]
              return (
                <div key={id} style={{ display: 'flex', alignItems: 'center', height: 44, padding: '0 12px', borderRadius: 8, borderLeft: `3px solid ${p.color}`, background: 'rgba(255,255,255,.03)' }}>
                  <span style={{ fontFamily: '"Cinzel",serif', fontSize: 14, color: '#e8d5b0', flex: 1 }}>{p.name}</span>
                  {p.isHost
                    ? <span style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#c9a84c' }}>host</span>
                    : <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: 'rgba(34,197,94,.7)' }}>joined</span>}
                </div>
              )
            })}
          </div>
        </div>

        {/* Rules */}
        <div className="rounded-[16px] p-4 flex-shrink-0" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#c9a84c', marginBottom: 9, letterSpacing: .5 }}>How to Play</p>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(201,185,220,.72)', lineHeight: 1.65 }}>
            <p>You'll need <span style={{ color: '#e8d5b0' }}>two separate rooms</span>. Everyone gets a secret room, team, and role on their phone.</p>
            <p className="mt-[5px]">Each room elects its own leader out loud. At the end of each timed round, the leader sends some players to swap rooms as <em style={{ color: '#f0dca0' }}>hostages</em>.</p>
            <p className="mt-[5px]" style={{ color: '#f0dca0' }}>3 rounds, each shorter than the last. When time's up: if the President and the Bomber are in the same room, <b>Red Team wins</b> — otherwise <b>Blue Team wins</b>.</p>
            <p className="mt-[5px]">This app just deals roles, splits rooms, and runs the clock — everything else happens at the table.</p>
          </div>
        </div>

        <div className="flex-1" />

        {/* Bottom CTAs */}
        <div className="flex-shrink-0 flex flex-col gap-3">
          {trbAmHost ? (
            <button className="w-full touch-manipulation active:scale-[.97] transition-transform"
              style={{ height: 52, borderRadius: 14, border: 'none', background: canStart ? 'linear-gradient(145deg,#e2c97e,#c9a84c)' : 'rgba(136,120,168,.2)', color: canStart ? '#16101f' : 'rgba(136,120,168,.4)', fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 15, letterSpacing: 1, boxShadow: canStart ? '0 8px 22px rgba(201,168,76,.28)' : 'none' }}
              onClick={handleStart} disabled={!canStart}>
              {canStart ? 'Deal Roles & Rooms' : `Need ${TRB_MIN_PLAYERS}+ Players`}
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
