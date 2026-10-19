// DC Comics Deck-Building Game (base set): the rules engine. Pure: every move takes the room's state and returns the
// next one, or null when the move isn't allowed. The screens send the difference to Firebase with dcPatch.
//
// A turn: play cards from your hand in any order, spend the Power they make on the Line-Up, a Kick or the top
// Super-Villain, then End turn: everything goes to your discard pile, you draw five, the Line-Up is refilled and, if
// a Super-Villain was defeated, the next one is flipped and its First Appearance attacks everyone. The game ends when
// the Line-Up can't be refilled or no Super-Villain is left to flip; the most VP wins (ties: most Super-Villains).
//
// Cards that ask something set `pending`: prompts for one or more players at once. When all are answered the
// engine carries on from `pending.cont`. Randomness comes from `seed`, so any phone resolving a state gets the same
// result: answers are written per player (dcPatch writes only what changed), and whichever phone sees the last
// answer resolves it (settleDc).
import type {
  DcAnswer, DcCard, DcCardType, DcCont, DcLogEntry, DcOp, DcPending, DcPlayer, DcPrompt, DcScore, DcState, DcTurn,
} from '../types/dc'
import { KICK, MAIN_DECK, PUNCH, SUPER_HEROES, SUPER_VILLAINS, VULNERABILITY, WEAKNESS, dcCard } from '../data/dcCards'

export const DC_MIN_PLAYERS = 2
export const DC_MAX_PLAYERS = 5
export const LINE_UP_SIZE = 5
export const HAND_SIZE = 5
/** Ra's al Ghul and seven others */
export const SUPER_VILLAINS_IN_GAME = 8
const LOG_KEEP = 60

// ── Small helpers ───────────────────────────────────────────────────────────────────────────────────────────────

export const baseId = (inst: string) => inst.split('#')[0]
export const cardOf = (inst: string): DcCard => dcCard(baseId(inst))
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : v && typeof v === 'object' ? Object.values(v as object) as T[] : [])
const rec = <T,>(v: unknown): Record<string, T> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, T> : {})
const remove = (list: string[], inst: string): boolean => {
  const i = list.indexOf(inst)
  if (i < 0) return false
  list.splice(i, 1)
  return true
}
const isType = (inst: string, ...types: DcCardType[]) => types.includes(cardOf(inst).type)

/** mulberry32 on the state's seed */
function rand(st: DcState): number {
  st.seed = (st.seed + 0x6D2B79F5) | 0
  let t = st.seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
function shuffle<T>(st: DcState, items: T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand(st) * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const P = (st: DcState, pid: string): DcPlayer => st.players[pid]
const turnOf = (st: DcState): DcTurn => st.turn as DcTurn
/** The other players, starting on the left of `pid`. */
export function foesOf(st: DcState, pid: string): string[] {
  const i = st.seatOrder.indexOf(pid)
  return [...st.seatOrder.slice(i + 1), ...st.seatOrder.slice(0, i)]
}
/** Everyone, starting with `pid`. */
const everyoneFrom = (st: DcState, pid: string) => [pid, ...foesOf(st, pid)]
const leftOf = (st: DcState, pid: string) => foesOf(st, pid)[0]

/** A hero's ability works on its player's own turn, unless Captain Cold has turned it face down. */
function heroOn(st: DcState, pid: string, hero: string): boolean {
  const p = P(st, pid)
  return !!st.turn && st.turn.pid === pid && p.hero === hero && !p.heroDown
}

type LogExtra = Partial<Pick<DcLogEntry, 'from' | 'slot' | 'count' | 'slots' | 'power' | 'bonus' | 'source' | 'note'>>
/** One entry in the room's log: what the screens' live line and the motion (components/dc/motion) are drawn from. */
function log(st: DcState, kind: DcLogEntry['kind'], by: string, card?: string, to?: string, extra: LogExtra = {}) {
  st.logCount += 1
  const more = Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== undefined && v !== null))
  st.log.push({ n: st.logCount, kind, by, ...(card ? { card } : {}), ...(to ? { to } : {}), ...more })
  if (st.log.length > LOG_KEEP) st.log.splice(0, st.log.length - LOG_KEEP)
}

// ── Piles ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The top card of a player's deck, shuffling the discard pile into a new deck if the deck is empty. */
/** A card turned over from the top of pid's deck: every player sees it (the 'show' entry; the screens put it up). */
function show(st: DcState, pid: string, card: string, source: string, note?: string) {
  log(st, 'show', pid, card, undefined, { source, note })
}

function topOfDeck(st: DcState, pid: string): string | null {
  const p = P(st, pid)
  if (!p.deck.length && p.discard.length) {
    p.deck = shuffle(st, p.discard)
    p.discard = []
    log(st, 'shuffle', pid)
  }
  return p.deck[0] ?? null
}

/** Draw up to n; returns how many were drawn. */
function drawRaw(st: DcState, pid: string, n: number): number {
  const p = P(st, pid)
  for (let i = 0; i < n; i++) {
    const top = topOfDeck(st, pid)
    if (!top) return i
    p.deck.shift()
    p.hand.push(top)
  }
  return n
}

/** Drawing during a turn (a card, a Defense, The Flash): logged, unlike the deal at setup and at the end of a turn. */
function drawLogged(st: DcState, pid: string, n: number, source?: string) {
  const got = drawRaw(st, pid, n)
  if (got) log(st, 'draw', pid, undefined, undefined, { count: got, source })
}

/** A card telling `pid` to draw. The Flash's extra card is owed until the card has resolved (rulebook FAQ: Penguin). */
function draw(st: DcState, pid: string, n: number, source?: string) {
  drawLogged(st, pid, n, source)
  const t = st.turn
  if (t && n > 0 && heroOn(st, pid, 'flash') && !t.flashUsed) {
    t.flashUsed = true
    t.flashOwed = true
  }
}

function gain(st: DcState, pid: string, inst: string, how: 'buy' | 'gain' | 'silent' = 'gain', where: LogExtra = {}) {
  P(st, pid).discard.push(inst)
  const t = st.turn
  if (t && t.pid === pid) {
    t.gained.push(inst)
    if (cardOf(inst).type === 'villain') t.villains += 1
  }
  if (how !== 'silent') log(st, how, pid, inst, undefined, where)
}

function gainWeakness(st: DcState, pid: string, onTop = false) {
  const w = st.weaknesses.pop()
  if (!w) return
  if (onTop) P(st, pid).deck.unshift(w)
  else P(st, pid).discard.push(w)
  log(st, 'gain', pid, w, undefined, { from: 'weakness' })
}

/** Take a card out of whichever of the player's piles holds it; which pile, or null. */
function takeFromPlayer(p: DcPlayer, inst: string): 'hand' | 'discard' | 'deck' | null {
  return remove(p.hand, inst) ? 'hand' : remove(p.discard, inst) ? 'discard' : remove(p.deck, inst) ? 'deck' : null
}

function destroy(st: DcState, pid: string, inst: string, from?: DcLogEntry['from'], slot?: number) {
  st.destroyed.push(inst)
  log(st, 'destroy', pid, inst, undefined, { from, slot })
}

/** A card from a hand (or the top of a deck) into its owner's discard pile, logged. */
function discardCard(st: DcState, pid: string, inst: string, from: 'hand' | 'deck' = 'hand') {
  const p = P(st, pid)
  if (!remove(from === 'hand' ? p.hand : p.deck, inst)) return
  p.discard.push(inst)
  log(st, 'discard', pid, inst, undefined, from === 'deck' ? { from } : {})
}

function takeFromLineUp(st: DcState, inst: string): number {
  const slot = st.lineUp.indexOf(inst)
  if (slot >= 0) st.lineUp[slot] = ''
  return slot
}

/** Fill the Line-Up's empty slots from the main deck. Extra slots (from The Anti-Monitor) aren't refilled.
 *  False when the main deck ran out before every slot was filled: that ends the game. */
function refillLineUp(st: DcState): boolean {
  while (st.lineUp.length > LINE_UP_SIZE && st.lineUp[st.lineUp.length - 1] === '') st.lineUp.pop()
  st.lineUp = st.lineUp.filter((c, i) => i < LINE_UP_SIZE || c !== '')
  while (st.lineUp.length < LINE_UP_SIZE) st.lineUp.push('')
  const slots: number[] = []
  let full = true
  for (let i = 0; i < st.lineUp.length; i++) {
    if (st.lineUp[i]) continue
    const next = st.mainDeck.shift()
    if (!next) { full = false; break }
    st.lineUp[i] = next
    slots.push(i)
  }
  if (slots.length) log(st, 'refill', '', undefined, undefined, { slots })
  return full
}

// ── Setting up ──────────────────────────────────────────────────────────────────────────────────────────────────

export function buildDcPlayer(id: string, name: string, isHost: boolean, seatIndex: number): DcPlayer {
  return { id, name, isHost, connected: true, seatIndex, hero: '', deck: [], hand: [], discard: [], locations: [], underHero: [] }
}

