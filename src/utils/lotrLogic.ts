// The Lord of the Rings: Duel for Middle-earth: the rules engine. Pure functions: each move takes the state and
// returns the next one, or null if it isn't allowed. Moves that may deal a chapter take an `rng`. Nothing returned
// holds `undefined` (Firebase refuses it): every result goes through `tidy`. Rules: docs/games/lotr.md.
//
// A move turns into steps (state.steps): gain coins, advance on the Quest, place units, take an Alliance token...
// `run` does every step that needs nothing from the player, and stops at the first that needs a choice (a region, a
// token, a movement); `choose` answers it and runs on. When no steps are left the turn ends: the chapter may end,
// and the turn passes (or stays, after a "take another turn").

import type { Card, Choice, LotrEvent, LotrPlayer, LotrState, Race, Region, Side, Skill, Slot, Step, TokenPower } from '../types/lotr'
import { AGE_SHAPES, coverMap, startsFaceUp } from '../components/duel/shapes'
import {
  CARDS, CHAPTER_CARDS, FORTRESSES_EACH, LANDMARKS, LANDMARKS_LIST, ONCE_TOKENS, QUEST_BONUSES, QUEST_END, RACES, REGIONS,
  SKILLS, START_COINS, START_UNITS, TOKENS, UNITS_EACH, adjacent, tokensOf,
} from '../data/lotrCards'

/** Exactly two: the Fellowship and Sauron. */
export const LOTR_PLAYERS = 2
export const LANDMARKS_OPEN = 3

type Rng = () => number

// ── a room before the game ─────────────────────────────────────────────────────────────────────────

export function buildLotrPlayer(id: string, name: string, isHost: boolean): LotrPlayer {
  return { id, name, isHost, connected: true, coins: 0, cards: [], landmarks: [], tokens: [], quest: 0 }
}

const emptyBoard = () => ({
  units: Object.fromEntries(REGIONS.map(r => [r, {}])) as LotrState['units'],
  fortresses: Object.fromEntries(REGIONS.map(r => [r, []])) as unknown as LotrState['fortresses'],
})

export function buildInitialLotrState(roomCode: string, hostId: string, hostName: string): LotrState {
  return {
    gameType: 'lotr', roomCode, phase: 'lobby', hostId, createdAt: Date.now(),
    players: { [hostId]: buildLotrPlayer(hostId, hostName, true) },
    hostSide: 'random',
    seatOrder: [hostId], turn: hostId, chapter: 1,
    layout: [], discard: [], landmarksOpen: [], landmarkStack: [],
    tokenStacks: Object.fromEntries(RACES.map(r => [r, []])) as unknown as LotrState['tokenStacks'],
    ...emptyBoard(),
    steps: [], events: [], seq: 0,
  }
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : v && typeof v === 'object' ? Object.values(v as object) as T[] : [])

/** Firebase drops empty arrays and empty objects: put every list and map back. */
export function normalizeLotr(raw: unknown): LotrState {
  const g = raw as LotrState
  const players: Record<string, LotrPlayer> = {}
  for (const [id, p] of Object.entries(g.players ?? {})) {
    players[id] = {
      ...p, id, connected: p.connected !== false, coins: p.coins ?? 0, quest: p.quest ?? 0,
      cards: arr(p.cards), landmarks: arr(p.landmarks), tokens: arr(p.tokens),
    }
  }
  return {
    ...g,
    players,
    hostSide: g.hostSide ?? 'random',
    seatOrder: arr<string>(g.seatOrder).filter(id => players[id]),
    chapter: g.chapter ?? 1,
    layout: arr<Slot>(g.layout).map(s => ({ ...s, coveredBy: arr<number>(s.coveredBy) })),
    discard: arr(g.discard),
    landmarksOpen: arr(g.landmarksOpen),
    landmarkStack: arr(g.landmarkStack),
    tokenStacks: Object.fromEntries(RACES.map(r => [r, arr<TokenPower>(g.tokenStacks?.[r])])) as LotrState['tokenStacks'],
    units: Object.fromEntries(REGIONS.map(r => [r, { ...(g.units?.[r] ?? {}) }])) as LotrState['units'],
    fortresses: Object.fromEntries(REGIONS.map(r => [r, arr<string>(g.fortresses?.[r])])) as LotrState['fortresses'],
    events: arr<LotrEvent>(g.events).map(e => (e.kind === 'reveal' ? { ...e, slots: arr<number>(e.slots) } : e.kind === 'keep' ? { ...e, options: arr<TokenPower>(e.options) } : e)),
    seq: g.seq ?? 0,
    steps: arr<Step>(g.steps).map(s => ('options' in s ? { ...s, options: arr<TokenPower>(s.options) } : s.kind === 'units' ? { ...s, regions: arr<Region>(s.regions) } : s)),
  }
}

