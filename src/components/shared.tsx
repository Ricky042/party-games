// Design system shared components
import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { Player, NightLogEntry, GameState } from '../types/game'
import { ROLES } from '../data/roles'

// Signal-tier persistent top bar — game name (gold) · phase (muted) · right label.
export function SignalTopBar({
  game,
  phase,
  right,
  rightGold = false,
}: {
  game: string
  phase?: string
  right?: string
  rightGold?: boolean
}) {
  return (
    <div className="flex items-center px-5 pb-3 flex-shrink-0" style={{ borderBottom: '1px solid rgba(255,255,255,.06)' }}>
      <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, fontWeight: 700, letterSpacing: 2, color: '#c9a84c' }}>{game}</span>
      {phase && (
        <>
          <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(136,120,168,.5)', margin: '0 8px' }}>·</span>
          <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: '#8878a8', flex: 1 }}>{phase}</span>
        </>
      )}
      {!phase && <span style={{ flex: 1 }} />}
      {right && (
        <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, fontWeight: 600, color: rightGold ? '#c9a84c' : '#8878a8' }}>{right}</span>
      )}
    </div>
  )
}

export function BackNav({
  label,
  right,
  onBack,
  arrowColor = 'rgba(201,168,76,.8)',
  labelColor = '#c9a84c',
}: {
  label: string
  right?: string
  onBack?: () => void
  arrowColor?: string
  labelColor?: string
}) {
  return (
    <div className="flex items-center relative z-10 flex-shrink-0" style={{ height: 40, padding: '6px 18px' }}>
      <button
        onClick={onBack}
        className="touch-manipulation"
        style={{ color: arrowColor, fontFamily: 'Georgia, serif', fontSize: 20, lineHeight: 1, minWidth: 28 }}
      >
        ←
      </button>
      <span
        className="flex-1 text-center"
        style={{ fontFamily: '"Cinzel", Georgia, serif', fontSize: 12, color: labelColor, letterSpacing: 1 }}
      >
        {label}
      </span>
      {right && (
        <span style={{ fontFamily: 'Georgia, serif', fontSize: 11, color: '#8878a8' }}>{right}</span>
      )}
    </div>
  )
}

