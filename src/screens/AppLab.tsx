// The app lab at /#/app-lab: the things that aren't a game's screen, shown on pretend data so they can be seen without
// playing: the You sheet (games, empty, loading, error, developer), the recap after a game, the connection bar, the error
// and loading looks, and a small simulator run in the browser. Nothing here reads or writes the live database.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { LabPage, btn, small } from './LabPage'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { C, T } from '../design/tokens'
import { ErrorState, TopStrip } from '../design/components'
import { RoomCodeContext } from '../design/roomCodeContext'
import { ProfileSheet } from '../components/profile/ProfileSheet'
import type { ProfileDemo } from '../components/profile/ProfileSheet'
import type { BoardsDemo } from '../components/profile/Leaderboards'
import { dailyScore, dailySet, dayKey, prevKey, type DailyEntry } from '../utils/board/daily'
import type { BoardEntry } from '../utils/board/rank'
import { ConnectionBar, RecapBanner } from '../components/StatusBars'
import { recapText, summarizeByGame } from '../utils/records/profileStats'
import type { GameRecordV1 } from '../utils/records/types'
import { SpectateTable } from './SpectateScreen'
import { publicView } from '../utils/spectate/publicView'
import { buildInitialHarmoniesState, buildHarmoniesPlayer, buildHarmoniesBot, startHarmonies } from '../utils/harmoniesLogic'
import { buildDcPlayer, buildInitialDcState, setDcOptions, startDc } from '../utils/dcLogic'
import { duelSituation } from './duelLabScenarios'
import { WatchHost } from '../components/WatchChip'
import { CrowdRail } from '../components/crowd/CrowdRail'
import { CrowdPicker } from '../components/crowd/CrowdPicker'
import { CROWD_EMOTES } from '../hooks/talkStore'
import type { CrowdBurst, CrowdEmote } from '../hooks/talkStore'
import { OpenRoomsView } from '../components/openRooms/Rooms'
import { roomOrder } from '../utils/openRooms'
import type { ListedRoom } from '../utils/openRooms'
import { viewW } from '../design/simulate'
import { WhatsNewSheet } from '../components/whatsNew/WhatsNewSheet'
import { RELEASES } from '../data/whatsNew'
import type { Release } from '../data/whatsNew'
import { whatsNewOnHome } from '../utils/whatsNew'
import type { SpectateStatus } from '../hooks/spectateStore'
import type { SpectateView } from '../utils/spectate/publicView'
import type { DcArchiveV1 } from '../utils/dc/archive'
import { labLog } from './dcLabLog'

const LAB_ROOMS: ListedRoom[] = [
  { code: 'LAB222', game: 'skull', host: 'Priya', players: 4, max: 6, at: Date.now() - 2 * 60_000 },
  { code: 'LAB333', game: 'botc', script: 'badMoonRising', host: 'Maximilian', players: 9, max: 15, at: Date.now() - 14 * 60_000, live: true },
  { code: 'LAB444', game: 'dc', host: 'Felix', players: 3, max: 5, at: Date.now() - 31 * 60_000, live: true },
  { code: 'LAB555', game: 'harmonies', host: 'Greta', players: 2, max: 4, at: Date.now() - 40 * 60_000 },
  { code: 'LAB666', game: 'spyfall', host: 'Omar', players: 3, at: Date.now() - 5 * 60_000, watchOnly: true },
  { code: 'LAB777', game: 'dc', host: 'Ines', players: 2, max: 5, at: Date.now() - 50 * 60_000, live: true, watchOnly: true },
]

