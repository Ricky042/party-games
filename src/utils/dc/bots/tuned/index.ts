// The weights a tuning run (src/sim/dc/tune.ts) accepted, one file a set; empty means the defaults.
import base from './base.json'
import bn from './bn.json'
import bnPrinted from './bnPrinted.json'
import jld from './jld.json'
import wol from './wol.json'
import type { BotSet } from '../types'
import { clampWeights, type BotWeights } from '../weights'

const FILES: Record<BotSet, { weights: Partial<BotWeights> }> = { base, bn, bnPrinted, jld, wol }
export const tunedWeights = (set: BotSet): BotWeights => clampWeights(FILES[set].weights)
