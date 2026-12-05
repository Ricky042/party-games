// rv=1 (bots.ts): the model for the patch in force. Kept apart from revalue.ts so that one stays pure.
import { WL_MAIN_DECK } from '../../../data/dcWolCards'
import { rawValue } from '../../../utils/dc/bots/planner'
import type { ExpertModel } from '../../../utils/dc/bots/expert'
import { currentPatch, patchedCard, pristineCard } from '../patch'
import { fitKappa, revalueModel } from './revalue'

const kappas = new WeakMap<ExpertModel, number[]>()

/** The model with the cards the patch in force touches revalued (the model itself when none, or when there is none). */
export function revalued(model: ExpertModel | undefined): ExpertModel | undefined {
  const p = currentPatch()
  if (!model || !p) return model
  let kappa = kappas.get(model)
  if (!kappa) {
    kappa = fitKappa(model, Object.fromEntries(WL_MAIN_DECK.map(c => [c.id, rawValue(pristineCard(c.id))])))
    kappas.set(model, kappa)
  }
  const ids = [...new Set([...Object.keys(p.cards ?? {}), ...(p.set ?? []).map(s => s.id)])].filter(id => WL_MAIN_DECK.some(c => c.id === id))
  const deltas = Object.fromEntries(ids.map(id => [id, rawValue(patchedCard(id)) - rawValue(pristineCard(id))]))
  return revalueModel(model, deltas, kappa, Object.fromEntries(ids.map(id => [id, pristineCard(id).cost])))
}
