import { useEffect, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import {
  markWOEGuess, skipWOEConcept, resolveWOETurn, returnToWOELobby,
  markTeamRaceWin, skipTeamConcept, resolveTeamTurn,
} from '../utils/woeGameLogic'
import { SignalTopBar, GoldCTA } from '../components/shared'
import { WOEGameState, WOETeamId } from '../types/whatOnEarth'

type GameHook = ReturnType<typeof useGame>

function randomTranslatorSequence(): string[] {
  const len = 4 + Math.floor(Math.random() * 3) // 4-6 letters
  const out: string[] = []
  for (let i = 0; i < len; i++) {
    out.push(Math.random() < 0.15 ? '_' : String.fromCharCode(65 + Math.floor(Math.random() * 26)))
  }
  return out
}

function TranslatorCard() {
  const [seq, setSeq] = useState<string[]>(randomTranslatorSequence)
  return (
    <div className="rounded-[16px] p-4 flex flex-col items-center gap-3" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
      <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>Your Translator Card</p>
      <div className="flex gap-2">
        {seq.map((ch, i) => (
          <div key={i} className="flex items-center justify-center" style={{
            width: 34, height: 40, borderRadius: 8,
            background: 'rgba(126,224,168,.08)', border: '1px solid rgba(126,224,168,.3)',
            fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 18, color: '#7ee0a8',
          }}>
            {ch}
          </div>
        ))}
      </div>
      <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: 'rgba(136,120,168,.6)', textAlign: 'center' }}>
        Only say words starting with these letters, in order (underscore = any letter).
      </p>
      <button className="touch-manipulation" style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#7ee0a8' }} onClick={() => setSeq(randomTranslatorSequence())}>
        🔀 New Letters
      </button>
    </div>
  )
}

function ScoreBoard({ gs }: { gs: WOEGameState }) {
  const sorted = [...gs.seatOrder].filter(id => gs.players[id]).sort((a, b) => gs.players[b].score - gs.players[a].score)
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {sorted.map(id => {
        const p = gs.players[id]
        const pct = Math.min(100, Math.round((p.score / gs.targetScore) * 100))
        return (
          <div key={id} className="flex items-center gap-2" style={{ height: 34 }}>
            <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: '#e8d5b0', width: 84, flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
            <div className="flex-1 rounded-full overflow-hidden" style={{ height: 8, background: 'rgba(255,255,255,.06)' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: p.color, borderRadius: 999 }} />
            </div>
            <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: '#7ee0a8', width: 24, textAlign: 'right', flexShrink: 0 }}>{p.score}</span>
          </div>
        )
      })}
    </div>
  )
}

function TeamScoreBoard({ gs }: { gs: WOEGameState }) {
  const teams = gs.teams!
  const teamColor: Record<WOETeamId, string> = { A: '#7ee0a8', B: '#ec4899' }
  return (
    <div className="flex flex-col gap-3 w-full">
      {(['A', 'B'] as WOETeamId[]).map(tid => {
        const team = teams[tid]
        const pct = Math.min(100, Math.round((team.score / gs.targetScore) * 100))
        const alienName = gs.players[team.memberIds[team.alienIndex]]?.name ?? '?'
        return (
          <div key={tid}>
            <div className="flex items-center gap-2">
              <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 13, color: teamColor[tid], width: 64, flexShrink: 0 }}>TEAM {tid}</span>
              <div className="flex-1 rounded-full overflow-hidden" style={{ height: 10, background: 'rgba(255,255,255,.06)' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: teamColor[tid], borderRadius: 999 }} />
              </div>
              <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: teamColor[tid], width: 28, textAlign: 'right', flexShrink: 0 }}>{team.score}</span>
            </div>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: 'rgba(136,120,168,.6)', marginTop: 3, marginLeft: 72 }}>
              {team.memberIds.map(id => gs.players[id]?.name).join(', ')} · Alien: {alienName}
            </p>
          </div>
        )
      })}
    </div>
  )
}