// ── Watching: pretend public views ─────────────────────────────────────────────
const seatsOf = (list: SpectateView['seats'][string][]): Pick<SpectateView, 'seats' | 'order'> => ({
  seats: Object.fromEntries(list.map((x, i) => [`s${i}`, x])), order: list.map((_, i) => `s${i}`),
})
const TOWN = ['Priya', 'Sam', 'Dela', 'Marcus', 'Ines', 'Tobias', 'Wren', 'Olu', 'Hana', 'Felix', 'Greta', 'Jun', 'Maximilian', 'Bea', 'Art']
const WATCH_VIEWS: Record<string, SpectateView> = {
  harmonies: harmoniesWatchView(),
  dcBoard: dcWatchView(false),
  dcJld: dcWatchView(true),
  duelAge2: duelWatchView('ageII'),
  duelAge3: duelWatchView('ageIII'),
  skull: { v: 1, game: 'skull', phase: 'bidding', status: 'Sam bid 3. Dela to bid or pass.', at: 0, round: 4, turn: 's2', timerEndsAt: Date.now() + 42_000,
    ...seatsOf([
      { name: 'Priya', host: true, score: 1, note: '3 in hand · 1 down' }, { name: 'Sam', score: 0, note: '2 in hand · 2 down' },
      { name: 'Dela', score: 1, note: '3 in hand · 1 down' }, { name: 'Marcus', away: true, score: 0, note: '1 in hand · 1 down' },
      { name: 'Ines', out: true, score: 0, note: 'Out of coasters' },
    ]),
    log: ['Priya laid a coaster', 'Sam laid a coaster', 'Dela laid a coaster', 'Marcus laid a coaster', 'Sam bid 3'] },
  botc: { v: 1, game: 'botc', variant: 'troubleBrewing', phase: 'day', status: 'Day 3. Wren nominated Olu: 4 hands up, 5 needed.', at: 0, round: 3,
    ...seatsOf(TOWN.map((name, i) => ({ name, ...(i === 0 ? { host: true as const } : {}), ...(i % 4 === 1 ? { out: true as const, note: i === 5 ? 'Ghost vote spent' : 'Ghost vote left' } : {}), ...(i === 9 ? { away: true as const } : {}) }))),
    log: ['Night 2: Sam died', 'Day 2: Tobias was executed', 'Night 3: Felix died', 'Wren nominated Olu'] },
  dc: { v: 1, game: 'dc', variant: 'wol', phase: 'playing', status: 'Hana’s turn. 9 Power to spend.', at: 0, turn: 's1',
    ...seatsOf([
      { name: 'Felix', host: true, side: 'Hal Jordan', note: 'Hand 5 · Deck 14 · Discard 6' }, { name: 'Hana', side: 'Sinestro', note: 'Hand 2 · Deck 9 · Discard 11' },
      { name: 'Roberto the Bot', bot: true, side: 'Atrocitus', note: 'Hand 5 · Deck 3 · Discard 17' },
    ]),
    log: ['Felix bought Power Ring', 'Felix defeated Larfleeze', 'Hana played Fear Lodge', 'Hana played Yellow Lantern Ring', 'Hana bought Arkillo'] },
  over: { v: 1, game: 'harmonies', phase: 'ended', status: 'Game over', at: 0,
    ...seatsOf([{ name: 'Greta', host: true, score: 112, won: true, note: 'Animals 61 · Land 51' }, { name: 'Jun', score: 98, note: 'Animals 44 · Land 54' }, { name: 'Bea', score: 97, note: 'Animals 50 · Land 47' }]),
    result: { title: 'Greta wins', detail: '112 points, 14 ahead of Jun.', lines: ['Greta 112', 'Jun 98', 'Bea 97'] } },
  botcOver: { v: 1, game: 'botc', variant: 'badMoonRising', phase: 'ended', status: 'Game over', at: 0,
    ...seatsOf(TOWN.slice(0, 9).map((name, i) => ({ name, role: ['Zombuul', 'Grandmother', 'Sailor', 'Godfather', 'Chambermaid', 'Exorcist', 'Tinker', 'Gambler', 'Fool'][i], side: i === 0 || i === 3 ? 'Evil' : 'Good', ...(i === 0 || i === 3 ? { won: true as const } : {}), ...(i % 3 === 2 ? { out: true as const } : {}) }))),
    result: { title: 'Evil wins', detail: 'Only two players were left alive.' } },
}

/** Harmonies mid-turn, built by the real engine and the real view, so the lab shows what a phone would be sent. */
function harmoniesWatchView(): SpectateView {
  const st0 = buildInitialHarmoniesState('LAB234', 'a', 'Greta')
  st0.players.b = buildHarmoniesPlayer('b', 'Jun', false, 1)
  st0.players.c = buildHarmoniesBot('c', 'Bea', 'medium', 2)
  st0.seatOrder = ['a', 'b', 'c']
  const st = startHarmonies({ ...st0, spirits: false, runningScores: true }, () => 0.42, 0)!
  const b = st.players.a.board
  b[0] = { stack: ['trunk', 'foliage'] }; b[1] = { stack: ['water'] }; b[2] = { stack: ['water'] }; b[5] = { stack: ['mountain', 'mountain'] }
  b[6] = { stack: ['field'] }; b[7] = { stack: ['building'] }
  st.players.b.board[3] = { stack: ['trunk'] }; st.players.b.board[4] = { stack: ['field'] }
  const live = { ...st, phase: 'playing' as const, turn: 'a', round: 3, hand: { spot: 1, tokens: ['water', 'field', 'trunk'] as ('water' | 'field' | 'trunk')[], placed: [8], placedFrom: [0], cubes: [], log: ['token' as const] } }
  return publicView('harmonies', live, Date.now())!
}

