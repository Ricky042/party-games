import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { useGame } from '../hooks/useGame'
import { ROLES } from '../data/roles'
import { ConfirmRoomExit } from '../components/shared'
import { Screen, TopStrip, ActionTray, PrimaryButton, SecondaryButton, DangerButton, WaitingTray, LampPool, Medallion, Sheet } from '../design/components'
import { GameStory } from '../components/botc/Story'
import { StatsView } from '../components/botc/Stats'
import { buildGameRecord } from '../utils/stats'
import { saveDevice, saveGameRecord } from '../utils/statsStore'
import { C, T, CLOCKTOWER, YOU_PLATE, chalkA, inkA, typeFor } from '../design/tokens'
import { Icon } from '../design/icons'
import { useGameTheme } from '../design/theme'
import { resetToLobby } from '../utils/gameLogic'
import { GameState } from '../types/game'
import { viewW } from '../design/simulate'

type GameHook = ReturnType<typeof useGame>

// S14 grid rule (HANDOFF_A §8): 4 columns for 5–12 players, 5 for 13–15; no scrolling.
const SOFT: Record<string, string> = {
  washerwoman: 'Washer­woman', investigator: 'Investi­gator', undertaker: 'Under­taker', ravenkeeper: 'Raven­keeper',
}

export function WinScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayerId, amHost, isSoloMode, updateGame, leaveGame, closeRoom } = game
  const { lamp } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  const type = typeFor(lamp)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  // Each player opens the full story for themselves, once the roles have been turned over
  const [story, setStory] = useState(false)
  const [stats, setStats] = useState(false)

  // Stats: the host saves the finished game once, and every phone says which seat it played (so a person can be
  // followed across games). Never for solo test games, or games dealt before stats existed (no gameId).
  const gameId = gameState?.gameId
  const winner = gameState?.winner
  useEffect(() => {
    if (!gameState || !gameId || !winner || isSoloMode) return
    if (amHost) {
      const record = buildGameRecord(gameState)
      if (record) saveGameRecord(gameId, record)
    }
    if (gameState.players[myPlayerId]) saveDevice(gameId, myPlayerId)
    // once per finished game: the game doesn't change on this screen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, winner, amHost, isSoloMode, myPlayerId])

  if (!gameState) return null

  const isGoodWin = gameState.winner === 'good'
  const seatOrder = gameState.seatOrder ?? Object.keys(gameState.players)
  const players   = seatOrder.map(id => gameState.players[id]).filter(Boolean)
  const host      = players.find(p => p.isHost)
  const five = players.length >= 13
  const cols = players.length <= 4 ? players.length : five ? 5 : 4
  const med = five ? 32 : 34
  const pad = five ? 6 : 8

  // Things the game assigns automatically and never shows anyone during play — only seen here.
  const notes: string[] = []
  const redHerring = gameState.fortuneTellerRedHerringId ? gameState.players[gameState.fortuneTellerRedHerringId] : null
  if (redHerring) notes.push(`${redHerring.name} showed as the Demon to the Fortune Teller all game.`)
  const cryptoMark = gameState.cryptographerMarkedId ? gameState.players[gameState.cryptographerMarkedId] : null
  if (cryptoMark) notes.push(`${cryptoMark.name} was secretly marked for the Cryptographer’s guess.`)

  async function handlePlayAgain() {
    if (!gameState || !amHost || busy) return
    setBusy(true)
    try { await updateGame(resetToLobby(gameState) as Partial<GameState>) }
    finally { setBusy(false) }
  }

  async function handleLeave() {
    setConfirming(false)
    await (amHost ? closeRoom() : leaveGame())
  }

  return (
    <>
      <Screen fixedHeight>
        <TopStrip phase="Game over" />
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: 12 }}>
          <div style={{ position: 'relative', margin: '8px 24px 0', minHeight: 120, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '12px 16px' }}>
            <LampPool width={Math.min(viewW(), 480) - 48} height={120} />
            <div className="pg-result-title" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10 }}>
              <Icon name={isGoodWin ? 'good' : 'evil'} size={28} color={isGoodWin ? C.good : C.evil} />
              <h1 style={{ ...type.title, color: ct ? CLOCKTOWER.brass : C.chalk, margin: 0 }}>{isGoodWin ? 'Good wins' : 'Evil wins'}</h1>
            </div>
            {gameState.winReason && <p style={{ ...T.small, color: chalkA(0.75), margin: '6px 0 0', position: 'relative' }}>{gameState.winReason}</p>}
          </div>

          <div style={{ padding: '16px 16px 0', display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, columnGap: five ? 6 : 8, rowGap: five ? 10 : 12 }}>
            {players.map((p, i) => {
              const role = ROLES[p.role]
              const evil = p.role === 'goon' ? (gameState.goonIsEvil ?? false) : role.alignment === 'evil'
              const you = p.id === myPlayerId
              const name = role.name
              return (
                <div key={p.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 0 }}>
                  <div
                    className="pg-result-in"
                    style={{
                      width: '100%', borderRadius: 9, background: C.bone, padding: `${pad}px 4px`, boxSizing: 'border-box',
                      boxShadow: `inset 0 0 0 3px ${C.bone}, inset 0 0 0 4px ${ct ? CLOCKTOWER.brassOnBone : inkA(0.2)}${evil ? `, 0 0 0 2px ${CLOCKTOWER.SKY.lobby.base}, 0 0 0 4px ${C.evil}` : ''}`,
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minHeight: 2 * pad + med + 4 + 32,
                      '--i': i,
                    } as CSSProperties}
                    aria-label={`${p.name}: ${name}, ${evil ? 'evil' : 'good'}${p.alive ? '' : ', dead'}`}
                    role="img"
                  >
                    <Medallion roleId={p.role} size={med} surface="bone" alignment={evil ? 'evil' : 'good'} />
                    <div style={{ ...T.label, fontWeight: 600, fontSize: 13, lineHeight: '16px', color: C.ink, textAlign: 'center', hyphens: 'manual', overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {SOFT[p.role] ?? name}
                    </div>
                    {p.role === 'drunk' && (
                      <div style={{ ...T.label, fontSize: 11, lineHeight: '13px', color: inkA(0.7), textAlign: 'center' }}>
                        thought {ROLES[p.displayRole].name}
                      </div>
                    )}
                  </div>
                  {you ? (
                    <span style={{ ...YOU_PLATE, position: 'static', background: lamp.you, color: lamp.onYou, fontFamily: T.token.fontFamily }}>You</span>
                  ) : (
                    <span style={{ ...T.token, fontSize: 12, lineHeight: '16px', color: p.alive ? C.chalk : chalkA(0.5), maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.name}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          {notes.length > 0 && (
            <div style={{ padding: '18px 16px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {notes.map(n => <p key={n} style={{ ...T.small, color: C.smoke, margin: 0 }}>{n}</p>)}
            </div>
          )}
        </div>

        <ActionTray safeBottom>
          <div style={{ display: 'flex', gap: 8 }}>
            <SecondaryButton compact icon="eye" label="Full story" onClick={() => setStory(true)} style={{ flex: 1, width: 'auto', minWidth: 0 }} />
            <SecondaryButton compact label="Stats" onClick={() => setStats(true)} style={{ flex: 1, width: 'auto', minWidth: 0 }} />
          </div>
          {amHost
            ? <PrimaryButton label={busy ? 'Starting…' : 'Play again'} onClick={handlePlayAgain} disabled={busy} />
            : <WaitingTray names={host ? [host.name] : []} label={host ? `Waiting for ${host.name} to start another game` : 'Waiting for the host'} />}
          <DangerButton compact label={amHost ? 'Close room' : 'Leave room'} onClick={() => setConfirming(true)} />
        </ActionTray>
      </Screen>
      {story && (
        <Sheet title="The full story" onClose={() => setStory(false)}>
          <GameStory gameState={gameState} myPlayerId={myPlayerId} />
        </Sheet>
      )}
      {stats && (
        <Sheet title="Clocktower stats" onClose={() => setStats(false)}>
          <StatsView />
        </Sheet>
      )}
      {confirming && (
        <ConfirmRoomExit kind={amHost ? 'close' : 'leave'} onCancel={() => setConfirming(false)} onConfirm={handleLeave} />
      )}
    </>
  )
}
