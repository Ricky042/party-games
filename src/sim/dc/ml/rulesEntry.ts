// What the War of Light caretaker hashes to tell a change of the rules from a change of the training tools
// (ml/wolml/caretaker.py, docs/ml.md "The caretaker"): this file bundled and minified at the run's commit and at
// origin/main. Reachable from here: setting a game up, the rules, what may be done, and how a position and a card are
// shown to the net. A different hash means a net's games are no longer the same game, so a new run starts.
export { lobbyFor } from '../setups'
export { startDc } from '../../../utils/dc/core'
export { applyMove, legalMoves } from '../../../utils/dc/bots/moves'
export { viewOf } from '../../../utils/dc/bots/view'
export { decision, moveOpt, optionOpt, pickOpt, stopOpt } from '../../../utils/dc/ml/encode'
export { FEATURE_VERSION, cardFeatures } from '../../../utils/dc/ml/features'
export { SHAPES } from '../../../utils/dc/ml/net'