// ── helpers ────────────────────────────────────────────────────────────────────────────────────────

const tidy = (st: LotrState): LotrState => JSON.parse(JSON.stringify(st))

/** Record what happened (spec H): every phone plays the events it hasn't seen, in order. Keeps the last 60. */
type EventBody = LotrEvent extends infer E ? E extends LotrEvent ? Omit<E, 'n'> : never : never
function ev(s: LotrState, e: EventBody) {
  s.seq = (s.seq ?? 0) + 1
  s.events = [...(s.events ?? []), { ...e, n: s.seq } as LotrEvent].slice(-60)
}

/** Who has which Race brazier and Region beacon lit, as keys ("pid race elves", "pid region arnor"). */
function litSnap(s: LotrState): Set<string> {
  const k = new Set<string>()
  for (const pid of s.seatOrder) {
    const p = s.players[pid]
    if (!p) continue
    for (const c of p.cards) { const r = CARDS[c]?.race; if (r) k.add(`${pid} race ${r}`) }
    for (const r of REGIONS) if (isPresent(s, pid, r)) k.add(`${pid} region ${r}`)
  }
  return k
}
function emitLit(s: LotrState, before: Set<string>) {
  const after = litSnap(s)
  for (const k of after) if (!before.has(k)) { const [by, , key] = k.split(' '); ev(s, { kind: 'lit', by, key, on: true }) }
  for (const k of before) if (!after.has(k)) { const [by, , key] = k.split(' '); ev(s, { kind: 'lit', by, key, on: false }) }
}

function shuffled<T>(xs: T[], rng: Rng): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function opponentOf(st: LotrState, pid: string): string {
  return st.seatOrder.find(id => id !== pid) ?? pid
}
export const playerOn = (st: LotrState, side: Side): string | undefined => st.seatOrder.find(id => st.players[id]?.side === side)
const has = (p: LotrPlayer, t: TokenPower) => p.tokens.includes(t)
const cardsOf = (p: LotrPlayer): Card[] => p.cards.map(id => CARDS[id]).filter(Boolean)

export const unitsIn = (st: LotrState, r: Region, pid: string) => st.units[r]?.[pid] ?? 0
export const unitsOnBoard = (st: LotrState, pid: string) => REGIONS.reduce((n, r) => n + unitsIn(st, r, pid), 0)
export const unitsInReserve = (st: LotrState, pid: string) => UNITS_EACH - unitsOnBoard(st, pid)
export const fortressesOnBoard = (st: LotrState, pid: string) => REGIONS.filter(r => st.fortresses[r].includes(pid)).length
export const isPresent = (st: LotrState, pid: string, r: Region) => unitsIn(st, r, pid) > 0 || st.fortresses[r].includes(pid)
export const regionsHeld = (st: LotrState, pid: string) => REGIONS.filter(r => isPresent(st, pid, r))

/** Race symbols on a player's Green cards (each card's), plus the Eagle. */
export function raceSymbols(p: LotrPlayer): { races: Race[]; eagle: boolean } {
  return { races: cardsOf(p).filter(c => c.race).map(c => c.race as Race), eagle: has(p, 'hobbitsEagle') }
}
export const distinctRaces = (p: LotrPlayer) => {
  const { races, eagle } = raceSymbols(p)
  return new Set(races).size + (eagle ? 1 : 0)
}

// ── costs ──────────────────────────────────────────────────────────────────────────────────────────

/** The skills a player has each turn: fixed ones, and one-of choices (a slash card; the Elves' any Skill). */
export function skillsOf(p: LotrPlayer): { fixed: Record<Skill, number>; choices: Skill[][] } {
  const fixed = Object.fromEntries(SKILLS.map(s => [s, 0])) as Record<Skill, number>
  const choices: Skill[][] = []
  for (const c of cardsOf(p)) {
    for (const s of c.gives ?? []) fixed[s]++
    if (c.choice) choices.push(c.choice)
  }
  if (has(p, 'elvesAnySkill')) choices.push([...SKILLS])
  return { fixed, choices }
}