export function buildInitialDcState(roomCode: string, hostId: string, hostName: string): DcState {
  return {
    gameType: 'dc', roomCode, phase: 'lobby', hostId, createdAt: Date.now(),
    players: { [hostId]: buildDcPlayer(hostId, hostName, true, 0) }, seatOrder: [hostId],
    seed: 1, mainDeck: [], lineUp: [], kicks: [], weaknesses: [], superVillains: [], svFaceUp: true, destroyed: [],
    queue: [], promptCount: 0, log: [], logCount: 0,
  }
}

const copiesOf = (card: DcCard, from = 0, count = card.copies) => Array.from({ length: count }, (_, i) => `${card.id}#${from + i}`)

/** Deal a new game: heroes at random, starting decks of 7 Punches and 3 Vulnerabilities, the main deck, the Line-Up
 *  and the Super-Villain stack with Ra's al Ghul face up on top. The Flash goes first; otherwise a random player. */
export function startDc(st: DcState, seed: number = Math.floor(Math.random() * 2 ** 31)): DcState | null {
  if (st.phase === 'playing') return null
  const ids = st.seatOrder.filter(id => st.players[id])
  if (ids.length < DC_MIN_PLAYERS || ids.length > DC_MAX_PLAYERS) return null
  const s: DcState = clone(st)
  s.seed = seed | 0
  const heroes = shuffle(s, SUPER_HEROES.map(h => h.id))
  ids.forEach((id, i) => {
    const p = s.players[id]
    s.players[id] = {
      ...buildDcPlayer(id, p.name, p.isHost, i), connected: p.connected,
      hero: heroes[i],
      deck: shuffle(s, [...copiesOf(PUNCH, i * 7, 7), ...copiesOf(VULNERABILITY, i * 3, 3)]),
    }
    drawRaw(s, id, HAND_SIZE)
  })
  s.seatOrder = ids
  s.mainDeck = shuffle(s, MAIN_DECK.flatMap(c => copiesOf(c)))
  s.lineUp = []
  s.kicks = copiesOf(KICK)
  s.weaknesses = copiesOf(WEAKNESS)
  const others = shuffle(s, SUPER_VILLAINS.filter(c => c.id !== 'rasAlGhul').map(c => `${c.id}#0`))
  s.superVillains = ['rasAlGhul#0', ...others.slice(0, SUPER_VILLAINS_IN_GAME - 1)]
  s.svFaceUp = true
  s.destroyed = []
  refillLineUp(s)
  s.phase = 'playing'
  s.queue = []
  delete s.pending
  delete s.scores
  delete s.winners
  s.log = []
  s.logCount = 0
  s.promptCount = 0
  const flash = ids.find(id => s.players[id].hero === 'flash')
  beginTurn(s, flash ?? ids[Math.floor(rand(s) * ids.length)])
  return s
}

/** Back to the lobby with the same seats (Play again). */
export function dcToLobby(st: DcState): DcState {
  const s: DcState = buildInitialDcState(st.roomCode, st.hostId, '')
  s.createdAt = st.createdAt
  s.players = Object.fromEntries(st.seatOrder.filter(id => st.players[id]).map((id, i) => {
    const p = st.players[id]
    return [id, { ...buildDcPlayer(id, p.name, p.isHost, i), connected: p.connected }]
  }))
  s.seatOrder = Object.keys(s.players)
  return s
}

function beginTurn(st: DcState, pid: string) {
  st.turn = {
    pid, power: 0, played: [], playedIds: [], playedInsts: [], borrowed: [], types: [], played23: false, gained: [], villains: 0,
    flashUsed: false, flashOwed: false, svDiscount: 0, topDeck: 0, highTechOwed: 0, darkKnightOwed: 0, riddler: false,
    lanternDone: false, cyborgPower: false, cyborgDraw: false, defeated: false, ending: false,
  }
  log(st, 'turn', pid)
}

// ── Prompts ─────────────────────────────────────────────────────────────────────────────────────────────────────

type PromptIn = Omit<DcPrompt, 'cardId' | 'by'>

/** An answer that needs no thought: nothing to pick, everything to pick, or only copies of one card to pick from. */
function obvious(pr: DcPrompt): DcAnswer | null {
  if (pr.kind === 'option') return pr.options && pr.options.length === 1 ? { cards: [], option: pr.options[0].id } : null
  if (pr.counts && pr.counts.length === 1) return { cards: pr.cards.slice(0, pr.counts[0]) }
  if (pr.max === 0 || pr.cards.length === 0) return { cards: [] }
  if (pr.min >= pr.cards.length && !pr.counts) return { cards: [...pr.cards] }
  if (pr.min === pr.max && !pr.counts && pr.kind === 'choose' && new Set(pr.cards.map(baseId)).size === 1) {
    return { cards: pr.cards.slice(0, pr.min) }
  }
  return null
}

/** Ask these players (in parallel), then carry on at `cont`. Obvious answers are filled in; if every answer is
 *  obvious nobody is asked and the engine carries straight on. */
function ask(st: DcState, cardId: string, by: string, prompts: Record<string, PromptIn>, cont: DcCont) {
  const pending: DcPending = { id: 0, prompts: {}, answers: {}, cont }
  for (const [pid, p] of Object.entries(prompts)) {
    const pr: DcPrompt = { ...p, cardId, by }
    pr.max = Math.min(pr.max, pr.cards.length)
    pr.min = Math.min(pr.min, pr.max)
    if (pr.counts) pr.counts = pr.counts.filter(n => n <= pr.max)
    const auto = obvious(pr)
    if (auto) pending.answers[pid] = auto
    else pending.prompts[pid] = pr
  }
  if (!Object.keys(pending.prompts).length) {
    st.queue.unshift({ k: 'cont', cont: { ...cont, data: { ...(cont.data ?? {}), answers: pending.answers } } })
    return
  }
  st.promptCount += 1
  pending.id = st.promptCount
  st.pending = pending
}

/** The answers a step was resumed with: from the prompt, or filled in by `ask`. */
function answersOf(cont: DcCont, answers?: Record<string, DcAnswer>): Record<string, DcAnswer> {
  const raw = answers ?? rec<DcAnswer>(cont.data?.answers)
  return Object.fromEntries(Object.entries(raw).map(([pid, a]) => [pid, { cards: arr<string>(a?.cards), ...(a?.option ? { option: a.option } : {}) }]))
}
const picked = (cont: DcCont, answers: Record<string, DcAnswer> | undefined, pid: string) => answersOf(cont, answers)[pid]?.cards ?? []
const optionOf = (cont: DcCont, answers: Record<string, DcAnswer> | undefined, pid: string) => answersOf(cont, answers)[pid]?.option
const dataList = (cont: DcCont, key: string) => arr<string>(cont.data?.[key])

function validAnswer(pr: DcPrompt, a: DcAnswer): boolean {
  if (pr.kind === 'option') return !!pr.options?.some(o => o.id === a.option)
  if (new Set(a.cards).size !== a.cards.length) return false
  if (!a.cards.every(c => pr.cards.includes(c))) return false
  if (pr.counts) return pr.counts.includes(a.cards.length)
  return a.cards.length >= pr.min && a.cards.length <= pr.max
}

/** An attack on `targets`: each with a Defense in hand may avoid it. Then `cardId`'s `step` runs with the players
 *  hit in `data.hits`. A First Appearance is an attack with `by` ''. */
function attack(st: DcState, by: string, cardId: string, targets: string[], step: string, data: Record<string, unknown> = {}) {
  if (by) log(st, 'attack', by, cardId, targets.length === 1 ? targets[0] : undefined)
  const prompts: Record<string, PromptIn> = {}
  for (const pid of targets) {
    const defenses = P(st, pid).hand.filter(c => cardOf(c).defense)
    if (defenses.length) {
      prompts[pid] = {
        kind: 'defend', cards: defenses, min: 0, max: 1,
        text: `${dcCard(cardId).name} attacks: play a Defense to avoid it, or take it.`,
      }
    }
  }
  ask(st, cardId, by, prompts, { card: '_attack', step: 'defended', by, data: { cardId, step, targets, ...data } })
}

// ── Playing ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Which Locations draw a card when this card is played (counted before it's added to what's been played): their
 *  instances, one card each. */
function locationDraws(st: DcState, pid: string, inst: string): string[] {
  const t = turnOf(st)
  const c = cardOf(inst)
  const first = !t.types.includes(c.type)
  const out: string[] = []
  for (const loc of P(st, pid).locations) {
    if (loc === inst) continue
    const id = baseId(loc)
    if (id === 'titansTower') { if ((c.cost === 2 || c.cost === 3) && !t.played23) out.push(loc); continue }
    const wants: Record<string, DcCardType> = { arkhamAsylum: 'villain', batcave: 'equipment', fortressOfSolitude: 'superPower', watchtower: 'hero' }
    if (wants[id] === c.type && first) out.push(loc)
  }
  return out
}