/** 7 Wonders Duel, a seeded game played to a known moment by the real engine, through the real view. */
function duelWatchView(situation: string): SpectateView {
  return publicView('duel', duelSituation(situation), Date.now())!
}

/** DC mid-turn, built by the real engine and the real view: the watcher's board follows the turn seat. */
function dcWatchView(jld: boolean): SpectateView {
  let st = buildInitialDcState('LAB234', 'a', 'Greta')
  st.players.b = buildDcPlayer('b', 'Jun', false, 1)
  st.players.c = buildDcPlayer('c', 'Bea', false, 2)
  st.seatOrder = ['a', 'b', 'c']
  if (jld) st = setDcOptions(st, 'jld') ?? st
  const started = startDc(st, 4242)!
  const turnPid = 'b'
  const hand = started.players[turnPid].hand
  const live = {
    ...started, turnCount: 6, svFaceUp: true,
    turn: { ...started.turn!, pid: turnPid, power: 4, played: hand.slice(0, 3) },
    players: { ...started.players, a: { ...started.players.a, locations: ['watchtower#0'] } },
  }
  return publicView('dc', live, Date.now())!
}

const DAY = 86_400_000
const rec = (game: GameRecordV1['game'], result: GameRecordV1['result'], daysAgo: number, n: number, extra: Partial<GameRecordV1> = {}): GameRecordV1 => ({
  v: 1, game, at: Date.now() - daysAgo * DAY, room: 'LAB234', n, me: 'a', result,
  players: { a: { name: 'You', won: result === 'win' }, b: { name: 'Priya', won: result === 'loss' } }, ...extra,
})
const entry = (uid: string, name: string, rating: number, g: number, w: number): BoardEntry => ({ uid, name, rating, g, w, d: 0, l: g - w, streak: 0, best: 2, last: 1_763_000_000_000 })
/** A day's table on the DC daily deal: (uid, name, result, your VP, the Champion's). */
const dailyDay = (key: string, rows: [string, string, 'w' | 'd' | 'l', number, number][]): DailyEntry[] =>
  rows.map(([uid, name, res, vp, opp], i) => ({ uid, name, res, vp, opp, rating: dailyScore(res, vp, opp), set: dailySet(key), at: 1_763_000_000_000 + i }))
const TODAY = dayKey(Date.now())
const BOARDS: BoardsDemo = {
  me: 'me',
  daily: {
    [TODAY]: dailyDay(TODAY, [['u2', 'Mara', 'w', 38, 29], ['me', 'You', 'w', 34, 27], ['u3', 'Teo', 'd', 31, 31], ['u9', 'Stranger', 'l', 25, 33], ['u7', 'Priya', 'l', 19, 36]]),
    [prevKey(TODAY)]: dailyDay(prevKey(TODAY), [['u3', 'Teo', 'w', 41, 30], ['u2', 'Mara', 'l', 28, 30], ['me', 'You', 'l', 22, 35]]),
  },
  records: { a: { v: 1, game: 'botc', at: 1, room: 'ABCDEF', n: 3, me: 'p1', result: 'win', players: { p1: { name: 'You', won: true, uid: 'me' }, p2: { name: 'Mara', won: false, uid: 'u2' }, p3: { name: 'Teo', won: false, uid: 'u3' } } } },
  boards: {
    botc: [
      entry('u9', 'Stranger Danger With A Long', 1184, 41, 27), entry('u2', 'Mara', 1127, 18, 11), entry('me', 'You', 1061, 12, 7),
      entry('u3', 'Teo', 1033, 7, 4), entry('u7', 'Priya', 996, 5, 2), entry('u8', 'Newcomer', 1020, 3, 2),
    ],
    skull: [entry('u2', 'Mara', 1090, 9, 6), entry('me', 'You', 1044, 8, 4), entry('u3', 'Teo', 1002, 6, 3), entry('u9', 'Stranger', 981, 5, 2)],
    dc: [entry('u2', 'Mara', 1118, 16, 10), entry('me', 'You', 1072, 11, 6), entry('u3', 'Teo', 1001, 8, 4), entry('u7', 'Priya', 968, 6, 2)],
    dcChampion: [entry('u2', 'Mara', 1046, 12, 5), entry('u3', 'Teo', 1011, 9, 3), entry('me', 'You', 988, 7, 2), entry('u9', 'Stranger', 960, 6, 1), entry('u5', 'Jo', 1000, 2, 1)],
    harmonies: [entry('me', 'You', 1210, 22, 15), entry('u2', 'Mara', 1105, 14, 8), entry('u3', 'Teo', 1090, 9, 5), entry('u7', 'Priya', 1031, 7, 3), entry('u9', 'Stranger', 950, 5, 1), entry('u5', 'Jo', 918, 6, 1)],
  },
}

