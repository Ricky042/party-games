import { useEffect, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { startWOEGame, startWOETeamGame, canStartWOETeams } from '../utils/woeGameLogic'
import { WOEMode, WOETeamId, WOE_TEAM_LABELS } from '../types/whatOnEarth'
import { WOE, WOE_FONT_DISPLAY, WOE_FONT_BODY, WOE_FONT_MONO, WOE_TEAM_UI_COLORS, ComicBadge, WoeCTA } from '../components/woeShared'

type GameHook = ReturnType<typeof useGame>

const MIN_PLAYERS = 4
const TEAM_TAGS: Record<WOETeamId, string> = { A: 'GRN', B: 'BLU' }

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

        {/* Players — host full-width row, everyone else in a condensed 2-col grid */}
        <div className="flex-shrink-0">
          <p style={{ fontFamily: WOE_FONT_BODY, fontWeight: 700, fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>
            {mode === 'teams' && woeAmHost ? 'Players — tap to swap team' : `Players (${ordered.length})`}
          </p>

          {hostId && players[hostId] && (() => {
            const host = players[hostId]
            const hostTeam = teamOf[hostId]
            const isTeamsUI = mode === 'teams' && woeAmHost
            return (
              <button
                disabled={!isTeamsUI}
                onClick={() => toggleTeam(hostId)}
                className={isTeamsUI ? 'touch-manipulation w-full' : 'w-full'}
                style={{
                  display: 'flex', alignItems: 'center', height: 38, padding: '0 10px', borderRadius: 9,
                  borderLeft: `4px solid ${mode === 'teams' && hostTeam ? WOE_TEAM_UI_COLORS[hostTeam] : WOE.green}`,
                  background: mode === 'teams' ? `${WOE.green}12` : 'rgba(255,255,255,.03)',
                  marginBottom: 5, textAlign: 'left',
                }}
              >
                <span style={{ fontFamily: WOE_FONT_BODY, fontWeight: 600, fontSize: 13, color: '#e8d5b0', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{host.name}</span>
                {mode === 'teams' && hostTeam && (
                  <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 9, color: WOE_TEAM_UI_COLORS[hostTeam], marginRight: 8, flexShrink: 0, textTransform: 'uppercase' }}>{WOE_TEAM_LABELS[hostTeam]}</span>
                )}
                <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 8, color: '#0c0212', background: WOE.green, padding: '3px 7px', borderRadius: 5, flexShrink: 0 }}>HOST</span>
              </button>
            )
          })()}

          <div className="grid grid-cols-2 gap-[5px]">
            {otherIds.map(id => {
              const p = players[id]
              const team = teamOf[id]
              const isTeamsUI = mode === 'teams' && woeAmHost
              const teamColor = team ? WOE_TEAM_UI_COLORS[team] : p.color
              return (
                <button
                  key={id}
                  disabled={!isTeamsUI}
                  onClick={() => toggleTeam(id)}
                  className={isTeamsUI ? 'touch-manipulation' : ''}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 4, height: 32, padding: '0 9px', borderRadius: 8,
                    borderLeft: `3px solid ${teamColor}`,
                    background: mode === 'teams' ? `${teamColor}0f` : 'rgba(255,255,255,.03)',
                    minWidth: 0, textAlign: 'left',
                  }}
                >
                  <span style={{ fontFamily: WOE_FONT_BODY, fontWeight: 600, fontSize: 12, color: '#e8d5b0', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                  {mode === 'teams' && team ? (
                    <span style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 8, color: teamColor, flexShrink: 0 }}>{TEAM_TAGS[team]}</span>
                  ) : (
                    <span style={{ fontFamily: WOE_FONT_BODY, fontSize: 10, color: 'rgba(140,255,62,.8)', flexShrink: 0 }}>✓</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Rules */}
        <div className="rounded-[16px] p-3.5 flex-shrink-0" style={{ background: 'rgba(255,255,255,.03)', border: '2px solid rgba(140,255,62,.18)' }}>
          <p style={{ fontFamily: WOE_FONT_DISPLAY, fontSize: 12, color: WOE.green, marginBottom: 8 }}>HOW TO PLAY{mode === 'teams' ? ' — TEAMS' : ''}</p>
          {mode === 'teams' ? (
            <div style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: 'rgba(201,185,220,.8)', lineHeight: 1.6 }}>
              <p>Teams <span style={{ color: '#e8d5b0', fontWeight: 700 }}>Green and Blue take turns</span> — 2 minutes to translate as many concepts as you can for your Alien. The other team spectates (they know the word too — no pressure!).</p>
              <p className="mt-[5px]">Move 1 space per correct guess around the 16-space Orbit Tracker. Skips per turn are capped by your quadrant (4 → 3 → 2 → 1).</p>
              <p className="mt-[5px]">Land on the other team's space to trigger an <span style={{ color: WOE.conceptGold, fontWeight: 700 }}>Abduction</span> — both Aliens race the same concept. Fall behind and you may <span style={{ color: WOE.conceptGold, fontWeight: 700 }}>Invade</span> the leader's turn.</p>
              <p className="mt-[5px]">First team back to Start <b>completes the orbit and wins</b> — but both teams always get equal turns first.</p>
            </div>
          ) : (
            <div style={{ fontFamily: WOE_FONT_BODY, fontSize: 12, color: 'rgba(201,185,220,.8)', lineHeight: 1.6 }}>
              <p>Each turn, <span style={{ color: '#e8d5b0', fontWeight: 700 }}>2 players are Aliens</span> — everyone else translates a concept without saying its key words. Aliens race to guess; 3+ correct in a turn boosts every Human. Roles rotate every 2.5 min until someone reaches the target.</p>
            </div>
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
