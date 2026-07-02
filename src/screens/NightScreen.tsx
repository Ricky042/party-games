import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { NightAction, PartialSelection } from '../components/NightAction'
import { endNight, resolveAllNightChoices, resolveMoonchildRevenge, resolveRavenKeeper } from '../utils/gameLogic'
import { GameState, NightInfoPayload, Player } from '../types/game'
import { SignalTopBar, HudBar } from '../components/shared'

type GameHook = ReturnType<typeof useGame>

// This is still an in-person game — players need to be able to match an in-game name back to
// the real person sitting at the table, so any list of player names shown for a night choice is
// ordered by physical seating (gs.seatOrder), not object/insertion order.
function sortBySeat(players: Player[], seatOrder: string[]): Player[] {
  return [...players].sort((a, b) => seatOrder.indexOf(a.id) - seatOrder.indexOf(b.id))
}

// Valid target pool for a player's night choice — mirrors the logic used to render the picker,
// re-derivable from fresh gameState so it can also be used inside the timer's timeout handler.
function getPlayersForChoice(gs: GameState, myPlayerId: string) {
  const myPlayer = gs.players[myPlayerId]
  if (!myPlayer) return []
  const isImp = myPlayer.role === 'imp' || gs.impOwnerId === myPlayerId
  const isGambler = myPlayer.role === 'gambler' ||
    (myPlayer.role === 'cannibal' && gs.cannibalRoleId === 'gambler')
  const isFortuneTeller = myPlayer.displayRole === 'fortuneTeller'
  const isGodfather = myPlayer.role === 'godfather'
  const isAssassin = myPlayer.role === 'assassin'
  const isAttacker = isImp || isGodfather || isAssassin
  const allPlayersForChoice = Object.values(gs.players).filter(p => (p.alive || isAttacker) && (isImp || isGambler || isFortuneTeller || p.id !== myPlayerId))
  const isProfessor = myPlayer.role === 'professor' || myPlayer.displayRole === 'professor' ||
    (myPlayer.role === 'cannibal' && gs.cannibalRoleId === 'professor')
  const pool = isProfessor ? Object.values(gs.players).filter(p => !p.alive) : allPlayersForChoice
  // Exorcist can't pick the same player two nights in a row
  const isExorcist = myPlayer.role === 'exorcist' ||
    (myPlayer.role === 'cannibal' && gs.cannibalRoleId === 'exorcist')
  const filtered = (isExorcist && gs.exorcistLastTargetId) ? pool.filter(p => p.id !== gs.exorcistLastTargetId) : pool
  return sortBySeat(filtered, gs.seatOrder ?? [])
}

function hasAnySelection(sel: PartialSelection): boolean {
  return !!(sel.t1 || sel.t2 || sel.t3 || sel.role)
}

// Situations where declining to act has a defined negative consequence: Gambler dies; Butler
// already has a random-master fallback baked into resolveAllNightChoices; a charged Po (or
// Lunatic mimicking one) must fire all 3 kills or the charge is wasted (chooseThreeTargets is
// only ever used for that charged prompt). These get a fully random submission at timeout even
// with zero picks. Everyone else is only auto-completed if they'd already started picking — a
// player who deliberately leaves an optional ability unused should stay unsubmitted, same as
// before this feature existed.
function isForcedActionRole(myPlayer: { role: string; displayRole: string }, info: NightInfoPayload): boolean {
  return myPlayer.role === 'gambler' || myPlayer.role === 'butler' || myPlayer.displayRole === 'butler' ||
    info.kind === 'chooseThreeTargets'
}