const MINE: Record<string, GameRecordV1> = {
  a1: rec('botc', 'win', 1, 9, { variant: 'troubleBrewing', side: 'good', role: 'chef' }),
  a2: rec('botc', 'loss', 4, 7, { variant: 'badMoonRising' }),
  a3: rec('botc', 'win', 9, 11, { variant: 'troubleBrewing' }),
  a4: rec('skull', 'win', 2, 4), a5: rec('skull', 'loss', 6, 3), a6: rec('skull', 'win', 20, 5),
  a7: rec('duel', 'win', 3, 2, { by: 'science' }), a8: rec('duel', 'loss', 11, 2, { by: 'military' }),
  a9: rec('harmonies', 'win', 5, 3, { score: 96 }), b1: rec('spyfall', 'draw', 7, 6),
  b2: rec('twoRooms', 'none', 8, 12), b3: rec('dc', 'loss', 14, 4, { variant: 'wol' }), b4: rec('dc', 'win', 30, 3, { variant: 'base' }),
  b5: rec('fakeArtist', 'win', 400, 5),
}
/** The War of Light game in MINE (b3) as this phone kept it: its review and full log, from You → Game history. */
const DC_ARCHIVES: Record<string, DcArchiveV1> = (() => {
  const seats = ['a', 'b', 'c', 'd']
  return {
    b3: {
      v: 1, id: 'b3', at: MINE.b3.at, room: 'LAB234', set: 'wol', me: 'a', seatOrder: seats,
      players: { a: { name: 'You', hero: 'wlhSinestro' }, b: { name: 'Priya', hero: 'wlhBlackHand' }, c: { name: 'Sam', hero: 'wlhMera' }, d: { name: 'Jo', hero: 'wlhStarSapphire' } },
      winners: ['b'], graded: false, marks: [], odds: [], log: labLog(seats, { rounds: 8, wol: true, ended: true }), from: 1,
    },
  }
})()
const EVERYONE: Record<string, Record<string, GameRecordV1>> = {
  u1: MINE,
  u2: { a1: MINE.a1, a4: MINE.a4, c1: rec('skull', 'loss', 0.2, 4), c2: rec('harmonies', 'loss', 1, 2) },
  u3: { c1: rec('skull', 'win', 0.2, 4) },
  u4: {},
}

function Stage({ children, onClose, note }: { children?: ReactNode; onClose: () => void; note?: string }) {
  return (
    <GameThemeProvider flavor={getGame('skull')!}>
      <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: '#241c16', color: C.chalk }}>
        {children}
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 16px)', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
          {note && <div style={{ ...T.small, color: C.smoke, textAlign: 'center' }}>{note}</div>}
          <button style={{ ...btn, minWidth: 140 }} onClick={onClose}>Close</button>
        </div>
      </div>
    </GameThemeProvider>
  )
}

type Show =
  | { k: 'sheet'; demo: ProfileDemo }
  | { k: 'recap'; result: GameRecordV1['result'] }
  | { k: 'conn'; notice: 'lost' | 'back' }
  | { k: 'error' } | { k: 'loading' }
  | { k: 'watch'; view: keyof typeof WATCH_VIEWS | null; status: SpectateStatus }
  | { k: 'rooms'; only: boolean }
  | { k: 'chip'; watchers: number; off: boolean; isHost: boolean }
  | { k: 'crowd'; dc: boolean; auto: boolean }
  | { k: 'wn'; mode: 'popup' | 'history'; releases: Release[]; game: string }

