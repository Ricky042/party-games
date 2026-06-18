import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ROLES, getRoleColor } from '../data/roles'
import { startNight } from '../utils/gameLogic'

type GameHook = ReturnType<typeof useGame>

export function RoleRevealScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, amHost, isSoloMode, updateGame, leaveGame, closeRoom } = game
  const [showMenu, setShowMenu] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [starting, setStarting] = useState(false)

  if (!gameState || !myPlayer) return null

  const role = ROLES[myPlayer.displayRole]
  const allConfirmed = Object.values(gameState.players).every(p => p.roleRevealed)

  async function confirmRole() {
    if (!gameState || !myPlayer) return
    setConfirmed(true)
    await updateGame({
      players: {
        ...gameState.players,
        [myPlayer.id]: { ...myPlayer, roleRevealed: true }
      }
    })
  }

  async function confirmAll() {
    if (!gameState) return
    const updatedPlayers = Object.fromEntries(
      Object.entries(gameState.players).map(([id, p]) => [id, { ...p, roleRevealed: true }])
    )
    await updateGame({ players: updatedPlayers } as Parameters<typeof updateGame>[0])
  }

  async function startFirstNight() {
    if (!gameState) return
    setStarting(true)
    try {
      const updates = startNight(gameState)
      await updateGame(updates as Parameters<typeof updateGame>[0])
    } finally {
      setStarting(false)
    }
  }

  const roleTypeColors: Record<string, string> = {
    townsfolk: 'text-good-light',
    outsider:  'text-parchment/70',
    minion:    'text-blood-light',
    demon:     'text-blood-glow',
  }

  return (
    <div className="screen items-center justify-center px-6 gap-6 animate-fade-in">
      {/* ⚙️ Menu */}
      <button className="fixed top-4 right-4 z-40 w-10 h-10 rounded-full bg-night-card border border-night-border flex items-center justify-center text-muted"
        onClick={() => setShowMenu(true)}>⚙️</button>
      {showMenu && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center" onClick={() => setShowMenu(false)}>
          <div className="w-full max-w-sm bg-night-card border-t border-night-border rounded-t-2xl p-6 flex flex-col gap-3" onClick={e => e.stopPropagation()}>
            <p className="text-muted text-xs text-center uppercase tracking-widest mb-1">Options</p>
            <button className="btn-secondary py-3 text-sm" onClick={() => { setShowMenu(false); leaveGame() }}>← Leave Game</button>
            {amHost && <button className="btn-danger py-3 text-sm" onClick={() => { setShowMenu(false); closeRoom() }}>✕ Close Room for Everyone</button>}
            <button className="text-muted text-sm py-2" onClick={() => setShowMenu(false)}>Cancel</button>
          </div>
        </div>
      )}
      <div className="stars" />

      <div className="text-center z-10">
        <h2 className="text-gold font-gothic text-xl">Your Role Has Been Assigned</h2>
        <p className="text-muted text-sm mt-1">Keep this secret from the other players</p>
      </div>

      {/* Role Card */}
      <div className="z-10 w-full max-w-sm" style={{ perspective: '1000px' }}>
        <div
          className="relative cursor-pointer select-none"
          style={{
            transformStyle: 'preserve-3d',
            transition: 'transform 0.6s',
            transform: revealed ? 'rotateY(180deg)' : 'rotateY(0)',
            height: '320px',
          }}
          onClick={() => !revealed && setRevealed(true)}
        >
          {/* Back of card */}
          <div
            className="absolute inset-0 rounded-2xl flex flex-col items-center justify-center gap-4 border-2 border-gold/40"
            style={{ backfaceVisibility: 'hidden', background: 'radial-gradient(ellipse, #1c1238, #0a0614)' }}
          >
            <div className="text-6xl">🕰️</div>
            <p className="text-gold font-gothic text-lg">Tap to reveal your role</p>
            <p className="text-muted text-xs">Make sure no one is looking</p>
          </div>

          {/* Front of card */}
          <div
            className="absolute inset-0 rounded-2xl flex flex-col items-center justify-center gap-3 border-2 p-6 text-center"
            style={{
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
              background: 'radial-gradient(ellipse, #1c1238, #0a0614)',
              borderColor: role.alignment === 'evil' ? '#8b1a1a' : '#c9a84c66',
              boxShadow: role.alignment === 'evil' ? '0 0 30px #8b1a1a44' : '0 0 20px #c9a84c22',
            }}
          >
            <div className="text-5xl">
              {role.type === 'demon'     ? '👹' :
               role.type === 'minion'    ? '😈' :
               role.type === 'outsider'  ? '🙈' : '✨'}
            </div>
            <div>
              <p className={`font-gothic text-2xl font-bold ${role.alignment === 'evil' ? 'text-blood-light' : 'text-gold'}`}>
                {role.name}
              </p>
              <p className={`text-xs uppercase tracking-widest mt-1 ${roleTypeColors[role.type]}`}>
                {role.type}
              </p>
            </div>
            <div className={`inline-flex px-2 py-0.5 rounded-full text-xs border ${getRoleColor(role.type)}`}>
              {role.alignment === 'evil' ? 'Evil' : 'Good'}
            </div>
            <p className="text-parchment/80 text-sm leading-relaxed">{role.ability}</p>
          </div>
        </div>
      </div>

      {revealed && !confirmed && (
        <button className="btn-primary z-10 animate-slide-up" onClick={confirmRole}>
          I know my role ✓
        </button>
      )}

      {confirmed && (
        <div className="z-10 text-center animate-fade-in">
          <p className="text-gold text-sm">Waiting for everyone to confirm their role…</p>
          <p className="text-muted text-xs mt-1">
            {Object.values(gameState.players).filter(p => p.roleRevealed).length} / {Object.values(gameState.players).length} ready
          </p>
        </div>
      )}

      {isSoloMode && !allConfirmed && (
        <button className="btn-secondary z-10 py-3 w-full max-w-sm text-sm" onClick={confirmAll}>
          ✓ Auto-confirm all roles (solo shortcut)
        </button>
      )}

      {amHost && allConfirmed && (
        <button
          className="btn-primary z-10 py-4 w-full max-w-sm animate-slide-up"
          onClick={startFirstNight}
          disabled={starting}
        >
          {starting ? 'Starting night…' : '🌙 Begin First Night'}
        </button>
      )}
    </div>
  )
}