// Builds a full submission from whatever the player had picked when the timer hit 0,
// filling any still-missing pick(s) with a random valid choice.
function buildTimeoutSubmission(
  gs: GameState,
  myPlayerId: string,
  info: NightInfoPayload,
  current: PartialSelection
): { t1: string; t2?: string; t3?: string } | null {
  const pool = getPlayersForChoice(gs, myPlayerId).map(p => p.id)
  const pickRandom = (excl: string[]): string | null => {
    const avail = pool.filter(id => !excl.includes(id))
    if (avail.length === 0) return null
    return avail[Math.floor(Math.random() * avail.length)]
  }

  switch (info.kind) {
    case 'chooseTarget': {
      const t1 = current.t1 ?? pickRandom([])
      return t1 ? { t1 } : null
    }
    case 'chooseTwoTargets': {
      let t1 = current.t1, t2 = current.t2
      if (!t1) t1 = pickRandom([t2].filter(Boolean) as string[])
      if (!t1) return null
      if (!t2) t2 = pickRandom([t1])
      if (!t2) return null
      return { t1, t2 }
    }
    case 'chooseThreeTargets': {
      let t1 = current.t1, t2 = current.t2, t3 = current.t3
      const chosen = () => [t1, t2, t3].filter(Boolean) as string[]
      if (!t1) t1 = pickRandom(chosen())
      if (!t1) return null
      if (!t2) t2 = pickRandom(chosen())
      if (!t2) return null
      if (!t3) t3 = pickRandom(chosen())
      if (!t3) return null
      return { t1, t2, t3 }
    }
    case 'chooseRole': {
      const roles = info.roles ?? []
      const role = current.role ?? (roles.length > 0 ? roles[Math.floor(Math.random() * roles.length)].id : null)
      return role ? { t1: role } : null
    }
    case 'chooseTargetAndRole': {
      const roles = info.roles ?? []
      const t1 = current.t1 ?? pickRandom([])
      const role = current.role ?? (roles.length > 0 ? roles[Math.floor(Math.random() * roles.length)].id : null)
      return (t1 && role) ? { t1, t2: role } : null
    }
    default:
      return null
  }
}

