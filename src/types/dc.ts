// DC Comics Deck-Building Game: the cards and the room's state, for both sets (the base set and Justice League Dark).
// The rules engine is src/utils/dc/ (re-exported by src/utils/dcLogic.ts). Firebase: optional keys are left out,
// never set to undefined.

/** The types the rules care about. A Super-Villain is a Villain (`superVillain: true`); a Weakness has no type, and
 *  nor has Justice League Dark's Mystic Ritual ('none'). */
export type DcCardType = 'hero' | 'villain' | 'superPower' | 'equipment' | 'location' | 'starter' | 'weakness' | 'none'

/** Which set a room plays. Absent in the state: the base set. 'rework' is the user's own redesign (2–6 players, the
 *  Pack, power sources and pips, Backstories, keywords): docs/games/dc-rework.md. */
export type DcSet = 'base' | 'jld' | 'rework' | 'origins'
/** Justice League Dark's game length: the Nemesis stack's size (rulebook p. 12). */
export type DcLength = 'standard' | 'short' | 'extended'
export type JldEdition = 'retail' | 'kickstarter' | 'promo'

export interface DcCard {
  id: string
  name: string
  type: DcCardType
  cost: number
  /** null: worked out at the end of the game (Green Arrow, Bizarro, Suicide Squad, Utility Belt) */
  vp: number | null
  /** in the box; one for each Super-Villain */
  copies: number
  /** as printed; lines split with \n */
  text: string
  defense?: true
  attack?: true
  superVillain?: true
  /** a Super-Villain's First Appearance – Attack, as printed */
  firstAppearance?: string

  // Justice League Dark only
  edition?: JldEdition
  /** stays in play once played (every Location, and Magical Shield) */
  ongoing?: true
  /** kept in the Transformation Zone: never in the main deck, only gained by Transforming */
  transformed?: true
  /** Transform: the card(s) it may become (Mary Bromfield has two; Vestments of Fate's is a character) */
  transformsInto?: string[]
  /** Revert: the card it goes back to, from the score pile */
  revertsTo?: string
  /** the blue banner, "After you Seal / destroy / discard this card…", which works on changing zone, not on play */
  afterBanner?: string
  /** a Nemesis (Super-Villain), 1 to 4 */
  level?: 1 | 2 | 3 | 4
  /** a Nemesis's Reward, resolved when it's defeated */
  reward?: string
  /** a First Appearance no Defense can stop */
  unavoidable?: true

  /** the Rework set's card: its source, pips, keywords and what it does, as data (src/data/dcRwCards.ts) */
  rw?: RwInfo
  /** War of Light's card: its colour and every effect, as data (src/data/dcWolCards.ts) */
  wl?: import('../data/dcWolCards').WlInfo
  /** DC Origins' card: its archetype, role and keywords (src/data/dcOriginsCards.ts) */
  or?: import('../data/dcOriginsCards').OrInfo

  // Blackest Night, the base set's expansion (docs/games/dc-blackest-night.md)
  /** Rise: on your turn, discard a card from your hand to play it from your discard pile; then it's destroyed or put on the bottom of the deck (#276) */
  rise?: true
  /** a Hero card's Black Lantern side (a card id): when this is destroyed it flips to that side, into its owner's hand */
  blBack?: string
  /** on a Black Lantern side: the front's card id */
  blFront?: string
}

// ── The Rework set (docs/games/dc-rework.md) ────────────────────────────────────────────────────────────────────
// Every card's effect is data: a list of steps (RwFx) the engine (src/utils/dc/rework.ts) runs in order. The printed
// text is written beside it by hand; dcRwCards.test.ts checks the two agree on the keywords.

export type RwSource = 'street' | 'science' | 'cosmic' | 'magic' | 'metahuman'
export type RwSubtype = 'hero' | 'villain' | 'equipment' | 'superPower' | 'location'
export type RwRarity = 'common' | 'uncommon' | 'rare' | 'backstory' | 'superVillain' | 'starter' | 'stack'

