// What a watcher is shown (docs/spectate-leaderboards-plan.md): the host's phone writes this small view to
// `spectate/<code>/view`, and a watcher reads only that, never the room. It holds what someone standing at the table
// with nobody's phone in their hand would see; everything else stays out until the game is over.
//
// THE RULE OF THIS FILE: a view is built field by field from named, public fields. Never spread a state, a player or
// any part of one into it, and never copy an object whole. A new field in a game's state is then hidden until someone
// adds it here on purpose, and publicView.test.ts plants a marker in every secret field to prove none gets through.
// Pure: no Firebase, no clock (the caller passes `now`). No `undefined` anywhere (Firebase refuses it): keys are left out.
import type { GameKey, GameStates } from '../../hooks/gameDefs'
import type { GameEvent, GameState } from '../../types/game'
import type { FAGameState } from '../../types/fakeArtist'
import type { SkullGameState } from '../../types/skull'
import type { WOEGameState, WOETeamId } from '../../types/whatOnEarth'
import { WOE_TEAM_LABELS } from '../../types/whatOnEarth'
import type { SpyfallGameState } from '../../types/spyfall'
import type { TRBGameState } from '../../types/twoRooms'
import type { HarmoniesState } from '../../types/harmonies'
import type { DuelState } from '../../types/duel'
import type { DcState } from '../../types/dc'
import type { LotrState } from '../../types/lotr'
import type { WingspanState } from '../../types/wingspan'
import { scoreWingspanPlayer, wingspanWinners } from '../wingspan/wingspanScore'
import type { TendState } from '../../types/tend'
import type { HeatState } from '../../types/heat'
import type { LlState } from '../../types/lastLight'
import type { CrState } from '../../types/crucible'
import { crCard } from '../../data/crucible'
import { winners as crWinners } from '../crucible/crucibleLogic'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import { finalScores } from '../tend/tendRound'
import { ROLES } from '../../data/roles'
import { dcCard, dcHero } from '../../data/dcCards'
import { harmoniesWinners, scorePlayer } from '../harmoniesScore'
import { encodeHarmonies } from './boards/harmonies'
import type { HarmoniesBoard } from './boards/harmonies'
import { encodeDc } from './boards/dc'
import type { DcBoard } from './boards/dc'
import { encodeDuel } from './boards/duel'
import type { DuelBoard } from './boards/duel'
import { encodeLotr } from './boards/lotr'
import type { LotrBoard } from './boards/lotr'
import { scoreFor } from '../duelLogic'
import { SPY_WINS } from '../records/adapters'

/** One seat, as the table sees it. Keys are `s0`, `s1`… in seat order: a watcher never learns a player's id. */
export interface SpectateSeat {
  name: string
  host?: true
  /** the phone is away */
  away?: true
  bot?: true
  /** dead, eliminated or voted out */
  out?: true
  score?: number
  /** a team, side or room everyone at the table can see */
  side?: string
  /** one short line of public standing ("Hand 5 · Deck 12") */
  note?: string
  /** only once the game is over */
  role?: string
  won?: true
}

export interface SpectateResult {
  title: string
  detail?: string
  lines?: string[]
}

export interface SpectateView {
  v: 1
  game: GameKey
  /** the script, set or mode */
  variant?: string
  phase: string
  /** what is happening, in a line */
  status: string
  /** when the host's phone built it */
  at: number
  seats: Record<string, SpectateSeat>
  order: string[]
  /** the seat whose turn it is */
  turn?: string
  round?: number
  timerEndsAt?: number
  log?: string[]
  /** set once the game (or, in Spyfall, the round) is over: from then on nothing is hidden */
  result?: SpectateResult
  /** a game's public table, for the watcher's real board (see utils/spectate/boards/); absent for games without one */
  board?: HarmoniesBoard | DcBoard | DuelBoard | LotrBoard
}

export const SPECTATE_NAME_MAX = 40
export const SPECTATE_LINE_MAX = 160
export const SPECTATE_LOG_MAX = 12

const cut = (s: unknown, n = SPECTATE_LINE_MAX): string => String(s ?? '').slice(0, n)
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const listOf = (names: string[]): string =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

interface PublicPlayer { name?: unknown; isHost?: unknown; connected?: unknown; bot?: unknown }

/** The table: each seat's key and the four things every game shows about it (name, host, away, bot). */
interface Table {
  ids: string[]
  key: Record<string, string>
  seats: Record<string, SpectateSeat>
  order: string[]
  name: (id: string | null | undefined) => string
  seat: (id: string | null | undefined) => SpectateSeat | undefined
}

function tableOf(st: { players?: Record<string, unknown>; seatOrder?: string[] }): Table {
  const players = (st.players ?? {}) as Record<string, PublicPlayer>
  const inOrder = (Array.isArray(st.seatOrder) ? st.seatOrder : []).filter(id => players[id])
  const ids = [...inOrder, ...Object.keys(players).filter(id => !inOrder.includes(id))]
  const key: Record<string, string> = {}
  const seats: Record<string, SpectateSeat> = {}
  const order: string[] = []
  ids.forEach((id, i) => {
    const p = players[id]
    const seat: SpectateSeat = { name: cut(p.name, SPECTATE_NAME_MAX) || 'Player' }
    if (p.isHost === true) seat.host = true
    if (p.connected === false) seat.away = true
    if (p.bot) seat.bot = true
    key[id] = `s${i}`
    seats[key[id]] = seat
    order.push(key[id])
  })
  return {
    ids, key, seats, order,
    name: id => (id && key[id] ? seats[key[id]].name : 'Someone'),
    seat: id => (id && key[id] ? seats[key[id]] : undefined),
  }
}

