import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import { storeName, sanitizeName, getStoredName } from '../utils/roomCode'
import { roomExists } from '../utils/roomLookup'
import { IssuesPanel } from '../components/IssuesPanel'
import { PokerScreen } from './PokerScreen'
import type { BotcScript } from '../types/game'
import { C, T, chalkA, inkA, HOUSE_LAMP } from '../design/tokens'
import { GAMES, getGame } from '../design/games'
import type { GameFlavor } from '../design/games'
import { GameThemeProvider } from '../design/theme'
import { Icon } from '../design/icons'
import type { IconName } from '../design/icons'
import { hexA } from '../design/utils'
import { NAME_RULE, CODE_INCOMPLETE, joinErrorCopy, fitsPlayers } from '../design/copy'
import {
  Screen, IconButton, PrimaryButton, SecondaryButton, ActionTray, Field, CodeEntry, CardBack, Stepper, ErrorState,
} from '../design/components'

type GameHook = ReturnType<typeof useGame>
type GameType = 'botc' | 'fakeArtist' | 'skull' | 'whatOnEarth' | 'spyfall' | 'twoRooms'
type View = 'home' | 'create' | 'join' | 'devtools' | 'moreGames'

/** Prey is a Clocktower script, not its own game type. */
function launchFor(flavor: GameFlavor): { gameType: GameType; script?: BotcScript } {
  if (flavor.id === 'prey') return { gameType: 'botc', script: 'prey' }
  return { gameType: flavor.id as GameType }
}

// Solo test mode supports these four (Fake Artist and Skull have no solo entry point).
const SOLO_GAMES: { id: 'botc' | 'whatOnEarth' | 'spyfall' | 'twoRooms'; min: number; max: number }[] = [
  { id: 'botc', min: 5, max: 15 },
  { id: 'whatOnEarth', min: 4, max: 10 },
  { id: 'spyfall', min: 3, max: 10 },
  { id: 'twoRooms', min: 6, max: 16 },
]

const MAIN_GAMES = GAMES.filter(g => g.shelf === 'main')
const MORE_GAMES = GAMES.filter(g => g.shelf === 'more')

// Name-related join errors go under the name field; the rest go under the code.
function isNameError(raw: string) {
  const r = raw.toLowerCase()
  return r.includes('already taken') || r.includes('same as the room code') || r.includes('can only contain') || r.includes('cannot be empty')
}

// ── Pieces ───────────────────────────────────────────────────────────────────

/** A game box on the shelf: hue table, emblem end, Bodoni name, player range. */
function Spine({ flavor, thin, onClick }: { flavor: GameFlavor; thin?: boolean; onClick: () => void }) {
  const { lamp } = flavor
  const h = thin ? 48 : 60
  return (
    <button
      type="button"
      className="pg-focus pg-sink"
      onClick={onClick}
      aria-label={`${flavor.name}, ${flavor.players} players`}
      style={{
        height: h, flex: 'none', display: 'flex', alignItems: 'stretch', width: '100%', padding: 0, textAlign: 'left',
        background: lamp.table, borderRadius: 4, overflow: 'hidden', touchAction: 'manipulation',
        boxShadow: `inset 0 1px 0 ${chalkA(0.08)}, 0 2px 0 ${inkA(0.45)}`,
      }}
    >
      <span style={{
        width: h, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: lamp.deep, borderRight: `1.5px solid ${hexA(lamp.accent, 0.45)}`, color: lamp.accent,
      }}>
        <Icon name={flavor.emblem} size={thin ? 20 : 26} />
      </span>
      <span style={{ flex: 1, display: 'flex', alignItems: 'center', padding: '0 12px 0 14px', minWidth: 0 }}>
        <span style={{
          // Bodoni's descenders (p, y, g) need a roomier line box, or the 2-line clamp clips them.
          ...T.heading, fontSize: thin ? 18 : 21, lineHeight: thin ? '22px' : '26px', color: C.chalk, paddingBottom: 1,
          overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
        }}>
          {flavor.name}
        </span>
      </span>
      <span style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 4, paddingRight: 14, color: C.smoke }}>
        <Icon name="person" size={16} />
        <span style={{ ...T.tally, fontSize: 13, lineHeight: '18px', fontWeight: 600, color: C.smoke }}>{flavor.players}</span>
      </span>
    </button>
  )
}

