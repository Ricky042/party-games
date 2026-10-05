export type RoleId =
  // Trouble Brewing
  | 'washerwoman' | 'librarian' | 'investigator' | 'chef'
  | 'empath' | 'fortuneTeller' | 'undertaker' | 'monk'
  | 'ravenkeeper' | 'virgin' | 'slayer' | 'soldier' | 'mayor'
  | 'butler' | 'drunk' | 'recluse' | 'saint'
  | 'poisoner' | 'spy' | 'scarletWoman' | 'baron'
  | 'imp'
  // Bad Moon Rising
  | 'grandmother' | 'sailor' | 'chambermaid' | 'exorcist' | 'innkeeper'
  | 'gambler' | 'cannibal' | 'courtier' | 'professor' | 'minstrel'
  | 'teaLady' | 'pacifist' | 'fool' | 'soothsayer'
  | 'tinker' | 'moonchild' | 'goon' | 'lunatic'
  | 'godfather' | 'devilsAdvocate' | 'assassin' | 'mastermind'
  | 'zombuul' | 'pukka' | 'shabaloth' | 'po'
  // Prey
  | 'technician' | 'psychologist' | 'overseer' | 'volunteer' | 'surveyor'
  | 'recycler' | 'operator' | 'nullwave' | 'uplink' | 'bulwark'
  | 'cartographer' | 'custodian' | 'distiller'
  | 'transfusion' | 'malfunction' | 'cryptographer' | 'recoded'
  | 'weaver' | 'mimic' | 'telepath' | 'phantom'
  | 'nightmare'

export type BotcScript = 'troubleBrewing' | 'badMoonRising' | 'prey'

export type RoleType = 'townsfolk' | 'outsider' | 'minion' | 'demon'
export type Alignment = 'good' | 'evil'
export type GamePhase = 'lobby' | 'roleReveal' | 'firstNight' | 'day' | 'night' | 'ended'

export interface RoleDefinition {
  id: RoleId
  name: string
  type: RoleType
  alignment: Alignment
  ability: string
  firstNight: boolean
  otherNights: boolean
  // true = player actively makes a choice; false = passive/info-only
  hasNightChoice: boolean
}

export interface Player {
  id: string
  name: string
  role: RoleId
  displayRole: RoleId   // What the player's phone shows (Drunk sees a fake Townsfolk)
  alive: boolean
  ghostVoteUsed: boolean
  poisoned: boolean
  protected: boolean    // Monk protection applied this night
  seatIndex: number
  isHost: boolean
  connected: boolean
  roleRevealed: boolean
  hasActedThisNight: boolean
  butlerMasterId: string | null
  // Prey neuromod economy — meaningful only when GameState.script === 'prey'
  neuromodCurrency: number      // unspent neuromods
  installedTier: 0 | 1 | 2 | 3
}

// Precomputed info to display to a player during their night turn
export type NightInfoPayload =
  | { kind: 'evilReveal'; minionEntries: { name: string; role: string }[]; demonName: string; demonRole: string; bluffs: string[]; iAmDemon: boolean }
  | { kind: 'twoPlayer'; player1Name: string; player2Name: string; roleName: string; note: string }
  | { kind: 'count'; label: string; count: number; names?: string[] }
  | { kind: 'yesno'; question: string; answer: boolean }
  | { kind: 'undertaker'; executedName: string; roleName: string }
  | { kind: 'grimoire'; entries: { name: string; role: string; alive: boolean; poisoned?: boolean; protected?: boolean }[] }
  | { kind: 'roleList'; title: string; roles: string[] }
  | { kind: 'noOutsiders' }
  | { kind: 'chooseTarget'; prompt: string }
  | { kind: 'chooseTwoTargets'; prompt: string }
  | { kind: 'chooseThreeTargets'; prompt: string }
  | { kind: 'ravenkeeper'; targetName: string; roleName: string }
  | { kind: 'becameDemon'; note: string }
  | { kind: 'activeResult'; headline: string; detail?: string }
  | { kind: 'chooseRole'; prompt: string; roles: { id: RoleId; name: string }[] }
  | { kind: 'chooseTargetAndRole'; prompt: string; roles: { id: RoleId; name: string }[] }
  | { kind: 'chooseTargetAndOption'; prompt: string; options: { id: string; label: string }[] }

export interface Nomination {
  id: string
  nominatorId: string
  nominatedId: string
  votes: string[]      // IDs of players currently voting YES (execute)
  complete: boolean
  voteDeadlineAt: number | null  // epoch ms when voting closes automatically
}

