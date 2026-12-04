// What useGame needs to know about each game: how to read its room, what a new room and a new player look like.
// Adding a game starts with an entry here (docs/adding-a-game.md).
import type { GameState, Player } from '../types/game'
import type { FAGameState } from '../types/fakeArtist'
import type { SkullGameState } from '../types/skull'
import type { WOEGameState } from '../types/whatOnEarth'
import type { SpyfallGameState } from '../types/spyfall'
import type { TRBGameState } from '../types/twoRooms'
import type { HarmoniesState } from '../types/harmonies'
import type { DuelState } from '../types/duel'
import type { DcState } from '../types/dc'
import type { LotrState } from '../types/lotr'
import type { WingspanState } from '../types/wingspan'
import type { TendState } from '../types/tend'
import type { HeatState } from '../types/heat'
import type { LlState } from '../types/lastLight'
import type { CrState } from '../types/crucible'
import { buildFAPlayer } from '../utils/faGameLogic'
import { buildSkullPlayer, buildInitialSkullState } from '../utils/skullLogic'
import { buildWOEPlayer, buildInitialWOEState } from '../utils/woeGameLogic'
import { buildSpyfallPlayer, buildInitialSpyfallState } from '../utils/spyfallLogic'
import { buildTRBPlayer, buildInitialTRBState } from '../utils/twoRoomsLogic'
import { buildHarmoniesPlayer, buildInitialHarmoniesState, normalizeHarmonies, HARMONIES_MAX_PLAYERS } from '../utils/harmoniesLogic'
import { buildDuelPlayer, buildInitialDuelState, normalizeDuel, DUEL_PLAYERS } from '../utils/duelLogic'
import { buildDcPlayer, buildInitialDcState, normalizeDc, DC_MAX_PLAYERS } from '../utils/dcLogic'
import { buildLotrPlayer, buildInitialLotrState, normalizeLotr, LOTR_PLAYERS } from '../utils/lotrLogic'
import { buildWingspanPlayer, buildInitialWingspanState, normalizeWingspan, WINGSPAN_MAX_PLAYERS } from '../utils/wingspan/wingspanLogic'
import { buildTendPlayer, buildInitialTendState, normalizeTend, TEND_MAX_PLAYERS } from '../utils/tend/tendLogic'
import { buildHeatPlayer, buildInitialHeatState, normalizeHeat, HEAT_MAX_PLAYERS } from '../utils/heat/heatLogic'
import { buildLlPlayer, buildInitialLlState, normalizeLl, LL_MAX_PLAYERS } from '../utils/lastLight/llLogic'
import { buildCrPlayer, buildInitialCrState, normalizeCr, CR_MAX_PLAYERS } from '../utils/crucible/crucibleLogic'
import { normalize, normalizeFAGame, normalizeSkullGame, normalizeWOEGame, normalizeSpyfallGame, normalizeTRBGame } from './normalize'

/** Each game's state as the screens read it. Only the game the room holds is set; the rest are null. */
export interface GameStates {
  botc: GameState | null
  fakeArtist: FAGameState | null
  skull: SkullGameState | null
  whatOnEarth: WOEGameState | null
  spyfall: SpyfallGameState | null
  twoRooms: TRBGameState | null
  harmonies: HarmoniesState | null
  duel: DuelState | null
  dc: DcState | null
  lotr: LotrState | null
  wingspan: WingspanState | null
  tend: TendState | null
  heat: HeatState | null
  lastLight: LlState | null
  crucible: CrState | null
}

/** A game's key is its room's `gameType`; Clocktower's rooms have none, so it's 'botc'. */
export type GameKey = keyof GameStates

export const NO_GAME: GameStates = {
  botc: null, fakeArtist: null, skull: null, whatOnEarth: null, spyfall: null, twoRooms: null, harmonies: null, duel: null, dc: null, lotr: null, wingspan: null, tend: null, heat: null, lastLight: null, crucible: null,
}

interface GameDef<K extends GameKey> {
  /** The room as Firebase returns it (empty lists and objects dropped) → the state the screens read. */
  normalize: (raw: unknown) => NonNullable<GameStates[K]>
  /** A new room in its lobby, with the host seated. */
  initial: (roomCode: string, hostId: string, hostName: string) => object
  /** A player joining the lobby. */
  player: (id: string, name: string, isHost: boolean, seatIndex: number) => object
  /** The lobby stops taking players at this many, with this message. */
  maxPlayers?: number
  fullMessage?: string
  /** The room also names its host in `hostId` (as well as `isHost` on the player). */
  hostIdOnRoom: boolean
}

function botcPlayer(id: string, name: string, isHost: boolean, seatIndex: number): Player {
  return {
    id, name,
    role: 'washerwoman', displayRole: 'washerwoman',
    alive: true, ghostVoteUsed: false, poisoned: false, protected: false,
    seatIndex, isHost, connected: true,
    roleRevealed: false, hasActedThisNight: false, butlerMasterId: null,
    neuromodCurrency: 1, installedTier: 0,
  }
}

function initialBotcRoom(roomCode: string, hostId: string, hostName: string) {
  return {
    roomCode, phase: 'lobby', dayNumber: 0, createdAt: Date.now(),
    players: { [hostId]: botcPlayer(hostId, hostName, true, 0) },
    seatOrder: [hostId],
    nightStep: 0, nightActors: [], nightInfoMap: {}, nominations: {},
    nightChoices: {}, nightTimerEndsAt: null, nightResolved: false,
    dayTimerEndsAt: null, dayTimerPausedMs: null, executedTodayId: null, executedTodayRole: null,
    killedLastNightIds: [], eventLog: [], scarletWomanActivatedId: null,
    winner: null, winReason: null, demonBluffs: [],
    fortuneTellerRedHerringId: null, impOwnerId: null,
    slayerUsed: false, virginNominated: false,
    ravenKeeperPromptId: null, ravenKeeperChoiceId: null, nightLog: {},
  }
}