/** Thin spine in House colours for hub destinations that aren't games (More games, Development tools). */
function NavSpine({ icon, label, detail, onClick }: { icon: IconName; label: string; detail?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="pg-focus pg-sink"
      onClick={onClick}
      style={{
        height: 48, flex: 'none', display: 'flex', alignItems: 'stretch', width: '100%', padding: 0, textAlign: 'left',
        background: HOUSE_LAMP.raised, borderRadius: 4, overflow: 'hidden', touchAction: 'manipulation',
        boxShadow: `inset 0 1px 0 ${chalkA(0.08)}, 0 2px 0 ${inkA(0.45)}`,
      }}
    >
      <span style={{
        width: 48, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: HOUSE_LAMP.deep, borderRight: `1.5px solid ${chalkA(0.25)}`, color: C.chalk,
      }}>
        <Icon name={icon} size={20} />
      </span>
      <span style={{ flex: 1, display: 'flex', alignItems: 'center', padding: '0 12px 0 14px', minWidth: 0 }}>
        <span style={{ ...T.lead, color: C.chalk }}>{label}</span>
      </span>
      <span style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6, paddingRight: 12, color: C.smoke }}>
        {detail && <span style={{ ...T.small, color: C.smoke }}>{detail}</span>}
        <Icon name="chevron" size={20} />
      </span>
    </button>
  )
}

/** 52 px header row: back chevron, optional Bodoni 24 title. */
function BackHeader({ onBack, title }: { onBack: () => void; title?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', height: 52, padding: '0 8px 0 4px', flex: 'none' }}>
      <IconButton icon="back" label="Back" onClick={onBack} />
      {title && <h1 style={{ ...T.heading, color: C.chalk, margin: 0 }}>{title}</h1>}
    </div>
  )
}

/** Hub screen frame: header, scrolling body, optional action tray. */
function HubFrame({ header, children, tray }: { header: ReactNode; children: ReactNode; tray?: ReactNode }) {
  return (
    <Screen fixedHeight>
      {header}
      <div style={{
        flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column',
        padding: '0 16px', paddingBottom: tray ? 16 : 'calc(16px + env(safe-area-inset-bottom))',
      }}>
        {children}
      </div>
      {tray && <ActionTray safeBottom>{tray}</ActionTray>}
    </Screen>
  )
}

/** Danger-tinted message box under the code boxes. */
function CodeError({ message }: { message: string }) {
  return (
    <div role="alert" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginTop: 12, padding: 12, borderRadius: 10, background: 'rgba(255,112,98,0.12)' }}>
      <Icon name="alert" size={20} color={C.evil} strokeWidth={2} />
      <span style={{ ...T.small, color: C.chalk }}>{message}</span>
    </div>
  )
}

function Chip({ label, on, onClick, height = 40, radius = 10 }: { label: string; on: boolean; onClick: () => void; height?: number; radius?: number }) {
  return (
    <button
      type="button"
      className="pg-focus"
      aria-pressed={on}
      onClick={onClick}
      style={{
        height: 44, padding: 0, background: 'transparent', flex: 'none', display: 'flex', alignItems: 'center', touchAction: 'manipulation',
      }}
    >
      <span style={{
        height, minWidth: 44, padding: '0 12px', borderRadius: radius, boxSizing: 'border-box',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: on ? C.chalk : 'transparent', border: `1px solid ${chalkA(0.3)}`,
        ...T.label, color: on ? C.ink : C.chalk,
      }}>
        {label}
      </span>
    </button>
  )
}

// ── Create room ──────────────────────────────────────────────────────────────

