// GameThemeProvider: every design component reads the current lamp from here.
// Hub screens use HOUSE_LAMP (no flavor); in-room screens pass the game's GameFlavor.
import { createContext, useContext, useMemo } from 'react'
import type { ReactNode } from 'react'
import { HOUSE_LAMP } from './tokens'
import type { Lamp } from './tokens'
import type { GameFlavor, CardBackId, EmblemId } from './games'

interface GameTheme {
  lamp: Lamp
  flavor: GameFlavor | null
  lightsDown: boolean
  /** Card back for hidden things; the hub (no flavor) borrows Clocktower's lattice. */
  cardBack: CardBackId
  emblem: EmblemId | 'logo'
}

const HOUSE_THEME: GameTheme = { lamp: HOUSE_LAMP, flavor: null, lightsDown: false, cardBack: 'lattice', emblem: 'logo' }

const GameThemeContext = createContext<GameTheme>(HOUSE_THEME)

export function GameThemeProvider({
  flavor, lightsDown = false, children,
}: {
  flavor?: GameFlavor | null
  lightsDown?: boolean
  children: ReactNode
}) {
  const value = useMemo<GameTheme>(() => flavor
    ? { lamp: flavor.lamp, flavor, lightsDown, cardBack: flavor.cardBack, emblem: flavor.emblem }
    : { ...HOUSE_THEME, lightsDown },
  [flavor, lightsDown])
  return <GameThemeContext.Provider value={value}>{children}</GameThemeContext.Provider>
}

export function useGameTheme(): GameTheme {
  return useContext(GameThemeContext)
}

/** The table colour for the current lighting. */
export function useTable(): string {
  const { lamp, lightsDown } = useGameTheme()
  return lightsDown ? lamp.night : lamp.table
}
