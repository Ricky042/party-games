// Lantern Ages: what the structure shows (AgesStructure.tsx), from the room. Shared by the game screen and the watch page.
import type { DcState } from '../../../types/dc'
import type { CardFaceData } from '../types'
import type { AgesCell, AgesView } from './AgesStructure'
import { AGES_RULES, agesAnyGone, agesCoveredBy, agesLeft, agesNextOut, agesOpen, agesTakes } from '../../../utils/dc/wolAges'
import { priceOf } from '../../../utils/dcLogic'

/** The structure for the player at `mine` (their Power, their takes), or for a watcher (mine false). `faceOf` draws a card. */
export function agesViewOf(gs: DcState, mine: boolean, power: number, faceOf: (inst: string) => CardFaceData, onOpenCovered?: (slot: number) => void): AgesView | undefined {
  const pyr = gs.wlPyr
  if (!gs.wlAges || !pyr) return undefined
  const out = agesAnyGone(gs) ? undefined : agesNextOut(gs)
  const cells: AgesCell[] = pyr.flatMap((x, i): AgesCell[] => {
    if (x.taken) return []
    const open = agesOpen(pyr, i)
    const face = faceOf(x.card)
    const price = open ? priceOf(gs, { from: 'lineUp', inst: x.card }) ?? face.cost : face.cost
    return [{
      slot: i, row: x.row, x: x.x, card: { ...face, cost: price }, state: open ? 'open' : x.up ? 'up' : 'down',
      ...(open ? { affordable: mine && price <= power, need: price - power } : { under: agesCoveredBy(pyr, i) }),
      ...(open && out === x.card ? { nextOut: true } : {}),
    }]
  })
  // the Age began at the end of the last turn: no more than this turn's own 'turn' entry since its 'age' entry
  const ageN = [...gs.log].reverse().find(e => e.kind === 'keyword' && e.note === 'age')?.n ?? -1
  const turnsSince = gs.log.filter(e => e.kind === 'turn' && e.n > ageN).length
  return {
    age: gs.wlAge ?? 1, rows: Math.max(1, ...pyr.map(x => x.row + 1)), left: agesLeft(gs), takes: agesTakes(gs), takesMax: AGES_RULES.takes,
    ...(ageN > 0 && turnsSince <= 1 && (gs.wlAge ?? 1) > 1 ? { fresh: true } : {}),
    cells, ...(onOpenCovered ? { onOpenCovered } : {}),
  }
}