// What's new fixtures. ?wn=popup|behind3|history|historylong|long (and &game=dc) opens a case straight from the URL for the visual check.
const LONG: Release = {
  id: 99, date: '2026-12-01', title: 'A very long update to see how it fits',
  lead: 'Every kind of item, six games and the app, to check the overview and the details at 375 wide.',
  items: [
    { game: 'dc', set: 'War of Light', kind: 'cards', title: '12 Black Lantern cards', count: 12, text: 'Flip them with a Black Lantern and the whole Line-Up changes hands.' },
    { game: 'dc', kind: 'buff', title: 'Green Lantern costs 1 less' }, { game: 'dc', kind: 'nerf', title: 'Sinestro loses a draw' },
    { game: 'dc', kind: 'gone', title: 'Two weak Equipment cards', count: 2 },
    { game: 'botc', set: 'Bad Moon Rising', kind: 'feature', title: 'The Storyteller can undo a night action' },
    { game: 'duel', kind: 'look', title: 'A very long title that goes on and on about the Nile' },
    { game: 'heat', kind: 'game', title: 'Heat is here' }, { game: 'tend', kind: 'fix', title: 'The Valley road no longer jumps' },
    { game: 'wingspan', kind: 'sound', title: 'A new birdsong for every habitat', count: 3 },
    { game: 'app', kind: 'fix', title: 'Home loads faster' },
  ],
}
function wnFromUrl(): Show | null {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const crowd = q.get('crowd')
  if (crowd) return { k: 'crowd', dc: crowd === 'dc', auto: true }
  const wn = q.get('wn'); if (!wn) return null
  const game = q.get('game') ?? 'all'
  if (wn === 'popup') return { k: 'wn', mode: 'popup', releases: RELEASES.slice(0, 1), game }
  if (wn === 'behind3') return { k: 'wn', mode: 'popup', releases: RELEASES, game }
  if (wn === 'long') return { k: 'wn', mode: 'popup', releases: [LONG, ...RELEASES], game }
  return { k: 'wn', mode: 'history', releases: wn === 'historylong' ? [LONG, ...RELEASES] : RELEASES, game }
}
function WnTable() {
  const rows: [string, Parameters<typeof whatsNewOnHome>[0]][] = [
    ['First-time phone', { seen: null, read: null, available: true }],
    ['One release behind', { seen: 2, read: 2, available: true }],
    ['Seen, not read (dot)', { seen: 3, read: 1, available: true }],
    ['Up to date', { seen: 3, read: 3, available: true }],
    ['Storage blocked', { seen: null, read: null, available: false }],
  ]
  return <div style={{ ...small, width: '100%' }}>{rows.map(([l, s]) => { const d = whatsNewOnHome(s, 3); return <div key={l}>{l}: pop-up {d.popup ? 'yes' : 'no'}, dot {d.unread ? 'yes' : 'no'}</div> })}</div>
}

function Section({ title, children, what }: { title: string; what: string; children: ReactNode }) {
  return (
    <section style={{ marginBottom: 18 }}>
      <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 2px' }}>{title}</h2>
      <p style={{ ...small, margin: '0 0 8px' }}>{what}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{children}</div>
    </section>
  )
}

