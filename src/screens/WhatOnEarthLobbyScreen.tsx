import { useEffect, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { startWOEGame, startWOETeamGame, canStartWOETeams } from '../utils/woeGameLogic'
import { WOEMode, WOETeamId, WOE_TEAM_LABELS } from '../types/whatOnEarth'
import { ConfirmRoomExit } from '../components/shared'
import {
  LobbyLayout, TokenGrid, Segmented, Stepper, SettingsStrip, Sheet, BoardScene, BoardSide, openSeatCount,
} from '../design/components'
import type { SeatInfo } from '../design/components'
import { C, T, chalkA } from '../design/tokens'
import type { TeamId } from '../design/games'

type GameHook = ReturnType<typeof useGame>

const MIN_PLAYERS = 4
// Team A is Green, team B is Blue (WOE_TEAM_LABELS). Flags: circle for green, square for blue.
const TEAM_FLAG: Record<WOETeamId, TeamId> = { A: 'green', B: 'blue' }
const TEAM_COLOR: Record<WOETeamId, string> = { A: C.teamGreen, B: C.teamBlue }
// Round 8: each side of the board in its team's own deep colour (Chalk on them: 11.2 / 10.6)
const TEAM_DEEP: Record<WOETeamId, string> = { A: '#173D25', B: '#172E55' }

export function WhatOnEarthLobbyScreen({ game }: { game: GameHook }) {
  const { woeGameState, woeAmHost, myPlayerId, updateRoom, leaveGame, closeRoom } = game
  const [targetScore, setTargetScore] = useState(20)
  const [mode, setMode] = useState<WOEMode>('ffa')
  const [teamOf, setTeamOf] = useState<Record<string, WOETeamId>>({})
  const [unlimitedSkips, setUnlimitedSkips] = useState(false)
  const [lateJoin, setLateJoin] = useState(true)
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [showSettings, setShowSettings] = useState(false)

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
      await updateRoom({ ...updates, allowLateJoin: lateJoin } as Record<string, unknown>)
    } else {
      const updates = startWOEGame(woeGameState, targetScore, 150)
      await updateRoom({ ...updates, allowLateJoin: lateJoin } as Record<string, unknown>)
    }
  }

  const seatFor = (id: string, team?: WOETeamId): SeatInfo => ({
    id, name: players[id].name, you: id === myPlayerId, team: team ? TEAM_FLAG[team] : undefined, away: players[id].connected === false,
  })

  // Teams are the host's draft until the game starts, so only the host sees the team columns.
  const showTeams = woeAmHost && mode === 'teams'
  const need = MIN_PLAYERS - ordered.length

  const grid = <TokenGrid seats={ordered.map(id => seatFor(id))} openSeats={openSeatCount(ordered.length, MIN_PLAYERS, 10)} padding="12px 0 0" />
  // Direction 1: the two teams are the two sides of the board
  const sides = (
    <div style={{ display: 'flex', gap: 10, padding: '10px 16px 0' }}>
      {(['A', 'B'] as WOETeamId[]).map(tid => {
        const ids = tid === 'A' ? teamAIds : teamBIds
        return (
          <BoardSide key={tid} label={`${WOE_TEAM_LABELS[tid]} team`} color={TEAM_COLOR[tid]} deep={TEAM_DEEP[tid]} square={tid === 'B'}>
            {ids.length === 0
              ? <p style={{ ...T.small, color: chalkA(0.75), margin: '8px 8px 0' }}>No one yet</p>
              : <TokenGrid seats={ids.map(id => seatFor(id, tid))} columns={2} padding="8px 0 0" onTap={toggleTeam} behind={TEAM_DEEP[tid]} />}
          </BoardSide>
        )
      })}
    </div>
  )
  const seats = showTeams ? sides : grid

  // Round 8: the host's settings in a sheet behind one strip (everyone else has none, as before)
  const settingsBody = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8 }}>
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
      <div style={{ padding: '6px 0' }}>
        <div style={{ ...T.label, color: C.chalk, marginBottom: 8 }}>Joining late</div>
        <Segmented label="Joining late" value={lateJoin ? 'on' : 'off'} onChange={v => setLateJoin(v === 'on')}
          options={[{ value: 'on', label: 'Allowed' }, { value: 'off', label: 'Not allowed' }]} />
        <div style={{ ...T.small, color: C.smoke, marginTop: 6 }}>
          {lateJoin
            ? mode === 'teams' ? 'Someone with the code can join mid-game, on the smaller team.' : 'Someone with the code can join mid-game, level with whoever is last.'
            : 'Once the game starts, only its own players can come back in.'}
        </div>
      </div>
    </div>
  )
  const summary = mode === 'teams' ? `Teams · ${unlimitedSkips ? 'Unlimited' : 'Limited'} skips` : `Free-for-all · Race to ${targetScore}`
  const rangeText = `${MIN_PLAYERS} to 8+ players`
  const note = showTeams ? 'Tap a player to move them to the other team.' : woeAmHost ? 'You’re the host.' : undefined

  return (
    <>
      <LobbyLayout
        code={roomCode}
        joined={ordered.length}
        rangeText={rangeText}
        isHost={woeAmHost}
        hostName={host?.name}
        onExit={() => setConfirming(woeAmHost ? 'close' : 'leave')}
        scene={
          <BoardScene code={roomCode} rangeText={rangeText} joined={ordered.length} note={note} teams={showTeams}>{seats}</BoardScene>
        }
        strip={woeAmHost ? <SettingsStrip summary={summary} onOpen={() => setShowSettings(true)} /> : undefined}
        start={{
          label: canStart ? 'Start game' : mode === 'teams' ? 'Each team needs 2 players' : `Need ${need} more ${need === 1 ? 'player' : 'players'}`,
          onClick: handleStart,
          disabled: !canStart,
        }}
      />
      {showSettings && <Sheet title="Game settings" onClose={() => setShowSettings(false)}>{settingsBody}</Sheet>}
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </>
  )
}
