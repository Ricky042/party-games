// Shared in-room chrome. Since unified design step 3 these are thin wrappers over the unified
// design system (src/design), so every screen picks up the new top strip, buttons and HUD
// before its own internals are rebuilt. The cleanup step deletes these wrappers.
import { useState } from 'react'
import type { ReactNode } from 'react'
import type { Player, NightLogEntry, GameState, BotcScript } from '../types/game'
import { ROLES } from '../data/roles'
import { C, T, chalkA } from '../design/tokens'
import { Icon } from '../design/icons'
import {
  TopStrip, PrimaryButton, SecondaryButton, DangerButton, IconButton, HUD, Sheet, SecretCard, AlignmentChip,
} from '../design/components'
import type { HudItem, StripClock } from '../design/components'

/** Top strip: emblem, the game's short name, phase, and a right-hand label or element. */
export function SignalTopBar({
  phase,
  right,
  rightGold = false,
  rightElement,
  clock,
}: {
  /** A live countdown: shown as the strip clock (Danger and announced at 10 s). */
  clock?: StripClock
  game?: string          // ignored: the strip shows the current game's short name
  phase?: string
  right?: string
  rightGold?: boolean    // "gold" meant "this is you" → Highlighter
  rightElement?: ReactNode
  playerName?: string    // ignored: the solo strip / your token already say who you are
}) {
  const isClock = !!right && /^\d+:\d\d$/.test(right)
  const rightNode = rightElement ?? (right && (
    <span style={{
      ...(isClock ? { ...T.clock, fontSize: 21, lineHeight: '25px' } : T.label),
      color: rightGold ? C.highlighter : isClock ? C.chalk : C.smoke, whiteSpace: 'nowrap',
    }}>
      {right}
    </span>
  ))
  return <TopStrip phase={phase} clock={clock} right={clock ? undefined : rightNode} />
}

/** Back chevron with an optional title. */
export function BackNav({ label, right, onBack }: {
  label: string; right?: string; onBack?: () => void; arrowColor?: string; labelColor?: string
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', height: 52, padding: '0 16px 0 4px', flex: 'none' }}>
      <IconButton icon="back" label="Back" onClick={onBack} />
      <span style={{ ...T.label, color: C.chalk, flex: 1 }}>{label}</span>
      {right && <span style={{ ...T.small, color: C.smoke }}>{right}</span>}
    </div>
  )
}

/** The viewer's own primary action (Highlighter). */
export function GoldCTA({ label, onClick, disabled = false, fullWidth = true }: {
  label: string; onClick?: () => void; disabled?: boolean; fullWidth?: boolean
}) {
  return (
    <div style={{ width: fullWidth ? '100%' : undefined }}>
      <PrimaryButton label={label} onClick={onClick} disabled={disabled} />
    </div>
  )
}

/** Outline secondary action. A red `color` means a danger action (Close room / Leave room). */
export function GhostCTA({ label, onClick, disabled = false, color }: {
  label: string; onClick?: () => void; disabled?: boolean; fullWidth?: boolean; color?: string; borderColor?: string
}) {
  const danger = !!color && /ef4444|f87171|dc2626|red/i.test(color)
  return danger
    ? <DangerButton label={label} onClick={onClick} disabled={disabled} />
    : <SecondaryButton label={label} onClick={onClick} disabled={disabled} />
}

export const PLAYER_COLORS = [
  '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7',
  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16',
  '#06b6d4', '#f43f5e', '#8b5cf6', '#10b981', '#eab308',
]

export function PlayerDisk({ color, initial, size = 44 }: { color: string; initial: string; size?: number }) {
  return (
    <div
      className="rounded-full flex items-center justify-center flex-shrink-0"
      style={{ width: size, height: size, background: color, border: `1.5px solid ${chalkA(0.38)}` }}
    >
      <span style={{ ...T.label, fontWeight: 650, fontSize: Math.round(size * 0.34), color: C.chalk, lineHeight: 1 }}>
        {initial.toUpperCase()}
      </span>
    </div>
  )
}

// Screen backgrounds: the current game's table (see GameThemeProvider's CSS variables).
export const BG_BOTC  = 'var(--pg-table)'
export const BG_SKULL = 'var(--pg-table)'
export const BG_FA    = 'var(--pg-table)'
export const BG_NIGHT = 'var(--pg-night)'
export const BG_EVIL  = 'var(--pg-table)'