/** The parts every view has; each game then adds its own. */
function start(game: GameKey, phase: string, t: Table, now: number, status: string): SpectateView {
  return { v: 1, game, phase: cut(phase, 24), status: cut(status), at: now, seats: t.seats, order: t.order }
}

function setTurn(view: SpectateView, t: Table, id: string | null | undefined) {
  if (id && t.key[id]) view.turn = t.key[id]
}

function setTimer(view: SpectateView, endsAt: number | null | undefined) {
  if (typeof endsAt === 'number' && Number.isFinite(endsAt) && endsAt > 0) view.timerEndsAt = endsAt
}

function setResult(view: SpectateView, title: string, detail?: string | null, lines?: string[]) {
  const result: SpectateResult = { title: cut(title) }
  if (detail) result.detail = cut(detail, 300)
  const kept = (lines ?? []).filter(Boolean).map(l => cut(l))
  if (kept.length) result.lines = kept
  view.result = result
}

const LOBBY = 'In the lobby'

// ── Blood on the Clocktower (Trouble Brewing, Bad Moon Rising, Prey) ────────────────────────────────────────────
// Public: who is alive, ghost votes spent, the day, nominations and votes (hands in the air), and the Game log, which
// the engine keeps as "only what the whole table saw". Hidden until the end: every character, night information,
// bluffs, who is poisoned, drunk or protected, who acts at night, and each script's private state.

function botcLogLine(e: GameEvent, t: Table): string | null {
  const when = `${e.phase === 'night' ? 'Night' : 'Day'} ${e.n}`
  switch (e.t) {
    case 'nightDeaths': {
      const names = (e.deaths ?? []).map(id => t.name(id))
      return `${when}: ${names.length ? `${listOf(names)} died` : 'nobody died'}`
    }
    case 'nomination':
      return `${when}: ${t.name(e.nominatorId)} nominated ${t.name(e.nomineeId)}, ${plural((e.votes ?? []).length, 'vote')} of ${e.needed} needed`
    case 'execution':
      return `${when}: ${t.name(e.id)} was executed${e.survived ? ' and survived' : ''}`
    case 'noExecution':
      return `${when}: nobody was executed`
    case 'slayer':
      return `${when}: ${t.name(e.shooterId)} shot ${t.name(e.targetId)}${e.killed ? ', who died' : ' and nothing happened'}`
    case 'virgin':
      return `${when}: ${t.name(e.nominatorId)} nominated ${t.name(e.virginId)} and was executed at once`
    case 'moonchild':
      return `${when}: the Moonchild chose ${t.name(e.targetId)}`
    default:
      return null
  }
}

function botcView(st: GameState, now: number): SpectateView {
  const t = tableOf(st)
  const night = st.phase === 'night' || st.phase === 'firstNight'
  const open = Object.values(st.nominations ?? {}).find(n => n && !n.complete)
  const status =
    st.phase === 'lobby' ? LOBBY
    : st.phase === 'roleReveal' ? 'Everyone is reading their character'
    : night ? (st.nightResolved ? 'Dawn' : `Night ${st.dayNumber + 1}`)
    : st.phase === 'day'
      ? (open
        ? `Day ${st.dayNumber}: ${t.name(open.nominatorId)} nominates ${t.name(open.nominatedId)}, ${plural((open.votes ?? []).length, 'vote')}`
        : `Day ${st.dayNumber}`)
    : 'Game over'
  const view = start('botc', st.phase, t, now, status)
  view.variant = cut(st.script, 32)
  view.round = st.dayNumber
  const started = st.phase !== 'lobby' && st.phase !== 'roleReveal'
  for (const id of t.ids) {
    const p = st.players[id]
    const seat = t.seats[t.key[id]]
    if (started && !p.alive) {
      seat.out = true
      seat.note = p.ghostVoteUsed ? 'Dead · ghost vote used' : 'Dead · has a ghost vote'
    }
  }
  if (st.phase === 'day') setTimer(view, st.dayTimerPausedMs == null ? st.dayTimerEndsAt : null)
  else if (night) setTimer(view, st.nightResolved ? st.dawnTimerEndsAt : st.nightTimerEndsAt)
  if (started) {
    const lines = (st.eventLog ?? []).map(e => botcLogLine(e, t)).filter((l): l is string => !!l).map(l => cut(l))
    if (lines.length) view.log = lines.slice(-SPECTATE_LOG_MAX)
  }
  if (st.phase === 'ended' && st.winner) {
    for (const id of t.ids) {
      const p = st.players[id]
      const def = ROLES[p.role]
      if (!def) continue
      const seat = t.seats[t.key[id]]
      const evil = p.role === 'goon' ? !!st.goonIsEvil : def.alignment === 'evil'
      seat.role = cut(def.name, 40)
      seat.side = evil ? 'Evil' : 'Good'
      if (evil === (st.winner === 'evil')) seat.won = true
    }
    setResult(view, st.winner === 'good' ? 'Good wins' : 'Evil wins', st.winReason)
  }
  return view
}

// ── A Fake Artist Goes to New York ─────────────────────────────────────────────────────────────────────────────
// Public: the category (the fake artist is told it too), whose line it is, how far the drawing has got, the points.
// Hidden until the end: the word, who the fake artist is, the guess, and who voted for whom.

