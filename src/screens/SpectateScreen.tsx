// Watching a game (docs/spectate-leaderboards-plan.md): the table as someone standing beside it sees it. One screen for
// every game: what is happening, each seat's public standing, what just happened. It reads only the public view the
// host's phone writes (hooks/spectateStore.ts), never the room. SpectateTable draws it; the app lab shows it on pretend
// data.
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { ErrorBoundary } from '../components/ErrorBoundary'
import type { CSSProperties } from 'react'
import { C, T, RADIUS, chalkA, typeFor } from '../design/tokens'
import { Icon } from '../design/icons'
import { GameThemeProvider, useGameTheme } from '../design/theme'
import { getGame, flavorForBotc } from '../design/games'
import type { GameFlavor } from '../design/games'
import { Screen, TopStrip, Token, PrimaryButton, SecondaryButton, EmptyState, ErrorState } from '../design/components'
import { initialsFor } from '../design/utils'
import { RoomCodeContext } from '../design/roomCodeContext'
import { CrowdRail } from '../components/crowd/CrowdRail'
import { CrowdPicker } from '../components/crowd/CrowdPicker'
import { MAX_WATCHERS, useSpectate } from '../hooks/spectateStore'
import { useListedForJoin } from '../hooks/openRoomsStore'
import { useDcWatchFeed } from '../hooks/useDcWatchFeed'
import type { DcWatchFeed } from '../hooks/useDcWatchFeed'
import type { SpectateStatus } from '../hooks/spectateStore'
import type { SpectateSeat, SpectateView } from '../utils/spectate/publicView'
import { decodeHarmonies } from '../utils/spectate/boards/harmonies'
import { decodeDc } from '../utils/spectate/boards/dc'
import { decodeDuel } from '../utils/spectate/boards/duel'
import { decodeLotr } from '../utils/spectate/boards/lotr'

// each game's watch screen is its own chunk, drawn only when the view carries that game's board
const HarmoniesWatch = lazy(() => import('./watch/HarmoniesWatch').then(m => ({ default: m.HarmoniesWatch })))

// a DC game's real screens, from the room's full state (decision 637); DcWatch stays for "board only"
const DcLiveWatch = lazy(() => import('./watch/DcLiveWatch').then(m => ({ default: m.DcLiveWatch })))

const DcWatch = lazy(() => import('./watch/DcWatch').then(m => ({ default: m.DcWatch })))

const LotrWatch = lazy(() => import('./watch/LotrWatch').then(m => ({ default: m.LotrWatch })))
const DuelWatch = lazy(() => import('./watch/DuelWatch').then(m => ({ default: m.DuelWatch })))

const VARIANT: Record<string, string> = {
  troubleBrewing: 'Trouble Brewing', badMoonRising: 'Bad Moon Rising',
  bn: 'Blackest Night', wol: 'War of Light', wlb: 'Emerald Dawn', jld: 'Justice League Dark',
}

/** The lamp a watched game is lit by (Prey has its own). */
function flavorOfView(view: SpectateView | null): GameFlavor | null {
  if (!view) return null
  return (view.game === 'botc' ? flavorForBotc(view.variant as Parameters<typeof flavorForBotc>[0]) : getGame(view.game)) ?? null
}

export const watchingText = (n: number): string => `${n} watching`

/** What a watcher is told when there is no table to show. `error`: the alert look. */
const NO_TABLE: Record<Exclude<SpectateStatus, 'live'>, { title: string; next: string; error?: boolean }> = {
  connecting: { title: 'Finding the table…', next: 'This takes a moment.' },
  waiting: { title: 'Waiting for the host’s phone', next: 'The table comes back by itself when their phone does, or when the next game starts.' },
  off: { title: 'The host turned watching off', next: 'Ask them for a seat in the next game.', error: true },
  gone: { title: 'The room was closed', next: 'Watch another, or start a game of your own.', error: true },
  full: { title: `${MAX_WATCHERS} people are already watching`, next: 'Try again when one of them leaves.', error: true },
  error: { title: 'Can’t reach the table', next: 'Check your connection. It keeps trying by itself.', error: true },
}