export default function AppLab() {
  const [show, setShow] = useState<Show | null>(wnFromUrl)
  const close = () => setShow(null)
  const b = (label: string, s: Show) => <button key={label} style={btn} onClick={() => setShow(s)}>{label}</button>

  return (
    <LabPage title="App lab" onBack={() => { window.location.hash = '#/changes' }}>
      <p style={{ ...small, margin: '0 0 14px' }}>Pretend data only: nothing here touches the live database or your name.</p>

      <Section title="The You sheet" what="Home’s round You button opens this. Games and recent games, the empty and error looks, and the developer’s everyone view.">
        {b('With games', { k: 'sheet', demo: { records: MINE, boards: { ...BOARDS, startClosed: true } } })}
        {b('New player (empty)', { k: 'sheet', demo: { records: {} } })}
        {b('Loading', { k: 'sheet', demo: { records: 'loading' } })}
        {b('Couldn’t load', { k: 'sheet', demo: { records: 'error' } })}
        {b('Leaderboards', { k: 'sheet', demo: { records: MINE, boards: BOARDS } })}
        {b('Developer (everyone)', { k: 'sheet', demo: { records: MINE, developer: true, everyone: EVERYONE } })}
        {b('With a DC review', { k: 'sheet', demo: { records: MINE, archives: DC_ARCHIVES } })}
        {b('A past DC game, opened', { k: 'sheet', demo: { records: MINE, archives: DC_ARCHIVES, openReview: 'b3' } })}
      </Section>

      <Section title="The recap after a game" what="A card at the top for 4.5 s once your record is saved, with your running record for that game.">
        {b('You won', { k: 'recap', result: 'win' })}
        {b('You lost', { k: 'recap', result: 'loss' })}
        {b('A draw', { k: 'recap', result: 'draw' })}
        {b('No winner (Two Rooms)', { k: 'recap', result: 'none' })}
      </Section>

      <Section title="Connection" what="Under the top strip while your link is down (after 3 s), then “Reconnected” for 2.5 s. Never over the action tray.">
        {b('Connection lost', { k: 'conn', notice: 'lost' })}
        {b('Reconnected', { k: 'conn', notice: 'back' })}
      </Section>

      <Section title="Errors and loading" what="What a crash in a game’s screens shows (instead of a blank page) and what shows while a game’s screens download.">
        {b('Something broke', { k: 'error' })}
        {b('Loading a game', { k: 'loading' })}
      </Section>

      <Section title="Watching a game" what="What a watcher’s phone shows: one screen for every game, from the public view the host’s phone sends. Roles and hands stay out until the game is over.">
        {b('Skull, mid-round', { k: 'watch', view: 'skull', status: 'live' })}
        {b('Clocktower, 15 at the table', { k: 'watch', view: 'botc', status: 'live' })}
        {b('DC, with the log', { k: 'watch', view: 'dc', status: 'live' })}
        {b('DC, following the turn (real board)', { k: 'watch', view: 'dcBoard', status: 'live' })}
        {b('DC Justice League Dark, real board', { k: 'watch', view: 'dcJld', status: 'live' })}
        {b('Duel, Age II (real board)', { k: 'watch', view: 'duelAge2', status: 'live' })}
        {b('Duel, Age III, late (real board)', { k: 'watch', view: 'duelAge3', status: 'live' })}
        {b('Harmonies, following the turn', { k: 'watch', view: 'harmonies', status: 'live' })}
        {b('Game over (Harmonies)', { k: 'watch', view: 'over', status: 'live' })}
        {b('Game over, roles shown', { k: 'watch', view: 'botcOver', status: 'live' })}
        {b('Open rooms, with games in play', { k: 'rooms', only: false })}
        {b('Open rooms, only games in play', { k: 'rooms', only: true })}
        {b('Finding the table', { k: 'watch', view: null, status: 'connecting' })}
        {b('Host away', { k: 'watch', view: null, status: 'waiting' })}
        {b('Watching turned off', { k: 'watch', view: null, status: 'off' })}
        {b('Room closed', { k: 'watch', view: null, status: 'gone' })}
        {b('Already 8 watching', { k: 'watch', view: null, status: 'full' })}
      </Section>

      <Section title="Someone is watching" what="The eye chip over a started game, top right. Players see it while someone watches; the host always has it, and its sheet holds the switch.">
        {b('Player: 2 watching', { k: 'chip', watchers: 2, off: false, isHost: false })}
        {b('Host: 2 watching', { k: 'chip', watchers: 2, off: false, isHost: true })}
        {b('Host: nobody yet', { k: 'chip', watchers: 0, off: false, isHost: true })}
        {b('Host: watching off', { k: 'chip', watchers: 0, off: true, isHost: true })}
      </Section>

      <Section title="The crowd rail" what="What watchers send: chips on the right edge of every player’s screen, between the seat strip and the bottom bar, up to three (two at 375 × 667). The same emote again merges as x2, x3. The picker is what a watcher sees. Pretend room: nothing is sent.">
        {b('In a DC game', { k: 'crowd', dc: true, auto: false })}
        {b('In another game (lamp)', { k: 'crowd', dc: false, auto: false })}
        {b('Plays a burst by itself (DC)', { k: 'crowd', dc: true, auto: true })}
        {b('Plays a burst by itself (lamp)', { k: 'crowd', dc: false, auto: true })}
      </Section>

      <Section title="What’s new" what="The app-wide changelog: the pop-up on Home when a phone is behind, and the history from Home’s star button. Pretend storage: nothing is written.">
        {b('Pop-up (one behind)', { k: 'wn', mode: 'popup', releases: RELEASES.slice(0, 1), game: 'all' })}
        {b('Pop-up (three behind)', { k: 'wn', mode: 'popup', releases: RELEASES, game: 'all' })}
        {b('History', { k: 'wn', mode: 'history', releases: RELEASES, game: 'all' })}
        {b('History: DC only', { k: 'wn', mode: 'history', releases: RELEASES, game: 'dc' })}
        {b('Long release (stress)', { k: 'wn', mode: 'popup', releases: [LONG, ...RELEASES], game: 'all' })}
        <WnTable />
      </Section>

      <SimPanel />


      {show?.k === 'sheet' && <Stage onClose={close}><ProfileSheet demo={show.demo} onClose={close} /></Stage>}
      {show?.k === 'recap' && (
        <Stage onClose={close} note="The card shows for 4.5 s.">
          <RecapBanner id={show.result + Date.now()} onDone={() => {}} {...recapText('Skull', summarizeByGame(MINE).find(l => l.game === 'skull'), show.result)} />
        </Stage>
      )}
      {show?.k === 'conn' && <Stage onClose={close} note="The bar sits just under where the top strip is."><ConnectionBar notice={show.notice} /></Stage>}
      {show?.k === 'error' && (
        <Stage onClose={close}>
          <div style={{ padding: '120px 24px 0' }}><ErrorState title="Something broke" next="Reload to try again." actionLabel="Reload" onAction={close} /></div>
        </Stage>
      )}
      {show?.k === 'watch' && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100 }}>
          <SpectateTable view={show.view ? WATCH_VIEWS[show.view] : null} code="LAB234" status={show.status} watchers={show.status === 'live' ? 3 : 0} onLeave={close} />
        </div>
      )}
      {show?.k === 'rooms' && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100 }}>
          <OpenRoomsView rooms={[...LAB_ROOMS].sort(roomOrder).filter(r => !show.only || r.live)} width={Math.min(viewW(), 480)} onBack={close} onPick={close} onEnterCode={close} onWatch={close} />
        </div>
      )}
      {show?.k === 'wn' && (
        <WhatsNewSheet mode={show.mode} releases={show.releases} initialGame={show.game} onClose={close} onRead={() => {}}
          onSeeAll={() => setShow({ k: 'wn', mode: 'history', releases: RELEASES, game: 'all' })} />
      )}
      {show?.k === 'chip' && <ChipStage show={show} onClose={close} />}
      {show?.k === 'crowd' && <CrowdStage dc={show.dc} auto={show.auto} onClose={close} />}
      {show?.k === 'loading' && <Stage onClose={close}><div style={{ padding: '40vh 24px 0', textAlign: 'center', ...T.lead, color: C.smoke }} role="status">Loading…</div></Stage>}
    </LabPage>
  )
}

