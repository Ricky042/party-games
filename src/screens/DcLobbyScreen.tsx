import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { DcFrame, Label } from '../components/dc/Frame'
import { BottomBar, PrimaryButton, SecondaryButton, WaitingButton } from '../components/dc/BottomBar'
import { color, font, shadow } from '../components/dc/tokens'
import { DC_MAX_PLAYERS, DC_MIN_PLAYERS, dcPatch, startDc } from '../utils/dcLogic'

type GameHook = ReturnType<typeof useGame>

/**
 * The DC Deck-Building Game's lobby (HANDOFF_DC.md S1): the masthead, the room code to read out, the seats, and Start
 * for the host once two to five are here. Heroes are dealt at Start (the reveal is the game screen's, 1c).
 */
export function DcLobbyScreen({ game }: { game: GameHook }) {
  const { dcGameState: gs, dcAmHost, myPlayerId, updateRoomPaths, leaveGame, closeRoom } = game
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [error, setError] = useState<string | undefined>()
  if (!gs) return null
  const seats = gs.seatOrder.filter(id => gs.players[id])
  const open = Math.max(0, DC_MAX_PLAYERS - seats.length)

  async function start() {
    if (!gs) return
    const next = startDc(gs)
    if (!next) { setError(`Two to ${DC_MAX_PLAYERS} players are needed to start.`); return }
    setError(undefined)
    try { await updateRoomPaths(dcPatch(gs, next)) } catch { setError('Couldn’t start the game. Check your connection and try again.') }
  }

  return (
    <DcFrame>
      {/* Masthead: the price box and the title */}
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, height: 43 }}>
        <div style={{ flex: 'none', background: color.white, border: '2px solid ' + color.ink, padding: '3px 6px', textAlign: 'center', lineHeight: 1 }}>
          <div style={{ fontFamily: font.display, fontSize: 18 }}>2–5</div>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.06em' }}>HEROES</div>
        </div>
        <div style={{ fontFamily: font.display, fontSize: 30, letterSpacing: '.04em', lineHeight: 1 }}>DC DECK-BUILDING</div>
      </div>

      {/* The room code */}
      <div style={{ flex: 'none', margin: '0 -1px', background: color.white, border: '2.5px solid ' + color.ink, boxShadow: '4px 4px 0 ' + color.ink,
        transform: 'rotate(-1deg)', padding: '10px 12px 12px', textAlign: 'center' }}>
        <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 12, letterSpacing: '.12em' }}>ROOM CODE</div>
        <div style={{ fontFamily: font.display, fontSize: 96, lineHeight: 0.95, letterSpacing: '.14em', paddingLeft: '.14em' }}>{gs.roomCode}</div>
      </div>

      <Label note="Heroes are dealt at Start">AT THE TABLE · {seats.length} OF {DC_MAX_PLAYERS}</Label>

      {/* Seats (flex) */}
      <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {seats.map(id => {
          const p = gs.players[id]
          const you = id === myPlayerId
          const away = p.connected === false
          return (
            <div key={id} style={{ flex: '1 1 0', minHeight: 44, maxHeight: 62, display: 'flex', alignItems: 'center', gap: 10, padding: '0 10px',
              background: color.card, border: '2px ' + (away ? 'dashed' : 'solid') + ' ' + color.ink, borderRadius: 5, boxShadow: away ? 'none' : shadow.tile }}>
              <div style={{ width: 34, height: 34, flex: 'none', borderRadius: '50%', background: you ? color.gold : color.ink, color: you ? color.ink : color.card,
                border: '2px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 19 }}>
                {(p.name.trim()[0] ?? '?').toUpperCase()}
              </div>
              <div style={{ flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 21, letterSpacing: '.03em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {p.name.toUpperCase()}
              </div>
              {you || p.isHost ? (
                <div style={{ flex: 'none', background: color.ink, color: color.card, fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.06em', padding: '3px 6px' }}>
                  {[you ? 'YOU' : '', p.isHost ? 'HOST' : ''].filter(Boolean).join(' · ')}
                </div>
              ) : null}
              <div style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 12.5, color: away ? color.ink : color.muted }}>
                {away ? 'AWAY' : '✓ Here'}
              </div>
            </div>
          )
        })}
        {Array.from({ length: open }, (_, i) => (
          <div key={'open' + i} style={{ flex: '1 1 0', minHeight: 44, maxHeight: 62, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '0 12px',
            border: '2px dashed rgba(43,33,25,.45)', borderRadius: 5, color: color.muted }}>
            <div style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.04em' }}>SEAT OPEN</div>
            {i === 0 ? <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12.5 }}>Share the code to fill it</div> : null}
          </div>
        ))}
      </div>

      {error ? <div role="alert" style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 13, color: color.stamp }}>{error}</div> : null}

      <BottomBar>
        <SecondaryButton onPress={() => setConfirming(dcAmHost ? 'close' : 'leave')}>Leave</SecondaryButton>
        {dcAmHost
          ? (seats.length >= DC_MIN_PLAYERS
              ? <PrimaryButton onPress={start}>START · {seats.length} PLAYERS</PrimaryButton>
              : <WaitingButton>WAITING FOR PLAYERS</WaitingButton>)
          : <WaitingButton>THE HOST STARTS</WaitingButton>}
      </BottomBar>

      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </DcFrame>
  )
}
