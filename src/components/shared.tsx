// Design system shared components
import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { Player, NightLogEntry, GameState, BotcScript } from '../types/game'
import { ROLES } from '../data/roles'

// Signal-tier persistent top bar — game name (gold) · phase (muted) · right label.
export function SignalTopBar({
  game,
  phase,
  right,
  rightGold = false,
  rightElement,
  playerName,
}: {
  game: string
  phase?: string
  right?: string
  rightGold?: boolean
  rightElement?: React.ReactNode
  playerName?: string
}) {
  return (
    <div className="flex items-center px-5 pb-3 flex-shrink-0" style={{ borderBottom: '1px solid rgba(255,255,255,.06)' }}>
      <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, fontWeight: 700, letterSpacing: 2, color: '#c9a84c' }}>{game}</span>
      {playerName && (
        <span style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(232,213,176,.55)', marginLeft: 7 }}>{playerName}</span>
      )}
      {phase && (
        <>
          <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: 'rgba(136,120,168,.5)', margin: '0 8px' }}>·</span>
          <span style={{ fontFamily: 'Georgia,serif', fontSize: 13, color: '#8878a8', flex: 1 }}>{phase}</span>
        </>
      )}
      {!phase && <span style={{ flex: 1 }} />}
      {rightElement ?? (right && (
        <span style={{ fontFamily: '"Cinzel",serif', fontSize: 13, fontWeight: 600, color: rightGold ? '#c9a84c' : '#8878a8' }}>{right}</span>
      ))}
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

function SheetDragHandle() {
  return (
    <div style={{ flexShrink: 0, padding: '10px 0 0', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: 36, height: 4, background: 'rgba(255,255,255,.18)', borderRadius: 2 }} />
    </div>
  )
}


function SheetBackdrop({
  onClose,
  title,
  subtitle,
  children,
}: {
  onClose: () => void
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  return createPortal(
    <div
      className="fixed inset-0 bg-black/60"
      style={{ zIndex: 9999 }}
      onClick={onClose}
    >
      <div style={SHEET_CONTAINER_STYLE} onClick={e => e.stopPropagation()}>
        <SheetDragHandle />
        <div style={{ display: 'flex', alignItems: 'center', padding: '12px 20px 0', flexShrink: 0 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 14, letterSpacing: 2, color: '#c9a84c' }}>{title}</div>
            {subtitle && (
              <div style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: '#7a6d9a', marginTop: 2 }}>{subtitle}</div>
            )}
          </div>
          <button onClick={onClose} style={{
            width: 32, height: 32, borderRadius: '50%',
            background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.1)',
            color: '#7a6d9a', fontSize: 14, cursor: 'pointer', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
          }}>✕</button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  )
}

// ── MyRoleSheet ───────────────────────────────────────────────────────────────

