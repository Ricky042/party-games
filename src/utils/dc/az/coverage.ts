// War of Light "az" (docs/az.md, S4): every field of the room's state, classed by what the deciding seat may know of it.
//   public:     every seat sees it; encode.ts encodes it (encode.test.ts changes each one and expects the input to change)
//   own:        the seat sees its own (its hand, its prompt); encoded for the seat only
//   hidden:     no seat may read it whole (an order, another seat's answer); encode.test.ts deals it again and expects the
//               input to stay byte for byte the same
//   irrelevant: it changes nothing a player could decide by (names, the room's bookkeeping, another set's fields)
// A new engine field fails the type-check here (`satisfies Record<keyof …>`) until someone classes it, and if it is
// public or own, encodes it and gives encode.test.ts a way to change it. Sim and training only: the app never loads az.
import type { WlInfo } from '../../../data/dcWolCards'
import type { DcAnswer, DcBorrowed, DcCard, DcCont, DcOp, DcPending, DcPlayer, DcPrompt, DcState, DcThread, DcTurn } from '../../../types/dc'
import type { WL_RULES } from '../wol'

export type Cls = 'public' | 'own' | 'hidden' | 'irrelevant'
type AllKeys<T> = T extends unknown ? keyof T : never

export const STATE = {
  gameType: 'irrelevant', roomCode: 'irrelevant', hostId: 'irrelevant', createdAt: 'irrelevant',
  phase: 'public', players: 'public', seatOrder: 'public',
  // another set's switches (a War of Light room has wol and nothing else); the lobby's hint switch
  set: 'irrelevant', length: 'irrelevant', bn: 'irrelevant', wol: 'irrelevant', bnPrinted: 'irrelevant', champHints: 'irrelevant', champGrades: 'irrelevant', transformZone: 'irrelevant',
  wlOrder: 'public', wlEvolve: 'public', wlWeapons: 'public', wlHoard: 'public', wlHoardFrom: 'public', wlDamage: 'public',
  wlFed: 'public', wlClock: 'public', wlbSvPool: 'irrelevant', wlbSvPrice: 'irrelevant', wlbSvWear: 'irrelevant', wlbReign: 'irrelevant', wlbSvVp: 'irrelevant', wlbSvLast: 'irrelevant', wlbAge: 'irrelevant', wlbBottle: 'irrelevant', wlLastPower: 'public', wlDark: 'public', wlFirst: 'public', wlFinal: 'public', draft: 'public',
  /** Lantern Ages: the structure (a face-down card's identity is hidden in the game; the nets don't play the mode) */
  wlAges: 'irrelevant', wlAge: 'irrelevant', wlPyr: 'irrelevant', wlAgeNext: 'irrelevant',
  /** the dice */
  seed: 'hidden',
  /** as a multiset (its order is hidden) */
  mainDeck: 'public',
  lineUp: 'public', kicks: 'public', weaknesses: 'public',
  /** the face-up top one, how many there are, and the ones nobody has seen as a pool (which are face down is hidden) */
  superVillains: 'public',
  svFaceUp: 'public', destroyed: 'public', turn: 'public', queue: 'public', pending: 'public', bg: 'public', turnCount: 'public', kicked: 'public',
  /** the log is not read (trimLog.ts keeps only the turn's in a search world; what it told is in the state) */
  log: 'irrelevant', logCount: 'irrelevant', promptCount: 'irrelevant', kickVotes: 'irrelevant', undo: 'irrelevant', scores: 'irrelevant', winners: 'irrelevant', challenge: 'irrelevant',
  // Saltroad's (another set: the nets don't play it)
  wlPool: 'irrelevant', srMirages: 'irrelevant', srCache: 'irrelevant',
} as const satisfies Record<keyof DcState, Cls>

export const PLAYER = {
  id: 'irrelevant', name: 'irrelevant', isHost: 'irrelevant', connected: 'irrelevant', viaList: 'irrelevant', bot: 'irrelevant',
  /** seatOrder places the seats */
  seatIndex: 'irrelevant',
  hero: 'public',
  /** own: the seat's own deck below the top it knows, as a multiset; another seat's hand and deck together, as a multiset (which is where is hidden) */
  deck: 'own', hand: 'own', topKnown: 'own',
  discard: 'public', locations: 'public', crypt: 'public', wlVp: 'public', wlTrophies: 'public', wlBeat: 'public', wlPassVp: 'public',
  wlBank: 'public', heroDown: 'public', cmdTax: 'public', cmdKo: 'public',
  srOmen: 'irrelevant', srInscribed: 'irrelevant', srReserve: 'irrelevant', srHitches: 'irrelevant', srTrails: 'irrelevant', srCaches: 'irrelevant', srVow: 'irrelevant', srVowKept: 'irrelevant',
  wlBattery: 'irrelevant', wlCharges: 'irrelevant', wlDredged: 'irrelevant',
  // War of Light Balanced's, public, read by encoder v6's seat facts (Will, held Madness, recalled; the commander called
  // as the best unlock, 1)
  wlbWill: 'public', wlbMad: 'public', wlbRecalled: 'public', wlbDid: 'public', wlbCmd: 'public',
  // the base set's and Justice League Dark's
  hero2: 'irrelevant', dealt: 'irrelevant', underHero: 'irrelevant', scorePile: 'irrelevant', sealedFrom: 'irrelevant',
} as const satisfies Record<keyof DcPlayer, Cls>