function SeatRow({ seat, initials, turn, ended }: { seat: SpectateSeat; initials: string; turn: boolean; ended: boolean }) {
  const { lamp } = useGameTheme()
  const tags = [seat.host ? 'Host' : '', seat.bot ? 'Bot' : '', seat.away ? 'Away' : ''].filter(Boolean).join(' · ')
  const under = [seat.role, seat.side, seat.note].filter(Boolean).join(' · ')
  const one: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }
  return (
    <li aria-current={turn ? 'true' : undefined} style={{
      position: 'relative', display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '6px 12px 6px 14px', boxSizing: 'border-box',
      borderRadius: RADIUS.button, background: turn ? chalkA(0.07) : 'transparent', opacity: seat.away && !turn ? 0.6 : 1,
    }}>
      {turn && <span aria-hidden style={{ position: 'absolute', left: 0, top: 10, bottom: 10, width: 4, borderRadius: 2, background: lamp.accent }} />}
      <Token name={seat.name} initials={initials} size={36} showName={false} dead={!!seat.out} behind={turn ? undefined : lamp.table} style={{ flex: 'none' }} />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
          <span style={{ ...T.label, color: seat.out ? C.smoke : C.chalk, textDecoration: seat.out ? 'line-through' : 'none', ...one }}>{seat.name}</span>
          {tags && <span style={{ ...T.small, color: C.smoke, flex: 'none' }}>{tags}</span>}
        </div>
        {under && <span style={{ ...T.small, color: seat.role && ended ? lamp.accent : C.smoke, ...one }}>{under}</span>}
      </div>
      {seat.won && (
        <span style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 'none', ...T.small, fontWeight: 650, color: lamp.accent }}>
          <Icon name="check" size={16} strokeWidth={2.4} />Won
        </span>
      )}
      {turn && !seat.won && <span style={{ ...T.small, fontWeight: 650, color: lamp.accent, flex: 'none' }}>Turn</span>}
      {seat.score !== undefined && (
        <span aria-label={`${seat.score} points`} style={{ ...T.tally, fontSize: 22, lineHeight: '28px', color: C.chalk, flex: 'none', minWidth: 28, textAlign: 'right' }}>{seat.score}</span>
      )}
    </li>
  )
}

function useSecondsLeft(endsAt: number | undefined): number | null {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!endsAt) return
    setNow(Date.now())
    const t = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(t)
  }, [endsAt])
  return endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : null
}

