import { useEffect, useState } from 'react'
import { NightInfoPayload, Player, RoleId } from '../types/game'
import { ROLES } from '../data/roles'
import { PLAYER_COLORS } from './shared'

export interface PartialSelection {
  t1: string | null
  t2: string | null
  t3: string | null
  role: string | null
}

interface Props {
  role: RoleId
  info: NightInfoPayload
  players: Player[]
  roles?: { id: RoleId; name: string }[]
  timeLeft?: number | null
  submitted?: boolean
  showHeader?: boolean
  onSubmitOne?: (targetId: string) => void
  onSubmitTwo?: (target1Id: string, target2Id: string) => void
  onSubmitThree?: (target1Id: string, target2Id: string, target3Id: string) => void
  // Reports the player's in-progress (unsubmitted) picks so the parent can auto-submit them if the timer runs out
  onSelectionChange?: (selection: PartialSelection) => void
}

export function NightAction({ role, info, players, roles, timeLeft, submitted, showHeader = true, onSubmitOne, onSubmitTwo, onSubmitThree, onSelectionChange }: Props) {
  const [selected1, setSelected1] = useState<string | null>(null)
  const [selected2, setSelected2] = useState<string | null>(null)
  const [selected3, setSelected3] = useState<string | null>(null)
  const [selectedRole, setSelectedRole] = useState<string | null>(null)

  useEffect(() => {
    onSelectionChange?.({ t1: selected1, t2: selected2, t3: selected3, role: selectedRole })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected1, selected2, selected3, selectedRole])

  const roleDef = ROLES[role]

  function handleSelectOne(id: string) { setSelected1(id) }

  function handleSelectForTwo(id: string) {
    if (selected1 === id) {
      setSelected1(null)
    } else if (selected2 === id) {
      setSelected2(null)
    } else if (!selected1) {
      setSelected1(id)
    } else if (!selected2) {
      setSelected2(id)
    } else {
      setSelected1(selected2)
      setSelected2(id)
    }
  }

  function handleSelectForThree(id: string) {
    if (selected1 === id) {
      setSelected1(null)
    } else if (selected2 === id) {
      setSelected2(null)
    } else if (selected3 === id) {
      setSelected3(null)
    } else if (!selected1) {
      setSelected1(id)
    } else if (!selected2) {
      setSelected2(id)
    } else if (!selected3) {
      setSelected3(id)
    } else {
      setSelected1(selected2)
      setSelected2(selected3)
      setSelected3(id)
    }
  }

  const roleEmoji = roleDef.type === 'demon' ? '👹' : roleDef.type === 'minion' ? '😈' : roleDef.type === 'outsider' ? '🙈' : '✨'
  const isTimedOut = timeLeft === 0

  return (
    <div className="flex flex-col items-center gap-6 px-6 w-full max-w-sm z-10 animate-slide-up">
      {showHeader && (
        <div className="text-center">
          <span className="text-4xl">{roleEmoji}</span>
          <p className="text-muted text-xs uppercase tracking-widest mt-1">You wake…</p>
          <h2 className={`font-gothic text-2xl font-bold mt-1 ${roleDef.alignment === 'evil' ? 'text-blood-light' : 'text-gold'}`}>
            {roleDef.name}
          </h2>
          {timeLeft !== null && timeLeft !== undefined && !submitted && (
            <p className={`text-sm font-bold mt-1 ${timeLeft <= 5 ? 'text-red-400' : 'text-muted'}`}>
              {timeLeft}s remaining
            </p>
          )}
        </div>
      )}

      {submitted ? (
        <div className="info-panel w-full text-center border-green-500/40">
          <p className="text-green-400 font-bold text-lg">✓ Choice submitted</p>
          <p className="text-muted text-sm mt-1">Waiting for night to end…</p>
        </div>
      ) : (
        <NightInfoDisplay
          info={info}
          players={players}
          roles={roles}
          selected1={selected1}
          selected2={selected2}
          selected3={selected3}
          selectedRole={selectedRole}
          onSelectOne={handleSelectOne}
          onSelectForTwo={handleSelectForTwo}
          onSelectForThree={handleSelectForThree}
          onSelectRole={setSelectedRole}
        />
      )}

      {/* Submit buttons — only for active choice roles, hidden after submission */}
      {!submitted && !isTimedOut && info.kind === 'chooseTarget' && (
        <button
          className="btn-primary w-full"
          disabled={!selected1}
          onClick={() => selected1 && onSubmitOne?.(selected1)}
        >
          Submit Choice
        </button>
      )}

      {!submitted && !isTimedOut && info.kind === 'chooseTwoTargets' && (
        <button
          className="btn-primary w-full"
          disabled={!selected1 || !selected2}
          onClick={() => selected1 && selected2 && onSubmitTwo?.(selected1, selected2)}
        >
          {role === 'fortuneTeller' ? '🔮 Divine' : 'Submit Choice'}
        </button>
      )}

      {!submitted && !isTimedOut && info.kind === 'chooseThreeTargets' && (
        <button
          className="btn-primary w-full"
          disabled={!selected1 || !selected2 || !selected3}
          onClick={() => selected1 && selected2 && selected3 && onSubmitThree?.(selected1, selected2, selected3)}
        >
          Submit Choice
        </button>
      )}

      {!submitted && !isTimedOut && info.kind === 'chooseRole' && (
        <button
          className="btn-primary w-full"
          disabled={!selectedRole}
          onClick={() => selectedRole && onSubmitOne?.(selectedRole)}
        >
          Submit Choice
        </button>
      )}

      {!submitted && !isTimedOut && info.kind === 'chooseTargetAndRole' && (
        <button
          className="btn-primary w-full"
          disabled={!selected1 || !selectedRole}
          onClick={() => selected1 && selectedRole && onSubmitTwo?.(selected1, selectedRole)}
        >
          Submit Choice
        </button>
      )}

      {isTimedOut && !submitted && (info.kind === 'chooseTarget' || info.kind === 'chooseTwoTargets' || info.kind === 'chooseThreeTargets' || info.kind === 'chooseRole' || info.kind === 'chooseTargetAndRole') && (
        <p className="text-muted text-sm text-center">Time's up — submitting your choice…</p>
      )}
    </div>
  )
}