/** What a "+1 Power for each …" counts. */
export type RwCount =
  /** transformed cards you have in play (played this turn, or staying in play) */
  | 'transformedInPlay'
  /** other Training cards you've played this turn */
  | 'trainingPlayed'
  /** Training counters on the cards you've played this turn */
  | 'trainingCounters'
  /** other Metahuman cards you've played this turn */
  | 'metaPlayed'
  | 'weaknessesOwned'
  /** Deployed cards, and Mods attached to Equipment, you have in play */
  | 'deployedAndMods'
  /** Equipment you've played this turn, this card included */
  | 'equipmentPlayed'
  /** the different sources you've played this turn */
  | 'sourcesPlayed'

/** What an Attack does to each foe it hits. */
export type RwHit =
  | 'discard'          // discards a card
  | 'weakness'         // gains a Weakness
  | 'flipBackDiscard'  // flips back a transformed card in their discard pile (their choice)
  | 'topdeck'          // puts a card from their hand on top of their deck
  | 'millCost1'        // reveals their top card and discards it if it costs 1 or more

/** One step of a card's effect. */
export type RwFx =
  | { op: 'power'; n: number }
  | { op: 'draw'; n: number }
  /** +n Power (or a draw) for each of `count`, at most `max` */
  | { op: 'per'; count: RwCount; n: number; max?: number; draw?: true }
  | { op: 'rally'; sub: RwSubtype; then: RwFx[] }
  | { op: 'rampage'; x: number; then: RwFx[] }
  | { op: 'conquer'; then: RwFx[] }
  | { op: 'corrupt'; then: RwFx[] }
  | { op: 'mutate'; a: RwFx[]; b: RwFx[] }
  | { op: 'duo'; name: string; then: RwFx[] }
  /** if you own 2 or more Weaknesses */
  | { op: 'ifWeak2'; then: RwFx[] }
  /** you may destroy a card from there (never below 10 owned cards) */
  | { op: 'destroy'; from: 'discard' | 'handOrDiscard' }
  | { op: 'attack'; hit: RwHit }
  /** look at the top card of your deck; you may discard it */
  | { op: 'peek' }
  /** the next card you transform this turn costs n less to transform */
  | { op: 'tfDiscount'; n: number }
  /** transform a card you have in play without paying its Transform cost */
  | { op: 'freeTransform' }
  /** Two-Face: reveal your top card: cost 4+ → +5 Power; otherwise +2 Power and flip this back */
  | { op: 'twoFace' }
  /** you may flip this back; if you do, `then` */
  | { op: 'mayFlipBack'; then: RwFx[] }
  /** the top Super-Villain costs n less this turn */
  | { op: 'svLess'; n: number }
  /** add a +1 counter to each other Training card you've played this turn */
  | { op: 'counterUp' }
  /** keywords that are steps of the played text, in the order printed */
  | { op: 'training' }
  | { op: 'accelerate' }
  | { op: 'mimic'; x: number }

/** A First Appearance's effect on each player it hits. */
export type RwFa =
  | { op: 'discard'; n: number }
  | { op: 'discardRandom' }
  | { op: 'downTo'; n: number }
  | { op: 'weakness' }
  | { op: 'weaknessTop' }
  | { op: 'flipBack' }
  | { op: 'flipBackAll' }
  /** lose a Training counter; with none, discard a card */
  | { op: 'loseCounter' }
  /** the top n cards of the deck into the discard pile */
  | { op: 'mill'; n: number }
  /** n cards from the hand on top of the deck */
  | { op: 'topdeck'; n: number }
  /** choose: discard 2 cards, or gain a Weakness */
  | { op: 'discard2OrWeakness' }

