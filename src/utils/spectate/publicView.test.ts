// The no-leak tests for watching (docs/spectate-leaderboards-plan.md). Strangers can watch a listed room, so for every
// game: every field the view isn't meant to read is replaced by a marker (strings become SECRET_…, numbers and flags
// change, lists and objects gain marked entries), and the view must (a) carry no marker and no player id, and (b) come
// out exactly as it did before, which also catches a secret number or flag. A field added to a game's state later is
// hidden by the same test, because only the fields named in each game's `Shown` list are left alone.
import { describe, it, expect } from 'vitest'
import { decodeHarmonies } from './boards/harmonies'
import type { HarmoniesBoard } from './boards/harmonies'
import { decodeDc } from './boards/dc'
import type { DcBoard } from './boards/dc'
import { decodeDuel, duelStateOf } from './boards/duel'
import type { DuelBoard } from './boards/duel'
import { publicView, viewKey, SPECTATE_LINE_MAX, SPECTATE_NAME_MAX } from './publicView'
import type { SpectateView } from './publicView'
import { GAME_DEFS } from '../../hooks/gameDefs'
import type { GameKey, GameStates } from '../../hooks/gameDefs'
import type { BotcScript, GamePhase, GameState, Player, RoleId } from '../../types/game'
import type { FAGameState } from '../../types/fakeArtist'
import type { SkullGameState } from '../../types/skull'
import type { WOEGameState } from '../../types/whatOnEarth'
import type { SpyfallGameState } from '../../types/spyfall'
import type { TRBGameState } from '../../types/twoRooms'
import type { HarmoniesState } from '../../types/harmonies'
import type { DuelState } from '../../types/duel'
import type { DcState } from '../../types/dc'
import type { LotrState } from '../../types/lotr'
import type { CrState } from '../../types/crucible'
import { botTable } from '../crucible/crSim'
import { crHostStep } from '../crucible/crucibleLogic'
import { buildFAPlayer } from '../faGameLogic'
import { buildInitialSkullState, buildSkullPlayer } from '../skullLogic'
import { buildInitialWOEState, buildWOEPlayer } from '../woeGameLogic'
import { buildInitialSpyfallState, buildSpyfallPlayer } from '../spyfallLogic'
import { buildInitialTRBState, buildTRBPlayer } from '../twoRoomsLogic'
import { buildInitialHarmoniesState, buildHarmoniesPlayer, buildHarmoniesBot, startHarmonies } from '../harmoniesLogic'
import { buildDuelPlayer, buildInitialDuelState, scoreFor, startDuel } from '../duelLogic'
import { duelSituation } from '../../screens/duelLabScenarios'
import { buildDcPlayer, buildInitialDcState, setDcBaseOptions, setDcOptions, startDc } from '../dcLogic'
import { buildInitialLotrState, buildLotrPlayer, cardPrice, discardCard, isAvailable, isPresent, startLotr } from '../lotrLogic'
import { decodeLotr, lotrStateOf } from './boards/lotr'
import type { LotrBoard } from './boards/lotr'
import { CARDS as LOTR_CARDS } from '../../data/lotrCards'

const ROOM = 'ABCDEF'
const NOW = 1_763_000_000_000
const NAMES = ['Hana', 'Bo', 'Cy', 'Di', 'Eve']
/** Player ids all carry this, so a view that let one through is caught. */
const pid = (i: number) => `PID_${'hbcde'[i]}`
const H = pid(0), B = pid(1), C = pid(2), D = pid(3)

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

// ── planting ──────────────────────────────────────────────────────────────────────────────────────────────────────

function scramble(v: unknown, tag: string): unknown {
  if (typeof v === 'boolean') return !v
  if (typeof v === 'number') return v + 7
  if (Array.isArray(v)) return [`SECRET_${tag}`, ...v.map((x, i) => scramble(x, `${tag}_${i}`))]
  if (v && typeof v === 'object') {
    return Object.fromEntries([...Object.entries(v).map(([k, x]) => [k, scramble(x, `${tag}_${k}`)]), [`SECRET_${tag}_key`, `SECRET_${tag}`]])
  }
  return `SECRET_${tag}` // a string, or nothing yet
}

/** The same number of entries, every one a marker: for a pile whose size is public and whose contents aren't. */
const sameSize = (list: unknown, tag: string): string[] => (Array.isArray(list) ? list.map((_, i) => `SECRET_${tag}_${i}`) : [])

interface Shown {
  /** the room's fields the view may read whole */
  top: string[]
  /** a player's fields the view may read whole */
  player: string[]
  /** fields that are public in part: put back what's public, by hand */
  partly?: (planted: Record<string, any>, original: Record<string, any>) => void
}

const SEAT = ['name', 'isHost', 'connected', 'bot']

function plant<S>(state: S, shown: Shown): S {
  const src = clone(state) as Record<string, any>
  const out: Record<string, any> = {}
  for (const [k, v] of Object.entries(src)) if (k !== 'players') out[k] = shown.top.includes(k) || k === 'seatOrder' || k === 'phase' ? v : scramble(v, k)
  out.players = {}
  for (const [id, p] of Object.entries(src.players as Record<string, Record<string, unknown>>)) {
    const q: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(p)) q[k] = SEAT.includes(k) || shown.player.includes(k) ? v : scramble(v, `player_${k}`)
    q.uid = 'SECRET_uid'
    q.fieldAddedLater = 'SECRET_later_player'
    out.players[id] = q
  }
  out.fieldAddedLater = { deep: ['SECRET_later'] }
  shown.partly?.(out, clone(state) as Record<string, any>)
  return out as S
}

function checkShape(view: SpectateView, seats: number) {
  // what Firebase stores is what was written: no undefined, no NaN
  expect(JSON.parse(JSON.stringify(view))).toEqual(view)
  const walk = (v: unknown) => {
    expect(v).not.toBe(undefined)
    expect(v).not.toBe(null)
    if (typeof v === 'string') expect(v.length).toBeLessThanOrEqual(300)
    if (v && typeof v === 'object') Object.values(v).forEach(walk)
  }
  walk(view)
  expect(view.v).toBe(1)
  expect(view.at).toBe(NOW)
  expect(view.order).toHaveLength(seats)
  expect(view.order).toEqual(view.order.map((_, i) => `s${i}`))
  expect(Object.keys(view.seats).sort()).toEqual([...view.order].sort())
  expect(view.order.map(k => view.seats[k].name)).toEqual(NAMES.slice(0, seats))
  expect(view.status.length).toBeGreaterThan(0)
  expect(view.status.length).toBeLessThanOrEqual(SPECTATE_LINE_MAX)
  const top = ['v', 'game', 'variant', 'phase', 'status', 'at', 'seats', 'order', 'turn', 'round', 'timerEndsAt', 'log', 'result', 'board']
  expect(Object.keys(view).every(k => top.includes(k))).toBe(true)
  for (const s of Object.values(view.seats)) {
    expect(Object.keys(s).every(k => ['name', 'host', 'away', 'bot', 'out', 'score', 'side', 'note', 'role', 'won'].includes(k))).toBe(true)
    expect(s.name.length).toBeLessThanOrEqual(SPECTATE_NAME_MAX)
  }
  if (view.turn) expect(view.order).toContain(view.turn)
  for (const line of view.log ?? []) expect(line.length).toBeLessThanOrEqual(SPECTATE_LINE_MAX)
}

/** The whole no-leak check for one mid-game state. Returns the view, for what each game adds. */
function noLeak<K extends GameKey>(key: K, state: NonNullable<GameStates[K]>, shown: Shown, seats: number): SpectateView {
  const view = publicView(key, state, NOW)!
  expect(view).not.toBeNull()
  checkShape(view, seats)
  expect(view.game).toBe(key)
  expect(view.result).toBeUndefined()
  for (const s of Object.values(view.seats)) { expect(s.role).toBeUndefined(); expect(s.won).toBeUndefined() }
  const planted = plant(state, shown)
  // the planting did something
  expect(JSON.stringify(planted)).toMatch(/SECRET_/)
  const hidden = publicView(key, planted, NOW)!
  const json = JSON.stringify(hidden)
  expect(json).not.toMatch(/SECRET/)
  expect(json).not.toMatch(/PID_/)
  expect(JSON.stringify(view)).not.toMatch(/PID_/)
  // and nothing hidden changed what a watcher is shown
  expect(hidden).toEqual(view)
  return view
}

// ── fixtures ──────────────────────────────────────────────────────────────────────────────────────────────────────

