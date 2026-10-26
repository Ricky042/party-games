// The core of the design system, as claude.ai/design sees it (see .design-sync/NOTES.md). Everything is re-exported
// from the app's own src/design: add a part here to bring it into the next sync.
// Each game's own parts (its lobby object, its screens) are in its own design system under design-systems/<id>/.
export { PrimaryButton, SecondaryButton, DangerButton, IconButton } from '../../src/design/components/Buttons'
export { Screen } from '../../src/design/components/Screen'
export { TopStrip, DrainBar } from '../../src/design/components/TopStrip'
export { ActionTray, WaitingTray } from '../../src/design/components/ActionTray'
export { Sheet } from '../../src/design/components/Sheet'
export { Token, OpenSeat } from '../../src/design/components/Token'
export { SecretCard, MiniCard, AlignmentChip } from '../../src/design/components/SecretCard'
export { PrintedCardBack } from '../../src/design/components/PrintedCardBack'
export { LampPool } from '../../src/design/components/LampPool'
export { RoomCode } from '../../src/design/components/RoomCode'
export { Toast } from '../../src/design/components/Toast'
export { Tally } from '../../src/design/components/Tally'
export { Icon } from '../../src/design/icons'
export type { IconName } from '../../src/design/icons'

// Inputs, controls and states
export { Field } from '../../src/design/components/Field'
export { CodeEntry } from '../../src/design/components/CodeEntry'
export { Segmented, Stepper, SelectRow } from '../../src/design/components/Controls'
export { EmptyState, ErrorState } from '../../src/design/components/States'

// The lobby: the frame every game's lobby uses, and the rows its objects share
export { LobbyLayout, TokenGrid, SettingsStrip, SettingRow, SettingNote, openSeatCount } from '../../src/design/components/Lobby'
export type { SeatInfo, LobbyStart } from '../../src/design/components/Lobby'
export { CodeBlock, JoinedRow, PaperSeats } from '../../src/design/components/LobbyObjects'
// Each game's lobby object (fills LobbyLayout's `scene`) and its colours
export {
  SketchbookScene, DossierScene, PubScene, DoorsScene, BoardScene, BoardSide,
  PAD as sketchPad, FILE as dossier, PUB as pub, DOORS as doors, BOARD as board,
} from '../../src/design/components/LobbyObjects'
export type { SceneProps } from '../../src/design/components/LobbyObjects'

// ── 7 Wonders Duel: its own look (the Horizon skin), not the lamp. Names that would read as generic are prefixed
// Duel- here; the source name is in each part's doc.
export { DuelScreen } from '../../src/screens/DuelSituationScreen'
export type { DuelSituationId } from '../../src/screens/DuelSituationScreen'
export { FrontCard, MapCard, LiftedCard, BackCard } from '../../src/components/duel/Faces'
export { StructureMap, Skyline, SideStatus, FrontLine } from '../../src/components/duel/Pieces'
export { LiftView, WonderPlaque, WonderReadPanel } from '../../src/components/duel/Lift'
export { CityView, ProgressBadge } from '../../src/components/duel/CityView'
export { ProgressPanel, CardPickPanel, StarterPanel } from '../../src/components/duel/Views'
export {
  SceneRoot as DuelScene, Backdrop as DuelBackdrop, Bar as DuelBar, Btn as DuelButton, Panel as DuelPanel,
  Moment as DuelMoment,
} from '../../src/components/duel/Scene'
export {
  ResourceChip, Coin, Shield, Points, ScienceGlyph, ChainTab, CostBadge, PrintedCost, Effects,
} from '../../src/components/duel/glyphs'
import { HORIZON, skinVars, TYPE as DUEL_TYPE } from '../../src/components/duel/skin'
import * as duelArtValues from '../../src/components/duel/art'
import { DUEL_SITUATIONS, duelSituation, DUEL_LAB_ME, DUEL_LAB_THEM } from '../../src/screens/duelLabScenarios'
import { CARDS as DUEL_CARDS, WONDERS as DUEL_WONDERS, PROGRESS as DUEL_PROGRESS } from '../../src/data/duelCards'
import {
  slotViews, citySummary, cardPrice, wonderPrice, costViewOf, scoreFor, revealsIfTaken, discardValue,
} from '../../src/utils/duelLogic'
/** 7 Wonders Duel's skin (Horizon), its CSS variables for a surface outside DuelScene, its type sizes and its art. */
export const duelSkin = HORIZON
export const duelSkinVars = skinVars(HORIZON)
export const duelType = DUEL_TYPE
export const duelArt = { ...duelArtValues }
/** Real game data for a Duel design: situations played through the rules engine (Sam is you, Priya the opponent),
 *  the cards, Wonders and progress tokens, and the engine's views of a state. */