export interface RwInfo {
  /** two for a bridge card, which has one hybrid pip matched by either and gives a pip of both when played */
  source: RwSource | 'colourless' | [RwSource, RwSource]
  /** pips beside the cost, 0–2 (a bridge's one hybrid pip counts 1) */
  pips: number
  /** the pips' source when it isn't the card's own (Billy Batson: Street front, Magic pips) */
  pipSource?: RwSource
  rarity: RwRarity
  /** as shown on the card, with values: "Transform 3", "Rally Equipment", "Rampage 6" */
  keywords: string[]
  /** the played effect */
  fx: RwFx[]
  /** Ritual: set aside when played; this resolves at the start of your next turn, then it's discarded */
  ritual?: RwFx[]
  /** Deploy: stays in play; upkeep each turn (discard a card from hand, or it goes to the discard pile) */
  deploy?: true
  /** Mod: attaches to an Equipment you have in play, which gains this card's text */
  mod?: true
  /** Defend: discard it from your hand to ignore an Attack, then this */
  defend?: RwFx[]
  /** Transform X: pay `cost` Power while it's in play to flip it to `to` (the back's card id) */
  transform?: { cost: number; to: string; weakness?: true }
  /** on a back: the front's card id */
  front?: string
  /** a Location's Ongoing: the first time each turn you play a card that matches, `fx`; or a standing discount */
  ongoing?: { first?: { transformed?: true; sub?: RwSubtype; keyword?: ('ritual' | 'corrupt' | 'accelerate')[] }; fx?: RwFx[]; svLess?: number }
  /** a printed price rule: Utility Costume costs 1 less for each transformed card in play (max 2) */
  costLess?: 'transformedInPlay2'
  /** game-end VP: Double Life, 1 for each transformed card you own (max 5) */
  gameEnd?: 'transformedOwned5'
  /** a Super-Villain's First Appearance, on every player (none for the starter) */
  fa?: RwFa[]
  /** a Super-Villain that can only be defeated with a transformed card in play */
  needsTransformed?: true
}

/** A Justice League Dark card: every one says which edition it's from. */
export type JldCard = DcCard & { edition: JldEdition }

/** The oversized hero cards: an ability that works every turn. */
export interface DcSuperHero {
  id: string
  name: string
  text: string
}

export interface JldCharacter extends DcSuperHero {
  edition: JldEdition
}

// ── The room ────────────────────────────────────────────────────────────────────────────────────────────────────
// Every physical card is an instance id, `<cardId>#<n>` (`kick#3`, `rasAlGhul#0`), so copies can be told apart.
// Piles are lists of instance ids. A deck's top is index 0; a discard pile's top is its last entry.

export type DcPhase = 'lobby' | 'playing' | 'ended'

export interface DcPlayer {
  id: string
  name: string
  isHost: boolean
  connected: boolean
  seatIndex: number
  /** a DcSuperHero (or Justice League Dark character) id; '' in the lobby, and while choosing a character */
  hero: string
  /** Justice League Dark: a second character put in front of the player (Vestments of Fate's Doctor Fate) */
  hero2?: string
  /** Justice League Dark: the two characters dealt, until one is kept */
  dealt?: string[]
  deck: string[]
  hand: string[]
  discard: string[]
  /** cards that stay in play in front of the player for the rest of the game: Locations, and in Justice League Dark
   *  any Ongoing card (Magical Shield) */
  locations: string[]
  /** put under the hero by Atrocitus's First Appearance; back on top of the deck when Atrocitus is defeated */
  underHero: string[]
  /** Justice League Dark: Sealed cards. Owned but not controlled, out of the deck for good, counted at the end */
  scorePile: string[]
  /** Justice League Dark: how each card in the score pile got there (where it was Sealed from, or 'defeated'), keyed
   *  by instance with '#' written '_' (Firebase keys can't hold '#'); for the score pile's rows */
  sealedFrom?: Record<string, string>
  /** Blackest Night: the player's destroyed cards, face up in front of them. Owned, so they count at the end */
  crypt?: string[]
  /** War of Light: the Victory Points bought (3 Power each), in front of the player, never in the deck; 1 VP each */
  wlVp?: string[]
  /** joined from Open rooms (the lobby's VIA OPEN ROOMS seat tag) */
  viaList?: true
  /** turned face down by Captain Cold's First Appearance until he is defeated: the hero's ability is off */
  heroDown?: true
  /** War of Light: what calling this player's commander costs over its printed cost (2 for each time it was knocked out; Volthoom) */
  cmdTax?: number
  /** War of Light: how many times this player's commander has been knocked out (its +2 badge, W3) */
  cmdKo?: number

  // The Rework set
  /** Ritual cards set aside, resolved at the start of the player's next turn */
  aside?: string[]
  /** Mods attached to an Equipment, keyed by the Equipment's instance with '#' written '_'; they travel with it */
  mods?: Record<string, string[]>
  /** Training counters (1–3), keyed by the card's front instance with '#' written '_'; they stay all game */
  counters?: Record<string, number>