export function GoldCTA({
  label,
  onClick,
  disabled = false,
  fullWidth = true,
}: {
  label: string
  onClick?: () => void
  disabled?: boolean
  fullWidth?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${fullWidth ? 'w-full' : ''} active:scale-[.97] transition-transform touch-manipulation select-none flex items-center justify-center`}
      style={{
        height: 52,
        borderRadius: 14,
        background: disabled ? 'rgba(201,168,76,.3)' : 'linear-gradient(145deg, #e2c97e, #c9a84c)',
        fontFamily: '"Cinzel", Georgia, serif',
        fontWeight: 700,
        fontSize: 15,
        letterSpacing: 1,
        color: '#16101f',
        boxShadow: disabled ? 'none' : '0 8px 22px rgba(201,168,76,.28)',
        opacity: disabled ? 0.55 : 1,
        border: 'none',
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
    >
      {label}
    </button>
  )
}

export function GhostCTA({
  label,
  onClick,
  disabled = false,
  fullWidth = true,
  color = '#c9a84c',
  borderColor = 'rgba(201,168,76,.38)',
}: {
  label: string
  onClick?: () => void
  disabled?: boolean
  fullWidth?: boolean
  color?: string
  borderColor?: string
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${fullWidth ? 'w-full' : ''} active:scale-[.97] transition-transform touch-manipulation select-none flex items-center justify-center`}
      style={{
        height: 52,
        borderRadius: 12,
        border: `1.5px solid ${borderColor}`,
        background: 'transparent',
        fontFamily: '"Cinzel", Georgia, serif',
        fontWeight: 600,
        fontSize: 14,
        color,
        opacity: disabled ? 0.4 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
    >
      {label}
    </button>
  )
}

export const PLAYER_COLORS = [
  '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7',
  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16',
  '#06b6d4', '#f43f5e', '#8b5cf6', '#10b981', '#eab308',
]

export function PlayerDisk({
  color,
  initial,
  size = 44,
}: {
  color: string
  initial: string
  size?: number
}) {
  return (
    <div
      className="rounded-full flex items-center justify-center flex-shrink-0"
      style={{
        width: size,
        height: size,
        background: color,
        border: '2px solid rgba(255,255,255,.2)',
        boxShadow: `0 0 ${Math.round(size * 0.27)}px ${color}88`,
      }}
    >
      <span
        style={{
          fontFamily: '"Cinzel", Georgia, serif',
          fontWeight: 700,
          fontSize: Math.round(size * 0.3),
          color: 'white',
          lineHeight: 1,
        }}
      >
        {initial.toUpperCase()}
      </span>
    </div>
  )
}

// Common screen backgrounds
export const BG_BOTC  = 'radial-gradient(ellipse 120% 60% at 50% -8%, #1d1138 0%, #0a0614 58%)'
export const BG_SKULL = 'radial-gradient(ellipse 120% 60% at 50% -8%, #1e1a0a 0%, #0c0814 58%)'
export const BG_FA    = 'radial-gradient(ellipse 120% 60% at 50% -8%, #0a1830 0%, #060810 58%)'
export const BG_NIGHT = 'radial-gradient(ellipse 120% 80% at 50% -10%, #0e1028 0%, #060810 55%)'
export const BG_EVIL  = '#060108'

// ── HudBar + Bottom Sheets ────────────────────────────────────────────────────

interface HudBarProps {
  myPlayer: Player
  nightLog: NightLogEntry[]
  gameState: GameState
  amHost: boolean
  onLeave: () => void
  onCloseRoom: () => void
}

type SheetId = 'myRole' | 'allRoles' | 'gameLog' | 'more' | null

const SHEET_CONTAINER_STYLE: React.CSSProperties = {
  position: 'absolute', bottom: 0, left: 0, right: 0,
  borderRadius: '22px 22px 0 0',
  background: '#110e1c',
  border: '1px solid rgba(255,255,255,.08)',
  maxHeight: '85dvh',
  display: 'flex', flexDirection: 'column',
  paddingBottom: 'env(safe-area-inset-bottom)',
}

function SheetPill() {
  return (
    <div style={{ width: 134, height: 5, background: 'rgba(221,208,188,.35)', borderRadius: 3, margin: '10px auto 0', flexShrink: 0 }} />
  )
}

function SheetBackdrop({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return createPortal(
    <div
      className="fixed inset-0 bg-black/60"
      style={{ zIndex: 9999 }}
      onClick={onClose}
    >
      <div style={SHEET_CONTAINER_STYLE} onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.body
  )
}

// ── MyRoleSheet ───────────────────────────────────────────────────────────────

function MyRoleSheet({ myPlayer, nightLog, onClose }: { myPlayer: Player; nightLog: NightLogEntry[]; onClose: () => void }) {
  const roleDef = ROLES[myPlayer.displayRole]
  const roleEmoji = roleDef.type === 'demon' ? '👹' : roleDef.type === 'minion' ? '😈' : roleDef.type === 'outsider' ? '🙈' : '✨'
  const isEvil = roleDef.alignment === 'evil'
  const typeLabel = roleDef.type.charAt(0).toUpperCase() + roleDef.type.slice(1)
  const alignLabel = roleDef.alignment === 'good' ? 'Good' : 'Evil'

  return (
    <SheetBackdrop onClose={onClose}>
      <SheetPill />
      <div style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <p style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 13, color: '#c9a84c', letterSpacing: 2, textAlign: 'center', marginTop: 14, marginBottom: 0, paddingBottom: 0 }}>
          My Role
        </p>
        <div style={{ overflowY: 'auto', flex: 1, padding: '12px 20px 20px' }}>
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <div style={{ fontSize: 40 }}>{roleEmoji}</div>
            <div style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 28, fontWeight: 700, color: isEvil ? '#f87171' : '#e2c97e', marginTop: 6 }}>
              {roleDef.name}
            </div>
            <div style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: isEvil ? 'rgba(248,113,113,.6)' : 'rgba(201,168,76,.6)', letterSpacing: 2, marginTop: 4 }}>
              {typeLabel} · {alignLabel}
            </div>
            <p style={{ fontFamily: 'Spectral, Georgia, serif', fontStyle: 'italic', fontSize: 14, color: '#c8b8f0', marginTop: 12, lineHeight: 1.55 }}>
              {roleDef.ability}
            </p>
          </div>

          {!myPlayer.alive && (
            <div style={{ background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.07)', borderRadius: 12, padding: '10px 14px', marginBottom: 12, textAlign: 'center' }}>
              <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: '#8878a8' }}>
                ✝ You are dead
                {!myPlayer.ghostVoteUsed ? ' — ghost vote available 👻' : ' — ghost vote used'}
              </p>
            </div>
          )}

          {nightLog.length > 0 && (
            <div>
              <p style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 10, letterSpacing: 2, color: '#8878a8', textTransform: 'uppercase', marginBottom: 8 }}>
                Night History
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {nightLog.map((entry, i) => (
                  <div key={i} style={{ borderLeft: '3px solid rgba(201,168,76,.35)', paddingLeft: 10 }}>
                    <p style={{ fontFamily: 'Georgia,serif', fontSize: 10, color: 'rgba(136,120,168,.7)', marginBottom: 2 }}>Night {entry.night}</p>
                    <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: '#c8b8f0' }}>{entry.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </SheetBackdrop>
  )
}

