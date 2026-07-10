import { useState } from 'react'
import { NightInfoPayload, Player, RoleId } from '../types/game'
import { PLAYER_COLORS } from './shared'
import { ROLES } from '../data/roles'

function RoleTitle({ role }: { role: RoleId }) {
  return (
    <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 13, letterSpacing: 1, color: '#c9a84c', textAlign: 'center' }}>
      {ROLES[role].name}
    </p>
  )
}

interface Props {
  role: RoleId
  info: NightInfoPayload
  players: Player[]
  roles?: { id: RoleId; name: string }[]
  options?: { id: string; label: string }[]
  timeLeft?: number | null
  submitted?: boolean
  onSubmitOne?: (targetId: string) => void
  onSubmitTwo?: (target1Id: string, target2Id: string) => void
  onSubmitThree?: (target1Id: string, target2Id: string, target3Id: string) => void
}

export function NightAction({ role, info, players, roles, options, timeLeft, submitted, onSubmitOne, onSubmitTwo, onSubmitThree }: Props) {
  const [selected1, setSelected1] = useState<string | null>(null)
  const [selected2, setSelected2] = useState<string | null>(null)
  const [selected3, setSelected3] = useState<string | null>(null)
  const [selectedRole, setSelectedRole] = useState<string | null>(null)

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

  const isTimedOut = timeLeft === 0

  return (
    <div className="flex flex-col items-center gap-6 px-6 w-full max-w-sm z-10 animate-slide-up">
      {submitted ? (
        <div className="info-panel w-full text-center border-green-500/40">
          <p className="text-green-400 font-bold text-lg">✓ Choice submitted</p>
          <p className="text-muted text-sm mt-1">Waiting for night to end…</p>
        </div>
      ) : (
        <NightInfoDisplay
          role={role}
          info={info}
          players={players}
          roles={roles}
          options={options}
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

      {!submitted && !isTimedOut && info.kind === 'chooseTargetAndOption' && (
        <button
          className="btn-primary w-full"
          disabled={!selected1 || !selectedRole}
          onClick={() => selected1 && selectedRole && onSubmitTwo?.(selected1, selectedRole)}
        >
          Submit Choice
        </button>
      )}

      {isTimedOut && !submitted && (info.kind === 'chooseTarget' || info.kind === 'chooseTwoTargets' || info.kind === 'chooseThreeTargets' || info.kind === 'chooseRole' || info.kind === 'chooseTargetAndRole' || info.kind === 'chooseTargetAndOption') && (
        <p className="text-muted text-sm text-center">Time's up.</p>
      )}
    </div>
  )
}

// ── Info display ──────────────────────────────────────────────────────────────

interface DisplayProps {
  role: RoleId
  info: NightInfoPayload
  players: Player[]
  roles?: { id: RoleId; name: string }[]
  options?: { id: string; label: string }[]
  selected1: string | null
  selected2: string | null
  selected3: string | null
  selectedRole: string | null
  onSelectOne: (id: string) => void
  onSelectForTwo: (id: string) => void
  onSelectForThree: (id: string) => void
  onSelectRole: (id: string) => void
}

function NightInfoDisplay({ role, info, players, roles, options, selected1, selected2, selected3, selectedRole, onSelectOne, onSelectForTwo, onSelectForThree, onSelectRole }: DisplayProps) {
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
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', textAlign: 'center', marginBottom: 10 }}>
            📖 The Grimoire
          </p>
          <div className="flex flex-col gap-[6px]">
            {info.entries.map((e, i) => {
              const color = PLAYER_COLORS[i % PLAYER_COLORS.length]
              return (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '8px 10px', borderRadius: 10,
                  borderLeft: `3px solid ${color}`,
                  background: 'rgba(255,255,255,.03)',
                  opacity: e.alive ? 1 : 0.45,
                }}>
                  <span style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 13, color: '#e8d5b0' }}>
                    {e.name}{!e.alive && <span style={{ marginLeft: 5, opacity: .7 }}>✝</span>}
                  </span>
                  <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
                    {e.poisoned  && <span style={{ fontSize: 9, padding: '1px 5px', borderRadius: 8, background: 'rgba(34,197,94,.15)', border: '1px solid rgba(34,197,94,.3)', color: '#4ade80' }}>☠</span>}
                    {e.protected && <span style={{ fontSize: 9, padding: '1px 5px', borderRadius: 8, background: 'rgba(59,130,246,.15)', border: '1px solid rgba(59,130,246,.3)', color: '#93c5fd' }}>🛡</span>}
                    <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#c9a84c' }}>{e.role}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )

    case 'roleList':
      return (
        <div className="info-panel w-full text-center">
          <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 12 }}>
            {info.title}
          </p>
          <div className="flex flex-wrap gap-2 justify-center">
            {info.roles.map((r, i) => (
              <span key={i} style={{
                padding: '7px 16px', borderRadius: 20,
                background: 'rgba(201,168,76,.12)', border: '1px solid rgba(201,168,76,.4)',
                fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 13,
                color: '#e2c97e', letterSpacing: 0.5,
              }}>
                {r}
              </span>
            ))}
          </div>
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
          <RoleTitle role={role} />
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
          <RoleTitle role={role} />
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
          <RoleTitle role={role} />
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
          <RoleTitle role={role} />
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
          <RoleTitle role={role} />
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

    case 'chooseTargetAndOption': {
      const optionList = options ?? []
      return (
        <div className="w-full flex flex-col gap-3">
          <RoleTitle role={role} />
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
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#6a5acd', textTransform: 'uppercase' }}>Choose One</p>
            <div className="flex flex-wrap gap-[5px]">
              {optionList.map(o => {
                const sel = selectedRole === o.id
                return (
                  <button
                    key={o.id}
                    className="touch-manipulation"
                    style={{
                      height: 34, padding: '0 12px', borderRadius: 8,
                      borderLeft: `3px solid ${sel ? '#c9a84c' : '#6a5acd'}`,
                      background: sel ? 'rgba(201,168,76,.18)' : 'rgba(106,90,205,.08)',
                      display: 'flex', alignItems: 'center',
                      fontFamily: '"Cinzel", Georgia, serif', fontSize: 12,
                      color: sel ? '#e2c97e' : '#c8b8f0',
                    }}
                    onClick={() => onSelectRole(o.id)}
                  >
                    {o.label}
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
