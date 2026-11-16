import { createContext } from 'react'
import type { HelperApi } from '../../helper/useHelper'

/** The Helper's switches, for the menu's two rows (DcGameScreen provides it; null in a lab or the tutorial). */
export const DcHelperContext = createContext<HelperApi | null>(null)
