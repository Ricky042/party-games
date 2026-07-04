import { useEffect, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { startWOEGame, startWOETeamGame, canStartWOETeams } from '../utils/woeGameLogic'
import { WOEMode, WOETeamId, WOE_TEAM_LABELS } from '../types/whatOnEarth'
import { WOE, WOE_FONT_DISPLAY, WOE_FONT_BODY, WOE_FONT_MONO, WOE_TEAM_UI_COLORS, ComicBadge, WoeCTA } from '../components/woeShared'

type GameHook = ReturnType<typeof useGame>

const MIN_PLAYERS = 4

export function WhatOnEarthLobbyScreen({ game }: { game: GameHook }) {
  const { woeGameState, woeAmHost, updateRoom, leaveGame } = game
  const [targetScore, setTargetScore] = useState(20)
  const [mode, setMode] = useState<WOEMode>('ffa')
  const [teamOf, setTeamOf] = useState<Record<string, WOETeamId>>({})
  const [unlimitedSkips, setUnlimitedSkips] = useState(false)

  const players = woeGameState?.players ?? {}
  const seatOrder = woeGameState?.seatOrder ?? []
  const ordered = seatOrder.filter(id => players[id])
  const orderedKey = ordered.join(',')

  // Auto-balance newly-joined players onto whichever team is currently smaller; drop players
  // who left. Only matters for the host's local draft — nothing is synced until Start Game.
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
  const hostId = ordered.find(id => players[id]?.isHost)
  const otherIds = ordered.filter(id => id !== hostId)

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

  return (
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: WOE.bgBase, paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="woe-halftone absolute inset-0 pointer-events-none" style={{ opacity: .5 }} />
      <div className="starfield absolute inset-0 pointer-events-none animate-twinkle" />
      <div className="absolute inset-0 pointer-events-none" style={{
        background: `radial-gradient(ellipse 60% 45% at 50% 0%, rgba(140,255,62,.22), transparent 70%)`,
      }} />

      <div className="flex-1 flex flex-col z-10 px-[18px] gap-4 overflow-y-auto" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)', paddingTop: 8 }}>

        {/* Header */}
        <div className="text-center flex-shrink-0 pt-4">
          <div className="text-4xl woe-hover inline-block">🛸</div>
          <div className="woe-outline-txt" style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 22, lineHeight: 1.3, color: WOE.green, marginTop: 6 }}>
            WHAT ON EARTH<br />ARE YOU TALKING ABOUT?
          </div>
          <div className="mt-2.5 inline-block">
            <ComicBadge label="PARTY MODE" bg={WOE.magenta} rotate={-2} />
          </div>
        </div>

        {/* Room code */}
        <div className="text-center flex-shrink-0">
          <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 4, color: '#8878a8', textTransform: 'uppercase', marginBottom: 5 }}>Room Code</p>
          <div style={{ fontFamily: WOE_FONT_MONO, fontWeight: 700, fontSize: 36, letterSpacing: 8, color: WOE.green }}>{roomCode}</div>
          <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: 'rgba(136,120,168,.7)', marginTop: 4 }}>Share to invite · {ordered.length} joined</p>
        </div>

        {/* Host settings */}
        {woeAmHost && (
          <div className="rounded-[16px] p-3.5 flex-shrink-0 flex flex-col gap-3.5" style={{ background: 'rgba(255,255,255,.03)', border: '2px solid rgba(140,255,62,.18)' }}>
            <div>
              <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Mode</p>
              <div className="flex gap-2">
                {(['ffa', 'teams'] as WOEMode[]).map(m => (
                  <button
                    key={m}
                    className="flex-1 touch-manipulation"
                    style={{
                      height: 42, borderRadius: 10,
                      border: `2px solid ${mode === m ? WOE.green : 'rgba(136,120,168,.25)'}`,
                      background: mode === m ? 'rgba(140,255,62,.15)' : 'transparent',
                      fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 12,
                      color: mode === m ? WOE.green : '#8878a8',
                    }}
                    onClick={() => setMode(m)}
                  >
                    {m === 'teams' ? '⚔️ Teams' : '🎲 Free-for-all'}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'teams' ? (
              <button
                className="w-full flex items-center justify-between touch-manipulation"
                style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.08)' }}
                onClick={() => setUnlimitedSkips(v => !v)}
              >
                <span style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: '#8878a8', textAlign: 'left' }}>
                  Unlimited skips <span style={{ opacity: .7 }}>(recommended for first game)</span>
                </span>
                <span style={{
                  flexShrink: 0, width: 38, height: 21, borderRadius: 11, marginLeft: 10, position: 'relative',
                  background: unlimitedSkips ? 'rgba(140,255,62,.4)' : 'rgba(136,120,168,.2)',
                }}>
                  <span style={{
                    position: 'absolute', top: 2, left: unlimitedSkips ? 19 : 2, width: 17, height: 17, borderRadius: '50%',
                    background: unlimitedSkips ? WOE.green : '#8878a8', transition: 'left .15s',
                  }} />
                </span>
              </button>
            ) : (
              <div>
                <label style={{ fontFamily: WOE_FONT_BODY, fontSize: 13, color: '#8878a8' }}>
                  Race to: <span style={{ color: WOE.green, fontWeight: 700 }}>{targetScore} spaces</span>
                </label>
                <input
                  type="range" min={10} max={30} step={1} value={targetScore}
                  onChange={e => setTargetScore(Number(e.target.value))}
                  className="w-full mt-3"
                  style={{ accentColor: WOE.green }}
                />
                <div className="flex justify-between mt-1" style={{ fontFamily: WOE_FONT_BODY, fontSize: 10, color: '#8878a8' }}>
                  <span>Short</span><span>Standard</span><span>Long</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Players — Teams mode: one column per team, players move columns when they swap.
            FFA mode: host full-width row, everyone else in a condensed 2-col grid. */}
        <div className="flex-shrink-0">
          <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>
            {mode === 'teams' && woeAmHost ? 'Players — tap to swap team' : `Players (${ordered.length})`}
          </p>

          {mode === 'teams' ? (
            <div className="grid grid-cols-2 gap-2.5">
              {(['A', 'B'] as WOETeamId[]).map(tid => {
                const teamColor = WOE_TEAM_UI_COLORS[tid]
                const members = ordered.filter(id => teamOf[id] === tid)
                return (
                  <div key={tid} className="flex flex-col gap-1.5">
                    <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 10, color: teamColor, textAlign: 'center', textTransform: 'uppercase' }}>{WOE_TEAM_LABELS[tid]}</p>
                    {members.map(id => {
                      const p = players[id]
                      return (
                        <button
                          key={id}
                          disabled={!woeAmHost}
                          onClick={() => toggleTeam(id)}
                          className={woeAmHost ? 'touch-manipulation w-full' : 'w-full'}
                          style={{
                            display: 'flex', alignItems: 'center', gap: 4, height: 32, padding: '0 9px', borderRadius: 8,
                            borderLeft: `3px solid ${teamColor}`, background: `${teamColor}12`, minWidth: 0, textAlign: 'left',
                          }}
                        >
                          <span style={{ fontFamily: WOE_FONT_BODY, fontWeight: 600, fontSize: 12, color: '#e8d5b0', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                          {p.isHost && (
                            <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 7, color: '#0c0212', background: WOE.green, padding: '2px 5px', borderRadius: 4, flexShrink: 0 }}>HOST</span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          ) : (
            <>
              {hostId && players[hostId] && (
                <div
                  className="w-full"
                  style={{
                    display: 'flex', alignItems: 'center', height: 38, padding: '0 10px', borderRadius: 9,
                    borderLeft: `4px solid ${WOE.green}`, background: 'rgba(255,255,255,.03)',
                    marginBottom: 5, textAlign: 'left',
                  }}
                >
                  <span style={{ fontFamily: WOE_FONT_BODY, fontWeight: 600, fontSize: 13, color: '#e8d5b0', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{players[hostId].name}</span>
                  <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 8, color: '#0c0212', background: WOE.green, padding: '3px 7px', borderRadius: 5, flexShrink: 0 }}>HOST</span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-[5px]">
                {otherIds.map(id => {
                  const p = players[id]
                  return (
                    <div
                      key={id}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 4, height: 32, padding: '0 9px', borderRadius: 8,
                        borderLeft: `3px solid ${p.color}`, background: 'rgba(255,255,255,.03)', minWidth: 0, textAlign: 'left',
                      }}
                    >
                      <span style={{ fontFamily: WOE_FONT_BODY, fontWeight: 600, fontSize: 12, color: '#e8d5b0', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                      <span style={{ fontFamily: WOE_FONT_BODY, fontSize: 10, color: 'rgba(140,255,62,.8)', flexShrink: 0 }}>✓</span>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>

        <div className="flex-1" />

        {/* Bottom CTAs */}
        <div className="flex-shrink-0 flex flex-col gap-3 pb-2">
          {woeAmHost ? (
            <WoeCTA
              label={canStart ? 'START GAME' : mode === 'teams' ? 'NEED 2+ PER TEAM' : `NEED ${MIN_PLAYERS}+ PLAYERS`}
              onClick={handleStart}
              disabled={!canStart}
            />
          ) : (
            <p style={{ fontFamily: WOE_FONT_BODY, fontSize: 13, color: 'rgba(136,120,168,.6)', textAlign: 'center' }}>Waiting for host to start…</p>
          )}
          <button style={{ fontFamily: WOE_FONT_BODY, fontSize: 11, color: 'rgba(136,120,168,.5)', textAlign: 'center' }} className="touch-manipulation py-1" onClick={leaveGame}>
            Leave Game
          </button>
        </div>
      </div>
    </div>
  )
}
