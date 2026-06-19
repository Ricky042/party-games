import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { NightAction } from '../components/NightAction'
import { endNight, resolveAllNightChoices, resolveRavenKeeper } from '../utils/gameLogic'
import { RolePanelButton } from '../components/RolePanel'
import { GameState } from '../types/game'

type GameHook = ReturnType<typeof useGame>

export function NightScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, myPlayerId, amHost, updateGame, leaveGame, closeRoom } = game

  // ── ALL HOOKS UNCONDITIONALLY AT TOP ─────────────────────────────────────────
  const [timeLeft, setTimeLeft]         = useState<number | null>(null)
  const [dawnTimeLeft, setDawnTimeLeft] = useState<number | null>(null)
  const [showMenu, setShowMenu] = useState(false)
  const [busy, setBusy]         = useState(false)
  const resolvedRef  = useRef(false)
  const dawnFiredRef = useRef(false)
  const gameStateRef = useRef(gameState)
  const amHostRef    = useRef(amHost)
  useEffect(() => { gameStateRef.current = gameState })
  useEffect(() => { amHostRef.current    = amHost })

  // Safely derive values (optional-chain so hooks work before null check)
  const nightTimerEndsAt = gameState?.nightTimerEndsAt ?? null
  const dawnTimerEndsAt  = gameState?.dawnTimerEndsAt  ?? null
  const nightResolved    = gameState?.nightResolved    ?? false
  const nightActors      = gameState?.nightActors      ?? []
  const nightChoices     = gameState?.nightChoices     ?? {}
  const nightInfoMap     = gameState?.nightInfoMap     ?? {}
  const myInfo           = myPlayerId ? nightInfoMap[myPlayerId]           : undefined
  const myEvilInfo       = myPlayerId ? nightInfoMap[`evil_${myPlayerId}`] : undefined
  const hasMyChoice      = myPlayerId ? nightActors.includes(myPlayerId)   : false
  const hasSubmitted     = myPlayerId ? myPlayerId in nightChoices         : false

  // Night timer countdown — host auto-resolves when timer hits 0
  useEffect(() => {
    if (!nightTimerEndsAt || nightResolved) { setTimeLeft(null); return }
    resolvedRef.current = false

    const tick = () => {
      const left = Math.max(0, Math.ceil((nightTimerEndsAt - Date.now()) / 1000))
      setTimeLeft(left)
      if (left === 0 && amHostRef.current && !resolvedRef.current) {
        const gs = gameStateRef.current
        if (!gs || gs.nightResolved) return
        resolvedRef.current = true
        const updates = resolveAllNightChoices(gs)
        updateGame(updates as Partial<GameState>).catch(() => { resolvedRef.current = false })
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nightTimerEndsAt, nightResolved])

  // Host auto-resolves early when all active players have submitted
  useEffect(() => {
    if (!amHost || nightResolved || nightActors.length === 0 || resolvedRef.current) return
    const allIn = nightActors.every(id => id in nightChoices)
    if (!allIn) return
    const gs = gameStateRef.current
    if (!gs || gs.nightResolved) return
    resolvedRef.current = true
    const updates = resolveAllNightChoices(gs)
    updateGame(updates as Partial<GameState>).catch(() => { resolvedRef.current = false })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(nightChoices), nightActors.join(','), amHost, nightResolved])

  // Dawn auto-break — 7-second countdown after night resolves
  useEffect(() => {
    if (!dawnTimerEndsAt || !nightResolved) { setDawnTimeLeft(null); dawnFiredRef.current = false; return }

    const tick = () => {
      const left = Math.max(0, Math.ceil((dawnTimerEndsAt - Date.now()) / 1000))
      setDawnTimeLeft(left)
      if (left === 0 && amHostRef.current && !dawnFiredRef.current) {
        dawnFiredRef.current = true
        const gs = gameStateRef.current
        if (!gs) return
        updateGame(endNight(gs) as Partial<GameState>).catch(() => { dawnFiredRef.current = false })
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dawnTimerEndsAt, nightResolved])

  // ── CONDITIONAL RETURNS AFTER ALL HOOKS ─────────────────────────────────────
  if (!gameState || !myPlayer) return null

  const isRKPrompt  = gameState.ravenKeeperPromptId === myPlayerId && !gameState.ravenKeeperChoiceId
  const nightNumber = gameState.dayNumber + 1
  const submitCount = nightActors.filter(id => id in nightChoices).length

  // Submit this player's night choice
  async function handleSubmitChoice(t1: string, t2?: string) {
    await updateGame({
      nightChoices: { [myPlayerId]: { t1, t2: t2 ?? null } }
    } as unknown as Partial<GameState>)
  }

  // Ravenkeeper submits their post-death choice
  async function handleRKChoice(targetId: string) {
    if (!gameState) return
    const updates = resolveRavenKeeper(gameState, myPlayerId, targetId)
    await updateGame(updates as Partial<GameState>)
  }

  // Host manually triggers early resolution
  async function handleResolveNow() {
    if (!gameState || resolvedRef.current || busy) return
    setBusy(true)
    resolvedRef.current = true
    try {
      const updates = resolveAllNightChoices(gameState)
      await updateGame(updates as Partial<GameState>)
    } catch { resolvedRef.current = false } finally { setBusy(false) }
  }

  // Host ends night and transitions to day (also used for manual skip)
  async function handleDawnBreaks() {
    if (!gameState || busy || dawnFiredRef.current) return
    dawnFiredRef.current = true
    setBusy(true)
    try {
      await updateGame(endNight(gameState) as Partial<GameState>)
    } catch { dawnFiredRef.current = false } finally { setBusy(false) }
  }

  const killedPlayers = (gameState.killedLastNightIds ?? [])
    .map(id => gameState.players[id])
    .filter(Boolean)

  const allPlayersForChoice = Object.values(gameState.players).filter(p => p.alive && p.id !== myPlayerId)

  // ── Menu overlay ────────────────────────────────────────────────────────────
  const menuOverlay = showMenu && (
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
  )

  // ── RESULTS PHASE ───────────────────────────────────────────────────────────
  if (nightResolved) {
    const myWasDead = (gameState.killedLastNightIds ?? []).includes(myPlayerId)
    // Show the final resolved info: FT now has yesno, others unchanged
    const myFinalInfo = nightInfoMap[myPlayerId]

    return (
      <div className="night-overlay animate-fade-in">
        <div className="stars" />
        <button className="fixed top-4 right-4 z-40 w-10 h-10 rounded-full bg-night-card/80 border border-night-border flex items-center justify-center text-muted/60"
                onClick={() => setShowMenu(true)}>⚙️</button>
        {menuOverlay}

        <div className="flex flex-col items-center gap-6 px-6 text-center z-10 w-full max-w-sm animate-slide-up">
          <div>
            <div className="text-5xl mb-2">🌅</div>
            <h2 className="text-gold font-gothic text-2xl">Dawn is Breaking…</h2>
          </div>

          {/* Deaths announcement */}
          {killedPlayers.length > 0 ? (
            <div className="card w-full border-blood/40 text-center">
              <p className="text-blood-light font-bold text-sm mb-2">Found dead at dawn:</p>
              {killedPlayers.map(p => (
                <div key={p.id} className="text-parchment font-gothic text-lg">
                  💀 {p.name}
                </div>
              ))}
            </div>
          ) : (
            <div className="card w-full text-center">
              <p className="text-parchment text-sm">No one died in the night.</p>
            </div>
          )}

          {/* Personal result */}
          {myWasDead && (
            <div className="card w-full border-blood/50 text-center">
              <p className="text-blood-light font-bold">💀 You were killed last night</p>
              <p className="text-muted text-sm mt-1">You still have a ghost vote — use it wisely.</p>
            </div>
          )}

          {myEvilInfo && (
            <NightAction role={myPlayer.displayRole} info={myEvilInfo} players={[]} submitted />
          )}

          {myFinalInfo && myFinalInfo.kind !== 'chooseTarget' && myFinalInfo.kind !== 'chooseTwoTargets' && (
            <NightAction role={myPlayer.displayRole} info={myFinalInfo} players={[]} submitted />
          )}

          {(myFinalInfo?.kind === 'chooseTarget' || myFinalInfo?.kind === 'chooseTwoTargets') && (
            <div className="card w-full text-center">
              <p className="text-green-400 font-bold text-sm">✓ Your action was submitted</p>
              <p className="text-muted text-xs mt-1">The Storyteller will resolve the outcome.</p>
            </div>
          )}

          <RolePanelButton myPlayer={myPlayer} nightLog={gameState.nightLog?.[myPlayerId] ?? []} />

          <div className="flex flex-col items-center gap-3 w-full">
            {dawnTimeLeft !== null && dawnTimeLeft > 0 && (
              <div className="text-center">
                <p className="text-muted/60 text-xs uppercase tracking-widest">Day begins in</p>
                <p className={`font-gothic text-5xl font-bold tabular-nums mt-1 ${dawnTimeLeft <= 3 ? 'text-amber-400 animate-pulse' : 'text-gold'}`}>
                  {dawnTimeLeft}s
                </p>
              </div>
            )}
            {amHost && (
              <button className="btn-secondary py-2 px-8 text-sm" onClick={handleDawnBreaks} disabled={busy}>
                {busy ? 'Transitioning…' : '☀️ Skip to Day'}
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  // ── RAVENKEEPER PROMPT (between resolution and results) ─────────────────────
  if (gameState.ravenKeeperPromptId && !gameState.ravenKeeperChoiceId) {
    if (isRKPrompt) {
      return (
        <div className="night-overlay animate-fade-in">
          <div className="stars" />
          <button className="fixed top-4 right-4 z-40 w-10 h-10 rounded-full bg-night-card/80 border border-night-border flex items-center justify-center text-muted/60"
                  onClick={() => setShowMenu(true)}>⚙️</button>
          {menuOverlay}
          <NightAction
            role="ravenkeeper"
            info={{ kind: 'chooseTarget', prompt: 'You have died tonight. Choose a player to learn their character.' }}
            players={Object.values(gameState.players).filter(p => p.id !== myPlayerId)}
            onSubmitOne={handleRKChoice}
          />
        </div>
      )
    }
    return (
      <div className="night-overlay animate-fade-in">
        <div className="stars" />
        <div className="flex flex-col items-center gap-8 px-6 text-center z-10">
          <div className="text-8xl animate-pulse-slow">🌙</div>
          <div>
            <h2 className="text-gold font-gothic text-2xl">Night resolving…</h2>
            <p className="text-muted mt-2">Please wait quietly.</p>
          </div>
        </div>
      </div>
    )
  }

  // ── INPUT PHASE ─────────────────────────────────────────────────────────────
  // Empath's count depends on who dies this night — suppress it until results phase
  const isPostResolutionRole = myPlayer.displayRole === 'empath'
  const showPassiveInfo = Boolean(myInfo && !hasMyChoice && !isPostResolutionRole)
  const showSleepScreen = !myEvilInfo && !showPassiveInfo && !isPostResolutionRole && !hasMyChoice

  return (
    <div className="night-overlay animate-fade-in">
      <div className="stars" />
      <button className="fixed top-4 right-4 z-40 w-10 h-10 rounded-full bg-night-card/80 border border-night-border flex items-center justify-center text-muted/60"
              onClick={() => setShowMenu(true)}>⚙️</button>
      {menuOverlay}

      {/* Timer — always visible at top when not resolved */}
      {timeLeft !== null && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className={`font-gothic text-4xl font-bold tabular-nums ${timeLeft <= 5 ? 'text-red-400 animate-pulse' : timeLeft <= 10 ? 'text-amber-400' : 'text-gold'}`}>
            {timeLeft}s
          </div>
        </div>
      )}

      <div className="flex flex-col items-center gap-6 px-6 w-full max-w-sm z-10 pt-12 pb-32">

        {/* Night header */}
        <div className="text-center">
          <div className="text-5xl">🌙</div>
          <h2 className="text-gold font-gothic text-xl mt-1">Night {nightNumber}</h2>
          <p className="text-muted text-xs mt-0.5">Act simultaneously — the timer decides.</p>
        </div>

        {/* Evil reveal card */}
        {myEvilInfo && (
          <NightAction
            role={myPlayer.displayRole}
            info={myEvilInfo}
            players={[]}
            timeLeft={timeLeft}
          />
        )}

        {/* My night action / info */}
        {myInfo && hasMyChoice && !hasSubmitted && (
          <NightAction
            role={myPlayer.displayRole}
            info={myInfo}
            players={allPlayersForChoice}
            timeLeft={timeLeft}
            submitted={false}
            onSubmitOne={(id) => handleSubmitChoice(id)}
            onSubmitTwo={(id1, id2) => handleSubmitChoice(id1, id2)}
          />
        )}

        {myInfo && hasMyChoice && hasSubmitted && (
          <NightAction
            role={myPlayer.displayRole}
            info={myInfo}
            players={allPlayersForChoice}
            timeLeft={timeLeft}
            submitted={true}
          />
        )}

        {/* Passive info (no active choice, reveals immediately — e.g. Washerwoman, Chef) */}
        {showPassiveInfo && (
          <NightAction
            role={myPlayer.displayRole}
            info={myInfo!}
            players={[]}
            timeLeft={timeLeft}
          />
        )}

        {/* Post-resolution roles wait until dawn — their result depends on night actions */}
        {isPostResolutionRole && (
          <div className="card w-full text-center border-gold/20">
            <p className="text-3xl mb-2">🌙</p>
            <p className="text-gold/80 font-gothic text-lg">Waiting for dawn…</p>
            <p className="text-muted text-sm mt-1">Night events may change your result.</p>
            <p className="text-muted/60 text-xs mt-1">Your count will be revealed when the night resolves.</p>
          </div>
        )}

        {/* Sleep screen for players with no info this night */}
        {showSleepScreen && (
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="text-6xl animate-pulse-slow">💤</div>
            <div>
              <p className="text-gold font-gothic text-xl">Sleep…</p>
              <p className="text-muted text-sm mt-1">Close your eyes and wait quietly.</p>
            </div>
            <RolePanelButton myPlayer={myPlayer} nightLog={gameState.nightLog?.[myPlayerId] ?? []} />
          </div>
        )}
      </div>

      {/* Host controls — pinned to bottom */}
      {amHost && (
        <div className="fixed bottom-6 left-4 right-4 flex flex-col gap-2 z-20 max-w-sm mx-auto">
          <div className="card text-center py-2">
            <p className="text-muted text-xs">
              {nightActors.length === 0
                ? 'No active choices this night'
                : `${submitCount} / ${nightActors.length} players submitted`}
            </p>
          </div>
          <button
            className="btn-secondary py-3 text-sm"
            onClick={handleResolveNow}
            disabled={busy || resolvedRef.current}
          >
            {busy ? 'Resolving…' : '⚡ Resolve Now'}
          </button>
        </div>
      )}
    </div>
  )
}