export interface NightLogEntry {
  night: number
  summary: string
  /** The same line as data, so the history can be drawn in symbols (final_A/log/HANDOFF_LOG.md §3). Older games
   *  don't have it: the sheet falls back to `summary`. Never `undefined` in Firebase: leave the key out instead. */
  e?: NightEntry
}

/** What a player did at night, as the log draws it. One symbol each (design/logSymbols.ts). */
export type NightAct =
  | 'poison' | 'protect' | 'attack' | 'killSelf' | 'master' | 'drink' | 'exorcise' | 'watch' | 'guess' | 'drunk'
  | 'resurrect' | 'curse' | 'wait' | 'choose'
  // Prey
  | 'install' | 'mint' | 'audit' | 'link' | 'lock' | 'disguise'

/** What a "count" is a count of. */
export type NightCount = 'evilPairs' | 'evilNeighbours' | 'woke' | 'targeted' | 'evilBetween' | 'seatsAway' | 'other'

/**
 * One structured line of a player's night history. Player ids and RoleIds, never names, so the sheet can draw
 * tokens and medallions and the end-of-game reveal can compare it with the truth. `by` is another player when
 * the actor isn't you (the Moonchild's curse, which everyone is told).
 */
export type NightEntry =
  // what you did
  | { k: 'act'; act: NightAct; targets: string[]; role?: RoleId; by?: string; ok?: boolean }
  // what you learned
  | { k: 'oneOf'; ids: string[]; role?: RoleId; type?: 'townsfolk' | 'outsider' | 'minion' }
  | { k: 'count'; n: number; of: NightCount; ids?: string[]; label?: string }
  | { k: 'yesNo'; ids: string[]; yes: boolean; q: 'demon' | 'sameAlignment' }
  | { k: 'roleOf'; id: string; role: RoleId; via: 'undertaker' | 'ravenkeeper' | 'other' }
  | { k: 'team'; youAreDemon: boolean; demonId?: string; minionIds: string[]; minionRoles?: RoleId[]; bluffs: RoleId[] }
  | { k: 'grimoire'; rows: { id: string; role: RoleId; alive: boolean; poisoned?: boolean; protected?: boolean }[] }
  | { k: 'roles'; title: string; roles: RoleId[] }
  | { k: 'became'; role?: RoleId; evil?: boolean }
  // what happened to you
  | { k: 'died' }
  | { k: 'saved'; by: RoleId }
  | { k: 'blocked'; by: RoleId }
  | { k: 'result'; ok: boolean }

/** What only the app knew about a night: the living players whose abilities weren't working, and why. */
export interface NightTruth {
  poisoned: string[]
  drunk: string[]
}

/**
 * One public moment in the game, kept for the Game log (nominations are cleared each day, so this is
 * the history). `phase`/`n` say when: Night 1, Day 1, Night 2… Only what the whole table saw.
 */
export type GameEvent =
  | { t: 'nightDeaths'; phase: 'night'; n: number; deaths: string[] }
  | { t: 'nomination'; phase: 'day'; n: number; nominatorId: string; nomineeId: string; votes: string[]; needed: number; passed: boolean }
  | { t: 'execution'; phase: 'day'; n: number; id: string; survived: boolean; alreadyDead?: boolean }
  | { t: 'noExecution'; phase: 'day'; n: number }
  | { t: 'slayer'; phase: 'day'; n: number; shooterId: string; targetId: string; killed: boolean }
  | { t: 'virgin'; phase: 'day'; n: number; nominatorId: string; virginId: string }
  | { t: 'moonchild'; phase: 'day' | 'night'; n: number; moonchildId: string | null; targetId: string }