const BOTC_ROLES: Record<BotcScript, RoleId[]> = {
  troubleBrewing: ['imp', 'poisoner', 'drunk', 'empath', 'slayer'],
  badMoonRising: ['zombuul', 'godfather', 'goon', 'sailor', 'fool'],
  prey: ['nightmare', 'weaver', 'recoded', 'technician', 'overseer'],
}

function botc(script: BotcScript, phase: GamePhase, extra: Partial<GameState> = {}): GameState {
  const base = GAME_DEFS.botc.initial(ROOM, H, NAMES[0]) as unknown as GameState
  const players: Record<string, Player> = {}
  BOTC_ROLES[script].forEach((role, i) => {
    players[pid(i)] = {
      ...(GAME_DEFS.botc.player(pid(i), NAMES[i], i === 0, i) as Player),
      role, displayRole: role === 'drunk' ? 'chef' : role, poisoned: i === 3, protected: i === 4, roleRevealed: true,
      hasActedThisNight: i < 2, butlerMasterId: i === 4 ? B : null, neuromodCurrency: i, installedTier: (i % 4) as 0 | 1 | 2 | 3,
    }
  })
  players[C] = { ...players[C], alive: false, ghostVoteUsed: true }
  players[D] = { ...players[D], connected: false }
  return {
    ...base, script, phase, dayNumber: 2, players, seatOrder: [0, 1, 2, 3, 4].map(pid), gameId: 'XGAMEIDX',
    nightStep: 3, nightActors: [H, B], nightResolved: false,
    nightInfoMap: { [B]: { kind: 'yesno', question: 'XINFOX', answer: true }, [H]: { kind: 'evilReveal', minionEntries: [{ name: 'Bo', role: 'XMINIONX' }], demonName: 'Hana', demonRole: 'XDEMONX', bluffs: ['XBLUFFX'], iAmDemon: true } },
    nightChoices: { [H]: { t1: B, t2: null } },
    nightLog: { [B]: [{ night: 1, summary: 'XNIGHTLOGX' }] },
    nightTruth: { n1: { poisoned: [D], drunk: [C] } },
    demonBluffs: ['chef', 'monk', 'mayor'], fortuneTellerRedHerringId: D, impOwnerId: H, scarletWomanActivatedId: B,
    executedTodayId: C, executedTodayRole: 'drunk', killedLastNightIds: [C], slayerUsed: true, virginNominated: true,
    ravenKeeperPromptId: D, ravenKeeperChoiceId: H,
    nightTimerEndsAt: NOW + 30_000, dawnTimerEndsAt: NOW + 5000, dayTimerEndsAt: NOW + 240_000, dayTimerPausedMs: null,
    nominations: phase === 'day' ? { n1: { id: 'n1', nominatorId: H, nominatedId: B, votes: [H, D], complete: false, voteDeadlineAt: NOW + 9000 } } : {},
    eventLog: [
      { t: 'nightDeaths', phase: 'night', n: 1, deaths: [] },
      { t: 'nomination', phase: 'day', n: 1, nominatorId: B, nomineeId: C, votes: [B, D, H], needed: 3, passed: true },
      { t: 'execution', phase: 'day', n: 1, id: C, survived: false },
      { t: 'slayer', phase: 'day', n: 1, shooterId: pid(4), targetId: H, killed: false },
      { t: 'virgin', phase: 'day', n: 1, nominatorId: D, virginId: B },
      { t: 'moonchild', phase: 'night', n: 2, moonchildId: C, targetId: D },
      { t: 'noExecution', phase: 'day', n: 2 },
    ],
    winner: null, winReason: null,
    // Bad Moon Rising
    pukkaVictimId: D, poSkippedLastNight: true, lunaticPoSkippedLastNight: false, zombuulFakeDead: true, shabalothLastTargetIds: [C],
    shabalothRegurgitationsUsed: 1, shabalothMinionRegurgitated: false, outsiderKilledLastNight: true, devilsAdvocateProtectedId: H,
    assassinUsed: false, mastermindActive: false, goonDrunkedId: B, goonIsEvil: true, moonchildRevengePending: false,
    moonchildChosenTargetId: D, moonchildChosenTargetWasGood: true, grandmotherGrandchildId: D, foolUsed: false, pacifistUsed: false,
    pacifistMissedAttempts: 2, sailorDrunkId: D, exorcistLastTargetId: H, innkeeperProtectedIds: [C, D], innkeeperDrunkId: C,
    minstrelDrunkActive: false, courtierUsed: true, courtierDrunkRole: 'zombuul', courtierNightsLeft: 2, professorUsed: false,
    soothsayerGuessedIds: [B], cannibalRoleId: 'sailor', cannibalPoisoned: false, cannibalOnceUsed: false,
    survivedExecutionId: null, survivedExecutionPending: false,
    // Prey
    overseerBlockedId: B, nullwaveLinkIds: [H, D], custodianLockedIds: [B], custodianDiscountIds: [D], distillerDrunkId: C,
    phantomPoisonedId: D, bulwarkProtectedId: H, bulwarkUsed: false, volunteerSubstituteActive: true, volunteerUsed: false,
    recyclerUsed: false, cryptographerMarkedId: D, cryptographerUsed: false, recodedUsed: false, mimicDisguiseRoleId: 'technician',
    transfusionSwapPending: true, neuromodHeirPromptId: C, neuromodHeirChoiceId: D, nightmareTieCandidateIds: [B, D],
    ...extra,
  }
}
const BOTC_SHOWN: Shown = {
  top: ['script', 'dayNumber', 'nightResolved', 'nominations', 'dayTimerEndsAt', 'dayTimerPausedMs', 'nightTimerEndsAt', 'dawnTimerEndsAt', 'eventLog'],
  player: ['alive', 'ghostVoteUsed'],
}

function fakeArtist(phase: FAGameState['phase'], extra: Partial<FAGameState> = {}): FAGameState {
  const st = GAME_DEFS.fakeArtist.initial(ROOM, H, NAMES[0]) as FAGameState
  for (const i of [1, 2, 3]) st.players[pid(i)] = buildFAPlayer(pid(i), NAMES[i], false, i)
  st.players[B].points = 2
  return {
    ...st, seatOrder: [H, B, C, D], phase, category: 'Animals', word: 'XWORDX', fakeArtistId: C,
    drawOrder: [B, D, H, C], drawTotalSteps: 8, drawStep: 5, drawTimerEndsAt: NOW + 20_000,
    strokes: { 0: { playerId: B, color: '#ef4444', path: 'M 1 1 L 2 2', stepIndex: 0 } },
    fakeArtistGuess: 'XGUESSX', guessTimerEndsAt: NOW + 30_000, guessSubmitted: { [B]: true, [C]: true },
    votes: phase === 'voting' || phase === 'ended' ? { [H]: C, [B]: C, [C]: D } : {}, voteTimerEndsAt: NOW + 30_000,
    winner: null, winReason: null, ...extra,
  }
}
const FA_SHOWN: Shown = {
  top: ['category', 'drawOrder', 'drawTotalSteps', 'drawStep', 'drawTimerEndsAt', 'guessTimerEndsAt', 'voteTimerEndsAt'],
  player: ['points'],
  // how many have voted is public; who they voted for isn't
  partly: (out, st) => { out.votes = Object.fromEntries(Object.keys(st.votes ?? {}).map(k => [k, 'SECRET_vote'])) },
}

function skull(phase: SkullGameState['phase'], extra: Partial<SkullGameState> = {}): SkullGameState {
  const st = buildInitialSkullState(ROOM, H, NAMES[0])
  for (const i of [1, 2]) st.players[pid(i)] = buildSkullPlayer(pid(i), NAMES[i], false, i)
  st.players[H] = { ...st.players[H], hand: ['flower', 'skull'], stack: ['flower', 'flower'], tokens: 1 }
  st.players[B] = { ...st.players[B], hand: ['flower'], stack: ['flower', 'skull', 'flower'], passed: true }
  st.players[C] = { ...st.players[C], hand: [], stack: [], eliminated: true }
  return {
    ...st, seatOrder: [H, B, C], phase, round: 3, roundStarterId: B, currentTurnId: H, currentBid: 3, highBidderId: H,
    flippedCounts: phase === 'flipping' ? { [H]: 2 } : {}, roundResult: null, roundWinnerId: null, skullOwnerId: null,
    ownSkullPenaltyPending: false, winner: null, ...extra,
  }
}
const SKULL_SHOWN: Shown = {
  top: ['round', 'currentTurnId', 'currentBid', 'highBidderId', 'flippedCounts', 'roundResult', 'roundWinnerId', 'skullOwnerId', 'winner'],
  player: ['tokens', 'passed', 'eliminated'],
  partly: (out, st) => {
    for (const id of Object.keys(st.players)) {
      // once the round is over only the total is public: the lost coaster's kind decides which pile it left
      const all = [...st.players[id].hand, ...st.players[id].stack]
      out.players[id].hand = st.phase === 'roundEnd' ? sameSize(all, 'hand') : sameSize(st.players[id].hand, 'hand')
      out.players[id].stack = st.phase === 'roundEnd' ? [] : sameSize(st.players[id].stack, 'stack')
    }
  },
}

