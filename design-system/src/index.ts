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