/** How many of these skill symbols the player can't cover this turn (each costs 1 coin). */
export function missingSkills(p: LotrPlayer, need: Skill[]): number {
  const { fixed, choices } = skillsOf(p)
  const left: Record<Skill, number> = { ...fixed }
  const short: Skill[] = []
  for (const s of need) { if (left[s] > 0) left[s]--; else short.push(s) }
  // the one-of choices: try every way to spend them (there are only ever a few)
  const best = (i: number, rest: Skill[]): number => {
    if (i === choices.length || rest.length === 0) return rest.length
    let m = best(i + 1, rest)
    for (const s of new Set(choices[i])) {
      const k = rest.indexOf(s)
      if (k >= 0) m = Math.min(m, best(i + 1, [...rest.slice(0, k), ...rest.slice(k + 1)]))
    }
    return m
  }
  return best(0, short)
}

export interface Price { coins: number; missing: number; total: number; chained: boolean }

/** What a card costs this player now: free through a chaining symbol, else its coins plus 1 per missing skill. */
export function cardPrice(st: LotrState, pid: string, card: Card): Price {
  const p = st.players[pid]
  if (card.chainFrom && cardsOf(p).some(c => c.chainTo === card.chainFrom)) return { coins: 0, missing: 0, total: 0, chained: true }
  const missing = missingSkills(p, card.skills ?? [])
  const coins = card.coins ?? 0
  return { coins, missing, total: coins + missing, chained: false }
}

/** A Landmark: 1 coin per missing skill, plus 1 per Fortress already on the board (not with the Dwarves' token). */
export function landmarkPrice(st: LotrState, pid: string, landmarkId: string): Price {
  const p = st.players[pid]
  const missing = missingSkills(p, LANDMARKS[landmarkId].skills)
  const coins = has(p, 'dwarvesLandmarkNoExtra') ? 0 : fortressesOnBoard(st, pid)
  return { coins, missing, total: coins + missing, chained: false }
}

/** Coins for discarding a card: the chapter's number (twice that with the Humans' token). */
export const discardValue = (st: LotrState, pid: string) => st.chapter * (has(st.players[pid], 'humansDiscardDouble') ? 2 : 1)

// ── the layout ─────────────────────────────────────────────────────────────────────────────────────

export function isAvailable(st: LotrState, i: number): boolean {
  const s = st.layout[i]
  return !!s && !s.taken && s.coveredBy.every(j => st.layout[j]?.taken)
}

/** How many face-down cards taking slot i would turn over. */
export function revealsIfTaken(st: LotrState, i: number): number {
  return st.layout.filter(s => !s.taken && !s.faceUp && s.coveredBy.includes(i) && s.coveredBy.every(j => j === i || st.layout[j].taken)).length
}

function dealChapter(s: LotrState, chapter: 1 | 2 | 3, rng: Rng) {
  const ids = shuffled(CHAPTER_CARDS[chapter].map(c => c.id), rng)
  const cover = coverMap(chapter)
  s.chapter = chapter
  s.layout = AGE_SHAPES[chapter].map((sh, i) => ({ cardId: ids[i], row: sh.row, x: sh.x, faceUp: startsFaceUp(sh), taken: false, coveredBy: cover[i] }))
  // the 3 left over go, face down, to the discard
  s.discard.push(...ids.slice(AGE_SHAPES[chapter].length))
}

function takeSlot(s: LotrState, i: number): number[] {
  s.layout[i].taken = true
  const turned: number[] = []
  s.layout.forEach((t, k) => { if (!t.taken && !t.faceUp && t.coveredBy.every(j => s.layout[j].taken)) { t.faceUp = true; turned.push(k) } })
  return turned
}

function refillLandmarks(s: LotrState) {
  while (s.landmarksOpen.length < LANDMARKS_OPEN && s.landmarkStack.length) s.landmarksOpen.push(s.landmarkStack.shift() as string)
}

// ── the game ───────────────────────────────────────────────────────────────────────────────────────