/** A card is played (from hand, borrowed, or again): note it, give the hero's and High-Tech Hero's bonuses, then run
 *  its effect, then the draws it set off. */
function play(st: DcState, pid: string, inst: string) {
  const t = turnOf(st)
  const c = cardOf(inst)
  const first = t.playedIds.length === 0
  const p0 = t.power
  const srcs = locationDraws(st, pid, inst)

  const spBefore = t.playedIds.filter(id => dcCard(id).type === 'superPower')
  const heroP0 = t.power
  let hiTechAdd = 0
  if (heroOn(st, pid, 'superman') && c.type === 'superPower' && !spBefore.includes(c.id)) t.power += 1
  if (heroOn(st, pid, 'batman') && c.type === 'equipment') t.power += 1
  if (heroOn(st, pid, 'cyborg')) {
    if (c.type === 'superPower' && !t.cyborgPower) { t.cyborgPower = true; t.power += 1 }
    if (c.type === 'equipment' && !t.cyborgDraw) { t.cyborgDraw = true; srcs.push('cyborg') }
  }
  if ((c.type === 'superPower' || c.type === 'equipment') && t.highTechOwed) { hiTechAdd = 2 * t.highTechOwed; t.power += hiTechAdd; t.highTechOwed = 0 }

  t.playedIds.push(c.id)
  t.playedInsts.push(inst)
  if (!t.types.includes(c.type)) t.types.push(c.type)
  if (c.cost === 2 || c.cost === 3) t.played23 = true
  if (heroOn(st, pid, 'greenLantern') && !t.lanternDone) {
    const names = new Set(t.playedIds.filter(id => dcCard(id).cost >= 1))
    if (names.size >= 3) { t.lanternDone = true; t.power += 3 }
  }
  // what the hero's ability added (High-Tech Hero's +2s are that card's Power, not the hero's)
  log(st, 'play', pid, inst, undefined, { bonus: t.power - heroP0 - hiTechAdd || undefined })

  const ops: DcOp[] = [{ k: 'cont', cont: { card: c.id, step: 'play', by: pid, data: { inst, first } } }]
  if (c.id === 'catwoman' && t.darkKnightOwed) ops.push({ k: 'cont', cont: { card: 'darkKnight', step: 'catwoman', by: pid } })
  ops.push({ k: 'after', pid, draws: srcs.length, srcs, logN: st.logCount, p0 })
  st.queue.unshift(...ops)
}

const power = (st: DcState, n: number) => { turnOf(st).power += n }
const SIMPLE: Record<string, { power?: number; draw?: number }> = {
  punch: { power: 1 }, kick: { power: 2 }, catwoman: { power: 2 }, doomsday: { power: 4 }, gorillaGrodd: { power: 3 },
  superStrength: { power: 5 }, greenArrow: { power: 2 }, utilityBelt: { power: 2 }, bizarro: { power: 3 },
  blueBeetle: { power: 3 }, capeAndCowl: { power: 2 }, lassoOfTruth: { power: 1 }, bulletproof: { power: 2 },
  solomonGrundy: { power: 3 }, rasAlGhul: { power: 3 }, kidFlash: { draw: 1 }, fastestManAlive: { draw: 2 },
  superSpeed: { draw: 1 }, blackManta: { power: 3, draw: 1 }, lexLuthor: { draw: 3 },
  vulnerability: {}, weakness: {}, arkhamAsylum: {}, batcave: {}, fortressOfSolitude: {}, titansTower: {}, watchtower: {},
}

/** The Power a card always gives (Punch 1, Kick 2), for the +N tag on a played card; undefined when it depends. */
export const printedPower = (id: string): number | undefined => SIMPLE[id]?.power

/** Play a card borrowed for the turn: from a foe, from the Super-Villain stack, or again (it doesn't move). */
const playBorrowed = (st: DcState, pid: string, inst: string) => st.queue.unshift({ k: 'play', pid, inst, replay: true })

