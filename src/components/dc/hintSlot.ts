import { createContext, type ReactNode } from 'react'

/** What sits on top of a screen's bottom bar: War of Light's Champion hint (ChampionHint.tsx), on the screens where you
 *  have something to decide. Null everywhere else. */
export const HintSlot = createContext<ReactNode>(null)