/** Start: sides, coins, the first units, Landmarks, Alliance tokens and chapter 1. Sauron moves first. */
export function startLotr(st: LotrState, rng: Rng): LotrState | null {
  if (st.phase !== 'lobby' || st.seatOrder.length !== LOTR_PLAYERS) return null
  const s = tidy(st)
  const guest = opponentOf(s, s.hostId)
  const hostSide: Side = s.hostSide === 'random' ? (rng() < 0.5 ? 'fellowship' : 'sauron') : s.hostSide
  const sideOf = (id: string): Side => (id === s.hostId ? hostSide : hostSide === 'fellowship' ? 'sauron' : 'fellowship')
  for (const id of [s.hostId, guest]) {
    const p = s.players[id]
    s.players[id] = { ...buildLotrPlayer(id, p.name, p.isHost), connected: p.connected, side: sideOf(id), coins: START_COINS[sideOf(id)] }
  }
  const board = emptyBoard()
  s.units = board.units
  s.fortresses = board.fortresses
  const fellowship = playerOn(s, 'fellowship') as string
  const sauron = playerOn(s, 'sauron') as string
  s.units[START_UNITS.fellowship][fellowship] = START_UNITS.n
  s.units[START_UNITS.sauron][sauron] = START_UNITS.n
  const lm = shuffled(LANDMARKS_LIST.map(l => l.id), rng)
  s.landmarksOpen = lm.slice(0, LANDMARKS_OPEN)
  s.landmarkStack = lm.slice(LANDMARKS_OPEN)
  s.tokenStacks = Object.fromEntries(RACES.map(r => [r, shuffled(tokensOf(r), rng)])) as LotrState['tokenStacks']
  s.discard = []
  dealChapter(s, 1, rng)
  s.steps = []
  s.events = []
  s.phase = 'playing'
  s.turn = sauron
  delete s.again; delete s.winner; delete s.last
  return tidy(s)
}

const canAct = (st: LotrState, pid: string) => st.phase === 'playing' && st.turn === pid && st.steps.length === 0

/** Take an available card and play it: pay, then its effect. */
export function playCard(st: LotrState, pid: string, i: number, rng: Rng): LotrState | null {
  if (!canAct(st, pid) || !isAvailable(st, i) || !st.layout[i].faceUp) return null
  const card = CARDS[st.layout[i].cardId]
  const price = cardPrice(st, pid, card)
  if (st.players[pid].coins < price.total) return null
  const s = tidy(st)
  const snap = litSnap(s)
  const p = s.players[pid]
  p.coins -= price.total
  const turned = takeSlot(s, i)
  ev(s, { kind: 'take', by: pid, slot: i, cardId: card.id, what: 'play', paid: price.total })
  if (turned.length) ev(s, { kind: 'reveal', slots: turned })
  p.cards.push(card.id)
  if (price.chained && has(p, 'hobbitsChainCoins')) { p.coins += 3; ev(s, { kind: 'coins', by: pid, amount: 3, why: 'chain' }) }
  s.last = { by: pid, what: 'play', cardId: card.id }
  s.steps = effectsOf(s, pid, card)
  return run(s, rng, snap)
}

/** Take an available card and discard it, face down, for coins. */
export function discardCard(st: LotrState, pid: string, i: number, rng: Rng): LotrState | null {
  if (!canAct(st, pid) || !isAvailable(st, i) || !st.layout[i].faceUp) return null
  const s = tidy(st)
  const snap = litSnap(s)
  const gain = discardValue(s, pid)
  s.discard.push(s.layout[i].cardId)
  const turned = takeSlot(s, i)
  ev(s, { kind: 'take', by: pid, slot: i, cardId: st.layout[i].cardId, what: 'discard', paid: 0 })
  if (turned.length) ev(s, { kind: 'reveal', slots: turned })
  s.players[pid].coins += gain
  ev(s, { kind: 'coins', by: pid, amount: gain, why: 'discard' })
  s.last = { by: pid, what: 'discard', cardId: st.layout[i].cardId, coins: gain }
  s.steps = []
  return run(s, rng, snap)
}