/** Each card's effect, step by step. `answers` are the prompt's, when the step follows one. */
function step(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const by = cont.by
  const t = st.turn
  const p = by ? P(st, by) : undefined
  const key = `${cont.card}/${cont.step}`

  if (cont.step === 'play' && SIMPLE[cont.card]) {
    const s = SIMPLE[cont.card]
    if (s.power) power(st, s.power)
    if (s.draw) draw(st, by, s.draw, cont.data?.inst as string | undefined)
    return
  }
  if (!t || !p) { if (!cont.card.startsWith('_') && cont.step !== 'fa' && !cont.step.startsWith('fa')) return }

  switch (key) {
    // ── Heroes ──
    case 'darkKnight/play': {
      power(st, 2)
      for (const c of [...st.lineUp]) if (c && isType(c, 'equipment')) { const slot = takeFromLineUp(st, c); gain(st, by, c, 'gain', { from: 'lineUp', slot }) }
      if (t!.playedIds.filter(id => id === 'catwoman').length) return void st.queue.unshift({ k: 'cont', cont: { card: 'darkKnight', step: 'catwoman', by } })
      t!.darkKnightOwed += 1
      return
    }
    case 'darkKnight/catwoman': {
      const n = Math.max(1, t!.darkKnightOwed)
      t!.darkKnightOwed = 0
      return ask(st, 'darkKnight', by, { [by]: {
        kind: 'choose', min: 0, max: n, cards: t!.gained.filter(c => p!.discard.includes(c)),
        text: n > 1 ? `Dark Knight: put up to ${n} cards you bought or gained this turn into your hand.` : 'Dark Knight: put a card you bought or gained this turn into your hand.',
      } }, { card: 'darkKnight', step: 'toHand', by })
    }
    case 'darkKnight/toHand':
      for (const c of picked(cont, answers, by)) if (remove(p!.discard, c)) p!.hand.push(c)
      return
    case 'emeraldKnight/play':
      return ask(st, 'emeraldKnight', by, { [by]: {
        kind: 'choose', min: 1, max: 1, cards: st.lineUp.filter(c => c && isType(c, 'equipment', 'hero', 'superPower')),
        text: 'Emerald Knight: choose an Equipment, Hero or Super Power in the Line-Up to play this turn.',
      } }, { card: 'emeraldKnight', step: 'chosen', by })
    case 'emeraldKnight/chosen': {
      const c = picked(cont, answers, by)[0]
      if (!c) return
      const slot = takeFromLineUp(st, c)
      if (slot < 0) return
      t!.borrowed.push({ inst: c, slot })
      return playBorrowed(st, by, c)
    }
    case 'jonnJonnz/play': {
      const top = st.superVillains[0]
      // TODO(DC Q-jonn): the stack's top is face down after a defeat this turn; J'onn then does nothing.
      if (top && st.svFaceUp) playBorrowed(st, by, top)
      return
    }
    case 'kingOfAtlantis/play':
      return ask(st, 'kingOfAtlantis', by, { [by]: {
        kind: 'choose', min: 0, max: 1, cards: [...p!.discard],
        text: 'King of Atlantis: you may destroy a card in your discard pile for +3 Power (otherwise +1).',
      } }, { card: 'kingOfAtlantis', step: 'chosen', by })
    case 'kingOfAtlantis/chosen': {
      const c = picked(cont, answers, by)[0]
      if (c && remove(p!.discard, c)) { destroy(st, by, c, 'discard'); power(st, 3) } else power(st, 1)
      return
    }
    case 'manOfSteel/play':
      power(st, 3)
      for (const c of p!.discard.filter(x => isType(x, 'superPower'))) { remove(p!.discard, c); p!.hand.push(c) }
      return
    case 'mera/play': return power(st, p!.discard.length ? 2 : 4)
    case 'princessDianaOfThemyscira/play':
      for (const c of [...st.lineUp]) if (c && isType(c, 'villain') && cardOf(c).cost <= 7) { const slot = takeFromLineUp(st, c); gain(st, by, c, 'gain', { from: 'lineUp', slot }) }
      return
    case 'robin/play':
      power(st, 1)
      return ask(st, 'robin', by, { [by]: {
        kind: 'choose', min: 1, max: 1, cards: p!.discard.filter(c => isType(c, 'equipment')),
        text: 'Robin: put an Equipment from your discard pile into your hand.',
      } }, { card: 'robin', step: 'toHand', by })
    case 'robin/toHand':
    case 'batSignal/toHand':
      for (const c of picked(cont, answers, by)) if (remove(p!.discard, c)) p!.hand.push(c)
      return
    case 'supergirl/play': {
      const k = st.kicks.pop()
      if (k) { p!.hand.push(k); log(st, 'gain', by, k, undefined, { from: 'kick' }) }
      return
    }
    case 'swampThing/play': return power(st, p!.locations.length ? 5 : 2)
    case 'zatannaZatara/play':
      power(st, 1)
      return ask(st, 'zatannaZatara', by, { [by]: {
        kind: 'choose', min: 0, max: 2, cards: [...p!.discard],
        text: 'Zatanna Zatara: you may put up to two cards from your discard pile on the bottom of your deck.',
      } }, { card: 'zatannaZatara', step: 'chosen', by })
    case 'zatannaZatara/chosen':
      for (const c of picked(cont, answers, by)) if (remove(p!.discard, c)) p!.deck.push(c)
      return
    case 'highTechHero/play':
      if (t!.types.includes('superPower') || t!.types.includes('equipment')) return power(st, 3)
      power(st, 1)
      t!.highTechOwed += 1
      return

    // ── Villains ──
    case 'bane/play':
      power(st, 2)
      return attack(st, by, 'bane', foesOf(st, by), 'hit')
    case 'bane/hit': {
      const prompts: Record<string, PromptIn> = {}
      for (const f of dataList(cont, 'hits')) prompts[f] = { kind: 'choose', min: 1, max: 1, cards: [...P(st, f).hand], text: 'Bane: choose a card from your hand to discard.' }
      return ask(st, 'bane', by, prompts, { card: 'bane', step: 'discard', by })
    }
    case 'bane/discard':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) discardCard(st, f, c)
      return
    case 'cheetah/play':
      return ask(st, 'cheetah', by, { [by]: {
        kind: 'choose', min: 0, max: 1, cards: st.lineUp.filter(c => c && cardOf(c).cost <= 4),
        text: 'Cheetah: gain a card with cost 4 or less from the Line-Up.',
      } }, { card: 'cheetah', step: 'gain', by })
    case 'cheetah/gain':
    case 'deathstroke/gain': {
      const c = picked(cont, answers, by)[0]
      const slot = c ? takeFromLineUp(st, c) : -1
      if (c && slot >= 0) gain(st, by, c, 'gain', { from: 'lineUp', slot })
      else if (cont.card === 'deathstroke') power(st, 3)
      return
    }
    case 'clayface/play': {
      // Not another Clayface: two of them would replay each other for ever.
      const cands = t!.playedInsts.filter(c => baseId(c) !== 'clayface')
      return ask(st, 'clayface', by, { [by]: {
        kind: 'choose', min: 1, max: 1, cards: [...new Set(cands)],
        text: 'Clayface: choose a card you played this turn to play again.',
      } }, { card: 'clayface', step: 'again', by })
    }
    case 'clayface/again': {
      const c = picked(cont, answers, by)[0]
      if (c) playBorrowed(st, by, c)
      return
    }
    case 'harleyQuinn/play':
      power(st, 1)
      return attack(st, by, 'harleyQuinn', foesOf(st, by), 'hit')
    case 'harleyQuinn/hit': {
      const prompts: Record<string, PromptIn> = {}
      for (const f of dataList(cont, 'hits')) {
        prompts[f] = { kind: 'choose', min: 1, max: 1, cards: P(st, f).discard.filter(c => ['punch', 'vulnerability'].includes(baseId(c))),
          text: 'Harley Quinn: put a Punch or a Vulnerability from your discard pile on top of your deck.' }
      }
      return ask(st, 'harleyQuinn', by, prompts, { card: 'harleyQuinn', step: 'top', by })
    }
    case 'harleyQuinn/top':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) {
        if (remove(P(st, f).discard, c)) { P(st, f).deck.unshift(c); log(st, 'topdeck', f, c, undefined, { from: 'discard' }) }
      }
      return
    case 'lobo/play':
      power(st, 3)
      return ask(st, 'lobo', by, { [by]: {
        kind: 'choose', min: 0, max: 2, cards: [...p!.hand, ...p!.discard],
        text: 'Lobo: you may destroy up to two cards in your hand and/or discard pile.',
      } }, { card: 'lobo', step: 'destroy', by })
    case 'lobo/destroy':
    case 'heatVision/destroy':
    case 'atrocitus/destroy':
    case 'nthMetal/destroy':
      for (const c of picked(cont, answers, by)) { const from = takeFromPlayer(p!, c); if (from) destroy(st, by, c, from) }
      return
    case 'penguin/play':
      draw(st, by, 2, cont.data?.inst as string | undefined)
      return ask(st, 'penguin', by, { [by]: {
        kind: 'choose', min: 2, max: 2, cards: [...p!.hand], text: 'The Penguin: choose two cards from your hand to discard.',
      } }, { card: 'penguin', step: 'discard', by })
    case 'penguin/discard':
      for (const c of picked(cont, answers, by)) discardCard(st, by, c)
      return
    case 'poisonIvy/play':
      power(st, 1)
      return attack(st, by, 'poisonIvy', foesOf(st, by), 'hit')
    case 'poisonIvy/hit':
      for (const f of dataList(cont, 'hits')) {
        const top = topOfDeck(st, f)
        if (!top) continue
        show(st, f, top, 'poisonIvy', cardOf(top).cost >= 1 ? 'Discarded · gains a Weakness' : 'Discarded · costs 0, no Weakness')
        discardCard(st, f, top, 'deck')
        if (cardOf(top).cost >= 1) gainWeakness(st, f)
      }
      return
    case 'riddler/play':
      return ask(st, 'riddler', by, { [by]: {
        kind: 'option', min: 1, max: 1, cards: [],
        options: [{ id: 'power', label: '+1 Power' }, { id: 'ability', label: 'Pay 3 Power for the top card of the main deck, as often as you like' }],
        text: 'The Riddler: take +1 Power, or use his ability this turn.',
      } }, { card: 'riddler', step: 'chosen', by })
    case 'riddler/chosen':
      if (optionOf(cont, answers, by) === 'ability') t!.riddler = true
      else power(st, 1)
      return
    case 'scarecrow/play':
      power(st, 2)
      return attack(st, by, 'scarecrow', foesOf(st, by), 'hit')
    case 'scarecrow/hit':
      for (const f of dataList(cont, 'hits')) gainWeakness(st, f)
      return
    case 'starro/play':
      return attack(st, by, 'starro', foesOf(st, by), 'hit')
    case 'starro/hit': {
      const shown: string[] = []
      for (const f of dataList(cont, 'hits')) {
        const top = topOfDeck(st, f)
        if (!top) continue
        show(st, f, top, 'starro', 'Discarded')
        discardCard(st, f, top, 'deck')
        if (!isType(top, 'location')) shown.push(top)
      }
      return ask(st, 'starro', by, { [by]: {
        kind: 'choose', min: 0, max: shown.length, cards: shown, text: 'Starro: choose which of the discarded cards to play this turn.',
      } }, { card: 'starro', step: 'play2', by })
    }
    case 'starro/play2':
    case 'brainiac/play2':
      for (const c of [...picked(cont, answers, by)].reverse()) playBorrowed(st, by, c)
      return
    case 'suicideSquad/play': {
      power(st, 2)
      const before = t!.playedIds.filter(id => id === 'suicideSquad').length - 1
      if (before >= 2) for (const f of foesOf(st, by)) for (const c of [...P(st, f).hand]) discardCard(st, f, c)
      return
    }
    case 'twoFace/play':
      power(st, 1)
      return ask(st, 'twoFace', by, { [by]: {
        kind: 'option', min: 1, max: 1, cards: [],
        options: [{ id: 'even', label: 'Even' }, { id: 'odd', label: 'Odd' }],
        text: 'Two-Face: even or odd? Then the top card of your deck is revealed: if its cost matches, you draw it; if not, you discard it. (0 is even.)',
      } }, { card: 'twoFace', step: 'reveal', by })
    case 'twoFace/reveal': {
      const top = topOfDeck(st, by)
      if (!top) return
      const even = cardOf(top).cost % 2 === 0
      const said = optionOf(cont, answers, by) === 'even' ? 'Even' : 'Odd'
      show(st, by, top, 'twoFace', `Called ${said} · cost ${cardOf(top).cost}: ${even === (said === 'Even') ? 'drawn' : 'discarded'}`)
      if (even === (optionOf(cont, answers, by) === 'even')) { p!.deck.shift(); p!.hand.push(top); log(st, 'draw', by, undefined, undefined, { count: 1 }) }
      else discardCard(st, by, top, 'deck')
      return
    }

    // ── Super Powers ──
    case 'heatVision/play':
      power(st, 3)
      return ask(st, 'heatVision', by, { [by]: {
        kind: 'choose', min: 0, max: 1, cards: [...p!.hand, ...p!.discard],
        text: 'Heat Vision: you may destroy a card in your hand or discard pile.',
      } }, { card: 'heatVision', step: 'destroy', by })
    case 'xRayVision/play': {
      const shown: string[] = []
      for (const f of foesOf(st, by)) {
        const top = topOfDeck(st, f)
        if (top) show(st, f, top, 'xRayVision')
        if (top && !isType(top, 'location')) shown.push(top)
      }
      return ask(st, 'xRayVision', by, { [by]: {
        kind: 'choose', min: 0, max: 1, cards: shown, text: 'X-Ray Vision: you may play one of the revealed cards this turn; it goes back on its owner\'s deck.',
      } }, { card: 'xRayVision', step: 'play2', by })
    }
    case 'xRayVision/play2': {
      const c = picked(cont, answers, by)[0]
      if (c) playBorrowed(st, by, c)
      return
    }

    // ── Equipment ──
    case 'aquamansTrident/play': power(st, 2); t!.topDeck += 1; return
    case 'batmobile/play':
      if (cont.data?.first) { for (const c of [...p!.hand]) discardCard(st, by, c); draw(st, by, 5, cont.data?.inst as string | undefined) } else power(st, 1)
      return
    case 'batSignal/play':
      power(st, 1)
      return ask(st, 'batSignal', by, { [by]: {
        kind: 'choose', min: 1, max: 1, cards: p!.discard.filter(c => isType(c, 'hero')),
        text: 'The Bat-Signal: put a Hero from your discard pile into your hand.',
      } }, { card: 'batSignal', step: 'toHand', by })
    case 'greenArrowsBow/play': power(st, 2); t!.svDiscount += 2; return
    case 'nthMetal/play': {
      power(st, 1)
      const top = topOfDeck(st, by)
      return ask(st, 'nthMetal', by, { [by]: {
        kind: 'choose', min: 0, max: 1, cards: top ? [top] : [], text: 'Nth Metal: the top card of your deck. You may destroy it.',
      } }, { card: 'nthMetal', step: 'destroy', by })
    }
    case 'powerRing/play': {
      const top = topOfDeck(st, by)
      if (top) show(st, by, top, 'powerRing', cardOf(top).cost >= 1 ? 'Costs 1 or more: +3 Power' : 'Costs 0: +2 Power')
      return power(st, top && cardOf(top).cost >= 1 ? 3 : 2)
    }

    // ── Super-Villains, played from a deck ──
    case 'antiMonitor/play':
      power(st, 2)
      return ask(st, 'antiMonitor', by, { [by]: {
        kind: 'choose', min: 0, max: LINE_UP_SIZE * 2, cards: st.lineUp.filter(Boolean),
        text: 'The Anti-Monitor: destroy any number of cards in the Line-Up. They\'re replaced straight away.',
      } }, { card: 'antiMonitor', step: 'destroy', by })
    case 'antiMonitor/destroy':
      for (const c of picked(cont, answers, by)) {
        const slot = takeFromLineUp(st, c)
        if (slot < 0) continue
        destroy(st, by, c, 'lineUp', slot)
        st.lineUp[slot] = st.mainDeck.shift() ?? ''
        if (st.lineUp[slot]) log(st, 'refill', '', undefined, undefined, { slots: [slot] })
      }
      return
    case 'atrocitus/play':
      power(st, 2)
      return ask(st, 'atrocitus', by, { [by]: {
        kind: 'choose', min: 0, max: 2, cards: [...p!.discard], text: 'Atrocitus: destroy up to two cards in your discard pile.',
      } }, { card: 'atrocitus', step: 'destroy', by })
    case 'brainiac/play': {
      const shown: string[] = []
      for (const f of foesOf(st, by)) {
        const hand = P(st, f).hand
        if (!hand.length) continue
        const c = hand[Math.floor(rand(st) * hand.length)]
        // TODO(DC Q-brainiac): the revealed cards are played by you and stay in their owners' hands.
        if (!isType(c, 'location')) shown.push(c)
      }
      return void st.queue.unshift({ k: 'cont', cont: { card: 'brainiac', step: 'play2', by, data: { answers: { [by]: { cards: shown } } } } })
    }
    case 'captainCold/play':
      return power(st, 2 + foesOf(st, by).filter(f => P(st, f).discard.some(c => isType(c, 'hero'))).length)
    case 'darkseid/play':
      return ask(st, 'darkseid', by, { [by]: {
        kind: 'choose', min: 0, max: 2, counts: [0, 2], cards: [...p!.hand],
        text: 'Darkseid: you may destroy two cards in your hand for +5 Power (otherwise +3).',
      } }, { card: 'darkseid', step: 'destroy', by })
    case 'darkseid/destroy': {
      const cs = picked(cont, answers, by)
      if (cs.length === 2) { for (const c of cs) if (remove(p!.hand, c)) destroy(st, by, c, 'hand'); power(st, 5) } else power(st, 3)
      return
    }
    case 'deathstroke/play':
      return ask(st, 'deathstroke', by, { [by]: {
        kind: 'choose', min: 0, max: 1, cards: st.lineUp.filter(c => c && isType(c, 'hero', 'villain')),
        text: 'Deathstroke: you may gain a Hero or Villain from the Line-Up (otherwise +3 Power).',
      } }, { card: 'deathstroke', step: 'gain', by })
    case 'joker/play': {
      power(st, 2)
      const prompts: Record<string, PromptIn> = {}
      for (const f of foesOf(st, by)) {
        prompts[f] = {
          kind: 'option', min: 1, max: 1, cards: [],
          options: P(st, f).hand.length ? [{ id: 'discard', label: 'Discard a random card' }, { id: 'draw', label: `${p!.name} draws a card` }] : [{ id: 'draw', label: `${p!.name} draws a card` }],
          text: `The Joker: discard a random card from your hand, or let ${p!.name} draw a card.`,
        }
      }
      return ask(st, 'joker', by, prompts, { card: 'joker', step: 'chosen', by })
    }
    case 'joker/chosen':
      for (const f of foesOf(st, by)) {
        if (optionOf(cont, answers, f) === 'discard') {
          const hand = P(st, f).hand
          if (hand.length) discardCard(st, f, hand[Math.floor(rand(st) * hand.length)])
        } else draw(st, by, 1, 'joker#0')
      }
      return
    case 'parallax/play': return power(st, t!.power) // TODO(DC Q-parallax): doubles the Power you have when he's played.
    case 'sinestro/play': {
      const top = st.mainDeck.shift()
      if (!top) return
      if (isType(top, 'hero')) { power(st, 3); destroy(st, by, top, 'mainDeck') } else { p!.hand.push(top); log(st, 'gain', by, top, undefined, { from: 'mainDeck' }) }
      return
    }

    // ── An attack's defences ──
    case '_attack/defended': {
      const all = answersOf(cont, answers)
      const targets = dataList(cont, 'targets')
      const bullet: string[] = []
      const hits: string[] = []
      for (const f of targets) {
        const d = all[f]?.cards[0]
        if (!d) { hits.push(f); continue }
        const q = P(st, f)
        log(st, 'defend', f, d, (cont.data?.cardId as string) ?? '')
        const id = baseId(d)
        if (id === 'blueBeetle') continue
        if (remove(q.hand, d)) q.discard.push(d)
        if (id === 'superSpeed' || id === 'capeAndCowl') drawLogged(st, f, 2, d)
        else if (id === 'lassoOfTruth') drawLogged(st, f, 1, d)
        else if (id === 'bulletproof') { drawLogged(st, f, 1, d); bullet.push(f) }
      }
      for (const f of hits) log(st, 'hit', f, (cont.data?.cardId as string) ?? '')
      const next: DcCont = { card: cont.data?.cardId as string, step: cont.data?.step as string, by, data: { ...(cont.data ?? {}), hits, answers: {} } }
      if (!bullet.length) return void st.queue.unshift({ k: 'cont', cont: next })
      return ask(st, 'bulletproof', by, Object.fromEntries(bullet.map(f => [f, {
        kind: 'choose' as const, min: 0, max: 1, cards: [...P(st, f).discard], text: 'Bulletproof: you may destroy a card in your discard pile.',
      }])), { card: '_attack', step: 'bulletproof', by, data: { next } })
    }
    case '_attack/bulletproof': {
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) if (remove(P(st, f).discard, c)) destroy(st, f, c, 'discard')
      const next = cont.data?.next as DcCont
      return void st.queue.unshift({ k: 'cont', cont: { ...next, data: { ...(next.data ?? {}), answers: {} } } })
    }
  }
  if (cont.card === '_turn') return turnStep(st, cont, answers)
  if (cont.step.startsWith('fa')) return firstAppearance(st, cont, answers)
}

