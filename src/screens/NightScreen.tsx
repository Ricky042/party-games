import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import { endNight, getNeuromodTally, getNightmareBand, getPlayersForChoice, resolveAllNightChoices, resolveMoonchildRevenge, resolveNeuromodHeir, resolveRavenKeeper } from '../utils/gameLogic'
import { GameState, NightInfoPayload } from '../types/game'
import { HudBar } from '../components/shared'
import { NightChoice, NightInfoContent, isChoice } from '../components/botc/Night'
import { TownOval } from '../components/botc/TownOval'
import { Screen, TopStrip, ActionTray, PrimaryButton, SecondaryButton, WaitingTray, HoldToReveal, CardBack } from '../design/components'
import { C, T, chalkA, CLOCKTOWER, CINZEL_T, BONE_EDGE } from '../design/tokens'
import { useGameTheme } from '../design/theme'
import { formatClock } from '../design/utils'

type GameHook = ReturnType<typeof useGame>

const NIGHT_SECONDS = 30   // startNight: nightTimerEndsAt = now + 30 s
const DAWN_SECONDS  = 20   // resolveAllNightChoices: dawnTimerEndsAt = now + 20 s

const HudSpace = () => <div style={{ height: 'calc(56px + env(safe-area-inset-bottom))', flex: 'none' }} />

function CenterClock({ seconds, caption }: { seconds: number | null; caption: string }) {
  return (
    <div style={{ textAlign: 'center' }}>
      {seconds !== null && <div style={{ ...T.clock, fontSize: 28, lineHeight: '32px', color: chalkA(0.8) }}>{formatClock(seconds)}</div>}
      <div style={{ ...T.small, color: C.smoke }}>{caption}</div>
    </div>
  )
}

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

