import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { endNight, getNeuromodTally, getNightmareBand, getPlayersForChoice, resolveAllNightChoices, resolveMoonchildRevenge, resolveNeuromodHeir, resolveRavenKeeper } from '../utils/gameLogic'
import { GameState, NightInfoPayload, RoleId } from '../types/game'
import { HudBar } from '../components/shared'
import { NightChoice, NightSpread, QuietNight, isChoice } from '../components/botc/Night'
import { InfoCard, TeamCard, Grimoire, LunaticCard } from '../components/botc/NightCards'
import { DawnMasthead, DawnNews } from '../components/botc/Dawn'
import { Screen, TopStrip, ActionTray, PrimaryButton, SecondaryButton, WaitingTray, Medallion } from '../design/components'
import { C, T, chalkA, CLOCKTOWER } from '../design/tokens'
import { useGameTheme } from '../design/theme'

type GameHook = ReturnType<typeof useGame>

const NIGHT_SECONDS = 30   // startNight: nightTimerEndsAt = now + 30 s
const DAWN_SECONDS  = 20   // resolveAllNightChoices: dawnTimerEndsAt = now + 20 s

const HudSpace = () => <div style={{ height: 'calc(56px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', flex: 'none' }} />

type EvilReveal = Extract<NightInfoPayload, { kind: 'evilReveal' }>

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
  const { lamp } = useGameTheme()
  const ct = lamp.display === 'cinzel'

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

  // Night timer countdown — host auto-resolves when timer hits 0. Random fallback for forced actors is
  // generated inside resolveAllNightChoices itself (host-side). Unchanged.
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
  const myRole = myPlayer.displayRole as RoleId

  async function handleSubmitChoice(t1: string, t2?: string, t3?: string) {
    await updateGame({
      nightChoices: { [myPlayerId]: { t1, t2: t2 ?? null, t3: t3 ?? null } }
    } as unknown as Partial<GameState>)
  }

  async function handleNeuromodHeirChoice(heirId: string) {
    if (!gameState) return
    await updateGame(resolveNeuromodHeir(gameState, myPlayerId, heirId) as Partial<GameState>)
  }

  async function handleRKChoice(targetId: string) {
    if (!gameState) return
    await updateGame(resolveRavenKeeper(gameState, myPlayerId, targetId) as Partial<GameState>)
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

  const preyLine = gameState.script === 'prey' && (
    <div style={{ ...T.small, color: C.smoke, padding: '4px 16px 0', flex: 'none' }}>
      Nightmare band {getNightmareBand(gameState)} of 3. {getNeuromodTally(gameState)} neuromods installed.
    </div>
  )

  // ── DAWN ─────────────────────────────────────────────────────────────────────
  if (nightResolved) {
    const killedIds   = (gameState.killedLastNightIds ?? []).filter(id => gameState.players[id])
    const myFinalInfo = nightInfoMap[myPlayerId]
    const clock = dawnTimeLeft !== null ? { secondsLeft: dawnTimeLeft, fraction: dawnTimeLeft / DAWN_SECONDS } : undefined

    const startDay = amHost
      ? <PrimaryButton label={busy ? 'Starting…' : 'Start the day'} onClick={handleDawnBreaks} disabled={busy} tut="start-day" />
      : <WaitingTray names={host ? [host.name] : []} label={host ? `Waiting for ${host.name} to start the day` : 'Waiting for the host to start the day'} />
    const startDaySecondary = amHost
      ? <SecondaryButton compact label={busy ? 'Starting…' : 'Start the day'} onClick={handleDawnBreaks} disabled={busy} />
      : null

    const prompt =
      isRKPrompt ? { info: { kind: 'chooseTarget', prompt: 'Choose a player to learn their role' } as NightInfoPayload, heading: 'You died tonight, Ravenkeeper', ids: others(false), submit: handleRKChoice, role: 'ravenkeeper' as RoleId }
      : isNeuromodHeirPrompt ? { info: { kind: 'chooseTarget', prompt: 'Choose a living player to inherit your neuromods' } as NightInfoPayload, heading: 'You died with neuromods left', ids: others(true), submit: handleNeuromodHeirChoice, role: myRole }
      : isMoonchildPrompt ? { info: { kind: 'chooseTarget', prompt: 'Choose a player. If they’re good, they die too.' } as NightInfoPayload, heading: 'You’re dying, Moonchild', ids: others(true), submit: handleMoonchildRevenge, role: 'moonchild' as RoleId }
      : null

    if (prompt) {
      return (
        <>
          <Screen fixedHeight>
            <TopStrip phase={`Night ${nightNumber}, dawn`} clock={clock} />
            {preyLine}
            {/* the one-line deaths, unless you're the only one (the header already says you died) */}
            {killedIds.some(id => id !== myPlayerId) && <DawnMasthead gs={gameState} myPlayerId={myPlayerId} killedIds={killedIds} compact />}
            <NightChoice
              key={`${myPlayerId}-${prompt.heading}`}
              gs={gameState} myPlayerId={myPlayerId} roleId={prompt.role} info={prompt.info}
              selectable={prompt.ids} onSubmit={t1 => prompt.submit(t1)} heading={prompt.heading}
              dyingIds={killedIds} tray={startDaySecondary}
            />
            <HudSpace />
          </Screen>
          {hud}
        </>
      )
    }

    const sections: { key: string; label: string; card: JSX.Element }[] = []
    if (myFinalInfo && isChoice(myFinalInfo)) {
      sections.push({ key: 'late', label: 'Tonight', card: (
        <div style={{ borderRadius: 12, border: `1.5px dashed ${chalkA(0.3)}`, padding: '12px 14px', ...T.label, fontSize: 15, color: chalkA(0.85) }}>Time ran out before you chose.</div>
      ) })
    } else if (myFinalInfo) {
      sections.push({ key: 'info', label: 'What you learned tonight', card: myFinalInfo.kind === 'grimoire'
        ? <Grimoire entries={myFinalInfo.entries} youName={myPlayer.name} style={{ maxHeight: 280 }} />
        : <InfoCard info={myFinalInfo} roleId={myRole} /> })
    }
    if (myEvilInfo?.kind === 'evilReveal') sections.push({ key: 'team', label: 'Your team', card: <TeamCard info={myEvilInfo} /> })

    // Waiting on the Moonchild: the same fact the old line gave, on a raised card with the Moonchild's medallion.
    const status = moonchildWaiting ? (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 12, background: ct ? CLOCKTOWER.raised : lamp.raised, boxShadow: `inset 0 0 0 1px ${chalkA(0.1)}` }}>
        <Medallion roleId="moonchild" size={44} surface={ct ? 'night' : 'prey'} />
        <div style={{ ...T.label, fontSize: 15, fontWeight: 600, color: C.chalk }}>The Moonchild is choosing a final target.</div>
      </div>
    ) : undefined

    return (
      <>
        <Screen fixedHeight>
          <TopStrip phase={`Night ${nightNumber}, dawn`} clock={clock} />
          {preyLine}
          <DawnNews gs={gameState} myPlayerId={myPlayerId} killedIds={killedIds} sections={sections} status={status} />
          <ActionTray>{startDay}</ActionTray>
          <HudSpace />
        </Screen>
        {hud}
      </>
    )
  }

  // ── NIGHT ────────────────────────────────────────────────────────────────────
  const playersForChoice = getPlayersForChoice(gameState, myPlayerId).map(p => p.id)
  const clock = timeLeft !== null ? { secondsLeft: timeLeft, fraction: timeLeft / NIGHT_SECONDS } : undefined

  // Lunatic live feed — the real demon sees the Lunatic's current night selection in real time
  const lunaticPlayer = (gameState.script === 'badMoonRising' && gameState.impOwnerId === myPlayerId)
    ? Object.values(gameState.players).find(p => p.role === 'lunatic')
    : undefined
  const lunaticChoice  = lunaticPlayer ? nightChoices[lunaticPlayer.id] : undefined
  const lunaticTargets = lunaticChoice
    ? [lunaticChoice.t1, lunaticChoice.t2, lunaticChoice.t3].filter(Boolean).map(id => gameState.players[id as string]?.name).filter(Boolean) as string[]
    : []

  const team = myEvilInfo?.kind === 'evilReveal' ? myEvilInfo as EvilReveal : undefined
  const passive = myInfo && !isChoice(myInfo) ? myInfo : undefined
  const choosing = !!myInfo && hasMyChoice && isChoice(myInfo)

  let body: JSX.Element
  if (isNeuromodHeirPrompt) {
    body = (
      <NightChoice key={myPlayerId} gs={gameState} myPlayerId={myPlayerId} roleId={myRole}
        info={{ kind: 'chooseTarget', prompt: 'Choose a living player to inherit your neuromods' }}
        heading="You died with neuromods left" selectable={others(true)} onSubmit={t1 => handleNeuromodHeirChoice(t1)} />
    )
  } else if (choosing) {
    // The band above the plan: your team (first night), the Lunatic's live choice, any passive info
    const band = (team || lunaticPlayer || passive) ? (
      <>
        {team && <TeamCard info={team} />}
        {passive && passive.kind !== 'grimoire' && <InfoCard info={passive} roleId={myRole} />}
        {lunaticPlayer && <LunaticCard lunaticName={lunaticPlayer.name} targets={lunaticTargets} />}
      </>
    ) : undefined
    body = (
      <NightChoice key={myPlayerId} gs={gameState} myPlayerId={myPlayerId} roleId={myRole} info={myInfo!}
        selectable={playersForChoice} submitted={hasSubmitted} timedOut={timeLeft === 0}
        initial={nightChoices[myPlayerId]} onSubmit={handleSubmitChoice} band={band} />
    )
  } else if (team || passive || lunaticPlayer) {
    // Something to read, nothing to choose: the Spy's grimoire, the evil team on the first night
    const grimoire = passive?.kind === 'grimoire' ? passive : undefined
    body = (
      <NightSpread gs={gameState} myPlayerId={myPlayerId} roleId={myRole} seatInCards={!!grimoire}
        prompt={grimoire ? 'Read the Grimoire. Nothing to choose tonight.' : team ? (team.iAmDemon ? 'Meet your Minions. Nothing to choose tonight.' : 'Meet your Demon. Nothing to choose tonight.') : undefined}>
        {team && <TeamCard info={team} full={!grimoire} />}
        {grimoire && <Grimoire entries={grimoire.entries} youName={myPlayer.name} style={{ flex: '1 1 auto' }} />}
        {passive && !grimoire && <InfoCard info={passive} roleId={myRole} />}
        {lunaticPlayer && <LunaticCard lunaticName={lunaticPlayer.name} targets={lunaticTargets} />}
      </NightSpread>
    )
  } else {
    body = (
      <>
        <QuietNight nightNumber={nightNumber} />
        <ActionTray><WaitingTray names={[]} label="Waiting for dawn" /></ActionTray>
      </>
    )
  }

  return (
    <>
      <Screen fixedHeight>
        <TopStrip phase={`Night ${nightNumber}`} clock={clock} />
        {preyLine}
        {body}
        <HudSpace />
      </Screen>
      {hud}
    </>
  )
}