function fakeArtistView(st: FAGameState, now: number): SpectateView {
  const t = tableOf(st)
  const total = st.drawTotalSteps ?? st.drawOrder.length
  const votes = st.votes ?? {}
  const category = st.category ? `Category: ${st.category}` : ''
  const status =
    st.phase === 'lobby' ? LOBBY
    : st.phase === 'wordReveal' ? `Everyone is reading the word${category ? ` · ${category}` : ''}`
    : st.phase === 'drawing' ? `Drawing, line ${Math.min(st.drawStep + 1, Math.max(total, 1))} of ${Math.max(total, 1)}${category ? ` · ${category}` : ''}`
    : st.phase === 'reveal' ? 'Everyone is writing down a guess'
    : st.phase === 'voting' ? `Voting for the fake artist: ${Object.keys(votes).length} of ${t.ids.length} in`
    : 'Game over'
  const view = start('fakeArtist', st.phase, t, now, status)
  for (const id of t.ids) {
    const points = st.players[id].points
    if (typeof points === 'number') t.seats[t.key[id]].score = points
  }
  if (st.phase === 'drawing' && st.drawOrder.length) setTurn(view, t, st.drawOrder[st.drawStep % st.drawOrder.length])
  setTimer(view, st.phase === 'drawing' ? st.drawTimerEndsAt : st.phase === 'reveal' ? st.guessTimerEndsAt : st.phase === 'voting' ? st.voteTimerEndsAt : null)
  if (st.phase === 'ended' && st.winner) {
    for (const id of t.ids) {
      const seat = t.seats[t.key[id]]
      const fake = id === st.fakeArtistId
      seat.role = fake ? 'Fake artist' : 'Artist'
      if ((st.winner === 'fakeArtist') === fake) seat.won = true
      if (votes[id]) seat.note = `Voted for ${t.name(votes[id])}`
    }
    setResult(view, st.winner === 'fakeArtist' ? 'The fake artist wins' : 'The artists win', st.winReason, [
      `The word was ${st.word}`,
      `The fake artist was ${t.name(st.fakeArtistId)}`,
      st.fakeArtistGuess ? `Their guess: ${st.fakeArtistGuess}` : '',
    ])
  }
  return view
}

// ── Skull ──────────────────────────────────────────────────────────────────────────────────────────────────────
// Public: how many coasters each player holds and has put down, how many of those are turned over (a turned one is a
// flower, or the round is over), the bid, who passed, rounds won. Hidden: which coaster is which, in a hand or a stack.

function skullView(st: SkullGameState, now: number): SpectateView {
  const t = tableOf(st)
  const flipped = st.flippedCounts ?? {}
  const flippedAll = Object.values(flipped).reduce((a, n) => a + (typeof n === 'number' ? n : 0), 0)
  const over = !!st.winner
  const status =
    st.phase === 'lobby' ? LOBBY
    : over ? 'Game over'
    : st.phase === 'placing' ? `Round ${st.round}: putting coasters down`
    : st.phase === 'bidding' ? (st.currentBid > 0 ? `Round ${st.round}: ${t.name(st.highBidderId)} bids ${st.currentBid}` : `Round ${st.round}: the bidding opens`)
    : st.phase === 'flipping' ? `Round ${st.round}: ${t.name(st.highBidderId)} is turning ${st.currentBid} over, ${flippedAll} so far`
    : st.phase === 'roundEnd'
      ? (st.roundResult === 'success' ? `Round ${st.round}: ${t.name(st.roundWinnerId)} made the bid`
        : st.roundResult === 'skull' ? `Round ${st.round}: ${t.name(st.highBidderId)} turned over ${t.name(st.skullOwnerId)}'s skull`
        : `Round ${st.round} is over`)
    : `Round ${st.round}`
  const view = start('skull', st.phase, t, now, status)
  view.round = st.round
  for (const id of t.ids) {
    const p = st.players[id]
    const seat = t.seats[t.key[id]]
    seat.score = p.tokens
    if (p.eliminated) { seat.out = true; seat.note = 'Out' }
    else if (st.phase !== 'lobby') {
      const up = flipped[id] ?? 0
      // once a round is over, only the total: the coaster a player loses comes out of the hand or the stack by its kind,
      // so the split would say which kind they threw away (it stays face down at a real table)
      seat.note = st.phase === 'roundEnd' || over
        ? plural(p.hand.length + p.stack.length, 'coaster')
        : [`${p.hand.length} in hand`, `${p.stack.length} down`, up ? `${up} turned over` : '', st.phase === 'bidding' && p.passed ? 'passed' : ''].filter(Boolean).join(' · ')
    }
  }
  if (!over && st.phase !== 'lobby' && st.phase !== 'roundEnd') setTurn(view, t, st.currentTurnId)
  if (over) {
    const w = t.seat(st.winner)
    if (w) w.won = true
    setResult(view, `${t.name(st.winner)} wins`)
  }
  return view
}

// ── What On Earth Are You Talking About? ───────────────────────────────────────────────────────────────────────
// Public: the scores, the teams and their places on the track, who the Aliens are, how many they've had guessed, the
// clock. Hidden: the concept being described and the deck.

