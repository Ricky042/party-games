import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { NightAction } from '../components/NightAction'
import { endNight, resolveNightAction } from '../utils/gameLogic'
import { ROLES } from '../data/roles'
import { RolePanelButton } from '../components/RolePanel'

type GameHook = ReturnType<typeof useGame>

export function NightScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, myPlayerId, amHost, updateGame, leaveGame, closeRoom } = game
  const [advancing, setAdvancing] = useState(false)
  const [showMenu, setShowMenu]   = useState(false)

  if (!gameState || !myPlayer) return null

  const { nightActors, nightStep, nightInfoMap } = gameState
  const currentActor = nightActors[nightStep] ?? null
  const isMyTurn =
    currentActor === myPlayerId ||
    (currentActor === 'EVIL_REVEAL' && ROLES[myPlayer.role].alignment === 'evil') ||
    (currentActor === 'RAVENKEEPER_CONDITIONAL' && gameState.ravenKeeperPromptId === myPlayerId)

  // Ravenkeeper special prompt
  const isRKPrompt = gameState.ravenKeeperPromptId === myPlayerId && !gameState.ravenKeeperChoiceId

  const myInfo = nightInfoMap[myPlayerId]
  const myEvilInfo = nightInfoMap[`evil_${myPlayerId}`]

  async function advanceStep(updates?: Parameters<typeof updateGame>[0]) {
    if (!gameState) return
    setAdvancing(true)
    try {
      const nextStep = nightStep + 1

      if (updates) await updateGame(updates)

      // Check if night is over
      if (nextStep >= nightActors.length && !gameState.ravenKeeperPromptId) {
        const endUpdates = endNight(gameState)
        await updateGame({ ...updates, ...endUpdates, nightStep: nextStep } as Parameters<typeof updateGame>[0])
      } else {
        await updateGame({ nightStep: nextStep } as Parameters<typeof updateGame>[0])
      }
    } finally {
      setAdvancing(false)
    }
  }

  async function handleSubmitAction(targetId?: string, target2Id?: string) {
    if (!gameState || !myPlayer) return
    const updates = resolveNightAction(gameState, myPlayerId, targetId ?? null, target2Id ?? null)
    // After Imp resolves, check if night should continue or if RK needs to wake
    if (gameState.ravenKeeperPromptId) {
      await updateGame(updates as Parameters<typeof updateGame>[0])
      // Don't advance — wait for RK to act
    } else {
      await advanceStep(updates as Parameters<typeof updateGame>[0])
    }
  }

  async function handleRKChoice(targetId: string) {
    if (!gameState || !myPlayer) return
    const updates = resolveNightAction(gameState, myPlayerId, targetId)
    // Advance past RK step
    const endUpdates = endNight({ ...gameState, ...updates } as typeof gameState)
    await updateGame({ ...updates, ...endUpdates } as Parameters<typeof updateGame>[0])
  }

  async function handleEndNight() {
    if (!gameState) return
    setAdvancing(true)
    try {
      const updates = endNight(gameState)
      await updateGame(updates as Parameters<typeof updateGame>[0])
    } finally {
      setAdvancing(false)
    }
  }

  const stepsTotal = nightActors.length
  const stepsLeft  = stepsTotal - nightStep

  return (
    <div className="night-overlay animate-fade-in">
      <div className="stars" />

      {/* ⚙️ Menu button */}
      <button
        className="fixed top-4 right-4 z-40 w-10 h-10 rounded-full bg-night-card/80 border border-night-border flex items-center justify-center text-muted/60"
        onClick={() => setShowMenu(true)}
      >⚙️</button>

      {showMenu && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center"
             onClick={() => setShowMenu(false)}>
          <div className="w-full max-w-sm bg-night-card border-t border-night-border rounded-t-2xl p-6 flex flex-col gap-3"
               onClick={e => e.stopPropagation()}>
            <p className="text-muted text-xs text-center uppercase tracking-widest mb-1">Options</p>
            <button className="btn-secondary py-3 text-sm" onClick={() => { setShowMenu(false); leaveGame() }}>
              ← Leave Game
            </button>
            {amHost && (
              <button className="btn-danger py-3 text-sm" onClick={() => { setShowMenu(false); closeRoom() }}>
                ✕ Close Room for Everyone
              </button>
            )}
            <button className="text-muted text-sm py-2" onClick={() => setShowMenu(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* ── Ravenkeeper prompt ──────────────────────────────────── */}
      {isRKPrompt && (
        <NightAction
          role="ravenkeeper"
          info={{ kind: 'chooseTarget', prompt: 'You have died tonight. Choose a player to learn their character.' }}
          players={Object.values(gameState.players).filter(p => p.id !== myPlayerId)}
          onSubmitOne={handleRKChoice}
          isMyTurn={true}
        />
      )}

      {/* ── My turn ─────────────────────────────────────────────── */}
      {isMyTurn && !isRKPrompt && (currentActor === 'EVIL_REVEAL' ? myEvilInfo : myInfo) && (
        <NightAction
          role={myPlayer.displayRole}
          info={currentActor === 'EVIL_REVEAL' ? myEvilInfo! : myInfo!}
          players={Object.values(gameState.players).filter(p => p.alive && p.id !== myPlayerId)}
          onSubmitOne={(id) => handleSubmitAction(id)}
          onSubmitTwo={(id1, id2) => handleSubmitAction(id1, id2)}
          onAcknowledge={() => advanceStep()}
          isMyTurn={true}
          advancing={advancing}
        />
      )}

      {/* ── Sleep screen ─────────────────────────────────────────── */}
      {(!isMyTurn || (!myInfo && currentActor !== 'EVIL_REVEAL')) && !isRKPrompt && (
        <div className="flex flex-col items-center gap-8 px-6 text-center z-10">
          <div className="text-8xl animate-pulse-slow">🌙</div>
          <div>
            <h2 className="text-gold font-gothic text-2xl">Night has fallen</h2>
            <p className="text-muted mt-2">Close your eyes and wait quietly…</p>
          </div>
          <RolePanelButton
            myPlayer={myPlayer}
            nightLog={gameState.nightLog?.[myPlayerId] ?? []}
          />

          {/* Host controls */}
          {amHost && (
            <div className="fixed bottom-8 left-4 right-4 flex flex-col gap-2 z-20">
              <div className="card text-center">
                <p className="text-muted text-xs mb-1">Night progress</p>
                <p className="text-parchment text-sm">
                  Step {Math.min(nightStep + 1, stepsTotal)} of {stepsTotal}
                  {stepsLeft <= 0 ? ' — all done' : ''}
                </p>
              </div>
              {stepsLeft <= 0 && (
                <button
                  className="btn-primary"
                  onClick={handleEndNight}
                  disabled={advancing}
                >
                  {advancing ? 'Processing…' : '☀️ Dawn Breaks'}
                </button>
              )}
              <button
                className="btn-secondary text-sm py-2"
                onClick={() => advanceStep()}
                disabled={advancing || stepsLeft <= 0}
              >
                Skip current step ›
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
