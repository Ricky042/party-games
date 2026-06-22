import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ROLES } from '../data/roles'
import { startNight } from '../utils/gameLogic'
import { StatusBar, HomeIndicator, GoldCTA } from '../components/shared'

type GameHook = ReturnType<typeof useGame>

const BG_ROLE = 'radial-gradient(ellipse 120% 100% at 50% 100%, #280810, #060108 60%)'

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
    await updateGame({
      players: { ...gameState.players, [myPlayer.id]: { ...myPlayer, roleRevealed: true } }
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
    } finally { setStarting(false) }
  }

  return (
    <div className="min-h-dvh flex flex-col items-center relative overflow-hidden" style={{ background: BG_ROLE }}>
      {/* Red radial glow from bottom */}
      <div className="absolute inset-0 pointer-events-none animate-red-radiate" style={{
        background: 'radial-gradient(ellipse 80% 50% at 50% 100%, rgba(139,26,26,.35), transparent 70%)',
      }} />

      <button
        className="fixed top-[60px] right-4 z-40 w-10 h-10 rounded-full flex items-center justify-center"
        style={{ background: 'rgba(28,18,56,.8)', border: '1px solid rgba(201,168,76,.2)' }}
        onClick={() => setShowMenu(true)}
      >⚙️</button>

      {showMenu && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center" onClick={() => setShowMenu(false)}>
          <div className="w-full max-w-sm rounded-t-[22px] p-6 flex flex-col gap-3"
               style={{ background: '#1c1238', border: '1px solid rgba(201,168,76,.2)' }}
               onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', textAlign: 'center', letterSpacing: 3, textTransform: 'uppercase' }}>Options</p>
            <button className="btn-secondary py-3 text-sm" onClick={() => { setShowMenu(false); leaveGame() }}>← Leave Game</button>
            {amHost && <button className="btn-danger py-3 text-sm" onClick={() => { setShowMenu(false); closeRoom() }}>✕ Close Room for Everyone</button>}
            <button className="text-muted text-sm py-2" onClick={() => setShowMenu(false)}>Cancel</button>
          </div>
        </div>
      )}

      <StatusBar bg="#060108" />

      <p className="z-10 mt-4 mb-0" style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 4, color: '#8878a8', textTransform: 'uppercase' }}>
        Your Role for Tonight
      </p>

      {/* Role card */}
      <div className="z-10 mt-5 mx-[18px] relative" style={{ width: 238, perspective: '1000px' }}>
        <div
          className="relative cursor-pointer select-none"
          style={{
            transformStyle: 'preserve-3d',
            transition: 'transform 0.6s',
            transform: revealed ? 'rotateY(180deg)' : 'rotateY(0)',
            height: 320,
          }}
          onClick={() => !revealed && setRevealed(true)}
        >
          {/* Card back */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-4"
            style={{
              backfaceVisibility: 'hidden',
              borderRadius: 18,
              background: 'linear-gradient(175deg, #1e0c14, #10060a)',
              border: '1px solid rgba(201,168,76,.4)',
              boxShadow: '0 20px 50px rgba(0,0,0,.7)',
            }}
          >
            <div className="text-6xl">🕰️</div>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 16, color: '#c9a84c' }}>Tap to reveal</p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>Make sure no one is looking</p>
          </div>

          {/* Card front */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-5 text-center"
            style={{
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
              borderRadius: 18,
              background: 'linear-gradient(175deg, #1e0c14, #10060a)',
              border: `1px solid rgba(201,168,76,.55)`,
              boxShadow: `0 20px 50px rgba(0,0,0,.7), 0 0 40px ${isEvil ? 'rgba(139,26,26,.4)' : 'rgba(201,168,76,.15)'}`,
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
              width: 78, height: 78, borderRadius: '50%',
              background: 'radial-gradient(#2a0a0a, #140404)',
              border: `2px solid ${tokenBorderColor}`,
              boxShadow: tokenGlow,
              fontSize: 38,
            }}>
              {roleEmoji}
            </div>

            <div>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 26, letterSpacing: 2, color: '#f0dca0' }}>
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

      {/* Actions */}
      <div className="z-10 w-full px-[18px] mt-auto pt-5 flex flex-col gap-3">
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

        {revealed && (
          <p className="text-center" style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: 'rgba(201,168,76,.6)' }}>
            Show abilities ›
          </p>
        )}
      </div>

      <div style={{ height: 30 }} />
      <HomeIndicator />
    </div>
  )
}