function woeView(st: WOEGameState, now: number): SpectateView {
  const t = tableOf(st)
  const teams = st.mode === 'teams' ? st.teams : null
  const teamOf = (id: string): WOETeamId | null =>
    teams ? ((Object.keys(teams) as WOETeamId[]).find(k => (teams[k]?.memberIds ?? []).includes(id)) ?? null) : null
  const aliens: string[] = []
  if (st.phase === 'playing') {
    if (teams) {
      const cur = st.currentTeamId ? teams[st.currentTeamId] : null
      if (cur && cur.memberIds?.length) aliens.push(cur.memberIds[cur.alienIndex % cur.memberIds.length])
      if (st.activeInvasion) aliens.push(st.activeInvasion.invaderPlayerId)
    } else aliens.push(...(st.alienIds ?? []))
  }
  const status =
    st.phase === 'lobby' ? LOBBY
    : st.phase === 'ended' ? 'Game over'
    : teams
      ? (st.activeAbduction ? 'Abduction: both Aliens race for the same concept'
        : st.activeInvasion ? `${WOE_TEAM_LABELS[st.activeInvasion.invadingTeamId]} team is invading`
        : st.currentTeamId ? `${WOE_TEAM_LABELS[st.currentTeamId]} team's turn${st.finalRoundTriggered ? ' · last turn' : ''}` : 'Playing')
      : st.isTiebreaker ? 'Tiebreaker'
      : `Turn ${st.turnIndex + 1}${st.triggeredAtTurnIndex != null ? ' · last lap' : ''} · first to ${st.targetScore}`
  const view = start('whatOnEarth', st.phase, t, now, status)
  view.variant = st.mode
  for (const id of t.ids) {
    const p = st.players[id]
    const seat = t.seats[t.key[id]]
    const team = teamOf(id)
    seat.score = team && teams ? teams[team].position : p.score
    if (team) seat.side = WOE_TEAM_LABELS[team]
    if (aliens.includes(id)) {
      const got = st.alienGuessCounts?.[id]
      seat.note = typeof got === 'number' && !teams ? `Alien · ${got} guessed` : 'Alien'
    }
  }
  if (aliens.length) setTurn(view, t, aliens[0])
  if (st.phase === 'playing' && !st.turnResolved) setTimer(view, st.turnTimerEndsAt)
  if (st.phase === 'ended') {
    const winners = (st.winnerIds ?? []).filter(id => t.key[id])
    for (const id of winners) t.seats[t.key[id]].won = true
    setResult(view, winners.length ? `${listOf(winners.map(id => t.name(id)))} ${winners.length === 1 ? 'wins' : 'win'}` : 'Game over', st.winReason)
  }
  return view
}

// ── Spyfall ────────────────────────────────────────────────────────────────────────────────────────────────────
// Public: the scores, the clock, that a vote has been called and by whom. Hidden until the round is over: the
// location, who the Spy is, everyone's role there, and who is voting for whom. The round's result shows it all.

const SPYFALL_TITLES: Record<string, string> = {
  spyCaught: 'The Spy was caught',
  spyEscapedVote: 'The wrong player was accused',
  spyGuessedRight: 'The Spy guessed the location',
  spyGuessedWrong: 'The Spy guessed wrong',
  timeExpired: 'Time ran out',
}

function spyfallView(st: SpyfallGameState, now: number): SpectateView {
  const t = tableOf(st)
  const round = st.currentRound
  const result = st.phase === 'playing' ? st.roundResult : null
  const status =
    st.phase === 'lobby' ? LOBBY
    : st.phase === 'locations' ? 'Choosing the locations'
    : result ? 'The round is over'
    : st.activeVote ? `${t.name(st.activeVote.callerPlayerId)} called a vote`
    : round ? (round.timerEndsAt ? 'Questions and answers' : 'Everyone is choosing a role') : 'Between rounds'
  const view = start('spyfall', st.phase, t, now, status)
  view.variant = st.locationMode
  for (const id of t.ids) t.seats[t.key[id]].score = st.players[id].score
  if (!result) setTimer(view, st.activeVote ? st.activeVote.deadline : round?.timerEndsAt)
  if (result) {
    const spyWon = SPY_WINS.has(result.kind)
    for (const id of t.ids) {
      const seat = t.seats[t.key[id]]
      const spy = id === result.spyId
      seat.role = spy ? 'Spy' : cut(round?.roleAssignments?.[id] || 'Not the Spy', 40)
      if (spy === spyWon) seat.won = true
    }
    setResult(view, SPYFALL_TITLES[result.kind] ?? 'The round is over', spyWon ? 'The Spy wins the round' : 'The Spy loses the round', [
      `The Spy was ${t.name(result.spyId)}`,
      `The location was ${result.location}`,
      result.kind === 'spyGuessedWrong' ? `The Spy guessed ${result.guess}` : '',
      result.kind === 'spyEscapedVote' ? `${t.name(result.accusedId)} was accused` : '',
    ])
  }
  return view
}

// ── Two Rooms and a Boom ───────────────────────────────────────────────────────────────────────────────────────
// Public: which room each player started in, the round and its clock. Hidden, even at the end: every team and role.
// The app never learns who won and the cards are turned over at the table (after the Gambler's guess), so the view
// has nothing to reveal that the table hasn't chosen to.

