// DC Deck-Building Game, Justice League Dark: its DcRules. Not built yet (docs/games/dc-jld.md, step 4).
import type { DcRules } from './core'

const notYet = (): never => { throw new Error('Justice League Dark is not built yet') }

export const JLD_RULES: DcRules = {
  setup: notYet, play: notYet, step: notYet, defenses: notYet, endTurn: notYet, defeated: notYet,
  tieOnCards: true, peeks: new Set(),
}