function CreateView({ flavor, name, setName, nameErr, busy, onBack, onCreate }: {
  flavor: GameFlavor; name: string; setName: (v: string) => void; nameErr: string | null
  busy: boolean; onBack: () => void; onCreate: () => void
}) {
  return (
    <HubFrame
      header={<BackHeader onBack={onBack} />}
      tray={<PrimaryButton label={busy ? 'Creating room…' : 'Create room'} onClick={onCreate} disabled={busy} />}
    >
      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <CardBack width={92} height={129} radius={6} style={{ flex: 'none', boxShadow: `0 2px 0 ${inkA(0.35)}` }} />
        <div style={{ minWidth: 0 }}>
          <h1 style={{ ...T.title, fontSize: 30, lineHeight: '34px', color: C.chalk, margin: 0 }}>{flavor.name}</h1>
          <div style={{ ...T.small, color: C.chalk, marginTop: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
            <Icon name="person" size={16} color={C.smoke} />{flavor.players} players
          </div>
        </div>
      </div>
      <p style={{ ...T.body, color: C.chalk, margin: '20px 0 0' }}>{flavor.blurb}</p>
      <div style={{ marginTop: 28 }}>
        <Field
          label="Your name" value={name} onChange={setName} placeholder="Your name" maxLength={20}
          helper="Everyone will see this." error={nameErr} autoComplete="nickname"
          onKeyDown={e => { if (e.key === 'Enter') onCreate() }}
        />
      </div>
    </HubFrame>
  )
}

// ── Main component ───────────────────────────────────────────────────────────

export function HomeScreen({ game }: { game: GameHook }) {
  const [pokerOpen, setPokerOpen] = useState(false)
  const [view, setView]           = useState<View>('home')
  const [picked, setPicked]       = useState<GameFlavor>(GAMES[0])
  const [storedName]              = useState(getStoredName)
  const [name, setName]           = useState(storedName)
  const [homeCode, setHomeCode]   = useState('')
  const [homeCodeErr, setHomeCodeErr] = useState<string | null>(null)
  const [checkingCode, setCheckingCode] = useState(false)
  const latestHomeCode            = useRef('')
  const [joinCode, setJoinCode]   = useState('')
  const [soloGame, setSoloGame]   = useState<(typeof SOLO_GAMES)[number]['id']>('botc')
  const [soloCount, setSoloCount] = useState(5)
  const [busy, setBusy]           = useState(false)
  const [nameErr, setNameErr]     = useState<string | null>(null)
  const [codeErr, setCodeErr]     = useState<string | null>(null)

  // Errors from useGame (join failures, create failures) arrive on game.error.
  const rawErr = game.error
  const serverNameErr = rawErr && isNameError(rawErr) ? joinErrorCopy(rawErr, joinCode) : null
  const serverCodeErr = rawErr && !isNameError(rawErr) ? joinErrorCopy(rawErr, joinCode) : null

  function clearErrors() {
    setNameErr(null); setCodeErr(null)
    if (game.error) game.setError(null)
  }

  function go(v: View) { clearErrors(); setBusy(false); setView(v) }

  // Home checks the room exists as soon as the 6th character is typed, so a wrong code is
  // caught right there instead of after filling in a name. A lookup failure (e.g. offline)
  // falls through to Join room, where joinGame reports the real problem.
  async function checkHomeCode(code: string) {
    latestHomeCode.current = code
    setHomeCodeErr(null)
    setCheckingCode(true)
    let exists = true
    try { exists = await roomExists(code) } catch { /* let joinGame handle it */ }
    if (latestHomeCode.current !== code) return // the code was edited while we were checking
    setCheckingCode(false)
    if (exists) { setJoinCode(code); go('join') }
    else setHomeCodeErr(joinErrorCopy('Game not found', code))
  }

  function pick(flavor: GameFlavor) { setPicked(flavor); go('create') }

  function checkName(): string | null {
    if (!name.trim()) { setNameErr('Enter your name so everyone knows who you are.'); return null }
    const clean = sanitizeName(name)
    if (!clean) { setNameErr(NAME_RULE); return null }
    return clean
  }

  async function handleCreate() {
    clearErrors()
    const clean = checkName()
    if (!clean) return
    setBusy(true)
    storeName(clean)
    const { gameType, script } = launchFor(picked)
    try {
      if (gameType === 'fakeArtist') await game.createFAGame(clean)
      else if (gameType === 'skull') await game.createSkullGame(clean)
      else if (gameType === 'whatOnEarth') await game.createWOEGame(clean)
      else if (gameType === 'spyfall') await game.createSpyfallGame(clean)
      else if (gameType === 'twoRooms') await game.createTRBGame(clean)
      else await game.createGame(clean, script)
    } catch (e) {
      setNameErr((e as Error).message)
      setBusy(false)
    }
  }

  async function handleJoin() {
    clearErrors()
    if (joinCode.length < 6) { setCodeErr(CODE_INCOMPLETE); return }
    const clean = checkName()
    if (!clean) return
    setBusy(true)
    storeName(clean)
    try {
      const ok = await game.joinGame(joinCode, clean)
      if (!ok) setBusy(false)
    } catch (e) {
      setCodeErr((e as Error).message)
      setBusy(false)
    }
  }

  async function handleSolo() {
    clearErrors()
    setBusy(true)
    try {
      if (soloGame === 'whatOnEarth') await game.createWOESoloGame(soloCount)
      else if (soloGame === 'spyfall') await game.createSpyfallSoloGame(soloCount)
      else if (soloGame === 'twoRooms') await game.createTRBSoloGame(soloCount)
      else await game.createSoloGame(soloCount)
    } catch (e) {
      setCodeErr((e as Error).message)
      setBusy(false)
    }
  }

  if (pokerOpen) return <PokerScreen onBack={() => setPokerOpen(false)} /> // hidden for now

  // ── Create room (takes the chosen game's lamp) ────────────────────────────────
  if (view === 'create') {
    return (
      <GameThemeProvider flavor={picked}>
        <CreateView
          flavor={picked} name={name}
          setName={v => { setName(v); if (nameErr) setNameErr(null) }}
          nameErr={nameErr ?? serverNameErr ?? serverCodeErr}
          busy={busy} onBack={() => go('home')} onCreate={handleCreate}
        />
      </GameThemeProvider>
    )
  }

  // ── Join room (reached by typing a full code on Home) ─────────────────────────
  if (view === 'join') {
    const codeMessage = codeErr ?? serverCodeErr
    return (
      <HubFrame
        header={<BackHeader onBack={() => go('home')} />}
        tray={<PrimaryButton label={busy ? 'Joining…' : 'Join room'} onClick={handleJoin} disabled={busy} />}
      >
        <h1 style={{ ...T.title, color: C.chalk, margin: 0 }}>Join room</h1>
        <div style={{ marginTop: 22 }}>
          <div style={{ ...T.label, color: C.chalk, marginBottom: 8 }}>Room code</div>
          <CodeEntry
            value={joinCode}
            onChange={v => { setJoinCode(v); if (codeErr || serverCodeErr) clearErrors() }}
            error={!!codeMessage}
          />
          {codeMessage && <CodeError message={codeMessage} />}
        </div>
        <div style={{ marginTop: 24 }}>
          <Field
            label="Your name" value={name} placeholder="Your name" maxLength={20} autoFocus={!name}
            onChange={v => { setName(v); if (nameErr || serverNameErr) clearErrors() }}
            helper={storedName && name === storedName ? 'Saved from last time.' : undefined}
            error={nameErr ?? serverNameErr} autoComplete="nickname"
            onKeyDown={e => { if (e.key === 'Enter') handleJoin() }}
          />
        </div>
      </HubFrame>
    )
  }

  // ── More games (menu list with a player-count filter) ─────────────────────────
  if (view === 'moreGames') {
    return <MoreGamesView onBack={() => go('home')} onPick={pick} />
  }

  // ── Development tools (solo test mode + issues + build) ───────────────────────
  if (view === 'devtools') {
    const solo = SOLO_GAMES.find(g => g.id === soloGame)!
    return (
      <HubFrame header={<BackHeader onBack={() => go('home')} title="Development tools" />}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 4 }}>
          <div>
            <h2 style={{ ...T.lead, color: C.chalk, margin: 0 }}>Solo test mode</h2>
            <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>Play every seat yourself. A strip at the top switches between players.</p>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SOLO_GAMES.map(g => (
              <Chip key={g.id} label={getGame(g.id)!.shortName} on={soloGame === g.id}
                onClick={() => { setSoloGame(g.id); setSoloCount(g.min) }} />
            ))}
          </div>
          <Stepper label="Players" value={soloCount} onChange={setSoloCount} min={solo.min} max={solo.max} />
          {codeErr && <CodeError message={codeErr} />}
          <SecondaryButton icon="flask" label={busy ? 'Starting…' : 'Start solo test'} onClick={handleSolo} disabled={busy} />
          <div style={{ height: 1, background: chalkA(0.1), flex: 'none' }} />
          <IssuesPanel />
          <div style={{ ...T.tally, fontSize: 12, lineHeight: '16px', fontWeight: 400, color: chalkA(0.4) }}>
            Build {__BUILD_HASH__}, {__BUILD_DATE__}
          </div>
        </div>
      </HubFrame>
    )
  }

  // ── Home ─────────────────────────────────────────────────────────────────────
  return (
    <HubFrame
      header={
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 52, padding: '4px 6px 0 16px', flex: 'none' }}>
          <Icon name="logo" size={28} color={C.chalk} />
          <h1 style={{ ...T.title, fontSize: 30, lineHeight: '34px', color: C.chalk, flex: 1, margin: 0 }}>Party Games</h1>
        </div>
      }
    >
      {rawErr && (
        <div style={{ marginTop: 12 }}>
          <ErrorState title="Something went wrong" next={rawErr} actionLabel="Dismiss" onAction={() => game.setError(null)} />
        </div>
      )}

      <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <h2 style={{ ...T.lead, color: C.chalk, margin: 0 }}>Got a room code?</h2>
        <p style={{ ...T.small, color: C.smoke, margin: '2px 0 12px' }}>Your host can read it out.</p>
        <CodeEntry
          value={homeCode}
          onChange={v => { setHomeCode(v); setHomeCodeErr(null); setCheckingCode(false); latestHomeCode.current = v }}
          onComplete={checkHomeCode}
          error={!!homeCodeErr}
        />
        {checkingCode && <p role="status" style={{ ...T.small, color: C.smoke, margin: '10px 0 0' }}>Checking the code…</p>}
        {homeCodeErr && <div style={{ width: '100%', textAlign: 'left' }}><CodeError message={homeCodeErr} /></div>}
      </div>

      <h2 style={{ ...T.lead, color: C.chalk, margin: '20px 0 10px' }}>Host a game</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {MAIN_GAMES.map(g => <Spine key={g.id} flavor={g} onClick={() => pick(g)} />)}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 14 }}>
        <NavSpine icon="roles" label="More games" detail={`${MORE_GAMES.length} games`} onClick={() => go('moreGames')} />
        <NavSpine icon="bug" label="Development tools" onClick={() => go('devtools')} />
      </div>
    </HubFrame>
  )
}