// ── First Appearances ───────────────────────────────────────────────────────────────────────────────────────────

function firstAppearance(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const hits = dataList(cont, 'hits')
  const id = cont.card
  const each = (fn: (pid: string, p: DcPlayer) => PromptIn | null) => {
    const prompts: Record<string, PromptIn> = {}
    for (const f of hits) { const pr = fn(f, P(st, f)); if (pr) prompts[f] = pr }
    return prompts
  }
  const goOn = (stepName: string, data: Record<string, unknown> = {}) => ({ card: id, step: stepName, by: '', data: { hits, ...data } })

  switch (`${id}/${cont.step}`) {
    case 'antiMonitor/fa':
      return ask(st, id, '', each((_, p) => ({ kind: 'choose', min: 1, max: 1, cards: p.hand.filter(c => cardOf(c).cost >= 1),
        text: 'The Anti-Monitor appears: choose a card with cost 1 or more from your hand to add to the Line-Up.' })), goOn('fa2'))
    case 'antiMonitor/fa2':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) if (remove(P(st, f).hand, c)) st.lineUp.push(c)
      return
    case 'atrocitus/fa':
      for (const f of hits) {
        const p = P(st, f)
        if (!p.hand.length) continue
        const c = p.hand[Math.floor(rand(st) * p.hand.length)]
        remove(p.hand, c)
        p.underHero.push(c)
        log(st, 'tuck', f, c)
      }
      return
    case 'blackManta/fa': {
      const shown: Record<string, string> = {}
      for (const f of hits) {
        const top = topOfDeck(st, f)
        if (!top) continue
        show(st, f, top, 'blackManta', 'Discarded')
        discardCard(st, f, top, 'deck')
        if (cardOf(top).cost >= 1) shown[f] = top
      }
      return ask(st, id, '', Object.fromEntries(Object.entries(shown).map(([f, c]) => [f, {
        kind: 'option' as const, min: 1, max: 1, cards: [c],
        options: [{ id: 'destroy', label: `Destroy ${cardOf(c).name}` }, { id: 'hand', label: 'Discard your hand' }],
        text: `Black Manta appears: you discarded ${cardOf(c).name}. Destroy it, or discard your hand.`,
      }])), goOn('fa2', { shown }))
    }
    case 'blackManta/fa2': {
      const shown = rec<string>(cont.data?.shown)
      for (const [f, c] of Object.entries(shown)) {
        const p = P(st, f)
        if (optionOf(cont, answers, f) === 'destroy') { if (remove(p.discard, c)) destroy(st, f, c, 'discard') } else for (const h of [...p.hand]) discardCard(st, f, h)
      }
      return
    }
    case 'brainiac/fa':
      return ask(st, id, '', each((_, p) => ({ kind: 'choose', min: 2, max: 2, cards: [...p.hand],
        text: 'Brainiac appears: choose two cards from your hand. They\'re shuffled with everyone else\'s and dealt back at random.' })), goOn('fa2'))
    case 'brainiac/fa2': {
      const all = answersOf(cont, answers)
      const counts: [string, number][] = []
      let pool: string[] = []
      for (const f of hits) {
        const cs = (all[f]?.cards ?? []).filter(c => remove(P(st, f).hand, c))
        counts.push([f, cs.length])
        pool.push(...cs)
      }
      pool = shuffle(st, pool)
      for (const [f, n] of counts) P(st, f).hand.push(...pool.splice(0, n))
      return
    }
    case 'captainCold/fa':
      for (const f of hits) P(st, f).heroDown = true
      if (hits.length) log(st, 'freeze', '')
      return
    case 'darkseid/fa':
      return ask(st, id, '', each((_, p) => (p.hand.some(c => isType(c, 'villain')) ? null : {
        kind: 'choose', min: 2, max: 2, cards: [...p.hand], text: 'Darkseid appears: you have no Villain to reveal. Discard two cards.' })), goOn('fa2'))
    case 'darkseid/fa2':
    case 'sinestro/fa2':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) discardCard(st, f, c)
      return
    case 'deathstroke/fa':
      return ask(st, id, '', each((_, p) => ({ kind: 'choose', min: 1, max: 1, cards: [...p.hand, ...p.discard].filter(c => isType(c, 'hero', 'superPower', 'equipment')),
        text: 'Deathstroke appears: destroy a Hero, Super Power or Equipment in your hand or discard pile.' })), goOn('fa2'))
    case 'deathstroke/fa2':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) { const from = takeFromPlayer(P(st, f), c); if (from) destroy(st, f, c, from) }
      return
    case 'joker/fa':
      return ask(st, id, '', each((f, p) => ({ kind: 'choose', min: 1, max: 1, cards: [...p.hand],
        text: `The Joker appears: choose a card from your hand to put into ${P(st, leftOf(st, f)).name}'s discard pile.` })), goOn('fa2'))
    case 'joker/fa2': {
      // TODO(DC Q-joker): a player who avoided it neither passes a card nor takes a Weakness for the one they're given.
      const all = answersOf(cont, answers)
      for (const f of hits) {
        const c = all[f]?.cards[0]
        if (!c || !remove(P(st, f).hand, c)) continue
        const to = leftOf(st, f)
        P(st, to).discard.push(c)
        if (cardOf(c).cost >= 1 && hits.includes(to)) gainWeakness(st, to, true)
      }
      return
    }
    case 'lexLuthor/fa': {
      const n = st.lineUp.filter(c => c && isType(c, 'villain')).length
      for (const f of hits) for (let i = 0; i < n; i++) gainWeakness(st, f)
      return
    }
    case 'parallax/fa':
      for (const f of hits) {
        const p = P(st, f)
        for (const c of p.hand.filter(x => cardOf(x).cost <= 2)) discardCard(st, f, c)
      }
      return
    case 'sinestro/fa':
      return ask(st, id, '', each((_, p) => {
        const n = p.hand.filter(c => isType(c, 'hero')).length
        return n ? { kind: 'choose', min: n, max: n, cards: [...p.hand], text: `Sinestro appears: you revealed ${n} Hero${n > 1 ? 'es' : ''}. Discard ${n} card${n > 1 ? 's' : ''}.` } : null
      }), goOn('fa2'))
  }
}