  // DC Origins (docs/games/dc-origins.md). Allies on the Team, attached Equipment and Stays cards are all in
  // `locations` (in front of the player); these say which is which.
  /** the Team: Ally instances, in the order they joined */
  team?: string[]
  /** attached Equipment: who carries it ('hero' or an Ally's instance), keyed by the Equipment's instance with '#' written '_' */
  holds?: Record<string, string>
  /** Charge on the Super Hero (the bank) */
  charge?: number
  /** Charge on a card (an Equipment or an Ally), keyed by its instance with '#' written '_' */
  chargeOn?: Record<string, number>
  /** Weaknesses under a card (an Ally, or the Cursed Blade), keyed by its instance with '#' written '_' */
  under?: Record<string, string[]>
  /** Weaknesses this player destroyed (Black Canary's scoring line) */
  wkDestroyed?: number
}

/** Something a card asks one player to decide. The screens show it only to that player. */
export interface DcPrompt {
  /** defend: an Attack is coming (cards are your Defenses; none chosen = take it). choose: pick cards. option: pick one option */
  kind: 'defend' | 'choose' | 'option'
  /** the card asking (a card id, not an instance) */
  cardId: string
  /** who played it ('' for a Super-Villain's First Appearance) */
  by: string
  /** what to do, in a sentence */
  text: string
  /** the instances that can be picked */
  cards: string[]
  min: number
  max: number
  /** the counts allowed, when not every count from min to max is (Darkseid: none or two) */
  counts?: number[]
  options?: { id: string; label: string }[]
  /** the order picked matters (cards put back on a deck: the first picked ends up on top) */
  ordered?: true
  /** the cards picked must all differ in name or in card type (Black Adam, Upside-Down Man, Doctor Destiny) */
  distinct?: 'name' | 'type'
  /** what picking a card does, in a word for its stamp and the count bar (SEAL, DESTROY…); Justice League Dark's
   *  prompts say it, the base set's are named by card in components/dc/view.ts */
  verb?: string
  /** for an option prompt about cards (a Transform, a look at a deck): the cards to show beside the question */
  show?: string[]
}

export interface DcAnswer {
  cards: string[]
  option?: string
  /** Set on an answer of no cards and no option, which Firebase would otherwise drop (an empty list, then an empty
   *  object): Skip, TAKE IT. Read back as `{ cards: [] }`. */
  none?: true
}

/** Where the engine picks up once a prompt is answered: a card's handler and the step within it. */
export interface DcCont {
  card: string
  step: string
  by: string
  /** step data; lists may come back from Firebase missing when empty (read them through the engine's helpers) */
  data?: Record<string, unknown>
}

/** Prompts out to one or more players at once. When everyone has answered, the engine carries on. */
export interface DcPending {
  id: number
  prompts: Record<string, DcPrompt>
  answers: Record<string, DcAnswer>
  cont: DcCont
}

/** Work the engine still has to do, in order (a card's effect waits behind a prompt; its "after" step behind that). */
export type DcOp =
  | { k: 'play'; pid: string; inst: string; replay?: true }
  | { k: 'after'; pid: string; draws: number; logN?: number; p0?: number; srcs?: string[] }
  | { k: 'cont'; cont: DcCont }
  | { k: 'attack'; by: string; cardId: string; targets: string[]; step: string; data?: Record<string, unknown> }

/** The attack track (core.ts): attacks played on your turn resolve here, so you can keep playing meanwhile. */
export interface DcThread {
  queue: DcOp[]
  pending?: DcPending
}

/** A card borrowed for the turn: played without becoming yours. From the Line-Up (Emerald Knight) it goes back to its
 *  slot. Justice League Dark also borrows control of Locations (Houdini Key): `control`, and `owner` when it's a
 *  foe's (it stays in front of them); from the Line-Up it stays there. */