export function NightScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, myPlayerId, amHost, updateGame, leaveGame, closeRoom } = game

  // ── ALL HOOKS UNCONDITIONALLY AT TOP ─────────────────────────────────────────
  const [timeLeft, setTimeLeft]         = useState<number | null>(null)
  const [dawnTimeLeft, setDawnTimeLeft] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const resolvedRef  = useRef(false)
  const selfSubmitRef = useRef(false)
  const dawnFiredRef = useRef(false)
  const gameStateRef = useRef(gameState)
  const amHostRef    = useRef(amHost)
  const selectionRef = useRef<PartialSelection>({ t1: null, t2: null, t3: null, role: null })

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

  // Night timer countdown — host auto-resolves when timer hits 0;
  // every player auto-submits their own in-progress pick (random-filled if incomplete) at the same moment.
  useEffect(() => {
    if (!nightTimerEndsAt || nightResolved) { setTimeLeft(null); return }
    resolvedRef.current = false
    selfSubmitRef.current = false

    const tick = () => {
      const left = Math.max(0, Math.ceil((nightTimerEndsAt - Date.now()) / 1000))
      setTimeLeft(left)
      if (left === 0) {
        let gs = gameStateRef.current
        // Self-submit first (and patch it into the local snapshot) so that if this client is also
        // the host, the host's own resolution below immediately sees the auto-filled choice instead
        // of racing a Firebase round-trip.
        if (!selfSubmitRef.current && gs && !gs.nightResolved &&
            (gs.nightActors ?? []).includes(myPlayerId) && !(myPlayerId in (gs.nightChoices ?? {}))) {
          const info = gs.nightInfoMap?.[myPlayerId]
          const myP = gs.players[myPlayerId]
          const shouldAutoSubmit = !!myP && !!info && (hasAnySelection(selectionRef.current) || isForcedActionRole(myP, info))
          const built = (info && shouldAutoSubmit) ? buildTimeoutSubmission(gs, myPlayerId, info, selectionRef.current) : null
          if (built) {
            selfSubmitRef.current = true
            const mySubmission = { t1: built.t1, t2: built.t2 ?? null, t3: built.t3 ?? null }
            gs = { ...gs, nightChoices: { ...gs.nightChoices, [myPlayerId]: mySubmission } }
            updateGame({ nightChoices: { [myPlayerId]: mySubmission } } as unknown as Partial<GameState>)
              .catch(() => { selfSubmitRef.current = false })
          }
        }
        if (amHostRef.current && !resolvedRef.current && gs && !gs.nightResolved) {
          resolvedRef.current = true
          const updates = resolveAllNightChoices(gs)
          updateGame(updates as Partial<GameState>).catch(() => { resolvedRef.current = false })
        }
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

  const playersForChoice = getPlayersForChoice(gameState, myPlayerId)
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

  // Whether player has an action this phase
  const isSpy = myPlayer.role === 'spy'
  const showPassiveInfo = isSpy && !!myInfo
  const showSleepScreen = !myEvilInfo && !hasMyChoice && !showPassiveInfo

  // ── RESULTS / DAWN PHASE ────────────────────────────────────────────────────
  if (nightResolved) {
    const myWasDead    = (gameState.killedLastNightIds ?? []).includes(myPlayerId)
    const myFinalInfo  = nightInfoMap[myPlayerId]

    return (
      <div className="h-dvh overflow-hidden flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="pt-3">
          <SignalTopBar game="BOTC" playerName={myPlayer.name} phase={`Night ${nightNumber}`} right="Dawn" rightGold={false} />
        </div>

        <div className="flex-1 min-h-0 flex flex-col z-10 w-full overflow-y-auto" style={{ paddingBottom: 'calc(52px + env(safe-area-inset-bottom))' }}>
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
              players={sortBySeat(Object.values(gameState.players).filter(p => p.id !== myPlayerId), gameState.seatOrder ?? [])}
              onSubmitOne={handleRKChoice}
            />
          )}

          {isMoonchildPrompt && (
            <NightAction
              role="moonchild"
              info={{ kind: 'chooseTarget', prompt: 'You are dying. Choose a player — if they are good, they die with you.' }}
              players={sortBySeat(Object.values(gameState.players).filter(p => p.alive && p.id !== myPlayerId), gameState.seatOrder ?? [])}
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
            <NightAction role={myPlayer.displayRole} info={myFinalInfo} players={[]} showHeader={!myEvilInfo} />
          )}

          {(myFinalInfo?.kind === 'chooseTarget' || myFinalInfo?.kind === 'chooseTwoTargets' || myFinalInfo?.kind === 'chooseRole' || myFinalInfo?.kind === 'chooseTargetAndRole') && (
            <div className="w-full rounded-[14px] p-4 text-center" style={{ background: 'rgba(14,16,40,.5)', border: '1px solid rgba(100,110,200,.2)' }}>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8' }}>⏰ You did not submit an action in time.</p>
            </div>
          )}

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

        <HudBar
          myPlayer={myPlayer}
          nightLog={gameState.nightLog?.[myPlayerId] ?? []}
          gameState={gameState}
          amHost={amHost}
          onLeave={leaveGame}
          onCloseRoom={closeRoom}
        />
      </div>
    )
  }

  // ── INPUT PHASE ─────────────────────────────────────────────────────────────

  return (
    <div className="h-dvh overflow-hidden flex flex-col" style={{ background: '#0c0b10', paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="pt-3">
        <SignalTopBar
          game="BOTC"
          playerName={myPlayer.name}
          phase={`Night ${nightNumber}`}
          right={hasMyChoice && !hasSubmitted ? 'Your turn' : undefined}
          rightGold={hasMyChoice && !hasSubmitted}
        />
      </div>

      {showSleepScreen ? (
        /* No action — large centered countdown */
        <div className="flex-1 flex flex-col items-center justify-center" style={{ paddingBottom: 'calc(52px + env(safe-area-inset-bottom))' }}>
          {timeLeft !== null ? (
            <>
              <p className="animate-timer-pulse tabular-nums" style={{
                fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700,
                fontSize: 'clamp(72px, 22vw, 96px)', lineHeight: 1,
                color: timeLeft <= 10 ? '#ef4444' : '#f0dca0',
              }}>
                {timeLeft}
              </p>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 4, color: '#8878a8', marginTop: 10, textTransform: 'uppercase' }}>
                seconds remaining
              </p>
            </>
          ) : (
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 18, color: '#8878a8' }}>
              Waiting…
            </p>
          )}
        </div>
      ) : (
        /* Has action — timer above, action UI below, all vertically centred */
        <div className="flex-1 min-h-0 overflow-y-auto" style={{ paddingBottom: 'calc(52px + env(safe-area-inset-bottom))' }}>
          <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, padding: '16px 18px', width: '100%', boxSizing: 'border-box' }}>

            {/* Timer number above action */}
            {timeLeft !== null && (
              <div style={{ textAlign: 'center', paddingTop: 4 }}>
                <p className="animate-timer-pulse tabular-nums" style={{
                  fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700,
                  fontSize: 'clamp(56px, 18vw, 80px)', lineHeight: 1,
                  color: timeLeft <= 10 ? '#ef4444' : '#f0dca0',
                }}>
                  {timeLeft}
                </p>
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 4, color: '#8878a8', marginTop: 6, textTransform: 'uppercase' }}>
                  seconds remaining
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
                onSelectionChange={(sel) => { selectionRef.current = sel }}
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

            {/* Lunatic live feed */}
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
        </div>
      )}

      <HudBar
        myPlayer={myPlayer}
        nightLog={gameState.nightLog?.[myPlayerId] ?? []}
        gameState={gameState}
        amHost={amHost}
        onLeave={leaveGame}
        onCloseRoom={closeRoom}
      />
    </div>
  )
}
