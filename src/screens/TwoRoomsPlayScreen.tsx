import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import {
  advanceTRBRound, returnToTRBLobby, getTRBHostageCounts, TRB_ROLE_INFO, TRB_ROUND_DURATIONS,
} from '../utils/twoRoomsLogic'
import type { TRBGameState, TRBPlayer, TRBTeam } from '../types/twoRooms'
import { RoomSettingsSheet, ConfirmRoomExit } from '../components/shared'
import {
  Screen, TopStrip, ActionTray, PrimaryButton, DangerButton, WaitingTray, SecretCard, HUD, Sheet, LampPool,
} from '../design/components'
import type { HudItem } from '../design/components'
import { C, T, chalkA, inkA } from '../design/tokens'
import { viewH, viewW } from '../design/simulate'

type GameHook = ReturnType<typeof useGame>

const TEAM_COLOR: Record<TRBTeam, string> = { red: C.teamRed, blue: C.teamBlue, grey: C.teamGrey }
const TEAM_NAME: Record<TRBTeam, string> = { red: 'Red team', blue: 'Blue team', grey: 'No team' }
const HudSpace = () => <div style={{ height: 'calc(56px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', flex: 'none' }} />

/** Team flag + name: a circle for red, a square for blue or grey — never colour alone. */
function TeamChip({ team }: { team: TRBTeam }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, padding: '0 10px 0 6px', borderRadius: 14, background: inkA(0.08), alignSelf: 'flex-start' }}>
      <span aria-hidden style={{ width: 14, height: 14, borderRadius: team === 'red' ? '50%' : 2, background: TEAM_COLOR[team] }} />
      <span style={{ ...T.label, fontWeight: 650, fontSize: 13, color: C.ink }}>{TEAM_NAME[team]}</span>
    </span>
  )
}

/** Two Rooms' motif: the door on your card carries your room. */
function Door() {
  return (
    <div aria-hidden style={{ width: 44, height: 68, borderRadius: '4px 4px 0 0', border: `2.5px solid ${C.ink}`, position: 'relative', background: inkA(0.06), flex: 'none' }}>
      <span style={{ position: 'absolute', right: 6, top: 34, width: 6, height: 6, borderRadius: '50%', background: C.ink }} />
    </div>
  )
}

function RoomRoleCard({ me, width, reveal }: { me: TRBPlayer; width: number; reveal?: boolean }) {
  const info = me.role ? TRB_ROLE_INFO[me.role] : null
  const small = width < 220
  return (
    <SecretCard
      kind="Your room and role"
      width={width}
      hint hintNoun="room and role" deal={reveal} holdRing={reveal}
      face={
        <div style={{ display: 'flex', flexDirection: 'column', gap: small ? 8 : 12 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
            <Door />
            <div style={{ ...T.title, fontSize: small ? 28 : 34, lineHeight: 1.1, color: C.ink, whiteSpace: 'nowrap' }}>Room {me.room ?? '?'}</div>
          </div>
          {info && <TeamChip team={info.team} />}
          {info && <div style={{ ...T.reveal, fontSize: small ? 22 : 26, lineHeight: 1.1, color: C.ink }}>{info.label}</div>}
          {info && <div style={{ ...T.small, fontSize: small ? 12 : 13, lineHeight: small ? '16px' : '18px', color: inkA(0.85) }}>{info.detail}</div>}
        </div>
      }
    />
  )
}

function HostageSheet({ gs, onClose }: { gs: TRBGameState; onClose: () => void }) {
  const playerCount = Object.keys(gs.players).length
  const counts = getTRBHostageCounts(playerCount)
  return (
    <Sheet title="Hostage swaps" onClose={onClose}>
      <p style={{ ...T.small, color: C.smoke, margin: '4px 0 12px' }}>
        Each room sends this many hostages to the other room when the round ends. For {playerCount} players.
      </p>
      {[0, 1, 2].map(i => {
        const now = i === gs.roundIndex
        return (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', minHeight: 52, borderBottom: `1px solid ${chalkA(0.1)}`,
            background: now ? chalkA(0.06) : 'transparent', margin: '0 -16px', padding: '0 16px',
          }}>
            <span style={{ ...T.label, color: C.chalk, flex: 1 }}>Round {i + 1}{now ? ' (now)' : ''}</span>
            <span style={{ ...T.tally, fontSize: 16, fontWeight: 600, color: C.chalk, width: 80 }}>{TRB_ROUND_DURATIONS[i] / 60} min</span>
            <span style={{ ...T.label, color: C.chalk, width: 100, textAlign: 'right' }}>{counts[i]} {counts[i] === 1 ? 'hostage' : 'hostages'}</span>
          </div>
        )
      })}
      <p style={{ ...T.small, color: C.smoke, margin: '14px 0 0' }}>11 to 21 players: 2, 1, 1 hostages. 22 or more: 3, 2, 1.</p>
      <p style={{ ...T.small, color: C.smoke, margin: '10px 0 0' }}>Leaders pick the hostages. Hostages can’t talk while crossing.</p>
      <p style={{ ...T.small, color: C.smoke, margin: '10px 0 0' }}>
        When time runs out, if the President and the Bomber are in the same room, the Red team wins. Otherwise the Blue team wins.
      </p>
    </Sheet>
  )
}

