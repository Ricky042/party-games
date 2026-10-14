// The core of the design system, as claude.ai/design sees it (see .design-sync/NOTES.md). Everything is re-exported
// from the app's own src/design: add a part here to bring it into the next sync.
export { PrimaryButton, SecondaryButton, DangerButton, IconButton } from '../../src/design/components/Buttons'
export { Screen } from '../../src/design/components/Screen'
export { TopStrip } from '../../src/design/components/TopStrip'
export { ActionTray } from '../../src/design/components/ActionTray'
export { Sheet } from '../../src/design/components/Sheet'
export { Token } from '../../src/design/components/Token'
export { SecretCard } from '../../src/design/components/SecretCard'
export { PrintedCardBack } from '../../src/design/components/PrintedCardBack'
export { LampPool } from '../../src/design/components/LampPool'
export { RoomCode } from '../../src/design/components/RoomCode'
export { Toast } from '../../src/design/components/Toast'
export { Tally } from '../../src/design/components/Tally'
export { Icon } from '../../src/design/icons'
export type { IconName } from '../../src/design/icons'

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