export interface GameState {
  roomCode: string
  /** One per game dealt (not per room): the key its result is saved under for the stats. Older games have none. */
  gameId?: string
  phase: GamePhase
  script: BotcScript
  dayNumber: number
  players: Record<string, Player>
  seatOrder: string[]
  nightStep: number
  nightActors: string[]           // playerIds with active choices this night
  nightInfoMap: Record<string, NightInfoPayload>
  nightChoices: Record<string, { t1: string | null; t2: string | null; t3?: string | null }>
  pukkaVictimId: string | null
  poSkippedLastNight: boolean
  lunaticPoSkippedLastNight: boolean  // Lunatic-as-Po's own charge state, tracked separately from the real Po's
  zombuulFakeDead: boolean
  shabalothLastTargetIds: string[]
  shabalothRegurgitationsUsed: number  // caps how many times Shabaloth can revive someone in a game
  shabalothMinionRegurgitated: boolean  // once a revived player turns out to be a Minion, unlocks one more (Townsfolk-only, higher-chance) revival
  outsiderKilledLastNight: boolean
  devilsAdvocateProtectedId: string | null
  assassinUsed: boolean
  mastermindActive: boolean
  goonDrunkedId: string | null   // player drunk-until-dusk by Goon's ability
  goonIsEvil: boolean            // Goon's current alignment (flips when targeted)
  moonchildRevengePending: boolean         // Moonchild died — awaiting target choice
  moonchildChosenTargetId: string | null   // broadcast to all players after Moonchild picks
  moonchildChosenTargetWasGood: boolean | null  // Goon's alignment captured at choice time
  // BMR Townsfolk state
  grandmotherGrandchildId: string | null  // who Grandmother watches over
  foolUsed: boolean                       // first-death protection already consumed
  pacifistUsed: boolean                   // Pacifist's one save for the game already spent
  pacifistMissedAttempts: number          // eligible executions that didn't trigger — raises next chance
  sailorDrunkId: string | null           // Sailor or their target is drunk this cycle
  exorcistLastTargetId: string | null    // Exorcist can't pick same player twice
  innkeeperProtectedIds: string[]        // two players Innkeeper is guarding this night
  innkeeperDrunkId: string | null        // which Innkeeper guest is drunk
  minstrelDrunkActive: boolean           // all players drunk after a Minion was executed
  courtierUsed: boolean                  // once-per-game Courtier ability spent
  courtierDrunkRole: RoleId | null       // which role is drunk'd by Courtier
  courtierNightsLeft: number             // countdown until Courtier drunk wears off
  professorUsed: boolean                 // once-per-game Professor ability spent
  soothsayerGuessedIds?: string[]        // players the Soothsayer has already guessed (can't guess the same one twice)
  cannibalRoleId: RoleId | null          // which role Cannibal currently has
  cannibalPoisoned: boolean              // ate an evil player — gained ability malfunctions
  cannibalOnceUsed: boolean              // Cannibal's once-per-game ability (Courtier/Professor) spent
  survivedExecutionId: string | null     // player who survived execution this round
  survivedExecutionPending: boolean      // day phase paused for host to acknowledge survival
  nightTimerEndsAt: number | null
  nightResolved: boolean          // true = resolution done, show dawn results
  dawnTimerEndsAt: number | null  // set after resolution; auto-breaks dawn when 0
  nominations: Record<string, Nomination>
  dayTimerEndsAt: number | null
  dayTimerPausedMs: number | null  // ms remaining when paused during a nomination
  executedTodayId: string | null
  executedTodayRole: RoleId | null
  killedLastNightIds: string[]
  eventLog?: GameEvent[]           // the public history for the Game log (older rooms may not have it)
  /** Hidden until the game ends: who was poisoned or drunk each night ("n1", "n2"…), for the end-of-game story. */
  nightTruth?: Record<string, NightTruth>
  scarletWomanActivatedId: string | null // who became the new Imp (if triggered)
  winner: 'good' | 'evil' | null
  winReason: string | null
  demonBluffs: RoleId[]
  fortuneTellerRedHerringId: string | null
  impOwnerId: string | null
  slayerUsed: boolean
  virginNominated: boolean
  ravenKeeperPromptId: string | null  // playerId of ravenkeeper waiting to act
  ravenKeeperChoiceId: string | null  // who they chose
  nightLog: Record<string, NightLogEntry[]>  // per-player history of what they were told each night
  // Prey state
  overseerBlockedId: string | null          // can't be nominated today
  nullwaveLinkIds: [string, string] | null  // targeting redirect pair, reset each night
  custodianLockedIds: string[]              // can't install tomorrow
  custodianDiscountIds: string[]            // next install costs 0 instead of 1
  distillerDrunkId: string | null           // reuses isDrunk() pattern
  phantomPoisonedId: string | null          // reuses isDrunk() pattern
  bulwarkProtectedId: string | null         // standing protection until it triggers
  bulwarkUsed: boolean
  volunteerSubstituteActive: boolean        // she offered herself as tonight's Nightmare target
  volunteerUsed: boolean
  recyclerUsed: boolean
  cryptographerMarkedId: string | null      // set once at game init
  cryptographerUsed: boolean
  recodedUsed: boolean
  mimicDisguiseRoleId: RoleId | null
  transfusionSwapPending: boolean           // Transfusion died — Nightmare gets a bonus swap choice next night
  neuromodHeirPromptId: string | null       // dying player with unspent currency, awaiting heir choice
  neuromodHeirChoiceId: string | null       // who they chose
  nightmareTieCandidateIds: string[]        // set when highest-tier is tied; demon picks among these
}