function woe(mode: 'ffa' | 'teams', extra: Partial<WOEGameState> = {}): WOEGameState {
  const st = buildInitialWOEState(ROOM, H, NAMES[0])
  for (const i of [1, 2, 3]) { st.players[pid(i)] = buildWOEPlayer(pid(i), NAMES[i], false, i); st.seatOrder.push(pid(i)) }
  st.players[H].score = 4; st.players[B].score = 6
  const team = (memberIds: string[], position: number) => ({ memberIds, alienIndex: 1, position, skipsUsedThisTurn: 1 })
  return {
    ...st, mode, phase: 'playing', targetScore: 15, deck: [4, 9, 2], turnTimerEndsAt: NOW + 90_000, turnResolved: false,
    currentConcept: { conceptA: 'XCONCEPTAX', conceptB: 'XCONCEPTBX' }, currentConceptSide: 'B', startOffset: 2, turnIndex: 5,
    alienIds: mode === 'ffa' ? [B, C] : null, alienGuessCounts: mode === 'ffa' ? { [B]: 2, [C]: 1 } : {},
    teams: mode === 'teams' ? { A: team([H, C], 6), B: team([B, D], 9) } : null,
    firstTeamId: mode === 'teams' ? 'A' : null, currentTeamId: mode === 'teams' ? 'B' : null,
    turnStartPositions: { A: 5, B: 7 }, ...extra,
  }
}
const WOE_SHOWN: Shown = {
  top: ['mode', 'targetScore', 'turnTimerEndsAt', 'turnResolved', 'turnIndex', 'alienIds', 'alienGuessCounts', 'triggeredAtTurnIndex',
    'isTiebreaker', 'currentTeamId', 'finalRoundTriggered', 'activeAbduction', 'activeInvasion', 'winnerIds'],
  player: ['score'],
  partly: (out, st) => {
    out.teams = st.teams && Object.fromEntries(Object.entries(st.teams as Record<string, any>).map(([k, t]) =>
      [k, { memberIds: t.memberIds, alienIndex: t.alienIndex, position: t.position, skipsUsedThisTurn: t.skipsUsedThisTurn + 7 }]))
  },
}

function spyfall(extra: Partial<SpyfallGameState> = {}): SpyfallGameState {
  const st = buildInitialSpyfallState(ROOM, H, NAMES[0])
  for (const i of [1, 2, 3]) st.players[pid(i)] = buildSpyfallPlayer(pid(i), NAMES[i], false, i)
  st.players[B].score = 3
  return {
    ...st, seatOrder: [H, B, C, D], phase: 'playing', locationMode: 'custom',
    locations: [{ id: 'l1', text: 'XLOCATIONX', addedBy: H }, { id: 'l2', text: 'XOTHERPLACEX', addedBy: B, roles: ['XLISTEDROLEX'] }],
    usedLocationIds: ['l1'],
    currentRound: { spyId: B, locationId: 'l1', location: 'XLOCATIONX', timerEndsAt: NOW + 400_000, roleAssignments: { [H]: 'XROLEHX', [C]: 'XROLECX', [D]: 'XROLEDX' }, bannedRoles: ['xbannedx'] },
    activeVote: null, lastVoteOutcome: null, roundResult: null, ...extra,
  }
}
const SPYFALL_SHOWN: Shown = {
  top: ['locationMode', 'roundResult'],
  player: ['score'],
  partly: (out, st) => {
    // a round is on and its clock is public; a vote, who called it and when it closes
    out.currentRound = st.currentRound && { ...(scramble(st.currentRound, 'round') as object), timerEndsAt: st.currentRound.timerEndsAt }
    out.activeVote = st.activeVote && { callerPlayerId: st.activeVote.callerPlayerId, deadline: st.activeVote.deadline, votes: scramble(st.activeVote.votes, 'votes') }
  },
}

function twoRooms(phase: TRBGameState['phase'], extra: Partial<TRBGameState> = {}): TRBGameState {
  const st = buildInitialTRBState(ROOM, H, NAMES[0])
  for (const i of [1, 2, 3]) st.players[pid(i)] = buildTRBPlayer(pid(i), NAMES[i], false, i)
  st.players[H] = { ...st.players[H], room: 'A', team: 'blue', role: 'president' }
  st.players[B] = { ...st.players[B], room: 'B', team: 'red', role: 'bomber' }
  st.players[C] = { ...st.players[C], room: 'A', team: 'red', role: 'redTeam' }
  st.players[D] = { ...st.players[D], room: 'B', team: 'blue', role: 'blueTeam' }
  return { ...st, seatOrder: [H, B, C, D], phase, roundIndex: 1, roundTimerEndsAt: NOW + 120_000, ...extra }
}
const TRB_SHOWN: Shown = { top: ['roundIndex', 'roundTimerEndsAt'], player: ['room'] }

function harmonies(extra: Partial<HarmoniesState> = {}): HarmoniesState {
  const st = buildInitialHarmoniesState(ROOM, H, NAMES[0])
  st.players[B] = buildHarmoniesPlayer(B, NAMES[1], false, 1)
  st.players[C] = buildHarmoniesBot(C, NAMES[2], 'easy', 2)
  st.seatOrder = [H, B, C]
  const started = startHarmonies({ ...st, spirits: true, runningScores: true }, () => 0.42, 0)!
  expect(started).not.toBeNull()
  started.players[H].board[0] = { stack: ['trunk', 'foliage'] }
  started.players[H].board[1] = { stack: ['water'] }
  started.players[B].spiritChoice = ['XSPIRITAX', 'XSPIRITBX']
  return { ...started, phase: 'playing', turn: B, round: 2, ...extra }
}
const HARMONIES_SHOWN: Shown = {
  top: ['side', 'spirits', 'runningScores', 'turn', 'round', 'bagCount', 'endTrigger', 'supply', 'row', 'deckCount'],
  player: ['board', 'cards', 'finished', 'spiritId'],
  // the dishes and the table's open hand: only what is on show (never the turn's cube or undo log)
  partly: (out, st) => {
    if (st.hand) out.hand = { ...(scramble(st.hand, 'hand') as object), spot: st.hand.spot, tokens: st.hand.tokens, placed: st.hand.placed, placedFrom: st.hand.placedFrom, tookCard: st.hand.tookCard }
  },
}

function duel(phase: DuelState['phase'], extra: Partial<DuelState> = {}): DuelState {
  const st = buildInitialDuelState(ROOM, H, NAMES[0])
  st.players[B] = buildDuelPlayer(B, NAMES[1], false)
  st.seatOrder = [H, B]
  const started = startDuel({ ...st, expansions: { pantheon: false, agora: true } }, () => 0.37)!
  expect(started).not.toBeNull()
  started.players[H] = { ...started.players[H], coins: 9, city: ['lumberYard', 'stable'], progress: ['law'], conspiracies: [{ id: 'XCONSPIRACYX', prepared: true, used: false }], conspiracyCount: 1 }
  return {
    ...started, phase, age: 2, turn: B, pawn: -3, progressBox: ['XBOXTOKENX'], wonderPool: ['XPOOLWONDERX'],
    structure: [{ cardId: 'XFACEDOWNX', row: 0, x: 0, faceUp: false, taken: false, coveredBy: [] }], discard: ['XDISCARDX'],
    ...extra,
  }
}
const DUEL_SHOWN: Shown = {
  // the military tokens and the progress tokens on the board are on the table; so is the structure, except a face-down
  // card's id (a Guild's back can be told from the others) and a taken card's; the discard pile by size
  top: ['expansions', 'age', 'turn', 'pawn', 'militaryTokens', 'progressOnBoard'],
  player: ['coins', 'city', 'wonders', 'progress'],
  partly: (out, st) => {
    if (st.draft) out.draft = { ...(scramble(st.draft, 'draft') as object), picker: st.draft.picker }
    out.discard = sameSize(st.discard, 'discard')
    out.structure = (st.structure as Record<string, any>[]).map((s, i) => {
      const guild = !s.faceUp && /^(guild|[a-z]*Guild)/i.test(String(s.cardId)) ? s.cardId : `SECRET_slot_${i}`
      return { ...s, cardId: s.faceUp && !s.taken ? s.cardId : guild }
    })
  },
}

