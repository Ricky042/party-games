import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ROLES } from '../data/roles'
import { startNight } from '../utils/gameLogic'
import { GoldCTA, SignalTopBar } from '../components/shared'
import { PREY } from '../components/preyShared'

type GameHook = ReturnType<typeof useGame>

function CornerOrnament({ position }: { position: 'tl' | 'tr' | 'bl' | 'br' }) {
  const style: React.CSSProperties = {
    position: 'absolute',
    width: 16, height: 16,
    borderColor: 'rgba(201,168,76,.5)',
    borderStyle: 'solid',
    borderWidth: 0,
  }
  if (position === 'tl') { style.top = 10; style.left = 10; style.borderTopWidth = 2; style.borderLeftWidth = 2 }
  if (position === 'tr') { style.top = 10; style.right = 10; style.borderTopWidth = 2; style.borderRightWidth = 2 }
  if (position === 'bl') { style.bottom = 10; style.left = 10; style.borderBottomWidth = 2; style.borderLeftWidth = 2 }
  if (position === 'br') { style.bottom = 10; style.right = 10; style.borderBottomWidth = 2; style.borderRightWidth = 2 }
  return <div style={style} />
}

export function RoleRevealScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, amHost, isSoloMode, updateGame, leaveGame, closeRoom } = game
  const [showMenu, setShowMenu] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [starting, setStarting] = useState(false)

  if (!gameState || !myPlayer) return null

  const role = ROLES[myPlayer.displayRole]
  const isEvil = role.alignment === 'evil'
  const allConfirmed = Object.values(gameState.players).every(p => p.roleRevealed)

  const roleEmoji = role.type === 'demon' ? '💀' : role.type === 'minion' ? '😈' : role.type === 'outsider' ? '🙈' : '✨'
  const tokenBorderColor = isEvil ? 'rgba(239,68,68,.55)' : 'rgba(201,168,76,.55)'
  const tokenGlow = isEvil ? '0 0 24px rgba(139,26,26,.55)' : '0 0 24px rgba(201,168,76,.35)'
  const teamLabel = isEvil ? 'EVIL TEAM' : 'GOOD TEAM'
  const teamBg = isEvil ? 'rgba(139,26,26,.3)' : 'rgba(26,82,150,.3)'
  const teamBorder = isEvil ? 'rgba(239,68,68,.45)' : 'rgba(46,125,212,.45)'
  const teamColor = isEvil ? '#ef4444' : '#2e7dd4'

  async function confirmRole() {
    if (!gameState || !myPlayer) return
    setConfirmed(true)
    // Only write this player's node — spreading gameState.players would cause last-write-wins
    // when multiple players confirm simultaneously, overwriting each other's confirmations.
    await updateGame({
      players: { [myPlayer.id]: { ...myPlayer, roleRevealed: true } }
    } as Parameters<typeof updateGame>[0])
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
    } finally { setStarting(false) }
  }

  return (
    <div
      className="h-dvh overflow-hidden flex flex-col items-center"
      style={{
        background: gameState.script === 'prey' ? PREY.bgB : '#0c0b10',
        paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <div className="w-full pt-3 z-10">
        <SignalTopBar game="BOTC" phase="Role Reveal" right={confirmed ? 'Ready' : undefined} rightGold={confirmed} />
        <div className="flex justify-end px-5 py-1">
          <button onClick={() => setShowMenu(true)} style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: '#8878a8', display: 'flex', alignItems: 'center', gap: 4 }}>⚙️ Options</button>
        </div>
      </div>

      {showMenu && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center" onClick={() => setShowMenu(false)}>
          <div className="w-full max-w-sm rounded-t-[22px] p-6 flex flex-col gap-3"
               style={{ background: '#16121e', border: '1px solid rgba(255,255,255,.08)' }}
               onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', textAlign: 'center', letterSpacing: 3, textTransform: 'uppercase' }}>Options</p>
            <button className="btn-secondary py-3 text-sm" onClick={() => { setShowMenu(false); leaveGame() }}>← Leave Game</button>
            {amHost && <button className="btn-danger py-3 text-sm" onClick={() => { setShowMenu(false); closeRoom() }}>✕ Close Room for Everyone</button>}
            <button className="text-muted text-sm py-2" onClick={() => setShowMenu(false)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="z-10 flex-1 min-h-0 flex flex-col items-center justify-center w-full overflow-y-auto">
      <p className="mb-3" style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>
        Your Role
      </p>

      {/* Role card */}
      <div className="px-[18px] w-full relative" style={{ perspective: '1000px' }}>
        <div
          className="relative cursor-pointer select-none"
          style={{
            transformStyle: 'preserve-3d',
            transition: 'transform 0.6s',
            transform: revealed ? 'rotateY(180deg)' : 'rotateY(0)',
          }}
          onClick={() => !revealed && setRevealed(true)}
        >
          {/* Card back */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-4"
            style={{
              backfaceVisibility: 'hidden',
              borderRadius: 16,
              background: 'rgba(255,255,255,.025)',
              border: '1px solid rgba(255,255,255,.06)',
              boxShadow: '0 20px 50px rgba(0,0,0,.5)',
            }}
          >
            <div className="text-6xl">🕰️</div>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 16, color: '#c9a84c' }}>Tap to reveal</p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>Make sure no one is looking</p>
          </div>

          {/* Card front */}
          <div
            className="relative w-full flex flex-col items-center justify-center gap-3 p-5 text-center"
            style={{
              minHeight: 'clamp(300px, 52dvh, 380px)',
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
              borderRadius: 16,
              background: 'rgba(255,255,255,.025)',
              border: '1px solid rgba(255,255,255,.06)',
              borderLeft: `4px solid ${teamColor}`,
              boxShadow: '0 20px 50px rgba(0,0,0,.5)',
            }}
          >
            <CornerOrnament position="tl" />
            <CornerOrnament position="tr" />
            <CornerOrnament position="bl" />
            <CornerOrnament position="br" />

            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: 'rgba(201,168,76,.6)' }}>
              ◆ THE {role.name.toUpperCase()} ◆
            </p>

            {/* Token circle */}
            <div className="flex items-center justify-center" style={{
              width: 'clamp(76px, 22vw, 96px)', height: 'clamp(76px, 22vw, 96px)', borderRadius: '50%',
              background: 'radial-gradient(#2a0a0a, #140404)',
              border: `2px solid ${tokenBorderColor}`,
              boxShadow: tokenGlow,
              fontSize: 'clamp(36px, 10.7vw, 46px)',
            }}>
              {roleEmoji}
            </div>

            <div>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 'clamp(22px, 7vw, 30px)', letterSpacing: 2, color: '#f0dca0' }}>
                {role.name}
              </p>
              <div className="mx-auto mt-2" style={{ width: 60, height: 1, background: 'rgba(201,168,76,.35)' }} />
            </div>

            <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 11, color: 'rgba(136,120,168,.9)', lineHeight: 1.55, maxWidth: 180 }}>
              {role.ability}
            </p>

            <div className="px-5 py-1.5 rounded-[20px]" style={{
              background: teamBg,
              border: `1px solid ${teamBorder}`,
              fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 12, letterSpacing: 2, color: teamColor,
            }}>
              {teamLabel}
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* Actions */}
      <div className="z-10 w-full px-[18px] pt-3 flex-shrink-0 flex flex-col gap-3" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 16px)' }}>
        {revealed && !confirmed && (
          <GoldCTA label="I know my role" onClick={confirmRole} />
        )}

        {confirmed && (
          <div className="text-center py-2">
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#c9a84c' }}>
              Waiting for everyone…
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 4 }}>
              {Object.values(gameState.players).filter(p => p.roleRevealed).length} / {Object.values(gameState.players).length} ready
            </p>
          </div>
        )}

        {isSoloMode && !allConfirmed && (
          <button className="btn-secondary py-3 text-sm w-full" onClick={confirmAll}>
            ✓ Auto-confirm all roles (solo)
          </button>
        )}

        {amHost && allConfirmed && (
          <GoldCTA
            label={starting ? 'Starting night…' : '🌙 Begin First Night'}
            onClick={startFirstNight}
            disabled={starting}
          />
        )}

      </div>
    </div>
  )
}