// ── AllRolesSheet ─────────────────────────────────────────────────────────────

const TB_SHORT_ABILITIES: Record<string, string> = {
  washerwoman:  'You start knowing that 1 of 2 players is a particular Townsfolk.',
  librarian:    'You start knowing that 1 of 2 players is a particular Outsider. (Or 0 Outsiders are in play.)',
  investigator: 'You start knowing that 1 of 2 players is a particular Minion.',
  chef:         'You start knowing how many pairs of neighbouring evil players there are.',
  empath:       'Each night, you learn how many of your 2 alive neighbours are evil.',
  fortuneTeller:'Each night, choose 2 players: you learn if either is a Demon. There is a good player that registers as a Demon to you.',
  undertaker:   'Each night*, you learn which character died by execution today.',
  monk:         'Each night*, choose a player (not yourself): they are safe from the Demon tonight.',
  ravenkeeper:  'If you die at night, you are woken to choose a player: you learn their character.',
  virgin:       'The 1st time you are nominated, if the nominator is a Townsfolk, they are immediately executed.',
  slayer:       'Once per game, during the day, publicly choose a player: if they are the Demon, they die.',
  soldier:      'You are safe from the Demon.',
  mayor:        'If only 3 players live & no execution occurs, your team wins. If you die at night, another player might die instead.',
  butler:       'Each night, choose a player (not yourself): tomorrow, you may only vote if they are voting too.',
  drunk:        'You do not know you are the Drunk. You think you are a Townsfolk character, but your abilities malfunction.',
  recluse:      'You might register as evil & as a Minion or Demon, even if dead.',
  saint:        'If you die by execution, your team loses.',
  poisoner:     'Each night, choose a player: they are poisoned tonight and tomorrow day.',
  spy:          'Each night, you see the Grimoire. You might register as good & as a Townsfolk or Outsider, even if dead.',
  scarletWoman: 'If there are 5 or more players alive & the Demon dies, you become the Demon.',
  baron:        'There are extra Outsiders in play. [+2 Outsiders]',
  imp:          'Each night*, choose a player: they die. If you kill yourself this way, a Minion becomes the Imp.',
}

const TB_GROUPS = [
  { label: 'Townsfolk', ids: ['washerwoman','librarian','investigator','chef','empath','fortuneTeller','undertaker','monk','ravenkeeper','virgin','slayer','soldier','mayor'], tint: 'rgba(59,130,246,.08)', border: 'rgba(59,130,246,.2)' },
  { label: 'Outsiders',  ids: ['butler','drunk','recluse','saint'], tint: 'rgba(20,184,166,.08)', border: 'rgba(20,184,166,.2)' },
  { label: 'Minions',    ids: ['poisoner','spy','scarletWoman','baron'], tint: 'rgba(249,115,22,.08)', border: 'rgba(249,115,22,.2)' },
  { label: 'Demon',      ids: ['imp'], tint: 'rgba(239,68,68,.08)', border: 'rgba(239,68,68,.2)' },
]