export function WhatOnEarthPlayScreen({ game }: { game: GameHook }) {
  const { woeGameState, woeMyPlayer, woeAmHost, myPlayerId, updateRoom, leaveGame, closeRoom } = game

  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [showMenu, setShowMenu] = useState(false)
  const resolvedForRef = useRef<number | null>(null)
  const gsRef = useRef(woeGameState)
  useEffect(() => { gsRef.current = woeGameState })

  useEffect(() => {
    const endsAt = woeGameState?.turnTimerEndsAt ?? null
    if (!endsAt || woeGameState?.phase !== 'playing') { setTimeLeft(null); return }
    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
      setTimeLeft(left)
      if (left === 0 && woeAmHost && resolvedForRef.current !== endsAt) {
        const gs = gsRef.current
        if (!gs || gs.turnTimerEndsAt !== endsAt) return
        resolvedForRef.current = endsAt
        const updates = gs.mode === 'teams' ? resolveTeamTurn(gs) : resolveWOETurn(gs)
        updateRoom(updates as Record<string, unknown>).catch(() => { resolvedForRef.current = null })
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [woeGameState?.turnTimerEndsAt, woeGameState?.phase, woeAmHost])

  if (!woeGameState || !woeMyPlayer) return null
  const gs = woeGameState
  const isTeams = gs.mode === 'teams'

  // ── GAME OVER ────────────────────────────────────────────────────────────────
  if (gs.phase === 'ended') {
    async function handlePlayAgain() {
      await updateRoom(returnToWOELobby(gs) as Record<string, unknown>)
    }
    return (
      <div className="min-h-dvh flex flex-col relative overflow-hidden" style={{ background: 'radial-gradient(ellipse 120% 65% at 50% -8%, #0e1e18 0%, #08140f 55%)', paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="starfield absolute inset-0 pointer-events-none animate-twinkle" />
        <div className="flex-1 flex flex-col z-10 px-[18px] gap-6 overflow-y-auto items-center justify-center" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)' }}>
          <div className="text-6xl">🛸</div>
          <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, color: '#7ee0a8', textAlign: 'center' }}>{gs.winReason}</p>
          <div className="w-full max-w-sm">
            {isTeams ? <TeamScoreBoard gs={gs} /> : <ScoreBoard gs={gs} />}
          </div>
          {woeAmHost && <GoldCTA label="Play Again" onClick={handlePlayAgain} />}
          <button className="touch-manipulation" style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(136,120,168,.5)' }} onClick={leaveGame}>Leave Game</button>
        </div>
      </div>
    )
  }

  // ── Shared chrome (top bar + menu) ───────────────────────────────────────────
  const topBar = (
    <>
      <div className="pt-3">
        <SignalTopBar
          game="EARTH"
          playerName={woeMyPlayer.name}
          phase={!isTeams && gs.isTiebreaker ? 'Tiebreaker!' : 'Playing'}
          rightElement={
            <button onClick={() => setShowMenu(true)} style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: '#8878a8' }}>⚙️</button>
          }
        />
      </div>
      {showMenu && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center" onClick={() => setShowMenu(false)}>
          <div className="w-full max-w-sm rounded-t-[22px] p-6 flex flex-col gap-3"
               style={{ background: '#0e1e18', border: '1px solid rgba(255,255,255,.08)' }}
               onClick={e => e.stopPropagation()}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, color: '#8878a8', textAlign: 'center', letterSpacing: 3, textTransform: 'uppercase' }}>Options</p>
            <button className="btn-secondary py-3 text-sm" onClick={() => { setShowMenu(false); leaveGame() }}>← Leave Game</button>
            {woeAmHost && <button className="btn-danger py-3 text-sm" onClick={() => { setShowMenu(false); closeRoom() }}>✕ Close Room for Everyone</button>}
            <button className="text-muted text-sm py-2" onClick={() => setShowMenu(false)}>Cancel</button>
          </div>
        </div>
      )}
    </>
  )

  const timer = (
    <div style={{ textAlign: 'center' }}>
      <p className="animate-timer-pulse tabular-nums" style={{
        fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700,
        fontSize: 'clamp(48px, 15vw, 64px)', lineHeight: 1,
        color: timeLeft !== null && timeLeft <= 15 ? '#ef4444' : '#7ee0a8',
      }}>
        {timeLeft ?? '—'}
      </p>
      <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 4, color: '#8878a8', marginTop: 4, textTransform: 'uppercase' }}>seconds remaining</p>
    </div>
  )

  const disabled = timeLeft === 0

  // ── TEAMS MODE ───────────────────────────────────────────────────────────────
  if (isTeams) {
    const teams = gs.teams!
    const myTeamId: WOETeamId | null = teams.A.memberIds.includes(myPlayerId) ? 'A' : teams.B.memberIds.includes(myPlayerId) ? 'B' : null
    if (!myTeamId) return null // shouldn't happen once teams are set

    const myTeam = teams[myTeamId]
    const amAlien = myTeam.memberIds[myTeam.alienIndex] === myPlayerId
    const teamColor = myTeamId === 'A' ? '#7ee0a8' : '#ec4899'
    const aliasA = gs.players[teams.A.memberIds[teams.A.alienIndex]]?.name ?? '?'
    const aliasB = gs.players[teams.B.memberIds[teams.B.alienIndex]]?.name ?? '?'

    async function handleTeamMark(winningTeamId: WOETeamId) {
      await updateRoom(markTeamRaceWin(gs, winningTeamId) as Record<string, unknown>)
    }
    async function handleTeamSkip() {
      await updateRoom(skipTeamConcept(gs) as Record<string, unknown>)
    }

    return (
      <div className="h-dvh overflow-hidden flex flex-col" style={{ background: '#08140f', paddingTop: 'env(safe-area-inset-top)' }}>
        {topBar}
        <div className="flex-1 min-h-0 overflow-y-auto" style={{ paddingBottom: 'calc(52px + env(safe-area-inset-bottom))' }}>
          <div className="flex flex-col items-center gap-5 px-[18px] py-5 w-full">
            {timer}

            <div className="px-4 py-1.5 rounded-[20px]" style={{ background: `${teamColor}22`, border: `1px solid ${teamColor}66` }}>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 12, letterSpacing: 1, color: teamColor }}>YOU ARE ON TEAM {myTeamId}</p>
            </div>

            {amAlien ? (
              /* ── ALIEN VIEW: no concept, just race to guess first ───────────── */
              <div className="w-full max-w-sm flex flex-col items-center gap-4">
                <div className="text-5xl">👽</div>
                <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 16, color: '#f0dca0', textAlign: 'center' }}>
                  Both teams are translating the SAME concept — be the first Alien to guess it!
                </p>
                <div className="w-full rounded-[16px] p-4" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
                  <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Live Scores</p>
                  <TeamScoreBoard gs={gs} />
                </div>
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.6)', textAlign: 'center' }}>
                  No penalty for wrong guesses — shout out anything that comes to mind!
                </p>
              </div>
            ) : (
              /* ── HUMAN VIEW: shared concept, credit whichever Alien said it first ── */
              <div className="w-full max-w-sm flex flex-col items-center gap-4">
                <div className="w-full rounded-[16px] p-6 text-center" style={{ background: `${teamColor}18`, border: `1px solid ${teamColor}55` }}>
                  <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Both Teams Are Translating This</p>
                  <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, color: '#f0dca0' }}>
                    {gs.currentConceptSide === 'A' ? gs.currentConcept?.conceptA : gs.currentConcept?.conceptB}
                  </p>
                </div>

                <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.6)', textAlign: 'center' }}>
                  First Alien to shout the right answer wins the race — tap whichever team got it.
                </p>

                <div className="w-full flex flex-col gap-2">
                  <button
                    disabled={disabled}
                    onClick={() => handleTeamMark('A')}
                    className="w-full touch-manipulation active:scale-[.97] transition-transform"
                    style={{
                      height: 50, borderRadius: 12, border: myTeamId === 'A' ? 'none' : '1px solid rgba(126,224,168,.5)',
                      background: disabled ? 'rgba(126,224,168,.15)' : myTeamId === 'A' ? 'linear-gradient(145deg,#7ee0a8,#3fae6f)' : 'rgba(126,224,168,.15)',
                      color: myTeamId === 'A' ? '#08140f' : '#7ee0a8', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 14,
                    }}
                  >
                    ✓ Team A ({aliasA}) got it!
                  </button>
                  <button
                    disabled={disabled}
                    onClick={() => handleTeamMark('B')}
                    className="w-full touch-manipulation active:scale-[.97] transition-transform"
                    style={{
                      height: 50, borderRadius: 12, border: myTeamId === 'B' ? 'none' : '1px solid rgba(236,72,153,.5)',
                      background: disabled ? 'rgba(236,72,153,.15)' : myTeamId === 'B' ? 'linear-gradient(145deg,#ec4899,#b3316f)' : 'rgba(236,72,153,.15)',
                      color: myTeamId === 'B' ? '#08140f' : '#ec4899', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 14,
                    }}
                  >
                    ✓ Team B ({aliasB}) got it!
                  </button>
                  <button
                    disabled={disabled}
                    onClick={handleTeamSkip}
                    className="w-full touch-manipulation py-2"
                    style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.6)' }}
                  >
                    Skip this concept →
                  </button>
                </div>

                <TranslatorCard />
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // ── FREE-FOR-ALL MODE ────────────────────────────────────────────────────────
  const aliens = gs.alienIds ?? []
  const isAlien = aliens.includes(myPlayerId)
  const humans = gs.seatOrder.filter(id => gs.players[id] && !aliens.includes(id))

  async function handleMark(alienId: string) {
    await updateRoom(markWOEGuess(gs, alienId) as Record<string, unknown>)
  }
  async function handleSkip() {
    await updateRoom(skipWOEConcept(gs) as Record<string, unknown>)
  }

  return (
    <div className="h-dvh overflow-hidden flex flex-col" style={{ background: '#08140f', paddingTop: 'env(safe-area-inset-top)' }}>
      {topBar}
      <div className="flex-1 min-h-0 overflow-y-auto" style={{ paddingBottom: 'calc(52px + env(safe-area-inset-bottom))' }}>
        <div className="flex flex-col items-center gap-5 px-[18px] py-5 w-full">
          {timer}

          {gs.isTiebreaker && (
            <div className="px-4 py-2 rounded-[14px]" style={{ background: 'rgba(239,68,68,.15)', border: '1px solid rgba(239,68,68,.4)' }}>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#ef4444', textAlign: 'center' }}>Tied for the lead — one more turn decides it!</p>
            </div>
          )}

          {isAlien ? (
            /* ── ALIEN VIEW: no concept, just the race ──────────────────────── */
            <div className="w-full max-w-sm flex flex-col items-center gap-4">
              <div className="text-5xl">👽</div>
              <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 16, color: '#f0dca0', textAlign: 'center' }}>
                You're an Alien — guess what on earth they're talking about!
              </p>
              <div className="w-full rounded-[16px] p-4" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>This Turn</p>
                {aliens.map(id => (
                  <div key={id} className="flex items-center justify-between" style={{ padding: '6px 0' }}>
                    <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 14, color: id === myPlayerId ? '#7ee0a8' : '#e8d5b0' }}>
                      {gs.players[id]?.name}{id === myPlayerId ? ' (you)' : ''}
                    </span>
                    <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 16, fontWeight: 700, color: '#f0dca0' }}>
                      {gs.alienGuessCounts?.[id] ?? 0}
                    </span>
                  </div>
                ))}
              </div>
              <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.6)', textAlign: 'center' }}>
                No penalty for wrong guesses — shout out anything that comes to mind!
              </p>
            </div>
          ) : (
            /* ── HUMAN VIEW: see the concept, mark guesses, skip ─────────────── */
            <div className="w-full max-w-sm flex flex-col items-center gap-4">
              <div className="w-full rounded-[16px] p-6 text-center" style={{ background: 'rgba(126,224,168,.06)', border: '1px solid rgba(126,224,168,.3)' }}>
                <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Translate This</p>
                <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 22, color: '#f0dca0' }}>
                  {gs.currentConceptSide === 'A' ? gs.currentConcept?.conceptA : gs.currentConcept?.conceptB}
                </p>
              </div>

              <div className="w-full flex flex-col gap-2">
                {aliens.map(id => (
                  <button
                    key={id}
                    disabled={disabled}
                    onClick={() => handleMark(id)}
                    className="w-full touch-manipulation active:scale-[.97] transition-transform"
                    style={{
                      height: 50, borderRadius: 12, border: 'none',
                      background: disabled ? 'rgba(126,224,168,.15)' : 'linear-gradient(145deg,#7ee0a8,#3fae6f)',
                      color: '#08140f', fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 14,
                    }}
                  >
                    ✓ {gs.players[id]?.name} got it! ({gs.alienGuessCounts?.[id] ?? 0})
                  </button>
                ))}
                <button
                  disabled={disabled}
                  onClick={handleSkip}
                  className="w-full touch-manipulation py-2"
                  style={{ fontFamily: 'Georgia, serif', fontSize: 12, color: 'rgba(136,120,168,.6)' }}
                >
                  Skip this concept →
                </button>
              </div>

              <TranslatorCard />
            </div>
          )}

          <div className="w-full max-w-sm rounded-[16px] p-4" style={{ background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)' }}>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>Standings</p>
            <ScoreBoard gs={gs} />
          </div>

          {humans.length === 0 && (
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(239,68,68,.7)', textAlign: 'center' }}>
              No Humans this turn — everyone's tied for the lead!
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