function twoRoomsView(st: TRBGameState, now: number): SpectateView {
  const t = tableOf(st)
  const status =
    st.phase === 'lobby' ? LOBBY
    : st.phase === 'ended' ? 'Game over'
    : st.roundIndex < 0 ? 'Everyone is reading their role'
    : `Round ${st.roundIndex + 1} of 3${st.roundTimerEndsAt ? '' : ' · swapping hostages'}`
  const view = start('twoRooms', st.phase, t, now, status)
  if (st.phase === 'playing' && st.roundIndex >= 0) view.round = st.roundIndex + 1
  for (const id of t.ids) {
    const p = st.players[id]
    const seat = t.seats[t.key[id]]
    if (st.phase === 'playing' && p.room) seat.note = `Started in room ${p.room === 'A' ? 'A' : 'B'}`
  }
  if (st.phase === 'playing') setTimer(view, st.roundTimerEndsAt)
  if (st.phase === 'ended') setResult(view, 'Game over', 'Roles are turned over at the table, and who won is settled there: was the Bomber in the room with the President?')
  return view
}

// ── Harmonies ──────────────────────────────────────────────────────────────────────────────────────────────────
// Everything on the table is open: boards, held cards, the supply. Hidden: the order of the bag and the deck, and the
// two spirits a player is choosing between. Scores follow the room's own "running scores" setting until the end.

function harmoniesView(st: HarmoniesState, now: number): SpectateView {
  const t = tableOf(st)
  const status =
    st.phase === 'lobby' ? LOBBY
    : st.phase === 'spirits' ? 'Everyone is choosing a spirit'
    : st.phase === 'ended' ? 'Game over'
    : `${st.phase === 'lastRound' ? 'Last round' : `Round ${st.round + 1}`} · ${plural(st.bagCount, 'token')} in the bag`
  const view = start('harmonies', st.phase, t, now, status)
  view.variant = st.side
  if (st.phase === 'playing' || st.phase === 'lastRound') { view.round = st.round + 1; setTurn(view, t, st.turn); view.board = encodeHarmonies(st, t.key) }
  const ended = st.phase === 'ended'
  const ending = ended ? harmoniesWinners(st) : null
  for (const id of t.ids) {
    const p = st.players[id]
    const seat = t.seats[t.key[id]]
    if (st.phase === 'lobby' || st.phase === 'spirits') continue
    const tokens = (p.board ?? []).reduce((a, s) => a + (s?.stack?.length ?? 0), 0)
    seat.note = `${plural(tokens, 'token')} placed · ${plural((p.finished ?? []).length, 'card')} finished`
    if (ending) {
      seat.score = ending.totals[id] ?? 0
      if (ending.winners.includes(id)) seat.won = true
    } else if (st.runningScores) seat.score = scorePlayer(st, id).total
  }
  if (ending) {
    const names = ending.winners.filter(id => t.key[id]).map(id => t.name(id))
    setResult(view, names.length ? `${listOf(names)} ${names.length === 1 ? 'wins' : 'win'}` : 'Game over',
      st.endTrigger ? (st.endTrigger.why === 'bag' ? 'The bag ran out' : `${t.name(st.endTrigger.by)} filled their board`) : null)
  }
  return view
}

// ── 7 Wonders Duel ─────────────────────────────────────────────────────────────────────────────────────────────
// Public: coins, cities, Wonders built, progress tokens, the conflict pawn, the Age. Hidden: the face-down cards of
// the structure, the tokens and Wonders still in the box, and Agora's conspiracies.

const DUEL_BY: Record<string, string> = { military: 'military supremacy', science: 'scientific supremacy', politics: 'political supremacy', civilian: 'points' }

function duelView(st: DuelState, now: number): SpectateView {
  const t = tableOf(st)
  const pawn = typeof st.pawn === 'number' ? st.pawn : 0
  const towards = pawn < 0 ? st.seatOrder[0] : st.seatOrder[1]
  const status =
    st.phase === 'lobby' ? LOBBY
    : st.phase === 'draft' ? 'Choosing Wonders'
    : st.phase === 'ended' ? 'Game over'
    : `Age ${st.age}${pawn ? ` · conflict pawn ${Math.abs(pawn)} towards ${t.name(towards)}` : ''}`
  const view = start('duel', st.phase, t, now, status)
  const variant = [st.expansions?.pantheon ? 'pantheon' : '', st.expansions?.agora ? 'agora' : ''].filter(Boolean).join('+')
  if (variant) view.variant = variant
  if (st.phase === 'playing') view.round = st.age
  if (st.phase === 'draft') setTurn(view, t, st.draft?.picker)
  else if (st.phase === 'playing') {
    setTurn(view, t, st.turn)
    const board = encodeDuel(st, t.key)
    if (board) view.board = board
  }
  const civilian = st.phase === 'ended' && st.winner?.by === 'civilian'
  for (const id of t.ids) {
    const p = st.players[id]
    const seat = t.seats[t.key[id]]
    if (st.phase === 'lobby') continue
    const built = (p.wonders ?? []).filter(w => w && w.builtWith).length
    seat.note = [plural(p.coins, 'coin'), plural((p.city ?? []).length, 'card'), plural(built, 'Wonder'), (p.progress ?? []).length ? plural(p.progress.length, 'progress token') : ''].filter(Boolean).join(' · ')
    if (civilian) seat.score = scoreFor(st, id).total
  }
  if (st.phase === 'ended' && st.winner) {
    const w = t.seat(st.winner.id)
    if (w) w.won = true
    setResult(view, st.winner.id ? `${t.name(st.winner.id)} wins` : 'A draw', st.winner.id ? `By ${DUEL_BY[st.winner.by] ?? 'points'}` : null)
  }
  return view
}

