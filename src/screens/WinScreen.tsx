import type { useGame } from '../hooks/useGame'
import { ROLES } from '../data/roles'
import { clearRoom } from '../utils/roomCode'
import { GoldCTA, PLAYER_COLORS, SignalTopBar } from '../components/shared'

type GameHook = ReturnType<typeof useGame>

export function WinScreen({ game }: { game: GameHook }) {
  const { gameState } = game

  if (!gameState) return null

  const isGoodWin = gameState.winner === 'good'
  const seatOrder = gameState.seatOrder ?? Object.keys(gameState.players)
  const players   = Object.values(gameState.players)
  const evilTeam  = players.filter(p => ROLES[p.role].alignment === 'evil')
  const goodTeam  = players.filter(p => ROLES[p.role].alignment === 'good')

  const winTeamLabel = isGoodWin ? 'GOOD' : 'EVIL'
  const winGradient  = isGoodWin
    ? 'linear-gradient(180deg, #93c5fd, #3b82f6 50%, #1d4ed8)'
    : 'linear-gradient(180deg, #ff6b6b, #ef4444 50%, #991b1b)'
  const bloomColor = isGoodWin
    ? 'rgba(46,125,212,.28)'
    : 'rgba(180,18,18,.28)'
  const flavorText = isGoodWin
    ? 'The forces of good have prevailed. Darkness retreats for another day.'
    : 'The Demon feasts on the souls of the innocent. Evil reigns supreme.'

  function playerColor(id: string) {
    const idx = seatOrder.indexOf(id)
    return PLAYER_COLORS[(idx >= 0 ? idx : 0) % PLAYER_COLORS.length]
  }

  function handlePlayAgain() {
    clearRoom()
    window.location.reload()
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: '#060108', paddingTop: 'env(safe-area-inset-top)' }}>
      {/* Red/blue radial bloom from center */}
      <div className="absolute inset-0 pointer-events-none animate-red-radiate" style={{
        background: `radial-gradient(ellipse 90% 70% at 50% 42%, ${bloomColor}, transparent 65%)`,
      }} />
      {/* Red glow from bottom */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: isGoodWin
          ? 'radial-gradient(ellipse 80% 40% at 50% 100%, rgba(46,125,212,.18), transparent 70%)'
          : 'radial-gradient(ellipse 80% 40% at 50% 100%, rgba(139,26,26,.25), transparent 70%)',
      }} />

      <div className="flex-1 flex flex-col overflow-y-auto z-10">
        <div className="pt-3">
          <SignalTopBar game="BOTC" phase="Game Over" />
        </div>
        {/* Win declaration */}
        <div className="text-center px-[18px] pt-[18px] pb-[14px]">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, letterSpacing: 4, color: 'rgba(239,68,68,.6)', textTransform: 'uppercase' }}>
            Game Over
          </p>
          <p className="mt-1"
             style={{
               fontFamily: '"Cinzel Decorative", Georgia, serif', fontWeight: 700, fontSize: 50, letterSpacing: 2,
               background: winGradient, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
             }}>
            {winTeamLabel}
          </p>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 30, letterSpacing: 6, color: isGoodWin ? 'rgba(59,130,246,.7)' : 'rgba(239,68,68,.7)' }}>
            WINS
          </p>
          {gameState.winReason ? (
            <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 13, color: 'rgba(232,213,176,.5)', marginTop: 6 }}>
              {gameState.winReason}
            </p>
          ) : (
            <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 13, color: 'rgba(232,213,176,.5)', marginTop: 6 }}>
              {flavorText}
            </p>
          )}
        </div>

        {/* Decorative divider */}
        <div className="flex items-center gap-3 px-[18px] mb-2">
          <div className="flex-1" style={{ height: 1, background: isGoodWin ? 'rgba(59,130,246,.2)' : 'rgba(239,68,68,.2)' }} />
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 14, color: isGoodWin ? 'rgba(59,130,246,.5)' : 'rgba(239,68,68,.5)' }}>☽</span>
          <div className="flex-1" style={{ height: 1, background: isGoodWin ? 'rgba(59,130,246,.2)' : 'rgba(239,68,68,.2)' }} />
        </div>

        {/* Role reveal list */}
        <div className="px-[18px] flex flex-col gap-2 pb-4">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 4 }}>
            All Roles Revealed
          </p>

          {/* Evil players first */}
          {evilTeam.map(p => {
            const color = playerColor(p.id)
            const isDeadPl = !p.alive
            return (
              <div key={p.id} className="flex items-center gap-3"
                   style={{ height: 60, borderRadius: 14, padding: '0 12px', background: 'rgba(100,14,14,.2)', border: '1px solid rgba(239,68,68,.28)', boxShadow: '0 0 8px rgba(139,26,26,.2)' }}>
                <div className="flex items-center justify-center flex-shrink-0"
                     style={{ width: 36, height: 36, borderRadius: '50%', background: color, fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: 'white', fontWeight: 700 }}>
                  {p.role === 'imp' ? '👹' : p.name[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#f0dca0', fontWeight: 700 }}>{p.name}</p>
                  <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(239,68,68,.85)' }}>
                    The {ROLES[p.role].name} · EVIL{isDeadPl ? ' · 💀' : ''}
                  </p>
                </div>
                <div className="px-2 py-0.5 rounded-[6px]"
                     style={{ background: 'rgba(100,14,14,.5)', border: '1px solid rgba(239,68,68,.4)', fontFamily: '"Cinzel", Georgia, serif', fontSize: 10, letterSpacing: 1, color: '#f87171' }}>
                  {ROLES[p.role].type === 'demon' ? 'DEMON' : 'MINION'}
                </div>
              </div>
            )
          })}

          {/* Good players */}
          {goodTeam.map(p => {
            const color = playerColor(p.id)
            const isDeadPl = !p.alive
            const isDrunk  = p.role === 'drunk'
            return (
              <div key={p.id} className="flex items-center gap-3"
                   style={{ height: 60, borderRadius: 14, padding: '0 12px', background: 'rgba(14,12,28,.6)', border: '1px solid rgba(136,120,168,.18)', opacity: 0.88 }}>
                <div className="flex items-center justify-center flex-shrink-0"
                     style={{ width: 36, height: 36, borderRadius: '50%', background: color, fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: 'white', fontWeight: 700 }}>
                  {p.name[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#f0dca0', fontWeight: 700 }}>{p.name}</p>
                  <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.8)' }}>
                    The {ROLES[p.role].name}
                    {isDrunk && <span style={{ color: 'rgba(232,213,176,.4)' }}> (thought they were {ROLES[p.displayRole].name})</span>}
                    {' · Good'}
                    {isDeadPl ? ' · 💀' : ''}
                  </p>
                </div>
                <div className="px-2 py-0.5 rounded-[6px]"
                     style={{ background: 'rgba(34,197,94,.12)', border: '1px solid rgba(34,197,94,.3)', fontFamily: '"Cinzel", Georgia, serif', fontSize: 10, letterSpacing: 1, color: '#4ade80' }}>
                  GOOD
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Bottom CTAs */}
      <div className="flex flex-col gap-3 px-[18px] py-[8px] z-10 flex-shrink-0" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <GoldCTA label="Play Again" onClick={handlePlayAgain} />
        <button
          className="text-center py-2 touch-manipulation"
          style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.6)' }}
          onClick={handlePlayAgain}
        >
          Return to Hub
        </button>
      </div>

    </div>
  )
}
