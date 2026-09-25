import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { useGame } from '../hooks/useGame'
import { ROLES } from '../data/roles'
import { ConfirmRoomExit } from '../components/shared'
import { Screen, TopStrip, ActionTray, PrimaryButton, DangerButton, WaitingTray } from '../design/components'
import { C, T, CARD_SHADOW, inkA } from '../design/tokens'
import { Icon } from '../design/icons'
import { useGameTheme } from '../design/theme'
import { resetToLobby } from '../utils/gameLogic'
import { GameState } from '../types/game'

type GameHook = ReturnType<typeof useGame>

const CARD_W = 100, CARD_H = 130, CARD_PAD = 8

/** Largest font size (9–13 px) at which `text` fits on one line inside the card. */
function fitSize(text: string, max = 13, min = 9): number {
  const avail = CARD_W - CARD_PAD * 2
  return Math.max(min, Math.min(max, Math.floor(avail / (text.length * 0.58))))
}

export function WinScreen({ game }: { game: GameHook }) {
  const { gameState, myPlayerId, amHost, updateGame, leaveGame, closeRoom } = game
  const { emblem } = useGameTheme()
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  if (!gameState) return null

  const isGoodWin = gameState.winner === 'good'
  const seatOrder = gameState.seatOrder ?? Object.keys(gameState.players)
  const players   = seatOrder.map(id => gameState.players[id]).filter(Boolean)
  const host      = players.find(p => p.isHost)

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
          <div style={{ padding: '14px 16px 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Icon name={isGoodWin ? 'good' : 'evil'} size={30} color={isGoodWin ? C.good : C.evil} />
              <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>{isGoodWin ? 'Good wins' : 'Evil wins'}</h1>
            </div>
            {gameState.winReason && <p style={{ ...T.body, color: C.chalk, margin: '6px 0 0' }}>{gameState.winReason}</p>}
          </div>

          <div style={{ padding: '18px 12px 0', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', rowGap: 14, justifyItems: 'center' }}>
            {players.map((p, i) => {
              const role = ROLES[p.role]
              const evil = p.role === 'goon' ? (gameState.goonIsEvil ?? false) : role.alignment === 'evil'
              const you = p.id === myPlayerId
              return (
                <div key={p.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 0, maxWidth: CARD_W + 4 }}>
                  <div
                    className="pg-face-up"
                    style={{
                      width: CARD_W, height: CARD_H, borderRadius: 10, background: C.bone, boxShadow: CARD_SHADOW, padding: CARD_PAD,
                      boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                      '--i': i,
                    } as CSSProperties}
                    aria-label={`${p.name}: ${role.name}, ${evil ? 'evil' : 'good'}${p.alive ? '' : ', dead'}`}
                    role="img"
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: C.ink }}>
                      <Icon name={emblem} size={15} />
                      <Icon name={evil ? 'evil' : 'good'} size={16} color={evil ? C.evilOnBone : C.goodOnBone} />
                    </div>
                    <div>
                      <div style={{ ...T.label, fontWeight: 650, fontSize: fitSize(role.name), lineHeight: '16px', color: C.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {role.name}
                      </div>
                      {p.role === 'drunk' && (
                        <div style={{ ...T.label, fontSize: Math.min(10, fitSize(`thought ${ROLES[p.displayRole].name}`)), lineHeight: '13px', color: inkA(0.7), marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          thought {ROLES[p.displayRole].name}
                        </div>
                      )}
                      {evil && <div style={{ ...T.label, fontWeight: 700, fontSize: 11, lineHeight: '14px', color: C.evilOnBone, marginTop: 1 }}>Evil</div>}
                    </div>
                  </div>
                  <span style={{ ...T.token, color: you ? C.highlighter : p.alive ? C.chalk : C.smoke, maxWidth: CARD_W, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {you ? 'You' : p.name}{p.alive ? '' : ' (dead)'}
                  </span>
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
          {amHost
            ? <PrimaryButton label={busy ? 'Starting…' : 'Play again'} onClick={handlePlayAgain} disabled={busy} />
            : <WaitingTray names={host ? [host.name] : []} label={host ? `Waiting for ${host.name} to start another game` : 'Waiting for the host'} />}
          <DangerButton compact label={amHost ? 'Close room' : 'Leave room'} onClick={() => setConfirming(true)} />
        </ActionTray>
      </Screen>
      {confirming && (
        <ConfirmRoomExit kind={amHost ? 'close' : 'leave'} onCancel={() => setConfirming(false)} onConfirm={handleLeave} />
      )}
    </>
  )
}