export const duel = {
  situations: DUEL_SITUATIONS.map(s => ({ id: s.id, title: s.title, note: s.note })),
  situation: duelSituation, you: DUEL_LAB_ME, them: DUEL_LAB_THEM,
  cards: DUEL_CARDS, wonders: DUEL_WONDERS, progress: DUEL_PROGRESS,
  slotViews, citySummary, cardPrice, wonderPrice, costViewOf, scoreFor, revealsIfTaken, discardValue,
}

// ── Clocktower (Trouble Brewing, Bad Moon Rising): the CV3 sky by phase, gold "you", Cinzel, engraved medallions.
export { ClocktowerScreen } from '../../src/screens/BotcSituationScreen'
export type { BotcSituationId } from '../../src/screens/BotcSituationScreen'
export { Medallion } from '../../src/design/components/Medallion'
export { SeatingOval } from '../../src/design/components/SeatingOval'
export { ClockFace } from '../../src/design/components/ClockFace'
export { HUD } from '../../src/design/components/HUD'
export { TownOval } from '../../src/components/botc/TownOval'
export { NightHeader, TownPlan, RolePicker, QuietNight } from '../../src/components/botc/Night'
export { InfoCard, ChoiceCard } from '../../src/components/botc/NightCards'
export { DawnMasthead } from '../../src/components/botc/Dawn'
export { ExecutionMoment } from '../../src/components/botc/Execution'
export { SpiritBoard, TarotCounts, Deck } from '../../src/components/botc/Seance'
export { GameLogView } from '../../src/components/botc/Logbook'
export { GameStory } from '../../src/components/botc/Story'
export { RoleGuessSheet } from '../../src/components/botc/RoleGuessSheet'
import { BOTC_SITUATIONS, BOTC_LAB_ME, botcSituation } from '../../src/screens/botcLabScenarios'
import { ROLES, getRoleArrays } from '../../src/data/roles'
import { roleCounts } from '../../src/components/botc/lobbyCircleLayout'
/** Real Clocktower data for a design: games played through the rules engine to a moment (Sam is you, and hosts),
 *  every role, each script's roles (`scriptRoles('troubleBrewing' | 'badMoonRising')`), and the role counts for a
 *  table size. */
export const clocktower = {
  situations: BOTC_SITUATIONS.map(s => ({ id: s.id, title: s.title, note: s.note })),
  situation: botcSituation, you: BOTC_LAB_ME, roles: ROLES, scriptRoles: getRoleArrays, roleCounts,
}

// ── Harmonies: the lamp (green) with its own art: hex boards, stacked tokens, animal cards, Nature's Spirits.
export { HarmoniesScreen } from '../../src/screens/HarmoniesSituationScreen'
export type { HarmoniesSituationId } from '../../src/screens/HarmoniesSituationScreen'
export { HexBoard } from '../../src/components/harmonies/HexBoard'
export { AnimalCard, SpiritCard } from '../../src/components/harmonies/Cards'
export { SupplyBoard, Dish, HandTray, PlayerStrip, HeldRow } from '../../src/components/harmonies/Table'
export { TokenDisc } from '../../src/components/harmonies/TokenStack'
export { ScoreTable } from '../../src/components/harmonies/ScoreTable'
export { StackLegend } from '../../src/components/harmonies/Help'
import { HARMONIES_SITUATIONS, HARMONIES_LAB_ME, harmoniesSituation } from '../../src/screens/harmoniesLabScenarios'
import { ANIMAL_CARDS, SPIRIT_CARDS, CARD_BY_ID, SPIRIT_BY_ID } from '../../src/data/harmoniesCards'
import { harmoniesSeats, harmoniesCategories } from '../../src/utils/harmoniesView'
import { scorePlayer, harmoniesWinners } from '../../src/utils/harmoniesScore'
import { habitatMatches } from '../../src/utils/harmoniesLogic'
/** Real Harmonies data for a design: games played through the rules engine to a moment (Sam is you, Priya, and Dela
 *  a bot), the animal and spirit cards, and the views the screens use (seats, categories, scores). */
export const harmonies = {
  situations: HARMONIES_SITUATIONS.map(s => ({ id: s.id, title: s.title, note: s.note })),
  situation: harmoniesSituation, you: HARMONIES_LAB_ME,
  animals: ANIMAL_CARDS, spirits: SPIRIT_CARDS, cardById: CARD_BY_ID, spiritById: SPIRIT_BY_ID,
  seats: harmoniesSeats, categories: harmoniesCategories, scorePlayer, winners: harmoniesWinners, habitatMatches,
}