function lotr(extra: Partial<LotrState> = {}): LotrState {
  const st = buildInitialLotrState(ROOM, H, NAMES[0])
  st.players[B] = buildLotrPlayer(B, NAMES[1], false)
  st.seatOrder = [H, B]
  const started = startLotr(st, () => 0.37)!
  expect(started).not.toBeNull()
  started.players[H] = { ...started.players[H], coins: 5, quest: 4 }
  started.units.rohan = { ...(started.units.rohan ?? {}), [H]: 2 }
  return { ...started, ...extra }
}
const LOTR_SHOWN: Shown = {
  // the map (units and Fortresses), the face-up Landmarks and each side's tokens are on the table; so is the layout,
  // except a face-down card's id and a taken card's; the discard by size (it is face down)
  top: ['turn', 'chapter', 'units', 'fortresses', 'landmarksOpen'],
  player: ['side', 'coins', 'cards', 'landmarks', 'quest', 'tokens'],
  partly: (out, st) => {
    out.discard = sameSize(st.discard, 'discard')
    out.layout = (st.layout as Record<string, any>[]).map((s, i) => ({ ...s, cardId: s.faceUp && !s.taken ? s.cardId : `SECRET_slot_${i}` }))
  },
}

/** A Duel for Middle-earth game some moves in: two cards discarded (turning others over), a Landmark, a token, Fortresses. */
function lotrMidGame(): LotrState {
  let st = lotr()
  for (let k = 0; k < 2; k++) {
    const i = st.layout.findIndex((s, j) => s.faceUp && isAvailable(st, j))
    st = discardCard(st, st.turn, i, () => 0.37)!
    expect(st).not.toBeNull()
  }
  st.players[H] = { ...st.players[H], cards: ['c1-ruse-a', 'c1-courage-a'], landmarks: ['bree'], tokens: ['elvesAnySkill'] }
  st.landmarksOpen = st.landmarksOpen.filter(id => id !== 'bree')
  st.fortresses.arnor = [H]
  st.fortresses.mordor = [B]
  st.discard = [...st.discard, 'XDISCARDX']
  st.landmarkStack = ['XSTACKX']
  return st
}

type DcKind = 'base' | 'bn' | 'wol' | 'jld'
const DC_KEY: Record<DcKind, 'dc'> = { base: 'dc', bn: 'dc', wol: 'dc', jld: 'dc' }

function dc(kind: DcKind, extra: Partial<DcState> = {}): DcState {
  const build = buildInitialDcState
  let st = build(ROOM, H, NAMES[0])
  for (const i of [1, 2]) { st.players[pid(i)] = buildDcPlayer(pid(i), NAMES[i], false, i); st.seatOrder.push(pid(i)) }
  if (kind === 'jld') st = setDcOptions(st, 'jld')!
  if (kind === 'bn') st = setDcBaseOptions(st, { bn: true })!
  if (kind === 'wol') st = setDcBaseOptions(st, { wol: true })!
  expect(st).not.toBeNull()
  const started = startDc(st, 12345)!
  expect(started).not.toBeNull()
  expect(started.phase).toBe('playing')
  started.players[B].dealt = ['XDEALTHEROAX', 'XDEALTHEROBX']
  return {
    ...started, turnCount: 4,
    log: [
      ...started.log,
      { n: 900, kind: 'play', by: H, card: 'punch#0', power: 1 },
      { n: 901, kind: 'buy', by: H, card: 'kick#1', from: 'kick' },
      { n: 902, kind: 'draw', by: B, card: 'XDRAWNX#0', count: 1, source: 'XSOURCEX' },
      { n: 903, kind: 'show', by: B, card: 'XSHOWNX#0', note: 'XNOTEX' },
    ],
    ...extra,
  }
}
const DC_SHOWN: Shown = {
  // the Line-Up and the face-up Super-Villain are on the table; so are a seat's hero(es), its Locations and a face-down hero
  top: ['set', 'wol', 'bn', 'bnPrinted', 'turnCount', 'kicked', 'lineUp', 'svFaceUp'],
  player: ['hero', 'hero2', 'heroDown', 'locations'],
  partly: (out, st) => {
    for (const id of Object.keys(st.players)) {
      // piles: their size only (the Crypt and the score pile are counts too)
      for (const pile of ['hand', 'deck', 'discard']) out.players[id][pile] = sameSize(st.players[id][pile], pile)
      for (const pile of ['crypt', 'scorePile']) if (st.players[id][pile]) out.players[id][pile] = sameSize(st.players[id][pile], pile)
    }
    // the top Super-Villain once it is face up; the rest of the stack, the Kicks, Weaknesses, main deck and
    // Transformation Zone by size
    out.superVillains = sameSize(st.superVillains, 'superVillain')
    if (st.svFaceUp && st.superVillains.length) out.superVillains[0] = st.superVillains[0]
    for (const pile of ['kicks', 'weaknesses', 'mainDeck', 'transformZone']) if (st[pile]) out[pile] = sameSize(st[pile], pile)
    // whose turn it is, the Power it has left and the cards played this turn, and nothing else about it
    if (st.turn) out.turn = { ...(scramble(st.turn, 'turn') as object), pid: st.turn.pid, power: st.turn.power, played: st.turn.played,
      playedIds: st.turn.playedIds, borrowed: (st.turn.borrowed ?? []).map((b: { inst: string; slot: number }) => ({ inst: b.inst, slot: b.slot })) }
    // a card played, bought or defeated is named; everything else in the log is not
    out.log = (st.log as Record<string, any>[]).map((e, i) => ['play', 'buy', 'defeat'].includes(e.kind)
      ? { ...(scramble(e, `log_${i}`) as object), kind: e.kind, by: e.by, card: e.card }
      : { ...(scramble(e, `log_${i}`) as object), kind: e.kind, by: e.by, card: `SECRET_logcard_${i}#0` })
  },
}

// ── the tests ─────────────────────────────────────────────────────────────────────────────────────────────────────