// ── Info display ──────────────────────────────────────────────────────────────

interface DisplayProps {
  info: NightInfoPayload
  players: Player[]
  roles?: { id: RoleId; name: string }[]
  selected1: string | null
  selected2: string | null
  selected3: string | null
  selectedRole: string | null
  onSelectOne: (id: string) => void
  onSelectForTwo: (id: string) => void
  onSelectForThree: (id: string) => void
  onSelectRole: (id: string) => void
}

function NightInfoDisplay({ info, players, roles, selected1, selected2, selected3, selectedRole, onSelectOne, onSelectForTwo, onSelectForThree, onSelectRole }: DisplayProps) {
  switch (info.kind) {
    case 'evilReveal': {
      const minionEntries = info.minionEntries ?? []
      const bluffs = info.bluffs ?? []
      return (
        <div className="info-panel w-full text-left flex flex-col gap-3">
          {info.iAmDemon ? (
            <>
              <p className="text-gold font-bold text-center">You are the Demon</p>
              {minionEntries.length > 0 && (
                <div>
                  <p className="text-muted text-xs mb-1">Your Minions:</p>
                  {minionEntries.map((m, i) => (
                    <div key={i} className="text-blood-light text-sm">• {m.name}{m.role ? ` — ${m.role}` : ''}</div>
                  ))}
                </div>
              )}
              <div>
                <p className="text-muted text-xs mb-1">Your bluffs (roles you can claim):</p>
                {bluffs.map((b, i) => (
                  <div key={i} className="text-parchment text-sm">• {b}</div>
                ))}
              </div>
            </>
          ) : (
            <>
              <p className="text-blood-light font-bold text-center">Evil Team Revealed</p>
              <div>
                <p className="text-muted text-xs mb-1">The Demon:</p>
                <div className="text-blood-glow text-sm font-bold">👹 {info.demonName}</div>
              </div>
              {minionEntries.length > 0 && (
                <div>
                  <p className="text-muted text-xs mb-1">Fellow Minions:</p>
                  {minionEntries.map((m, i) => (
                    <div key={i} className="text-blood-light text-sm">😈 {m.name}{m.role ? ` — ${m.role}` : ''}</div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )
    }

    case 'twoPlayer':
      return (
        <div className="info-panel w-full text-center">
          <p className="text-muted text-xs mb-3">One of these players is the</p>
          <p className="text-gold font-gothic text-xl font-bold mb-4">{info.roleName}</p>
          <div className="flex gap-2 justify-center">
            <span className="bg-night-surface border border-gold/40 text-parchment px-4 py-2 rounded-lg font-bold">
              {info.player1Name}
            </span>
            <span className="text-muted self-center">or</span>
            <span className="bg-night-surface border border-gold/40 text-parchment px-4 py-2 rounded-lg font-bold">
              {info.player2Name}
            </span>
          </div>
          {info.note && <p className="text-muted/60 text-xs mt-3">{info.note}</p>}
        </div>
      )

    case 'noOutsiders':
      return (
        <div className="info-panel w-full text-center">
          <p className="text-parchment text-lg">Zero Outsiders are in play.</p>
        </div>
      )

    case 'count':
      return (
        <div className="info-panel w-full text-center">
          <p className="text-muted text-sm mb-2">{info.label}</p>
          <p className="text-gold font-gothic text-6xl font-bold">{info.count}</p>
          {info.names && (
            <p className="text-muted text-xs mt-2">You chose {info.names.join(' & ')}</p>
          )}
        </div>
      )

    case 'yesno':
      return (
        <div className="info-panel w-full text-center">
          <p className="text-muted text-sm mb-3">{info.question}</p>
          <p className={`font-gothic text-4xl font-bold ${info.answer ? 'text-blood-glow' : 'text-good-light'}`}>
            {info.answer ? '✓ YES' : '✗ NO'}
          </p>
        </div>
      )

    case 'undertaker':
      return (
        <div className="info-panel w-full text-center">
          <p className="text-muted text-sm mb-2">Last night's execution:</p>
          <p className="text-parchment font-bold text-lg">{info.executedName}</p>
          <p className="text-gold font-gothic text-2xl mt-1">{info.roleName}</p>
        </div>
      )

    case 'grimoire':
      return (
        <div className="info-panel w-full overflow-y-auto" style={{ maxHeight: '60vh' }}>
          <p className="text-gold text-xs text-center mb-3">📖 Grimoire — All Roles</p>
          {info.entries.map((e, i) => (
            <div key={i} className={`flex items-center justify-between text-sm py-1.5 border-b border-white/5 last:border-0 ${!e.alive ? 'opacity-40' : ''}`}>
              <span className="text-parchment font-medium">{e.name}{!e.alive ? ' ✝' : ''}</span>
              <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
                {e.poisoned  && <span style={{ fontSize: 9, padding: '1px 5px', borderRadius: 8, background: 'rgba(34,197,94,.15)', border: '1px solid rgba(34,197,94,.3)', color: '#4ade80' }}>☠ Poisoned</span>}
                {e.protected && <span style={{ fontSize: 9, padding: '1px 5px', borderRadius: 8, background: 'rgba(59,130,246,.15)', border: '1px solid rgba(59,130,246,.3)', color: '#93c5fd' }}>🛡 Protected</span>}
                <span className="text-muted text-xs">{e.role}</span>
              </div>
            </div>
          ))}
        </div>
      )

    case 'ravenkeeper':
      return (
        <div className="info-panel w-full text-center">
          <p className="text-muted text-sm mb-2">{info.targetName} is the:</p>
          <p className="text-gold font-gothic text-2xl font-bold">{info.roleName}</p>
        </div>
      )

    case 'becameDemon':
      return (
        <div className="info-panel w-full text-center border-blood/60"
             style={{ boxShadow: '0 0 30px #8b1a1a44' }}>
          <p className="text-blood-glow font-gothic text-xl font-bold mb-2">👹 You Are Now the Imp</p>
          <p className="text-parchment/80 text-sm">{info.note}</p>
        </div>
      )

    case 'activeResult':
      return (
        <div className="info-panel w-full text-center">
          {info.detail ? (
            <>
              <p className="text-muted text-sm mb-3">{info.headline}</p>
              <p className="text-gold font-gothic text-xl font-bold leading-snug">{info.detail}</p>
            </>
          ) : (
            <p className="text-gold font-bold text-lg">{info.headline}</p>
          )}
        </div>
      )

    case 'chooseTarget': {
      return (
        <div className="w-full flex flex-col gap-2">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>{info.prompt}</p>
          <div className="flex flex-wrap gap-[5px]">
            {players.map(p => {
              const color = PLAYER_COLORS[p.seatIndex % PLAYER_COLORS.length]
              const sel = selected1 === p.id
              return (
                <button
                  key={p.id}
                  className="touch-manipulation"
                  style={{
                    height: 34, padding: '0 12px', borderRadius: 8,
                    borderLeft: `3px solid ${sel ? '#c9a84c' : color}`,
                    background: sel ? 'rgba(201,168,76,.18)' : 'rgba(255,255,255,.03)',
                    display: 'flex', alignItems: 'center',
                    fontFamily: '"Cinzel", Georgia, serif', fontSize: 13,
                    color: sel ? '#e2c97e' : '#e8d5b0',
                  }}
                  onClick={() => onSelectOne(p.id)}
                >
                  {p.name}{!p.alive && <span style={{ opacity: .5, marginLeft: 4 }}>✝</span>}
                </button>
              )
            })}
          </div>
        </div>
      )
    }

    case 'chooseTwoTargets': {
      const hint = !selected1 && !selected2 ? 'Tap two players'
        : selected1 && !selected2 ? `${players.find(p => p.id === selected1)?.name} — tap second`
        : `${players.find(p => p.id === selected1)?.name} & ${players.find(p => p.id === selected2)?.name}`
      return (
        <div className="w-full flex flex-col gap-2">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>{info.prompt}</p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.7)', marginBottom: 2 }}>{hint}</p>
          <div className="flex flex-wrap gap-[5px]">
            {players.map(p => {
              const color = PLAYER_COLORS[p.seatIndex % PLAYER_COLORS.length]
              const isS1 = selected1 === p.id
              const isS2 = selected2 === p.id
              const sel = isS1 || isS2
              return (
                <button
                  key={p.id}
                  className="touch-manipulation"
                  style={{
                    height: 34, padding: '0 12px', borderRadius: 8,
                    borderLeft: `3px solid ${sel ? '#c9a84c' : color}`,
                    background: sel ? 'rgba(201,168,76,.18)' : 'rgba(255,255,255,.03)',
                    display: 'flex', alignItems: 'center', gap: 6,
                    fontFamily: '"Cinzel", Georgia, serif', fontSize: 13,
                    color: sel ? '#e2c97e' : '#e8d5b0',
                  }}
                  onClick={() => onSelectForTwo(p.id)}
                >
                  {p.name}{!p.alive && <span style={{ opacity: .5, marginLeft: 2 }}>✝</span>}
                  {isS1 && <span style={{ fontSize: 9, color: '#c9a84c', letterSpacing: 1 }}>1ST</span>}
                  {isS2 && <span style={{ fontSize: 9, color: '#c9a84c', letterSpacing: 1 }}>2ND</span>}
                </button>
              )
            })}
          </div>
        </div>
      )
    }

    case 'chooseThreeTargets': {
      const sel = [selected1, selected2, selected3].filter(Boolean)
      const hint = sel.length === 0 ? 'Tap three players'
        : sel.length === 1 ? `${players.find(p => p.id === sel[0])?.name} — tap second`
        : sel.length === 2 ? `${players.find(p => p.id === sel[0])?.name} & ${players.find(p => p.id === sel[1])?.name} — tap third`
        : sel.map(id => players.find(p => p.id === id)?.name).join(', ')
      return (
        <div className="w-full flex flex-col gap-2">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>{info.prompt}</p>
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: 'rgba(136,120,168,.7)', marginBottom: 2 }}>{hint}</p>
          <div className="flex flex-wrap gap-[5px]">
            {players.map(p => {
              const color = PLAYER_COLORS[p.seatIndex % PLAYER_COLORS.length]
              const isS1 = selected1 === p.id
              const isS2 = selected2 === p.id
              const isS3 = selected3 === p.id
              const isSel = isS1 || isS2 || isS3
              return (
                <button
                  key={p.id}
                  className="touch-manipulation"
                  style={{
                    height: 34, padding: '0 12px', borderRadius: 8,
                    borderLeft: `3px solid ${isSel ? '#c9a84c' : color}`,
                    background: isSel ? 'rgba(201,168,76,.18)' : 'rgba(255,255,255,.03)',
                    display: 'flex', alignItems: 'center', gap: 6,
                    fontFamily: '"Cinzel", Georgia, serif', fontSize: 13,
                    color: isSel ? '#e2c97e' : '#e8d5b0',
                  }}
                  onClick={() => onSelectForThree(p.id)}
                >
                  {p.name}{!p.alive && <span style={{ opacity: .5, marginLeft: 2 }}>✝</span>}
                  {isS1 && <span style={{ fontSize: 9, color: '#c9a84c', letterSpacing: 1 }}>1ST</span>}
                  {isS2 && <span style={{ fontSize: 9, color: '#c9a84c', letterSpacing: 1 }}>2ND</span>}
                  {isS3 && <span style={{ fontSize: 9, color: '#c9a84c', letterSpacing: 1 }}>3RD</span>}
                </button>
              )
            })}
          </div>
        </div>
      )
    }

    case 'chooseRole': {
      const roleList = roles ?? []
      return (
        <div className="w-full flex flex-col gap-2">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>{info.prompt}</p>
          <div className="flex flex-wrap gap-[5px]">
            {roleList.map(r => {
              const sel = selectedRole === r.id
              return (
                <button
                  key={r.id}
                  className="touch-manipulation"
                  style={{
                    height: 34, padding: '0 12px', borderRadius: 8,
                    borderLeft: `3px solid ${sel ? '#c9a84c' : '#6a5acd'}`,
                    background: sel ? 'rgba(201,168,76,.18)' : 'rgba(106,90,205,.08)',
                    display: 'flex', alignItems: 'center',
                    fontFamily: '"Cinzel", Georgia, serif', fontSize: 12,
                    color: sel ? '#e2c97e' : '#c8b8f0',
                  }}
                  onClick={() => onSelectRole(r.id)}
                >
                  {r.name}
                </button>
              )
            })}
          </div>
        </div>
      )
    }

    case 'chooseTargetAndRole': {
      const roleList = roles ?? []
      return (
        <div className="w-full flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>{info.prompt}</p>
            <div className="flex flex-wrap gap-[5px]">
              {players.map(p => {
                const color = PLAYER_COLORS[p.seatIndex % PLAYER_COLORS.length]
                const sel = selected1 === p.id
                return (
                  <button
                    key={p.id}
                    className="touch-manipulation"
                    style={{
                      height: 34, padding: '0 12px', borderRadius: 8,
                      borderLeft: `3px solid ${sel ? '#c9a84c' : color}`,
                      background: sel ? 'rgba(201,168,76,.18)' : 'rgba(255,255,255,.03)',
                      display: 'flex', alignItems: 'center',
                      fontFamily: '"Cinzel", Georgia, serif', fontSize: 13,
                      color: sel ? '#e2c97e' : '#e8d5b0',
                    }}
                    onClick={() => onSelectOne(p.id)}
                  >
                    {p.name}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#6a5acd', textTransform: 'uppercase' }}>Choose a Role</p>
            <div className="flex flex-wrap gap-[5px]">
              {roleList.map(r => {
                const sel = selectedRole === r.id
                return (
                  <button
                    key={r.id}
                    className="touch-manipulation"
                    style={{
                      height: 34, padding: '0 12px', borderRadius: 8,
                      borderLeft: `3px solid ${sel ? '#c9a84c' : '#6a5acd'}`,
                      background: sel ? 'rgba(201,168,76,.18)' : 'rgba(106,90,205,.08)',
                      display: 'flex', alignItems: 'center',
                      fontFamily: '"Cinzel", Georgia, serif', fontSize: 12,
                      color: sel ? '#e2c97e' : '#c8b8f0',
                    }}
                    onClick={() => onSelectRole(r.id)}
                  >
                    {r.name}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )
    }

    default:
      return null
  }
}
