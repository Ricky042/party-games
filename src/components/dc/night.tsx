// Justice League Dark plays in a night edition of the Newsstand look (final_A/dc-jld/README.md). The game, lobby and end
// screens provide `true` when the room's set is Justice League Dark; the frame, labels and bars read it. Nothing sets it
// for the base set, so its look can't change.
import { createContext, useContext } from 'react'

export const DcNight = createContext(false)
export const useDcNight = () => useContext(DcNight)
