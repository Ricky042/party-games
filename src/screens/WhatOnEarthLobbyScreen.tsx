import { useEffect, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { startWOEGame, startWOETeamGame, canStartWOETeams } from '../utils/woeGameLogic'
import { WOEMode, WOETeamId, WOE_TEAM_LABELS, WOE_TEAM_COLORS } from '../types/whatOnEarth'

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
    <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: 'radial-gradient(ellipse 120% 65% at 50% -8%, #0e1e18 0%, #08140f 55%)', paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="starfield absolute inset-0 pointer-events-none animate-twinkle" />
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(34,197,94,.14), transparent 70%)',
      }} />

      <div className="flex-1 flex flex-col z-10 px-[18px] gap-6 overflow-y-auto" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)', paddingTop: 16 }}>

        {/* Header */}
        <div className="text-center flex-shrink-0 pt-4">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 5, color: '#7ee0a8', opacity: .6, textTransform: 'uppercase', marginBottom: 8 }}>INCOMING TRANSMISSION</p>
          <div style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 30, letterSpacing: 2, lineHeight: 1.15, color: '#d8f5e2' }}>WHAT ON EARTH<br />ARE YOU TALKING ABOUT?</div>
          <p style={{ fontFamily: 'Georgia,serif', fontStyle: 'italic', fontSize: 12, color: '#8878a8', marginTop: 8 }}>👽 Translate human concepts for the Aliens</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '16px 0' }}>
            <div style={{ flex: 1, height: 1, background: 'linear-gradient(90deg, transparent, rgba(126,224,168,.3))' }} />
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 14, color: 'rgba(126,224,168,.45)' }}>✦</span>
            <div style={{ flex: 1, height: 1, background: 'linear-gradient(90deg, rgba(126,224,168,.3), transparent)' }} />
          </div>
        </div>

        {/* Room code */}
        <div className="text-center flex-shrink-0">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 4, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>ROOM CODE</p>
          <div style={{ fontFamily: '"Courier New",monospace', fontWeight: 700, fontSize: 38, letterSpacing: 8, color: '#7ee0a8' }}>{roomCode}</div>
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(136,120,168,.6)', marginTop: 6 }}>Share to invite · {ordered.length} joined</p>
        </div>

        {/* Host settings */}
        {woeAmHost && (
          <div className="rounded-[16px] p-4 flex-shrink-0 flex flex-col gap-4" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
            <div>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Mode</p>
              <div className="flex gap-2">
                {(['ffa', 'teams'] as WOEMode[]).map(m => (
                  <button
                    key={m}
                    className="flex-1 touch-manipulation"
                    style={{
                      height: 40, borderRadius: 10,
                      border: `1px solid ${mode === m ? 'rgba(126,224,168,.6)' : 'rgba(136,120,168,.25)'}`,
                      background: mode === m ? 'rgba(126,224,168,.15)' : 'transparent',
                      fontFamily: '"Cinzel", Georgia, serif', fontSize: 12,
                      color: mode === m ? '#7ee0a8' : '#8878a8',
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
                <span style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: '#8878a8', textAlign: 'left' }}>
                  Unlimited skips <span style={{ opacity: .7 }}>(recommended for your first game)</span>
                </span>
                <span style={{
                  flexShrink: 0, width: 40, height: 22, borderRadius: 11, marginLeft: 10, position: 'relative',
                  background: unlimitedSkips ? 'rgba(126,224,168,.4)' : 'rgba(136,120,168,.2)',
                }}>
                  <span style={{
                    position: 'absolute', top: 2, left: unlimitedSkips ? 20 : 2, width: 18, height: 18, borderRadius: '50%',
                    background: unlimitedSkips ? '#7ee0a8' : '#8878a8', transition: 'left .15s',
                  }} />
                </span>
              </button>
            ) : (
              <div>
                <label style={{ fontFamily: 'Georgia, serif', fontSize: 13, color: '#8878a8' }}>
                  Race to: <span style={{ color: '#7ee0a8', fontWeight: 700 }}>{targetScore} spaces</span>
                </label>
                <input
                  type="range" min={10} max={30} step={1} value={targetScore}
                  onChange={e => setTargetScore(Number(e.target.value))}
                  className="w-full mt-3"
                />
                <div className="flex justify-between mt-1" style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>
                  <span>Short</span><span>Standard</span><span>Long</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Players / team assignment */}
        <div className="flex-shrink-0">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>
            {mode === 'teams' && woeAmHost ? 'Players — tap to swap team' : 'Players'}
          </p>
          <div className="flex flex-col gap-1.5">
            {ordered.map(id => {
              const p = players[id]
              const team = teamOf[id]
              const teamColor = team ? WOE_TEAM_COLORS[team] : p.color
              const isTeamsUI = mode === 'teams' && woeAmHost
              return (
                <button
                  key={id}
                  disabled={!isTeamsUI}
                  onClick={() => toggleTeam(id)}
                  className={isTeamsUI ? 'touch-manipulation' : ''}
                  style={{
                    display: 'flex', alignItems: 'center', height: 48, padding: '0 12px', borderRadius: 8,
                    borderLeft: `3px solid ${mode === 'teams' ? teamColor : p.color}`,
                    background: 'rgba(255,255,255,.03)', width: '100%', textAlign: 'left',
                  }}
                >
                  <span style={{ fontFamily: '"Cinzel",serif', fontSize: 14, color: '#e8d5b0', flex: 1 }}>{p.name}</span>
                  {mode === 'teams' && team && (
                    <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 11, fontWeight: 700, color: teamColor, marginRight: 10, textTransform: 'uppercase' }}>
                      {WOE_TEAM_LABELS[team]}
                    </span>
                  )}
                  {p.isHost
                    ? <span style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#7ee0a8' }}>host</span>
                    : <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: 'rgba(34,197,94,.7)' }}>joined</span>}
                </button>
              )
            })}
          </div>
        </div>

        {/* Rules */}
        <div className="rounded-[16px] p-4 flex-shrink-0" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#7ee0a8', marginBottom: 9, letterSpacing: .5 }}>How to Play</p>
          {mode === 'teams' ? (
            <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(201,185,220,.72)', lineHeight: 1.65 }}>
              <p>Teams <span style={{ color: '#e8d5b0' }}>Green and Blue take turns</span> — 2 minutes to translate as many concepts as you can for your Alien. The other team spectates (they know the word too — no pressure!).</p>
              <p className="mt-[5px]">Move 1 space per correct guess around the 16-space Orbit Tracker. Skips per turn are capped by your quadrant (4 → 3 → 2 → 1).</p>
              <p className="mt-[5px]"><em style={{ color: '#f0dca0' }}>Land on the other team's space</em> (Quadrant 2+) to trigger an Abduction — both Aliens race the same concept. Fall far enough behind and you can <em style={{ color: '#f0dca0' }}>Invade</em> the leader's turn to sabotage their scoring.</p>
              <p className="mt-[5px]">First team back to Start <b>completes the orbit and wins</b> — but both teams always get equal turns first.</p>
            </div>
          ) : (
            <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(201,185,220,.72)', lineHeight: 1.65 }}>
              <p>Each turn, <span style={{ color: '#e8d5b0' }}>2 players are Aliens</span> — everyone else is a Human, translating a concept without saying its key words.</p>
              <p className="mt-[5px]">Aliens race to guess; Humans win together if 3+ concepts land in one turn (<em style={{ color: '#f0dca0' }}>everyone gets a boost</em>).</p>
              <p className="mt-[5px]">Roles rotate around the table every 2.5 minutes until someone reaches the target — <b>furthest along wins.</b></p>
            </div>
          )}
        </div>

        <div className="flex-1" />

        {/* Bottom CTAs */}
        <div className="flex-shrink-0 flex flex-col gap-3">
          {woeAmHost ? (
            <button className="w-full touch-manipulation active:scale-[.97] transition-transform"
              style={{ height: 52, borderRadius: 14, border: 'none', background: canStart ? 'linear-gradient(145deg,#7ee0a8,#3fae6f)' : 'rgba(136,120,168,.2)', color: canStart ? '#08140f' : 'rgba(136,120,168,.4)', fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 15, letterSpacing: 1, boxShadow: canStart ? '0 8px 22px rgba(126,224,168,.28)' : 'none' }}
              onClick={handleStart} disabled={!canStart}>
              {canStart ? 'Start Game' : mode === 'teams' ? 'Need 2+ Per Team' : `Need ${MIN_PLAYERS}+ Players`}
            </button>
          ) : (
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(136,120,168,.6)', textAlign: 'center' }}>Waiting for host to start…</p>
          )}
          <button style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center' }} className="touch-manipulation py-1" onClick={leaveGame}>
            Leave Game
          </button>
        </div>
      </div>
    </div>
  )
}