function AllRolesSheet({ onClose }: { onClose: () => void }) {
  const [, forceUpdate] = useState(0)

  function isElim(id: string) {
    return localStorage.getItem(`botc_elim_${id}`) === '1'
  }

  function toggleElim(id: string) {
    if (isElim(id)) localStorage.removeItem(`botc_elim_${id}`)
    else localStorage.setItem(`botc_elim_${id}`, '1')
    forceUpdate(n => n + 1)
  }

  function clearAll() {
    TB_GROUPS.forEach(g => g.ids.forEach(id => localStorage.removeItem(`botc_elim_${id}`)))
    forceUpdate(n => n + 1)
  }

  return (
    <SheetBackdrop onClose={onClose}>
      <SheetPill />
      <div style={{ display: 'flex', alignItems: 'center', padding: '10px 18px 6px', flexShrink: 0 }}>
        <p style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 13, color: '#c9a84c', letterSpacing: 2, flex: 1 }}>All Roles</p>
        <button
          onClick={clearAll}
          style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(136,120,168,.6)', background: 'none', border: 'none', cursor: 'pointer' }}
        >
          Clear All
        </button>
      </div>
      <div style={{ overflowY: 'auto', flex: 1, padding: '0 14px 16px' }}>
        {TB_GROUPS.map(group => (
          <div key={group.label} style={{ marginBottom: 14 }}>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>
              {group.label}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {group.ids.map(id => {
                const elim = isElim(id)
                const roleDef = ROLES[id as keyof typeof ROLES]
                if (!roleDef) return null
                const shortAbility = TB_SHORT_ABILITIES[id] ?? roleDef.ability
                return (
                  <button
                    key={id}
                    onClick={() => toggleElim(id)}
                    style={{
                      display: 'flex', flexDirection: 'column', gap: 2, padding: '8px 12px',
                      borderRadius: 10,
                      background: elim ? 'rgba(255,255,255,.02)' : group.tint,
                      border: `1px solid ${elim ? 'rgba(255,255,255,.05)' : group.border}`,
                      textAlign: 'left', cursor: 'pointer',
                      opacity: elim ? 0.3 : 1,
                      position: 'relative',
                    }}
                  >
                    {elim && (
                      <span style={{ position: 'absolute', top: 6, right: 8, fontSize: 11, color: '#8878a8' }}>×</span>
                    )}
                    <span style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 13, color: '#e8d5b0', textDecoration: elim ? 'line-through' : 'none' }}>
                      {roleDef.name}
                    </span>
                    <span style={{ fontFamily: 'Spectral, Georgia, serif', fontStyle: 'italic', fontSize: 11, color: '#8878a8', lineHeight: 1.4 }}>
                      {shortAbility}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </SheetBackdrop>
  )
}

// ── GameLogSheet ──────────────────────────────────────────────────────────────

function GameLogSheet({ gameState, onClose }: { gameState: GameState; onClose: () => void }) {
  const players = gameState.players
  const completedNoms = Object.values(gameState.nominations).filter(n => n.complete)
  const deadPlayerIds = Object.values(players).filter(p => !p.alive).map(p => p.id)
  const killedLastNight = gameState.killedLastNightIds ?? []

  return (
    <SheetBackdrop onClose={onClose}>
      <SheetPill />
      <p style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 13, color: '#c9a84c', letterSpacing: 2, textAlign: 'center', marginTop: 12, marginBottom: 0, flexShrink: 0 }}>
        Game Log
      </p>
      <div style={{ overflowY: 'auto', flex: 1, padding: '12px 18px 16px' }}>
        {/* Night kills */}
        {killedLastNight.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>Last Night</p>
            {killedLastNight.map(id => (
              <div key={id} style={{ borderLeft: '3px solid #ef4444', paddingLeft: 10, marginBottom: 6 }}>
                <p style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 13, color: '#f87171' }}>
                  💀 {players[id]?.name ?? id} died in the night
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Today's nominations */}
        {completedNoms.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>
              Day {gameState.dayNumber} — Nominations
            </p>
            {[...completedNoms].reverse().map(n => (
              <div key={n.id} style={{ borderLeft: '3px solid #c9a84c', paddingLeft: 10, marginBottom: 6 }}>
                <p style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 12, color: '#e2c97e' }}>
                  {players[n.nominatorId]?.name} nominated {players[n.nominatedId]?.name} — {n.votes.length} votes
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Dead players */}
        {deadPlayerIds.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>Dead</p>
            {deadPlayerIds.map(id => (
              <div key={id} style={{ borderLeft: '3px solid #6366f1', paddingLeft: 10, marginBottom: 4 }}>
                <p style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 12, color: '#8878a8' }}>✝ {players[id]?.name}</p>
              </div>
            ))}
          </div>
        )}

        {completedNoms.length === 0 && killedLastNight.length === 0 && deadPlayerIds.length === 0 && (
          <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(136,120,168,.5)', textAlign: 'center', marginTop: 16 }}>
            No events yet.
          </p>
        )}
      </div>
    </SheetBackdrop>
  )
}

// ── MoreSheet ─────────────────────────────────────────────────────────────────

function MoreSheet({ amHost, onLeave, onCloseRoom, onClose }: { amHost: boolean; onLeave: () => void; onCloseRoom: () => void; onClose: () => void }) {
  const [confirm, setConfirm] = useState<'leave' | 'close' | null>(null)

  function doAction() {
    setConfirm(null)
    onClose()
    if (confirm === 'leave') onLeave()
    else if (confirm === 'close') onCloseRoom()
  }

  return (
    <SheetBackdrop onClose={onClose}>
      <SheetPill />
      <p style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 13, color: '#c9a84c', letterSpacing: 2, textAlign: 'center', marginTop: 12, marginBottom: 0, flexShrink: 0 }}>
        More
      </p>
      <div style={{ overflowY: 'auto', flex: 1, padding: '12px 18px 20px' }}>
        {confirm ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8 }}>
            <p style={{ fontFamily: '"Cinzel",Georgia,serif', fontSize: 14, color: '#e8d5b0', textAlign: 'center' }}>
              {confirm === 'leave' ? 'Leave game?' : 'Close room for everyone?'}
            </p>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: '#8878a8', textAlign: 'center' }}>
              {confirm === 'leave' ? 'You can rejoin with the room code.' : 'All players will be returned to the main menu.'}
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => setConfirm(null)}
                style={{ flex: 1, padding: '12px 0', borderRadius: 12, border: '1px solid rgba(201,168,76,.4)', color: '#e2c97e', fontFamily: '"Cinzel",Georgia,serif', fontSize: 13, background: 'none', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={doAction}
                style={{ flex: 1, padding: '12px 0', borderRadius: 12, background: 'rgba(139,26,26,.4)', border: '1px solid rgba(239,68,68,.4)', color: '#f87171', fontFamily: '"Cinzel",Georgia,serif', fontSize: 13, cursor: 'pointer' }}
              >
                {confirm === 'leave' ? 'Leave' : 'Close Room'}
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            {!amHost && (
              <button
                onClick={() => setConfirm('leave')}
                style={{ padding: '14px 16px', borderRadius: 12, border: '1px solid rgba(201,168,76,.25)', color: 'rgba(201,168,76,.7)', fontFamily: '"Cinzel",Georgia,serif', fontSize: 13, background: 'transparent', textAlign: 'left', cursor: 'pointer' }}
              >
                Leave Game
              </button>
            )}
            {amHost && (
              <button
                onClick={() => setConfirm('close')}
                style={{ padding: '14px 16px', borderRadius: 12, border: '1px solid rgba(239,68,68,.3)', color: '#f87171', fontFamily: '"Cinzel",Georgia,serif', fontSize: 13, background: 'transparent', textAlign: 'left', cursor: 'pointer' }}
              >
                Close Room
              </button>
            )}
            <div style={{ marginTop: 8 }}>
              <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#8878a8', textTransform: 'uppercase', marginBottom: 6 }}>Settings</p>
              <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: 'rgba(136,120,168,.5)' }}>Coming soon</p>
            </div>
          </div>
        )}
      </div>
    </SheetBackdrop>
  )
}