export function TwoRoomsPlayScreen({ game }: { game: GameHook }) {
  const { trbGameState, trbMyPlayer, trbAmHost, updateRoom, leaveGame, closeRoom } = game

  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [open, setOpen] = useState<HudItem | null>(null)
  const [confirmExit, setConfirmExit] = useState(false)
  const trbGameRef = useRef(trbGameState)
  useEffect(() => { trbGameRef.current = trbGameState })

  const phase            = trbGameState?.phase ?? 'lobby'
  const roundIndex       = trbGameState?.roundIndex ?? -1
  const roundTimerEndsAt = trbGameState?.roundTimerEndsAt ?? null
  const players          = trbGameState?.players ?? {}
  const playerCount      = Object.keys(players).length

  useEffect(() => {
    if (!roundTimerEndsAt) { setTimeLeft(null); return }
    const tick = () => setTimeLeft(Math.max(0, Math.ceil((roundTimerEndsAt - Date.now()) / 1000)))
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [roundTimerEndsAt])

  if (!trbGameState || !trbMyPlayer) return null
  const gs = trbGameState

  const hostageCounts = getTRBHostageCounts(playerCount)
  const room = trbMyPlayer.room
  const host = players[gs.hostId]

  async function handleAdvance() {
    await updateRoom(advanceTRBRound(gs) as Record<string, unknown>)
  }
  async function handlePlayAgain() {
    await updateRoom(returnToTRBLobby(gs) as Record<string, unknown>)
  }

  const timerRunning = roundIndex >= 0 && timeLeft !== null && timeLeft > 0
  const awaitingAdvance = roundIndex === -1 || (roundIndex >= 0 && timeLeft === 0)
  const continueLabel = roundIndex === -1 ? 'Start round 1' : roundIndex < 2 ? `Start round ${roundIndex + 2}` : 'Show the result'

  const settings = open === 'settings' && (
    <RoomSettingsSheet amHost={trbAmHost} onLeave={leaveGame} onCloseRoom={closeRoom} onClose={() => setOpen(null)} />
  )

  // ── Result ─────────────────────────────────────────────────────────────────
  if (phase === 'ended') {
    return (
      <>
        <Screen fixedHeight>
          <TopStrip phase="Game over" />
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 12px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div data-trb="result">
              <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>Time’s up</h1>
              <p style={{ ...T.body, color: C.chalk, margin: '6px 0 0' }}>
                Everyone reveals now. Is the President in the same room as the Bomber? If they are, the Red team wins. If not, the Blue team wins.
              </p>
              <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>The Gambler announces their guess before anyone reveals.</p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <RoomRoleCard me={trbMyPlayer} width={200} />
            </div>
          </div>
          <ActionTray safeBottom>
            {trbAmHost
              ? <PrimaryButton label="Play again" onClick={handlePlayAgain} />
              : <WaitingTray names={host ? [host.name] : []} label={host ? `Waiting for ${host.name} to play again` : 'Waiting for the host'} />}
            <DangerButton compact label={trbAmHost ? 'Close room' : 'Leave room'} onClick={() => setConfirmExit(true)} />
          </ActionTray>
        </Screen>
        {confirmExit && (
          <ConfirmRoomExit kind={trbAmHost ? 'close' : 'leave'} onCancel={() => setConfirmExit(false)}
            onConfirm={async () => { setConfirmExit(false); await (trbAmHost ? closeRoom() : leaveGame()) }} />
        )}
      </>
    )
  }

  const hud = (
    <>
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 40 }}>
        <div style={{ maxWidth: 480, margin: '0 auto' }}>
          <HUD active={open} items={['myCard', 'rules', 'settings']} onSelect={item => setOpen(open === item ? null : item)} />
        </div>
      </div>
      {open === 'myCard' && (
        <Sheet title="My card" onClose={() => setOpen(null)}>
          <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 8px' }}>
            <RoomRoleCard me={trbMyPlayer} width={220} />
          </div>
        </Sheet>
      )}
      {open === 'rules' && <HostageSheet gs={gs} onClose={() => setOpen(null)} />}
      {settings}
    </>
  )

  const tray = trbAmHost && awaitingAdvance
    ? <PrimaryButton tut="continue" label={continueLabel} onClick={handleAdvance} />
    : roundIndex === -1
      ? <WaitingTray names={host ? [host.name] : []} label={host ? `Waiting for ${host.name} to start round 1` : 'Waiting for the host to start round 1'} />
      : !timerRunning
        ? <WaitingTray names={host ? [host.name] : []} label={roundIndex < 2 ? 'Swap hostages. Waiting for the host to start the next round.' : 'Waiting for the host to show the result.'} />
        : null

  // ── Before round 1: your room and role (Secret reveal) ──────────────────────
  if (roundIndex === -1) {
    const cardWidth = Math.min(240, Math.max(190, Math.round((viewH() - 380) * 5 / 7)))
    return (
      <>
        <Screen fixedHeight>
          <TopStrip phase="Get ready" />
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: '16px 16px 20px' }}>
            <div data-trb="room" style={{ textAlign: 'center' }}>
              <div style={{ ...T.lead, color: C.chalk }}>Go to room {room ?? '?'}</div>
              <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>Your room is public. Your team and role stay on the card.</div>
            </div>
            <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
              <LampPool width={Math.min(viewW(), 480) - 24} height={Math.round(cardWidth * 1.4 * 1.15)} />
              <div data-trb="card"><RoomRoleCard me={trbMyPlayer} width={cardWidth} reveal /></div>
            </div>
          </div>
          {tray && <ActionTray>{tray}</ActionTray>}
          <HudSpace />
        </Screen>
        {hud}
      </>
    )
  }

  // ── Rounds ──────────────────────────────────────────────────────────────────
  const hostages = hostageCounts[roundIndex]
  return (
    <>
      <Screen fixedHeight>
        <TopStrip
          phase={`Room ${room ?? '?'}, round ${roundIndex + 1} of 3`}
          clock={timerRunning ? { secondsLeft: timeLeft!, fraction: timeLeft! / TRB_ROUND_DURATIONS[roundIndex] } : undefined}
        />
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 12px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {timerRunning ? (
            <div>
              <div style={{ ...T.lead, color: C.chalk }}>Find the President. Or hide them.</div>
              <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>Talk it over, and agree who leads your room. The leader picks the hostages.</div>
            </div>
          ) : (
            <div>
              <div style={{ ...T.lead, color: C.chalk }}>Round over. Swap hostages now.</div>
              <div style={{ ...T.small, color: C.smoke, marginTop: 2 }}>Each room’s leader sends {hostages} {hostages === 1 ? 'hostage' : 'hostages'} to the other room. Hostages can’t talk while crossing.</div>
            </div>
          )}
          <div data-trb="hostages" style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--pg-raised)', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ flex: 1 }}>
              <div style={{ ...T.small, color: C.smoke }}>This round</div>
              <div style={{ ...T.label, color: C.chalk }}>{hostages} {hostages === 1 ? 'hostage' : 'hostages'} each way</div>
            </div>
            <button type="button" className="pg-focus" onClick={() => setOpen('rules')}
              style={{ ...T.small, color: C.chalk, textDecoration: 'underline', textUnderlineOffset: 3, background: 'transparent', minHeight: 44 }}>
              Hostage chart
            </button>
          </div>
          <p style={{ ...T.small, color: C.smoke, margin: 0 }}>
            Your team and role are under My card. When time runs out, if the President and the Bomber share a room, the Red team wins. Otherwise the Blue team wins.
          </p>
        </div>
        {tray && <ActionTray>{tray}</ActionTray>}
        <HudSpace />
      </Screen>
      {hud}
    </>
  )
}
