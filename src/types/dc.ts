// DC Comics Deck-Building Game: the cards and the room's state, for both sets (the base set and Justice League Dark).
// The rules engine is src/utils/dc/ (re-exported by src/utils/dcLogic.ts). Firebase: optional keys are left out,
// never set to undefined.

/** The types the rules care about. A Super-Villain is a Villain (`superVillain: true`); a Weakness has no type, and
 *  nor has Justice League Dark's Mystic Ritual ('none'). */
export type DcCardType = 'hero' | 'villain' | 'superPower' | 'equipment' | 'location' | 'starter' | 'weakness' | 'none'

/** Which set a room plays. Absent in the state: the base set. */
export type DcSet = 'base' | 'jld'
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

  /** War of Light's card: its colour and every effect, as data (src/data/dcWolCards.ts) */
  wl?: import('../data/dcWolCards').WlInfo

  // Blackest Night, the base set's expansion (docs/games/dc-blackest-night.md)
  /** Rise: on your turn, discard a card from your hand to play it from your discard pile; then it's destroyed or put on the bottom of the deck (#276) */
  rise?: true
  /** a Hero card's Black Lantern side (a card id): when this is destroyed it flips to that side, into its owner's hand */
  blBack?: string
  /** on a Black Lantern side: the front's card id */
  blFront?: string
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
  /** the cards at the top of the deck that their owner saw go there (surveilled and kept, put on top), top first. Read it
   *  only through knownTopOf (core.ts): it is a claim that holds just while the deck still starts with it */
  topKnown?: string[]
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
  /** War of Light: Super-Villains kept as trophies, in front of the player, never in a zone a card reads; full VP */
  wlTrophies?: string[]
  /** War of Light: Super-Villains this player has beaten. It only goes up; the surcharge and the tie-break read it */
  wlBeat?: number
  /** War of Light: VP from a Super-Villain's passive (The Anti-Monitor's assist), added to this player's score */
  wlPassVp?: number
  /** War of Light, Parallax's Possession: Power banked for this player by a possessed foe, paid out at the start of their next turn */
  wlBank?: number
  /** joined from Open rooms (the lobby's VIA OPEN ROOMS seat tag) */
  viaList?: true
  /** a seat played by the host's phone (src/utils/dc/bots): how well it plays. Never counts as a person. */
  bot?: 'easy' | 'medium' | 'hard' | 'expert' | 'master' | 'champion'
  /** turned face down by Captain Cold's First Appearance until he is defeated: the hero's ability is off */
  heroDown?: true
  /** War of Light: what calling this player's commander costs over its printed cost (2 for each time it was knocked out; Volthoom) */
  cmdTax?: number
  /** War of Light: how many times this player's commander has been knocked out (its +2 badge, W3) */
  cmdKo?: number
  /** Saltroad: Omens held (docs/games/dc-saltroad.md); absent: none */
  srOmen?: number
  /** Saltroad: Legend Inscribed from Omens, added to the score */
  srInscribed?: number
  /** Saltroad: Bazaar cards set aside to buy later (at most 2), face up */
  srReserve?: string[]
  /** Saltroad: cards hitched this game (Old Tamun's Vow) */
  srHitches?: number
  /** Lantern Forge: the cards charged into this player's Battery (owned, never in the deck) */
  wlBattery?: string[]
  /** Lantern Forge: cards charged this game */
  wlCharges?: number
  /** Lantern Forge: Dredges made in this player's clean-up draw, which count at the start of their next turn */
  wlDredged?: number
  /** Saltroad: times Trail was met this game (Sefa's Vow) */
  srTrails?: number
  /** Saltroad: Caches that put Water on a card this game (the Vizier's Vow) */
  srCaches?: number
  /** Saltroad: the best progress shown toward the Master's Vow (absent: none yet) */
  srVow?: number
  /** Saltroad: the Vow is kept; the Boon is in play */
  srVowKept?: true
  /** War of Light Balanced: Will held (0 to WLB_RULES.willMax); absent: none */
  wlbWill?: number
  /** War of Light Balanced: cards whose Madness went off during this player's end-of-turn draw, waiting for the start of
   *  their next turn */
  wlbMad?: string[]
  /** War of Light Balanced: the cards Recalled at this player's last end-of-turn draw; absent: none */
  wlbRecalled?: number
  /** War of Light Balanced: how often you've done each thing this game, for the commanders' unlocks */
  wlbDid?: Record<string, number>
  /** War of Light Balanced: the commander this player called (its card id; once a game) */
  wlbCmd?: string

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
  /** an end-of-turn prompt ('_turn'): the card or hero it comes from, drawn as the card asking (Aquaman's Trident,
   *  Solomon Grundy, Aquaman; Saltroad's Stash shows a Waterskin) */
  from?: string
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
  /** the Attack this prompt is part of (its id: see DcLogEntry.atk) */
  atk?: number
}