function MyRoleSheet({ myPlayer, nightLog, gameState, onClose }: { myPlayer: Player; nightLog: NightLogEntry[]; gameState: GameState; onClose: () => void }) {
  const roleDef = ROLES[myPlayer.displayRole]
  const roleEmoji = roleDef.type === 'demon' ? '👹' : roleDef.type === 'minion' ? '😈' : roleDef.type === 'outsider' ? '🙈' : '✨'
  // Goon's alignment flips at runtime; use gameState.goonIsEvil for the card colour
  const isEvil = myPlayer.role === 'goon' ? (gameState.goonIsEvil ?? false) : roleDef.alignment === 'evil'
  const typeLabel = roleDef.type.charAt(0).toUpperCase() + roleDef.type.slice(1)
  const teamLabel = isEvil ? 'EVIL TEAM' : 'GOOD TEAM'
  const teamColor = isEvil ? '#ef4444' : '#60a5fa'
  const teamBg    = isEvil ? 'rgba(139,26,26,.3)' : 'rgba(26,82,150,.28)'
  const teamBorder = isEvil ? 'rgba(239,68,68,.45)' : 'rgba(59,130,246,.45)'
  const cardBg    = isEvil ? 'linear-gradient(175deg,#1e0c14,#100609)' : 'linear-gradient(175deg,#080d20,#050810)'
  const cardBorder = isEvil ? 'rgba(239,68,68,.42)' : 'rgba(59,130,246,.45)'

  return (
    <SheetBackdrop onClose={onClose} title="MY ROLE">
      <div style={{ overflowY: 'auto', flex: 1, padding: '14px 20px 0' }}>
        {/* Compact role card */}
        <div style={{
          padding: '16px 18px', borderRadius: 16,
          background: cardBg, border: `1px solid ${cardBorder}`,
          boxShadow: '0 8px 30px rgba(0,0,0,.4)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 56, height: 56, borderRadius: '50%', flexShrink: 0,
              background: isEvil ? 'radial-gradient(#2a0a0a,#140404)' : 'radial-gradient(#04091e,#020508)',
              border: `2px solid ${isEvil ? 'rgba(239,68,68,.5)' : 'rgba(59,130,246,.5)'}`,
              boxShadow: isEvil ? '0 0 16px rgba(139,26,26,.4)' : '0 0 16px rgba(59,130,246,.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26,
            }}>
              {roleEmoji}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: '"Cinzel",serif', fontWeight: 700, fontSize: 21, color: '#f0dca0' }}>
                {roleDef.name}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <div style={{
                  padding: '3px 10px', borderRadius: 12, background: teamBg, border: `1px solid ${teamBorder}`,
                  fontFamily: '"Cinzel",serif', fontSize: 11, letterSpacing: 1, color: teamColor,
                }}>
                  {teamLabel}
                </div>
                <div style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: '#7a6d9a' }}>{typeLabel}</div>
              </div>
            </div>
          </div>
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,.06)' }}>
            <p style={{ fontFamily: '"Spectral",Georgia,serif', fontStyle: 'italic', fontSize: 14, color: 'rgba(186,176,210,.9)', lineHeight: 1.65 }}>
              {roleDef.ability}
            </p>
          </div>
        </div>

        {!myPlayer.alive && (
          <div style={{ marginTop: 10, background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.07)', borderRadius: 12, padding: '10px 14px', textAlign: 'center' }}>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: '#8878a8' }}>
              ✝ You are dead{!myPlayer.ghostVoteUsed ? ' — ghost vote available 👻' : ' — ghost vote used'}
            </p>
          </div>
        )}

        {nightLog.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 3, color: '#7a6d9a', textTransform: 'uppercase', marginBottom: 10 }}>
              Your Night History
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {nightLog.map((entry, i) => {
                const isCurrent = i === nightLog.length - 1
                return (
                  <div key={i} style={{
                    padding: '10px 14px', borderRadius: 12,
                    background: isCurrent ? 'rgba(201,168,76,.06)' : 'rgba(255,255,255,.03)',
                    border: isCurrent ? '1px solid rgba(201,168,76,.18)' : '1px solid rgba(255,255,255,.07)',
                  }}>
                    <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, letterSpacing: 2, color: '#7a6d9a', marginBottom: 4 }}>
                      NIGHT {entry.night}{isCurrent ? ' · CURRENT' : ''}
                    </p>
                    <p style={{ fontFamily: '"Cinzel",serif', fontSize: 15, color: '#e2c97e' }}>{entry.summary}</p>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </SheetBackdrop>
  )
}

// ── AllRolesSheet ─────────────────────────────────────────────────────────────