/** Take a face-up Landmark: pay, place its Fortress (and units), then its effects. No tile replaces it until the chapter ends. */
export function takeLandmark(st: LotrState, pid: string, landmarkId: string, rng: Rng): LotrState | null {
  if (!canAct(st, pid) || !st.landmarksOpen.includes(landmarkId)) return null
  if (fortressesOnBoard(st, pid) >= FORTRESSES_EACH) return null
  const price = landmarkPrice(st, pid, landmarkId)
  if (st.players[pid].coins < price.total) return null
  const s = tidy(st)
  const snap = litSnap(s)
  const p = s.players[pid]
  const lm = LANDMARKS[landmarkId]
  p.coins -= price.total
  ev(s, { kind: 'landmark', by: pid, id: landmarkId, paid: price.total })
  s.landmarksOpen = s.landmarksOpen.filter(id => id !== landmarkId)
  p.landmarks.push(landmarkId)
  s.last = { by: pid, what: 'landmark', landmarkId }
  const steps: Step[] = [{ kind: 'fortress', by: pid, region: lm.region }]
  if (lm.units) steps.push({ kind: 'units', by: pid, n: lm.units, regions: [lm.region] })
  for (const e of lm.effects) {
    if (e.kind === 'fromDiscard') steps.push({ kind: 'fromDiscard', by: pid })
    if (e.kind === 'moves') for (let k = 0; k < e.n; k++) steps.push({ kind: 'move', by: pid })
    if (e.kind === 'coins') steps.push({ kind: 'coins', by: pid, n: e.n, why: 'landmark' })
    if (e.kind === 'raceTokens') steps.push({ kind: 'raceTokens', by: pid })
    if (e.kind === 'discardGrey') steps.push({ kind: 'discardGrey', by: pid })
    if (e.kind === 'quest') steps.push({ kind: 'quest', by: pid, n: e.n })
  }
  if (has(p, 'dwarvesLandmarkAgain')) steps.push({ kind: 'again', by: pid })
  s.steps = steps
  return run(s, rng, snap)
}

/** What playing a card does, as steps (with the Alliance tokens' boosts). */
function effectsOf(s: LotrState, pid: string, card: Card): Step[] {
  const p = s.players[pid]
  const steps: Step[] = []
  switch (card.colour) {
    case 'yellow':
      steps.push({ kind: 'coins', by: pid, n: card.gain ?? 0 })
      if (has(p, 'humansYellowQuest')) steps.push({ kind: 'quest', by: pid, n: 1 })
      if (has(p, 'elvesYellowAgain')) steps.push({ kind: 'again', by: pid })
      break
    case 'blue':
      steps.push({ kind: 'quest', by: pid, n: card.rings ?? 0 })
      if (has(p, 'hobbitsBlueUnit')) steps.push({ kind: 'units', by: pid, n: 1, regions: [...REGIONS] })
      break
    case 'red': {
      const n = (card.units ?? 0) + (has(p, 'humansRedExtra') ? 1 : 0)
      steps.push({ kind: 'units', by: pid, n, regions: has(p, 'elvesRedAnyRegion') ? [...REGIONS] : [...(card.regions ?? [])] })
      break
    }
    case 'purple':
      for (const m of card.maneuvers ?? []) steps.push({ kind: m, by: pid } as Step)
      break
    case 'green': {
      if (has(p, 'dwarvesGreenMoves')) steps.push({ kind: 'move', by: pid }, { kind: 'move', by: pid })
      steps.push(...allianceSteps(s, pid, card.race as Race))
      break
    }
    default:
  }
  return steps
}

/** A Green card just played: two of its Race → that Race's top two tokens; a first three different Races → one each. */
function allianceSteps(s: LotrState, pid: string, race: Race): Step[] {
  const p = s.players[pid]
  const races = cardsOf(p).filter(c => c.race).map(c => c.race as Race)
  if (races.filter(r => r === race).length === 2) {
    const options = s.tokenStacks[race].splice(0, 2)
    return options.length ? [{ kind: 'tokens', by: pid, options }] : []
  }
  const distinct = [...new Set(races)]
  if (!p.usedTriple && distinct.length === 3) {
    p.usedTriple = true
    const options = distinct.flatMap(r => s.tokenStacks[r].splice(0, 1))
    return options.length ? [{ kind: 'tokens', by: pid, options }] : []
  }
  return []
}

// ── the board ──────────────────────────────────────────────────────────────────────────────────────

/** Units arriving in a region: any enemy units there fight them off one for one. */
function arrive(s: LotrState, pid: string, r: Region, n: number): number {
  const enemy = opponentOf(s, pid)
  const mine = unitsIn(s, r, pid) + n
  const theirs = unitsIn(s, r, enemy)
  const lost = Math.min(mine, theirs)
  setUnits(s, r, pid, mine - lost)
  setUnits(s, r, enemy, theirs - lost)
  return lost
}
function setUnits(s: LotrState, r: Region, pid: string, n: number) {
  if (n > 0) s.units[r][pid] = n
  else delete s.units[r][pid]
}