function initialFAState(roomCode: string, hostId: string, hostName: string): FAGameState {
  return {
    gameType: 'fakeArtist',
    roomCode,
    phase: 'lobby',
    players: { [hostId]: buildFAPlayer(hostId, hostName, true, 0) },
    seatOrder: [hostId],
    hostId,
    category: '',
    word: '',
    fakeArtistId: '',
    drawOrder: [],
    drawStep: 0,
    drawTimerEndsAt: null,
    strokes: {},
    fakeArtistGuess: null,
    guessTimerEndsAt: null,
    votes: {},
    voteTimerEndsAt: null,
    winner: null,
    winReason: null,
    createdAt: Date.now(),
  }
}

export const GAME_DEFS: { [K in GameKey]: GameDef<K> } = {
  botc: { normalize, initial: initialBotcRoom, player: botcPlayer, hostIdOnRoom: false },
  fakeArtist: { normalize: normalizeFAGame, initial: initialFAState, player: buildFAPlayer, hostIdOnRoom: true },
  skull: { normalize: normalizeSkullGame, initial: buildInitialSkullState, player: buildSkullPlayer, hostIdOnRoom: false },
  whatOnEarth: { normalize: normalizeWOEGame, initial: buildInitialWOEState, player: buildWOEPlayer, hostIdOnRoom: true },
  spyfall: { normalize: normalizeSpyfallGame, initial: buildInitialSpyfallState, player: buildSpyfallPlayer, hostIdOnRoom: true },
  twoRooms: { normalize: normalizeTRBGame, initial: buildInitialTRBState, player: buildTRBPlayer, hostIdOnRoom: true },
  harmonies: {
    normalize: normalizeHarmonies, initial: buildInitialHarmoniesState, player: buildHarmoniesPlayer, hostIdOnRoom: true,
    maxPlayers: HARMONIES_MAX_PLAYERS, fullMessage: 'This table is full: Harmonies seats six.',
  },
  duel: {
    normalize: normalizeDuel, initial: buildInitialDuelState, player: buildDuelPlayer, hostIdOnRoom: true,
    maxPlayers: DUEL_PLAYERS, fullMessage: 'This table is full: 7 Wonders Duel is for two.',
  },
  dc: {
    normalize: normalizeDc, initial: buildInitialDcState, player: buildDcPlayer, hostIdOnRoom: true,
    maxPlayers: DC_MAX_PLAYERS, fullMessage: 'This table is full: the DC Deck-Building Game seats five.',
  },
  lotr: {
    normalize: normalizeLotr, initial: buildInitialLotrState, player: buildLotrPlayer, hostIdOnRoom: true,
    maxPlayers: LOTR_PLAYERS, fullMessage: 'This table is full: Duel for Middle-earth is for two.',
  },
  wingspan: {
    normalize: normalizeWingspan, initial: buildInitialWingspanState, player: buildWingspanPlayer, hostIdOnRoom: true,
    maxPlayers: WINGSPAN_MAX_PLAYERS, fullMessage: 'This table is full: Wingspan Pocket seats five.',
  },
  tend: {
    normalize: normalizeTend, initial: buildInitialTendState, player: buildTendPlayer, hostIdOnRoom: true,
    maxPlayers: TEND_MAX_PLAYERS, fullMessage: 'This table is full: Tend seats six.',
  },
  heat: {
    normalize: normalizeHeat, initial: buildInitialHeatState, player: buildHeatPlayer, hostIdOnRoom: true,
    maxPlayers: HEAT_MAX_PLAYERS, fullMessage: 'This grid is full: Heat seats six.',
  },
  lastLight: {
    normalize: normalizeLl, initial: buildInitialLlState, player: buildLlPlayer, hostIdOnRoom: true,
    maxPlayers: LL_MAX_PLAYERS, fullMessage: 'This run is full: Last Light is for up to four.',
  },
  crucible: {
    normalize: normalizeCr, initial: (roomCode, hostId, hostName) => buildInitialCrState(roomCode, hostId, hostName),
    player: buildCrPlayer, hostIdOnRoom: true,
    maxPlayers: CR_MAX_PLAYERS, fullMessage: 'This workshop is full: Crucible seats five.',
  },
}

/** Games taken out of the app (the Rework and DC Origins, discontinued 2026-11-13). A room of one may still be in
 *  Firebase: it opens on the retired screen, never as another game; records of them stay readable. */
export const RETIRED_GAME_KEYS = ['dcRework', 'dcOrigins'] as const
export type RetiredGameKey = typeof RETIRED_GAME_KEYS[number]

/** The retired game a stored room is, or null. */
export function retiredGameOf(raw: { gameType?: unknown } | null | undefined): RetiredGameKey | null {
  const type = raw?.gameType
  return (RETIRED_GAME_KEYS as readonly unknown[]).includes(type) ? type as RetiredGameKey : null
}

/** Which game a stored room is. A room with no `gameType`, or one this build doesn't know, is Clocktower; check
 *  retiredGameOf first, so a retired game's room isn't read as one. */
export function gameKeyOf(raw: { gameType?: string } | null | undefined): GameKey {
  const type = raw?.gameType
  return type && type !== 'botc' && Object.prototype.hasOwnProperty.call(GAME_DEFS, type) ? (type as GameKey) : 'botc'
}

/** The game that's set, if any. */
export function activeGameKey(states: GameStates): GameKey | null {
  return (Object.keys(states) as GameKey[]).find(k => states[k] !== null) ?? null
}