const TB_SHORT_ABILITIES: Record<string, string> = {
  washerwoman:  'Start knowing 1 of 2 players is a specific Townsfolk',
  librarian:    'Start knowing 1 of 2 players is a specific Outsider — or that none are in play',
  investigator: 'Start knowing 1 of 2 players is a specific Minion',
  chef:         'Start knowing how many pairs of evil players sit next to each other',
  empath:       'Each night, learn how many of your two living neighbours are evil',
  fortuneTeller:'Each night, pick 2 players — learn if either is the Demon. One red herring always pings',
  undertaker:   'Each night after an execution, learn that player\'s role',
  monk:         'Each night, choose a player — they are safe from the Demon tonight',
  ravenkeeper:  'If you die at night, you wake to pick a player and learn their role',
  virgin:       'If your first nominator is a Townsfolk, they are executed immediately instead',
  slayer:       'Once per game in daylight, call out a player — if they\'re the Demon, they die',
  soldier:      'The Demon cannot kill you at night',
  mayor:        'If only 3 players live and no execution happens, good wins. You may redirect a death',
  butler:       'Each night, pick a Master — you may only vote tomorrow if they vote first',
  drunk:        'You think you\'re a Townsfolk, but you\'re not — your information is always wrong',
  recluse:      'You may register as evil or as a Minion/Demon to other players, even when dead',
  saint:        'If you are executed by the town, evil wins immediately',
  poisoner:     'Each night, choose a player — their information is wrong until after the next day',
  spy:          'Each night you see the Grimoire. You may register as good or as Townsfolk/Outsider',
  scarletWoman: 'If the Demon dies with 5 or more players still alive, you immediately become the Demon',
  baron:        'There are 2 extra Outsiders in play at game start (setup is adjusted)',
  imp:          'Each night, choose a player to kill. If you kill yourself, a Minion becomes the new Imp',
}

const TB_GROUPS = [
  { label: 'Townsfolk', color: '#3b82f6',             ids: ['washerwoman','librarian','investigator','chef','empath','fortuneTeller','undertaker','monk','ravenkeeper','virgin','slayer','soldier','mayor'], tint: 'rgba(59,130,246,.06)', border: '3px solid #3b82f6' },
  { label: 'Outsiders',  color: '#a78bfa',             ids: ['butler','drunk','recluse','saint'], tint: 'rgba(167,139,250,.06)', border: '3px solid #a78bfa' },
  { label: 'Minions',    color: 'rgba(239,68,68,.7)',  ids: ['poisoner','spy','scarletWoman','baron'], tint: 'rgba(239,68,68,.06)', border: '3px solid rgba(239,68,68,.6)' },
  { label: 'Demon',      color: '#dc2626',             ids: ['imp'], tint: 'rgba(220,38,38,.08)', border: '4px solid #dc2626' },
]

const BMR_SHORT_ABILITIES: Record<string, string> = {
  grandmother:    'Start knowing a good player and their role — if the Demon kills them, you die too',
  sailor:         'Each night, pick an alive player — you or they are drunk until dusk. You cannot die',
  chambermaid:    'Each night, pick 2 players (not yourself) — learn how many used their ability tonight',
  exorcist:       'Each night, pick a player (not repeat) — if the Demon is chosen, they cannot act tonight',
  innkeeper:      'Each night, pick 2 players — they cannot die tonight, but one is drunk until dusk',
  gambler:        'Each night, pick a player and guess their role — if wrong, you die',
  cannibal:       'Gain the last executed player\'s ability. If they were evil, you are poisoned until a good player is executed',
  courtier:       'Once per game, pick a role — that character is drunk for 3 nights and days',
  professor:      'Once per game at night, pick a dead player — if they are a Townsfolk, they are resurrected',
  minstrel:       'When a Minion is executed, all other players are drunk until dusk tomorrow',
  teaLady:        'If both your alive neighbours are good, neither of them can die',
  pacifist:       'Occasionally, the Storyteller may let an executed good player survive',
  fool:           'The first time you die, you don\'t',
  tinker:         'You might die at any time during the game',
  moonchild:      'When you learn you died, publicly name a player — if they are good, they die',
  goon:           'The first player to target you each night is drunk until dusk and switches to your alignment',
  lunatic:        'You think you are the Demon, but you are not. You attack a player each night',
  godfather:      'Start knowing the Outsiders in play. If one died today, kill a player tonight. [±1 Outsider]',
  devilsAdvocate: 'Each night, pick a living player (not repeat) — if executed tomorrow, they survive',
  assassin:       'Once per game at night, kill a player — even if something would otherwise protect them',
  mastermind:     'If the Demon is executed (ending the game), play secretly continues for 1 more day',
  zombuul:        'Each night (only if no one died today), kill a player. Registers as dead when not active',
  pukka:          'Each night, poison a player — the previously poisoned player dies and becomes unpoisoned',
  shabaloth:      'Each night, choose 2 players to kill. You may un-kill one player that died tonight',
  po:             'Each night, kill 1 player. If you chose no one last night, kill 3 players tonight',
}