export interface DcBorrowed {
  inst: string
  slot: number
  control?: true
  owner?: string
  /** Incorporeal: it goes back to the Line-Up as soon as it leaves play, not only at the end of the turn */
  returns?: true
  /** a Location only controlled (Houdini Key) that was Sealed: it's in the score pile for the turn, then goes back
   *  where it was (rulebook p. 13, Floronic Man) */
  sealed?: true
}

export interface DcTurn {
  pid: string
  /** Power left to spend */
  power: number
  /** Power spent this turn (core.ts spend), for the recap's total */
  spent?: number
  /** the player's own cards played this turn (Locations go straight to `locations`) */
  played: string[]
  /** every card played this turn, borrowed and replayed ones too, in order (by card id): for "first", "other", Clayface */
  playedIds: string[]
  /** instances played this turn, any source, for Clayface */
  playedInsts: string[]
  borrowed: DcBorrowed[]
  /** card types played so far, for Locations ("your first Hero each turn") and High-Tech Hero */
  types: DcCardType[]
  /** a card with cost 2 or 3 has been played (Titans Tower) */
  played23: boolean
  /** bought or gained this turn (instances), for Dark Knight, Aquaman, Aquaman's Trident, Solomon Grundy */
  gained: string[]
  /** Villains bought or gained this turn (Wonder Woman) */
  villains: number
  /** The Flash: a card has told you to draw this turn; the extra card is owed until the card has resolved */
  flashUsed: boolean
  flashOwed: boolean
  /** Green Arrow's Bow: off the next Super-Villain's cost */
  svDiscount: number
  /** Aquaman's Trident: cards bought or gained this turn that may go on top of the deck */
  topDeck: number
  /** High-Tech Hero played before any Super Power or Equipment: +2 each when one is played */
  highTechOwed: number
  /** Dark Knight played before Catwoman */
  darkKnightOwed: number
  /** The Riddler's ability chosen: pay 3 Power to gain the top card of the main deck, any number of times */
  riddler: boolean
  /** Green Lantern's +3 has been given; Cyborg's two bonuses have been given */
  lanternDone: boolean
  cyborgPower: boolean
  cyborgDraw: boolean
  /** a Super-Villain was defeated this turn */
  defeated: boolean
  /** End turn has been pressed: the clean-up, refill and any First Appearance are under way */
  ending: boolean
  /** Justice League Dark's memory of the turn, by name: counts and once-per-turn uses (`seals`, `once:myrra#0`…);
   *  the Rework set's too (pips played, Power generated, transforms used) */
  mem?: Record<string, number>
  /** War of Light: a foe's cards Resurrected this turn, each `<inst>|<owner>`: back to that Crypt at the end of the turn */
  wlBorrowed?: string[]
  /** the Rework set: Conquer bonuses waiting for a Super-Villain to be defeated this turn */
  later?: { src: string; fx: RwFx[] }[]
}