// ── The end of a turn ───────────────────────────────────────────────────────────────────────────────────────────

/** Cards bought or gained this turn that may go on top of the deck: Aquaman's (cost 5 or less), Solomon Grundy, and
 *  any card while Aquaman's Trident has a use left. */
function topDeckChoices(st: DcState): string[] {
  const t = turnOf(st)
  const p = P(st, t.pid)
  const aquaman = heroOn(st, t.pid, 'aquaman')
  return t.gained.filter(c => p.discard.includes(c) && (t.topDeck > 0 || baseId(c) === 'solomonGrundy' || (aquaman && cardOf(c).cost <= 5)))
}

function turnStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const t = turnOf(st)
  const pid = t.pid
  const p = P(st, pid)
  switch (cont.step) {
    case 'topDeck': {
      const cands = topDeckChoices(st)
      return ask(st, '_turn', pid, { [pid]: {
        kind: 'choose', min: 0, max: cands.length, cards: cands,
        text: 'Put any of the cards you bought or gained this turn on top of your deck? The first you pick ends up on top.',
      } }, { card: '_turn', step: 'cleanUp', by: pid })
    }
    case 'cleanUp': {
      // Cards to the top of the deck: Aquaman's and Grundy's free, the rest one per Trident.
      let credits = t.topDeck
      const aquaman = heroOn(st, pid, 'aquaman')
      const tops: string[] = []
      for (const c of picked(cont, answers, pid)) {
        const free = baseId(c) === 'solomonGrundy' || (aquaman && cardOf(c).cost <= 5)
        if (!free) { if (credits <= 0) continue; credits -= 1 }
        if (remove(p.discard, c)) tops.push(c)
      }
      p.deck.unshift(...tops)
      for (const c of tops) log(st, 'topdeck', pid, c, undefined, { from: 'discard' })
      for (const b of t.borrowed) {
        if (b.slot >= 0 && b.slot < st.lineUp.length && !st.lineUp[b.slot]) st.lineUp[b.slot] = b.inst
        else st.lineUp.push(b.inst)
      }
      t.borrowed = []
      log(st, 'cleanup', pid)
      const ras = t.played.filter(c => baseId(c) === 'rasAlGhul')
      p.discard.push(...t.played.filter(c => !ras.includes(c)), ...p.hand)
      p.hand = []
      t.played = []
      p.deck.push(...ras)
      drawRaw(st, pid, HAND_SIZE + t.villains * (heroOn(st, pid, 'wonderWoman') ? 1 : 0))
      if (!refillLineUp(st)) return endGame(st)
      if (!st.svFaceUp) {
        const top = st.superVillains[0]
        if (!top) return endGame(st)
        st.svFaceUp = true
        log(st, 'reveal', '', top)
        st.queue.unshift({ k: 'cont', cont: { card: '_turn', step: 'next', by: pid } })
        if (cardOf(top).firstAppearance) attack(st, '', baseId(top), everyoneFrom(st, pid), 'fa')
        return
      }
      return void st.queue.unshift({ k: 'cont', cont: { card: '_turn', step: 'next', by: pid } })
    }
    case 'next':
      if (st.phase !== 'playing') return
      return beginTurn(st, foesOf(st, pid)[0] ?? pid)
  }
}

// ── Scoring ─────────────────────────────────────────────────────────────────────────────────────────────────────

export function ownedCards(p: DcPlayer): string[] {
  return [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...p.underHero]
}

