import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { NightAction } from '../components/NightAction'
import { endNight, resolveAllNightChoices, resolveRavenKeeper } from '../utils/gameLogic'
import { RolePanelButton } from '../components/RolePanel'
import { GameState } from '../types/game'
import { StatusBar, HomeIndicator } from '../components/shared'

type GameHook = ReturnType<typeof useGame>

const BG_NIGHT = 'radial-gradient(ellipse 120% 80% at 50% -10%, #0e1028 0%, #060810 55%)'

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

  // Dawn countdown
  useEffect(() => {
    if (!dawnTimerEndsAt || !nightResolved) { setDawnTimeLeft(null); dawnFiredRef.current = false; return }
    const tick = () => {
      const left = Math.max(0, Math.ceil((dawnTimerEndsAt - Date.now()) / 1000))
      setDawnTimeLeft(left)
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

  async function handleSubmitChoice(t1: string, t2?: string) {
    await updateGame({
      nightChoices: { [myPlayerId]: { t1, t2: t2 ?? null } }
    } as unknown as Partial<GameState>)
  }

  async function handleRKChoice(targetId: string) {
    if (!gameState) return
    const updates = resolveRavenKeeper(gameState, myPlayerId, targetId)
    await updateGame(updates as Partial<GameState>)
  }

  async function handleResolveNow() {
    if (!gameState || resolvedRef.current || busy) return
    setBusy(true)
    resolvedRef.current = true
    try {
      const updates = resolveAllNightChoices(gameState)
      await updateGame(updates as Partial<GameState>)
    } catch { resolvedRef.current = false } finally { setBusy(false) }
  }

  async function handleDawnBreaks() {
    if (!gameState || busy || dawnFiredRef.current) return
    dawnFiredRef.current = true
    setBusy(true)
    try {
      await updateGame(endNight(gameState) as Partial<GameState>)
    } catch { dawnFiredRef.current = false } finally { setBusy(false) }
  }

  const killedPlayers = (gameState.killedLastNightIds ?? [])
    .map(id => gameState.players[id]).filter(Boolean)

  const isImp = myPlayer.role === 'imp' || gameState.impOwnerId === myPlayerId
  const allPlayersForChoice = Object.values(gameState.players).filter(p => p.alive && (isImp || p.id !== myPlayerId))

  const menuOverlay = showMenu && (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center"
         onClick={() => setShowMenu(false)}>
      <div className="w-full max-w-sm rounded-t-[22px] p-6 flex flex-col gap-3"
           style={{ background: '#1c1238', border: '1px solid rgba(201,168,76,.2)' }}
           onClick={e => e.stopPropagation()}>
        <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', textAlign: 'center', letterSpacing: 3, textTransform: 'uppercase' }}>Options</p>
        <button className="btn-secondary py-3 text-sm" onClick={() => { setShowMenu(false); leaveGame() }}>← Leave Game</button>
        {amHost && <button className="btn-danger py-3 text-sm" onClick={() => { setShowMenu(false); closeRoom() }}>✕ Close Room for Everyone</button>}
        <button className="text-muted text-sm py-2" onClick={() => setShowMenu(false)}>Cancel</button>
      </div>
    </div>
  )

  // ── RESULTS / DAWN PHASE ────────────────────────────────────────────────────
  if (nightResolved) {
    const myWasDead    = (gameState.killedLastNightIds ?? []).includes(myPlayerId)
    const myFinalInfo  = nightInfoMap[myPlayerId]

    return (
      <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_NIGHT }}>
        {/* Blue moonlit glow from top */}
        <div className="absolute inset-0 pointer-events-none" style={{
          background: 'radial-gradient(ellipse 80% 50% at 50% 0%, rgba(46,80,180,.18), transparent 65%)',
        }} />

        <button className="fixed top-[60px] right-4 z-40 w-10 h-10 rounded-full flex items-center justify-center"
                style={{ background: 'rgba(14,16,40,.8)', border: '1px solid rgba(100,110,200,.25)' }}
                onClick={() => setShowMenu(true)}>⚙️</button>
        {menuOverlay}

        <StatusBar bg="#060810" />

        <div className="flex-1 flex flex-col items-center gap-5 px-[18px] pt-3 z-10 w-full overflow-y-auto pb-6">
          {/* Dawn header */}
          <div className="text-center">
            <div style={{ fontSize: 44 }}>🌅</div>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, color: '#e8d5b0', letterSpacing: 2, marginTop: 4 }}>
              Dawn is Breaking…
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8', marginTop: 2 }}>☽ · · · · ·</p>
          </div>

          {/* Deaths */}
          {killedPlayers.length > 0 ? (
            <div className="w-full rounded-[14px] p-4 text-center" style={{ background: 'rgba(100,14,14,.18)', border: '1px solid rgba(239,68,68,.22)' }}>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: '#f87171', letterSpacing: 2, marginBottom: 8 }}>FOUND DEAD AT DAWN</p>
              {killedPlayers.map(p => (
                <div key={p.id} style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 17, color: '#f0dca0' }}>💀 {p.name}</div>
              ))}
            </div>
          ) : (
            <div className="w-full rounded-[14px] p-4 text-center" style={{ background: 'rgba(14,16,40,.6)', border: '1px solid rgba(46,125,212,.2)' }}>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#9fc3ee' }}>No one died in the night</p>
            </div>
          )}

          {myWasDead && (
            <div className="w-full rounded-[14px] p-4 text-center" style={{ background: 'rgba(100,14,14,.25)', border: '1px solid rgba(239,68,68,.4)' }}>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#f87171' }}>💀 You were killed last night</p>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 4 }}>You still have a ghost vote — use it wisely.</p>
            </div>
          )}

          {isRKPrompt && (
            <NightAction
              role="ravenkeeper"
              info={{ kind: 'chooseTarget', prompt: 'You have died tonight. Choose a player to learn their character.' }}
              players={Object.values(gameState.players).filter(p => p.id !== myPlayerId)}
              onSubmitOne={handleRKChoice}
            />
          )}

          {myEvilInfo && (
            <NightAction role={myPlayer.displayRole} info={myEvilInfo} players={[]} />
          )}

          {myFinalInfo && myFinalInfo.kind !== 'chooseTarget' && myFinalInfo.kind !== 'chooseTwoTargets' && (
            <NightAction role={myPlayer.displayRole} info={myFinalInfo} players={[]} />
          )}

          {(myFinalInfo?.kind === 'chooseTarget' || myFinalInfo?.kind === 'chooseTwoTargets') && (
            <div className="w-full rounded-[14px] p-4 text-center" style={{ background: 'rgba(14,16,40,.5)', border: '1px solid rgba(100,110,200,.2)' }}>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>⏰ You did not submit an action in time.</p>
            </div>
          )}

          <RolePanelButton myPlayer={myPlayer} nightLog={gameState.nightLog?.[myPlayerId] ?? []} />

          {/* Dawn timer + break day */}
          <div className="flex flex-col items-center gap-3 w-full mt-2">
            {dawnTimeLeft !== null && dawnTimeLeft > 0 ? (
              <div className="text-center">
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: 'rgba(136,120,168,.6)', textTransform: 'uppercase' }}>Results clear in</p>
                <p className={`tabular-nums mt-1 animate-timer-pulse ${dawnTimeLeft <= 3 ? 'text-amber-400' : ''}`}
                   style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 48, color: dawnTimeLeft <= 3 ? undefined : '#e2c97e' }}>
                  {dawnTimeLeft}s
                </p>
              </div>
            ) : (
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.6)', textAlign: 'center' }}>
                {amHost ? '— Ready to break day —' : '— Waiting for host to call day —'}
              </p>
            )}
            {amHost && (
              <button
                className={`py-3 px-8 rounded-[14px] font-bold transition-all touch-manipulation ${dawnTimeLeft === 0 ? 'btn-primary' : 'btn-secondary'}`}
                onClick={handleDawnBreaks}
                disabled={busy}
              >
                {busy ? 'Transitioning…' : '☀️ Break Day'}
              </button>
            )}
          </div>
        </div>

        <HomeIndicator />
      </div>
    )
  }

  // ── INPUT PHASE ─────────────────────────────────────────────────────────────
  const showPassiveInfo = false
  const showSleepScreen = !myEvilInfo && !hasMyChoice

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: BG_NIGHT }}>
      {/* Blue moonlit glow from top */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 80% 50% at 50% 0%, rgba(46,80,180,.18), transparent 65%)',
      }} />

      <button className="fixed top-[60px] right-4 z-40 w-10 h-10 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(14,16,40,.8)', border: '1px solid rgba(100,110,200,.25)' }}
              onClick={() => setShowMenu(true)}>⚙️</button>
      {menuOverlay}

      <StatusBar bg="#060810" />

      {/* Timer circle — top center */}
      {timeLeft !== null && (
        <div className="absolute left-1/2 -translate-x-1/2 z-30 flex flex-col items-center"
             style={{ top: 80 }}>
          <div className="flex flex-col items-center justify-center"
               style={{
                 width: 94, height: 94, borderRadius: '50%',
                 border: `2px solid ${timeLeft <= 5 ? 'rgba(239,68,68,.7)' : 'rgba(201,168,76,.35)'}`,
                 background: 'rgba(14,16,40,.6)',
                 boxShadow: timeLeft <= 5 ? '0 0 24px rgba(239,68,68,.35)' : '0 0 24px rgba(100,110,200,.2)',
               }}>
            <span className={`tabular-nums animate-timer-pulse`}
                  style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 38, color: timeLeft <= 5 ? '#ef4444' : '#e2c97e', lineHeight: 1 }}>
              {timeLeft}
            </span>
            <span style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 1, color: '#8878a8' }}>seconds</span>
          </div>
        </div>
      )}

      <div className={`flex-1 flex flex-col items-center gap-5 px-[18px] w-full z-10 overflow-y-auto ${timeLeft !== null ? 'pt-[196px]' : 'pt-6'} ${amHost ? 'pb-52' : 'pb-28'}`}>
        {/* Night header */}
        <div className="text-center">
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 28, letterSpacing: 3, color: '#e8d5b0' }}>
            NIGHT {nightNumber}
          </p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, letterSpacing: 2, color: 'rgba(136,120,168,.7)', marginTop: 4 }}>
            ☽ · · · · ·
          </p>
          {timeLeft === null && (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.5)', marginTop: 4 }}>
              Act simultaneously — the timer decides.
            </p>
          )}
        </div>

        {/* Evil reveal */}
        {myEvilInfo && (
          <NightAction role={myPlayer.displayRole} info={myEvilInfo} players={[]} timeLeft={timeLeft} />
        )}

        {/* Night action — not submitted */}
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

        {/* Night action — submitted */}
        {myInfo && hasMyChoice && hasSubmitted && (
          <NightAction
            role={myPlayer.displayRole}
            info={myInfo}
            players={allPlayersForChoice}
            timeLeft={timeLeft}
            submitted={true}
          />
        )}

        {showPassiveInfo && (
          <NightAction role={myPlayer.displayRole} info={myInfo!} players={[]} timeLeft={timeLeft} />
        )}

        {/* Sleep screen */}
        {showSleepScreen && (
          <div className="flex flex-col items-center gap-4 text-center mt-8">
            <div className="text-6xl animate-pulse">💤</div>
            <div>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 20, color: '#e2c97e' }}>Sleep…</p>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 6 }}>Close your eyes and wait quietly.</p>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.5)', marginTop: 4 }}>Ability results (if any) reveal at dawn.</p>
            </div>
            <RolePanelButton myPlayer={myPlayer} nightLog={gameState.nightLog?.[myPlayerId] ?? []} />
          </div>
        )}
      </div>

      {/* Host controls */}
      {amHost && (
        <div className="fixed bottom-6 left-4 right-4 flex flex-col gap-2 z-20 max-w-sm mx-auto">
          <div className="rounded-[14px] p-3 text-center"
               style={{ background: 'rgba(14,16,40,.85)', border: '1px solid rgba(100,110,200,.2)' }}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>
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

      <HomeIndicator />
    </div>
  )
}
