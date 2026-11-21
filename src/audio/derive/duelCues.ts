// Every cue name the Duel pack has: the contract between the screens that play a sound and the pack that makes it.
// A screen may only play a name from this list (a test checks the pack has each one). Add a name here and in the pack together.

export const DUEL_UI_CUES = [
  'tap',          // any button or tile with no sound of its own
  'tab',          // the TABLE / WAR / SCIENCE / CITIES / CARDS tab bar
  'sheetOpen', 'sheetClose',   // a sheet or panel sliding up and away (city, token, Wonder, card read)
  'cardOpen',     // a card lifted big to take or read (same moment as 'lift')
  'cardClose',    // put it back
  'lift', 'back', // the lift and the put-back of a card (older names, kept)
  'read',         // opening a card, Wonder, token or tree tile to read it
  'menuOpen', 'menuClose',
  'cityOpen', 'cityClose', // switching the camera to a city and back
  'skip',         // Skip on a cinematic or ending
  'copy',         // the room code copied
  'select',       // a Wonder or token or card picked in a list (highlight)
  'unselect',
  'confirm',      // Take / Build / Begin buttons that commit
  'build',        // Take card (construct)
  'discardPress', // Discard for coins
  'wonderPick',   // choosing which Wonder to build with a card
  'startGame', 'join', 'leave', 'error',
  'yourTurn', 'draftPick',
] as const

export const DUEL_BEAT_CUES = [
  'flip',         // a tile turning face up in the tree
  'rise',         // a card newly in the front row sliding in
  'reflow',       // the front row closing up
  'coinBump',     // a coin count changing on a plate
  'dealTile',     // one tile dealt at an Age
  'dealRow',      // the front row dealt
  'deckTap',      // the deck / discard pile tapped
  'announce',     // a banner moment (no cinematic)
  'plateLand',    // a plate pulsing as a card lands
  'tokenFly',     // the opponent's progress token flying to their plate
  'tokenRing',    // the chosen token ringed
  'ageStart',     // an Age's light coming up under its cinematic exit
  'countRow',     // one row of the score count
  'winPanel',     // an ending's panel arriving
  'pairChoose',   // a token highlighted on the pair pick
  'copied',
  'pillar',       // a science pillar filling
  'pillarPair',   // a pair pulse
  'warTrail',     // the war trail drawing
  'tokenLift',    // the war token lifting off the road
] as const

export const DUEL_SHOW_CUES = [
  'cardRise', 'cardFly', 'cardLand', 'discard', 'wood', 'stone', 'clay', 'glass', 'papyrus', 'coins', 'vp', 'shield',
  'warTab', 'pawnStep', 'tokenLoss', 'scienceTab', 'scienceLand', 'wonderTile', 'wonderSwell',
] as const

/** Each cinematic's sting. Moments by CinemaKey; every Wonder has its own (`wonder:<id>`, keyed here by id). */
export const DUEL_MOMENT_CUES = [
  'ageDawn', 'ageDay', 'ageDusk', 'warWin', 'warLose', 'sciWin', 'sciLose', 'civWin', 'civLose',
  'pairSting', 'tokenSting', 'again', 'coinLoss', 'eighth',
] as const

export const DUEL_WONDER_IDS = ['pyramids', 'artemis', 'gardens', 'library', 'colossus', 'lighthouse', 'mausoleum', 'circus', 'piraeus', 'sphinx', 'zeus', 'appian'] as const

export const DUEL_ALL_CUES: string[] = [
  ...DUEL_UI_CUES, ...DUEL_BEAT_CUES, ...DUEL_SHOW_CUES, ...DUEL_MOMENT_CUES,
  ...DUEL_WONDER_IDS.map(id => `wonder:${id}`),
]
