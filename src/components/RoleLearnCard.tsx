import { useMemo, useState } from 'react'
import { ROLES, getRoleArrays } from '../data/roles'
import { ROLE_DETAILS } from '../data/roleDetails'
import { BotcScript, RoleId } from '../types/game'

function CornerOrnament({ position }: { position: 'tl' | 'tr' | 'bl' | 'br' }) {
  const style: React.CSSProperties = {
    position: 'absolute',
    width: 16, height: 16,
    borderColor: 'rgba(201,168,76,.5)',
    borderStyle: 'solid',
    borderWidth: 0,
  }
  if (position === 'tl') { style.top = 10; style.left = 10; style.borderTopWidth = 2; style.borderLeftWidth = 2 }
  if (position === 'tr') { style.top = 10; style.right = 10; style.borderTopWidth = 2; style.borderRightWidth = 2 }
  if (position === 'bl') { style.bottom = 10; style.left = 10; style.borderBottomWidth = 2; style.borderLeftWidth = 2 }
  if (position === 'br') { style.bottom = 10; style.right = 10; style.borderBottomWidth = 2; style.borderRightWidth = 2 }
  return <div style={style} />
}

const roleEmoji = (type: string) =>
  type === 'demon' ? '💀' : type === 'minion' ? '😈' : type === 'outsider' ? '🙈' : '✨'

// Idle players during the night can tap through role cards to learn how other
// characters actually work (drunk/poison quirks, special interactions) — keeps
// them engaged without giving away any info about who holds which role.
export function RoleLearnCard({ script }: { script: BotcScript }) {
  const rolePool = useMemo<RoleId[]>(() => {
    const { townsfolk, outsiders, minions, demons } = getRoleArrays(script)
    return [...townsfolk, ...outsiders, ...minions, ...demons]
  }, [script])

  const [roleId, setRoleId] = useState<RoleId>(() => rolePool[Math.floor(Math.random() * rolePool.length)])
  const [revealed, setRevealed] = useState(false)

  const role = ROLES[roleId]
  const details = ROLE_DETAILS[roleId]
  const isEvil = role.alignment === 'evil'
  const tokenBorderColor = isEvil ? 'rgba(239,68,68,.55)' : 'rgba(201,168,76,.55)'
  const tokenGlow = isEvil ? '0 0 24px rgba(139,26,26,.55)' : '0 0 24px rgba(201,168,76,.35)'
  const teamLabel = isEvil ? 'EVIL TEAM' : 'GOOD TEAM'
  const teamBg = isEvil ? 'rgba(139,26,26,.3)' : 'rgba(26,82,150,.3)'
  const teamBorder = isEvil ? 'rgba(239,68,68,.45)' : 'rgba(46,125,212,.45)'
  const teamColor = isEvil ? '#ef4444' : '#2e7dd4'

  function nextRole() {
    let next = roleId
    if (rolePool.length > 1) {
      while (next === roleId) next = rolePool[Math.floor(Math.random() * rolePool.length)]
    }
    setRoleId(next)
    setRevealed(false)
  }

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <p style={{ fontFamily: 'Georgia, serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase' }}>
        Learn a Role
      </p>

      <div className="px-[18px] w-full relative" style={{ perspective: '1000px' }}>
        <div
          className="relative cursor-pointer select-none"
          style={{
            transformStyle: 'preserve-3d',
            transition: 'transform 0.6s',
            transform: revealed ? 'rotateY(180deg)' : 'rotateY(0)',
          }}
          onClick={() => !revealed && setRevealed(true)}
        >
          {/* Card back */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-3"
            style={{
              backfaceVisibility: 'hidden',
              borderRadius: 16,
              background: 'rgba(255,255,255,.025)',
              border: '1px solid rgba(255,255,255,.06)',
              boxShadow: '0 20px 50px rgba(0,0,0,.5)',
            }}
          >
            <div className="text-5xl">🎴</div>
            <p style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 15, color: '#c9a84c' }}>Tap to reveal</p>
            <p style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>A random role, just to pass the time</p>
          </div>

          {/* Card front */}
          <div
            className="relative w-full flex flex-col items-center justify-center gap-2.5 p-5 text-center"
            style={{
              minHeight: 'clamp(320px, 56dvh, 420px)',
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
              borderRadius: 16,
              background: 'rgba(255,255,255,.025)',
              border: '1px solid rgba(255,255,255,.06)',
              borderLeft: `4px solid ${teamColor}`,
              boxShadow: '0 20px 50px rgba(0,0,0,.5)',
              overflowY: 'auto',
            }}
          >
            <CornerOrnament position="tl" />
            <CornerOrnament position="tr" />
            <CornerOrnament position="bl" />
            <CornerOrnament position="br" />

            <p style={{ fontFamily: 'Georgia, serif', fontSize: 10, letterSpacing: 3, color: 'rgba(201,168,76,.6)' }}>
              ◆ THE {role.name.toUpperCase()} ◆
            </p>

            <div className="flex items-center justify-center" style={{
              width: 'clamp(56px, 16vw, 68px)', height: 'clamp(56px, 16vw, 68px)', borderRadius: '50%',
              background: 'radial-gradient(#2a0a0a, #140404)',
              border: `2px solid ${tokenBorderColor}`,
              boxShadow: tokenGlow,
              fontSize: 'clamp(26px, 8vw, 32px)',
            }}>
              {roleEmoji(role.type)}
            </div>

            <div className="px-4 py-1 rounded-[20px]" style={{
              background: teamBg,
              border: `1px solid ${teamBorder}`,
              fontFamily: '"Cinzel", Georgia, serif', fontWeight: 700, fontSize: 11, letterSpacing: 2, color: teamColor,
            }}>
              {teamLabel}
            </div>

            <p style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 11, color: 'rgba(136,120,168,.9)', lineHeight: 1.5, maxWidth: 220 }}>
              {role.ability}
            </p>

            <div className="mx-auto" style={{ width: 60, height: 1, background: 'rgba(201,168,76,.35)' }} />

            <ul className="flex flex-col gap-1.5 text-left" style={{ maxWidth: 240 }}>
              {details.map((d, i) => (
                <li key={i} style={{ fontFamily: 'Georgia, serif', fontSize: 10.5, color: '#a89ec4', lineHeight: 1.45 }}>
                  <span style={{ color: '#c9a84c' }}>· </span>{d}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {revealed && (
        <button
          onClick={nextRole}
          className="btn-secondary py-2 px-5 text-xs"
          style={{ fontFamily: '"Cinzel", Georgia, serif' }}
        >
          🔀 Show Another Role
        </button>
      )}
    </div>
  )
}