function questAdvance(s: LotrState, pid: string, n: number): Step[] {
  const p = s.players[pid]
  const bonus: Step[] = []
  const from = p.quest
  const bonuses: { at: number; bonus: 'coin' | 'unit' | 'again' | 'removeFortress' }[] = []
  for (let k = 0; k < n && p.quest < QUEST_END; k++) {
    p.quest++
    const b = QUEST_BONUSES.find(q => q.at === p.quest)
    if (b) bonuses.push({ at: p.quest, bonus: b.kind })
    if (b?.kind === 'coin') bonus.push({ kind: 'coins', by: pid, n: 1, why: 'bonus' })
    if (b?.kind === 'unit') bonus.push({ kind: 'units', by: pid, n: 1, regions: [...REGIONS] })
    if (b?.kind === 'again') bonus.push({ kind: 'again', by: pid })
    if (b?.kind === 'removeFortress') bonus.push({ kind: 'removeFortress', by: pid })
  }
  if (p.quest !== from) ev(s, { kind: 'quest', by: pid, from, to: p.quest })
  for (const b of bonuses) ev(s, { kind: 'bonus', by: pid, ...b })
  if (p.quest >= QUEST_END) s.winner = { id: pid, by: 'quest' }
  return bonus
}

/** The regions a step can be answered with (empty: nothing to do, the step is skipped). */
export function stepRegions(s: LotrState, step: Step): Region[] {
  const enemy = opponentOf(s, step.by)
  switch (step.kind) {
    case 'units': return unitsInReserve(s, step.by) > 0 ? step.regions : []
    case 'removeUnit': return REGIONS.filter(r => unitsIn(s, r, enemy) > 0)
    case 'removeFortress': return REGIONS.filter(r => s.fortresses[r].includes(enemy))
    case 'move': return REGIONS.filter(r => unitsIn(s, r, step.by) > 0)
    default: return []
  }
}

// ── running the steps ──────────────────────────────────────────────────────────────────────────────

function checkWin(s: LotrState) {
  if (s.winner) return
  for (const id of [s.turn, opponentOf(s, s.turn)]) {
    const p = s.players[id]
    if (distinctRaces(p) >= 6) { s.winner = { id, by: 'races' }; return }
    if (regionsHeld(s, id).length === REGIONS.length) { s.winner = { id, by: 'conquest' }; return }
  }
}

/** Does every step that needs no choice; stops at one that does, or ends the turn. */
function run(s: LotrState, rng: Rng, before?: Set<string>): LotrState {
  let snap = before ?? litSnap(s)
  for (;;) {
    emitLit(s, snap)
    snap = litSnap(s)
    checkWin(s)
    if (s.winner) {
      s.phase = 'ended'
      s.steps = []
      delete s.again
      return tidy(s)
    }
    const step = s.steps[0]
    if (!step) return endTurn(s, rng)
    const p = s.players[step.by]
    const enemy = opponentOf(s, step.by)
    switch (step.kind) {
      case 'coins': p.coins += step.n; s.steps.shift(); ev(s, { kind: 'coins', by: step.by, amount: step.n, why: step.why ?? 'card' }); continue
      case 'quest': { s.steps.shift(); s.steps.unshift(...questAdvance(s, step.by, step.n)); continue }
      case 'fortress':
        s.steps.shift()
        if (fortressesOnBoard(s, step.by) < FORTRESSES_EACH && !s.fortresses[step.region].includes(step.by)) {
          s.fortresses[step.region].push(step.by)
          ev(s, { kind: 'fortress', by: step.by, region: step.region })
        }
        continue
      case 'loseCoin':
        s.steps.shift()
        if (s.players[enemy].coins > 0) { s.players[enemy].coins -= 1; ev(s, { kind: 'loseCoin', by: step.by, victim: enemy }) }
        continue
      case 'again': s.again = true; s.steps.shift(); ev(s, { kind: 'again', by: step.by }); continue
      case 'units': {
        const regions = stepRegions(s, step)
        if (!regions.length) { s.steps.shift(); continue }
        if (regions.length === 1) {
          s.steps.shift()
          const amount = Math.min(step.n, unitsInReserve(s, step.by))
          const fought = arrive(s, step.by, regions[0], amount)
          ev(s, { kind: 'units', by: step.by, region: regions[0], amount, fought })
          continue
        }
        return tidy(s)
      }
      case 'move': case 'removeUnit': case 'removeFortress':
        if (!stepRegions(s, step).length) { s.steps.shift(); continue }
        return tidy(s)
      case 'tokens': if (!step.options.length) { s.steps.shift(); continue } return tidy(s)
      case 'raceTokens': if (!RACES.some(r => s.tokenStacks[r].length)) { s.steps.shift(); continue } return tidy(s)
      case 'discardGrey': if (!cardsOf(s.players[enemy]).some(c => c.colour === 'grey')) { s.steps.shift(); continue } return tidy(s)
      case 'fromDiscard': if (!s.discard.length) { s.steps.shift(); continue } return tidy(s)
      case 'entsAction': if (step.left <= 0) { s.steps.shift(); continue } return tidy(s)
    }
  }
}

