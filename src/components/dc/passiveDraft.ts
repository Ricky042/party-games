// The passive look's switch. It went live on 2026-11-29 (the user: "can we add all of the stuff that's only currently in
// the test lab into live? like the passive bars"): on everywhere unless DcLabOptions.pvDraft is false, which the DC motion
// lab's "Passive draft" box sets to compare with the tile's old chips.
import { createContext, useContext } from 'react'

export const PassiveDraft = createContext(true)
export const usePassiveDraft = () => useContext(PassiveDraft)