function Footer({ watchers, onLeave, onBoard, onSit }: { watchers: number; onLeave: () => void; onBoard?: () => void; onSit?: () => void }) {
  return (
    <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', paddingBottom: 'calc(14px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', boxShadow: `0 -1px 0 ${chalkA(0.1)}` }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0, ...T.small, color: C.smoke, ...(onBoard || onSit ? { visibility: 'hidden' as const } : {}) }}>
        <Icon name="eye" size={18} strokeWidth={1.8} style={{ flex: 'none' }} />
        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{onBoard || onSit ? (watchers > 1 ? watchers : '') : watchers > 1 ? watchingText(watchers) : 'You’re watching'}</span>
      </span>
      {onSit && <PrimaryButton compact label="Take a seat" icon="person" onClick={onSit} style={{ width: 'auto', minWidth: 0, flex: 'none', padding: '0 16px' }} />}
      {onBoard && <SecondaryButton compact label="The board" icon="table" onClick={onBoard} style={{ width: 'auto', minWidth: 0, flex: 'none', padding: '0 16px' }} />}
      <SecondaryButton compact label="Stop watching" icon="leave" onClick={onLeave} style={{ width: 'auto', minWidth: 0, flex: 'none', padding: '0 16px' }} />
    </div>
  )
}

function Table({ view, code, status, watchers, onLeave, onBoard, onSit }: { view: SpectateView | null; code: string; status: SpectateStatus; watchers: number; onLeave: () => void; onBoard?: () => void; onSit?: () => Promise<boolean> }) {
  const [sitting, setSitting] = useState<'idle' | 'busy' | 'failed'>('idle')
  const { lamp } = useGameTheme()
  const type = typeFor(lamp)
  const left = useSecondsLeft(view?.timerEndsAt)
  const show = status === 'live' && view

  if (!show) {
    const say = NO_TABLE[status === 'live' ? 'connecting' : status]
    const State = say.error ? ErrorState : EmptyState
    return (
      <Screen fixedHeight>
        <TopStrip phase="Watching" />
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 24px 48px' }}>
          <div role={say.error ? undefined : 'status'}><State title={say.title} next={say.next} actionLabel="Back to games" actionIcon="back" onAction={onLeave} /></div>
        </div>
      </Screen>
    )
  }

  const ids = view.order.filter(id => view.seats[id])
  const initials = initialsFor(ids.map(id => view.seats[id].name))
  const ended = !!view.result
  const over = [VARIANT[view.variant ?? ''] ?? '', view.round ? `Round ${view.round}` : ''].filter(Boolean).join(' · ')
  const log = [...(view.log ?? [])].reverse()
  return (
    <Screen fixedHeight>
      <TopStrip phase="Watching" clock={left !== null && !ended ? { secondsLeft: left } : undefined} />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '4px 12px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <section aria-live="polite" style={{ flex: 'none', background: lamp.raised, borderRadius: RADIUS.card, padding: '14px 16px 16px', boxShadow: `inset 0 1px 0 ${chalkA(0.08)}` }}>
          {(over || ended) && <div style={{ ...T.small, fontWeight: 650, letterSpacing: '0.06em', textTransform: 'uppercase', color: ended ? lamp.accent : C.smoke, marginBottom: 4 }}>{ended ? ['Game over', over].filter(Boolean).join(' · ') : over}</div>}
          <h1 style={{ ...(ended ? type.title : type.heading), color: C.chalk, margin: 0, textWrap: 'balance' } as CSSProperties}>{ended ? view.result!.title : view.status}</h1>
          {ended && view.result!.detail && <p style={{ ...T.body, color: C.chalk, margin: '6px 0 0' }}>{view.result!.detail}</p>}
          {ended && view.result!.lines && view.result!.lines.length > 0 && (
            <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
              {view.result!.lines.map((l, i) => <li key={i} style={{ ...T.small, color: C.smoke }}>{l}</li>)}
            </ul>
          )}
        </section>

        <section style={{ flex: 'none' }}>
          <h2 style={{ ...T.small, fontWeight: 650, letterSpacing: '0.06em', textTransform: 'uppercase', color: C.smoke, margin: '0 4px 4px' }}>At the table · {ids.length}</h2>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {ids.map((id, i) => <SeatRow key={id} seat={view.seats[id]} initials={initials[i]} turn={view.turn === id && !ended} ended={ended} />)}
          </ul>
        </section>

        {log.length > 0 && (
          <section style={{ flex: 'none' }}>
            <h2 style={{ ...T.small, fontWeight: 650, letterSpacing: '0.06em', textTransform: 'uppercase', color: C.smoke, margin: '0 4px 6px' }}>What happened</h2>
            <ol reversed style={{ listStyle: 'none', margin: 0, padding: '0 4px', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {log.map((l, i) => (
                <li key={`${log.length - i}:${l}`} style={{ ...T.small, color: i === 0 ? C.chalk : C.smoke, display: 'flex', gap: 8 }}>
                  <span aria-hidden style={{ flex: 'none', width: 6, height: 6, borderRadius: 3, marginTop: 7, background: i === 0 ? lamp.accent : chalkA(0.25) }} />
                  <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{l}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
      {sitting === 'failed' && <p role="alert" style={{ ...T.small, color: C.evil, margin: 0, padding: '0 16px 6px' }}>Couldn’t take a seat: the table may be full, or your name is already taken there.</p>}
      <Footer watchers={watchers} onLeave={onLeave} onBoard={onBoard}
        onSit={onSit && view.phase === 'lobby' && sitting !== 'busy' ? () => { setSitting('busy'); onSit().then(ok => setSitting(ok ? 'idle' : 'failed'), () => setSitting('failed')) } : undefined} />
      <span className="pg-sr">Room {code}</span>
    </Screen>
  )
}

/** The watcher's screen for a given view and state (no Firebase): the app lab uses it on pretend data. */
export function SpectateTable(p: { view: SpectateView | null; code: string; status: SpectateStatus; watchers: number; onLeave: () => void; onSit?: () => Promise<boolean>
  /** a DC game's room as read from Firebase (SpectateScreen): its real screens are drawn from it unless the host hides hands */
  dcFeed?: DcWatchFeed
  /** a real room (SpectateScreen): the crowd rail and the react button, which read and write Firebase; off in the app lab */
  crowd?: boolean }) {
  const flavor = flavorOfView(p.status === 'live' ? p.view : null)
  // a game with a real board in the view gets it; the generic table (scores, log) stays one tap away, and is what
  // shows for a lobby, a finished game, or a board that doesn't decode
  const [generic, setGeneric] = useState(false)
  const st = useMemo(() => (p.status === 'live' && p.view?.game === 'harmonies' ? decodeHarmonies(p.view) : null), [p.status, p.view])
  const dc = useMemo(() => (p.status === 'live' && p.view?.game === 'dc' ? decodeDc(p.view) : null), [p.status, p.view])
  const duel = useMemo(() => (p.status === 'live' && p.view?.game === 'duel' ? decodeDuel(p.view) : null), [p.status, p.view])
  const lotr = useMemo(() => (p.status === 'live' && p.view?.game === 'lotr' ? decodeLotr(p.view) : null), [p.status, p.view])
  const dcLive = p.status === 'live' && p.view?.game === 'dc' && p.dcFeed?.status === 'ready' && p.dcFeed.gs && p.dcFeed.gs.phase !== 'lobby' ? p.dcFeed.gs : null
  // the room is being read: wait for it rather than draw the open board and then swap
  const dcLoading = !!dc && !p.view?.result && p.dcFeed?.status === 'loading'
  const board = (dcLive || dc || duel || lotr || (st && (st.phase === 'playing' || st.phase === 'lastRound'))) && (!p.view?.result || !!dcLive)
  return (
    <GameThemeProvider flavor={flavor} skyPhase={flavor?.id === 'botc' ? 'lobby' : undefined}>
      <RoomCodeContext.Provider value={p.code}>
        {board && !generic ? (
          <ErrorBoundary fallback={<Table {...p} />}>
            <Suspense fallback={<Screen fixedHeight><div role="status" style={{ ...T.lead, color: C.smoke, padding: 24 }}>Loading the table…</div></Screen>}>
              {dcLoading ? <Screen fixedHeight><div role="status" style={{ ...T.lead, color: C.smoke, padding: 24 }}>Loading the table…</div></Screen>
                : dcLive ? <DcLiveWatch gs={dcLive} onLeave={p.onLeave} room={p.code} />
                : lotr ? <LotrWatch w={lotr} code={p.code} watchers={p.watchers} onLeave={p.onLeave} onTable={() => setGeneric(true)} />
                : duel ? <DuelWatch w={duel} code={p.code} watchers={p.watchers} onLeave={p.onLeave} onTable={() => setGeneric(true)} />
                : dc ? <DcWatch w={dc} code={p.code} watchers={p.watchers} onLeave={p.onLeave} onTable={() => setGeneric(true)} />
                : st && <HarmoniesWatch st={st} code={p.code} watchers={p.watchers} onLeave={p.onLeave} onTable={() => setGeneric(true)} />}
            </Suspense>
          </ErrorBoundary>
        ) : <Table {...p} onBoard={board ? () => setGeneric(false) : undefined} />}
        {/* the crowd: every watcher sees the rail; the generic screens get the react button (a DC table has it in its strip) */}
        {p.crowd && p.status === 'live' && p.view && p.view.phase !== 'lobby' && <CrowdRail room={p.code} dc={!!dcLive} />}
        {p.crowd && p.status === 'live' && p.view && p.view.phase !== 'lobby' && !dcLive && <CrowdPicker room={p.code} />}
      </RoomCodeContext.Provider>
    </GameThemeProvider>
  )
}

export function SpectateScreen({ code, onLeave, onSit }: { code: string; onLeave: () => void; onSit?: () => Promise<boolean> }) {
  const { view, status, watchers } = useSpectate(code)
  // a lobby that isn't listed for joining is watch only: no seat to take (decision 636)
  const listed = useListedForJoin(code)
  // a DC game in play: its room is read too, to draw the player's own screens (unless the host hides hands)
  const dcFeed = useDcWatchFeed(code, status === 'live' && view?.game === 'dc' && view.phase !== 'lobby')
  return <SpectateTable view={view} code={code} status={status} watchers={watchers} onLeave={onLeave} onSit={listed ? onSit : undefined} dcFeed={dcFeed} crowd />
}