// ── More games ───────────────────────────────────────────────────────────────

const FILTERS: (number | '10+' | 'any')[] = ['any', 3, 4, 5, 6, 8, '10+']

function MoreGamesView({ onBack, onPick }: { onBack: () => void; onPick: (g: GameFlavor) => void }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('any')
  const list = MORE_GAMES.filter(g => filter === 'any' || fitsPlayers(g.players, filter))
  return (
    <HubFrame header={<BackHeader onBack={onBack} title="More games" />}>
      <div style={{ paddingTop: 4 }}>
        <div id="more-filter" style={{ ...T.label, color: C.smoke, marginBottom: 4 }}>How many of you?</div>
        <div role="group" aria-labelledby="more-filter" style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none' }}>
          {FILTERS.map(f => (
            <Chip key={String(f)} label={f === 'any' ? 'Any' : String(f)} on={filter === f} onClick={() => setFilter(f)} height={36} radius={18} />
          ))}
        </div>
      </div>
      <div style={{ paddingTop: 6 }}>
        {list.map(g => (
          <button
            key={g.id}
            type="button"
            className="pg-focus"
            onClick={() => onPick(g)}
            style={{
              width: '100%', display: 'flex', gap: 14, alignItems: 'flex-start', padding: '14px 0', textAlign: 'left',
              background: 'transparent', borderBottom: `1px solid ${chalkA(0.08)}`, touchAction: 'manipulation',
            }}
          >
            <span style={{
              width: 44, height: 44, borderRadius: '50%', background: g.lamp.table, flex: 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: `1.5px solid ${hexA(g.lamp.accent, 0.5)}`, boxSizing: 'border-box', color: g.lamp.accent,
            }}>
              <Icon name={g.emblem} size={22} />
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ ...T.heading, fontSize: 21, lineHeight: '25px', color: C.chalk, display: 'block' }}>{g.name}</span>
              <span style={{ ...T.small, color: C.smoke, marginTop: 3, display: 'block' }}>{g.blurb}</span>
              <span style={{ ...T.small, color: C.chalk, marginTop: 4, display: 'block' }}>{g.players} players</span>
            </span>
            <span style={{ alignSelf: 'center', color: C.smoke }}><Icon name="chevron" size={20} /></span>
          </button>
        ))}
        {list.length === 0 && (
          <p style={{ ...T.small, color: C.smoke, padding: '14px 0', margin: 0 }}>No games here fit that many players. Try another number.</p>
        )}
      </div>
    </HubFrame>
  )
}
