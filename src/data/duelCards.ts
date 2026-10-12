// 7 Wonders Duel: the base game's cards, Wonders and progress tokens, as data (HANDOFF_SEVENWONDERS.md §9 step 3).
// Ids match the design's components and harness. Written from the rulebook as remembered by the design and checked
// again here, then corrected by the owner of the game (HANDOFF.md decision #108).

import type { Age, Card, CardColour, Cost, Effect, Resource, Science, Wonder, ProgressToken } from '../types/duel'
import { EXAMPLE_WONDERS, EXAMPLE_PROGRESS } from './duelExamples'

const c = (id: string, name: string, age: Age, colour: CardColour, cost: Cost, effects: Effect[], chain: { to?: string; from?: string } = {}): Card =>
  ({ id, name, age, colour, cost, effects, ...(chain.to ? { chainTo: chain.to } : {}), ...(chain.from ? { chainFrom: chain.from } : {}) })
const R = (...r: Resource[]) => ({ resources: r })
const P = (...r: Resource[]): Effect => ({ kind: 'produce', resources: r })
const V = (n: number): Effect => ({ kind: 'points', n })
const S = (symbol: Science): Effect => ({ kind: 'science', symbol })
const SH = (n: number): Effect => ({ kind: 'shields', n })

export const AGE1: Card[] = [
  c('lumberYard', 'Lumber Yard', 1, 'brown', {}, [P('wood')]),
  c('loggingCamp', 'Logging Camp', 1, 'brown', { coins: 1 }, [P('wood')]),
  c('clayPool', 'Clay Pool', 1, 'brown', {}, [P('clay')]),
  c('clayPit', 'Clay Pit', 1, 'brown', { coins: 1 }, [P('clay')]),
  c('quarry', 'Quarry', 1, 'brown', {}, [P('stone')]),
  c('stonePit', 'Stone Pit', 1, 'brown', { coins: 1 }, [P('stone')]),
  c('glassworks', 'Glassworks', 1, 'grey', { coins: 1 }, [P('glass')]),
  c('press', 'Press', 1, 'grey', { coins: 1 }, [P('papyrus')]),
  c('theater', 'Theater', 1, 'blue', {}, [V(3)], { to: 'mask' }),
  c('altar', 'Altar', 1, 'blue', {}, [V(3)], { to: 'moon' }),
  c('baths', 'Baths', 1, 'blue', R('stone'), [V(3)], { to: 'drop' }),
  c('apothecary', 'Apothecary', 1, 'green', R('glass'), [S('wheel'), V(1)]),
  c('workshop', 'Workshop', 1, 'green', R('papyrus'), [S('plumb'), V(1)]),
  c('scriptorium', 'Scriptorium', 1, 'green', { coins: 2 }, [S('quill')], { to: 'book' }),
  c('pharmacist', 'Pharmacist', 1, 'green', { coins: 2 }, [S('mortar')], { to: 'gear' }),
  c('guardTower', 'Guard Tower', 1, 'red', {}, [SH(1)]),
  c('stable', 'Stable', 1, 'red', R('wood'), [SH(1)], { to: 'horseshoe' }),
  c('garrison', 'Garrison', 1, 'red', R('clay'), [SH(1)], { to: 'sword' }),
  c('palisade', 'Palisade', 1, 'red', { coins: 2 }, [SH(1)], { to: 'tower' }),
  c('stoneReserve', 'Stone Reserve', 1, 'yellow', { coins: 3 }, [{ kind: 'trade', resources: ['stone'] }]),
  c('clayReserve', 'Clay Reserve', 1, 'yellow', { coins: 3 }, [{ kind: 'trade', resources: ['clay'] }]),
  c('woodReserve', 'Wood Reserve', 1, 'yellow', { coins: 3 }, [{ kind: 'trade', resources: ['wood'] }]),
  c('tavern', 'Tavern', 1, 'yellow', {}, [{ kind: 'coins', n: 4 }], { to: 'jug' }),
]
export const AGE2: Card[] = [
  c('sawmill', 'Sawmill', 2, 'brown', { coins: 2 }, [P('wood', 'wood')]),
  c('brickyard', 'Brickyard', 2, 'brown', { coins: 2 }, [P('clay', 'clay')]),
  c('shelfQuarry', 'Shelf Quarry', 2, 'brown', { coins: 2 }, [P('stone', 'stone')]),
  c('glassBlower', 'Glass-Blower', 2, 'grey', {}, [P('glass')]),
  c('dryingRoom', 'Drying Room', 2, 'grey', {}, [P('papyrus')]),
  c('courthouse', 'Courthouse', 2, 'blue', R('wood', 'wood', 'glass'), [V(5)]),
  c('statue', 'Statue', 2, 'blue', R('clay', 'clay'), [V(4)], { from: 'mask', to: 'column' }),
  c('temple', 'Temple', 2, 'blue', R('wood', 'papyrus'), [V(4)], { from: 'moon', to: 'sun' }),
  c('aqueduct', 'Aqueduct', 2, 'blue', R('stone', 'stone', 'stone'), [V(5)], { from: 'drop' }),
  c('rostrum', 'Rostrum', 2, 'blue', R('stone', 'wood'), [V(4)], { to: 'laurel' }),
  c('library', 'Library', 2, 'green', R('stone', 'wood', 'glass'), [S('quill'), V(2)], { from: 'book' }),
  c('dispensary', 'Dispensary', 2, 'green', R('clay', 'clay', 'stone'), [S('mortar'), V(2)], { from: 'gear' }),
  c('school', 'School', 2, 'green', R('wood', 'papyrus', 'papyrus'), [S('wheel'), V(1)], { to: 'harp' }),
  c('laboratory', 'Laboratory', 2, 'green', R('wood', 'glass', 'glass'), [S('plumb'), V(1)], { to: 'lamp' }),
  c('horseBreeders', 'Horse Breeders', 2, 'red', R('clay', 'wood'), [SH(1)], { from: 'horseshoe' }),
  c('barracks', 'Barracks', 2, 'red', { coins: 3 }, [SH(1)], { from: 'sword' }),
  c('archeryRange', 'Archery Range', 2, 'red', R('stone', 'wood', 'papyrus'), [SH(2)], { to: 'target' }),
  c('paradeGround', 'Parade Ground', 2, 'red', R('clay', 'clay', 'glass'), [SH(2)], { to: 'helmet' }),
  c('walls', 'Walls', 2, 'red', R('stone', 'stone'), [SH(2)]),
  c('forum', 'Forum', 2, 'yellow', { coins: 3, resources: ['clay'] }, [{ kind: 'choice', resources: ['glass', 'papyrus'] }]),
  c('caravansery', 'Caravansery', 2, 'yellow', { coins: 2, resources: ['glass', 'papyrus'] }, [{ kind: 'choice', resources: ['wood', 'clay', 'stone'] }]),
  c('customsHouse', 'Customs House', 2, 'yellow', { coins: 4 }, [{ kind: 'trade', resources: ['papyrus', 'glass'] }]),
  c('brewery', 'Brewery', 2, 'yellow', {}, [{ kind: 'coins', n: 6 }], { to: 'barrel' }),
]
export const AGE3: Card[] = [
  c('senate', 'Senate', 3, 'blue', R('clay', 'clay', 'stone', 'papyrus'), [V(5)], { from: 'laurel' }),
  c('obelisk', 'Obelisk', 3, 'blue', R('stone', 'stone', 'glass'), [V(5)]),
  c('gardens', 'Gardens', 3, 'blue', R('clay', 'clay', 'wood', 'wood'), [V(6)], { from: 'column' }),
  c('pantheon', 'Pantheon', 3, 'blue', R('clay', 'wood', 'papyrus', 'papyrus'), [V(6)], { from: 'sun' }),
  c('palace', 'Palace', 3, 'blue', R('clay', 'stone', 'wood', 'glass', 'glass'), [V(7)]),
  c('townHall', 'Town Hall', 3, 'blue', R('stone', 'stone', 'stone', 'wood', 'wood'), [V(7)]),
  c('university', 'University', 3, 'green', R('clay', 'glass', 'papyrus'), [S('astrolabe'), V(2)], { from: 'harp' }),
  c('observatory', 'Observatory', 3, 'green', R('stone', 'papyrus', 'papyrus'), [S('astrolabe'), V(2)], { from: 'lamp' }),
  c('academy', 'Academy', 3, 'green', R('stone', 'wood', 'glass', 'glass'), [S('sundial'), V(3)]),
  c('study', 'Study', 3, 'green', R('wood', 'wood', 'glass', 'papyrus'), [S('sundial'), V(3)]),
  c('arsenal', 'Arsenal', 3, 'red', R('clay', 'clay', 'clay', 'wood', 'wood'), [SH(3)]),
  c('pretorium', 'Pretorium', 3, 'red', { coins: 8 }, [SH(3)]),
  c('fortifications', 'Fortifications', 3, 'red', R('stone', 'stone', 'clay', 'papyrus'), [SH(2)], { from: 'tower' }),
  c('siegeWorkshop', 'Siege Workshop', 3, 'red', R('wood', 'wood', 'wood', 'glass'), [SH(2)], { from: 'target' }),
  c('circus', 'Circus', 3, 'red', R('clay', 'clay', 'stone', 'stone'), [SH(2)], { from: 'helmet' }),
  c('chamberOfCommerce', 'Chamber of Commerce', 3, 'yellow', R('papyrus', 'papyrus'), [{ kind: 'coinsPer', n: 3, per: 'grey' }, V(3)]),
  c('port', 'Port', 3, 'yellow', R('wood', 'glass', 'papyrus'), [{ kind: 'coinsPer', n: 2, per: 'brown' }, V(3)]),
  c('armory', 'Armory', 3, 'yellow', R('stone', 'stone', 'glass'), [{ kind: 'coinsPer', n: 1, per: 'red' }, V(3)]),
  c('lighthouse', 'Lighthouse', 3, 'yellow', R('clay', 'clay', 'glass'), [{ kind: 'coinsPer', n: 1, per: 'yellow' }, V(3)], { from: 'jug' }),
  c('arena', 'Arena', 3, 'yellow', R('clay', 'stone', 'wood'), [{ kind: 'coinsPer', n: 2, per: 'wonder' }, V(3)], { from: 'barrel' }),
]
export const GUILDS: Card[] = [
  c('merchantsGuild', 'Merchants Guild', 3, 'purple', R('clay', 'wood', 'glass', 'papyrus'), [{ kind: 'guild', per: 'yellow', points: 1, coins: 1 }]),
  // brown and grey cards together
  c('shipownersGuild', 'Shipowners Guild', 3, 'purple', R('clay', 'stone', 'glass', 'papyrus'), [{ kind: 'guild', per: 'brownGrey', points: 1, coins: 1 }]),
  c('buildersGuild', 'Builders Guild', 3, 'purple', R('stone', 'stone', 'clay', 'wood', 'glass'), [{ kind: 'guild', per: 'wonder', points: 2 }]),
  c('magistratesGuild', 'Magistrates Guild', 3, 'purple', R('wood', 'wood', 'clay', 'papyrus'), [{ kind: 'guild', per: 'blue', points: 1, coins: 1 }]),
  c('scientistsGuild', 'Scientists Guild', 3, 'purple', R('clay', 'clay', 'wood', 'wood'), [{ kind: 'guild', per: 'green', points: 1, coins: 1 }]),
  c('moneylendersGuild', 'Moneylenders Guild', 3, 'purple', R('stone', 'stone', 'wood', 'wood'), [{ kind: 'guild', per: 'coins', points: 1 }]),
  c('tacticiansGuild', 'Tacticians Guild', 3, 'purple', R('stone', 'stone', 'clay', 'papyrus'), [{ kind: 'guild', per: 'red', points: 1, coins: 1 }]),
]