export const TURN = {
  pid: 'public', power: 'public', spent: 'public', played: 'public', playedIds: 'public', playedInsts: 'public', borrowed: 'public', resolving: 'irrelevant' /* base-set Clayface only */,
  types: 'public', played23: 'public', gained: 'public', villains: 'public', flashUsed: 'public', flashOwed: 'public',
  svDiscount: 'public', topDeck: 'public', highTechOwed: 'public', darkKnightOwed: 'public', riddler: 'public', lanternDone: 'public',
  cyborgPower: 'public', cyborgDraw: 'public', defeated: 'public', ending: 'public', mem: 'public', wlBorrowed: 'public',
  wlRedirect: 'public', wlLocked: 'public', wlTithe: 'public', wlGot: 'public', srStash: 'irrelevant',
} as const satisfies Record<keyof DcTurn, Cls>

/** The seat's own prompt; of another seat's, only that it waits, on which card, and whether it is a Defense. */
export const PROMPT = {
  kind: 'own', cardId: 'own', by: 'own', cards: 'own', min: 'own', max: 'own', counts: 'own', ordered: 'own', distinct: 'own',
  verb: 'own', show: 'own',
  /** the ids, as the choices; their labels are prose */
  options: 'own',
  text: 'irrelevant',
  /** the picture on an end-of-turn question; follows from the turn */
  from: 'irrelevant',
} as const satisfies Record<keyof DcPrompt, Cls>

/** Another seat's answer (the seat's own never waits while it is asked). Whether a seat has answered is public. */
/** Another seat's answer is hidden, except from the seat that asked (the pending's `cont.by`, not asked itself): the
 *  app shows it each answer's first card as it comes (DcGameScreen's answer band), so the encoder reads that card for
 *  it (zone answerShown) and the worlds keep that answer. The option chosen and the rest of the cards stay hidden. */
export const ANSWER = { cards: 'own', option: 'hidden', none: 'hidden' } as const satisfies Record<keyof DcAnswer, Cls>

export const PENDING = {
  id: 'irrelevant', prompts: 'own',
  /** who has answered, not what */
  answers: 'public',
  cont: 'own', atk: 'public',
} as const satisfies Record<keyof DcPending, Cls>

/** A continuation's step: read for the prompts the seat is in (and in the queues), its cards the seat can't place as '?'. */
export const CONT = { card: 'own', step: 'own', by: 'own', data: 'own' } as const satisfies Record<keyof DcCont, Cls>

export const THREAD = { queue: 'public', pending: 'public' } as const satisfies Record<keyof DcThread, Cls>

export const BORROWED = {
  inst: 'public', slot: 'public', control: 'public', owner: 'public', returns: 'public',
  sealed: 'irrelevant', // Justice League Dark
} as const satisfies Record<keyof DcBorrowed, Cls>

/** The queues' work, hashed leaf by leaf (encode.ts hashWalk); log positions and attack ids are bookkeeping. */
export const OP = {
  k: 'public', pid: 'public', inst: 'public', replay: 'public', draws: 'public', p0: 'public', srcs: 'public', to: 'public',
  nested: 'public', cont: 'public', by: 'public', cardId: 'public', targets: 'public', step: 'public', data: 'public',
  logN: 'irrelevant', atk: 'irrelevant',
} as const satisfies Record<AllKeys<DcOp>, Cls>

/** A card's data, as cards.ts reads it into its row. Prose (name, text, the printed First Appearance) is not read: the
 *  effects are in `wl`. */
export const CARD = {
  id: 'public', type: 'public', cost: 'public', vp: 'public', copies: 'public', defense: 'public', attack: 'public',
  superVillain: 'public', ongoing: 'public', unavoidable: 'public', wl: 'public', rise: 'public', blBack: 'public', blFront: 'public',
  name: 'irrelevant', text: 'irrelevant', firstAppearance: 'irrelevant',
  // Justice League Dark's
  edition: 'irrelevant', transformed: 'irrelevant', transformsInto: 'irrelevant', revertsTo: 'irrelevant', afterBanner: 'irrelevant',
  level: 'irrelevant', reward: 'irrelevant',
} as const satisfies Record<keyof DcCard, Cls>

export const WL = {
  colour: 'public', fx: 'public', play: 'public', madness: 'public', dredge: 'public', devourLess: 'public', deliriumLess: 'public',
  millPlus: 'public', defend: 'public', on: 'public', pile: 'public', use: 'public', undying: 'public', undyingPlus: 'public',
  undyingGrant: 'public', top: 'public', slotsPlus: 'public', fa: 'public', vp: 'public', double: 'public',
  pair: 'public', caravan: 'public', caravanOnly: 'public', camels: 'public', toll: 'public',
  // War of Light Balanced's keywords (cards.ts hashes every wl key)
  recall: 'public', recallPlus: 'public', recallLess: 'public', delve: 'public', delvePlus: 'public', will: 'public', ember: 'public', unlock: 'public',
  /** a Calamity's passive in words, for the screen */
  risen: 'irrelevant',
  /** the workbook's label for a card: a designer's judgement, not a rule */
  role: 'irrelevant',
} as const satisfies Record<keyof WlInfo, Cls>

/** Every rule number is public (encode.ts RULE_SCALE holds its scale). */
export type RuleKey = keyof typeof WL_RULES

export const COVERAGE = { state: STATE, player: PLAYER, turn: TURN, prompt: PROMPT, answer: ANSWER, pending: PENDING, cont: CONT, thread: THREAD, borrowed: BORROWED, op: OP, card: CARD, wl: WL } as const
