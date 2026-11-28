// The passive draft's switch (the user, 2026-11-28: "build in lab as draft please"). Only the DC motion lab turns it on
// (DcLabOptions.pvDraft); the game, the situations and the tutorial never do, so they keep the tile's chips.
import { createContext, useContext } from 'react'

export const PassiveDraft = createContext(false)
export const usePassiveDraft = () => useContext(PassiveDraft)