const BMR_GROUPS = [
  { label: 'Townsfolk', color: '#3b82f6',            ids: ['grandmother','sailor','chambermaid','exorcist','innkeeper','gambler','cannibal','courtier','professor','minstrel','teaLady','pacifist','fool'], tint: 'rgba(59,130,246,.06)', border: '3px solid #3b82f6' },
  { label: 'Outsiders',  color: '#a78bfa',            ids: ['tinker','moonchild','goon','lunatic'], tint: 'rgba(167,139,250,.06)', border: '3px solid #a78bfa' },
  { label: 'Minions',    color: 'rgba(239,68,68,.7)', ids: ['godfather','devilsAdvocate','assassin','mastermind'], tint: 'rgba(239,68,68,.06)', border: '3px solid rgba(239,68,68,.6)' },
  { label: 'Demons',     color: '#dc2626',            ids: ['zombuul','pukka','shabaloth','po'], tint: 'rgba(220,38,38,.08)', border: '4px solid #dc2626' },
]

// Prey's short-ability table is intentionally empty — AllRolesSheet falls back to each role's
// full `ability` text (already concise) via `shortAbilities[id] ?? roleDef.ability`.
const PREY_SHORT_ABILITIES: Record<string, string> = {}

const PREY_GROUPS = [
  { label: 'Townsfolk', color: '#3b82f6',            ids: ['technician','psychologist','overseer','volunteer','surveyor','recycler','operator','nullwave','uplink','bulwark','cartographer','custodian','distiller'], tint: 'rgba(59,130,246,.06)', border: '3px solid #3b82f6' },
  { label: 'Outsiders',  color: '#a78bfa',            ids: ['transfusion','malfunction','cryptographer','recoded'], tint: 'rgba(167,139,250,.06)', border: '3px solid #a78bfa' },
  { label: 'Minions',    color: 'rgba(239,68,68,.7)', ids: ['weaver','mimic','telepath','phantom'], tint: 'rgba(239,68,68,.06)', border: '3px solid rgba(239,68,68,.6)' },
  { label: 'Demon',      color: '#dc2626',            ids: ['nightmare'], tint: 'rgba(220,38,38,.08)', border: '4px solid #dc2626' },
]

