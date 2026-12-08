// The DC sound pack's cue-name contract: every name a screen or a beat may play, grouped. The pack (audio/packs/dc.ts) must
// have every one of them (dcCues.test.ts checks), so a screen can never ask for a sound that isn't there.

export const DC_UI_CUES = [
  'tap', 'press', 'select', 'unselect', 'cardOpen', 'cardClose', 'read', 'sheetOpen', 'sheetClose', 'tab', 'page',
  'menuOpen', 'menuClose', 'back', 'toggle', 'copy', 'error', 'confirm', 'ok', 'undo', 'playAll', 'playAllStop', 'endTurn',
  'look', 'callBack', 'seatTap', 'pickerOpen', 'emoteSend', 'chatSend', 'kickVote', 'coinCall', 'skip', 'join', 'leave',
  'startGame', 'playAgain', 'call', 'set:base', 'set:bn', 'set:jld', 'set:wol',
  'sheetIn', 'sheetOut', 'toast', 'countdown', 'tick', // DC's own versions of the names every game has
] as const

export const DC_TABLE_CUES = [
  'zap', 'wham', 'zrakk', 'klik', 'fwump', 'punch', 'cardLand', 'cardFly', 'powerTag', 'powerLand', 'bonus', 'tagPop',
  'deal', 'discard', 'topdeck', 'sweep', 'shuffle', 'refill', 'reflow', 'undoSeen', 'kicked', 'chipPop',
  'kaChing', 'stamp', 'whoom', 'ugh', 'rrrip', 'entomb', 'pow', 'incoming', 'clang', 'oof', 'hitYou', 'kaBoom', 'boom',
  'turnPass', 'frozen', 'thawed', 'discFlip', 'tuck', 'untuck', 'cardShown', 'location', 'answered', 'yourTurn',
] as const

export const DC_NEWS_CUES = [
  'newsHit', 'newsItem', 'notAScratch', 'recap', 'recapTag', 'ownPill', 'shownTop', 'shownHands', 'yourCardPlayed', 'emote', 'chat',
] as const

export const DC_BN_CUES = ['rise', 'madness', 'haunt', 'fallen', 'reborn', 'restored', 'surveil', 'toPile', 'risePay', 'cryptOpen'] as const
export const DC_JLD_CUES = ['ommm', 'seal', 'surge', 'returned', 'blegh', 'sealToast', 'zone'] as const
export const DC_WOL_CUES = ['called', 'knockedOut', 'lineupSweep', 'undying', 'crownPop', 'mill', 'delirium', 'devour', 'resurrect', 'dredge', 'tithe', 'evolve',
  'recall', 'delve', 'entomb', 'ember', 'returned', 'willGain', 'willSpend', 'construct', 'slotDestroyed', 'cleared', 'owned'] as const
export const DC_COUNT_CUES = ['countGroup', 'countPaid', 'leadChange', 'countVillains', 'win', 'lose', 'draw'] as const

/** Whole scenes: they play on the scene bus and fade when the screen closes (`scenes` in the pack). The villains' themes
 *  (`villain:<id>`) are scenes too, and come from villainCue(). */
export const DC_SCORE_CUES = [
  'gameStart:base', 'gameStart:bn', 'gameStart:jld', 'gameStart:wol', 'heroesDealt', 'draftOpen', 'blackLantern',
  'transform', 'revert', 'drumroll', 'youWin', 'theyWin', 'endTheme',
] as const

export const DC_CORPS = ['green', 'yellow', 'red', 'blue', 'violet', 'orange', 'indigo', 'black', 'white'] as const
export type DcCorps = typeof DC_CORPS[number]
export const ringCue = (corps: string) => `ring:${corps}`
export const heroCue = (id: string) => `hero:${id}`
export const villainCue = (id: string) => `villain:${id}`
/** A War of Light commander's call (its CALLED! moment), by its card id (wlc…). */
export const commanderCue = (id: string) => `commander:${id}`
/** A War of Light Super-Villain's defeat score, by its id. */
export const defeatCue = (id: string) => `defeat:${id}`

export type DcFlavour = 'base' | 'bn' | 'jld' | 'wol'
/** Cues with a version for a set: `name@bn` is tried before `name` (dcCue in components/dc/sound.ts). */
export const DC_VARIANTS: Record<Exclude<DcFlavour, 'base'>, string[]> = {
  jld: ['tap', 'deal', 'refill', 'cardFly', 'powerLand', 'yourTurn', 'turnPass', 'shuffle', 'sheetOpen'],
  bn: ['yourTurn', 'deal', 'powerLand', 'turnPass', 'shuffle'],
  wol: [
    'yourTurn', 'powerLand', 'deal', 'turnPass', 'incoming', 'hitYou', 'clang',
    // the small sounds, in G Lydian on the bank (packs/dcWolTable.ts)
    'tap', 'press', 'select', 'unselect', 'cardOpen', 'cardClose', 'read', 'sheetOpen', 'sheetClose', 'back', 'seatTap', 'confirm',
    'endTurn', 'playAll', 'playAllStop', 'cardFly', 'cardLand', 'zap', 'wham', 'zrakk', 'klik', 'fwump', 'powerTag', 'bonus', 'tagPop',
    'chipPop', 'discard', 'sweep', 'refill', 'reflow', 'kaChing', 'shuffle',
    // every other in-game sound, in the comic kit (packs/dcWolMore.ts)
    'undoSeen', 'entomb', 'newsHit', 'newsItem',
    'tab', 'page', 'menuOpen', 'menuClose', 'toggle', 'error', 'ok', 'undo', 'look', 'callBack', 'pickerOpen', 'skip',
    'call', 'sheetIn', 'sheetOut', 'toast', 'countdown', 'tick', 'punch', 'topdeck', 'stamp', 'whoom', 'ugh', 'rrrip',
    'pow', 'oof', 'kaBoom', 'boom', 'discFlip', 'tuck', 'cardShown', 'location', 'answered', 'notAScratch', 'recap', 'recapTag',
    'ownPill', 'shownTop', 'shownHands', 'yourCardPlayed', 'rise', 'risePay', 'madness', 'restored', 'surveil',
    'toPile', 'cryptOpen', 'blackLantern', 'countGroup', 'countPaid', 'leadChange', 'countVillains', 'drumroll', 'youWin', 'theyWin', 'win', 'lose',
    'draw', 'endTheme', 'draftOpen', 'heroesDealt',
  ],
}

/** The ambience beds, by set. */
export const DC_BEDS = ['gotham', 'crypt', 'mystery', 'lantern'] as const
export type DcBed = typeof DC_BEDS[number]

type SetFlags = { set?: string; bn?: boolean; wol?: boolean } | null | undefined
export const dcFlavour = (st: SetFlags): DcFlavour => (st?.wol ? 'wol' : st?.set === 'jld' ? 'jld' : st?.bn ? 'bn' : 'base')
export const dcBed = (st: SetFlags): DcBed => ({ wol: 'lantern', jld: 'mystery', bn: 'crypt', base: 'gotham' } as const)[dcFlavour(st)]

export const DC_ALL_CUES: string[] = [
  ...DC_UI_CUES, ...DC_TABLE_CUES, ...DC_NEWS_CUES, ...DC_BN_CUES, ...DC_JLD_CUES, ...DC_WOL_CUES, ...DC_COUNT_CUES, ...DC_SCORE_CUES,
  ...DC_CORPS.map(ringCue),
  ...Object.entries(DC_VARIANTS).flatMap(([f, names]) => names.map(n => `${n}@${f}`)),
]