function endTurn(s: LotrState, rng: Rng): LotrState {
  const pid = s.turn
  if (s.layout.length && s.layout.every(t => t.taken)) {
    if (s.chapter === 3) return endGame(s)
    dealChapter(s, (s.chapter + 1) as 2 | 3, rng)
    refillLandmarks(s)
    ev(s, { kind: 'chapter', chapter: s.chapter })
  }
  s.turn = s.again ? pid : opponentOf(s, pid)
  delete s.again
  return tidy(s)
}

/** After chapter 3 with no other win: most regions held wins; level, shared. */
function endGame(s: LotrState): LotrState {
  const [a, b] = s.seatOrder
  const na = regionsHeld(s, a).length, nb = regionsHeld(s, b).length
  s.winner = { id: na === nb ? null : na > nb ? a : b, by: 'regions' }
  s.phase = 'ended'
  s.steps = []
  delete s.again
  return tidy(s)
}

/** The step waiting for this player's choice, if any. */
export const waitingFor = (st: LotrState, pid: string): Step | null =>
  (st.phase === 'playing' && st.steps[0]?.by === pid ? st.steps[0] : null)

/** Answer the step that's waiting. */
export function choose(st: LotrState, pid: string, choice: Choice, rng: Rng): LotrState | null {
  const step = waitingFor(st, pid)
  if (!step) return null
  const s = tidy(st)
  const snap = litSnap(s)
  const p = s.players[pid]
  const enemy = opponentOf(s, pid)
  const rest = () => { s.steps.shift() }
  const regionOk = (r: Region) => stepRegions(s, step).includes(r)
  switch (step.kind) {
    case 'units': {
      if (!('region' in choice) || !regionOk(choice.region)) return null
      rest()
      const amount = Math.min(step.n, unitsInReserve(s, pid))
      const fought = arrive(s, pid, choice.region, amount)
      ev(s, { kind: 'units', by: pid, region: choice.region, amount, fought })
      break
    }
    case 'move': {
      if ('skip' in choice) { rest(); break }
      if (!('from' in choice) || !regionOk(choice.from) || !adjacent(choice.from, choice.to)) return null
      rest(); setUnits(s, choice.from, pid, unitsIn(s, choice.from, pid) - 1)
      const fought = arrive(s, pid, choice.to, 1)
      ev(s, { kind: 'move', by: pid, from: choice.from, to: choice.to, fought })
      break
    }
    case 'removeUnit': {
      if (!('region' in choice) || !regionOk(choice.region)) return null
      rest(); setUnits(s, choice.region, enemy, unitsIn(s, choice.region, enemy) - 1)
      ev(s, { kind: 'removeUnit', by: pid, region: choice.region })
      break
    }
    case 'removeFortress': {
      if (!('region' in choice) || !regionOk(choice.region)) return null
      rest(); s.fortresses[choice.region] = s.fortresses[choice.region].filter(id => id !== enemy)
      ev(s, { kind: 'removeFortress', by: pid, region: choice.region })
      break
    }
    case 'tokens': {
      if (!('token' in choice) || !step.options.includes(choice.token)) return null
      rest()
      // the others go back, face down, on top of their stacks
      for (const t of step.options.filter(o => o !== choice.token).reverse()) s.tokenStacks[TOKENS[t].race].unshift(t)
      p.tokens.push(choice.token)
      ev(s, { kind: 'keep', by: pid, token: choice.token, options: [...step.options] })
      s.steps.unshift(...tokenSteps(pid, choice.token))
      break
    }
    case 'raceTokens': {
      if (!('race' in choice) || !s.tokenStacks[choice.race]?.length) return null
      rest()
      s.steps.unshift({ kind: 'tokens', by: pid, options: s.tokenStacks[choice.race].splice(0, 2) })
      break
    }
    case 'discardGrey': {
      if (!('cardId' in choice) || CARDS[choice.cardId]?.colour !== 'grey' || !s.players[enemy].cards.includes(choice.cardId)) return null
      rest()
      s.players[enemy].cards = s.players[enemy].cards.filter(id => id !== choice.cardId)
      s.discard.push(choice.cardId)
      ev(s, { kind: 'discardGrey', by: pid, cardId: choice.cardId })
      break
    }
    case 'fromDiscard': {
      if (!('cardId' in choice) || !s.discard.includes(choice.cardId)) return null
      rest()
      s.discard = s.discard.filter(id => id !== choice.cardId)
      p.cards.push(choice.cardId)
      ev(s, { kind: 'fromDiscard', by: pid, cardId: choice.cardId })
      s.steps.unshift(...effectsOf(s, pid, CARDS[choice.cardId]))
      break
    }
    case 'entsAction': {
      if (!('action' in choice)) return null
      rest()
      s.steps.unshift({ kind: choice.action, by: pid } as Step, ...(step.left > 1 ? [{ kind: 'entsAction', by: pid, left: step.left - 1 } as Step] : []))
      break
    }
    default: return null
  }
  return run(s, rng, snap)
}

