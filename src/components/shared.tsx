// Shared in-room chrome built on the unified design system (src/design): the room settings sheet,
// the leave / close room confirm, and the Clocktower HUD.
import { useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Player, NightLogEntry, GameState, GameEvent, BotcScript } from '../types/game'
import { ROLES } from '../data/roles'
import { C, T, chalkA, CLOCKTOWER, CINZEL_T } from '../design/tokens'
import { useGameTheme } from '../design/theme'
import { Icon } from '../design/icons'
import {
  SecondaryButton, DangerButton, HUD, Sheet, SecretCard, AlignmentChip, Medallion,
} from '../design/components'
import type { HudItem } from '../design/components'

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

  return (
    <Sheet title="My card" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '16px 0 4px' }}>
        <SecretCard
          kind="Your role" value={roleDef.name} width={240} faceUp
          medallion={<Medallion roleId={myPlayer.displayRole} size={76} surface="bone" />}
          faceLabel={roleDef.type.charAt(0).toUpperCase() + roleDef.type.slice(1)}
          detail={roleDef.ability}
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
  { label: 'Townsfolk', ids: ['washerwoman','librarian','investigator','chef','empath','fortuneTeller','undertaker','monk','ravenkeeper','virgin','slayer','soldier','mayor'] },
  { label: 'Outsiders', ids: ['butler','drunk','recluse','saint'] },
  { label: 'Minions', ids: ['poisoner','spy','scarletWoman','baron'] },
  { label: 'Demon', ids: ['imp'] },
]

const BMR_SHORT_ABILITIES: Record<string, string> = {
  grandmother:    'Start knowing a good player and their role — if the Demon kills them, you die too',
  sailor:         'Each night, pick an alive player — you or they are drunk until dusk. You cannot die',
  chambermaid:    'Each night, pick 2 players (not yourself) — learn how many used their ability tonight',
  exorcist:       'Each night, pick a player (not repeat) — if the Demon is chosen, they cannot act tonight',
  innkeeper:      'Each night, pick 2 players — they cannot die tonight, but one is drunk until dusk',
  gambler:        'Each night, pick a player and guess their role — if wrong, you die',
  soothsayer:     'Each night, guess a player\'s role — if right, a random Townsfolk or Outsider dies',
  cannibal:       'Gain the last executed player\'s ability. If they were evil, you are poisoned until a good player is executed',
  courtier:       'Once per game, pick a role — that character is drunk for 3 nights and days',
  professor:      'Once per game at night, pick a dead player — if they are a Townsfolk, they are resurrected',
  minstrel:       'When a Minion is executed, all other players are drunk until dusk tomorrow',
  teaLady:        'If both your alive neighbours are good, neither of them can die',
  pacifist:       'The first Townsfolk executed survives (once per game)',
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
  { label: 'Townsfolk', ids: ['grandmother','sailor','chambermaid','exorcist','innkeeper','gambler','soothsayer','courtier','professor','minstrel','teaLady','pacifist','fool'] },
  { label: 'Outsiders', ids: ['tinker','moonchild','goon','lunatic'] },
  { label: 'Minions', ids: ['godfather','devilsAdvocate','assassin','mastermind'] },
  { label: 'Demons', ids: ['zombuul','pukka','shabaloth','po'] },
]

// Prey's short-ability table is intentionally empty — AllRolesSheet falls back to each role's
// full `ability` text (already concise) via `shortAbilities[id] ?? roleDef.ability`.
const PREY_SHORT_ABILITIES: Record<string, string> = {}

const PREY_GROUPS = [
  { label: 'Townsfolk', ids: ['technician','psychologist','overseer','volunteer','surveyor','recycler','operator','nullwave','uplink','bulwark','cartographer','custodian','distiller'] },
  { label: 'Outsiders', ids: ['transfusion','malfunction','cryptographer','recoded'] },
  { label: 'Minions', ids: ['weaver','mimic','telepath','phantom'] },
  { label: 'Demon', ids: ['nightmare'] },
]

// ── All roles ────────────────────────────────────────────────────────────────

/** Which script this is, under a sheet's title: its emblem (brass on Clocktower's lamp) and its name. Prey has none. */
function ScriptLine({ script }: { script: BotcScript }) {
  const { lamp } = useGameTheme()
  if (script === 'prey') return null
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
      <Icon name={script === 'badMoonRising' ? 'badMoonRising' : 'clocktower'} size={22} color={lamp.display === 'cinzel' ? CLOCKTOWER.brass : C.smoke} strokeWidth={1.6} />
      <span style={{ ...T.label, color: C.smoke }}>{script === 'badMoonRising' ? 'Bad Moon Rising' : 'Trouble Brewing'}</span>
    </div>
  )
}