/** The rail over a pretend table: a seat strip on top, a bar at the bottom, and buttons that send each emote into it. */
function CrowdStage({ dc, auto, onClose }: { dc: boolean; auto: boolean; onClose: () => void }) {
  const cb = useRef<((b: CrowdBurst) => void) | null>(null)
  const feed = useCallback((on: (b: CrowdBurst) => void) => { cb.current = on; return () => { cb.current = null } }, [])
  const fire = useCallback((e: CrowdEmote) => cb.current?.({ from: 'lab', e, at: Date.now() }), [])
  useEffect(() => {
    if (!auto) return
    const seq: CrowdEmote[] = ['pow', 'haha', 'gg', 'gg', 'gg', 'wow', 'oof', 'clutch', 'boo', 'popcorn']
    const ts = seq.map((e, i) => window.setTimeout(() => fire(e), 500 + i * 350))
    return () => ts.forEach(clearTimeout)
  }, [auto, fire])
  const top = 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 10px)'
  return (
    <GameThemeProvider flavor={dc ? null : getGame('skull')!}>
      <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: dc ? '#2b2119' : '#241c16', color: C.chalk }}>
        <div data-talk-strip style={{ position: 'absolute', left: 12, right: 12, top, height: 36, borderRadius: 18, background: 'rgba(255,255,255,.12)' }} />
        <div data-dc={dc ? 'bottomBar' : undefined} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 102, background: dc ? '#1d1712' : '#191511' }} />
        <CrowdRail room="LAB" dc={dc} feed={feed} />
        <div style={{ position: 'absolute', left: 16, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 120px)', display: 'flex', flexWrap: 'wrap', gap: 6, maxWidth: 240 }}>
          {CROWD_EMOTES.map(e => <button key={e} style={{ ...btn, minHeight: 44 }} onClick={() => fire(e)}>{e}</button>)}
        </div>
        <div style={{ position: 'absolute', left: 16, top: `calc(${top} + 52px)` }}><CrowdPicker room="LAB" dc={dc} inline={dc} send={() => undefined} /></div>
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 16px)', display: 'flex', justifyContent: 'center' }}>
          <button style={{ ...btn, minWidth: 140 }} onClick={onClose}>Close</button>
        </div>
      </div>
    </GameThemeProvider>
  )
}

/** The chip over a pretend game; the host's switch works here (on this page only). */
function ChipStage({ show, onClose }: { show: { watchers: number; off: boolean; isHost: boolean }; onClose: () => void }) {
  const [off, setOff] = useState(show.off)
  return (
    <Stage onClose={onClose} note="Tap the eye in the top strip for the sheet.">
      <WatchHost active watchers={off ? 0 : show.watchers} off={off} isHost={show.isHost} onSet={on => setOff(!on)}>
        <RoomCodeContext.Provider value="KQXM"><TopStrip phase="Round 4 · Discussion" clock={{ secondsLeft: 184 }} /></RoomCodeContext.Provider>
      </WatchHost>
    </Stage>
  )
}