// ── The Lord of the Rings: Duel for Middle-earth ───────────────────────────────────────────────────────────────
// Public: each side, coins, the Quest of the Ring, cards played, landmarks, units on the map. Hidden: the face-down
// cards of the chapter, the discard (it is face down), the landmark and token stacks, and choices not yet made.

const LOTR_BY: Record<string, string> = { quest: 'the Quest of the Ring', races: 'the support of the Races', conquest: 'conquering Middle-earth', regions: 'holding the most regions' }

function lotrView(st: LotrState, now: number): SpectateView {
  const t = tableOf(st)
  const status = st.phase === 'lobby' ? LOBBY : st.phase === 'ended' ? 'Game over' : `Chapter ${st.chapter}`
  const view = start('lotr', st.phase, t, now, status)
  if (st.phase === 'playing') {
    view.round = st.chapter
    setTurn(view, t, st.turn)
    const board = encodeLotr(st, t.key)
    if (board) view.board = board
  }
  for (const id of t.ids) {
    const p = st.players[id]
    const seat = t.seats[t.key[id]]
    if (st.phase === 'lobby') continue
    if (p.side) seat.side = p.side === 'fellowship' ? 'Fellowship' : 'Sauron'
    const units = Object.values(st.units ?? {}).reduce((a, r) => a + (r?.[id] ?? 0), 0)
    seat.note = [plural(p.coins, 'coin'), `Quest ${p.quest} of 14`, plural((p.cards ?? []).length, 'card'), plural(units, 'unit'), (p.landmarks ?? []).length ? plural(p.landmarks.length, 'landmark') : ''].filter(Boolean).join(' · ')
  }
  if (st.phase === 'ended' && st.winner) {
    const w = t.seat(st.winner.id)
    if (w) w.won = true
    setResult(view, st.winner.id ? `${t.name(st.winner.id)} wins` : 'A draw', st.winner.id ? `By ${LOTR_BY[st.winner.by] ?? 'points'}` : 'The regions are tied')
  }
  return view
}

// ── The DC Deck-Building Game, its sets ─────────────────────────────────────────────
// Public: each player's Super Hero, how many cards are in their hand, deck and discard pile, whose turn it is, how many
// Super-Villains are left, and cards as they are played, bought or defeated. Hidden until the end: what is in a hand
// or a deck, the main deck's order, the heroes a player is choosing between, prompts and answers, and the score.

const cardName = (inst: string | undefined): string | null => {
  if (!inst) return null
  try { return dcCard(inst.split('#')[0]).name } catch { return null }
}
const heroName = (id: string | undefined): string | null => {
  if (!id) return null
  try { return dcHero(id).name } catch { return null }
}

function dcView(game: 'dc', st: DcState, now: number): SpectateView {
  const t = tableOf(st)
  const left = (st.superVillains ?? []).length
  const status =
    st.phase === 'lobby' ? LOBBY
    : st.phase === 'ended' ? 'Game over'
    : !st.turn ? 'Choosing Super Heroes'
    : `Turn ${st.turnCount ?? 1} · ${plural(left, 'Super-Villain')} left`
  const view = start(game, st.phase, t, now, status)
  view.variant = st.set ?? (st.wol ? (st.wlPool === 'balanced' ? 'wlb' : 'wol') : st.bn ? 'bn' : 'base')
  if (st.phase === 'playing' && st.turn) { setTurn(view, t, st.turn.pid); if (st.turnCount) view.round = st.turnCount; view.board = encodeDc(st, t.key) }
  const kicked = st.kicked ?? []
  for (const id of t.ids) {
    const p = st.players[id]
    const seat = t.seats[t.key[id]]
    if (st.phase === 'lobby') continue
    const hero = heroName(p.hero)
    if (kicked.includes(id)) seat.out = true
    seat.note = [hero ?? '', `Hand ${(p.hand ?? []).length}`, `Deck ${(p.deck ?? []).length}`, `Discard ${(p.discard ?? []).length}`].filter(Boolean).join(' · ')
  }
  if (st.phase === 'playing') {
    const lines: string[] = []
    for (const e of st.log ?? []) {
      if (e.kind !== 'play' && e.kind !== 'buy' && e.kind !== 'defeat' && e.kind !== 'spoils') continue
      const name = cardName(e.card)
      if (!name || !t.key[e.by]) continue
      lines.push(cut(e.kind === 'spoils' ? `${t.name(e.by)} ${e.note === 'weapon' ? 'took' : 'kept'} ${name} as a ${e.note === 'weapon' ? 'weapon' : 'trophy'}`
        : `${t.name(e.by)} ${e.kind === 'play' ? 'played' : e.kind === 'buy' ? 'bought' : 'defeated'} ${name}`))
    }
    if (lines.length) view.log = lines.slice(-SPECTATE_LOG_MAX)
  }
  if (st.phase === 'ended') {
    const winners = (st.winners ?? []).filter(id => t.key[id])
    for (const s of st.scores ?? []) {
      const seat = t.seat(s.pid)
      if (seat) seat.score = s.vp
    }
    for (const id of winners) t.seats[t.key[id]].won = true
    setResult(view, winners.length ? `${listOf(winners.map(id => t.name(id)))} ${winners.length === 1 ? 'wins' : 'win'}` : 'Game over')
  }
  return view
}