// ── HudBar ────────────────────────────────────────────────────────────────────

export function HudBar({ myPlayer, nightLog, gameState, amHost, onLeave, onCloseRoom }: HudBarProps) {
  const [open, setOpen] = useState<SheetId>(null)

  const buttons: { id: SheetId; icon: string; label: string }[] = [
    { id: 'myRole',   icon: '⚑', label: 'My Role' },
    { id: 'allRoles', icon: '☰', label: 'All Roles' },
    { id: 'gameLog',  icon: '≡', label: 'Game Log' },
    { id: 'more',     icon: '⋯', label: 'More' },
  ]

  return (
    <>
      <div style={{
        flexShrink: 0,
        borderTop: '1px solid rgba(255,255,255,.08)',
        background: 'rgba(8,7,15,.92)',
        display: 'flex',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}>
        {buttons.map(btn => (
          <button
            key={btn.id}
            onClick={() => setOpen(open === btn.id ? null : btn.id)}
            style={{ flex: 1, height: 52, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, display: 'flex', background: 'none', border: 'none', cursor: 'pointer' }}
          >
            <span style={{ fontSize: 15, color: open === btn.id ? '#c9a84c' : '#7a6d9a' }}>{btn.icon}</span>
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 7, letterSpacing: 1, color: open === btn.id ? 'rgba(201,168,76,.6)' : 'rgba(122,109,154,.6)', textTransform: 'uppercase' }}>{btn.label}</span>
          </button>
        ))}
      </div>

      {open === 'myRole' && (
        <MyRoleSheet myPlayer={myPlayer} nightLog={nightLog} onClose={() => setOpen(null)} />
      )}
      {open === 'allRoles' && (
        <AllRolesSheet onClose={() => setOpen(null)} />
      )}
      {open === 'gameLog' && (
        <GameLogSheet gameState={gameState} onClose={() => setOpen(null)} />
      )}
      {open === 'more' && (
        <MoreSheet amHost={amHost} onLeave={onLeave} onCloseRoom={onCloseRoom} onClose={() => setOpen(null)} />
      )}
    </>
  )
}