// ── DC Deck-Building Game: its own look (the Newsstand: comic newsprint, Bangers, ink outlines), and a night edition
// for Justice League Dark. Names that would clash with the shared parts are prefixed Dc-.
export { DcScreen, DC_SITUATIONS as dcSituations } from '../../src/screens/DcSituationScreen'
export { CardFace } from '../../src/components/dc/CardFace'
export { PowerBurst, TypeMark, HeroDisc, VpMark } from '../../src/components/dc/marks'
export { DcFrame, Shout, Caption, Pill } from '../../src/components/dc/Frame'
export { PlayerStrip as DcPlayerStrip } from '../../src/components/dc/PlayerStrip'
export { Hand as DcHand } from '../../src/components/dc/Hand'
export { LocationChips } from '../../src/components/dc/LocationChips'
export {
  BottomBar as DcBottomBar, PrimaryButton as DcPrimaryButton, SecondaryButton as DcSecondaryButton, WaitingButton as DcWaitingButton,
} from '../../src/components/dc/BottomBar'
export { YourTurnBanner } from '../../src/components/dc/Views'
export { SealMark, ScorePileMark, UnavoidableMark, LevelBadgeMark } from '../../src/components/dc/jldMarks'
export { DcNight } from '../../src/components/dc/night'
import { faceOf, seatsOf, heroName } from '../../src/components/dc/view'
import { SCENARIOS as DC_BASE, LAB_SEATS as DC_SEATS } from '../../src/screens/dcLabScenarios'
import { JLD_SCENARIOS as DC_JLD } from '../../src/screens/dcJldLabScenarios'
import { dcLobby } from '../../src/screens/DcSituationScreen'
import { color as dcColor, font as dcFont, night as dcNight } from '../../src/components/dc/tokens'
/** Real DC data for a design: the motion lab's situations (and the two lobbies) as game states, a card's face data
 *  from its id (`face('batman')`, `face('punch#50')`), the seats as the strip shows them, and the Newsstand's tokens
 *  (`dc.color`, `dc.font`, and `dc.night` for Justice League Dark). */
export const dc = {
  situation: (id: string) => (id === 'lobby' ? dcLobby('base') : id === 'lobbyJld' ? dcLobby('jld') : [...DC_BASE, ...DC_JLD].find(s => s.id === id)?.build() ?? null),
  seatsFor: DC_SEATS, face: faceOf, seats: seatsOf, heroName,
  color: dcColor, font: dcFont, night: dcNight,
}

// ── The lamp games' real play screens (their lobbies are LobbyLayout with each game's object, above)
export { FakeArtistScreen, SpyfallScreen, SkullScreen, TwoRoomsScreen, WhatOnEarthScreen } from '../../src/screens/LampSituationScreen'

// Home (HV4, the tabletop scene) and More games
export { TabletopScene, MoreGamesScene, GameBox, PlaceCard, HangingLamp } from '../../src/design/components/TabletopScene'
export type { SceneGame } from '../../src/design/components/TabletopScene'
export { isCompact, codeBoxWidth, TABLETOP as tabletop } from '../../src/design/tabletop'
import { GAMES } from '../../src/design/games'
/** The five games on Home's stack, in seat order (as HomeScreen picks them). */
export const mainGames = GAMES.filter(g => g.shelf === 'main')
/** The games on Home's table beside the stack (as HomeScreen picks them). */
export const homeExtras = GAMES.filter(g => g.shelf === 'more' && !g.moreOnly)
export { moreGames } from '../../src/design/games'

// The lamp: wrap a screen in GameThemeProvider with a game's flavor (getGame('spyfall')) to light it in that
// game's colours; with no flavor it is the hub's neutral lamp.
export { GameThemeProvider, useGameTheme } from '../../src/design/theme'
export { getGame, GAMES as games } from '../../src/design/games'
export type { GameFlavor } from '../../src/design/games'

// Tokens, under lower-case names (the converter reads capitalised exports as components).
import type { CSSProperties } from 'react'
import { T } from '../../src/design/tokens'
/** The type scale as inline styles: moment, reveal, title, heading, caption, lead, body, label, small, token, code, clock, tally. */
export const type: Record<'moment' | 'reveal' | 'title' | 'heading' | 'caption' | 'lead' | 'body' | 'label' | 'small' | 'token' | 'code' | 'clock' | 'tally', CSSProperties> = T
export {
  C as colors, RADIUS as radius, SPACE as space, GUTTER as gutter, typeFor, chalkA, inkA,
  CARD_SHADOW as cardShadow, CARD_EDGE as cardEdge,
} from '../../src/design/tokens'
export type { Lamp } from '../../src/design/tokens'
