import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import { startWOEGame } from '../utils/woeGameLogic'

type GameHook = ReturnType<typeof useGame>

const MIN_PLAYERS = 4

export function WhatOnEarthLobbyScreen({ game }: { game: GameHook }) {
  const { woeGameState, woeAmHost, updateRoom, leaveGame } = game
  const [targetScore, setTargetScore] = useState(20)

  if (!woeGameState) return null
  const { players, seatOrder, roomCode } = woeGameState
  const ordered = seatOrder.filter(id => players[id])

  async function handleStart() {
    if (!woeGameState) return
    const updates = startWOEGame(woeGameState, targetScore, 150)
    await updateRoom(updates as Record<string, unknown>)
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

        {/* Players */}
        <div className="flex-shrink-0">
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>PLAYERS</p>
          <div className="flex flex-col gap-1.5">
            {ordered.map(id => {
              const p = players[id]
              return (
                <div key={id} style={{ display: 'flex', alignItems: 'center', height: 48, padding: '0 12px', borderRadius: 8, borderLeft: `3px solid ${p.color}`, background: 'rgba(255,255,255,.03)' }}>
                  <span style={{ fontFamily: '"Cinzel",serif', fontSize: 14, color: '#e8d5b0', flex: 1 }}>{p.name}</span>
                  {p.isHost
                    ? <span style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#7ee0a8' }}>host</span>
                    : <span style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: 'rgba(34,197,94,.7)' }}>joined</span>}
                </div>
              )
            })}
          </div>
        </div>

        {/* Host settings */}
        {woeAmHost && (
          <div className="rounded-[16px] p-4 flex-shrink-0" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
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

        {/* Rules */}
        <div className="rounded-[16px] p-4 flex-shrink-0" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#7ee0a8', marginBottom: 9, letterSpacing: .5 }}>How to Play</p>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(201,185,220,.72)', lineHeight: 1.65 }}>
            <p>Each turn, <span style={{ color: '#e8d5b0' }}>2 players are Aliens</span> — everyone else is a Human, translating a concept without saying its key words.</p>
            <p className="mt-[5px]">Aliens race to guess; Humans win together if 3+ concepts land in one turn (<em style={{ color: '#f0dca0' }}>everyone gets a boost</em>).</p>
            <p className="mt-[5px]">Roles rotate around the table every 2.5 minutes until someone reaches the target — <b>furthest along wins.</b></p>
          </div>
        </div>

        <div className="flex-1" />

        {/* Bottom CTAs */}
        <div className="flex-shrink-0 flex flex-col gap-3">
          {woeAmHost ? (
            <button className="w-full touch-manipulation active:scale-[.97] transition-transform"
              style={{ height: 52, borderRadius: 14, border: 'none', background: ordered.length >= MIN_PLAYERS ? 'linear-gradient(145deg,#7ee0a8,#3fae6f)' : 'rgba(136,120,168,.2)', color: ordered.length >= MIN_PLAYERS ? '#08140f' : 'rgba(136,120,168,.4)', fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 15, letterSpacing: 1, boxShadow: ordered.length >= MIN_PLAYERS ? '0 8px 22px rgba(126,224,168,.28)' : 'none' }}
              onClick={handleStart} disabled={ordered.length < MIN_PLAYERS}>
              {ordered.length < MIN_PLAYERS ? `Need ${MIN_PLAYERS}+ Players` : 'Start Game'}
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