// ── Wingspan Pocket ─────────────────────────────────────────────────────────────────────────────────────────────
// Everything a player has is open (Party, Bag, eggs, trained cards), so scores show as they stand. Hidden: the decks.

function wingspanPublicView(st: WingspanState, now: number): SpectateView {
  const t = tableOf(st)
  const status = st.phase === 'lobby' ? LOBBY : st.phase === 'ended' ? 'Game over' : st.finalRound ? 'Final round' : `Round ${st.round + 1}`
  const view = start('wingspan', st.phase, t, now, status)
  view.variant = st.settings?.goals ? 'goals' : 'basic'
  if (st.phase === 'playing') { view.round = st.round + 1; setTurn(view, t, st.turn?.player) }
  const ending = st.phase === 'ended' ? wingspanWinners(st) : null
  for (const id of t.ids) {
    const p = st.players[id]
    const seat = t.seats[t.key[id]]
    if (st.phase === 'lobby') continue
    seat.note = `${plural((p.party ?? []).length, 'Pokémon', 'Pokémon')} · ${plural((p.bag ?? []).length, 'card')} in the Bag`
    seat.score = ending ? ending.totals[id] ?? 0 : scoreWingspanPlayer(st, p).total
    if (ending?.winners.includes(id)) seat.won = true
  }
  if (ending) {
    const names = ending.winners.filter(id => t.key[id]).map(id => t.name(id))
    setResult(view, names.length ? `${listOf(names)} ${names.length === 1 ? 'wins' : 'win'}` : 'Game over',
      st.finalRound ? (st.finalRound.why === 'decks' ? 'The decks ran dry' : `${t.name(st.finalRound.by)} filled their Party`) : null)
  }
  return view
}

// ── Tend ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// Sheets are open on the table in the real game, but a watcher only needs standing: each seat's round progress and
// points so far (stalls, badges, neighbor and the seasons scored), the final totals once the game is over.

function tendPublicView(st: TendState, now: number): SpectateView {
  const t = tableOf(st)
  const round = st.table?.round ?? 1
  const status = st.phase === 'lobby' ? LOBBY : st.phase === 'ended' ? 'Game over' : `Round ${Math.min(round, 12)} of 12`
  const view = start('tend', st.phase, t, now, status)
  view.variant = st.settings?.advanced ? 'advanced' : 'basic'
  if (st.phase === 'playing') view.round = round
  if (st.phase === 'lobby') return view
  const ids = t.ids.filter(id => st.players[id])
  const scores = finalScores(ids.map(id => st.players[id].sheet), ids.map(id => st.players[id].seasonPoints))
  const best = Math.max(...scores.map(s => s.total))
  ids.forEach((id, i) => {
    const seat = t.seats[t.key[id]]
    seat.score = scores[i].total
    if (st.phase === 'playing') seat.note = st.players[id].doneRound >= round ? 'Done this round' : 'Choosing tasks'
    if (st.phase === 'ended' && scores[i].total === best) seat.won = true
  })
  if (st.phase === 'ended') {
    const names = ids.filter((_, i) => scores[i].total === best).map(id => t.name(id))
    setResult(view, `${listOf(names)} ${names.length === 1 ? 'wins' : 'win'}`, null)
  }
  return view
}

// ── Heat ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// The track is open to everyone at the table: a watcher gets each car's place, lap and gear. Hands, decks and the
// cards put down for the round are never shown.

function heatPublicView(st: HeatState, now: number): SpectateView {
  const t = tableOf(st)
  const track = HEAT_TRACKS[st.settings.track]
  const status = st.phase === 'lobby' ? LOBBY : st.phase === 'ended' ? 'Race over' : `${track.name} · round ${st.round}`
  const view = start('heat', st.phase, t, now, status)
  view.variant = st.settings.track
  if (st.phase === 'lobby') return view
  view.round = st.round
  if (st.phase === 'resolve') setTurn(view, t, st.turn?.pid)
  const onTrack = t.ids.filter(id => st.players[id].rank === 0).sort((a, b) => st.players[b].dist - st.players[a].dist || st.players[a].lane - st.players[b].lane)
  for (const id of t.ids) {
    const p = st.players[id]
    const seat = t.seats[t.key[id]]
    const place = p.rank > 0 ? p.rank : st.podium.length + onTrack.indexOf(id) + 1
    seat.score = t.ids.length - place
    if (p.rank > 0) { seat.note = `Finished ${place}`; if (p.rank === 1) seat.won = true }
    else seat.note = `Place ${place} · lap ${Math.min(track.laps, Math.max(1, Math.floor((p.dist - 1) / track.spaces) + 1))} of ${track.laps} · gear ${p.gear}`
  }
  if (st.phase === 'ended') setResult(view, `${t.name(st.podium[0])} wins`, track.name)
  return view
}

// ── Last Light ───────────────────────────────────────────────────────────────────────────────────────────────────
// A co-op run: the foe, the round and the clock are open; hands and decks are not. Everyone wins or loses together.

