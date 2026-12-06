// The makeover library: 2-3 hand-written rewrites for each card the balance suite flags (makeovers.json). Each is a WlPatch
// laid on Balanced; the user reviews them (status 'proposed' -> 'approved' | 'rejected') before the search tries any.
import type { WlPatch } from '../../../utils/dc/wolPatch'
import raw from './makeovers.json'

export interface Makeover { id: string; card: string; name: string; why: string; status: 'proposed' | 'approved' | 'rejected'; patch: WlPatch }
export const MAKEOVERS = raw as unknown as Makeover[]
/** The 10 cards the user flagged: 4 too strong, 6 too weak or awkward. */
export const FLAGGED = ['wlMartianManhunter', 'wlPhantomStranger', 'wlDespotellis', 'wlBlackCorps', 'wlZamaron', 'wlOdym', 'wlBookOfParallax', 'wlYsmault', 'wlWellspring', 'wlBloodAltar']
export const makeoversFor = (card: string, status?: Makeover['status']) => MAKEOVERS.filter(m => m.card === card && (!status || m.status === status))