// ── The DC simulator, in the browser ───────────────────────────────────────────

interface SimRow { text: string }

function SimPanel() {
  const [set, setSet] = useState<'base' | 'wol'>('base')
  const [policy, setPolicy] = useState<'random' | 'greedy' | 'heuristic'>('greedy')
  const [games, setGames] = useState(30)
  const [busy, setBusy] = useState(false)
  const [rows, setRows] = useState<SimRow[]>([])

  async function run() {
    setBusy(true); setRows([{ text: 'Starting…' }])
    const [{ runGame }, { metricsOf }, { RANDOM }, { GREEDY }, { HEURISTIC }, { reportOf }] = await Promise.all([
      import('../sim/dc/runGame'), import('../sim/dc/metrics'), import('../sim/dc/policies/random'),
      import('../sim/dc/policies/greedy'), import('../sim/dc/policies/heuristic'), import('../sim/dc/report'),
    ])
    const bot = { random: RANDOM, greedy: GREEDY, heuristic: HEURISTIC }[policy]
    const recs: Awaited<ReturnType<typeof runGame>>[] = []
    for (let g = 0; g < games; g++) {
      recs.push(runGame({ set, players: 2 + (g % 3), seed: 1, game: g, bots: [bot], roundTripEvery: 0 }))
      if (g % 3 === 2) { setRows([{ text: `Played ${g + 1} of ${games}…` }]); await new Promise(r => setTimeout(r, 0)) }
    }
    const m = metricsOf(recs)
    const pct = (x: number) => `${(100 * x).toFixed(0)}%`
    const out: SimRow[] = [
      { text: `${m.games} games, ${m.finished} finished. Ends: ${Object.entries(m.endReasons).map(([k, v]) => `${k} ${v}`).join(', ')}.` },
      { text: `Each player had ${m.turnsEach.avg.toFixed(1)} turns on average (${m.turnsEach.min.toFixed(0)} to ${m.turnsEach.max.toFixed(0)}); the winner averaged ${m.winnerVpAvg.toFixed(0)} VP.` },
      { text: `Wins by seat: ${m.bySeat.map((r, i) => `${i + 1}: ${pct(r.winRate)}`).join('  ')}` },
      ...Object.entries(m.byHero).sort((x, y) => y[1].winRate - x[1].winRate).slice(0, 8).map(([h, r]) => ({ text: `${h.replace(/^wlh/, '').replace(/([a-z])([A-Z])/g, '$1 $2')}: ${pct(r.winRate)} of ${r.games}` })),
    ]
    const flags = reportOf(recs)
    out.push({ text: flags.length ? `Flagged (this policy alone): ${flags.map(f => `${f.what} ${f.key}`).join(', ')}` : 'Nothing flagged. A real run is 1000 games with two policies: npm run sim -- --report.' })
    setRows(out); setBusy(false)
  }

  const sel = (label: string, value: string, set_: (v: string) => void, opts: string[]) => (
    <label style={{ ...small, display: 'flex', flexDirection: 'column', gap: 2 }}>{label}
      <select value={value} onChange={e => set_(e.target.value)} style={{ minHeight: 44, borderRadius: 8, fontSize: 14, padding: '0 8px' }}>{opts.map(o => <option key={o}>{o}</option>)}</select>
    </label>
  )
  return (
    <section style={{ marginBottom: 18 }}>
      <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 2px' }}>DC simulator</h2>
      <p style={{ ...small, margin: '0 0 8px' }}>Bots play whole games of the base set or War of Light, 2 to 4 players, right here. It reports rates and never changes a card. Greedy buys the Super-Villain whenever it can; random can stall War of Light (stalls are counted, not played forever).</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
        {sel('Set', set, v => setSet(v as 'base' | 'wol'), ['base', 'wol'])}
        {sel('Policy', policy, v => setPolicy(v as 'random' | 'greedy' | 'heuristic'), ['greedy', 'heuristic', 'random'])}
        {sel('Games', String(games), v => setGames(Number(v)), ['10', '30', '60'])}
        <button style={btn} onClick={run} disabled={busy}>{busy ? 'Running…' : 'Run'}</button>
      </div>
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>{rows.map((r, i) => <div key={i}>{r.text}</div>)}</div>
    </section>
  )
}