/** Dawn in Clocktower (S10, #6): a brass skyline, "Dawn" in Cinzel, and how many seats are empty. */
function DawnMoment({ deaths }: { deaths: number }) {
  const word = NUMBER_WORDS[deaths] ?? String(deaths)
  return (
    <div className="pg-dawn-moment" style={{ textAlign: 'center', width: 190, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <svg width="120" height="28" viewBox="0 0 120 28" fill="none" stroke={CLOCKTOWER.brass} strokeWidth="1.5" strokeLinejoin="round" aria-hidden>
        <path d="M2 27h116M8 27V17h10v10M18 27V12l6-5 6 5v15M30 27V19h12v8M42 27V6l5-5 5 5v21M52 27V15h14v12M66 27V10h8v17M74 27V18l7-5 7 5v9M88 27V14h10v13M98 27V20h14v7" />
      </svg>
      <div style={{ ...CINZEL_T.moment, color: CLOCKTOWER.brass }}>Dawn</div>
      {deaths > 0 && (
        <div style={{ ...T.label, fontSize: 15, lineHeight: '20px', fontWeight: 600, color: chalkA(0.85) }}>
          {word} {deaths === 1 ? 'seat is' : 'seats are'} empty.
        </div>
      )}
    </div>
  )
}

const list = (names: string[]) => names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

export function NightScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayer, myPlayerId, amHost, updateGame, leaveGame, closeRoom } = game

  // ── ALL HOOKS UNCONDITIONALLY AT TOP ─────────────────────────────────────────
  const [timeLeft, setTimeLeft]         = useState<number | null>(null)
  const [dawnTimeLeft, setDawnTimeLeft] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const resolvedRef  = useRef(false)
  const dawnFiredRef = useRef(false)
  const gameStateRef = useRef(gameState)
  const amHostRef    = useRef(amHost)
  // Clocktower (CV3): the circle's centre shows the "Night n" watermark, then the dawn moment
  const cv3 = useGameTheme().lamp.display === 'cinzel'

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

  // Night timer countdown — host auto-resolves when timer hits 0. Random fallback for anyone who
  // didn't submit in time is generated inside resolveAllNightChoices itself (host-side), not by
  // each client self-submitting — that used to race a Firebase round-trip and almost always lost,
  // silently dropping the auto-fill for anyone but the host.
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
  }, [dawnTimerEndsAt, nightResolved])

  // ── CONDITIONAL RETURNS AFTER ALL HOOKS ─────────────────────────────────────
  if (!gameState || !myPlayer) return null

  const isRKPrompt           = gameState.ravenKeeperPromptId === myPlayerId && !gameState.ravenKeeperChoiceId
  const isMoonchildPrompt    = (gameState.moonchildRevengePending ?? false) && myPlayer.role === 'moonchild'
  const moonchildWaiting     = (gameState.moonchildRevengePending ?? false) && !isMoonchildPrompt
  const isNeuromodHeirPrompt = gameState.script === 'prey' && gameState.neuromodHeirPromptId === myPlayerId
  const nightNumber = gameState.dayNumber + 1
  const host = Object.values(gameState.players).find(p => p.isHost)
  const others = (alive: boolean) => Object.values(gameState.players).filter(p => p.id !== myPlayerId && (!alive || p.alive)).map(p => p.id)

  async function handleSubmitChoice(t1: string, t2?: string, t3?: string) {
    await updateGame({
      nightChoices: { [myPlayerId]: { t1, t2: t2 ?? null, t3: t3 ?? null } }
    } as unknown as Partial<GameState>)
  }

  async function handleNeuromodHeirChoice(heirId: string) {
    if (!gameState) return
    const updates = resolveNeuromodHeir(gameState, myPlayerId, heirId)
    await updateGame(updates as Partial<GameState>)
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

  const hud = (
    <HudBar
      myPlayer={myPlayer}
      nightLog={gameState.nightLog?.[myPlayerId] ?? []}
      gameState={gameState}
      amHost={amHost}
      onLeave={leaveGame}
      onCloseRoom={closeRoom}
    />
  )

  const infoPanel = (info: NightInfoPayload | undefined, label: string): ReactNode =>
    info && !isChoice(info) ? <HoldToReveal label={label}><NightInfoContent info={info} /></HoldToReveal> : null

  // ── DAWN ─────────────────────────────────────────────────────────────────────
  if (nightResolved) {
    const killedIds    = (gameState.killedLastNightIds ?? []).filter(id => gameState.players[id])
    const myWasDead    = killedIds.includes(myPlayerId)
    const myFinalInfo  = nightInfoMap[myPlayerId]
    const deathsLine   = killedIds.length === 0
      ? 'No one died in the night.'
      : `${list(killedIds.filter(id => id !== myPlayerId).map(id => gameState.players[id].name).concat(myWasDead ? ['you'] : []))} died in the night.`
        .replace(/^you died/, 'You died')

    const startDay = amHost
      ? <PrimaryButton label={busy ? 'Starting…' : 'Start the day'} onClick={handleDawnBreaks} disabled={busy} />
      : <WaitingTray names={host ? [host.name] : []} label={host ? `Waiting for ${host.name} to start the day` : 'Waiting for the host to start the day'} />
    const startDaySecondary = amHost
      ? <SecondaryButton compact label={busy ? 'Starting…' : 'Start the day'} onClick={handleDawnBreaks} disabled={busy} />
      : null

    const center = cv3
      ? <DawnMoment deaths={killedIds.length} />
      : <CenterClock seconds={dawnTimeLeft} caption="dawn" />

    const prompt =
      isRKPrompt ? { info: { kind: 'chooseTarget', prompt: 'Choose a player to learn their role' } as NightInfoPayload, heading: 'You died tonight, Ravenkeeper', ids: others(false), submit: handleRKChoice, role: 'ravenkeeper' as const }
      : isNeuromodHeirPrompt ? { info: { kind: 'chooseTarget', prompt: 'Choose a living player to inherit your neuromods' } as NightInfoPayload, heading: 'You died with neuromods left', ids: others(true), submit: handleNeuromodHeirChoice, role: myPlayer.displayRole }
      : isMoonchildPrompt ? { info: { kind: 'chooseTarget', prompt: 'Choose a player. If they’re good, they die too.' } as NightInfoPayload, heading: 'You’re dying, Moonchild', ids: others(true), submit: handleMoonchildRevenge, role: 'moonchild' as const }
      : null

    return (
      <>
        <Screen fixedHeight>
          <TopStrip phase={`Night ${nightNumber}, dawn`} clock={dawnTimeLeft !== null ? { secondsLeft: dawnTimeLeft, fraction: dawnTimeLeft / DAWN_SECONDS } : undefined} />
          <div style={{ padding: '12px 16px 0', flex: 'none', display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '45%', overflowY: 'auto' }}>
            <div style={{ ...T.lead, color: C.chalk }} aria-live="polite">{deathsLine}</div>
            {myWasDead && <div style={{ ...T.small, color: C.smoke, marginTop: -6 }}>You still have one ghost vote.</div>}
            {moonchildWaiting && <div style={{ ...T.small, color: C.smoke }}>The Moonchild is choosing a final target.</div>}
            {!prompt && infoPanel(myEvilInfo, 'Your team')}
            {!prompt && infoPanel(myFinalInfo, 'What you learned tonight')}
            {!prompt && isChoice(myFinalInfo) && <div style={{ ...T.small, color: C.smoke }}>Time ran out before you chose.</div>}
          </div>
          {prompt ? (
            <NightChoice
              key={`${myPlayerId}-${prompt.heading}`}
              gs={gameState} myPlayerId={myPlayerId} roleId={prompt.role} info={prompt.info}
              selectable={prompt.ids} onSubmit={t1 => prompt.submit(t1)} heading={prompt.heading}
              center={center} tray={startDaySecondary}
            />
          ) : (
            <>
              <div style={{ flex: 1, minHeight: 240, display: 'flex' }}>
                <TownOval gs={gameState} myPlayerId={myPlayerId} center={center} dyingIds={killedIds} pool="dawn" />
              </div>
              <ActionTray>{startDay}</ActionTray>
            </>
          )}
          <HudSpace />
        </Screen>
        {hud}
      </>
    )
  }

  // ── NIGHT ────────────────────────────────────────────────────────────────────
  const playersForChoice = getPlayersForChoice(gameState, myPlayerId).map(p => p.id)

  // Lunatic live feed — real demon sees Lunatic's current night selection in real time
  const lunaticPlayer = (gameState.script === 'badMoonRising' && gameState.impOwnerId === myPlayerId)
    ? Object.values(gameState.players).find(p => p.role === 'lunatic')
    : undefined
  const lunaticChoice  = lunaticPlayer ? nightChoices[lunaticPlayer.id] : undefined
  const lunaticTargets = lunaticChoice
    ? [lunaticChoice.t1, lunaticChoice.t2, lunaticChoice.t3].filter(Boolean).map(id => gameState.players[id as string]?.name).filter(Boolean) as string[]
    : []

  const isSpy = myPlayer.role === 'spy'
  // The Spy's Grimoire, and any night actor whose info isn't a choice (e.g. a count), is shown
  // during the night, as before.
  const showPassiveInfo = !!myInfo && !isChoice(myInfo) && (isSpy || hasMyChoice)
  const showSleepScreen = !myEvilInfo && !hasMyChoice && !showPassiveInfo
  const center = cv3
    ? <div style={{ ...CINZEL_T.watermark, color: 'rgba(194,163,94,.45)', width: 150, textAlign: 'center' }}>Night {nightNumber}</div>
    : <CenterClock seconds={timeLeft} caption="until dawn" />
  const clock = timeLeft !== null ? { secondsLeft: timeLeft, fraction: timeLeft / NIGHT_SECONDS } : undefined

  const preyLine = gameState.script === 'prey' && (
    <div style={{ ...T.small, color: C.smoke, padding: '4px 16px 0', flex: 'none' }}>
      Nightmare band {getNightmareBand(gameState)} of 3. {getNeuromodTally(gameState)} neuromods installed.
    </div>
  )

  const panels = (
    <>
      {infoPanel(myEvilInfo, 'Your team')}
      {showPassiveInfo && infoPanel(myInfo, 'What you learned tonight')}
      {lunaticPlayer && (
        <HoldToReveal label="What the Lunatic chose" minHeight={72}>
          <p style={{ ...T.body, color: C.ink, margin: 0 }}>{lunaticTargets.length ? list(lunaticTargets) : 'The Lunatic hasn’t chosen yet.'}</p>
        </HoldToReveal>
      )}
    </>
  )
  const hasPanels = !!myEvilInfo || showPassiveInfo || !!lunaticPlayer

  return (
    <>
      <Screen fixedHeight>
        <TopStrip phase={`Night ${nightNumber}`} clock={clock} />
        {preyLine}
        {hasPanels && <div style={{ padding: '12px 16px 0', flex: 'none', display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '40%', overflowY: 'auto' }}>{panels}</div>}

        {isNeuromodHeirPrompt ? (
          <NightChoice
            key={myPlayerId}
            gs={gameState} myPlayerId={myPlayerId} roleId={myPlayer.displayRole}
            info={{ kind: 'chooseTarget', prompt: 'Choose a living player to inherit your neuromods' }}
            heading="You died with neuromods left" selectable={others(true)} center={center}
            onSubmit={t1 => handleNeuromodHeirChoice(t1)}
          />
        ) : myInfo && hasMyChoice && isChoice(myInfo) ? (
          <NightChoice
            key={myPlayerId}
            gs={gameState} myPlayerId={myPlayerId} roleId={myPlayer.displayRole} info={myInfo}
            selectable={playersForChoice} center={center}
            submitted={hasSubmitted} timedOut={timeLeft === 0}
            onSubmit={handleSubmitChoice}
          />
        ) : (
          <>
            {showSleepScreen && (
              // #3 quiet night: a blank card turns face down (no role is ever shown), then the line settles in
              <div style={{ padding: '12px 16px 0', flex: 'none', display: 'flex', alignItems: 'center', gap: 12 }}>
                <span aria-hidden style={{ position: 'relative', width: 40, height: 56, flex: 'none' }}>
                  <span className="pg-quiet-card-away" style={{ position: 'absolute', inset: 0, borderRadius: 6, background: C.bone, boxShadow: `0 2px 0 ${BONE_EDGE}` }} />
                  <span className="pg-quiet-card-back" style={{ position: 'absolute', inset: 0 }}>
                    <CardBack width={40} height={56} radius={6} style={{ boxShadow: `0 2px 0 ${BONE_EDGE}` }} />
                  </span>
                </span>
                <div className="pg-quiet-line">
                  <div style={{ ...T.lead, color: C.chalk }}>Nothing to do tonight</div>
                  <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>Keep your eyes down until dawn.</div>
                </div>
              </div>
            )}
            <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
              <TownOval gs={gameState} myPlayerId={myPlayerId} center={center} pool={showSleepScreen ? 'quiet' : 'nightfall'} />
            </div>
            <ActionTray><WaitingTray names={[]} label="Waiting for dawn" /></ActionTray>
          </>
        )}
        <HudSpace />
      </Screen>
      {hud}
    </>
  )
}