function lastLightPublicView(st: LlState, now: number): SpectateView {
  const t = tableOf(st)
  const foe = st.fight ? cardName(st.fight.foe) : ''
  const status = st.phase === 'lobby' ? LOBBY : st.phase === 'muster' ? 'Choosing commanders'
    : st.phase === 'won' ? 'The run is won' : st.phase === 'lost' ? 'The light went out'
    : st.phase === 'respite' ? 'The Respite' : `${foe} · round ${st.fight?.round ?? 1} · clock ${st.fight?.clock ?? 0}`
  const view = start('lastLight', st.phase, t, now, status)
  if (st.phase === 'lobby') return view
  if (st.fight) view.round = st.fight.round
  for (const id of t.ids) {
    const p = st.players[id]
    if (!p) continue
    t.seats[t.key[id]].note = p.commander ? `${cardName(p.commander)}${p.cmdCalled ? ' (called)' : ''}` : 'Choosing'
    if (st.phase === 'won') t.seats[t.key[id]].won = true
  }
  if (st.phase === 'won' || st.phase === 'lost') setResult(view, st.phase === 'won' ? 'The team wins' : 'The light went out', `${st.beaten.length} beaten · ${st.escaped.length} got away`)
  return view
}


// ── Crucible ─────────────────────────────────────────────────────────────────────────────────────────────────────
// Open at the table: each alchemist's VP and delivered orders, the essence kept in their Crucible, Apparatus built, the
// Age and whose turn it is, the public orders on the board, and the log (what was recruited, built, delivered). Never
// hands, decks, draft packs, picks or Reserves (private orders live there).

const CR_AGE = ['I', 'II', 'III']

function cruciblePublicView(st: CrState, now: number): SpectateView {
  const t = tableOf(st)
  const age = CR_AGE[Math.max(0, Math.min(2, st.age - 1))]
  const status = st.phase === 'lobby' ? LOBBY : st.phase === 'over' ? 'The last order is in'
    : st.phase === 'draft' ? `Age ${age} · the draft, pick ${st.draftRound + 1}`
    : `Age ${age} · the Brew · ${t.name(st.turn?.pid)}'s turn`
  const view = start('crucible', st.phase, t, now, status)
  if (st.phase === 'lobby') return view
  view.round = st.age
  if (st.phase === 'brew') setTurn(view, t, st.turn?.pid)
  if (st.phase === 'draft') setTimer(view, st.pickEndsAt)
  const vpOf = (id: string) => (st.players[id]?.delivered ?? []).reduce((n, d) => n + (typeof d.vp === 'number' ? d.vp : 0), 0)
  for (const id of t.ids) {
    const p = st.players[id]
    if (!p) continue
    const seat = t.seats[t.key[id]]
    seat.score = vpOf(id)
    const kept = p.pool.ember + p.pool.tide + p.pool.bloom + p.pool.gold
    seat.note = cut(`${plural(p.delivered.length, 'order')} · ${plural(p.apparatus.length, 'apparatus', 'apparatus')} · ${kept} kept`)
  }
  const nameOf = (id: string) => { try { return crCard(id).name } catch { return 'an order' } }
  const board = st.board.map(b => { const c = crCard(b.id); return c.kind === 'commission' ? `On the board: ${c.name}, ${c.vp + b.bonus} VP` : '' }).filter(Boolean)
  const lines = st.log.slice(-Math.max(0, SPECTATE_LOG_MAX - board.length)).map(e => cut(e.by ? `${t.name(e.by)} ${e.t}` : e.t))
  const log = [...board, ...lines].slice(0, SPECTATE_LOG_MAX)
  if (log.length) view.log = log
  if (st.phase === 'over') {
    const first = st.ranking[0]
    const top = vpOf(first)
    const won = crWinners(st)
    for (const id of won) if (t.key[id]) t.seats[t.key[id]].won = true
    setResult(view, won.length > 1 ? `${listOf(won.map(id => t.name(id)))} share the win` : `${t.name(first)} wins`, `${top} VP`, st.ranking.map((id, i) =>
      `${i + 1}. ${t.name(id)}: ${vpOf(id)} VP${st.players[id]?.delivered.length ? ` (${st.players[id].delivered.map(d => nameOf(d.id)).join(', ')})` : ''}`))
  }
  return view
}

/**
 * The public view of a room, from its state as the game's normaliser gives it. Null when there's nothing to show.
 * `now` is stamped on it as `at`.
 */
export function publicView<K extends GameKey>(key: K, state: GameStates[K] | null | undefined, now: number): SpectateView | null {
  if (!state) return null
  switch (key) {
    case 'botc': return botcView(state as GameState, now)
    case 'fakeArtist': return fakeArtistView(state as FAGameState, now)
    case 'skull': return skullView(state as SkullGameState, now)
    case 'whatOnEarth': return woeView(state as WOEGameState, now)
    case 'spyfall': return spyfallView(state as SpyfallGameState, now)
    case 'twoRooms': return twoRoomsView(state as TRBGameState, now)
    case 'harmonies': return harmoniesView(state as HarmoniesState, now)
    case 'duel': return duelView(state as DuelState, now)
    case 'dc': return dcView(key, state as DcState, now)
    case 'lotr': return lotrView(state as LotrState, now)
    case 'wingspan': return wingspanPublicView(state as WingspanState, now)
    case 'tend': return tendPublicView(state as TendState, now)
    case 'heat': return heatPublicView(state as HeatState, now)
    case 'lastLight': return lastLightPublicView(state as LlState, now)
    case 'crucible': return cruciblePublicView(state as CrState, now)
    default: return null
  }
}

/** The view as it's compared between writes: everything but the time it was built. */
export function viewKey(view: SpectateView | null): string {
  if (!view) return ''
  const { at: _at, ...rest } = view
  void _at
  return JSON.stringify(rest)
}
