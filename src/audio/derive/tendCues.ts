// Every cue name the Tend pack has: the contract between the screens that play a sound and the pack that makes it.
// A screen may only play a name from this list (a test checks the pack has each one). Add a name here and in the pack together.

export const TEND_UI_CUES = [
  'tap', 'select', 'unselect', 'sheetOpen', 'sheetClose', 'menuOpen', 'menuClose', 'back', 'toggle', 'copy', 'nope', 'undo', 'edit',
  'lookAround',
  // a two-note hang glide ending on the stop's own note: woods D4, farm E4, pond G4, mines A3, shop A4, depot C5
  'stop:woods', 'stop:farm', 'stop:pond', 'stop:mines', 'stop:shop', 'stop:depot',
  'join', 'leave', 'playAgain',
] as const

export const TEND_PLAY_CUES = [
  // the road: the day's tasks and the energy
  'tasksTaken', 'deal', 'taskStart', 'taskDone', 'energy', 'gain', 'claim', 'skip', 'move',
  // the farm
  'till', 'fence', 'trellis', 'plant', 'water', 'grow', 'harvest', 'harvestBig', 'animal',
  // the woods and the mines
  'dig', 'find', 'findRare', 'bonus', 'levelUp', 'geode', 'unlock',
  // the pond
  'roll', 'catch',
  // the shop and the depot
  'stamp', 'lineDone', 'coin', 'sell', 'place', 'rowDone',
  // the neighbours' cards
  'draw', 'keep', 'swap', 'gift', 'claimGifts', 'nbDone',
  // the round
  'finish', 'otherDone', 'allDone', 'roundStart', 'yourTurn',
] as const

export const TEND_SCORE_CUES = ['startGame', 'seasonScore', 'results', 'win'] as const

export const TEND_BEDS = ['valley'] as const
export const TEND_SONG_BEDS = ['song:aria-flow', 'song:mumi-flow', 'song:tide', 'song:current', 'song:blockwalk', 'song:lantern', 'song:starfield'] as const

export const TEND_ALL_CUES: string[] = [...TEND_UI_CUES, ...TEND_PLAY_CUES, ...TEND_SCORE_CUES]
