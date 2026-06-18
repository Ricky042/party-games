import type { useGame } from '../hooks/useGame'
import { ROLES } from '../data/roles'
import { clearRoom } from '../utils/roomCode'

type GameHook = ReturnType<typeof useGame>

export function WinScreen({ game }: { game: GameHook }) {
  const { gameState } = game

  if (!gameState) return null

  const isGoodWin = gameState.winner === 'good'
  const players   = Object.values(gameState.players)
  const goodTeam  = players.filter(p => ROLES[p.role].alignment === 'good')
  const evilTeam  = players.filter(p => ROLES[p.role].alignment === 'evil')

  function handleLeave() {
    clearRoom()
    window.location.reload()
  }

  return (
    <div className="screen items-center px-4 py-8 gap-6 animate-fade-in"
         style={{
           background: isGoodWin
             ? 'radial-gradient(ellipse at top, #0f2f5a 0%, #0a0614 60%)'
             : 'radial-gradient(ellipse at top, #4a0808 0%, #0a0614 60%)'
         }}>
      <div className="stars" />

      <div className="text-center z-10">
        <div className="text-7xl mb-4 animate-pulse-slow">
          {isGoodWin ? '☀️' : '👹'}
        </div>
        <h1 className={`font-gothic text-4xl font-bold ${isGoodWin ? 'text-good-light' : 'text-blood-glow'}`}
            style={{ textShadow: isGoodWin ? '0 0 30px #2e7dd466' : '0 0 30px #ff444466' }}>
          {isGoodWin ? 'Good Wins!' : 'Evil Wins!'}
        </h1>
        {gameState.winReason && (
          <p className="text-parchment/80 text-sm mt-2 max-w-xs mx-auto">{gameState.winReason}</p>
        )}
      </div>

      {/* Evil Team Reveal */}
      <div className="w-full max-w-sm z-10">
        <p className="text-muted text-xs uppercase tracking-widest mb-2 text-center">Evil Team</p>
        <div className="flex flex-col gap-2">
          {evilTeam.map(p => (
            <div key={p.id}
                 className="card border-blood/40 flex items-center gap-3"
                 style={{ boxShadow: '0 0 10px #8b1a1a22' }}>
              <span className="text-2xl">{p.role === 'imp' ? '👹' : '😈'}</span>
              <div>
                <p className="text-parchment font-bold">{p.name}</p>
                <p className="text-blood-light text-sm">{ROLES[p.role].name}</p>
              </div>
              {!p.alive && <span className="ml-auto text-muted text-xs">💀 Dead</span>}
            </div>
          ))}
        </div>
      </div>

      {/* Good Team */}
      <div className="w-full max-w-sm z-10">
        <p className="text-muted text-xs uppercase tracking-widest mb-2 text-center">Good Team</p>
        <div className="flex flex-col gap-2">
          {goodTeam.map(p => (
            <div key={p.id} className="card flex items-center gap-3">
              <span className="text-2xl">
                {ROLES[p.role].type === 'outsider' ? '🙈' : '✨'}
              </span>
              <div>
                <p className="text-parchment font-bold">{p.name}</p>
                <p className="text-muted text-sm">
                  {ROLES[p.role].name}
                  {p.role === 'drunk' && (
                    <span className="text-parchment/50"> (was {ROLES[p.displayRole].name})</span>
                  )}
                </p>
              </div>
              {!p.alive && <span className="ml-auto text-muted text-xs">💀 Dead</span>}
            </div>
          ))}
        </div>
      </div>

      <button className="btn-secondary z-10 w-full max-w-sm" onClick={handleLeave}>
        Leave Game
      </button>
    </div>
  )
}