export function vpOf(cards: string[]): number {
  const ids = cards.map(baseId)
  const count = (pred: (c: DcCard) => boolean) => ids.filter(id => pred(dcCard(id))).length
  let vp = 0
  for (const id of ids) {
    const c = dcCard(id)
    if (c.vp !== null) { vp += c.vp; continue }
    if (id === 'greenArrow') vp += count(x => x.type === 'hero') - 1 >= 4 ? 5 : 0
    else if (id === 'utilityBelt') vp += count(x => x.type === 'equipment') - 1 >= 4 ? 5 : 0
    else if (id === 'bizarro') vp += 2 * ids.filter(x => x === 'weakness').length
    else if (id === 'suicideSquad') vp += ids.filter(x => x === 'suicideSquad').length
  }
  return vp
}

/** The +5 cards a player owns (Green Arrow: four or more other Heroes; Utility Belt: four or more other Equipment),
 *  each with how many copies, how many of the type they count beside it, and whether that met it (every copy, or
 *  none: they all count the same cards). For the end screen. */
export function fivesOf(cards: string[]): { id: string; copies: number; others: number; need: number; met: boolean }[] {
  const ids = cards.map(baseId)
  const rules: [string, DcCardType][] = [['greenArrow', 'hero'], ['utilityBelt', 'equipment']]
  return rules.flatMap(([id, type]) => {
    const copies = ids.filter(x => x === id).length
    if (!copies) return []
    const others = ids.filter(x => dcCard(x).type === type).length - 1
    return [{ id, copies, others, need: 4, met: others >= 4 }]
  })
}

export function scoresOf(st: DcState): DcScore[] {
  return st.seatOrder.map(pid => {
    const cards = ownedCards(P(st, pid))
    return {
      pid, vp: vpOf(cards),
      superVillains: cards.filter(c => cardOf(c).superVillain).length,
      weaknesses: cards.filter(c => baseId(c) === 'weakness').length,
    }
  })
}

function endGame(st: DcState) {
  const t = st.turn
  if (t) {
    const p = P(st, t.pid)
    p.discard.push(...t.played)
    t.played = []
  }
  st.phase = 'ended'
  st.queue = []
  delete st.pending
  const scores = scoresOf(st)
  const best = Math.max(...scores.map(s => s.vp))
  const top = scores.filter(s => s.vp === best)
  const mostSv = Math.max(...top.map(s => s.superVillains))
  st.scores = scores
  st.winners = top.filter(s => s.superVillains === mostSv).map(s => s.pid)
  log(st, 'end', '')
}

// ── Running the queue ───────────────────────────────────────────────────────────────────────────────────────────

function run(st: DcState) {
  let guard = 0
  while (!st.pending && st.queue.length && st.phase === 'playing') {
    if (++guard > 5000) throw new Error('DC engine: the queue did not settle')
    const op = st.queue.shift() as DcOp
    if (op.k === 'play') play(st, op.pid, op.inst)
    else if (op.k === 'cont') step(st, op.cont)
    else if (op.k === 'after') {
      // each Location (or Cyborg) draws its own card, so each draw says where it came from
      const srcs = op.srcs ?? []
      if (srcs.length) for (const src of srcs) draw(st, op.pid, 1, src)
      else if (op.draws) draw(st, op.pid, op.draws)
      const t = st.turn
      if (t && t.flashOwed) { t.flashOwed = false; drawLogged(st, op.pid, 1, 'flash') }
      // the play's log entry gets the Power it made, now that it has resolved
      const entry = op.logN ? st.log.find(x => x.n === op.logN && x.kind === 'play') : undefined
      if (entry && t && op.p0 !== undefined && t.power > op.p0) entry.power = t.power - op.p0
    }
  }
}

/** Whether it's `pid`'s turn and they can act (nothing waiting on an answer, the turn not ending). */
export function canAct(st: DcState, pid: string): boolean {
  return st.phase === 'playing' && !!st.turn && st.turn.pid === pid && !st.turn.ending && !st.pending && !st.queue.length
}

// ── Undo ────────────────────────────────────────────────────────────────────────────────────────────────────────
// Your own moves on your turn can be taken back while they revealed nothing new and touched no one else: playing a
// card that only makes Power, moves cards among your own piles or asks you something, and buying. Not after a draw,
// a shuffle, a peek at a deck (Nth Metal, Power Ring, X-Ray Vision, Two-Face), anything random, an attack, or anything
// another player answered or lost. Ending the turn clears it.
//
// The engine only answers "can this be taken back?" (undoable) and restores an earlier state (undoTo); the phone of
// the player whose turn it is keeps the earlier states (DcGameScreen). A history kept in the state was copied by every
// move, more each move: undo made the game slower whether or not anyone used it.

export const UNDO_MAX = 20
const PEEKS = new Set(['nthMetal', 'powerRing', 'xRayVision', 'twoFace'])
const SEEN: ReadonlySet<DcLogEntry['kind']> = new Set(['draw', 'shuffle', 'attack', 'defend', 'hit', 'reveal', 'freeze', 'thaw', 'show'])

/** Whether `after` (pid's move, or moves) can be taken back to `before` without taking back something already seen. */
export function undoable(before: DcState, after: DcState, pid: string): boolean {
  if (after.phase !== 'playing' || after.turn?.pid !== pid || after.turn.ending) return false
  if (before.seed !== after.seed || !same(before.mainDeck, after.mainDeck)) return false
  if (after.pending && Object.keys(after.pending.prompts).some(id => id !== pid)) return false
  for (const id of after.seatOrder) {
    const a = before.players[id], b = after.players[id]
    if (!a || !b || !same(a.deck, b.deck)) return false
    if (id !== pid && !same([a.hand, a.discard, a.locations, a.underHero, !!a.heroDown], [b.hand, b.discard, b.locations, b.underHero, !!b.heroDown])) return false
  }
  for (const x of after.log) {
    if (x.n <= before.logCount) continue
    if (SEEN.has(x.kind)) return false
    if (x.kind === 'play' && x.card && PEEKS.has(baseId(x.card))) return false
  }
  return true
}

/** Take pid's moves back to `before` (an earlier state this turn, from undoable moves): the room as it was then, the
 *  log running on with an 'undo' entry (so nothing replays or is skipped). Null when pid can't act now. */
export function undoTo(before: DcState, now: DcState, pid: string): DcState | null {
  if (!canAct(now, pid) || before.turn?.pid !== pid || before.phase !== 'playing') return null
  const s: DcState = clone(before)
  delete s.undo
  s.log = clone(now.log)
  s.logCount = now.logCount
  s.promptCount = now.promptCount
  for (const id of s.seatOrder) if (now.players[id]) s.players[id].connected = now.players[id].connected
  log(s, 'undo', pid)
  return s
}

// ── Moves ───────────────────────────────────────────────────────────────────────────────────────────────────────

export function playCard(st: DcState, pid: string, inst: string): DcState | null {
  if (!canAct(st, pid) || !st.players[pid].hand.includes(inst)) return null
  const s: DcState = clone(st)
  const p = P(s, pid)
  remove(p.hand, inst)
  if (isType(inst, 'location')) p.locations.push(inst)
  else turnOf(s).played.push(inst)
  play(s, pid, inst)
  run(s)
  return s
}

/** Play every card in hand, one after another, stopping at the first that asks something. */
export function playAll(st: DcState, pid: string): DcState | null {
  let s: DcState | null = canAct(st, pid) ? st : null
  if (!s || !s.players[pid].hand.length) return null
  let guard = 0
  while (s && canAct(s, pid) && s.players[pid].hand.length && guard++ < 40) {
    const next: DcState | null = playCard(s, pid, s.players[pid].hand[0])
    if (!next) break
    s = next
  }
  return s === st ? null : s
}

export type DcBuy = { from: 'lineUp'; inst: string } | { from: 'kick' } | { from: 'superVillain' }

export function superVillainCost(st: DcState): number | null {
  const top = st.superVillains[0]
  if (!top || !st.svFaceUp) return null
  return Math.max(0, cardOf(top).cost - (st.turn?.svDiscount ?? 0))
}

export function priceOf(st: DcState, b: DcBuy): number | null {
  if (b.from === 'kick') return st.kicks.length ? KICK.cost : null
  if (b.from === 'superVillain') return superVillainCost(st)
  return st.lineUp.includes(b.inst) && b.inst ? cardOf(b.inst).cost : null
}

