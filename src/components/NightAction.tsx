import { useState } from 'react'
import { NightInfoPayload, Player, RoleId } from '../types/game'
import { ROLES } from '../data/roles'

interface Props {
  role: RoleId
  info: NightInfoPayload
  players: Player[]
  isMyTurn: boolean
  advancing?: boolean
  onAcknowledge?: () => void
  onSubmitOne?: (targetId: string) => void
  onSubmitTwo?: (target1Id: string, target2Id: string) => void
}

export function NightAction({ role, info, players, advancing, onAcknowledge, onSubmitOne, onSubmitTwo }: Props) {
  const [selected1, setSelected1] = useState<string | null>(null)
  const [selected2, setSelected2] = useState<string | null>(null)
  const [showResult, setShowResult] = useState(false)

  const roleDef = ROLES[role]

  function handleSelectOne(id: string) {
    setSelected1(id)
  }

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

  function handleSubmitTwo() {
    if (selected1 && selected2) onSubmitTwo?.(selected1, selected2)
  }

  function handleFortuneTellerSubmit() {
    if (selected1 && selected2) {
      // Show result after submission
      setShowResult(true)
      onSubmitTwo?.(selected1, selected2)
    }
  }

  const roleEmoji = roleDef.type === 'demon' ? '👹' : roleDef.type === 'minion' ? '😈' : roleDef.type === 'outsider' ? '🙈' : '✨'

  return (
    <div className="flex flex-col items-center gap-6 px-6 w-full max-w-sm z-10 animate-slide-up">
      <div className="text-center">
        <span className="text-4xl">{roleEmoji}</span>
        <p className="text-muted text-xs uppercase tracking-widest mt-1">You wake…</p>
        <h2 className={`font-gothic text-2xl font-bold mt-1 ${roleDef.alignment === 'evil' ? 'text-blood-light' : 'text-gold'}`}>
          {roleDef.name}
        </h2>
      </div>

      <NightInfoDisplay
        info={info}
        players={players}
        selected1={selected1}
        selected2={selected2}
        onSelectOne={handleSelectOne}
        onSelectForTwo={handleSelectForTwo}
        showResult={showResult}
      />

      {/* Action buttons */}
      {info.kind === 'chooseTarget' && (
        <button
          className="btn-primary w-full"
          disabled={!selected1 || advancing}
          onClick={() => selected1 && onSubmitOne?.(selected1)}
        >
          {advancing ? 'Confirming…' : 'Confirm & Sleep'}
        </button>
      )}

      {info.kind === 'chooseTwoTargets' && role !== 'fortuneTeller' && (
        <button
          className="btn-primary w-full"
          disabled={!selected1 || !selected2 || advancing}
          onClick={handleSubmitTwo}
        >
          {advancing ? 'Confirming…' : 'Confirm & Sleep'}
        </button>
      )}

      {info.kind === 'chooseTwoTargets' && role === 'fortuneTeller' && !showResult && (
        <button
          className="btn-primary w-full"
          disabled={!selected1 || !selected2 || advancing}
          onClick={handleFortuneTellerSubmit}
        >
          {advancing ? 'Divining…' : '🔮 Divine'}
        </button>
      )}

      {(info.kind === 'count' || info.kind === 'twoPlayer' || info.kind === 'noOutsiders' ||
        info.kind === 'undertaker' || info.kind === 'evilReveal' || info.kind === 'grimoire' ||
        info.kind === 'ravenkeeper' || info.kind === 'becameDemon' ||
        (info.kind === 'yesno' && showResult)) && (
        <button
          className="btn-primary w-full"
          disabled={advancing}
          onClick={onAcknowledge}
        >
          {advancing ? 'Processing…' : 'Got it — go to sleep 🌙'}
        </button>
      )}
    </div>
  )
}

// ── Info display ──────────────────────────────────────────────────────────────

interface DisplayProps {
  info: NightInfoPayload
  players: Player[]
  selected1: string | null
  selected2: string | null
  onSelectOne: (id: string) => void
  onSelectForTwo: (id: string) => void
  showResult: boolean
}

function NightInfoDisplay({ info, players, selected1, selected2, onSelectOne, onSelectForTwo, showResult }: DisplayProps) {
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
                    <div key={i} className="text-blood-light text-sm">• {m.name} — {m.role}</div>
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
                <div className="text-blood-glow text-sm font-bold">👹 {info.demonName} — {info.demonRole}</div>
              </div>
              {minionEntries.length > 0 && (
                <div>
                  <p className="text-muted text-xs mb-1">Fellow Minions:</p>
                  {minionEntries.map((m, i) => (
                    <div key={i} className="text-blood-light text-sm">😈 {m.name} — {m.role}</div>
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
        </div>
      )

    case 'yesno':
      return (
        <div className="info-panel w-full text-center">
          <p className="text-muted text-sm mb-3">{info.question}</p>
          {showResult ? (
            <p className={`font-gothic text-4xl font-bold ${info.answer ? 'text-blood-glow' : 'text-good-light'}`}>
              {info.answer ? '✓ YES' : '✗ NO'}
            </p>
          ) : (
            <p className="text-muted italic">Choose 2 players first…</p>
          )}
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
        <div className="info-panel w-full max-h-64 overflow-y-auto">
          <p className="text-gold text-xs text-center mb-2">Grimoire — All Roles</p>
          {info.entries.map((e, i) => (
            <div key={i} className={`flex justify-between text-sm py-0.5 ${!e.alive ? 'opacity-40 line-through' : ''}`}>
              <span className="text-parchment">{e.name}</span>
              <span className="text-muted">{e.role}</span>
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

    case 'chooseTarget':
      return (
        <div className="w-full flex flex-col gap-3">
          <p className="text-parchment/80 text-sm text-center">{info.prompt}</p>
          <div className="flex flex-col gap-2">
            {players.map(p => (
              <button
                key={p.id}
                className={`w-full py-3 px-4 rounded-xl border text-left transition-all touch-manipulation
                  ${selected1 === p.id
                    ? 'bg-gold/20 border-gold text-gold'
                    : 'bg-night-card border-night-border text-parchment active:bg-night-surface'
                  }`}
                onClick={() => onSelectOne(p.id)}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )

    case 'chooseTwoTargets':
      return (
        <div className="w-full flex flex-col gap-3">
          <p className="text-parchment/80 text-sm text-center">{info.prompt}</p>
          <p className="text-muted text-xs text-center">
            {!selected1 && !selected2 ? 'Tap to select first player' :
             selected1 && !selected2 ? 'Now tap to select second player' :
             `${players.find(p => p.id === selected1)?.name} & ${players.find(p => p.id === selected2)?.name}`}
          </p>
          <div className="flex flex-col gap-2">
            {players.map(p => {
              const isS1 = selected1 === p.id
              const isS2 = selected2 === p.id
              return (
                <button
                  key={p.id}
                  className={`w-full py-3 px-4 rounded-xl border text-left transition-all touch-manipulation
                    ${isS1 || isS2
                      ? 'bg-gold/20 border-gold text-gold'
                      : 'bg-night-card border-night-border text-parchment active:bg-night-surface'
                    }`}
                  onClick={() => onSelectForTwo(p.id)}
                >
                  {p.name}
                  {isS1 && <span className="ml-2 text-xs">(1st)</span>}
                  {isS2 && <span className="ml-2 text-xs">(2nd)</span>}
                </button>
              )
            })}
          </div>
        </div>
      )

    default:
      return null
  }
}