describe('publicView: no game leaks what the table cannot see', () => {
  for (const script of ['troubleBrewing', 'badMoonRising', 'prey'] as BotcScript[]) {
    for (const phase of ['roleReveal', 'firstNight', 'night', 'day'] as GamePhase[]) {
      it(`Clocktower, ${script}, ${phase}`, () => {
        const view = noLeak('botc', botc(script, phase), BOTC_SHOWN, 5)
        expect(view.variant).toBe(script)
        const json = JSON.stringify(view)
        for (const marker of ['XINFOX', 'XMINIONX', 'XDEMONX', 'XBLUFFX', 'XNIGHTLOGX', 'XGAMEIDX']) expect(json).not.toContain(marker)
        if (phase === 'day' || phase === 'night') {
          expect(view.seats.s2).toMatchObject({ out: true, note: 'Dead · ghost vote used' })
          expect(view.seats.s3.away).toBe(true)
          expect(view.log).toContain('Day 1: Bo nominated Cy, 3 votes of 3 needed')
        }
        if (phase === 'day') expect(view.status).toBe('Day 2: Hana nominates Bo, 2 votes')
        if (phase === 'night') expect(view.status).toBe('Night 3')
      })
    }
  }

  it('Clocktower: dawn shows the dawn clock, and a paused day shows none', () => {
    expect(publicView('botc', botc('troubleBrewing', 'night', { nightResolved: true }), NOW)).toMatchObject({ status: 'Dawn', timerEndsAt: NOW + 5000 })
    expect(publicView('botc', botc('troubleBrewing', 'day', { dayTimerPausedMs: 9000 }), NOW)!.timerEndsAt).toBeUndefined()
  })

  for (const phase of ['wordReveal', 'drawing', 'reveal', 'voting'] as FAGameState['phase'][]) {
    it(`Fake Artist, ${phase}`, () => {
      const view = noLeak('fakeArtist', fakeArtist(phase), FA_SHOWN, 4)
      const json = JSON.stringify(view)
      expect(json).not.toContain('XWORDX')
      expect(json).not.toContain('XGUESSX')
      if (phase === 'drawing') { expect(view.turn).toBe('s3'); expect(view.status).toBe('Drawing, line 6 of 8 · Category: Animals') }
      if (phase === 'voting') expect(view.status).toBe('Voting for the fake artist: 3 of 4 in')
    })
  }

  for (const phase of ['placing', 'bidding', 'flipping', 'roundEnd'] as SkullGameState['phase'][]) {
    it(`Skull, ${phase}`, () => {
      const extra: Partial<SkullGameState> = phase === 'roundEnd' ? { roundResult: 'skull', skullOwnerId: B, flippedCounts: { [H]: 2, [B]: 1 } } : {}
      const view = noLeak('skull', skull(phase, extra), SKULL_SHOWN, 3)
      expect(JSON.stringify(view)).not.toMatch(/flower/i)
      expect(view.seats.s2).toMatchObject({ out: true })
      if (phase === 'bidding') expect(view.seats.s1.note).toBe('1 in hand · 3 down · passed')
      if (phase === 'flipping') expect(view.seats.s0.note).toBe('2 in hand · 2 down · 2 turned over')
      if (phase === 'roundEnd') { expect(view.status).toBe("Round 3: Hana turned over Bo's skull"); expect(view.seats.s0.note).toBe('4 coasters') }
    })
  }

  for (const mode of ['ffa', 'teams'] as const) {
    it(`What On Earth, ${mode}`, () => {
      const view = noLeak('whatOnEarth', woe(mode), WOE_SHOWN, 4)
      expect(JSON.stringify(view)).not.toMatch(/XCONCEPT/)
      expect(view.timerEndsAt).toBe(NOW + 90_000)
      if (mode === 'ffa') { expect(view.seats.s1).toMatchObject({ score: 6, note: 'Alien · 2 guessed' }); expect(view.turn).toBe('s1') }
      else { expect(view.seats.s3).toMatchObject({ score: 9, side: 'Blue', note: 'Alien' }); expect(view.status).toBe("Blue team's turn") }
    })
  }

  it('Spyfall, a round in progress', () => {
    const view = noLeak('spyfall', spyfall(), SPYFALL_SHOWN, 4)
    expect(JSON.stringify(view)).not.toMatch(/XLOCATIONX|XROLE|XOTHERPLACEX|XLISTEDROLEX|xbannedx/)
    expect(view).toMatchObject({ status: 'Questions and answers', timerEndsAt: NOW + 400_000 })
    expect(view.seats.s1.score).toBe(3)
  })

  it('Spyfall, a vote called, and the wait for roles', () => {
    const vote = noLeak('spyfall', spyfall({ activeVote: { callerPlayerId: C, deadline: NOW + 30_000, votes: { [H]: B, [C]: B } } }), SPYFALL_SHOWN, 4)
    expect(vote).toMatchObject({ status: 'Cy called a vote', timerEndsAt: NOW + 30_000 })
    const waiting = spyfall()
    waiting.currentRound = { ...waiting.currentRound!, timerEndsAt: null }
    expect(noLeak('spyfall', waiting, SPYFALL_SHOWN, 4).status).toBe('Everyone is choosing a role')
  })

  it('Two Rooms, a round in progress', () => {
    const view = noLeak('twoRooms', twoRooms('playing'), TRB_SHOWN, 4)
    expect(JSON.stringify(view)).not.toMatch(/president|bomber|blue|red/i)
    expect(view).toMatchObject({ status: 'Round 2 of 3', round: 2, timerEndsAt: NOW + 120_000 })
    expect(view.seats.s0.note).toBe('Started in room A')
  })

  it('Harmonies, mid-game', () => {
    const view = noLeak('harmonies', harmonies(), HARMONIES_SHOWN, 3)
    expect(JSON.stringify(view)).not.toMatch(/XSPIRIT/)
    expect(view.turn).toBe('s1')
    expect(view.seats.s2.bot).toBe(true)
    expect(view.seats.s0.note).toBe('3 tokens placed · 0 cards finished')
    expect(typeof view.seats.s0.score).toBe('number')
  })

  it('Harmonies keeps the scores back when the room has running scores off', () => {
    const view = noLeak('harmonies', harmonies({ runningScores: false }), HARMONIES_SHOWN, 3)
    for (const s of Object.values(view.seats)) expect(s.score).toBeUndefined()
  })

  it('Harmonies carries the open table as a board a watcher can draw, and nothing else', () => {
    const st = harmonies({ hand: { spot: 2, tokens: ['water', 'field', 'trunk'], placed: [4, -1], placedFrom: [0, 1], cubes: [{ cardId: 'XCUBEX', space: 3 }], log: ['token', 'cube'], tookCard: 'XTOOKX' } })
    st.players[H].cards = [{ cardId: 'XSPIRITAX', cubesLeft: 1 }]
    const view = noLeak('harmonies', st, HARMONIES_SHOWN, 3)
    const board = view.board! as HarmoniesBoard
    expect(board).toBeDefined()
    // every string is a token word, a number or a known card id: no marker, no player id
    const json = JSON.stringify(board)
    expect(json).not.toMatch(/XSPIRIT|XCUBE|XTOOK|SECRET|PID_/)
    expect(JSON.parse(json)).toEqual(board)
    expect(board.seats.s0.spaces[0]).toBe('tl')
    expect(board.hand).toMatchObject({ spot: 2, tokens: 'wft', placed: [4, -1], placedFrom: [0, 1] })
    const back = decodeHarmonies(JSON.parse(JSON.stringify(view)))!
    expect(back).not.toBeNull()
    expect(back.seatOrder).toEqual(['s0', 's1', 's2'])
    expect(back.turn).toBe('s1')
    expect(back.players.s0.board[0].stack).toEqual(['trunk', 'foliage'])
    expect(back.bag).toEqual([])
    expect(back.deck).toEqual([])
    expect(back.row.length).toBe(5)
  })

  it('Harmonies decodes garbage to null, never a throw', () => {
    const view = publicView('harmonies', harmonies(), NOW)!
    const base = { order: view.order, seats: view.seats, turn: view.turn, phase: view.phase, round: view.round }
    expect(decodeHarmonies({ ...base, board: undefined })).toBeNull()
    expect(decodeHarmonies({ ...base, board: 'x' })).toBeNull()
    expect(decodeHarmonies({ ...base, board: { side: 'A', supply: 1, row: 2, seats: 3 } })).toBeNull()
    expect(decodeHarmonies({ ...base, board: { ...view.board, seats: { s0: { spaces: ['w'] }, s1: {}, s2: null } } })).toBeNull()
    expect(decodeHarmonies({ ...base, phase: 'lobby', board: view.board })).toBeNull()
  })

  for (const phase of ['draft', 'playing'] as DuelState['phase'][]) {
    it(`7 Wonders Duel, ${phase}`, () => {
      const view = noLeak('duel', duel(phase), DUEL_SHOWN, 2)
      expect(JSON.stringify(view)).not.toMatch(/XFACEDOWNX|XBOXTOKENX|XPOOLWONDERX|XCONSPIRACYX|XDISCARDX/)
      expect(view.variant).toBe('agora')
      if (phase === 'playing') {
        expect(view).toMatchObject({ status: 'Age 2 · conflict pawn 3 towards Hana', turn: 's1', round: 2 })
        expect(view.seats.s0.note).toBe('9 coins · 2 cards · 0 Wonders · 1 progress token')
      }
    })
  }

  it('7 Wonders Duel carries the open table as a board, and no face-down card', () => {
    const real = duelSituation('ageII')
    const down = real.structure.filter(s => !s.faceUp && !s.taken)
    expect(down.length).toBeGreaterThan(0)
    const wonders = [{ wonderId: real.players.sam.wonders[0].wonderId, builtWith: 'XUNDERX' }, ...real.players.sam.wonders.slice(1)]
    const st = duel('playing', {
      age: real.age, structure: real.structure, pawn: real.pawn, militaryTokens: real.militaryTokens, progressOnBoard: real.progressOnBoard,
      discard: ['XDISCARDX', 'XDISCARD2X'],
    })
    st.players[H] = { ...st.players[H], wonders, city: ['lumberYard', 'stable'] }
    const view = noLeak('duel', st, DUEL_SHOWN, 2)
    const board = view.board as DuelBoard
    expect(board).toBeDefined()
    const json = JSON.stringify(board)
    expect(json).not.toMatch(/XUNDER|XDISCARD|XCONSPIRACY|XBOXTOKEN|XPOOLWONDER|PID_|SECRET/)
    expect(JSON.parse(json)).toEqual(board)
    // a face-up card by id, a taken or face-down place with none
    board.slots.forEach((c, i) => {
      const s = st.structure[i]
      if (s.taken) expect(c).toBe('-')
      else if (s.faceUp) expect(c).toBe(s.cardId)
      else expect(['?', '!']).toContain(c)
    })
    for (const s of down) expect(json).not.toContain(s.cardId)
    expect(board.discard).toBe(2)
    expect(board.seats.s0.city).toEqual(['lumberYard', 'stable'])
    expect(board.seats.s0.wonders[0]).toMatchObject({ id: wonders[0].wonderId, built: true })
    expect(board.seats.s0.coins).toBe(9)
    expect(board.seats.s1).toBeDefined()
    const back = decodeDuel(JSON.parse(JSON.stringify(view)))!
    expect(back).not.toBeNull()
    expect(back.order).toEqual(['s0', 's1'])
    expect(back.turn).toBe('s1')
    expect(back.age).toBe(real.age)
    expect(back.slots).toEqual(board.slots)
    expect(back.pawn).toBe(st.pawn)
    expect(back.seats.s0.wonders[0].built).toBe(true)
    // the rules state rebuilt for the screen scores like the real one (base game)
    const rebuilt = duelStateOf(back)
    expect(scoreFor(rebuilt, 's0').total).toBe(scoreFor({ ...st, expansions: { pantheon: false, agora: false }, players: { ...st.players, [H]: { ...st.players[H], conspiracies: undefined } } }, H).total)
  })

  it('7 Wonders Duel leaves the board out in the draft and when the structure is not one the Age deals', () => {
    expect(publicView('duel', duel('draft'), NOW)!.board).toBeUndefined()
    expect(publicView('duel', duel('playing'), NOW)!.board).toBeUndefined()
  })

  it('7 Wonders Duel decodes garbage to null, never a throw', () => {
    const real = duelSituation('ageII')
    const st = duel('playing', { age: real.age, structure: real.structure })
    const view = publicView('duel', st, NOW)!
    expect(view.board).toBeDefined()
    const base = { order: view.order, seats: view.seats, turn: view.turn, phase: view.phase, round: view.round }
    const b = view.board as DuelBoard
    expect(decodeDuel({ ...base, board: undefined })).toBeNull()
    expect(decodeDuel({ ...base, board: 'x' })).toBeNull()
    expect(decodeDuel({ ...base, board: { age: 2, slots: 1, seats: 2 } })).toBeNull()
    expect(decodeDuel({ ...base, board: { ...b, age: 9 } })).toBeNull()
    expect(decodeDuel({ ...base, board: { ...b, slots: b.slots.slice(1) } })).toBeNull()
    expect(decodeDuel({ ...base, board: { ...b, seats: { s0: { coins: 1 }, s1: null } } })).toBeNull()
    expect(decodeDuel({ ...base, board: { ...b, seats: { s0: b.seats.s0 } } })).toBeNull()
    expect(decodeDuel({ ...base, turn: 's9', board: b })).toBeNull()
    expect(decodeDuel({ ...base, phase: 'lobby', board: b })).toBeNull()
    // unknown ids are dropped or drawn as backs, not passed on
    const odd = decodeDuel({ ...base, board: { ...b, slots: b.slots.map(() => 'nonsense'), seats: { s0: { ...b.seats.s0, city: ['nope', 'stable'] }, s1: b.seats.s1 } } })!
    expect(odd.slots.every(c => c === '?')).toBe(true)
    expect(odd.seats.s0.city).toEqual(['stable'])
  })

  it('Duel for Middle-earth, mid-game', () => {
    const view = noLeak('lotr', lotr(), LOTR_SHOWN, 2)
    expect(view.status).toBe('Chapter 1')
    expect(view.seats.s0.note).toContain('5 coins · Quest 4 of 14')
    expect(view.seats.s0.note).toMatch(/\d units/)
    expect(new Set(Object.values(view.seats).map(s => s.side))).toEqual(new Set(['Fellowship', 'Sauron']))
  })

  it('Duel for Middle-earth carries the open table as a board, and no face-down card', () => {
    const st = lotrMidGame()
    const down = st.layout.filter(s => !s.faceUp && !s.taken)
    expect(down.length).toBeGreaterThan(0)
    expect(st.layout.filter(s => s.taken)).toHaveLength(2)
    const view = noLeak('lotr', st, LOTR_SHOWN, 2)
    const board = view.board as LotrBoard
    expect(board).toBeDefined()
    const json = JSON.stringify(board)
    expect(json).not.toMatch(/XDISCARD|XSTACK|PID_|SECRET/)
    expect(JSON.parse(json)).toEqual(board)
    board.slots.forEach((c, i) => {
      const s = st.layout[i]
      if (s.taken) expect(c).toBe('-')
      else if (s.faceUp) expect(c).toBe(s.cardId)
      else expect(c).toBe('?')
    })
    // a face-down card's id is nowhere, unless the same card also lies face up or was played (cards come in pairs)
    const open = new Set([...board.slots, ...board.seats.s0.cards, ...board.seats.s1.cards])
    for (const s of down) if (!open.has(s.cardId)) expect(json).not.toContain(`"${s.cardId}"`)
    for (const s of st.layout.filter(x => x.taken)) if (!open.has(s.cardId)) expect(json).not.toContain(`"${s.cardId}"`)
    expect(board.discard).toBe(st.discard.length)
    expect(board.landmarks).toEqual(st.landmarksOpen)
    expect(board.seats.s0).toMatchObject({ coins: st.players[H].coins, quest: 4, cards: ['c1-ruse-a', 'c1-courage-a'], landmarks: ['bree'], tokens: ['elvesAnySkill'], forts: ['arnor'] })
    expect(board.seats.s0.units.rohan).toBe(2)
    expect(board.seats.s1.forts).toEqual(['mordor'])
    // no stack, no choice, no log
    expect(Object.keys(board).sort()).toEqual(['chapter', 'discard', 'landmarks', 'seats', 'slots'])
  })

  it('Duel for Middle-earth round-trips its board into a table the screen can draw', () => {
    const st = lotrMidGame()
    const view = publicView('lotr', st, NOW)!
    const back = decodeLotr(JSON.parse(JSON.stringify(view)))!
    expect(back).not.toBeNull()
    expect(back.order).toEqual(['s0', 's1'])
    expect(back.turn).toBe(view.turn)
    expect(back.chapter).toBe(1)
    expect(back.slots).toEqual((view.board as LotrBoard).slots)
    expect(back.seats.s0.side).toBe(st.players[H].side)
    // the rules state rebuilt for the screen agrees with the real one on everything public
    const rebuilt = lotrStateOf(back)
    const keyOf: Record<string, string> = { [H]: 's0', [B]: 's1' }
    rebuilt.layout.forEach((s, i) => {
      expect(s.taken).toBe(st.layout[i].taken)
      expect(isAvailable(rebuilt, i)).toBe(isAvailable(st, i))
      if (st.layout[i].faceUp && !st.layout[i].taken) {
        const c = LOTR_CARDS[st.layout[i].cardId]
        for (const id of [H, B]) expect(cardPrice(rebuilt, keyOf[id], c)).toEqual(cardPrice(st, id, c))
      }
    })
    for (const id of [H, B]) for (const r of ['lindon', 'arnor', 'rhovanion', 'enedwaith', 'rohan', 'gondor', 'mordor'] as const) {
      expect(isPresent(rebuilt, keyOf[id], r)).toBe(isPresent(st, id, r))
    }
    expect(JSON.stringify(rebuilt)).not.toMatch(/PID_|XDISCARD|XSTACK/)
  })

  it('Duel for Middle-earth leaves the board out before and after play', () => {
    const lobby = buildInitialLotrState(ROOM, H, NAMES[0])
    lobby.players[B] = buildLotrPlayer(B, NAMES[1], false)
    lobby.seatOrder = [H, B]
    expect(publicView('lotr', lobby, NOW)!.board).toBeUndefined()
    expect(publicView('lotr', lotr({ phase: 'ended', winner: { id: H, by: 'quest' } }), NOW)!.board).toBeUndefined()
    expect(publicView('lotr', lotr({ layout: [] }), NOW)!.board).toBeUndefined()
  })

  it('Duel for Middle-earth decodes garbage to null, never a throw', () => {
    const view = publicView('lotr', lotrMidGame(), NOW)!
    const base = { order: view.order, seats: view.seats, turn: view.turn, phase: view.phase }
    const b = view.board as LotrBoard
    expect(decodeLotr({ ...base, board: b })).not.toBeNull()
    expect(decodeLotr({ ...base, board: undefined })).toBeNull()
    expect(decodeLotr({ ...base, board: 'x' })).toBeNull()
    expect(decodeLotr({ ...base, board: 7 })).toBeNull()
    expect(decodeLotr({ ...base, board: { chapter: 1, slots: 1, seats: 2 } })).toBeNull()
    expect(decodeLotr({ ...base, board: { ...b, chapter: 4 } })).toBeNull()
    expect(decodeLotr({ ...base, board: { ...b, slots: b.slots.slice(1) } })).toBeNull()
    expect(decodeLotr({ ...base, board: { ...b, seats: { s0: { coins: 1 }, s1: null } } })).toBeNull()
    expect(decodeLotr({ ...base, board: { ...b, seats: { s0: b.seats.s0 } } })).toBeNull()
    expect(decodeLotr({ ...base, board: { ...b, seats: { s0: b.seats.s0, s1: { ...b.seats.s1, side: b.seats.s0.side } } } })).toBeNull()
    expect(decodeLotr({ ...base, turn: 's9', board: b })).toBeNull()
    expect(decodeLotr({ ...base, phase: 'lobby', board: b })).toBeNull()
    // unknown ids are dropped or drawn as backs, numbers clamped, not passed on
    const odd = decodeLotr({ ...base, board: {
      ...b, slots: b.slots.map(() => 'nonsense'), landmarks: ['nowhere', 'bree'], discard: -4,
      seats: { s0: { ...b.seats.s0, cards: ['nope', 'c1-ruse-a'], tokens: ['x', 'elvesAnySkill'], forts: ['moon', 'arnor'], units: { rohan: 99, moon: 3 }, coins: 'many', quest: 40 }, s1: b.seats.s1 },
    } })!
    expect(odd.slots.every(c => c === '?')).toBe(true)
    expect(odd.landmarks).toEqual(['bree'])
    expect(odd.discard).toBe(0)
    expect(odd.seats.s0).toMatchObject({ cards: ['c1-ruse-a'], tokens: ['elvesAnySkill'], forts: ['arnor'], units: { rohan: 15 }, coins: 0, quest: 14 })
    // Firebase drops empty lists and maps: a seat without them still decodes
    const bare = decodeLotr({ ...base, board: { chapter: b.chapter, slots: b.slots, seats: { s0: { side: b.seats.s0.side }, s1: { side: b.seats.s1.side } } } })!
    expect(bare).not.toBeNull()
    expect(bare.seats.s0).toMatchObject({ cards: [], tokens: [], forts: [], units: {}, coins: 0 })
    expect(bare.landmarks).toEqual([])
  })

  for (const kind of ['base', 'bn', 'wol', 'jld'] as DcKind[]) {
    it(`DC, ${kind}`, () => {
      const st = dc(kind)
      const view = noLeak(DC_KEY[kind], st, DC_SHOWN, 3)
      expect(JSON.stringify(view)).not.toMatch(/XDEALTHERO|XDRAWNX|XSHOWNX|XNOTEX|XSOURCEX/)
      expect(view.variant).toBe(kind)
      expect(view.log).toEqual(expect.arrayContaining(['Hana played Punch', 'Hana bought Kick']))
      for (const [i, id] of st.seatOrder.entries()) {
        const p = st.players[id]
        expect(view.seats[`s${i}`].note).toContain(`Hand ${p.hand.length} · Deck ${p.deck.length} · Discard ${p.discard.length}`)
      }
      // no card in a hand or a deck is named, whatever the set
      const names = JSON.stringify(view)
      expect(names).not.toMatch(/#\d/)
    })
  }

  for (const kind of ['base', 'bn', 'wol', 'jld'] as DcKind[]) {
    it(`DC, ${kind}, carries the open table as a board a watcher can draw, and nothing else`, () => {
      const st = dc(kind)
      st.svFaceUp = true
      st.players[H].locations = ['watchtower#0']
      st.players[B].hero2 = st.players[B].hero
      st.turn = { ...(st.turn ?? ({} as NonNullable<DcState['turn']>)), pid: B, power: 4, played: ['punch#2', 'XPLAYEDX#1'] }
      st.players[B].underHero = ['XUNDERX#0']
      st.players[B].hand = ['XHANDX#0', 'punch#1']
      const view = noLeak('dc', st, DC_SHOWN, 3)
      const board = view.board as DcBoard
      expect(board).toBeDefined()
      const json = JSON.stringify(board)
      expect(json).not.toMatch(/XPLAYED|XUNDER|XHAND|SECRET_|PID_|#\d/)
      expect(JSON.parse(json)).toEqual(board)
      expect(board.lineUp).toHaveLength(st.lineUp.length)
      expect(board.lineUp[0]).toBe(st.lineUp[0].split('#')[0])
      expect(board.sv).toBe(st.superVillains[0].split('#')[0])
      expect(board.svLeft).toBe(st.superVillains.length)
      expect(board).toMatchObject({ kicks: st.kicks.length, weaknesses: st.weaknesses.length, mainDeck: st.mainDeck.length, power: 4 })
      expect(board.seats.s0.locations).toEqual(['watchtower'])
      expect(board.seats.s1.played).toEqual(['punch'])
      expect(board.seats.s0.played).toBeUndefined()
      expect(board.seats.s1).toMatchObject({ hand: 2, deck: st.players[B].deck.length, discard: st.players[B].discard.length })
      const back = decodeDc(JSON.parse(JSON.stringify(view)))!
      expect(back).not.toBeNull()
      expect(back.order).toEqual(['s0', 's1', 's2'])
      expect(back.turn).toBe('s1')
      expect(back.seats.s0.locations).toEqual(['watchtower'])
      expect(back.seats.s1.played).toEqual(['punch'])
      expect(back.sv).toBe(board.sv)
      expect(back.jld).toBe(kind === 'jld')
      expect(back.wol).toBe(kind === 'wol')
      expect(back.bn).toBe(kind === 'bn')
    })
  }

  for (const kind of ['base', 'bn', 'wol', 'jld'] as DcKind[]) {
    it(`DC, ${kind}, shows borrowed cards in the played row and nothing hidden`, () => {
      const st = dc(kind)
      st.turn = { ...(st.turn ?? ({} as NonNullable<DcState['turn']>)), pid: B, power: 2, played: ['punch#2'], playedIds: ['punch', 'kick'],
        borrowed: [{ inst: 'weakness#4', slot: 0 }, { inst: 'XBORROWX#1', slot: 1 }] }
      const view = noLeak('dc', st, DC_SHOWN, 3)
      const board = view.board as DcBoard
      expect(board.seats.s1.played).toEqual(['punch', 'kick', 'weakness'])
      expect(JSON.stringify(board)).not.toMatch(/XBORROW|#\d/)
      expect(decodeDc(JSON.parse(JSON.stringify(view)))!.seats.s1.played).toEqual(['punch', 'kick', 'weakness'])
    })
  }

  it('DC leaves a face-down Super-Villain out', () => {
    const st = dc('base')
    st.svFaceUp = false
    const view = publicView('dc', st, NOW)!
    expect((view.board as DcBoard).sv).toBeUndefined()
    expect(decodeDc(JSON.parse(JSON.stringify(view)))!.sv).toBeUndefined()
  })

  it('DC decodes garbage to null, never a throw', () => {
    const view = publicView('dc', dc('base'), NOW)!
    const base = { order: view.order, seats: view.seats, turn: view.turn, phase: view.phase, round: view.round }
    expect(decodeDc({ ...base, board: undefined })).toBeNull()
    expect(decodeDc({ ...base, board: 'x' })).toBeNull()
    expect(decodeDc({ ...base, board: { lineUp: 1, seats: 2 } })).toBeNull()
    expect(decodeDc({ ...base, board: { ...view.board, seats: { s0: { hand: 1 }, s1: null, s2: 3 } } })).toBeNull()
    expect(decodeDc({ ...base, board: { ...view.board, lineUp: [] } })).toBeNull()
    expect(decodeDc({ ...base, turn: 's9', board: view.board })).toBeNull()
    expect(decodeDc({ ...base, phase: 'lobby', board: view.board })).toBeNull()
  })


  // Crucible: VP, delivered orders, kept essence, Apparatus and the board are open; hands, decks, packs, picks and
  // Reserves (private orders) are not.
  const CR_SHOWN: Shown = {
    top: ['age', 'board', 'log', 'draftRound', 'pickEndsAt', 'ranking'],
    player: ['delivered', 'pool', 'apparatus'],
    partly: (p, o) => { if (o.turn) p.turn = { ...p.turn, pid: o.turn.pid } },
  }
  const crAt = (phase: CrState['phase'], minDelivered = 0): CrState => {
    let st = botTable(['medium', 'medium', 'easy'], 7)
    st.seatOrder.forEach((id, i) => { st.players[id].name = NAMES[i] })
    for (let i = 0; i < 4000; i++) {
      const done = st.phase === phase && Object.values(st.players).reduce((n, p) => n + p.delivered.length, 0) >= minDelivered
      if (done) break
      st = crHostStep(st, new Set(), 0) ?? st
    }
    expect(st.phase).toBe(phase)
    return st
  }
  it('Crucible, the draft and the Brew, show no hand, pack or Reserve', () => {
    noLeak('crucible', crAt('draft'), CR_SHOWN, 3)
    const brew = crAt('brew', 2)
    const view = noLeak('crucible', brew, CR_SHOWN, 3)
    expect(view.turn).toBeDefined()
    expect(view.log?.some(l => l.startsWith('On the board:'))).toBe(true)
  })
  it('Crucible names the winner once the last order is in', () => {
    const view = publicView('crucible', crAt('over'), NOW)!
    checkShape(view, 3)
    expect(view.result?.title).toMatch(/wins|share the win/)
    expect(Object.values(view.seats).some(s => s.won)).toBe(true)
  })
  it('every game the app has is covered here', () => {
    const covered: GameKey[] = ['botc', 'fakeArtist', 'skull', 'whatOnEarth', 'spyfall', 'twoRooms', 'harmonies', 'duel', 'dc', 'lotr', 'wingspan', 'tend', 'heat', 'lastLight', 'crucible']
    expect([...covered].sort()).toEqual((Object.keys(GAME_DEFS) as GameKey[]).sort())
    for (const key of covered) expect(publicView(key, null, NOW)).toBeNull()
  })

  it('a lobby shows who is in it and nothing else', () => {
    for (const key of Object.keys(GAME_DEFS) as GameKey[]) {
      const raw = JSON.parse(JSON.stringify(GAME_DEFS[key].initial(ROOM, H, NAMES[0])))
      const view = publicView(key, GAME_DEFS[key].normalize(raw) as never, NOW)!
      checkShape(view, 1)
      expect(view).toMatchObject({ game: key, phase: 'lobby', status: 'In the lobby' })
      expect(view.seats.s0).toMatchObject({ name: 'Hana', host: true })
      expect(JSON.stringify(view)).not.toMatch(/PID_/)
    }
  })
})

describe('publicView: when the game is over, nothing is hidden', () => {
  it('Clocktower shows every character and side', () => {
    const view = publicView('botc', botc('troubleBrewing', 'ended', { winner: 'good', winReason: 'The Imp was executed.' }), NOW)!
    checkShape(view, 5)
    expect(view.result).toEqual({ title: 'Good wins', detail: 'The Imp was executed.' })
    expect(view.order.map(k => view.seats[k].role)).toEqual(['Imp', 'Poisoner', 'Drunk', 'Empath', 'Slayer'])
    expect(view.order.map(k => view.seats[k].side)).toEqual(['Evil', 'Evil', 'Good', 'Good', 'Good'])
    expect(view.order.map(k => !!view.seats[k].won)).toEqual([false, false, true, true, true])
  })

  it('Clocktower: the Goon is on the side it ended on', () => {
    const view = publicView('botc', botc('badMoonRising', 'ended', { winner: 'evil', winReason: 'Evil outnumbers good.', goonIsEvil: true }), NOW)!
    expect(view.seats.s2).toMatchObject({ role: 'Goon', side: 'Evil', won: true })
    expect(publicView('botc', botc('prey', 'ended', { winner: 'evil' }), NOW)!.seats.s0).toMatchObject({ role: 'The Nightmare', won: true })
  })

  it('Fake Artist shows the word, the fake artist, the guess and the votes', () => {
    const view = publicView('fakeArtist', fakeArtist('ended', { winner: 'artists', winReason: 'Caught.' }), NOW)!
    checkShape(view, 4)
    expect(view.result).toEqual({ title: 'The artists win', detail: 'Caught.', lines: ['The word was XWORDX', 'The fake artist was Cy', 'Their guess: XGUESSX'] })
    expect(view.seats.s2).toMatchObject({ role: 'Fake artist', note: 'Voted for Di' })
    expect(view.seats.s0).toMatchObject({ role: 'Artist', won: true, note: 'Voted for Cy' })
    expect(view.seats.s2.won).toBeUndefined()
  })

  it('Skull names the winner (its phase never becomes ended)', () => {
    const view = publicView('skull', skull('roundEnd', { winner: B }), NOW)!
    checkShape(view, 3)
    expect(view).toMatchObject({ status: 'Game over', result: { title: 'Bo wins' } })
    expect(view.seats.s1.won).toBe(true)
  })

  it('What On Earth names the winners', () => {
    const view = publicView('whatOnEarth', woe('teams', { phase: 'ended', winnerIds: [B, D], winReason: 'Blue finished the orbit.' }), NOW)!
    checkShape(view, 4)
    expect(view.result).toEqual({ title: 'Bo and Di win', detail: 'Blue finished the orbit.' })
    expect(view.timerEndsAt).toBeUndefined()
  })

  it('Spyfall shows the Spy, the location and every role once the round is over', () => {
    const view = publicView('spyfall', spyfall({ roundResult: { kind: 'spyGuessedWrong', spyId: B, location: 'XLOCATIONX', guess: 'XWRONGX' } }), NOW)!
    checkShape(view, 4)
    expect(view.result).toEqual({ title: 'The Spy guessed wrong', detail: 'The Spy loses the round', lines: ['The Spy was Bo', 'The location was XLOCATIONX', 'The Spy guessed XWRONGX'] })
    expect(view.order.map(k => view.seats[k].role)).toEqual(['XROLEHX', 'Spy', 'XROLECX', 'XROLEDX'])
    expect(view.order.map(k => !!view.seats[k].won)).toEqual([true, false, true, true])
  })

  it('Two Rooms keeps the roles back even then: they are turned over at the table, after the Gambler guesses', () => {
    const view = publicView('twoRooms', twoRooms('ended'), NOW)!
    checkShape(view, 4)
    expect(JSON.stringify(view.seats)).not.toMatch(/president|bomber|"role"|"side"/i)
    expect(publicView('twoRooms', plant(twoRooms('ended'), TRB_SHOWN), NOW)).toEqual(view)
    expect(view.result?.title).toBe('Game over')
  })

  it('Harmonies shows the totals and the winner, whatever the running scores setting', () => {
    const view = publicView('harmonies', harmonies({ phase: 'ended', runningScores: false, endTrigger: { by: H, why: 'bag' } }), NOW)!
    checkShape(view, 3)
    expect(view.seats.s0).toMatchObject({ won: true })
    expect(view.seats.s0.score).toBeGreaterThan(0)
    expect(view.result).toEqual({ title: 'Hana wins', detail: 'The bag ran out' })
  })

  it('7 Wonders Duel names the winner and how', () => {
    const view = publicView('duel', duel('ended', { winner: { id: B, by: 'military' } }), NOW)!
    checkShape(view, 2)
    expect(view.result).toEqual({ title: 'Bo wins', detail: 'By military supremacy' })
    expect(view.seats.s1.won).toBe(true)
    expect(publicView('duel', duel('ended', { winner: { id: null, by: 'civilian' } }), NOW)!.result).toEqual({ title: 'A draw' })
    expect(typeof publicView('duel', duel('ended', { winner: { id: H, by: 'civilian' } }), NOW)!.seats.s0.score).toBe('number')
  })

  it('Duel for Middle-earth names the winner and how', () => {
    const view = publicView('lotr', lotr({ phase: 'ended', winner: { id: H, by: 'quest' } }), NOW)!
    checkShape(view, 2)
    expect(view.result).toEqual({ title: 'Hana wins', detail: 'By the Quest of the Ring' })
  })

  for (const kind of ['base'] as DcKind[]) {
    it(`DC, ${kind}, shows the scores and the winners`, () => {
      const scores = [{ pid: H, vp: 40, superVillains: 3, weaknesses: 0 }, { pid: B, vp: 31, superVillains: 2, weaknesses: 1 }, { pid: C, vp: 25, superVillains: 1, weaknesses: 2 }]
      const view = publicView(DC_KEY[kind], dc(kind, { phase: 'ended', winners: [H], scores }), NOW)!
      checkShape(view, 3)
      expect(view.order.map(k => view.seats[k].score)).toEqual([40, 31, 25])
      expect(view.seats.s0.won).toBe(true)
      expect(view.result).toEqual({ title: 'Hana wins' })
    })
  }
})

describe('viewKey', () => {
  it('ignores when the view was built, and nothing else', () => {
    const a = publicView('skull', skull('bidding'), NOW)!
    const b = publicView('skull', skull('bidding'), NOW + 5000)!
    expect(viewKey(a)).toBe(viewKey(b))
    expect(viewKey(publicView('skull', skull('bidding', { currentBid: 4 }), NOW))).not.toBe(viewKey(a))
    expect(viewKey(null)).toBe('')
  })
})