/** Work the engine still has to do, in order (a card's effect waits behind a prompt; its "after" step behind that). */
export type DcOp = (
  | { k: 'play'; pid: string; inst: string; replay?: true }
  | { k: 'after'; pid: string; draws: number; logN?: number; p0?: number; srcs?: string[]; /** the card's Power goes to this seat (Possession) */ to?: string; /** Power made by the cards this one played (their 'after' ops add it) */ nested?: number }
  | { k: 'cont'; cont: DcCont }
  | { k: 'attack'; by: string; cardId: string; targets: string[]; step: string; data?: Record<string, unknown> }
  /** `atk`: the Attack this work is part of (its id: see DcLogEntry.atk) */
) & { atk?: number }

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
  /** the cards still resolving while a card they play resolves (X-Ray Vision while the card it showed is played; Starro,
   *  Emerald Knight, J'onn J'onnz, Clayface): Clayface can't play one of them again (the official ruling, 2026-12-02).
   *  Absent: none. */
  resolving?: string[]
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
  /** Justice League Dark's memory of the turn, by name: counts and once-per-turn uses (`seals`, `once:myrra#0`…) */
  mem?: Record<string, number>
  /** War of Light: a foe's cards Resurrected this turn, each `<inst>|<owner>`: back to that Crypt at the end of the turn */
  wlBorrowed?: string[]
  /** War of Light, Parallax's Possession: the seat the first card played this turn sends its Power to (until it is played) */
  wlRedirect?: string
  /** War of Light, Krona's Shared Clock struck on this turn: no more cards can be played this turn (buying, abilities and cycling stay open) */
  wlLocked?: true
  /** War of Light, Parallax's Fear Tithe: Power taken off this turn so far (every 5th made), and banked Power paid this turn (not made, so not tithed) */
  wlTithe?: number
  wlGot?: number
  /** Saltroad, Stash: the card kept in hand through this turn's clean-up */
  srStash?: string
}

/** One thing that happened, for the other players' view and for motion (§6 of the handoff). */
export interface DcLogEntry {
  n: number
  kind: 'turn' | 'play' | 'buy' | 'gain' | 'defeat' | 'spoils' | 'reveal' | 'attack' | 'defend' | 'hit' | 'destroy' | 'end'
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
    /** the graveyard set: a card played by Madness (or sent back to the hand by it, on a foe's turn), played from the
     *  discard pile, Salvaged, Cycled, taken from the discard pile into the hand, destroyed by its own Flashback, a
     *  Rebirth (card's back  into the hand), an Offering ( the card destroyed), Morbid and Delirium going off,
     *  a Location's Ongoing */
    | 'madness' | 'madnessBack' | 'replay' | 'salvage' | 'cycle' | 'take' | 'flashback' | 'rebirth' | 'offering' | 'morbid' | 'delirium' | 'ongoing' | 'surveil'
    /** War of Light: `card` left the Line-Up for the bottom of the main deck (`slot`), nothing having left it that turn */
    | 'sweep'
    /** War of Light: a keyword on `card` went off (`note`: devour, resurrect, dredge, undying, mill, delirium, tithe,
     *  evolve; for devour `count` 1 when the card destroyed cost enough). Written for the sound: every phone hears it */
    | 'keyword'
    /** `card` went from by's hand, discard pile or score pile (`from`) to the bottom of their deck, or with `to`
     *  'mainDeck' out of their score pile to the bottom of the main deck (Lord Satanus); `card` shuffled from by's
     *  discard pile into their deck (Doctor Destiny). Written so the player it happened to is told (the news). */
    | 'bottom' | 'shuffleIn'
    /** Lantern Ages: `card` in the structure (`slot`) turned face up, the last card covering it gone */
    | 'flip'
  by: string
  card?: string
  /** a second player, or a detail */
  to?: string
  /** where `card` came from (buy, gain, destroy, discard, topdeck) */
  from?: 'hand' | 'deck' | 'discard' | 'played' | 'lineUp' | 'kick' | 'superVillain' | 'weakness' | 'mainDeck' | 'destroyed' | 'locations' | 'crypt'
    | 'scorePile' | 'transformZone'
    /** Saltroad: a player's Reserve */
    | 'reserve'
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
  /** hit: by's cards as they stood when the Attack reached them (zonesHash), so each Attack is judged on what came of
   *  it alone, even when a phone sees several land in one update (NOT A SCRATCH!) */
  sig?: number
  /** the Attack this entry was written under, from its Defense prompts to its last step: the Attack's id, which is
   *  the `n` of its first log entry (its 'attack' entry, when a player made it; a First Appearance has none). Entries
   *  of two Attacks open at once are told apart by it, wherever they fall in the log. Rooms from before it have
   *  none (the screens then read the log by position). */
  atk?: number
  /** hit: written once the Attack has finished: whether any of by's cards moved during the Attack's own steps
   *  (true as soon as one has). What another Attack open at the same time did is not counted. */
  moved?: boolean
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

/** A solo challenge (docs/games/dc.md "Solo challenges"): a ladder's rung or the day's deal, you against one bot.
 *  Absent in every other game; the engine never reads it. */
export interface DcChallenge {
  kind: 'ladder' | 'daily'
  /** ladder: the rung's id ('base-3', 'wol-6'); daily: the day's key ('2026-12-03') */
  id: string
  set: 'base' | 'wol'
  level: 'expert' | 'master' | 'champion'
  /** the seed the deal was dealt from (st.seed moves on during play) */
  seed: number
  /** a ladder's hero rung: the hero the human plays */
  hero?: string
  /** the day's deal: the server accepted the start, so the result is reported */
  ranked?: true
}

/** Lantern Ages: one place in an Age's structure: its card, its row (0 the top) and x (in cards, across a span of 6),
 *  the slots in the row below that cover it, whether it is face up and whether its card has gone. */
export interface WlPyrSlot { card: string; row: number; x: number; cover: number[]; up?: true; taken?: true }

export interface DcState {
  gameType: 'dc'
  roomCode: string
  phase: DcPhase
  hostId: string
  createdAt: number
  players: Record<string, DcPlayer>
  seatOrder: string[]

