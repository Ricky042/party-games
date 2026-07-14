import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ROLES } from '../data/roles'
import { GoldCTA, PLAYER_COLORS, SignalTopBar } from '../components/shared'
import { resetToLobby } from '../utils/gameLogic'
import { GameState } from '../types/game'

type GameHook = ReturnType<typeof useGame>

export function WinScreen({ game }: { game: GameHook }) {
  const { gameState, amHost, updateGame, leaveGame, closeRoom } = game
  const [busy, setBusy] = useState(false)

  if (!gameState) return null

  const isGoodWin = gameState.winner === 'good'
  const seatOrder = gameState.seatOrder ?? Object.keys(gameState.players)
  const players   = seatOrder.map(id => gameState.players[id]).filter(Boolean)
  const evilTeam  = players.filter(p => ROLES[p.role].alignment === 'evil')
  const goodTeam  = players.filter(p => ROLES[p.role].alignment === 'good')

  const winTeamLabel = isGoodWin ? 'GOOD' : 'EVIL'
  const bloomColor   = isGoodWin ? 'rgba(46,125,212,.28)' : 'rgba(180,18,18,.28)'
  const flavorText   = isGoodWin
    ? 'The forces of good have prevailed.'
    : 'The Demon feasts on the souls of the innocent.'

  function playerColor(id: string) {
    const idx = seatOrder.indexOf(id)
    return PLAYER_COLORS[(idx >= 0 ? idx : 0) % PLAYER_COLORS.length]
  }

  async function handlePlayAgain() {
    if (!gameState || !amHost || busy) return
    setBusy(true)
    try { await updateGame(resetToLobby(gameState) as Partial<GameState>) }
    finally { setBusy(false) }
  }

  async function handleLeave() {
    await (amHost ? closeRoom() : leaveGame())
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden"
         style={{ background: '#060108', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="absolute inset-0 pointer-events-none" style={{
        background: `radial-gradient(ellipse 90% 70% at 50% 42%, ${bloomColor}, transparent 65%)`,
      }} />
      <div className="absolute inset-0 pointer-events-none" style={{
        background: isGoodWin
          ? 'radial-gradient(ellipse 80% 40% at 50% 100%, rgba(46,125,212,.18), transparent 70%)'
          : 'radial-gradient(ellipse 80% 40% at 50% 100%, rgba(139,26,26,.25), transparent 70%)',
      }} />

      {/* TopBar */}
      <div className="flex-shrink-0 pt-3 z-10">
        <SignalTopBar game="BOTC" phase="Game Over" />
      </div>

      {/* Hero */}
      <div className="flex-1 flex flex-col items-center justify-center z-10 gap-[4px] min-h-[180px] px-5">
        <p style={{ fontFamily: '"Cinzel Decorative", Georgia, serif', fontWeight: 700, fontSize: 'clamp(48px, 14.9vw, 64px)',
                    color: isGoodWin ? '#3b82f6' : '#ef4444', lineHeight: 1, letterSpacing: 2 }}>
          {winTeamLabel}
        </p>
        <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 'clamp(22px, 6.5vw, 28px)',
                    letterSpacing: 6, color: isGoodWin ? 'rgba(59,130,246,.6)' : 'rgba(239,68,68,.6)' }}>
          WINS
        </p>
        <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 13,
                    color: 'rgba(232,213,176,.45)', marginTop: 6, textAlign: 'center' }}>
          {gameState.winReason ?? flavorText}
        </p>
      </div>

      {/* Role list */}
      <div className="flex-shrink-0 z-10 px-[18px] overflow-y-auto" style={{ maxHeight: '45vh' }}>
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8',
                    textTransform: 'uppercase', marginBottom: 5 }}>
          ALL ROLES
        </p>
        <div className="flex flex-col" style={{ gap: 3 }}>
          {[...evilTeam, ...goodTeam].map(p => {
            const color = playerColor(p.id)
            const isDemon = ROLES[p.role].type === 'demon'
            const isEvil  = ROLES[p.role].alignment === 'evil'
            const isDrunk = p.role === 'drunk'
            const typeLabel = isDemon ? 'DEMON' : ROLES[p.role].type === 'minion' ? 'MINION' : isEvil ? 'EVIL' : 'GOOD'

            // Info the game assigns automatically and never surfaces to anyone during play —
            // worth a trivia note here since this is the only place it'll ever be seen.
            const isFTRedHerring = gameState.fortuneTellerRedHerringId === p.id
            const isCryptoMark   = gameState.cryptographerMarkedId === p.id
            const hiddenNote = isFTRedHerring
              ? "🔮 Showed as the Demon to the Fortune Teller all game"
              : isCryptoMark
              ? "🔒 Secretly marked for the Cryptographer's guess"
              : null

            return (
              <div key={p.id} style={{
                display: 'flex', flexDirection: 'column', justifyContent: 'center',
                minHeight: isDemon ? 48 : 44,
                padding: hiddenNote ? '7px 12px' : '0 12px',
                borderRadius: 8,
                borderLeft: isDemon ? '4px solid #ef4444' : `3px solid ${color}`,
                background: isDemon ? 'rgba(180,20,20,.08)' : 'rgba(255,255,255,.02)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  {isDemon && <span style={{ fontSize: 18, marginRight: 10, flexShrink: 0 }}>💀</span>}
                  <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#f0dca0', flex: 1 }}>
                    {p.name}{!p.alive ? ' ✝' : ''}
                  </span>
                  <span style={{ fontFamily: 'Georgia, serif', fontSize: 11,
                                 color: isDemon ? 'rgba(239,68,68,.8)' : 'rgba(136,120,168,.6)', marginRight: 8 }}>
                    The {ROLES[p.role].name}
                    {isDrunk ? ` (thought ${ROLES[p.displayRole].name})` : ''}
                  </span>
                  <div style={{
                    padding: '3px 8px', borderRadius: 4,
                    background: isEvil ? 'rgba(180,20,20,.2)' : 'rgba(34,197,94,.12)',
                    border: isEvil ? '1px solid rgba(239,68,68,.3)' : '1px solid rgba(34,197,94,.3)',
                    fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 1,
                    color: isEvil ? '#ef4444' : '#4ade80', flexShrink: 0,
                  }}>
                    {typeLabel}
                  </div>
                </div>
                {hiddenNote && (
                  <p style={{
                    fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 10.5,
                    color: '#c9a84c', marginTop: 3, marginLeft: isDemon ? 28 : 0,
                  }}>
                    {hiddenNote}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Bottom CTAs */}
      <div className="flex-shrink-0 z-10 px-[18px] pt-3 pb-4 flex flex-col gap-3">
        {amHost && <GoldCTA label={busy ? 'Resetting…' : '🔁 Play Again'} onClick={handlePlayAgain} disabled={busy} />}
        <button className="text-center py-2 touch-manipulation"
                style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.45)' }}
                onClick={handleLeave}>
          {amHost ? 'Close Room' : 'Leave Game'}
        </button>
      </div>
    </div>
  )
}
