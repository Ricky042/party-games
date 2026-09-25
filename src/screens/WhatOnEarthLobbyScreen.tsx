import { useEffect, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { startWOEGame, startWOETeamGame, canStartWOETeams } from '../utils/woeGameLogic'
import { WOEMode, WOETeamId, WOE_TEAM_LABELS } from '../types/whatOnEarth'
import { ConfirmRoomExit } from '../components/shared'
import { LobbyLayout, TokenGrid, Segmented, Stepper, openSeatCount } from '../design/components'
import type { SeatInfo } from '../design/components'
import { C, T } from '../design/tokens'
import { useGameTheme } from '../design/theme'
import type { TeamId } from '../design/games'

type GameHook = ReturnType<typeof useGame>

const MIN_PLAYERS = 4
// Team A is Green, team B is Blue (WOE_TEAM_LABELS). Flags: circle for green, square for blue.
const TEAM_FLAG: Record<WOETeamId, TeamId> = { A: 'green', B: 'blue' }
const TEAM_COLOR: Record<WOETeamId, string> = { A: C.teamGreen, B: C.teamBlue }

function TeamColumn({ tid, seats, onTap }: { tid: WOETeamId; seats: SeatInfo[]; onTap?: (id: string) => void }) {
  const { lamp } = useGameTheme()
  return (
    <div style={{ flex: 1, borderRadius: 12, background: lamp.raised, padding: '12px 6px 14px', minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px 4px' }}>
        <span style={{ width: 14, height: 14, borderRadius: tid === 'A' ? '50%' : 2, background: TEAM_COLOR[tid], flex: 'none' }} />
        <span style={{ ...T.label, color: C.chalk }}>{WOE_TEAM_LABELS[tid]} team</span>
      </div>
      {seats.length === 0
        ? <p style={{ ...T.small, color: C.smoke, margin: '8px 8px 0' }}>No one yet</p>
        : <TokenGrid seats={seats} columns={2} padding="8px 0 0" onTap={onTap} />}
    </div>
  )
}

export function WhatOnEarthLobbyScreen({ game }: { game: GameHook }) {
  const { woeGameState, woeAmHost, myPlayerId, updateRoom, leaveGame, closeRoom } = game
  const [targetScore, setTargetScore] = useState(20)
  const [mode, setMode] = useState<WOEMode>('ffa')
  const [teamOf, setTeamOf] = useState<Record<string, WOETeamId>>({})
  const [unlimitedSkips, setUnlimitedSkips] = useState(false)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)

  const players = woeGameState?.players ?? {}
  const seatOrder = woeGameState?.seatOrder ?? []
  const ordered = seatOrder.filter(id => players[id])
  const orderedKey = ordered.join(',')

  // Auto-balance newly-joined players onto whichever team is currently smaller; drop players
  // who left. Only matters for the host's local draft — nothing is synced until Start game.
  useEffect(() => {
    setTeamOf(prev => {
      const next: Record<string, WOETeamId> = {}
      for (const id of ordered) {
        if (prev[id]) { next[id] = prev[id]; continue }
        const aCount = Object.values(next).filter(t => t === 'A').length
        const bCount = Object.values(next).filter(t => t === 'B').length
        next[id] = aCount <= bCount ? 'A' : 'B'
      }
      return next
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderedKey])

  if (!woeGameState) return null
  const { roomCode } = woeGameState

  const teamAIds = ordered.filter(id => teamOf[id] === 'A')
  const teamBIds = ordered.filter(id => teamOf[id] === 'B')
  const canStart = mode === 'teams' ? canStartWOETeams(teamAIds, teamBIds) : ordered.length >= MIN_PLAYERS
  const host = Object.values(players).find(p => p.isHost)

  function toggleTeam(id: string) {
    setTeamOf(prev => ({ ...prev, [id]: prev[id] === 'A' ? 'B' : 'A' }))
  }

  async function handleStart() {
    if (!woeGameState) return
    if (mode === 'teams') {
      const updates = startWOETeamGame(woeGameState, teamAIds, teamBIds, unlimitedSkips)
      await updateRoom(updates as Record<string, unknown>)
    } else {
      const updates = startWOEGame(woeGameState, targetScore, 150)
      await updateRoom(updates as Record<string, unknown>)
    }
  }

  const seatFor = (id: string, team?: WOETeamId): SeatInfo => ({
    id, name: players[id].name, you: id === myPlayerId, team: team ? TEAM_FLAG[team] : undefined,
  })

  // Teams are the host's draft until the game starts, so only the host sees the team columns.
  const showTeams = woeAmHost && mode === 'teams'
  const need = MIN_PLAYERS - ordered.length

  const seats = showTeams ? (
    <div style={{ padding: '10px 16px 0' }}>
      <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Tap a player to move them to the other team.</p>
      <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
        <TeamColumn tid="A" seats={teamAIds.map(id => seatFor(id, 'A'))} onTap={toggleTeam} />
        <TeamColumn tid="B" seats={teamBIds.map(id => seatFor(id, 'B'))} onTap={toggleTeam} />
      </div>
    </div>
  ) : (
    <TokenGrid seats={ordered.map(id => seatFor(id))} openSeats={openSeatCount(ordered.length, MIN_PLAYERS, 10)} />
  )

  const settings = woeAmHost ? (
    <>
      <div style={{ padding: '6px 0' }}>
        <div style={{ ...T.label, color: C.chalk, marginBottom: 8 }}>Mode</div>
        <Segmented label="Mode" value={mode} onChange={setMode}
          options={[{ value: 'teams', label: 'Teams' }, { value: 'ffa', label: 'Free-for-all' }]} />
        <div style={{ ...T.small, color: C.smoke, marginTop: 6 }}>
          {mode === 'teams' ? 'Two teams race round the orbit. First team round wins.' : 'Everyone for themselves. First to the target wins.'}
        </div>
      </div>
      {mode === 'teams' ? (
        <div style={{ padding: '6px 0' }}>
          <div style={{ ...T.label, color: C.chalk, marginBottom: 8 }}>Skips</div>
          <Segmented label="Skips" value={unlimitedSkips ? 'unlimited' : 'limited'} onChange={v => setUnlimitedSkips(v === 'unlimited')}
            options={[{ value: 'limited', label: 'Limited' }, { value: 'unlimited', label: 'Unlimited' }]} />
          <div style={{ ...T.small, color: C.smoke, marginTop: 6 }}>Unlimited is easier for a first game.</div>
        </div>
      ) : (
        <Stepper label="Race to (spaces)" value={targetScore} onChange={setTargetScore} min={10} max={30} />
      )}
    </>
  ) : undefined

  return (
    <>
      <LobbyLayout
        code={roomCode}
        joined={ordered.length}
        rangeText={`${MIN_PLAYERS} to 8+ players`}
        isHost={woeAmHost}
        hostName={host?.name}
        onExit={() => setConfirming(woeAmHost ? 'close' : 'leave')}
        seats={seats}
        settings={settings}
        start={{
          label: canStart ? 'Start game' : mode === 'teams' ? 'Each team needs 2 players' : `Need ${need} more ${need === 1 ? 'player' : 'players'}`,
          onClick: handleStart,
          disabled: !canStart,
        }}
      />
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </>
  )
}