// ── HUD + sheets ─────────────────────────────────────────────────────────────

interface HudBarProps {
  myPlayer: Player
  nightLog: NightLogEntry[]
  gameState: GameState
  amHost: boolean
  onLeave: () => void
  onCloseRoom: () => void
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <h3 style={{ ...T.label, color: C.smoke, margin: '18px 0 8px' }}>{children}</h3>
}

// ── My card ──────────────────────────────────────────────────────────────────

function MyCardSheet({ myPlayer, nightLog, gameState, onClose }: { myPlayer: Player; nightLog: NightLogEntry[]; gameState: GameState; onClose: () => void }) {
  const [showHistory, setShowHistory] = useState(false)
  const roleDef = ROLES[myPlayer.displayRole]
  // Goon's alignment flips at runtime
  const isEvil = myPlayer.role === 'goon' ? (gameState.goonIsEvil ?? false) : roleDef.alignment === 'evil'
  const typeLabel = roleDef.type.charAt(0).toUpperCase() + roleDef.type.slice(1)

  return (
    <Sheet title="My card" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 12 }}>
        <SecretCard
          kind="Your role" value={roleDef.name} width={220} hint
          detail={<><span style={{ fontWeight: 560 }}>{typeLabel}.</span> {roleDef.ability}</>}
          chip={<AlignmentChip alignment={isEvil ? 'evil' : 'good'} />}
        />
      </div>

      {!myPlayer.alive && (
        <p style={{ ...T.body, color: C.chalk, margin: '18px 0 0', textAlign: 'center' }}>
          {myPlayer.ghostVoteUsed ? 'You’re dead and you’ve used your ghost vote.' : 'You’re dead. You still have one ghost vote.'}
        </p>
      )}

      {nightLog.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <SecondaryButton
            compact icon={showHistory ? 'close' : 'eye'}
            label={showHistory ? 'Hide my night history' : 'Show my night history'}
            onClick={() => setShowHistory(v => !v)}
          />
          {showHistory && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
              {nightLog.map((entry, i) => (
                <div key={i} style={{ padding: '10px 14px', borderRadius: 10, background: chalkA(0.05) }}>
                  <div style={{ ...T.small, color: C.smoke }}>Night {entry.night}{i === nightLog.length - 1 ? ', latest' : ''}</div>
                  <div style={{ ...T.body, color: C.chalk }}>{entry.summary}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Sheet>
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

// ── All roles ────────────────────────────────────────────────────────────────

const EVIL_GROUPS = new Set(['Minions', 'Demon', 'Demons'])

function AllRolesSheet({ onClose, script }: { onClose: () => void; script: BotcScript }) {
  const [, forceUpdate] = useState(0)
  const groups         = script === 'prey' ? PREY_GROUPS          : script === 'badMoonRising' ? BMR_GROUPS          : TB_GROUPS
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
    <Sheet title="All roles" onClose={onClose}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
        <p style={{ ...T.small, color: C.smoke, flex: 1, margin: 0 }}>
          Tap a role to cross it off. Only you see this.
        </p>
        <button type="button" className="pg-focus" onClick={clearAll}
          style={{ ...T.label, color: C.chalk, textDecoration: 'underline', textUnderlineOffset: 3, background: 'transparent', minHeight: 44, flex: 'none' }}>
          Clear all
        </button>
      </div>
      {groups.map(group => {
        const evil = EVIL_GROUPS.has(group.label)
        return (
          <div key={group.label}>
            <SectionLabel>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: evil ? C.evil : C.good }}>
                <Icon name={evil ? 'evil' : 'good'} size={16} />
                <span style={{ color: C.smoke }}>{group.label} ({group.ids.length})</span>
              </span>
            </SectionLabel>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {group.ids.map(id => {
                const elim = isElim(id)
                const roleDef = ROLES[id as keyof typeof ROLES]
                if (!roleDef) return null
                const shortAbility = shortAbilities[id] ?? roleDef.ability
                return (
                  <button
                    key={id}
                    type="button"
                    className="pg-focus"
                    onClick={() => toggleElim(id)}
                    aria-pressed={elim}
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, width: '100%', minHeight: 44,
                      padding: '8px 0', background: 'transparent', textAlign: 'left', borderBottom: `1px solid ${chalkA(0.08)}`,
                      opacity: elim ? 0.4 : 1,
                    }}
                  >
                    <span style={{ ...T.label, color: C.chalk, textDecoration: elim ? 'line-through' : 'none' }}>{roleDef.name}</span>
                    {!elim && <span style={{ ...T.small, color: C.smoke }}>{shortAbility}</span>}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </Sheet>
  )
}

// ── Rules ────────────────────────────────────────────────────────────────────

function RulesSheet({ onClose, script }: { onClose: () => void; script: BotcScript }) {
  return (
    <Sheet title="Rules" onClose={onClose}>
      <div style={{ ...T.body, color: C.chalk, display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8 }}>
        <p style={{ margin: 0 }}>
          The town is good. Hidden among you are evil players: a Demon who kills at night, and Minions who help it.
          Good wins if the Demon dies. Evil wins if only two players are left alive.
        </p>
        <p style={{ margin: 0 }}>
          At night, players whose role wakes are asked to choose. The app works out what happens and tells each
          player what they learn.
        </p>
        <p style={{ margin: 0 }}>
          By day, talk. Anyone alive can nominate a player once a day, and each player can be nominated once a day.
          Everyone votes. The player with the most votes, if that’s at least half the living players, is executed at
          the end of the day.
        </p>
        <p style={{ margin: 0 }}>
          Dead players keep talking and have one ghost vote for the rest of the game.
        </p>
        {script === 'prey' && (
          <p style={{ margin: 0 }}>
            Prey adds neuromods: earn them and spend them to install a stronger tier of your ability.
          </p>
        )}
        <p style={{ ...T.small, color: C.smoke, margin: 0 }}>All roles lists what every role in this script does.</p>
      </div>
    </Sheet>
  )
}

// ── Settings (leave / close room, game log) ──────────────────────────────────

function GameLog({ gameState }: { gameState: GameState }) {
  const players = gameState.players
  const completedNoms = Object.values(gameState.nominations).filter(n => n.complete)
  const killedLastNight = gameState.killedLastNightIds ?? []
  const allDeadIds = Object.values(players).filter(p => !p.alive).map(p => p.id)
  const row = { ...T.body, color: C.chalk, margin: '0 0 6px' }

  if (completedNoms.length === 0 && killedLastNight.length === 0 && allDeadIds.length === 0) {
    return <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Nothing has happened yet.</p>
  }
  return (
    <div>
      {killedLastNight.length > 0 && (
        <>
          <SectionLabel>Last night</SectionLabel>
          {killedLastNight.map(id => <p key={id} style={row}>{players[id]?.name ?? id} died in the night.</p>)}
        </>
      )}
      {completedNoms.length > 0 && (
        <>
          <SectionLabel>Day {gameState.dayNumber}</SectionLabel>
          {[...completedNoms].reverse().map(n => (
            <p key={n.id} style={row}>
              {players[n.nominatorId]?.name} nominated {players[n.nominatedId]?.name}.{' '}
              <span style={{ color: C.smoke }}>{n.votes.length} {n.votes.length === 1 ? 'vote' : 'votes'}</span>
            </p>
          ))}
        </>
      )}
      {allDeadIds.length > 0 && (
        <>
          <SectionLabel>Dead</SectionLabel>
          <p style={row}>{allDeadIds.map(id => players[id]?.name).join(', ')}</p>
        </>
      )}
    </div>
  )
}

function GameLogSheet({ gameState, onClose }: { gameState: GameState; onClose: () => void }) {
  return (
    <Sheet title="Game log" onClose={onClose}>
      <div style={{ paddingTop: 4 }}><GameLog gameState={gameState} /></div>
    </Sheet>
  )
}

function SettingsSheet({ amHost, onLeave, onCloseRoom, onClose, onRules }: {
  amHost: boolean; onLeave: () => void; onCloseRoom: () => void; onClose: () => void; onRules: () => void
}) {
  return (
    <RoomSettingsSheet amHost={amHost} onLeave={onLeave} onCloseRoom={onCloseRoom} onClose={onClose}>
      <SecondaryButton compact icon="book" label="Rules" onClick={onRules} />
      <div style={{ height: 1, background: chalkA(0.1), margin: '6px 0' }} />
    </RoomSettingsSheet>
  )
}

/**
 * Settings sheet for any game: optional game-specific rows, then Leave room (guests) or
 * Close room (host), each behind a confirm step.
 */
export function RoomSettingsSheet({ amHost, onLeave, onCloseRoom, onClose, children }: {
  amHost: boolean; onLeave: () => void; onCloseRoom?: () => void; onClose: () => void; children?: ReactNode
}) {
  const [confirm, setConfirm] = useState(false)
  const hostCloses = amHost && !!onCloseRoom

  function doAction() {
    setConfirm(false)
    onClose()
    if (hostCloses) onCloseRoom!()
    else onLeave()
  }

  return (
    <Sheet title="Settings" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8 }}>
        {children}
        {confirm ? (
          <>
            <p style={{ ...T.lead, color: C.chalk, margin: 0 }}>{hostCloses ? 'Close the room for everyone?' : 'Leave the room?'}</p>
            <p style={{ ...T.small, color: C.smoke, margin: 0 }}>
              {hostCloses ? 'Everyone goes back to the games list.' : 'You can come back with the room code.'}
            </p>
            <DangerButton label={hostCloses ? 'Close room' : 'Leave room'} onClick={doAction} />
            <SecondaryButton label="Cancel" onClick={() => setConfirm(false)} />
          </>
        ) : (
          <DangerButton icon={hostCloses ? 'close' : 'leave'} label={hostCloses ? 'Close room' : 'Leave room'} onClick={() => setConfirm(true)} />
        )}
      </div>
    </Sheet>
  )
}

/** Centred confirm dialog before leaving or closing a room (used by screens without a HUD). */
export function ConfirmRoomExit({ kind, onCancel, onConfirm }: {
  kind: 'leave' | 'close'; onCancel: () => void; onConfirm: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-6" style={{ background: 'rgba(10,8,6,.55)' }} onClick={onCancel}>
      <div
        role="dialog" aria-modal="true"
        className="w-full max-w-xs flex flex-col gap-3"
        style={{ background: 'var(--pg-raised)', borderRadius: 14, padding: 20 }}
        onClick={e => e.stopPropagation()}
      >
        <p style={{ ...T.lead, color: C.chalk, margin: 0 }}>{kind === 'leave' ? 'Leave the room?' : 'Close the room for everyone?'}</p>
        <p style={{ ...T.small, color: C.smoke, margin: 0 }}>
          {kind === 'leave' ? 'You can come back with the room code.' : 'Everyone goes back to the games list.'}
        </p>
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <SecondaryButton compact label="Cancel" onClick={onCancel} style={{ flex: 1, width: 'auto', minWidth: 0 }} />
          <DangerButton compact label={kind === 'leave' ? 'Leave room' : 'Close room'} onClick={onConfirm} style={{ flex: 1, width: 'auto', minWidth: 0 }} />
        </div>
      </div>
    </div>
  )
}

// ── HUD ──────────────────────────────────────────────────────────────────────

/**
 * In-game bottom bar (My card, All roles, Game log, Settings — Rules lives in Settings), fixed to the bottom of the screen.
 * Screens reserve `calc(56px + env(safe-area-inset-bottom))` above it.
 */
export function HudBar({ myPlayer, nightLog, gameState, amHost, onLeave, onCloseRoom }: HudBarProps) {
  const [open, setOpen] = useState<HudItem | null>(null)
  const close = () => setOpen(null)

  return (
    <>
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 40 }}>
        <div style={{ maxWidth: 480, margin: '0 auto' }}>
          <HUD active={open === 'rules' ? 'settings' : open} items={['myCard', 'allRoles', 'gameLog', 'settings']} onSelect={item => setOpen(open === item ? null : item)} />
        </div>
      </div>

      {open === 'myCard' && <MyCardSheet myPlayer={myPlayer} nightLog={nightLog} gameState={gameState} onClose={close} />}
      {open === 'allRoles' && <AllRolesSheet onClose={close} script={gameState.script} />}
      {open === 'gameLog' && <GameLogSheet gameState={gameState} onClose={close} />}
      {open === 'rules' && <RulesSheet onClose={close} script={gameState.script} />}
      {open === 'settings' && (
        <SettingsSheet amHost={amHost} onLeave={onLeave} onCloseRoom={onCloseRoom} onClose={close} onRules={() => setOpen('rules')} />
      )}
    </>
  )
}