const EVIL_GROUPS = new Set(['Minions', 'Demon', 'Demons'])
// Long names break at a soft hyphen in the 5-column grid (S15)
const SOFT_NAMES: Record<string, string> = {
  washerwoman: 'Washer­woman', investigator: 'Investi­gator', undertaker: 'Under­taker', ravenkeeper: 'Raven­keeper',
  // Bad Moon Rising (BMR icons round)
  grandmother: 'Grand­mother', godfather: 'God­father', chambermaid: 'Cham­ber­maid', innkeeper: 'Inn­keeper', professor: 'Pro­fessor',
  moonchild: 'Moon­child', devilsAdvocate: 'Devil’s Advo­cate', mastermind: 'Master­mind', shabaloth: 'Shaba­loth',
  soothsayer: 'Sooth­sayer',
}

function AllRolesSheet({ onClose, script }: { onClose: () => void; script: BotcScript }) {
  const [, forceUpdate] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const held = useRef(false)
  const holdTimer = useRef<number | null>(null)
  const { lamp } = useGameTheme()
  const ct = lamp.display === 'cinzel'
  const pickedRole = picked ? ROLES[picked as keyof typeof ROLES] : null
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
      <ScriptLine script={script} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
        <p style={{ ...T.small, color: C.smoke, flex: 1, margin: 0 }}>
          Tap a role for its ability; hold to cross it off. Only you see this.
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
                <span style={{ color: C.smoke }}>{group.label}, {group.ids.length}</span>
              </span>
            </SectionLabel>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', rowGap: 6, columnGap: 4 }}>
              {group.ids.map(id => {
                const elim = isElim(id)
                const roleDef = ROLES[id as keyof typeof ROLES]
                if (!roleDef) return null
                const on = picked === id
                return (
                  <button
                    key={id}
                    type="button"
                    className="pg-focus"
                    aria-pressed={on}
                    aria-label={`${roleDef.name}${elim ? ', crossed off' : ''}`}
                    onPointerDown={() => { held.current = false; holdTimer.current = window.setTimeout(() => { held.current = true; toggleElim(id) }, 500) }}
                    onPointerUp={() => { if (holdTimer.current) window.clearTimeout(holdTimer.current) }}
                    onPointerLeave={() => { if (holdTimer.current) window.clearTimeout(holdTimer.current) }}
                    onContextMenu={ev => ev.preventDefault()}
                    onClick={() => { if (!held.current) setPicked(on ? null : id) }}
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minHeight: 44, padding: '6px 2px',
                      background: on ? chalkA(0.08) : 'transparent', borderRadius: 10, opacity: elim ? 0.35 : 1,
                      touchAction: 'manipulation', WebkitUserSelect: 'none', userSelect: 'none',
                    }}
                  >
                    <Medallion roleId={roleDef.id} size={34} surface={script === 'prey' ? 'prey' : 'day'} />
                    <span style={{ ...T.label, fontWeight: 600, fontSize: 13, lineHeight: '16px', color: C.chalk, textAlign: 'center', textDecoration: elim ? 'line-through' : 'none', minHeight: 32, overflowWrap: 'anywhere', hyphens: 'manual' }}>
                      {SOFT_NAMES[id] ?? roleDef.name}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
      {pickedRole && (
        <div style={{
          position: 'sticky', bottom: 0, marginTop: 12, padding: '12px 14px', borderRadius: 12,
          background: ct ? CLOCKTOWER.pool : 'var(--pg-pool)', boxShadow: `0 0 0 1px ${ct ? CLOCKTOWER.brassA : chalkA(0.09)}`,
        }}>
          <div style={{ ...(ct ? { ...CINZEL_T.roleName, color: CLOCKTOWER.brass } : { ...T.label, color: C.chalk }) }}>{pickedRole.name}</div>
          <div style={{ ...T.small, color: chalkA(0.75), marginTop: 4 }}>{shortAbilities[pickedRole.id] ?? pickedRole.ability}</div>
        </div>
      )}
    </Sheet>
  )
}

// ── Rules ────────────────────────────────────────────────────────────────────

function RulesSheet({ onClose, script }: { onClose: () => void; script: BotcScript }) {
  return (
    <Sheet title="Rules" onClose={onClose}>
      <ScriptLine script={script} />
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

/** The Game log: everything the table saw, grouped Night 1, Day 1, Night 2…, newest first (from `eventLog`). */
function GameLog({ gameState, myPlayerId }: { gameState: GameState; myPlayerId: string }) {
  const players = gameState.players
  const name = (id: string | null | undefined) => (id && players[id]?.name) || 'Someone'
  const events = gameState.eventLog ?? []
  const allDeadIds = gameState.seatOrder.filter(id => players[id] && !players[id].alive)
  const row = { ...T.body, color: C.chalk, margin: '0 0 8px' }

  // Group by night/day in the order they happened, then show the newest group first
  const groups: { key: string; label: string; events: GameEvent[] }[] = []
  for (const ev of events) {
    const key = `${ev.phase}${ev.n}`
    const last = groups[groups.length - 1]
    if (last?.key === key) last.events.push(ev)
    else groups.push({ key, label: `${ev.phase === 'night' ? 'Night' : 'Day'} ${ev.n}`, events: [ev] })
  }
  groups.reverse()

  if (groups.length === 0 && allDeadIds.length === 0) {
    return <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Nothing has happened yet.</p>
  }
  return (
    <div>
      {allDeadIds.length > 0 && (
        <>
          <SectionLabel>Dead</SectionLabel>
          <p style={row}>{allDeadIds.map(id => players[id]?.name).join(', ')}</p>
        </>
      )}
      {groups.map(g => (
        <div key={g.key}>
          <SectionLabel>{g.label}</SectionLabel>
          {g.events.map((ev, i) => <LogEvent key={i} ev={ev} name={name} myPlayerId={myPlayerId} row={row} />)}
        </div>
      ))}
    </div>
  )
}

function LogEvent({ ev, name, myPlayerId, row }: {
  ev: GameEvent; name: (id: string | null | undefined) => string; myPlayerId: string; row: CSSProperties
}) {
  const [open, setOpen] = useState(false)
  const { lamp } = useGameTheme()
  const quiet = { color: C.smoke }
  switch (ev.t) {
    case 'nightDeaths':
      return ev.deaths.length === 0
        ? <p style={{ ...row, ...quiet }}>No one died.</p>
        : <p style={row}>{ev.deaths.map(name).join(', ')} died in the night.</p>
    case 'nomination': {
      const count = ev.votes.length
      return (
        <div style={{ margin: '0 0 8px' }}>
          <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
            style={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'baseline', gap: 8, width: '100%' }}>
            <span style={{ ...T.body, color: C.chalk, flex: 1 }}>{name(ev.nominatorId)} nominated {name(ev.nomineeId)}.</span>
            <span style={{ ...T.small, color: ev.passed ? C.chalk : C.smoke, whiteSpace: 'nowrap' }}>
              {count} {count === 1 ? 'vote' : 'votes'} · {ev.needed} needed {open ? '▴' : '▾'}
            </span>
          </button>
          {open && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {count === 0 && <span style={{ ...T.small, ...quiet }}>No one voted.</span>}
              {ev.votes.map(id => {
                const you = id === myPlayerId
                return (
                  <span key={id} style={{
                    ...T.small, padding: '2px 10px', borderRadius: 999,
                    background: you ? lamp.you : chalkA(0.1), color: you ? lamp.onYou : C.chalk,
                  }}>{you ? 'You' : name(id)}</span>
                )
              })}
            </div>
          )}
        </div>
      )
    }
    case 'execution':
      return <p style={row}>
        {ev.survived ? `${name(ev.id)} was executed but didn’t die.`
          : ev.alreadyDead ? `${name(ev.id)} was executed, but was already dead.`
          : `${name(ev.id)} was executed.`}
      </p>
    case 'noExecution':
      return <p style={{ ...row, ...quiet }}>No one was executed.</p>
    case 'slayer':
      return <p style={row}>{name(ev.shooterId)} used the Slayer’s shot on {name(ev.targetId)}{ev.killed ? `, and ${name(ev.targetId)} died.` : '. Nothing happened.'}</p>
    case 'virgin':
      return <p style={row}>{name(ev.nominatorId)} nominated the Virgin, {name(ev.virginId)}, and was executed on the spot.</p>
    case 'moonchild':
      return <p style={row}>{name(ev.moonchildId)}, the Moonchild, chose {name(ev.targetId)} for their curse.</p>
  }
}

function GameLogSheet({ gameState, myPlayerId, onClose }: { gameState: GameState; myPlayerId: string; onClose: () => void }) {
  return (
    <Sheet title="Game log" onClose={onClose}>
      <div style={{ paddingTop: 4 }}><GameLog gameState={gameState} myPlayerId={myPlayerId} /></div>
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
      {open === 'gameLog' && <GameLogSheet gameState={gameState} myPlayerId={myPlayer.id} onClose={close} />}
      {open === 'rules' && <RulesSheet onClose={close} script={gameState.script} />}
      {open === 'settings' && (
        <SettingsSheet amHost={amHost} onLeave={onLeave} onCloseRoom={onCloseRoom} onClose={close} onRules={() => setOpen('rules')} />
      )}
    </>
  )
}
