// Last Light: a co-op climb against War of Light's villains (docs: the plan in HANDOFF until its own doc is written).
// One room is one run: a short Ascent of foes, each beaten by breaking its printed Bonds (feats in War of Light's own
// keywords) before its clock runs out. Everyone plays their own deck at once; the host's phone resolves each round.
import type { WlColour, WlFoeOp } from '../data/dcWolCards'

export type LlPhase = 'lobby' | 'muster' | 'play' | 'react' | 'respite' | 'won' | 'lost'

/** What a Bond asks for. */
export type LlBondKind = 'will' | 'light' | 'spectrum' | 'champion' | 'madness' | 'undying' | 'devour' | 'resurrect'
  | 'mill' | 'delirium' | 'tithe' | 'strike' | 'raid'

/** A Bond: a feat the team must do within one round (RAID adds up across rounds). `n` by players: [solo, 2, 3, 4].
 *  `who`: TEAM adds everyone's up; ONE needs one player to do it alone. */
export interface LlBond {
  k: LlBondKind
  n: [number, number, number, number]
  who: 'team' | 'one'
  /** LIGHT: the Corps */
  colour?: WlColour
  /** MILL / DELIRIUM / TITHE: the threshold each player must reach (Mill 4, Delirium 4, Tithe 8) */
  at?: number
  /** Relic's WILL: 2 less for each colour the team played this round (his printed "costs 2 less") */
  lessPerColour?: number
}

/** A foe's Reaction op: War of Light's printed Attack ops, plus the Predator's own Delirium Attack turned round. */
export type LlFoeOp = WlFoeOp | { k: 'weaknessUnlessDelirium'; n: number }

export type LlPassive = 'krona' | 'relic' | 'raid'

export interface LlFoe {
  /** the War of Light card */
  id: string
  /** 1 or 2 for a villain; 3 for a Super-Villain */
  tier: 1 | 2 | 3
  /** rounds before it gets away (or, for a Super-Villain, before the run ends) */
  clock: number
  bonds: LlBond[]
  /** every round, after the reveal, on every player */
  reaction: LlFoeOp[]
  reactionText: string
  passive?: LlPassive
  passiveText?: string
  /** a Super-Villain's First Appearance, on arrival */
  fa?: LlFoeOp[]
  faText?: string
  /** a note on what this game changed from the printed card */
  adapted?: string
  /** Krona's Shared Clock: the team plays at most this many cards a round, by players */
  cap?: [number, number, number, number]
}

/** What one player did this round, for the Bonds. */
export interface LlTally {
  played: number
  /** the card ids played this round (for "played a hero" conditions) */
  ids: string[]
  /** cards played this round by Corps (a dark colour's never counted) */
  colours: Partial<Record<WlColour, number>>
  /** every card played this round by Corps, dark ones too: what Relic darkens next round (no Bond credit) */
  seen: Partial<Record<WlColour, number>>
  /** Power made (not spent) */
  power: number
  madness: number
  undying: number
  devour: number
  resurrect: number
  /** Attack cards played: STRIKEs on the foe */
  attacks: number
  destroyed: number
  /** Mill's count this round (cards from deck or hand into the discard pile) */
  mill: number
  /** Power poured into a RAID Bond this round */
  raid: number
}

/** Ops still to run on a player: a path into a card's War of Light data (`fx`, `madness`, `defend`, `fx/2/then`,
 *  `use`, `on/0`), never the ops themselves, so Firebase stores nothing but strings and numbers. */
export interface LlFrame {
  src: string
  path: string
  i: number
  /** how many the last op did (discarded, surveilled away), for "+1 Power for each" */
  last?: number
  lastCost?: number
}

export type LlAskKind = 'discard' | 'destroy' | 'devour' | 'resurrect' | 'take' | 'play' | 'surveil' | 'topdeck'

/** A choice the player must make before anything else happens. */
export interface LlAsk {
  kind: LlAskKind
  /** the cards that may be picked (instances) */
  cards: string[]
  min: number
  max: number
  /** the card asking (an instance), or '' for a foe's Reaction */
  src: string
  /** what the sheet says */
  title: string
  /** devour: the cost the card must have for the effect */
  need?: number
}

export type LlReact = 'take' | 'shield' | `defend:${string}`

export interface LlPlayer {
  id: string
  name: string
  isHost: boolean
  connected: boolean
  seatIndex: number
  /** the two commanders dealt at the muster, and the one picked ('' until then) */
  offer: string[]
  commander: string
  cmdCalled: boolean
  deck: string[]
  hand: string[]
  discard: string[]
  crypt: string[]
  /** played this round: into the discard pile at the clean-up */
  inPlay: string[]
  /** Power left to spend this round */
  power: number
  /** what this round remembers (War of Light's turn memory, and trigger limits) */
  mem: Record<string, number>
  tally: LlTally
  stack: LlFrame[]
  ask?: LlAsk
  /** Line-Up cards claimed this round (the host settles them at the reveal) */
  buys: { inst: string; at: number }[]
  /** Charge put in the Battery this round (2 Power each) */
  charged: number
  /** asked for OVERCHARGE this round (4 Charge: +1 round on the clock) */
  overcharge: boolean
  /** the Reaction choice, once made */
  react?: LlReact
  done: boolean
  /** the Respite */
  rewards: string[]
  reserve: string[]
  picked: string
  thins: number
  /** extra thins and rerolls bought with Charge this Respite */
  spend: number
  weapon: boolean
  respiteDone: boolean
  /** this player's own shuffles */
  seed: number
  /** a counter for naming new card instances (Weaknesses) */
  made: number
}

export interface LlFight {
  foe: string
  round: number
  /** rounds left, this one included */
  clock: number
  broken: number[]
  raid: number
  /** villains that got away, riding with this Super-Villain: their Reactions too */
  riders: string[]
  overcharged: boolean
}

/** The round just resolved, for the reveal. */
export interface LlReveal {
  round: number
  foe: string
  /** Bonds broken this round, in order */
  broke: number[]
  /** each Bond's value and need at the reveal */
  values: number[]
  needs: number[]
  outcome: 'beaten' | 'escaped' | 'lost' | 'on'
  /** Line-Up claims that lost to an earlier one */
  refunds: number
}

export interface LlLogEntry { t: string; by?: string }

export interface LlState {
  gameType: 'lastLight'
  roomCode: string
  phase: LlPhase
  hostId: string
  seatOrder: string[]
  createdAt: number
  seed: number
  ascent: { foe: string; sector: number }[]
  /** the fight the run is at (index into ascent) */
  at: number
  fight?: LlFight
  lineUp: string[]
  /** the round each Line-Up card came out (the two oldest are swept) */
  lineAge: number[]
  mainDeck: string[]
  battery: number
  escaped: string[]
  beaten: string[]
  /** Relic: colours played last round, dark this round */
  dark: WlColour[]
  reveal?: LlReveal
  /** the Respite's spoils (the foe just beaten), or '' after an escape */
  spoils: string
  log: LlLogEntry[]
  players: Record<string, LlPlayer>
}
