import { Suspense, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import { storeName, sanitizeName, getStoredName } from '../utils/roomCode'
import { roomExists } from '../utils/roomLookup'
import { setSimulated, simulated, viewH, viewW, IPHONE_14 } from '../design/simulate'
import type { SeatChoice } from '../hooks/useGame'
import { IssuesPanel, OwnerUnlock } from '../components/IssuesPanel'
import { useApproveKey } from '../hooks/useIssues'
import { PokerScreen } from './PokerScreen'
import type { BotcScript } from '../types/game'
import { C, T, chalkA, inkA, typeFor, TABLETOP, BONE_EDGE, homeLight } from '../design/tokens'
import { GAMES, getGame } from '../design/games'
import type { GameFlavor } from '../design/games'
import { GameThemeProvider, useGameTheme } from '../design/theme'
import { Icon } from '../design/icons'
import { NAME_RULE, CODE_INCOMPLETE, joinErrorCopy, fitsPlayers } from '../design/copy'
import { ENTRANCE, TICKET_PART, codeBoxWidth, isCompact } from '../design/tabletop'
import { getAppHeight, onAppHeight } from '../design/appHeight'
import {
  Screen, IconButton, PrimaryButton, SecondaryButton, ActionTray, Field, CodeEntry, Stepper, ErrorState,
  TabletopScene, PlaceCard, HangingLamp, PrintedCardBack, Sheet,
} from '../design/components'
import { MoreGamesTiles } from '../design/moreArt/MoreGamesTiles'
import { TendCreate } from '../lazyScreens'
import { StatsView } from '../components/botc/Stats'
import { ProfileSheet } from '../components/profile/ProfileSheet'
import { WhatsNewSheet } from '../components/whatsNew/WhatsNewSheet'
import { useWhatsNew } from '../hooks/useWhatsNew'
import { useOnlineCount } from '../hooks/usePresence'
import { useOpenRooms } from '../hooks/openRoomsStore'
import { seatsText } from '../utils/openRooms'
import type { ListedRoom } from '../utils/openRooms'
import { OpenRoomsLink, OpenRoomsView, flavorOf, scriptOf } from '../components/openRooms/Rooms'
import { checkWatchable } from '../hooks/spectateStore'
import type { WatchCheck } from '../hooks/spectateStore'
import { clearHomeView, peekHomeView } from './homeView'
import { homeCue, useHomeSound } from '../components/home/homeSound'
import { codeKeyPitch } from '../audio/derive/homeCues'
import type { HomeCue } from '../audio/derive/homeCues'

type GameHook = ReturnType<typeof useGame>
type GameType = 'botc' | 'fakeArtist' | 'skull' | 'whatOnEarth' | 'spyfall' | 'twoRooms' | 'harmonies' | 'duel' | 'dc' | 'lotr' | 'wingspan' | 'tend' | 'heat' | 'lastLight' | 'crucible'
/** ?watch= on a room whose host turned watching off */
const WATCH_OFF = 'The host has turned watching off for that room.'

type View = 'home' | 'create' | 'join' | 'devtools' | 'moreGames' | 'openRooms'

/** Prey is a Clocktower script, not its own game type. */
function launchFor(flavor: GameFlavor): { gameType: GameType; script?: BotcScript; extra?: Record<string, unknown> } {
  if (flavor.id === 'prey') return { gameType: 'botc', script: 'prey' }
  // Lantern Ages is a mode of the DC game (docs/games/wol-ages.md)
  if (flavor.id === 'wolAges') return { gameType: 'dc', extra: AGES_ROOM }
  return { gameType: flavor.id as GameType }
}

/** A DC room that starts as Lantern Ages: War of Light, the commander draft, the mode */
const AGES_ROOM = { wol: true, draft: true, wlAges: true }

// Solo test mode supports these eight (Fake Artist and Skull have no solo entry point).
const SOLO_GAMES: { id: 'botc' | 'whatOnEarth' | 'spyfall' | 'twoRooms' | 'harmonies' | 'duel' | 'dc' | 'wolAges' | 'lotr' | 'wingspan' | 'tend' | 'heat' | 'lastLight' | 'crucible'; min: number; max: number }[] = [
  { id: 'botc', min: 5, max: 15 },
  { id: 'whatOnEarth', min: 4, max: 10 },
  { id: 'spyfall', min: 3, max: 10 },
  { id: 'twoRooms', min: 6, max: 16 },
  { id: 'harmonies', min: 1, max: 6 },
  { id: 'duel', min: 2, max: 2 },
  { id: 'dc', min: 2, max: 5 },
  { id: 'lotr', min: 2, max: 2 },
  { id: 'wingspan', min: 2, max: 5 },
  { id: 'tend', min: 1, max: 6 },
  { id: 'heat', min: 1, max: 6 },
  { id: 'lastLight', min: 1, max: 4 },
  { id: 'crucible', min: 2, max: 5 },
  { id: 'wolAges', min: 2, max: 5 },
]

// a game set aside (hidden) is on neither shelf, nor in solo test mode
const MAIN_GAMES = GAMES.filter(g => g.shelf === 'main' && !g.hidden)
const MORE_GAMES = GAMES.filter(g => g.shelf === 'more' && !g.hidden)
/** Home's table row: the 'more' games not marked moreOnly (Prey is on the All games screen only). */
const HOME_EXTRAS = MORE_GAMES.filter(g => !g.moreOnly)
/** All games: every playable game, the five on Home's stack first (Home's order), then the rest (catalogue order). */
const ALL_GAMES = [...MAIN_GAMES, ...MORE_GAMES]

// Name-related join errors go under the name field; the rest go under the code.
function isNameError(raw: string) {
  const r = raw.toLowerCase()
  return r.includes('already taken') || r.includes('same as the room code') || r.includes('can only contain') || r.includes('cannot be empty')
}

// ── Pieces ───────────────────────────────────────────────────────────────────

function BackHeader({ onBack, title }: { onBack: () => void; title?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', height: 52, padding: '0 8px 0 4px', flex: 'none' }}>
      <IconButton icon="back" label="Back" onClick={onBack} />
      {title && <h1 style={{ ...T.heading, color: C.chalk, margin: 0 }}>{title}</h1>}
    </div>
  )
}

/** Hub screen frame: header, scrolling body, optional action tray.
 *  `background`: HV4 hub views (Join) sit on the wall; Clocktower's Create is transparent over the lobby sky. */
function HubFrame({ header, children, tray, background }: { header: ReactNode; children: ReactNode; tray?: ReactNode; background?: string }) {
  return (
    <Screen fixedHeight style={background ? { background, zIndex: 1 } : undefined}>
      {header}
      <div style={{
        flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column',
        padding: '0 16px', paddingBottom: tray ? 16 : 'calc(16px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))',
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

function Chip({ label, on, onClick, height = 40, radius = 10, minWidth = 44, padX = 12, offBg = 'transparent' }: {
  label: string; on: boolean; onClick: () => void; height?: number; radius?: number; minWidth?: number; padX?: number
  /** More games (HV4): the wall, so the lamp's cord passes behind the pills */
  offBg?: string
}) {
  return (
    <button
      type="button"
      className="pg-focus"
      aria-pressed={on}
      onClick={onClick}
      style={{
        height: 44, minWidth: 44, justifyContent: 'center', padding: 0, background: 'transparent', flex: 'none', display: 'flex', alignItems: 'center', touchAction: 'manipulation',
      }}
    >
      <span style={{
        height, minWidth, padding: `0 ${padX}px`, borderRadius: radius, boxSizing: 'border-box',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: on ? C.chalk : offBg, border: `1px solid ${chalkA(0.3)}`,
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
  // HV4: the chosen game's box (hero tier) instead of the 92 × 129 printed card. The view wears the picked
  // game's lamp; Clocktower wears CV3 (lobby sky, Cinzel name, box front = lamp.table so it reads on the sky).
  const { lamp } = useGameTheme()
  const title = typeFor(lamp).title
  const ct = flavor.id === 'botc'
  // A coming-soon box (games.ts comingSoon) shows its card and blurb, but makes no room
  const soon = !!flavor.comingSoon
  return (
    <HubFrame
      header={<BackHeader onBack={onBack} />}
      tray={soon
        ? <PrimaryButton label="Coming soon" onClick={() => {}} disabled />
        : <PrimaryButton label={busy ? 'Creating room…' : 'Create room'} onClick={onCreate} disabled={busy} />}
      background={ct ? 'transparent' : undefined}
    >
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 4 }}>
        {/* The game's printed card (A's Create room), not a box: at this size a box is too squat to read */}
        <PrintedCardBack id={flavor.cardBack} lamp={flavor.lamp} width={92} height={129}
          style={{ display: 'block', flex: 'none', borderRadius: 10, boxShadow: `0 2px 0 ${BONE_EDGE}, 0 2px 0 ${inkA(0.35)}` }} />
        <div style={{ minWidth: 0 }}>
          <h1 style={{ ...title, fontSize: 30, lineHeight: '34px', color: C.chalk, margin: 0 }}>{flavor.name}</h1>
          <div style={{ ...T.small, color: C.chalk, marginTop: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
            <Icon name="person" size={16} color={C.smoke} />{flavor.players} players
          </div>
        </div>
      </div>
      <p style={{ ...T.body, color: C.chalk, margin: '20px 0 0' }}>{flavor.blurb}</p>
      {soon && <p style={{ ...T.small, color: C.smoke, margin: '12px 0 0' }}>This game is being built. It can’t be played yet.</p>}
      {!soon && <div style={{ marginTop: 28 }}>
        <Field
          label="Your name" value={name} onChange={setName} placeholder="Your name" maxLength={20}
          helper="Everyone will see this." error={nameErr} autoComplete="nickname"
          onKeyDown={e => { if (e.key === 'Enter') onCreate() }}
        />
      </div>}
    </HubFrame>
  )
}

// ── Main component ───────────────────────────────────────────────────────────

export function HomeScreen({ game, onWatch }: { game: GameHook; onWatch: (code: string) => void }) {
  const [pokerOpen, setPokerOpen] = useState(false)
  const [view, setView]           = useState<View>(() => peekHomeView() ?? 'home')
  useEffect(() => { clearHomeView() }, [])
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
  const [showStats, setShowStats] = useState(false)
  // Development tools: the tutorials and Report an issue for everyone, the rest only on a phone with the approval password
  const owner = useApproveKey()
  const openRooms = useOpenRooms()
  // Join reached from an open room's ticket: the room is named on the place card and its code arrives filled
  const [joinFrom, setJoinFrom]   = useState<ListedRoom | null>(null)
  // Open rooms' "Enter a room code": Home with the first code box focused
  const [focusCode, setFocusCode] = useState(false)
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

  // Each move between Home's views has its sound (packs/home.ts): Back to the table, a box or banner lifted, the shelf
  // opened, the rooms board. `sound` overrides it (a found code opens Join with its own chord), null keeps it quiet.
  function go(v: View, sound?: HomeCue | null) {
    const s = sound !== undefined ? sound
      : v === 'home' ? 'back'
      : v === 'create' ? (view === 'moreGames' ? 'bannerPick' : 'boxPick')
      : v === 'moreGames' ? 'seeAll'
      : v === 'openRooms' ? 'roomsOpen'
      : v === 'join' ? 'ticketPick'
      : null
    if (s) homeCue(s)
    clearErrors(); setBusy(false); setView(v)
  }

  // The room's sound: the lamplight bed under every view but Tend's own create screen, and the taps.
  useHomeSound(!(view === 'create' && picked.id === 'tend'))
  // A mistake said kindly (a name left empty, a full room, a failed join): once each time one appears.
  const anyErr = !!(nameErr || codeErr || rawErr)
  const hadErr = useRef(anyErr)
  useEffect(() => { if (anyErr && !hadErr.current) homeCue('error'); hadErr.current = anyErr }, [anyErr])
  // "You were in room…": the celesta's doorbell when the offer appears
  const hasRejoin = !!game.rejoinOffer
  const hadRejoin = useRef(hasRejoin)
  useEffect(() => { if (hasRejoin && !hadRejoin.current) homeCue('rejoinOffer'); hadRejoin.current = hasRejoin }, [hasRejoin])
  // Open rooms: a ticket sliding on as a room opens, a soft note as one goes (only while the board is up, never on arrival)
  const roomCodes = openRooms.map(r => r.code).join(',')
  const seenRooms = useRef<string[] | null>(null)
  useEffect(() => {
    if (view !== 'openRooms') { seenRooms.current = null; return }
    const now = roomCodes ? roomCodes.split(',') : []
    const was = seenRooms.current
    seenRooms.current = now
    if (!was) return
    if (now.some(c => !was.includes(c))) homeCue('roomAppear')
    else if (was.some(c => !now.includes(c))) homeCue('roomGone')
  }, [view, roomCodes])

  function watch(code: string) { homeCue('watch'); onWatch(code) }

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
    if (exists) { setJoinCode(code); setJoinFrom(null); go('join', 'codeFound') }
    else { homeCue('codeMissing'); setHomeCodeErr(joinErrorCopy('Game not found', code)) }
  }

  // A shared link (?join=K7QM2X) opens straight to the join step for that room; the param is used once and removed.
  // ?watch=K7QM2X goes straight to watching a started game (a room still in its lobby opens the join step instead).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const key = params.has('watch') ? 'watch' : 'join'
    const code = (params.get(key) ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (!params.has(key)) return
    params.delete('join'); params.delete('watch')
    const rest = params.toString()
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`)
    if (code.length !== 6) return
    if (key === 'watch') {
      void checkWatchable(code).then(can => {
        if (can === 'ok') onWatch(code)
        else if (can === 'off') { setHomeCode(code); setHomeCodeErr(WATCH_OFF) }
        else void checkHomeCode(code)
      })
      return
    }
    void checkHomeCode(code)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Join: a started game can be watched (unless its host turned that off). Read from the room's phase and switch alone.
  const [watchable, setWatchable] = useState<WatchCheck | null>(null)
  useEffect(() => {
    setWatchable(null)
    if (view !== 'join' || joinCode.length !== 6) return
    let live = true
    void checkWatchable(joinCode).then(can => { if (live) setWatchable(can) })
    return () => { live = false }
  }, [view, joinCode])

  // The code boxes climb F major pentatonic, one step a character; a deleted one knocks
  function codeSound(was: string, now: string) {
    if (now.length > was.length) homeCue('codeKey', { pitch: codeKeyPitch(now.length - 1) })
    else if (now.length < was.length) homeCue('codeDelete')
  }

  // a box on Home's table plays its lift at the touch (data-sfx), a banner on All games here
  function pick(flavor: GameFlavor) { setPicked(flavor); go('create', view === 'moreGames' ? 'bannerPick' : null) }

  function checkName(): string | null {
    if (!name.trim()) { setNameErr('Enter your name so everyone knows who you are.'); return null }
    const clean = sanitizeName(name)
    if (!clean) { setNameErr(NAME_RULE); return null }
    return clean
  }

  async function handleCreate() {
    if (picked.comingSoon) return   // its id isn't a game type: the fallback below would make a Clocktower room
    clearErrors()
    const clean = checkName()
    if (!clean) return
    setBusy(true)
    storeName(clean)
    const { gameType, script, extra } = launchFor(picked)
    try {
      if (gameType === 'fakeArtist') await game.createFAGame(clean)
      else if (gameType === 'skull') await game.createSkullGame(clean)
      else if (gameType === 'whatOnEarth') await game.createWOEGame(clean)
      else if (gameType === 'spyfall') await game.createSpyfallGame(clean)
      else if (gameType === 'twoRooms') await game.createTRBGame(clean)
      else if (gameType === 'harmonies') await game.createHarmoniesGame(clean)
      else if (gameType === 'duel') await game.createDuelGame(clean)
      else if (gameType === 'dc') await game.createDcGame(clean, extra)
      else if (gameType === 'lotr') await game.createLotrGame(clean)
      else if (gameType === 'wingspan') await game.createWingspanGame(clean)
      else if (gameType === 'tend') await game.createTendGame(clean)
      else if (gameType === 'heat') await game.createHeatGame(clean)
      else if (gameType === 'lastLight') await game.createLastLightGame(clean)
      else if (gameType === 'crucible') await game.createCrucibleGame(clean)
      else await game.createGame(clean, script)
      homeCue('created')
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
      const ok = await game.joinGame(joinCode, clean, !!joinFrom && joinFrom.code === joinCode)
      if (ok) homeCue('joined')
      else setBusy(false)
    } catch (e) {
      setCodeErr((e as Error).message)
      setBusy(false)
    }
  }

  // Back into the room this phone was last in, in the same seat (joinGame finds the remembered seat).
  async function handleRejoin() {
    const offer = game.rejoinOffer
    if (!offer) return
    clearErrors()
    setBusy(true)
    const ok = await game.joinGame(offer.code, offer.name)
    if (ok) homeCue('joined')
    else { setBusy(false); game.dismissRejoinOffer() }
  }

  async function handleSolo() {
    clearErrors()
    setBusy(true)
    try {
      if (soloGame === 'whatOnEarth') await game.createWOESoloGame(soloCount)
      else if (soloGame === 'spyfall') await game.createSpyfallSoloGame(soloCount)
      else if (soloGame === 'twoRooms') await game.createTRBSoloGame(soloCount)
      else if (soloGame === 'harmonies') await game.createHarmoniesSoloGame(soloCount)
      else if (soloGame === 'duel') await game.createDuelSoloGame()
      else if (soloGame === 'dc') await game.createDcSoloGame(soloCount)
      else if (soloGame === 'lotr') await game.createLotrSoloGame()
      else if (soloGame === 'wingspan') await game.createWingspanSoloGame(soloCount)
      else if (soloGame === 'tend') await game.createTendSoloGame(soloCount)
      else if (soloGame === 'heat') await game.createHeatSoloGame(soloCount)
      else if (soloGame === 'lastLight') await game.createLastLightSoloGame(soloCount)
      else if (soloGame === 'crucible') await game.createCrucibleSoloGame(soloCount)
      else if (soloGame === 'wolAges') await game.createDcSoloGame(soloCount, AGES_ROOM)
      else await game.createSoloGame(soloCount)
      homeCue('created')
    } catch (e) {
      setCodeErr((e as Error).message)
      setBusy(false)
    }
  }

  if (pokerOpen) return <PokerScreen onBack={() => setPokerOpen(false)} /> // hidden for now

  // ── Create room (takes the chosen game's lamp) ────────────────────────────────
  // Tend has its own world (decision 380): the valley's create screen. Joining is Home's code boxes or Open rooms.
  if (view === 'create' && picked.id === 'tend') {
    return (
      <Suspense fallback={null}><TendCreate
        name={name} setName={(v: string) => { setName(v); if (nameErr) setNameErr(null) }}
        nameErr={nameErr ?? serverNameErr ?? serverCodeErr}
        busy={busy} onBack={() => go('home')} onCreate={handleCreate}
      /></Suspense>
    )
  }
  if (view === 'create') {
    return (
      <GameThemeProvider flavor={picked} skyPhase={picked.id === 'botc' ? 'lobby' : undefined}>
        <CreateView
          flavor={picked} name={name}
          setName={v => { setName(v); if (nameErr) setNameErr(null) }}
          nameErr={nameErr ?? serverNameErr ?? serverCodeErr}
          busy={busy} onBack={() => go('home')} onCreate={handleCreate}
        />
      </GameThemeProvider>
    )
  }

  // ── Join room (reached by typing a full code on Home, or from an open room's ticket) ─────────
  if (view === 'join') {
    const codeMessage = codeErr ?? serverCodeErr
    const from = joinFrom && joinFrom.code === joinCode ? joinFrom : null
    const fromFlavor = from ? flavorOf(from) : undefined
    return (
      <HubFrame
        header={<div style={{ position: 'relative' }}><HangingLamp y={30} style={{ right: 14 }} /><BackHeader onBack={() => go('home')} /></div>}
        tray={watchable === 'ok' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ ...T.small, color: C.smoke, textAlign: 'center' }}>This game has started. Watch it, or join to take your seat back.</div>
            <PrimaryButton label="Watch the game" icon="eye" onClick={() => watch(joinCode)} disabled={busy} />
            <SecondaryButton label={busy ? 'Joining…' : 'Join room'} onClick={handleJoin} disabled={busy} />
          </div>
        ) : <PrimaryButton label={busy ? 'Joining…' : 'Join room'} onClick={handleJoin} disabled={busy} />}
        background={TABLETOP.wall}
      >
        <h1 style={{ ...T.title, color: C.chalk, margin: '5px 0 0', position: 'relative' }}>Join room</h1>
        <PlaceCard style={{ marginTop: 16, marginLeft: -4, marginRight: -4, width: 'auto' }}>
          <div style={{ padding: `12px ${TICKET_PART.padX}px` }}>
            {from
              ? <h2 style={{ ...T.heading, color: C.chalk, margin: '0 0 10px' }}>{from.host}’s room</h2>
              : <div style={{ ...T.label, color: C.chalk, marginBottom: 8 }}>Room code</div>}
            <CodeEntry
              value={joinCode}
              onChange={v => { codeSound(joinCode, v); setJoinCode(v); if (codeErr || serverCodeErr) clearErrors() }}
              error={!!codeMessage} cascade={!!from}
            />
            {from && !codeMessage && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, ...T.small, color: C.smoke }}>
                {fromFlavor && <Icon name={fromFlavor.emblem} size={16} color={fromFlavor.lamp.accent} style={{ flex: 'none' }} />}
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {[fromFlavor?.shortName ?? from.game, scriptOf(from), seatsText(from.players, from.max)].filter(Boolean).join(' · ')}
                </span>
              </div>
            )}
            {codeMessage && <CodeError message={codeMessage} />}
          </div>
        </PlaceCard>
        <div style={{ marginTop: 24 }}>
          <Field
            label="Your name" value={name} placeholder="Your name" maxLength={20} autoFocus={!name}
            onChange={v => { setName(v); if (nameErr || serverNameErr) clearErrors() }}
            helper={storedName && name === storedName ? 'Saved from last time.' : undefined}
            error={nameErr ?? serverNameErr} autoComplete="nickname"
            onKeyDown={e => { if (e.key === 'Enter') handleJoin() }}
          />
        </div>
        {game.seatChoice && (
          <SeatPicker
            choice={game.seatChoice} busy={busy} onClose={game.dismissSeatChoice}
            onClaim={async id => { setBusy(true); if (!await game.claimSeat(game.seatChoice!.code, id)) setBusy(false) }}
            onJoinLate={async () => { setBusy(true); if (!await game.joinLate(game.seatChoice!.code, game.seatChoice!.name)) setBusy(false) }}
          />
        )}
      </HubFrame>
    )
  }

  // ── Open rooms: lobbies their hosts listed (components/openRooms) ──────────────
  if (view === 'openRooms') {
    return (
      <OpenRoomsView rooms={openRooms} width={Math.min(viewW(), 480)} onBack={() => go('home')}
        onPick={r => { setJoinCode(r.code); setJoinFrom(r); go('join') }}
        onWatch={r => watch(r.code)}
        onEnterCode={() => { setFocusCode(true); go('home', 'tap') }} />
    )
  }

  // ── All games (view 'moreGames': every game as a banner, with a player-count filter) ──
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
            <h2 style={{ ...T.lead, color: C.chalk, margin: 0 }}>Tutorials</h2>
            <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>Learn a game on its real screens, against a pretend opponent. Nothing is saved to a room.</p>
          </div>
          <SecondaryButton icon="book" label="Open the tutorials" onClick={() => { window.location.hash = '#/tutorials' }} />
          <div style={{ height: 1, background: chalkA(0.1), flex: 'none' }} />
          <IssuesPanel />
          <div style={{ height: 1, background: chalkA(0.1), flex: 'none' }} />
          {owner.has && (
            <>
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
              <div>
                <h2 style={{ ...T.lead, color: C.chalk, margin: 0 }}>Phone sizes</h2>
                <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>The app on several phones side by side, notch and all. Best on a computer.</p>
              </div>
              <SecondaryButton label="Open phone sizes" onClick={() => { window.location.hash = '#/devices' }} />
              <div>
                <h2 style={{ ...T.lead, color: C.chalk, margin: 0 }}>Motion labs</h2>
                <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>Pick a game, then watch its moves on a pretend table. Nothing is saved.</p>
              </div>
              <SecondaryButton label="Open the motion labs" onClick={() => { window.location.hash = '#/labs' }} />
              <div>
                <h2 style={{ ...T.lead, color: C.chalk, margin: 0 }}>Changes lab</h2>
                <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>Pick a commit, see what it changed and try each thing. Nothing is saved.</p>
              </div>
              <SecondaryButton label="Open the changes lab" onClick={() => { window.location.hash = '#/changes' }} />
              <div>
                <h2 style={{ ...T.lead, color: C.chalk, margin: 0 }}>Sound lab</h2>
                <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>Every game's sounds as buttons, with the volumes. Judge them by ear.</p>
              </div>
              <SecondaryButton label="Open the sound lab" onClick={() => { window.location.hash = '#/sound-lab' }} />
              <div>
                <h2 style={{ ...T.lead, color: C.chalk, margin: 0 }}>Simulate {IPHONE_14.name} size</h2>
                <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>
                  {simulated()
                    ? `On: the app is running at ${IPHONE_14.w} × ${IPHONE_14.h} with an ${IPHONE_14.name}'s notch and home bar. It stays on until you turn it off.`
                    : `Run this phone at an ${IPHONE_14.name}'s size (${IPHONE_14.w} × ${IPHONE_14.h}), notch and home bar included, then play as normal. Stays on until you turn it off.`}
                </p>
              </div>
              <SecondaryButton label={simulated() ? `Turn off: back to this phone's size` : `Turn on: ${IPHONE_14.name} size`} onClick={() => setSimulated(!simulated())} />
              <div style={{ height: 1, background: chalkA(0.1), flex: 'none' }} />
              <div>
                <h2 style={{ ...T.lead, color: C.chalk, margin: 0 }}>Clocktower stats</h2>
                <p style={{ ...T.small, color: C.smoke, margin: '6px 0 0' }}>Win rates by team, character and player, from every finished game.</p>
              </div>
              <SecondaryButton label="Show the stats" onClick={() => setShowStats(true)} />
              {showStats && (
                <Sheet title="Clocktower stats" onClose={() => setShowStats(false)}>
                  <StatsView />
                </Sheet>
              )}
              <div style={{ height: 1, background: chalkA(0.1), flex: 'none' }} />
              <div style={{ ...T.tally, fontSize: 12, lineHeight: '16px', fontWeight: 400, color: chalkA(0.4) }}>
                Build {__BUILD_HASH__}, {__BUILD_DATE__}
              </div>
            </>
          )}
          <OwnerUnlock unlocked={owner.has} onUnlock={owner.unlock} onLock={owner.lock} />
        </div>
      </HubFrame>
    )
  }

  // ── Home (HV4: the tabletop scene) ───────────────────────────────────────
  return (
    <HomeView
      rawErr={rawErr} onDismissErr={() => game.setError(null)}
      rejoin={game.rejoinOffer} rejoining={busy} onRejoin={handleRejoin} onDismissRejoin={game.dismissRejoinOffer}
      homeCode={homeCode} homeCodeErr={homeCodeErr} checkingCode={checkingCode}
      onCode={v => { codeSound(homeCode, v); setHomeCode(v); setHomeCodeErr(null); setCheckingCode(false); latestHomeCode.current = v }}
      onCodeComplete={checkHomeCode}
      onPick={pick} onMore={() => go('moreGames')} onDevtools={() => go('devtools')}
      openRooms={openRooms} onOpenRooms={() => { setFocusCode(false); go('openRooms') }} focusCode={focusCode}
    />
  )
}

/** Safe-area insets in px: env(safe-area-inset-*) read through a hidden probe (the layout is absolute). */
function readInsets(): { top: number; bottom: number } {
  try {
    const el = document.createElement('div')
    el.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-top:var(--pg-safe-top, env(safe-area-inset-top, 0px));padding-bottom:var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'
    document.body.appendChild(el)
    const cs = getComputedStyle(el)
    const r = { top: parseFloat(cs.paddingTop) || 0, bottom: parseFloat(cs.paddingBottom) || 0 }
    el.remove()
    return r
  } catch { return { top: 0, bottom: 0 } }
}

/**
 * Viewport size and safe areas, kept current on resize (Home lays out to the screen, not to its content).
 * The height is the app's real height (getAppHeight, design/appHeight.ts), falling back to a box pinned to the top
 * and bottom edges. Home is pinned to the top and sized to that same height, so the scene reaches the bottom edge.
 * (A pinned box alone came up short too, at launch in an iPhone home-screen app.)
 * (Viewport units fall short on iPhone: a home-screen app with the see-through status bar leaves the area under
 * the status bar out of them, and in Safari the floating toolbar covers the page.)
 */
function useViewport() {
  const probe = useRef<HTMLDivElement | null>(null)
  const read = () => {
    const s = readInsets()
    const h = getAppHeight() || probe.current?.clientHeight || (simulated() ? viewH() : window.visualViewport?.height || window.innerHeight)
    return { w: Math.min(viewW(), 480), h: Math.round(h), safeTop: s.top, safeBottom: s.bottom }
  }
  const [vp, setVp] = useState(read)
  useEffect(() => {
    const on = () => setVp(v => { const n = read(); return n.w === v.w && n.h === v.h && n.safeTop === v.safeTop && n.safeBottom === v.safeBottom ? v : n })
    on()
    window.addEventListener('resize', on)
    window.visualViewport?.addEventListener('resize', on)
    const offApp = onAppHeight(on)
    const ro = typeof ResizeObserver !== 'undefined' && probe.current ? new ResizeObserver(on) : null
    if (ro && probe.current) ro.observe(probe.current)
    return () => {
      window.removeEventListener('resize', on)
      window.visualViewport?.removeEventListener('resize', on)
      offApp()
      ro?.disconnect()
    }
  }, [])
  // An invisible box pinned to the top and bottom edges: its height is the real screen height
  const Probe = probeEl(probe)
  return { ...vp, Probe }
}

/** Home and More games are pinned to the visible screen (see useViewport). */
const HOME_PIN = { position: 'fixed', top: 0, left: 0, right: 0, height: 'var(--pg-app-h, 100dvh)', minHeight: 0 } as const

function probeEl(ref: React.MutableRefObject<HTMLDivElement | null>) {
  return <div ref={ref} aria-hidden style={{ position: 'fixed', top: 0, bottom: 0, left: 0, width: 0, visibility: 'hidden', pointerEvents: 'none' }} />
}

// Once per session: 'pg-home-lit' (tabletop.ts ENTRANCE.storageKey). Renamed from HV3's 'pg-home-dealt' because it is
// a different animation: the stale key is removed and never read. A storage failure = already lit (no entrance).
const LIT_KEY = ENTRANCE.storageKey
function readLit(): boolean {
  try {
    sessionStorage.removeItem('pg-home-dealt')
    return sessionStorage.getItem(LIT_KEY) === '1'
  } catch { return true }
}
function markLit() {
  try { sessionStorage.setItem(LIT_KEY, '1') } catch { /* private mode */ }
}

/** Home's code error: the error line replaces the helper inside the place card (two lines of 13/18, the 18 px the
 *  card grows by). The box reaches 6 px into the card's side padding so "Game not found" copy stays on two lines at 360. */
function HomeCodeError({ message }: { message: string }) {
  return (
    <div role="alert" style={{ display: 'flex', gap: 6, alignItems: 'center', minHeight: 36, margin: '0 -6px', padding: '0 6px', borderRadius: 8, background: 'rgba(255,112,98,0.12)', boxSizing: 'border-box' }}>
      <Icon name="alert" size={16} color={C.evil} strokeWidth={2} />
      <span style={{ ...T.small, color: C.chalk }}>{message}</span>
    </div>
  )
}

function HomeView({ rawErr, onDismissErr, rejoin, rejoining, onRejoin, onDismissRejoin, homeCode, homeCodeErr, checkingCode, onCode, onCodeComplete, onPick, onMore, onDevtools, openRooms, onOpenRooms, focusCode }: {
  rawErr: string | null; onDismissErr: () => void
  rejoin: { code: string; name: string } | null; rejoining: boolean; onRejoin: () => void; onDismissRejoin: () => void
  homeCode: string; homeCodeErr: string | null; checkingCode: boolean
  onCode: (v: string) => void; onCodeComplete: (v: string) => void
  onPick: (g: GameFlavor) => void; onMore: () => void; onDevtools: () => void
  openRooms: ListedRoom[]; onOpenRooms: () => void
  /** back from Open rooms' "Enter a room code": the first box focused */
  focusCode: boolean
}) {
  const { w, h, safeTop, safeBottom, Probe } = useViewport()
  // Compact scene below 700 px of free height (hv4-geometry §2).
  const compact = isCompact(h, safeTop, safeBottom)
  // Read once on mount, so the entrance can't restart or stop mid-play (and never remounts the code entry).
  const [entrance] = useState(() => !readLit())
  useEffect(() => { if (entrance) markLit() }, [entrance])
  // Focused from the first frame where that doesn't raise a keyboard over the scene (a fine pointer: desktop).
  // On touch the field is live from the first frame and first in focus order; nothing in the entrance moves focus.
  const [autoFocus] = useState(() => { try { return window.matchMedia('(pointer: fine)').matches } catch { return false } })
  const [youOpen, setYouOpen] = useState(false)
  const youName = getStoredName()
  // What's new: pops once when this phone is behind, after the entrance and with nothing else asking for attention.
  const wn = useWhatsNew()
  const onlineCount = useOnlineCount()
  const [entranceDone, setEntranceDone] = useState(!entrance)
  const [wnView, setWnView] = useState<'popup' | 'history' | null>(null)
  const popupReady = wn.popupReleases.length > 0 && entranceDone && !rejoin && !rawErr && !youOpen
  const wnShown = wnView ?? (popupReady ? 'popup' : null)
  // What's new popping by itself gets its sparkle; opened by hand it is a sheet like the rest
  const popped = wnShown === 'popup' && !wnView
  useEffect(() => { if (popped) homeCue('whatsNew') }, [popped])
  return (
    <Screen fixedHeight style={{ paddingTop: 0, background: TABLETOP.wall, overflowY: 'auto', ...HOME_PIN }}>
      {Probe}
      <TabletopScene
        games={MAIN_GAMES} extras={HOME_EXTRAS}
        width={w} height={h} safeTop={safeTop} safeBottom={safeBottom} compact={compact}
        codeError={!!homeCodeErr}
        placeCard={{
          heading: (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <h2 style={{ ...T.heading, color: C.chalk, margin: 0 }}>Got a room code?</h2>
              {onlineCount !== null && onlineCount > 0 && (
                <span role="status" aria-label={`${onlineCount} ${onlineCount === 1 ? 'player' : 'players'} online`}
                  style={{ flex: 'none', height: 28, display: 'flex', alignItems: 'center', gap: 5, padding: '0 10px 0 8px', borderRadius: 14, background: TABLETOP.codeBox, color: C.chalk, ...T.label }}>
                  <span aria-hidden style={{ width: 8, height: 8, borderRadius: '50%', background: '#5fd08a', boxShadow: '0 0 6px #5fd08a' }} />
                  <Icon name="person" size={15} color={C.chalk} />
                  <span>{onlineCount}</span>
                </span>
              )}
            </div>
          ),
          code: <CodeEntry value={homeCode} onChange={onCode} onComplete={onCodeComplete} error={!!homeCodeErr}
                  boxWidth={codeBoxWidth(w)} boxHeight={58} autoFocus={autoFocus || focusCode} />,
          helper: homeCodeErr
            ? <HomeCodeError message={homeCodeErr} />
            : checkingCode
              ? <p role="status" style={{ ...T.small, color: C.smoke, margin: 0 }}>Checking the code…</p>
              : <OpenRoomsLink rooms={openRooms} onOpen={onOpenRooms} />,
        }}
        onPick={onPick} onSeeAll={onMore} onMore={onMore} onDevtools={onDevtools}
        entrance={entrance} onEntranceDone={() => { markLit(); setEntranceDone(true) }}
      />
      <button type="button" onClick={() => { homeCue('sheetIn'); wn.markRead(); setWnView('history') }}
        aria-label={wn.unread ? 'What’s new, unread' : 'What’s new'}
        style={{ position: 'fixed', top: safeTop + 8, right: 62, zIndex: 20, width: 44, height: 44, display: 'grid', placeItems: 'center', padding: 0, borderRadius: '50%', border: `1px solid ${chalkA(0.25)}`, background: TABLETOP.ticket, cursor: 'pointer', boxShadow: '0 4px 8px rgba(10,8,6,.45)' }}>
        <Icon name="spark" size={22} color={C.chalk} />
        {wn.unread && <span aria-hidden style={{ position: 'absolute', top: 2, right: 2, width: 11, height: 11, borderRadius: '50%', background: homeLight(1), boxShadow: `0 0 0 2px ${TABLETOP.ticket}` }} />}
      </button>
      {wnShown && (
        <WhatsNewSheet mode={wnShown} releases={wnShown === 'popup' ? wn.popupReleases : wn.releases}
          onClose={() => { homeCue('sheetOut'); wn.dismissPopup(); setWnView(null) }} onRead={wn.markRead}
          onSeeAll={() => setWnView('history')} />
      )}
      <button type="button" onClick={() => { homeCue('sheetIn'); setYouOpen(true) }} aria-label={youName ? `You, ${youName}: your games and stats` : 'You: your games and stats'}
        style={{ position: 'fixed', top: safeTop + 8, right: 10, zIndex: 20, width: 44, height: 44, display: 'grid', placeItems: 'center', padding: 0, borderRadius: '50%', border: `1px solid ${chalkA(0.25)}`, background: TABLETOP.ticket, cursor: 'pointer', boxShadow: '0 4px 8px rgba(10,8,6,.45)' }}>
        <span aria-hidden style={{ width: 34, height: 34, borderRadius: '50%', background: C.highlighter, color: C.ink, display: 'grid', placeItems: 'center', ...T.token }}>{youName.trim() ? youName.trim()[0].toUpperCase() : 'You'}</span>
      </button>
      {youOpen && <ProfileSheet onClose={() => { homeCue('sheetOut'); setYouOpen(false) }} />}
      {rejoin && !rawErr && (
        // This phone was in a room that's still open: one tap back into the same seat.
        <div style={{ position: 'fixed', top: safeTop + 8, left: '50%', transform: 'translateX(-50%)', width: w - 24, zIndex: 30, boxSizing: 'border-box', padding: 12, borderRadius: 10, background: TABLETOP.ticket, boxShadow: '0 8px 10px rgba(10,8,6,.55)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ ...T.label, color: C.chalk }}>You were in room {rejoin.code}</div>
            <div style={{ ...T.small, color: C.smoke, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Your seat ({rejoin.name}) is still there.</div>
          </div>
          <PrimaryButton compact label={rejoining ? 'Rejoining…' : 'Rejoin'} onClick={onRejoin} disabled={rejoining} style={{ width: 'auto', minWidth: 0, flex: 'none', padding: '0 16px' }} />
          <IconButton icon="close" label="Not now" onClick={onDismissRejoin} secondary />
        </div>
      )}
      {rawErr && (
        // No room in the one-screen layout: a card over the header until dismissed (the place card stays usable below).
        <div style={{ position: 'fixed', top: safeTop + 8, left: '50%', transform: 'translateX(-50%)', width: w - 24, zIndex: 30, boxSizing: 'border-box', padding: 12, borderRadius: 10, background: TABLETOP.ticket, boxShadow: '0 8px 10px rgba(10,8,6,.55)' }}>
          <ErrorState title="Something went wrong" next={rawErr} actionLabel="Dismiss" onAction={onDismissErr} />
        </div>
      )}
    </Screen>
  )
}

// ── Coming back to a started game: which seat is yours? ─────────────────────
// Only seats whose phone is away are offered, so nobody can take a seat that's in use. Where the game
// allows joining late (What On Earth, if the host left it on), "Join as a new player" is offered too.

function SeatPicker({ choice, busy, onClose, onClaim, onJoinLate }: {
  choice: SeatChoice; busy: boolean; onClose: () => void; onClaim: (id: string) => void; onJoinLate: () => void
}) {
  return (
    <Sheet title="This game has started" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8 }}>
        {choice.seats.length > 0 && (
          <>
            <p style={{ ...T.small, color: C.smoke, margin: 0 }}>Were you in it? Tap your name to take your seat back.</p>
            {choice.seats.map(seat => (
              <SecondaryButton key={seat.id} label={seat.name} onClick={() => onClaim(seat.id)} disabled={busy} />
            ))}
          </>
        )}
        {choice.canJoinLate && (
          <>
            <p style={{ ...T.small, color: C.smoke, margin: choice.seats.length ? '8px 0 0' : 0 }}>
              {choice.seats.length ? 'New to this game?' : 'This game lets new players join part way through.'}
            </p>
            <PrimaryButton label={`Join as ${choice.name}`} onClick={onJoinLate} disabled={busy} />
          </>
        )}
      </div>
    </Sheet>
  )
}

// ── All games (every playable game, with a player-count filter) ─────────────

const FILTERS: (number | '10+' | 'any')[] = ['any', 3, 4, 5, 6, 8, '10+']

function MoreGamesView({ onBack, onPick }: { onBack: () => void; onPick: (g: GameFlavor) => void }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('any')
  const { w, safeTop, safeBottom, Probe } = useViewport()
  const fits = (g: GameFlavor) => filter === 'any' || fitsPlayers(g.players, filter)
  const fit = ALL_GAMES.filter(fits)
  const rest = ALL_GAMES.filter(g => !fits(g))
  return (
    <Screen fixedHeight style={{ paddingTop: 0, background: TABLETOP.wall, overflowY: 'auto', ...HOME_PIN }}>
      {Probe}
      <div style={{ width: w, margin: '0 auto', boxSizing: 'border-box', padding: `${safeTop + 4}px 16px ${safeBottom + 28}px`, color: C.chalk }}>
        <div style={{ display: 'flex', alignItems: 'center', height: 52, marginLeft: -12 }}>
          <IconButton icon="back" label="Back" onClick={onBack} />
          <h1 style={{ ...T.heading, color: C.chalk, margin: 0 }}>All games</h1>
        </div>
        <p style={{ ...T.small, color: C.smoke, margin: '0 0 12px' }}>Every game on the shelf, front page first</p>
        <div id="more-filter" style={{ ...T.label, color: C.smoke, marginBottom: 2 }}>How many of you?</div>
        <div role="group" aria-labelledby="more-filter" style={{ display: 'flex', gap: 3, overflowX: 'auto', scrollbarWidth: 'none', margin: '0 -16px 0 -2px' }}>
          {FILTERS.map(f => (
            <Chip key={String(f)} label={f === 'any' ? 'Any' : String(f)} on={filter === f} onClick={() => setFilter(f)}
              height={36} radius={18} minWidth={40} padX={10} offBg={TABLETOP.wall} />
          ))}
        </div>
        <p style={{ ...T.small, color: C.smoke, margin: '8px 0 12px' }}>Tap a game to host it</p>
        <MoreGamesTiles fit={fit} rest={rest} width={w - 32} filterLabel={String(filter)} onPick={onPick} />
      </div>
    </Screen>
  )
}