/** One thing that happened, for the other players' view and for motion (§6 of the handoff). */
export interface DcLogEntry {
  n: number
  kind: 'turn' | 'play' | 'buy' | 'gain' | 'defeat' | 'reveal' | 'attack' | 'defend' | 'hit' | 'destroy' | 'end'
    | 'draw' | 'discard' | 'shuffle' | 'refill' | 'cleanup' | 'topdeck' | 'freeze' | 'thaw' | 'undo'
    /** Atrocitus: `card` went from by's hand under their hero (tuck), or from under it onto their deck (untuck) */
    | 'tuck' | 'untuck'
    /** `card` from the top of by's deck turned over for everyone to see, by `source` (Power Ring, X-Ray Vision, …) */
    | 'show'
    /** Justice League Dark: `card` into by's score pile (`from` where); `card` Transformed into `to` (an id), or
     *  Reverted back into `to`; a card added to the Line-Up from the main deck; a Weakness returned to its stack;
     *  control of a Location taken for the turn; a character kept */
    | 'seal' | 'transform' | 'revert' | 'surge' | 'return' | 'control' | 'pick'
    /** `card` given by `by` to `to`'s discard pile (The Joker), or to the Line-Up when there's no `to` (The Anti-Monitor);
     *  `card` dealt to by in a swap (Brainiac) */
    | 'pass' | 'swap'
    /** by's turn passed on by the host (`to`) while by was away (Skip) */
    | 'skip'
    /** by was voted out of the game (vote kick) */
    | 'kick'
    /** the Rework (design_handoff_rework/README.md §7): a Mod attached (card on to), a Training counter (count now), a
     *  Ritual set aside, Accelerate (count of 3, card played), Mimic (to copied), Rampage (count = X reached, note the
     *  bonus), Conquer, Corrupt and Mutate (note: both), the Pack cleared, the draft's pass (a new Pack dealt is 'refill') */
    | 'mod' | 'counter' | 'ritual' | 'accelerate' | 'mimic' | 'rampage' | 'conquer' | 'corrupt' | 'mutate' | 'packClear' | 'draftPass'
    /** the graveyard set: a card played by Madness (or sent back to the hand by it, on a foe's turn), played from the
     *  discard pile, Salvaged, Cycled, taken from the discard pile into the hand, destroyed by its own Flashback, a
     *  Rebirth (card's back  into the hand), an Offering ( the card destroyed), Morbid and Delirium going off,
     *  a Location's Ongoing */
    | 'madness' | 'madnessBack' | 'replay' | 'salvage' | 'cycle' | 'take' | 'flashback' | 'rebirth' | 'offering' | 'morbid' | 'delirium' | 'ongoing' | 'surveil'
    /** DC Origins: an Ally joins the Team or leaves it (to: 'hand', 'discard', 'destroyed'); an Equipment attached or
     *  moved (to: its holder); Charge gained or spent (count); an Unknown Origin transformed (to: the Origin's id) */
    | 'join' | 'leave' | 'attach' | 'move' | 'charge' | 'origin'
    /** War of Light: `card` left the Line-Up for the bottom of the main deck (`slot`), nothing having left it that turn */
    | 'sweep'
  by: string
  card?: string
  /** a second player, or a detail */
  to?: string
  /** where `card` came from (buy, gain, destroy, discard, topdeck) */
  from?: 'hand' | 'deck' | 'discard' | 'played' | 'lineUp' | 'kick' | 'superVillain' | 'weakness' | 'mainDeck' | 'destroyed' | 'locations' | 'crypt'
    | 'scorePile' | 'transformZone'
  /** the Line-Up slot, when from is 'lineUp' */
  slot?: number
  /** draw: how many; undo: how many log entries it took back */
  count?: number
  /** refill: the slots refilled, left to right */
  slots?: number[]
  /** play: the Power the card made (its hero bonus included) */
  power?: number
  /** play: the part of that Power the player's hero ability added */
  bonus?: number
  /** draw: what made it: a card or Location instance (`kidFlash#0`, `watchtower#0`) or a hero id (`cyborg`, `flash`) */
  source?: string
  /** show: what came of it ("+3 Power", "Discarded · gains a Weakness") */
  note?: string
  /** the player `card` was taken from, when it wasn't by's own (destroy, gain, control) */
  victim?: string
}

// ── Table talk (final_A/dc-chat §8): hero emotes and chat, at `talk/{roomCode}`, beside the room rather than in it, so
// a message never rewrites the game's state or replays its motion. The rules (database.rules.json) stamp `at` with the
// server's clock, hold each player to one emote per 3 s and a message to 1–200 characters.

/** The 8 emotes, then the 8 taunts and 8 memes (final_A/dc-chat §7b): 24 per hero. */
export const DC_EMOTE_MOODS = ['laugh', 'angry', 'cry', 'gg', 'wow', 'think', 'taunt', 'facepalm',
  'lol', 'sip', 'popcorn', 'zzz', 'bye', 'ez', 'loser', 'cool',
  'skill', 'ratio', 'cook', 'aura', 'sus', 'npc', 'w', 'mew'] as const
export type DcEmoteMood = typeof DC_EMOTE_MOODS[number]
/** Seconds between one player's emotes. */
export const DC_EMOTE_COOLDOWN_MS = 3000
/** A message's length, trimmed; up to DC_BUBBLE_MAX it also pops as a bubble over the sender's seat. */
export const DC_CHAT_MAX = 200
export const DC_BUBBLE_MAX = 40