const W = (id: string, name: string, cost: Resource[], effects: Effect[]): Wonder => ({ id, name, cost, effects })
export const WONDERS: Record<string, Wonder> = Object.fromEntries([
  ...EXAMPLE_WONDERS,
  W('circusMaximus', 'Circus Maximus', ['glass', 'wood', 'stone', 'stone'], [{ kind: 'destroy', colour: 'grey' }, SH(1), V(3)]),
  W('colossus', 'The Colossus', ['glass', 'clay', 'clay', 'clay'], [SH(2), V(3)]),
  W('greatLighthouse', 'The Great Lighthouse', ['papyrus', 'papyrus', 'stone', 'wood'], [{ kind: 'choice', resources: ['wood', 'stone', 'clay'] }, V(4)]),
  W('hangingGardens', 'The Hanging Gardens', ['papyrus', 'glass', 'wood', 'wood'], [{ kind: 'coins', n: 6 }, { kind: 'playAgain' }, V(3)]),
  W('mausoleum', 'The Mausoleum', ['papyrus', 'glass', 'glass', 'clay', 'clay'], [{ kind: 'fromDiscard' }, V(2)]),
  W('piraeus', 'Piraeus', ['clay', 'stone', 'wood', 'wood'], [{ kind: 'choice', resources: ['papyrus', 'glass'] }, { kind: 'playAgain' }, V(2)]),
  W('sphinx', 'The Sphinx', ['glass', 'glass', 'clay', 'stone'], [{ kind: 'playAgain' }, V(6)]),
  W('templeOfArtemis', 'The Temple of Artemis', ['papyrus', 'glass', 'stone', 'wood'], [{ kind: 'coins', n: 12 }, { kind: 'playAgain' }]),
].map(w => [w.id, w]))

