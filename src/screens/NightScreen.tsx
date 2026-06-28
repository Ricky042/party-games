import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { NightAction } from '../components/NightAction'
import { endNight, resolveAllNightChoices, resolveMoonchildRevenge, resolveRavenKeeper } from '../utils/gameLogic'
import { RolePanelButton } from '../components/RolePanel'
import { GameState } from '../types/game'
import { SignalTopBar } from '../components/shared'

type GameHook = ReturnType<typeof useGame>

export function NightScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, myPlayerId, amHost, updateGame, leaveGame, closeRoom } = game

  // ── ALL HOOKS UNCONDITIONALLY AT TOP ─────────────────────────────────────────
  const [timeLeft, setTimeLeft]         = useState<number | null>(null)
  const [dawnTimeLeft, setDawnTimeLeft] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [fakeConfirmed, setFakeConfirmed] = useState(false)
  const resolvedRef  = useRef(false)
  const dawnFiredRef = useRef(false)
  const gameStateRef = useRef(gameState)
  const amHostRef    = useRef(amHost)
  useEffect(() => { gameStateRef.current = gameState })
  useEffect(() => { amHostRef.current    = amHost })
  // Reset fake confirmation each time a new night begins
  useEffect(() => { setFakeConfirmed(false) }, [gameState?.dayNumber])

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

  const isRKPrompt           = gameState.ravenKeeperPromptId === myPlayerId && !gameState.ravenKeeperChoiceId
  const isMoonchildPrompt    = (gameState.moonchildRevengePending ?? false) && myPlayer.role === 'moonchild'
  const moonchildWaiting     = (gameState.moonchildRevengePending ?? false) && !isMoonchildPrompt
  const nightNumber = gameState.dayNumber + 1
  async function handleSubmitChoice(t1: string, t2?: string, t3?: string) {
    await updateGame({
      nightChoices: { [myPlayerId]: { t1, t2: t2 ?? null, t3: t3 ?? null } }
    } as unknown as Partial<GameState>)
  }

  async function handleRKChoice(targetId: string) {
    if (!gameState) return
    const updates = resolveRavenKeeper(gameState, myPlayerId, targetId)
    await updateGame(updates as Partial<GameState>)
  }

  async function handleMoonchildRevenge(targetId: string) {
    if (!gameState) return
    await updateGame(resolveMoonchildRevenge(gameState, targetId) as Partial<GameState>)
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
  const isGambler = myPlayer.role === 'gambler' ||
    (myPlayer.role === 'cannibal' && gameState.cannibalRoleId === 'gambler')
  const allPlayersForChoice = Object.values(gameState.players).filter(p => p.alive && (isImp || isGambler || p.id !== myPlayerId))
  // Professor picks from dead players; everyone else picks from alive players
  const isProfessor = myPlayer.role === 'professor' || myPlayer.displayRole === 'professor'
  const playersForChoice = isProfessor
    ? Object.values(gameState.players).filter(p => !p.alive)
    : allPlayersForChoice
  // Roles list for chooseRole (Courtier) and chooseTargetAndRole (Gambler)
  const infoRoles = (myInfo?.kind === 'chooseRole' || myInfo?.kind === 'chooseTargetAndRole') ? myInfo.roles : undefined

  // Lunatic live feed — real demon sees Lunatic's current night selection in real time
  const lunaticPlayer = (gameState.script === 'badMoonRising' && gameState.impOwnerId === myPlayerId)
    ? Object.values(gameState.players).find(p => p.role === 'lunatic')
    : undefined
  const lunaticChoice   = lunaticPlayer ? nightChoices[lunaticPlayer.id] : undefined
  const lunaticT1Name   = lunaticChoice?.t1 ? gameState.players[lunaticChoice.t1]?.name : null
  const lunaticT2Name   = lunaticChoice?.t2 ? gameState.players[lunaticChoice.t2]?.name : null
  const lunaticT3Name   = lunaticChoice?.t3 ? gameState.players[lunaticChoice.t3]?.name : null
  const lunaticTargets  = [lunaticT1Name, lunaticT2Name, lunaticT3Name].filter(Boolean).join(', ')

  // ── RESULTS / DAWN PHASE ────────────────────────────────────────────────────
  if (nightResolved) {
    const myWasDead    = (gameState.killedLastNightIds ?? []).includes(myPlayerId)
    const myFinalInfo  = nightInfoMap[myPlayerId]

    return (
      <div className="h-dvh overflow-hidden flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="pt-3">
          <SignalTopBar game="BOTC" phase={`Night ${nightNumber}`} right="Dawn" rightGold={false} />
        </div>

        <div className="flex-1 min-h-0 flex flex-col z-10 w-full overflow-y-auto">
        <div className="my-auto flex flex-col items-center gap-5 px-[18px] py-5 w-full">
          {/* Dawn header */}
          <div className="text-center">
            <div style={{ fontSize: 'clamp(35px, 10.2vw, 44px)' }}>🌅</div>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 'clamp(18px, 5.1vw, 22px)', color: '#f0dca0', letterSpacing: 2, marginTop: 4 }}>
              Dawn is Breaking…
            </p>
          </div>

          {/* Deaths */}
          {killedPlayers.length > 0 ? (
            <div className="w-full rounded-[14px] p-4 text-center" style={{ background: 'rgba(100,14,14,.15)', border: '1px solid rgba(239,68,68,.18)' }}>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: '#f87171', letterSpacing: 2, marginBottom: 8 }}>FOUND DEAD AT DAWN</p>
              {killedPlayers.map(p => (
                <div key={p.id} style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 17, color: '#f0dca0' }}>💀 {p.name}</div>
              ))}
            </div>
          ) : (
            <div className="w-full rounded-[14px] p-4 text-center" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#8878a8' }}>No one died in the night</p>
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

          {isMoonchildPrompt && (
            <NightAction
              role="moonchild"
              info={{ kind: 'chooseTarget', prompt: 'You are dying. Choose a player — if they are good, they die with you.' }}
              players={Object.values(gameState.players).filter(p => p.alive && p.id !== myPlayerId)}
              onSubmitOne={handleMoonchildRevenge}
            />
          )}
          {moonchildWaiting && (
            <div className="w-full rounded-[14px] p-3 text-center" style={{ background: 'rgba(100,14,14,.12)', border: '1px solid rgba(239,68,68,.2)' }}>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#f87171' }}>☠ Moonchild is choosing a final target…</p>
            </div>
          )}

          {myEvilInfo && (
            <NightAction role={myPlayer.displayRole} info={myEvilInfo} players={[]} />
          )}

          {myFinalInfo && myFinalInfo.kind !== 'chooseTarget' && myFinalInfo.kind !== 'chooseTwoTargets' && (
            <NightAction role={myPlayer.displayRole} info={myFinalInfo} players={[]} />
          )}

          {(myFinalInfo?.kind === 'chooseTarget' || myFinalInfo?.kind === 'chooseTwoTargets' || myFinalInfo?.kind === 'chooseRole' || myFinalInfo?.kind === 'chooseTargetAndRole') && (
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
                   style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 'clamp(38px, 11.2vw, 48px)', color: dawnTimeLeft <= 3 ? undefined : '#e2c97e' }}>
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
        </div>

      </div>
    )
  }

  // ── INPUT PHASE ─────────────────────────────────────────────────────────────
  const isSpy = myPlayer.role === 'spy'
  const showPassiveInfo = isSpy && !!myInfo
  const showSleepScreen = !myEvilInfo && !hasMyChoice && !showPassiveInfo

  return (
    <div className="h-dvh overflow-hidden flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="pt-3">
        <SignalTopBar game="BOTC" phase={`Night ${nightNumber}`} right={hasMyChoice && !hasSubmitted ? 'Your action' : 'Waiting'} rightGold={hasMyChoice && !hasSubmitted} />
      </div>

      {/* Hero: timer centered OR sleep centered */}
      {timeLeft !== null ? (
        <div className="flex-1 flex flex-col items-center justify-center">
          <div className={timeLeft <= 5 ? 'animate-timer-pulse' : ''} style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 'clamp(76px, 22.3vw, 96px)', color: timeLeft <= 5 ? '#ef4444' : '#f0dca0', lineHeight: 1 }}>
            {timeLeft}
          </div>
          <div style={{ fontFamily: 'Georgia,serif', fontSize: 10, letterSpacing: 4, color: '#8878a8', marginTop: 6 }}>SECONDS</div>
        </div>
      ) : showSleepScreen && !fakeConfirmed ? (
        /* Decoy card — looks like an action prompt so others can't tell who has abilities */
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center px-[18px] gap-4">
          <div className="w-full rounded-[16px] p-5 flex flex-col items-center gap-4"
               style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>Night {nightNumber}</p>
            <div style={{ fontSize: 'clamp(36px, 10vw, 44px)' }}>💤</div>
            <div className="text-center">
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 'clamp(17px, 4.7vw, 20px)', color: '#e2c97e' }}>
                No action tonight
              </p>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', marginTop: 6 }}>
                Keep your eyes closed and stay still.
              </p>
            </div>
            <button
              className="w-full py-3 rounded-[14px] touch-manipulation"
              style={{ border: '1.5px solid rgba(201,168,76,.35)', color: 'rgba(201,168,76,.7)', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, background: 'rgba(201,168,76,.06)' }}
              onClick={() => setFakeConfirmed(true)}
            >
              😴 Understood
            </button>
          </div>
          <RolePanelButton myPlayer={myPlayer} nightLog={gameState.nightLog?.[myPlayerId] ?? []} />
        </div>
      ) : showSleepScreen && fakeConfirmed ? (
        /* Quiet confirmation state */
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-[18px]">
          <div style={{ fontSize: 36, opacity: 0.5 }}>💤</div>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.5)' }}>Stay still…</p>
          <RolePanelButton myPlayer={myPlayer} nightLog={gameState.nightLog?.[myPlayerId] ?? []} />
        </div>
      ) : null}

      {/* Night actions — flex:1 when no timer, capped scroll when timer shown */}
      {!showSleepScreen && (
        <div className={`flex flex-col items-center gap-5 px-[18px] w-full z-10 overflow-y-auto ${timeLeft !== null ? 'flex-shrink-0 max-h-[55vh]' : 'flex-1 min-h-0 pt-4'} pb-6`}>
          {timeLeft === null && (
            <div className="text-center">
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 'clamp(22px, 6.5vw, 28px)', letterSpacing: 3, color: '#f0dca0' }}>
                NIGHT {nightNumber}
              </p>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.5)', marginTop: 4 }}>
                Act simultaneously — the timer decides.
              </p>
            </div>
          )}

          {myEvilInfo && (
            <NightAction role={myPlayer.displayRole} info={myEvilInfo} players={[]} timeLeft={timeLeft} />
          )}
          {myInfo && hasMyChoice && !hasSubmitted && (
            <NightAction
              role={myPlayer.displayRole}
              info={myInfo}
              players={playersForChoice}
              roles={infoRoles}
              timeLeft={timeLeft}
              submitted={false}
              showHeader={!myEvilInfo}
              onSubmitOne={(id) => handleSubmitChoice(id)}
              onSubmitTwo={(id1, id2) => handleSubmitChoice(id1, id2)}
              onSubmitThree={(id1, id2, id3) => handleSubmitChoice(id1, id2, id3)}
            />
          )}
          {myInfo && hasMyChoice && hasSubmitted && (
            <NightAction
              role={myPlayer.displayRole}
              info={myInfo}
              players={playersForChoice}
              roles={infoRoles}
              timeLeft={timeLeft}
              submitted={true}
              showHeader={!myEvilInfo}
            />
          )}
          {showPassiveInfo && (
            <NightAction role={myPlayer.displayRole} info={myInfo!} players={[]} timeLeft={timeLeft} showHeader={!myEvilInfo} />
          )}

          {lunaticPlayer && (
            <div className="w-full rounded-[14px] p-3 flex flex-col gap-1.5"
                 style={{ background: 'rgba(80,40,120,.18)', border: '1px solid rgba(130,80,200,.25)' }}>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: 'rgba(150,100,220,.65)', textTransform: 'uppercase' }}>
                Lunatic's Selection
              </p>
              {lunaticTargets ? (
                <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: '#a78bfa' }}>
                  {lunaticTargets}
                </p>
              ) : (
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(130,80,200,.45)' }}>
                  Lunatic has not chosen yet…
                </p>
              )}
            </div>
          )}
        </div>
      )}
      {/* Leave button */}
      <div className="flex-shrink-0 text-center" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 8px)' }}>
        <button
          className="touch-manipulation py-1 px-4"
          style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.35)' }}
          onClick={() => setConfirmLeave(true)}
        >
          Leave Game
        </button>
      </div>

      {/* Leave confirmation modal */}
      {confirmLeave && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center px-6" onClick={() => setConfirmLeave(false)}>
          <div className="w-full max-w-xs rounded-[22px] p-6 flex flex-col gap-4 text-center"
               style={{ background: '#16121e', border: '1px solid rgba(255,255,255,.08)' }}
               onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 15, color: '#e8d5b0' }}>
              {amHost ? 'Close the room for everyone?' : 'Leave the game?'}
            </p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>
              {amHost ? 'All players will be returned to the main menu.' : 'You can rejoin with the room code.'}
            </p>
            <div className="flex gap-2">
              <button className="flex-1 py-3 rounded-[14px] touch-manipulation"
                      style={{ border: '1px solid rgba(201,168,76,.4)', color: '#e2c97e', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13 }}
                      onClick={() => setConfirmLeave(false)}>Cancel</button>
              <button className="flex-1 py-3 rounded-[14px] touch-manipulation"
                      style={{ background: 'rgba(139,26,26,.4)', border: '1px solid rgba(239,68,68,.4)', color: '#f87171', fontFamily: '"Cinzel", Georgia, serif', fontSize: 13 }}
                      onClick={() => amHost ? closeRoom() : leaveGame()}>
                {amHost ? 'Close Room' : 'Leave'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