/** A player's latest emote (`talk/{room}/emotes/{pid}`): each new one overwrites it, nothing is kept. */
export interface DcEmote { from: string; mood: DcEmoteMood; at: number }
/** A message (`talk/{room}/chat/{id}`), kept for the game so CHAT is rebuilt on a reconnect. */
export interface DcChatMsg { id: string; from: string; text: string; at: number
  /** whose turn it was when it was sent (CHAT splits the list by turn) */
  turn?: string }

export interface DcScore {
  pid: string
  vp: number
  superVillains: number
  weaknesses: number
  /** Justice League Dark: the part of `vp` from the score pile (the rest is the deck's), and the cards owned outside
   *  the score pile (the last tie-break) */
  pileVp?: number
  cards?: number
}

export interface DcState {
  /** 'dcRework': the Rework, a game of its own on More games, played by this engine with set 'rework' */
  gameType: 'dc' | 'dcRework' | 'dcOrigins'
  roomCode: string
  phase: DcPhase
  hostId: string
  createdAt: number
  players: Record<string, DcPlayer>
  seatOrder: string[]

  /** the set played (the host's choice in the lobby); absent: the base set */
  set?: 'jld' | 'rework' | 'origins'
  /** Justice League Dark's length */
  length?: DcLength
  /** the base set with its expansion Blackest Night shuffled in (always with the hero draft): its Crypts, Black
   *  Lantern backs and keywords */
  bn?: true
  /** War of Light (docs/games/dc-war-of-light.md): a set of its own played on the base set's rules in place of its
   *  main deck (the lobby's next expansion slot); its Crypts, keywords and heroes (data/dcWolCards.ts, utils/dc/wol.ts).
   *  Never with bn. */
  wol?: true
  /** War of Light: the Line-Up's cards in the order they came in, oldest first (the line-up moves on, wol.ts wolSweep) */
  wlOrder?: string[]
  /** War of Light: the Evolve counters on Black Lantern sides, by instance (its # written _), up to 5 each */
  wlEvolve?: Record<string, number>
  /** the base set: heroes drafted before the first turn instead of dealt (the first to pick plays last) */
  draft?: true

  /** the engine's random number state: every phone resolving the same state gets the same result */
  seed: number
  mainDeck: string[]
  /** DC Origins: the three stacks beside the Kick stack (Sidekick, Henchman, Gadget), by card id; top is the last entry */
  stacks?: Record<string, string[]>
  /** DC Origins: the Origins an Unknown Origin can become, by card id */
  originPiles?: Record<string, string[]>
  /** Justice League Dark's Transformation Zone: the Transformed cards, never bought, only gained by Transforming */
  transformZone?: string[]
  /** five slots ('' empty until the end of the turn); The Anti-Monitor's First Appearance can add more */
  lineUp: string[]
  /** the Kick stack; in Justice League Dark the Mystic Ritual stack, which can run out (top is the last entry) */
  kicks: string[]
  weaknesses: string[]
  /** top is index 0 */
  superVillains: string[]
  /** whether the top Super-Villain is face up (it's flipped at the end of the turn it's defeated in) */
  /** with Blackest Night: the base set's cards as printed, not revised (data/dcBnRevised.ts; the lobby's REVISED |
   *  PRINTED on the Blackest Night entry, #270) */
  bnPrinted?: true
  svFaceUp: boolean
  destroyed: string[]

  turn?: DcTurn
  queue: DcOp[]
  pending?: DcPending
  /** the attack track: an attack played this turn, still being answered */
  bg?: DcThread
  /** counts prompts, so each has its own id */
  promptCount: number
  log: DcLogEntry[]
  logCount: number
  /** turns begun so far (the log's TURN 8, Round A 4); rooms from before it count from their first new turn */
  turnCount?: number
  /** Vote kick (the user, 2026-11-08): who has voted to kick whom (target: voters), and who is out; a kicked player's
   *  turns pass and their prompts are answered by the host's phone, as an away player's would */
  kickVotes?: Record<string, string[]>
  kicked?: string[]
  /** Old rooms only: undo snapshots once kept in the room. Undo now lives on the acting phone (DcGameScreen); a room
   *  still carrying these drops them on its next move. */
  undo?: Record<string, string>
  /** at the end */
  scores?: DcScore[]
  winners?: string[]
}