  /** the set played (the host's choice in the lobby); absent: the base set */
  set?: 'jld'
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
  /** War of Light: the Super-Villain instances taken as weapons (worth less, wherever they end up) */
  wlWeapons?: string[]
  /** War of Light, Agent Orange's The Hoard: cards swept from the Line-Up while he is on top; part of the card total */
  wlHoard?: string[]
  /** War of Light, Agent Orange: who each card under him was stolen from, at the same places as wlHoard */
  wlHoardFrom?: string[]
  /** War of Light, The Anti-Monitor's Raid Boss: the Power each seat has put into him; stays across turns */
  wlDamage?: Record<string, number>
  /** War of Light, The Butcher's Feed the Beast: the cards fed to him; each makes him cost 1 more */
  wlFed?: number
  /** War of Light, Krona's Shared Clock: cards played by anyone since it last struck (or a player played none) */
  wlClock?: number
  /** War of Light: the Power each player made in their last turn (Parallax's Possession reads the highest) */
  wlLastPower?: Record<string, number>
  /** War of Light Balanced, Menace: what the face-up Super-Villain costs over its tier, for every player in the game when it
   *  turned up; it falls 1 at every turn's end that reveals none (wolPassives.ts). Absent outside Balanced. */
  /** War of Light Balanced's Super-Villains (wol.ts wlbSvReveal): those not in the stack, the one on top's price, how far it
   *  has worn down, the turns of his Reign, what each revealed one is worth (keys with _ for #) and who was last revealed */
  wlbSvPool?: string[]
  wlbSvPrice?: number
  wlbSvWear?: number
  wlbReign?: number
  wlbSvVp?: Record<string, number>
  wlbSvLast?: string
  /** the Controllers on top: how many turns each Line-Up card has sat (keys with _ for #) */
  wlbAge?: Record<string, number>
  /** War of Light Balanced, Brainiac: the cards bottled under him while he is on top; whoever beats him takes them */
  wlbBottle?: string[]
  /** War of Light, Relic's Draining the Spectrum: the colours the last player played; dark for the player now on turn */
  wlDark?: string[]
  /** War of Light: who took the game's first turn (equal turns: the last round ends on the seat before them) */
  wlFirst?: string
  /** War of Light: the game's end was reached; the round plays out so everyone has had as many turns */
  wlFinal?: true
  /** Lantern Ages (docs/games/wol-ages.md): War of Light drafted from three Ages' structures (utils/dc/wolAges.ts).
   *  Only with wol. The structure's uncovered cards are the Line-Up, slot for slot. */
  wlAges?: true
  /** Lantern Ages: the Age being played */
  wlAge?: 1 | 2 | 3
  /** Lantern Ages: the structure, in reading order (top row first) */
  wlPyr?: WlPyrSlot[]
  /** Lantern Ages: the later Ages' cards, dealt at setup (the next Age first) */
  wlAgeNext?: string[][]
  /** Saltroad (docs/games/dc-saltroad.md): our own world on the War of Light engine, in place of its cards. Only with
   *  wol; never with bn or wlAges */
  wlPool?: 'saltroad' | 'balanced' | 'forge'
  /** Saltroad: the Mirage stack */
  srMirages?: string[]
  /** Saltroad: Water Cached on Caravan cards, by instance (its # written _), up to 6 each */
  srCache?: Record<string, number>
  /** the base set: heroes drafted before the first turn instead of dealt (the first to pick plays last) */
  draft?: true
  /** War of Light or the plain base set, the host's lobby switch: each player's phone shows the set's own Champion's
   *  advice for their own seat (#484); kept while Blackest Night or Justice League Dark is on, read through hintsOn */
  champHints?: true
  /** War of Light or the plain base set, the host's lobby switch: each player's phone marks the moves they make,
   *  chess-style (Best, Mistake, Blunder…), for their own seat only; with or without the hints. Kept while Blackest
   *  Night or Justice League Dark is on, read through gradesOn */
  champGrades?: true

  /** the engine's random number state: every phone resolving the same state gets the same result */
  seed: number
  mainDeck: string[]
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
  /** a solo challenge's stamp (utils/dc/challenge.ts); Play again (dcToLobby) drops it */
  challenge?: DcChallenge
}