function AllRolesSheet({ onClose, script }: { onClose: () => void; script: BotcScript }) {
  const [, forceUpdate] = useState(0)
  const groups      = script === 'prey' ? PREY_GROUPS      : script === 'badMoonRising' ? BMR_GROUPS      : TB_GROUPS
  const shortAbilities = script === 'prey' ? PREY_SHORT_ABILITIES : script === 'badMoonRising' ? BMR_SHORT_ABILITIES : TB_SHORT_ABILITIES

  function isElim(id: string) {
    return localStorage.getItem(`botc_elim_${id}`) === '1'
  }

  function toggleElim(id: string) {
    if (isElim(id)) localStorage.removeItem(`botc_elim_${id}`)
    else localStorage.setItem(`botc_elim_${id}`, '1')
    forceUpdate(n => n + 1)
  }

  function clearAll() {
    groups.forEach(g => g.ids.forEach(id => localStorage.removeItem(`botc_elim_${id}`)))
    forceUpdate(n => n + 1)
  }

  return (
    <SheetBackdrop onClose={onClose} title="ALL ROLES" subtitle="All possible roles · tap to eliminate">
      <div style={{ display: 'flex', alignItems: 'center', padding: '8px 20px 4px', flexShrink: 0 }}>
        <p style={{ fontFamily: 'Georgia,serif', fontStyle: 'italic', fontSize: 9, color: 'rgba(122,109,154,.5)', flex: 1 }}>
          Tap any role to grey it out — personal elimination tool, not shared
        </p>
        <button
          onClick={clearAll}
          style={{ fontFamily: 'Georgia,serif', fontSize: 11, color: 'rgba(136,120,168,.6)', background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}
        >
          Clear All
        </button>
      </div>
      <div style={{ overflowY: 'auto', flex: 1, padding: '0 20px 16px' }}>
        {groups.map(group => (
          <div key={group.label} style={{ marginBottom: 12 }}>
            <p style={{ fontFamily: 'Georgia,serif', fontSize: 11, letterSpacing: 3, color: group.color, textTransform: 'uppercase', marginBottom: 6 }}>
              {group.label} · {group.ids.length}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {group.ids.map(id => {
                const elim = isElim(id)
                const roleDef = ROLES[id as keyof typeof ROLES]
                if (!roleDef) return null
                const shortAbility = shortAbilities[id] ?? roleDef.ability
                const isDemon = id === 'imp' || id === 'nightmare'
                return (
                  <button
                    key={id}
                    onClick={() => toggleElim(id)}
                    style={elim ? {
                      display: 'flex', alignItems: 'flex-start', minHeight: 36,
                      padding: '8px 10px', borderRadius: 9,
                      background: 'rgba(255,255,255,.02)', opacity: 0.35,
                      border: '1px solid rgba(255,255,255,.04)',
                      textAlign: 'left', cursor: 'pointer', width: '100%',
                    } : {
                      display: 'flex', alignItems: 'flex-start', minHeight: isDemon ? 38 : 36,
                      padding: isDemon ? '8px 12px 8px 10px' : '6px 12px 6px 10px', borderRadius: 9,
                      background: group.tint,
                      borderLeft: group.border,
                      border: 'none',
                      textAlign: 'left', cursor: 'pointer', width: '100%',
                    }}
                  >
                    {isDemon && !elim && (
                      <span style={{ fontSize: 12, marginRight: 8, flexShrink: 0, marginTop: 1 }}>💀</span>
                    )}
                    <span style={{
                      fontFamily: '"Cinzel",Georgia,serif', fontSize: 13,
                      color: elim ? '#7a6d9a' : '#ddd0bc',
                      textDecoration: elim ? 'line-through' : 'none',
                      flexShrink: 0, marginRight: 8, marginTop: 1,
                    }}>
                      {roleDef.name}
                    </span>
                    {elim ? (
                      <span style={{ fontSize: 9, color: '#7a6d9a', flexShrink: 0, marginTop: 1 }}>✕</span>
                    ) : (
                      <span style={{
                        fontFamily: '"Spectral",Georgia,serif', fontStyle: 'italic', fontSize: 12,
                        color: 'rgba(186,176,210,.8)', lineHeight: 1.4, marginTop: 1,
                        textAlign: 'right', flex: 1,
                      }}>
                        {shortAbility}
                      </span>
                    )}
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
  const killedLastNight = gameState.killedLastNightIds ?? []
  const allDeadIds = Object.values(players).filter(p => !p.alive).map(p => p.id)

  return (
    <SheetBackdrop onClose={onClose} title="GAME LOG">
      <div style={{ overflowY: 'auto', flex: 1, padding: '14px 20px 0' }}>

        {/* Night kills this phase */}
        {killedLastNight.length > 0 && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div style={{ fontFamily: 'Georgia,serif', fontSize: 11, letterSpacing: 3, color: '#7a6d9a', textTransform: 'uppercase' }}>Last Night</div>
              <div style={{ flex: 1, height: 1, background: 'rgba(122,109,154,.1)' }} />
            </div>
            <div style={{ paddingLeft: 12, borderLeft: '2px solid rgba(239,68,68,.2)', marginBottom: 14 }}>
              {killedLastNight.map(id => (
                <div key={id} style={{ fontFamily: 'Georgia,serif', fontSize: 14, color: 'rgba(221,208,188,.8)', marginBottom: 4 }}>
                  💀 <strong style={{ color: '#ddd0bc' }}>{players[id]?.name ?? id}</strong> found dead at dawn
                </div>
              ))}
            </div>
          </>
        )}

        {/* Today's nominations */}
        {completedNoms.length > 0 && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div style={{ padding: '2px 8px', borderRadius: 6, background: 'rgba(201,168,76,.12)', border: '1px solid rgba(201,168,76,.3)', fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 2, color: '#c9a84c', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                Day {gameState.dayNumber} · Now
              </div>
              <div style={{ flex: 1, height: 1, background: 'rgba(201,168,76,.15)' }} />
            </div>
            <div style={{ paddingLeft: 12, borderLeft: '2px solid rgba(201,168,76,.25)', marginBottom: 14 }}>
              {[...completedNoms].reverse().map(n => (
                <div key={n.id} style={{ marginBottom: 6 }}>
                  <div style={{ fontFamily: 'Georgia,serif', fontSize: 14, color: 'rgba(221,208,188,.8)' }}>
                    <strong style={{ color: '#ddd0bc' }}>{players[n.nominatorId]?.name}</strong> nominated <strong style={{ color: '#ddd0bc' }}>{players[n.nominatedId]?.name}</strong>
                  </div>
                  <div style={{ fontFamily: 'Georgia,serif', fontSize: 12, color: '#7a6d9a', marginTop: 2 }}>
                    {n.votes.length} votes
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Dead players */}
        {allDeadIds.length > 0 && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div style={{ fontFamily: 'Georgia,serif', fontSize: 11, letterSpacing: 3, color: '#7a6d9a', textTransform: 'uppercase' }}>Dead</div>
              <div style={{ flex: 1, height: 1, background: 'rgba(122,109,154,.1)' }} />
            </div>
            <div style={{ paddingLeft: 12, borderLeft: '2px solid rgba(100,100,120,.2)', marginBottom: 14 }}>
              {allDeadIds.map(id => (
                <div key={id} style={{ fontFamily: 'Georgia,serif', fontSize: 14, color: '#8878a8', marginBottom: 4 }}>
                  ✝ {players[id]?.name}
                </div>
              ))}
            </div>
          </>
        )}

        {completedNoms.length === 0 && killedLastNight.length === 0 && allDeadIds.length === 0 && (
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
    <SheetBackdrop onClose={onClose} title="MORE">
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
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 40,
        borderTop: '1px solid rgba(255,255,255,.08)',
        background: 'rgba(8,7,15,.96)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}>
        {buttons.map((btn, idx) => (
          <button
            key={btn.id}
            onClick={() => setOpen(open === btn.id ? null : btn.id)}
            style={{
              flex: 1, height: 52, flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              gap: 2, display: 'flex', background: 'none', border: 'none', cursor: 'pointer',
              borderLeft: idx > 0 ? '1px solid rgba(255,255,255,.06)' : undefined,
            }}
          >
            <span style={{
              fontSize: btn.id === 'more' ? 20 : 18,
              color: open === btn.id ? '#c9a84c' : 'rgba(255,255,255,.75)',
              fontFamily: btn.id === 'more' ? '"Cinzel",serif' : undefined,
              lineHeight: btn.id === 'more' ? 1 : undefined,
              marginTop: btn.id === 'more' ? 3 : undefined,
            }}>{btn.icon}</span>
            <span style={{ fontFamily: 'Georgia,serif', fontSize: 9, letterSpacing: 1, color: open === btn.id ? 'rgba(201,168,76,.8)' : 'rgba(255,255,255,.5)', textTransform: 'uppercase' }}>{btn.label}</span>
          </button>
        ))}
      </div>

      {open === 'myRole' && (
        <MyRoleSheet myPlayer={myPlayer} nightLog={nightLog} gameState={gameState} onClose={() => setOpen(null)} />
      )}
      {open === 'allRoles' && (
        <AllRolesSheet onClose={() => setOpen(null)} script={gameState.script} />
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