const PT = (id: string, name: string, short: string, text: string): ProgressToken => ({ id, name, short, effects: [{ kind: 'text', text }] })
export const PROGRESS: Record<string, ProgressToken> = Object.fromEntries([
  ...EXAMPLE_PROGRESS,
  PT('architecture', 'Architecture', 'Wonders cost 2 fewer resources', 'Every Wonder you build from now on costs 2 fewer resources (your choice which).'),
  PT('economy', 'Economy', 'Their trading coins come to you', 'When your opponent pays the bank to trade, those coins come to you instead.'),
  PT('masonry', 'Masonry', 'Blue cards cost 2 fewer resources', 'Every blue card you build from now on costs 2 fewer resources.'),
  PT('mathematics', 'Mathematics', '3 points per progress token', 'At the end, 3 points for each progress token you hold (this one too).'),
  PT('philosophy', 'Philosophy', '7 points', 'Worth 7 points at the end.'),
  PT('theology', 'Theology', 'Every Wonder: play again', 'Every Wonder you build from now on lets you play again.'),
].map(t => [t.id, t]))

export const AGE_CARDS: Record<Age, Card[]> = { 1: AGE1, 2: AGE2, 3: AGE3 }
export const CARDS: Record<string, Card> = Object.fromEntries([...AGE1, ...AGE2, ...AGE3, ...GUILDS].map(x => [x.id, x]))
export const WONDER_IDS = Object.keys(WONDERS)
export const PROGRESS_IDS = Object.keys(PROGRESS)