/** An Ents or Wizards token acts once, when taken. */
function tokenSteps(pid: string, t: TokenPower): Step[] {
  if (!ONCE_TOKENS.includes(t)) return []
  switch (t) {
    case 'entsAgain': return [{ kind: 'again', by: pid }]
    case 'entsRemoveFortress': return [{ kind: 'removeFortress', by: pid }]
    case 'entsThreeActions': return [{ kind: 'entsAction', by: pid, left: 3 }]
    case 'wizardsQuest': return [{ kind: 'quest', by: pid, n: 2 }]
    // 2 units in one region, or 1 in each of two: the same as placing 1 anywhere, twice
    case 'wizardsUnits': return [{ kind: 'units', by: pid, n: 1, regions: [...REGIONS] }, { kind: 'units', by: pid, n: 1, regions: [...REGIONS] }]
    case 'wizardsFromDiscard': return [{ kind: 'fromDiscard', by: pid }]
    default: return []
  }
}

/** Play again: a new game with the same two players, sides swapped. */
export function playAgain(st: LotrState, rng: Rng): LotrState | null {
  if (st.phase !== 'ended') return null
  const hostWas = st.players[st.hostId]?.side
  const s = tidy({ ...st, phase: 'lobby', hostSide: hostWas === 'fellowship' ? 'sauron' : 'fellowship' })
  return startLotr(s, rng)
}

// ── for the screens ────────────────────────────────────────────────────────────────────────────────

/** The player fields the game writes; `connected` belongs to presence and is never written here. */
const PLAYER_FIELDS: (keyof LotrPlayer)[] = ['name', 'isHost', 'side', 'coins', 'cards', 'landmarks', 'tokens', 'usedTriple', 'quest']
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** What changed between two states, as Firebase update paths (whole keys; a key that's gone is written as null). */
export function lotrPatch(prev: LotrState, next: LotrState): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]) as Set<keyof LotrState>
  for (const k of keys) {
    if (k === 'players') continue
    if (!same(prev[k], next[k])) patch[k] = next[k] === undefined ? null : next[k]
  }
  for (const id of new Set([...Object.keys(prev.players), ...Object.keys(next.players)])) {
    const a = prev.players[id], b = next.players[id]
    if (!b) { patch[`players/${id}`] = null; continue }
    if (!a) { patch[`players/${id}`] = b; continue }
    for (const f of PLAYER_FIELDS) if (!same(a[f], b[f])) patch[`players/${id}/${f}`] = b[f] === undefined ? null : b[f]
  }
  return patch
}
