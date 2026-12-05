// The weights a tuning run (src/sim/dc/tune.ts) accepted, one file a set; empty means the defaults.
import base from './base.json'
import bn from './bn.json'
import bnPrinted from './bnPrinted.json'
import jld from './jld.json'
import wol from './wol.json'
import type { BotSet } from '../types'
import { clampWeights, type BotWeights } from '../weights'

// Saltroad plays on War of Light's weights until its own fit (docs/games/dc-saltroad.md P4)
const FILES: Record<BotSet, { weights: Partial<BotWeights> }> = { base, bn, bnPrinted, jld, wol, saltroad: wol }
export const tunedWeights = (set: BotSet): BotWeights => clampWeights(FILES[set].weights)

// The expert's learned buy values (src/sim/dc/fit.ts), one file a set that has them; none: it buys by the planner's scores.
import wolExpert from './wolExpert.json'
// the base set's table (2026-12-03): fit generation 1 (1.38 against base Hard; generations 2 and 3 did no better)
import baseExpert from './baseExpert.json'
// Saltroad's table (docs/games/dc-saltroad.md P4): fitted by self-play over its own features (expert.ts SR_EXT_KEYS)
import saltroadExpert from './saltroadExpert.json'
import type { ExpertModel } from '../expert'
const EXPERT: Partial<Record<BotSet, ExpertModel>> = { wol: wolExpert as ExpertModel, base: baseExpert as ExpertModel, saltroad: saltroadExpert as ExpertModel }
// Master: the simulator league's best War of Light champion (src/sim/dc/leagueRun.ts, release/<lineage>.json), the user's yes 2026-11-24
import wolMaster from './wolMaster.json'
export const masterModel = (set: BotSet): ExpertModel | undefined => (set === 'wol' ? (wolMaster as ExpertModel) : set === 'base' ? MASTER_BASE : undefined)
// the base set's Master (2026-12-03): the climb's champion c001 from the base Expert's table (1.15 v the base Expert;
// generations 2-6 all lost to it, so the climb was stopped there)
import baseMaster from './baseMaster.json'
const MASTER_BASE: ExpertModel | undefined = baseMaster as ExpertModel
export const expertModel = (set: BotSet): ExpertModel | undefined => { const m = EXPERT[set]; return m && Object.keys(m.values).length ? m : undefined }