export function buyCard(st: DcState, pid: string, b: DcBuy): DcState | null {
  if (!canAct(st, pid)) return null
  const price = priceOf(st, b)
  if (price === null || price > turnOf(st).power) return null
  const s: DcState = clone(st)
  const t = turnOf(s)
  t.power -= price
  if (b.from === 'kick') gain(s, pid, s.kicks.pop() as string, 'buy', { from: 'kick' })
  else if (b.from === 'lineUp') { const slot = takeFromLineUp(s, b.inst); gain(s, pid, b.inst, 'buy', { from: 'lineUp', slot }) }
  else {
    const sv = s.superVillains.shift() as string
    s.svFaceUp = false
    t.defeated = true
    gain(s, pid, sv, 'silent')
    log(s, 'defeat', pid, sv, undefined, { from: 'superVillain' })
    if (baseId(sv) === 'atrocitus') for (const id of s.seatOrder) {
      const q = P(s, id)
      for (const c of q.underHero) log(s, 'untuck', id, c)
      q.deck.unshift(...q.underHero)
      q.underHero = []
    }
    if (baseId(sv) === 'captainCold') { for (const id of s.seatOrder) delete P(s, id).heroDown; log(s, 'thaw', '') }
  }
  run(s)
  return s
}

/** The Riddler's ability: pay 3 Power, gain the top card of the main deck. */
export function riddlerGain(st: DcState, pid: string): DcState | null {
  if (!canAct(st, pid) || !st.turn?.riddler || st.turn.power < 3 || !st.mainDeck.length) return null
  const s: DcState = clone(st)
  turnOf(s).power -= 3
  gain(s, pid, s.mainDeck.shift() as string, 'gain', { from: 'mainDeck' })
  return s
}

export function endTurn(st: DcState, pid: string): DcState | null {
  if (!canAct(st, pid)) return null
  const s: DcState = clone(st)
  delete s.undo
  const t = turnOf(s)
  t.ending = true
  const cands = topDeckChoices(s)
  s.queue.push({ k: 'cont', cont: cands.length ? { card: '_turn', step: 'topDeck', by: pid } : { card: '_turn', step: 'cleanUp', by: pid, data: { answers: {} } } })
  run(s)
  return s
}

/** Answer your prompt. When it's the last answer the engine carries on. */
export function answerDc(st: DcState, pid: string, answer: DcAnswer): DcState | null {
  const pr = st.pending?.prompts[pid]
  if (!st.pending || !pr || st.pending.answers[pid]) return null
  const a: DcAnswer = { cards: [...answer.cards], ...(answer.option ? { option: answer.option } : {}) }
  if (!validAnswer(pr, a)) return null
  const s: DcState = clone(st)
  ;(s.pending as DcPending).answers[pid] = a
  return settleDc(s) ?? s
}

/** The plainest answer to a prompt: no Defense, the fewest cards (the first ones), the first option. For an away
 *  player, answered by the host. */
export function defaultAnswer(pr: DcPrompt): DcAnswer {
  if (pr.kind === 'option') return { cards: [], option: pr.options?.[0]?.id }
  const n = pr.counts ? Math.min(...pr.counts) : pr.min
  return { cards: pr.cards.slice(0, n) }
}

/** Answer for a player who's away (the host's button). */
export function answerForAway(st: DcState, pid: string): DcState | null {
  const pr = st.pending?.prompts[pid]
  if (!pr || st.pending?.answers[pid]) return null
  return answerDc(st, pid, defaultAnswer(pr))
}

/** When every prompt is answered, carry on. Null when there's nothing to do (still waiting, or nothing pending). */
export function settleDc(st: DcState): DcState | null {
  const pend = st.pending
  if (!pend || Object.keys(pend.prompts).some(pid => !pend.answers[pid])) return null
  const s: DcState = clone(st)
  const { cont, answers } = s.pending as DcPending
  delete s.pending
  step(s, cont, answers)
  run(s)
  return s
}

// ── For the screens ─────────────────────────────────────────────────────────────────────────────────────────────

/** What each player owns, counted, and the VP showing (for the end screen and a look at a player). */
export function playerSummary(st: DcState, pid: string) {
  const p = P(st, pid)
  return { deck: p.deck.length, hand: p.hand.length, discard: p.discard.length, discardTop: p.discard[p.discard.length - 1] ?? '', vp: vpOf(ownedCards(p)) }
}

// ── Firebase ────────────────────────────────────────────────────────────────────────────────────────────────────

const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

function diff(prev: unknown, next: unknown, path: string, out: Record<string, unknown>) {
  if (same(prev, next)) return
  if (plain(prev) && plain(next)) {
    for (const k of new Set([...Object.keys(prev), ...Object.keys(next)])) {
      if (/^players\/[^/]+\/connected$/.test(`${path}/${k}`)) continue
      diff(prev[k], next[k], `${path}/${k}`, out)
    }
    return
  }
  out[path] = next === undefined ? null : clone(next)
}

/** What changed between two states, as Firebase update paths, as deep as objects go (lists are written whole), so two
 *  phones answering at once each write only their own answer. A player's `connected` is never written. */
export function dcPatch(prev: DcState, next: DcState): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const k of new Set([...Object.keys(prev), ...Object.keys(next)])) {
    diff((prev as unknown as Record<string, unknown>)[k], (next as unknown as Record<string, unknown>)[k], k, out)
  }
  return out
}

function normalizePrompt(v: unknown): DcPrompt {
  const p = v as DcPrompt
  return {
    kind: p.kind, cardId: p.cardId ?? '', by: p.by ?? '', text: p.text ?? '', cards: arr(p.cards), min: p.min ?? 0, max: p.max ?? 0,
    ...(p.counts ? { counts: arr<number>(p.counts) } : {}),
    ...(p.options ? { options: arr(p.options) } : {}),
  }
}

/** The Line-Up as stored: an array with holes, or an object by index when Firebase dropped empty slots. */
function slots(v: unknown, min: number): string[] {
  const src = (v && typeof v === 'object' ? v : {}) as Record<string, string | undefined>
  const len = Math.max(min, ...Object.keys(src).map(k => Number(k) + 1).filter(n => Number.isFinite(n)))
  return Array.from({ length: len }, (_, i) => src[i] ?? '')
}

/** Firebase drops empty lists and objects: put every one back. */
export function normalizeDc(raw: unknown): DcState {
  const g = raw as DcState
  const players: Record<string, DcPlayer> = {}
  for (const [id, p] of Object.entries(g.players ?? {})) {
    players[id] = {
      id, name: p.name ?? '', isHost: !!p.isHost, connected: p.connected !== false, seatIndex: p.seatIndex ?? 0, hero: p.hero ?? '',
      deck: arr(p.deck), hand: arr(p.hand), discard: arr(p.discard), locations: arr(p.locations), underHero: arr(p.underHero),
      ...(p.heroDown ? { heroDown: true as const } : {}),
    }
  }
  const t = g.turn
  const turn: DcTurn | undefined = t ? {
    ...t, power: t.power ?? 0, played: arr(t.played), playedIds: arr(t.playedIds), playedInsts: arr(t.playedInsts),
    borrowed: arr(t.borrowed), types: arr(t.types), gained: arr(t.gained),
    played23: !!t.played23, villains: t.villains ?? 0, flashUsed: !!t.flashUsed, flashOwed: !!t.flashOwed, svDiscount: t.svDiscount ?? 0,
    topDeck: t.topDeck ?? 0, highTechOwed: t.highTechOwed ?? 0, darkKnightOwed: t.darkKnightOwed ?? 0, riddler: !!t.riddler,
    lanternDone: !!t.lanternDone, cyborgPower: !!t.cyborgPower, cyborgDraw: !!t.cyborgDraw, defeated: !!t.defeated, ending: !!t.ending,
  } : undefined
  const pend = g.pending
  const pending: DcPending | undefined = pend ? {
    id: pend.id ?? 0,
    prompts: Object.fromEntries(Object.entries(rec(pend.prompts)).map(([k, v]) => [k, normalizePrompt(v)])),
    answers: Object.fromEntries(Object.entries(rec<DcAnswer>(pend.answers)).map(([k, a]) => [k, { cards: arr<string>(a?.cards), ...(a?.option ? { option: a.option } : {}) }])),
    cont: pend.cont,
  } : undefined
  return {
    gameType: 'dc', roomCode: g.roomCode, phase: g.phase ?? 'lobby', hostId: g.hostId, createdAt: g.createdAt ?? 0,
    players, seatOrder: arr<string>(g.seatOrder).filter(id => players[id]),
    seed: g.seed ?? 1, mainDeck: arr(g.mainDeck), lineUp: slots(g.lineUp, g.phase === 'lobby' ? 0 : LINE_UP_SIZE), kicks: arr(g.kicks),
    weaknesses: arr(g.weaknesses), superVillains: arr(g.superVillains), svFaceUp: g.svFaceUp !== false, destroyed: arr(g.destroyed),
    queue: arr(g.queue), promptCount: g.promptCount ?? 0, log: arr(g.log), logCount: g.logCount ?? 0,
    ...(turn ? { turn } : {}),
    ...(pending ? { pending } : {}),
    ...(g.undo && Object.keys(rec<string>(g.undo)).length ? { undo: { ...rec<string>(g.undo) } } : {}),
    ...(g.scores ? { scores: arr(g.scores) } : {}),
    ...(g.winners ? { winners: arr(g.winners) } : {}),
  }
}
