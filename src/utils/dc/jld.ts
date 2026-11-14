// DC Deck-Building Game, Justice League Dark: the set's own rules (rulebook pp. 2–14; summarised in
// docs/games/dc-jld.md). The engine both sets share is core.ts; this module supplies Justice League Dark's DcRules and
// the mechanics its cards use: the score pile and Sealing, Transform and Revert, Surge, the Mystic Ritual stack,
// returning a Weakness, control (the play zone, Ongoing cards, borrowed Locations), characters and their abilities,
// the Nemesis stack by level with Rewards. What each card does is jldCards.ts.
import type { DcAnswer, DcBorrowed, DcCard, DcCardType, DcCont, DcLogEntry, DcPending, DcPlayer, DcState } from '../../types/dc'
import {
  JLD_CHARACTERS, JLD_MAIN_DECK, JLD_NEMESES, JLD_STARTERS, JLD_STARTING_DECK, JLD_TRANSFORMED, JLD_WEAKNESS, MYSTIC_RITUAL,
} from '../../data/dcJldCards'
import { dcCard, dcHero } from '../../data/dcCards'
import {
  HAND_SIZE, LINE_UP_SIZE, P, answersOf, ask, attack, baseId, beginTurn, canAct, cardOf, clone, copiesOf, dataList,
  defeatTop, draw, drawLogged, drawRaw, endGame, everyoneFrom, foesOf, log, logHit, noteGained, optionOf, picked, rand, remove,
  run, shuffle, staysInPlay, turnOf,
  spend,
} from './core'
import type { DcRules, LogExtra, PromptIn } from './core'
import { cardStep, firstAppearanceStep, rewardStep } from './jldCards'

type From = NonNullable<DcLogEntry['from']>

// ── Small helpers ───────────────────────────────────────────────────────────────────────────────────────────────

/** Whether it's pid's own turn and it's still going (not the end of the turn, when First Appearances strike). */
export const onTurn = (st: DcState, pid: string) => !!st.turn && st.turn.pid === pid && !st.turn.ending
/** Turn memory keys may name an instance; Firebase keys can't hold '#' (or . $ [ ] /). */
const memKey = (key: string) => key.replace(/[.#$[\]/]/g, '_')
export const mem = (st: DcState, key: string): number => st.turn?.mem?.[memKey(key)] ?? 0
export function bump(st: DcState, key: string, n = 1) {
  const t = st.turn
  if (!t) return
  const k = memKey(key)
  t.mem = { ...(t.mem ?? {}), [k]: (t.mem?.[k] ?? 0) + n }
}
/** Power for pid, only on their own turn (Power made between turns is lost). */
export function power(st: DcState, pid: string, n: number) {
  if (n && st.turn && st.turn.pid === pid) st.turn.power += n
}
/** Carry on with this step next (before anything queued). */
export const andThen = (st: DcState, cont: DcCont) => st.queue.unshift({ k: 'cont', cont })
export const step = (card: string, name: string, by: string, data?: Record<string, unknown>): DcCont =>
  ({ card, step: name, by, ...(data ? { data } : {}) })

/** A card's type for "different card types": Mystic Ritual and Weakness have none (rulebook p. 13, Black Adam). */
export const realType = (inst: string): DcCardType | null => {
  const t = cardOf(inst).type
  return t === 'none' || t === 'weakness' ? null : t
}
export const typeIs = (inst: string, ...types: DcCardType[]) => types.includes(cardOf(inst).type)
export const sealedOf = (st: DcState, pid: string, ...types: DcCardType[]) =>
  P(st, pid).scorePile.filter(c => !types.length || typeIs(c, ...types))
export const nameOf = (id: string) => dcCard(baseId(id)).name

/** The cards pid controls: played this turn (their own and borrowed), their Ongoing cards, and Locations they've taken
 *  control of for the turn. */
export function controlled(st: DcState, pid: string): string[] {
  const p = P(st, pid)
  const t = st.turn
  const mine = t && t.pid === pid
  return [
    ...(mine ? t.played : []),
    ...p.locations.filter(c => !lentOut(st, pid, c)),
    ...(mine ? t.borrowed.map(b => b.inst) : []),
  ]
}
/** A Location of pid's that another player controls for the turn (Houdini Key, New Avatar of the Green). */
export const lentOut = (st: DcState, pid: string, inst: string) =>
  !!st.turn && st.turn.pid !== pid && st.turn.borrowed.some(b => b.control && b.inst === inst && b.owner === pid)
export const controlledOf = (st: DcState, pid: string, ...types: DcCardType[]) => controlled(st, pid).filter(c => typeIs(c, ...types))
/** Ongoing Locations whose ability is active for pid (played by them, or borrowed). */
export const activeLocations = (st: DcState, pid: string) => controlled(st, pid).filter(c => typeIs(c, 'location'))
export const hasActive = (st: DcState, pid: string, id: string) => activeLocations(st, pid).some(c => baseId(c) === id)
/** A character ability is pid's (their character, or Vestments of Fate's Doctor Fate). */
export const isChar = (st: DcState, pid: string, id: string) => P(st, pid).hero === id || P(st, pid).hero2 === id

// ── Moving cards between zones ──────────────────────────────────────────────────────────────────────────────────

export interface Pulled { from: From; owner?: string; slot?: number }

/** Take a card out of wherever it is in the room. Null when it isn't anywhere a card can be taken from. A borrowed
 *  card's record goes too (sealing or destroying it ends the borrowing). */
export function pull(st: DcState, inst: string): Pulled | null {
  const t = st.turn
  let out: Pulled | null = null
  if (t) {
    const b = t.borrowed.find(x => x.inst === inst)
    t.borrowed = t.borrowed.filter(x => x.inst !== inst)
    if (b && !b.control) out = { from: 'played', ...(b.owner ? { owner: b.owner } : {}) }
    if (!out && remove(t.played, inst)) out = { from: 'played', owner: t.pid }
  }
  if (!out) {
    for (const id of st.seatOrder) {
      const p = P(st, id)
      const where: [string[], From][] = [[p.hand, 'hand'], [p.discard, 'discard'], [p.deck, 'deck'], [p.locations, 'locations'], [p.scorePile, 'scorePile'], [p.underHero, 'hand']]
      const hit = where.find(([list]) => remove(list, inst))
      if (hit) {
        if (hit[1] === 'scorePile' && p.sealedFrom) { const rest = { ...p.sealedFrom }; delete rest[howKey(inst)]; p.sealedFrom = rest }
        out = { from: hit[1], owner: id }
        break
      }
    }
  }
  if (!out) {
    const slot = st.lineUp.indexOf(inst)
    if (slot >= 0) { st.lineUp[slot] = ''; out = { from: 'lineUp', slot } }
  }
  if (!out) {
    const piles: [string[], From][] = [[st.mainDeck, 'mainDeck'], [st.destroyed, 'destroyed'], [st.kicks, 'kick'], [st.weaknesses, 'weakness'],
      [st.transformZone ?? [], 'transformZone'], [st.superVillains, 'superVillain']]
    const hit = piles.find(([list]) => remove(list, inst))
    if (hit) out = { from: hit[1] }
  }
  return out
}

/** The score pile's memory of where a card came from; forgotten when it leaves the pile. */
export const howKey = (inst: string) => inst.replace(/#/g, '_')
function noteHow(p: DcPlayer, inst: string, from: string) {
  p.sealedFrom = { ...(p.sealedFrom ?? {}), [howKey(inst)]: from }
}

/** Whether pid owns a card at the moment (their piles, their Ongoing cards, their own cards played this turn). */
export function owns(st: DcState, pid: string, inst: string): boolean {
  const p = P(st, pid)
  return [p.hand, p.discard, p.deck, p.locations, p.scorePile].some(l => l.includes(inst))
    || (!!st.turn && st.turn.pid === pid && st.turn.played.includes(inst))
}

/** The blue banner and The Demons Three: what a card does when it changes zone this way. */
function bannerFires(inst: string, how: 'seal' | 'destroy' | 'discard'): boolean {
  const b = cardOf(inst).afterBanner
  if (!b) return false
  const verb = { seal: 'Seal', destroy: 'destroy', discard: 'discard' }[how]
  return new RegExp(`\\b${verb}\\b`).test(b)
}
function banner(st: DcState, pid: string, inst: string, how: 'seal' | 'destroy' | 'discard') {
  if (bannerFires(inst, how)) andThen(st, step(baseId(inst), 'banner', pid, { inst, how }))
}

/** Seal: into pid's score pile, from wherever it is. A card they didn't own is gained. Then what Sealing sets off:
 *  their character, their Ongoing Locations, and the card's own blue banner. False when the card wasn't found. */
export function seal(st: DcState, pid: string, inst: string): boolean {
  if (returnsToLineUp(st, inst)) return false
  const owned = owns(st, pid, inst)
  // a Location only controlled for the turn: Sealed for now, back where it was at the end of the turn
  const lent = st.turn?.borrowed.find(b => b.control && b.inst === inst)
  const from = pull(st, inst)
  if (!from) return false
  P(st, pid).scorePile.push(inst)
  noteHow(P(st, pid), inst, from.from)
  if (lent) st.turn!.borrowed.push({ ...lent, sealed: true })
  if (!owned) noteGained(st, pid, inst)
  log(st, 'seal', pid, inst, from.owner && from.owner !== pid ? from.owner : undefined, { from: from.from, slot: from.slot })
  if (onTurn(st, pid)) {
    bump(st, 'seals')
    const first = mem(st, 'seals') === 1
    const villain = typeIs(inst, 'villain')
    if (isChar(st, pid, 'doctorFate') && first) draw(st, pid, 1, 'doctorFate')
    if (isChar(st, pid, 'ragman') && villain) power(st, pid, 1)
    if (isChar(st, pid, 'wonderWomanCharacter') && typeIs(inst, 'equipment')) power(st, pid, 1)
    for (const loc of activeLocations(st, pid)) {
      const id = baseId(loc)
      if (id === 'myrra') power(st, pid, 1)
      if (id === 'houseOfSecrets' && villain) { power(st, pid, 1); andThen(st, step('houseOfSecrets', 'surge', pid)) }
      if (id === 'oblivionBar' && first) andThen(st, step('oblivionBar', 'look', pid))
    }
  }
  banner(st, pid, inst, 'seal')
  return true
}

/** Destroy: into the destroyed pile, or a Weakness or Mystic Ritual back to its stack. */
export function destroyCard(st: DcState, pid: string, inst: string): boolean {
  if (returnsToLineUp(st, inst)) return false
  const from = pull(st, inst)
  if (!from) return false
  const id = baseId(inst)
  if (id === 'weaknessJld') st.weaknesses.push(inst)
  else if (id === 'mysticRitual') st.kicks.push(inst)
  else st.destroyed.push(inst)
  log(st, 'destroy', pid, inst, undefined, { from: from.from, slot: from.slot, ...(from.owner && from.owner !== pid ? { victim: from.owner } : {}) })
  if (onTurn(st, pid)) bump(st, 'destroyed')
  banner(st, pid, inst, 'destroy')
  return true
}

/** Incorporeal's card leaving play goes straight back to the Line-Up (rulebook: "Return it at end of turn or when it
 *  leaves play"). True when it did, so the Seal or destroy that was moving it doesn't happen. */
function returnsToLineUp(st: DcState, inst: string): boolean {
  const t = st.turn
  const b = t?.borrowed.find(x => x.returns && x.inst === inst)
  if (!t || !b) return false
  t.borrowed = t.borrowed.filter(x => x !== b)
  if (b.slot >= 0 && b.slot < st.lineUp.length && !st.lineUp[b.slot]) st.lineUp[b.slot] = inst
  else st.lineUp.push(inst)
  log(st, 'refill', '', undefined, undefined, { slots: [st.lineUp.indexOf(inst)] })
  return true
}

/** Discard from pid's hand (or the top of their deck), as a card tells them to. */
export function discard(st: DcState, pid: string, inst: string, from: 'hand' | 'deck' = 'hand', source?: string): boolean {
  const p = P(st, pid)
  if (!remove(from === 'hand' ? p.hand : p.deck, inst)) return false
  p.discard.push(inst)
  // source: the ability this discard paid for (a character's "Discard a card: …")
  log(st, 'discard', pid, inst, undefined, { ...(from === 'deck' ? { from } : {}), ...(source ? { source } : {}) })
  banner(st, pid, inst, 'discard')
  return true
}

/** Gain a card from wherever it is into pid's discard pile, hand, or the top of their deck. */
export function gainTo(st: DcState, pid: string, inst: string, dest: 'discard' | 'hand' | 'top' = 'discard', how: 'gain' | 'buy' = 'gain'): boolean {
  const from = pull(st, inst)
  if (!from) return false
  const p = P(st, pid)
  if (dest === 'hand') p.hand.push(inst)
  else if (dest === 'top') p.deck.unshift(inst)
  else p.discard.push(inst)
  if (from.owner !== pid) noteGained(st, pid, inst)
  if (from.from === 'lineUp') gained(st, pid, inst, 'lineUp')
  log(st, how, pid, inst, undefined, { from: from.from, slot: from.slot, ...(from.owner && from.owner !== pid ? { victim: from.owner } : {}) })
  return true
}

/** A card bought or gained (core's hook too): Detective Chimp remembers which came from the Line-Up. */
function gained(st: DcState, pid: string, inst: string, from?: string) {
  if (from === 'lineUp' && onTurn(st, pid)) bump(st, `fromLineUp:${inst}`)
}

/** Move one of pid's own cards to another of their piles (no gaining: they own it already). */
export function moveOwn(st: DcState, pid: string, inst: string, dest: 'hand' | 'top' | 'bottom' | 'discard'): boolean {
  const src = pull(st, inst)
  if (!src) return false
  const p = P(st, pid)
  if (dest === 'hand') p.hand.push(inst)
  else if (dest === 'top') p.deck.unshift(inst)
  else if (dest === 'bottom') p.deck.push(inst)
  else p.discard.push(inst)
  if (dest === 'top') log(st, 'topdeck', pid, inst)
  // said, so the player it happened to hears of it (Doctor Mist, Zatanna Zatara, Polymorph: the news had no line)
  else if (dest === 'bottom') log(st, 'bottom', pid, inst, undefined, { from: src.from })
  else if (dest === 'hand') log(st, 'take', pid, inst, undefined, { from: src.from })
  return true
}

export function gainWeakness(st: DcState, pid: string, where: 'discard' | 'bottom' = 'discard') {
  const w = st.weaknesses.pop()
  if (!w) return
  if (where === 'bottom') P(st, pid).deck.push(w)
  else P(st, pid).discard.push(w)
  log(st, 'gain', pid, w, undefined, { from: 'weakness' })
}

/** Surge: the top card of the main deck joins the Line-Up, which may grow past five. Nothing when the deck is empty. */
export function surge(st: DcState, by: string) {
  const top = st.mainDeck.shift()
  if (!top) return
  st.lineUp.push(top)
  log(st, 'surge', by, top, undefined, { slot: st.lineUp.length - 1 })
  if (st.turn) bump(st, 'surged')
}

/** Ask pid whether to Surge ("You may Surge"). */
export function maySurge(st: DcState, pid: string, cardId: string, text = 'You may Surge: add the top card of the main deck to the Line-Up.') {
  if (!st.mainDeck.length) return
  ask(st, cardId, pid, { [pid]: { kind: 'option', min: 1, max: 1, cards: [], text,
    options: [{ id: 'surge', label: 'Surge' }, { id: 'no', label: 'Don\'t' }] } }, step('_jld', 'surge', pid))
}

/** The Line-Up topped up to five at the end of a turn (it may hold more after Surges: then nothing is added). The
 *  gaps close up. False when the main deck can't fill it: the game ends at once. */
export function refill(st: DcState): boolean {
  st.lineUp = st.lineUp.filter(Boolean)
  const slots: number[] = []
  let full = true
  while (st.lineUp.length < LINE_UP_SIZE) {
    const next = st.mainDeck.shift()
    if (!next) { full = false; break }
    st.lineUp.push(next)
    slots.push(st.lineUp.length - 1)
  }
  if (slots.length) log(st, 'refill', '', undefined, undefined, { slots })
  return full
}

// ── Transform and Revert ────────────────────────────────────────────────────────────────────────────────────────

/** The card a Transformed card came from (its Transform version), for Revert and Rip Asunder. */
export function baseVersionOf(id: string): string | undefined {
  return dcCard(id).revertsTo ?? [...JLD_MAIN_DECK, ...JLD_STARTERS].find(c => c.transformsInto?.includes(id))?.id
}

/** Where pid would gain a card of this id from by Transforming: their score pile, the Transformation Zone, the
 *  destroyed pile, in that order; null when none is left. Mystic Ritual comes from its stack; a character is put in
 *  front of the player. */
export function transformSource(st: DcState, pid: string, intoId: string): { inst: string; from: From } | 'character' | null {
  if (JLD_CHARACTERS.some(c => c.id === intoId)) return 'character'
  if (intoId === 'mysticRitual') { const k = st.kicks[st.kicks.length - 1]; return k ? { inst: k, from: 'kick' } : null }
  const find = (list: string[], from: From) => { const inst = list.find(c => baseId(c) === intoId); return inst ? { inst, from } : null }
  return find(P(st, pid).scorePile, 'scorePile') ?? find(st.transformZone ?? [], 'transformZone') ?? find(st.destroyed, 'destroyed')
}

/** Transform: Seal the card, then gain the named card (hand, unless the card says the discard pile). */
export function transform(st: DcState, pid: string, inst: string, intoId: string, dest: 'hand' | 'discard' = 'hand') {
  seal(st, pid, inst)
  const src = transformSource(st, pid, intoId)
  if (src === 'character') {
    P(st, pid).hero2 = intoId
    log(st, 'transform', pid, inst, intoId)
  } else if (src) {
    const ownedBefore = src.from === 'scorePile'
    pull(st, src.inst)
    if (dest === 'hand') P(st, pid).hand.push(src.inst)
    else P(st, pid).discard.push(src.inst)
    if (!ownedBefore) noteGained(st, pid, src.inst)
    log(st, 'transform', pid, inst, intoId, { from: src.from })
  } else log(st, 'transform', pid, inst, undefined)
  if (onTurn(st, pid)) bump(st, 'transforms')
}

/** Revert: the Transformed card goes to the score pile (or, Dark Raven, back to the Transformation Zone), and the
 *  named card comes out of the score pile only, into the discard pile. */
export function revert(st: DcState, pid: string, inst: string, how: 'seal' | 'zone' = 'seal') {
  const backId = cardOf(inst).revertsTo ?? baseVersionOf(baseId(inst))
  if (how === 'zone') { if (pull(st, inst)) st.transformZone?.push(inst) } else seal(st, pid, inst)
  const p = P(st, pid)
  const back = backId ? p.scorePile.find(c => baseId(c) === backId) : undefined
  if (back) { remove(p.scorePile, back); p.discard.push(back) }
  log(st, 'revert', pid, inst, back ? backId : undefined)
}

// ── Setting up ──────────────────────────────────────────────────────────────────────────────────────────────────

/** The Nemesis stack's size by level for a length and a number of players (rulebook pp. 5, 12): one Level 1 face up on
 *  top, then Level 2s, Level 3s and the Level 4 at the bottom. Five players: one fewer Level 3. */
export function nemesisCounts(length: DcState['length'], players: number): [number, number, number, number] {
  const l2 = length === 'extended' ? 4 : 3
  const l3 = (length === 'extended' ? 3 : 2) - (players >= 5 ? 1 : 0)
  const l4 = length === 'short' ? 0 : 1
  return [1, l2, l3, l4]
}

/** Deal: two characters each to choose from, starting decks of 6 Punch, 2 Vulnerability, Incantation and Sealed
 *  Defense, the main deck (Kickstarter and promos in), the Transformation Zone, 12 Mystic Rituals, 16 Weaknesses, the
 *  Nemesis stack drawn at random by level, the Line-Up. Then everyone keeps a character, and a random player starts. */
function setup(s: DcState) {
  const ids = s.seatOrder
  const chars = shuffle(s, JLD_CHARACTERS.map(c => c.id))
  const [punch, vuln, incantation, sealedDefense] = JLD_STARTERS
  const starter = (card: DcCard, i: number) => copiesOf(card, i * JLD_STARTING_DECK[card.id], JLD_STARTING_DECK[card.id])
  ids.forEach((id, i) => {
    const p = s.players[id]
    p.dealt = chars.slice(i * 2, i * 2 + 2)
    p.deck = shuffle(s, [punch, vuln, incantation, sealedDefense].flatMap(c => starter(c, i)))
    drawRaw(s, id, HAND_SIZE)
  })
  s.mainDeck = shuffle(s, JLD_MAIN_DECK.flatMap(c => copiesOf(c)))
  s.transformZone = JLD_TRANSFORMED.flatMap(c => copiesOf(c))
  s.kicks = copiesOf(MYSTIC_RITUAL)
  s.weaknesses = copiesOf(JLD_WEAKNESS)
  s.length = s.length ?? 'standard'
  const counts = nemesisCounts(s.length, ids.length)
  s.superVillains = counts.flatMap((n, i) => shuffle(s, JLD_NEMESES.filter(c => c.level === i + 1).map(c => `${c.id}#0`)).slice(0, n))
  refill(s)
  s.log = []
  s.logCount = 0
  ask(s, '_characters', '', Object.fromEntries(ids.map(id => [id, {
    kind: 'option' as const, min: 1, max: 1, cards: [],
    options: (s.players[id].dealt ?? []).map(c => ({ id: c, label: dcHero(c).name })),
    text: 'Dealt two characters: keep one. The other goes back in the box.',
  }])), step('_setup', 'characters', ''))
}

// ── Playing ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** A card is played: note it, give what pid's character and Locations add, queue its effect and then whatever the
 *  play sets off afterwards (John Constantine's Seal, Man-Bat's discard, Zatanna's card to the bottom). */
function play(st: DcState, pid: string, inst: string) {
  const t = turnOf(st)
  const c = cardOf(inst)
  const before = t.playedIds.map(id => dcCard(id))
  const firstOf = (type: DcCardType) => !before.some(x => x.type === type)
  const p0 = t.power
  const srcs: string[] = []
  const after: DcCont[] = []

  // Deadman: a card you don't own (borrowed from a foe or the Line-Up)
  if (isChar(st, pid, 'deadmanCharacter') && !owns(st, pid, inst)) power(st, pid, 1)
  if (isChar(st, pid, 'detectiveChimpCharacter') && c.type === 'equipment' && firstOf('equipment')) { power(st, pid, 1); bump(st, 'chimp') }
  if (isChar(st, pid, 'manBatCharacter')) {
    if (c.type === 'villain' && firstOf('villain')) power(st, pid, 1)
    if (c.type === 'equipment' && firstOf('equipment')) after.push(step('manBatCharacter', 'discard', pid))
  }
  if (isChar(st, pid, 'zatanna')) {
    if (c.type === 'hero' && firstOf('hero')) power(st, pid, 1)
    if (c.type === 'superPower' && firstOf('superPower')) after.push(step('zatanna', 'bottom', pid))
  }
  if (isChar(st, pid, 'johnConstantineCharacter') && c.type !== 'starter' && !before.some(x => x.type !== 'starter')) {
    after.push(step('johnConstantineCharacter', 'seal', pid, { inst }))
  }
  for (const loc of activeLocations(st, pid)) {
    if (loc === inst) continue
    const id = baseId(loc)
    if (id === 'houseOfSecrets' && c.type === 'villain') { power(st, pid, 1); after.push(step('houseOfSecrets', 'surge', pid)) }
    if (id === 'treeOfWonder' && c.transformed && !before.some(x => x.transformed)) srcs.push(loc)
  }
  const bonus = t.power - p0

  t.playedIds.push(c.id)
  t.playedInsts.push(inst)
  if (!t.types.includes(c.type)) t.types.push(c.type)
  log(st, 'play', pid, inst, undefined, { bonus: bonus || undefined })

  st.queue.unshift(
    { k: 'cont', cont: step(c.id, 'play', pid, { inst }) },
    ...after.map(cont => ({ k: 'cont' as const, cont })),
    { k: 'after', pid, draws: srcs.length, srcs, logN: st.logCount, p0 },
  )
}

/** A Weakness is played only to return it: it needs two other cards in hand to discard. */
function canPlay(st: DcState, pid: string, inst: string): boolean {
  return baseId(inst) !== 'weaknessJld' || P(st, pid).hand.filter(c => c !== inst).length >= 2
}

/** The instances pid may avoid an Attack with: Defenses in hand, and Magical Shield in front of them (its Defense
 *  works only while in play, rulebook p. 13). */
function defenses(st: DcState, pid: string): string[] {
  const p = P(st, pid)
  return [...p.hand.filter(c => cardOf(c).defense && !cardOf(c).ongoing), ...p.locations.filter(c => baseId(c) === 'magicalShield')]
}

// ── Defending ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Each player who defended does what their Defense says; then the attack's own step runs for the players hit. */
function defended(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const all = answersOf(cont, answers)
  const by = cont.by
  const targets = dataList(cont, 'targets')
  const attackId = cont.data?.cardId as string
  const attackInst = cont.data?.inst as string | undefined
  const hits: string[] = []
  const follow: { pid: string; d: string }[] = []
  for (const f of targets) {
    const d = all[f]?.cards[0]
    if (!d) { hits.push(f); continue }
    log(st, 'defend', f, d, attackId)
    follow.push({ pid: f, d })
  }
  for (const f of hits) logHit(st, f, attackId)
  // the attack's step once every Defense has done its part; Defenses that ask something queue before it
  andThen(st, { card: attackId, step: cont.data?.step as string, by, data: { ...(cont.data ?? {}), hits, answers: {} } })
  // every Defense at once: those that ask something ask together, each player carrying on with their own step
  const asked: Record<string, DcCont> = {}
  const prompts: DcPending['prompts'] = {}
  for (const { pid: f, d } of [...follow].reverse()) {
    defend(st, f, d, by, attackInst)
    const q = st.pending
    if (q) { Object.assign(prompts, q.prompts); asked[f] = q.cont; delete st.pending }
  }
  if (Object.keys(asked).length) {
    st.promptCount += 1
    st.pending = { id: st.promptCount, prompts, answers: {}, cont: { card: '_attack', step: 'followed', by, data: { conts: asked } } }
  }
}

/** Each defender's own step, with their own answer. */
function followed(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const all = answersOf(cont, answers)
  const conts = cont.data?.conts as Record<string, DcCont>
  for (const f of Object.keys(conts).reverse()) {
    st.queue.unshift({ k: 'cont', cont: { ...conts[f], data: { ...(conts[f].data ?? {}), answers: { [f]: all[f] ?? { cards: [] } } } } })
  }
}

function defend(st: DcState, f: string, d: string, attacker: string, attackInst?: string) {
  const id = baseId(d)
  const p = P(st, f)
  const toDiscard = () => { if (remove(p.hand, d)) { p.discard.push(d); banner(st, f, d, 'discard') } }
  switch (id) {
    case 'incorporeal': return // revealed; it stays in hand
    case 'magicalShield': if (remove(p.locations, d)) p.deck.push(d); return
    case 'traci13': seal(st, f, d); drawLogged(st, f, 2, d); return
    case 'solomonGrundyJld': if (remove(p.hand, d)) p.deck.push(d); drawLogged(st, f, 1, d); return
    case 'sealingSpell': toDiscard(); drawLogged(st, f, 1, d); return
    case 'breastplateOfHoku': toDiscard(); drawLogged(st, f, 1, d); if (st.mainDeck[0]) seal(st, f, st.mainDeck[0]); return
    case 'enchantressDzamor':
      transform(st, f, d, 'juneMooneFreelancer', 'hand')
      // the attacker Seals the Attack card; not a Nemesis's (rulebook p. 13)
      if (attacker && attackInst && !cardOf(attackInst).superVillain) seal(st, attacker, attackInst)
      return
    case 'jasonBloodSoulBound':
      toDiscard()
      return ask(st, id, f, { [f]: { kind: 'option', min: 1, max: 1, cards: [], show: [d],
        options: [{ id: 'draw', label: 'Draw 2 cards' }, { id: 'transform', label: 'Transform into Etrigan' }],
        text: 'Jason Blood: draw 2 cards, or Transform: Seal him and gain Etrigan, Soul Bound into your discard pile.' } },
      step(id, 'defended', f, { d }))
    case 'khalidNassour':
    case 'chainsOfFate':
      toDiscard()
      drawLogged(st, f, id === 'chainsOfFate' ? 2 : 1, d)
      return ask(st, id, f, { [f]: { kind: 'choose', min: 0, max: 1, cards: [...p.hand, ...p.discard], verb: 'SEAL',
        text: `${nameOf(id)}: you may Seal a card in your hand or discard pile.` } }, step('_jld', 'seal', f))
    case 'misterE': {
      toDiscard()
      const top = topOf(st, f)
      if (!top) { drawLogged(st, f, 2, d); return }
      return ask(st, id, f, { [f]: { kind: 'option', min: 1, max: 1, cards: [], show: [top],
        options: [{ id: 'seal', label: `Seal ${nameOf(top)}` }, { id: 'return', label: 'Put it back' }],
        text: `Mister E: the top card of your deck is ${nameOf(top)}. Seal it or put it back; then draw 2 cards.` } },
      step(id, 'defended', f, { d, top }))
    }
    case 'raeppasid':
      toDiscard()
      return ask(st, id, f, { [f]: { kind: 'choose', min: 0, max: 1, cards: p.discard.filter(c => c !== d), verb: 'BOTTOM',
        text: 'Raeppasid: you may put another card from your discard pile on the bottom of your deck. Then draw a card.' } },
      step(id, 'defended', f, { d }))
    case 'swordOfNight':
      toDiscard()
      return ask(st, id, f, { [f]: { kind: 'choose', min: 1, max: 1, cards: [...p.discard, ...p.scorePile].filter(c => typeIs(c, 'location')), verb: 'TAKE',
        text: 'Sword of Night: put a Location from your discard or score pile into your hand. Then draw a card.' } },
      step(id, 'defended', f, { d }))
    default: toDiscard() // Defend and any plain "discard this card to avoid an Attack"
  }
}

/** The top card of pid's deck, shuffling the discard pile in if the deck is empty. */
export function topOf(st: DcState, pid: string): string | null {
  const p = P(st, pid)
  if (!p.deck.length && p.discard.length) {
    p.deck = shuffle(st, p.discard)
    p.discard = []
    log(st, 'shuffle', pid)
  }
  return p.deck[0] ?? null
}

function defendedStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const f = cont.by
  const d = cont.data?.d as string
  switch (cont.card) {
    case 'jasonBloodSoulBound':
      if (optionOf(cont, answers, f) === 'transform') return transform(st, f, d, 'etriganSoulBound', 'discard')
      return drawLogged(st, f, 2, d)
    case 'misterE': {
      const top = cont.data?.top as string
      if (optionOf(cont, answers, f) === 'seal' && P(st, f).deck[0] === top) seal(st, f, top)
      return drawLogged(st, f, 2, d)
    }
    case 'raeppasid':
      for (const c of picked(cont, answers, f)) moveOwn(st, f, c, 'bottom')
      return drawLogged(st, f, 1, d)
    case 'swordOfNight':
      for (const c of picked(cont, answers, f)) moveOwn(st, f, c, 'hand')
      return drawLogged(st, f, 1, d)
  }
}

// ── Abilities you use: characters, and Locations' "Once per turn" ───────────────────────────────────────────────

export interface DcAbility {
  /** what activateDcAbility takes: a character id, or a Location instance */
  key: string
  /** the character or Location it belongs to (an id or an instance) */
  source: string
  label: string
  /** a payment ability: any number of times a turn */
  paid?: true
  /** usable now */
  ready: boolean
}

const LOCATION_ABILITIES: Record<string, string> = {
  hallOfJusticeArchives: 'Draw the bottom card of your deck',
  houseOfMystery: 'Pay 3 Power: Seal the top card of the main deck',
  limboTown: 'Put the top 3 cards of your deck back in any order',
  nandaParbat: 'Look at the top card of your deck: draw it or Seal it',
  towerOfFate: 'Seal a Line-Up card cheaper than an Equipment you played',
}

/** The highest cost among cards of these types pid has played this turn. */
const playedMax = (st: DcState, ...types: DcCardType[]) =>
  Math.max(-1, ...turnOf(st).playedIds.map(id => dcCard(id)).filter(c => types.includes(c.type)).map(c => c.cost))
const lineUpUnder = (st: DcState, cost: number) => st.lineUp.filter(c => c && cardOf(c).cost < cost)
const playedType = (st: DcState, type: DcCardType) => turnOf(st).playedIds.some(id => dcCard(id).type === type)

/** What pid can use now, or could use this turn (with `ready` false), from their character and Locations. */
export function dcAbilities(st: DcState, pid: string): DcAbility[] {
  if (st.set !== 'jld' || !st.turn || st.turn.pid !== pid) return []
  const p = P(st, pid)
  const can = canAct(st, pid)
  const once = (key: string) => !mem(st, `once:${key}`)
  const out: DcAbility[] = []
  const has = (id: string) => isChar(st, pid, id)
  if (has('swampThingJld')) {
    out.push({ key: 'swampThingJld', source: 'swampThingJld', label: 'Discard a non-Weakness card: Surge', paid: true,
      ready: can && p.hand.some(c => baseId(c) !== 'weaknessJld') && st.mainDeck.length > 0 })
    out.push({ key: 'swampThingJld:draw', source: 'swampThingJld', label: 'Draw a card (2+ Locations)',
      ready: can && once('swampThingJld:draw') && activeLocations(st, pid).length >= 2 })
  }
  if (has('deadmanCharacter')) {
    out.push({ key: 'deadmanCharacter', source: 'deadmanCharacter', label: 'Discard a card with cost 1+: play the top card of a foe\'s deck', paid: true,
      ready: can && p.hand.some(c => cardOf(c).cost >= 1) && foesOf(st, pid).some(f => P(st, f).deck.length + P(st, f).discard.length > 0) })
  }
  if (has('ragman')) out.push({ key: 'ragman', source: 'ragman', label: 'Seal a Line-Up card cheaper than a Hero or Equipment you played',
    ready: can && once('ragman') && lineUpUnder(st, playedMax(st, 'hero', 'equipment')).length > 0 })
  if (has('wonderWomanCharacter')) out.push({ key: 'wonderWomanCharacter', source: 'wonderWomanCharacter', label: 'Seal a Line-Up card cheaper than a Villain or Super Power you played',
    ready: can && once('wonderWomanCharacter') && lineUpUnder(st, playedMax(st, 'villain', 'superPower')).length > 0 })
  if (has('madameXanaduCharacter')) out.push({ key: 'madameXanaduCharacter', source: 'madameXanaduCharacter', label: 'Reveal the top card of your deck',
    ready: can && once('madameXanaduCharacter') && p.deck.length + p.discard.length > 0 })
  if (has('doctorFateLordOfOrder')) out.push({ key: 'doctorFateLordOfOrder', source: 'doctorFateLordOfOrder', label: '+1 Power for each Equipment and Super Power you played',
    ready: can && once('doctorFateLordOfOrder') })
  for (const loc of activeLocations(st, pid)) {
    const id = baseId(loc)
    const label = LOCATION_ABILITIES[id]
    if (!label) continue
    const ready = can && once(loc) && (
      id === 'hallOfJusticeArchives' ? playedType(st, 'hero') && p.deck.length > 0
        : id === 'houseOfMystery' ? turnOf(st).power >= 3 && st.mainDeck.length > 0
          : id === 'limboTown' ? p.deck.length + p.discard.length > 1
            : id === 'nandaParbat' ? playedType(st, 'superPower') && p.deck.length + p.discard.length > 0
              : lineUpUnder(st, playedMax(st, 'equipment')).length > 0)
    out.push({ key: loc, source: loc, label, ready })
  }
  return out
}

/** Use an ability from dcAbilities. */
export function activateDcAbility(st: DcState, pid: string, key: string): DcState | null {
  const a = dcAbilities(st, pid).find(x => x.key === key)
  if (!a || !a.ready) return null
  const s: DcState = clone(st)
  if (!a.paid) bump(s, `once:${key}`)
  const p = P(s, pid)
  const id = key.includes('#') ? baseId(key) : key
  switch (id) {
    case 'swampThingJld':
      ask(s, 'swampThingJld', pid, { [pid]: { kind: 'choose', min: 1, max: 1, cards: p.hand.filter(c => baseId(c) !== 'weaknessJld'), verb: 'DISCARD',
        text: 'Swamp Thing: discard a card to Surge.' } }, step('swampThingJld', 'surge', pid))
      break
    case 'swampThingJld:draw': draw(s, pid, 1, 'swampThingJld'); break
    case 'deadmanCharacter':
      ask(s, 'deadmanCharacter', pid, { [pid]: { kind: 'choose', min: 1, max: 1, cards: p.hand.filter(c => cardOf(c).cost >= 1), verb: 'DISCARD',
        text: 'Deadman: discard a card with cost 1 or more to play the top card of a foe\'s deck.' } }, step('deadmanCharacter', 'paid', pid))
      break
    case 'ragman':
    case 'wonderWomanCharacter': {
      const max = id === 'ragman' ? playedMax(s, 'hero', 'equipment') : playedMax(s, 'villain', 'superPower')
      ask(s, id, pid, { [pid]: { kind: 'choose', min: 1, max: 1, cards: lineUpUnder(s, max), verb: 'SEAL',
        text: `${dcHero(id).name}: Seal a card from the Line-Up with cost less than ${max}.` } }, step('_jld', 'seal', pid))
      break
    }
    case 'madameXanaduCharacter': andThen(s, step('madameXanaduCharacter', 'reveal', pid)); break
    case 'doctorFateLordOfOrder':
      power(s, pid, turnOf(s).playedIds.filter(x => ['equipment', 'superPower'].includes(dcCard(x).type)).length)
      break
    case 'hallOfJusticeArchives': {
      const bottom = p.deck.pop()
      if (bottom) { p.hand.push(bottom); log(s, 'draw', pid, undefined, undefined, { count: 1, source: key }) }
      break
    }
    case 'houseOfMystery': spend(s, 3); seal(s, pid, s.mainDeck[0]); break
    case 'limboTown': andThen(s, step('limboTown', 'look', pid)); break
    case 'nandaParbat': andThen(s, step('nandaParbat', 'look', pid)); break
    case 'towerOfFate':
      ask(s, 'towerOfFate', pid, { [pid]: { kind: 'choose', min: 1, max: 1, cards: lineUpUnder(s, playedMax(s, 'equipment')), verb: 'SEAL',
        text: 'Tower of Fate: Seal a card from the Line-Up with cost less than an Equipment you played this turn.' } }, step('_jld', 'seal', pid))
      break
  }
  run(s)
  return s
}

// ── The end of a turn ───────────────────────────────────────────────────────────────────────────────────────────

/** Cards gained this turn that may go on top (or bottom) of the deck: Magical Portal's (any, top or bottom) and
 *  Detective Chimp's (one gained from the Line-Up, top). */
function placeChoices(st: DcState): { portal: string[]; chimp: string[] } {
  const t = turnOf(st)
  const p = P(st, t.pid)
  const inDiscard = t.gained.filter(c => p.discard.includes(c))
  return {
    portal: mem(st, 'portal') ? inDiscard : [],
    chimp: mem(st, 'chimp') ? inDiscard.filter(c => mem(st, `fromLineUp:${c}`)) : [],
  }
}

function endTurnStep(st: DcState): DcCont {
  return step('_turn', 'place', turnOf(st).pid)
}

function turnStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const t = turnOf(st)
  const pid = t.pid
  const p = P(st, pid)
  switch (cont.step) {
    case 'place': {
      const { portal, chimp } = placeChoices(st)
      if (portal.length) {
        return ask(st, 'magicalPortal', pid, { [pid]: { kind: 'choose', min: 0, max: portal.length, cards: portal, ordered: true, verb: 'TOP',
          text: 'Magical Portal: put any of the cards you gained this turn on top of your deck (the first you pick ends up on top). Next, the bottom.' } },
        step('_turn', 'portalTop', pid))
      }
      if (chimp.length) {
        return ask(st, 'detectiveChimpCharacter', pid, { [pid]: { kind: 'choose', min: 0, max: 1, cards: chimp, verb: 'TOP',
          text: 'Detective Chimp: you may put a card you gained from the Line-Up this turn on top of your deck.' } },
        step('_turn', 'chimpTop', pid))
      }
      return andThen(st, step('_turn', 'cleanUp', pid))
    }
    case 'portalTop': {
      const tops = picked(cont, answers, pid)
      for (const c of [...tops].reverse()) moveOwn(st, pid, c, 'top')
      const rest = placeChoices(st).portal.filter(c => !tops.includes(c))
      return ask(st, 'magicalPortal', pid, { [pid]: { kind: 'choose', min: 0, max: rest.length, cards: rest, verb: 'BOTTOM',
        text: 'Magical Portal: put any of the others on the bottom of your deck.' } }, step('_turn', 'portalBottom', pid))
    }
    case 'portalBottom':
      for (const c of picked(cont, answers, pid)) moveOwn(st, pid, c, 'bottom')
      return andThen(st, step('_turn', 'cleanUp', pid))
    case 'chimpTop':
      for (const c of picked(cont, answers, pid)) moveOwn(st, pid, c, 'top')
      return andThen(st, step('_turn', 'cleanUp', pid))
    case 'cleanUp': {
      // the hand to the discard pile; borrowed cards go back; played non-Ongoing cards to the discard pile
      p.discard.push(...p.hand)
      p.hand = []
      for (const b of t.borrowed) {
        if (b.control) {
          // a borrowed Location that was Sealed goes back where it was
          if (b.sealed && remove(p.scorePile, b.inst)) {
            if (b.owner) P(st, b.owner).locations.push(b.inst)
            else if (b.slot >= 0 && b.slot < st.lineUp.length && !st.lineUp[b.slot]) st.lineUp[b.slot] = b.inst
            else st.lineUp.push(b.inst)
          }
          continue
        }
        if (b.owner) P(st, b.owner).deck.unshift(b.inst)
        else if (b.slot >= 0 && b.slot < st.lineUp.length && !st.lineUp[b.slot]) st.lineUp[b.slot] = b.inst
        else st.lineUp.push(b.inst)
      }
      t.borrowed = []
      log(st, 'cleanup', pid)
      p.discard.push(...t.played)
      t.played = []
      drawRaw(st, pid, HAND_SIZE + mem(st, 'extraDraw'))
      if (!refill(st)) return endGame(st)
      if (!st.svFaceUp) {
        const top = st.superVillains[0]
        if (!top) return endGame(st)
        st.svFaceUp = true
        log(st, 'reveal', '', top)
        andThen(st, step('_turn', 'next', pid))
        // between turns, starting with the player who defeated the last one
        if (cardOf(top).firstAppearance) attack(st, '', baseId(top), everyoneFrom(st, pid), 'fa')
        return
      }
      return andThen(st, step('_turn', 'next', pid))
    }
  }
}

// ── Defeating a Nemesis ─────────────────────────────────────────────────────────────────────────────────────────

/** Into the score pile (a card with a Reward goes there, not the discard pile), then its Reward. */
function defeated(st: DcState, pid: string, sv: string) {
  P(st, pid).scorePile.push(sv)
  noteHow(P(st, pid), sv, 'defeated')
  noteGained(st, pid, sv)
  log(st, 'defeat', pid, sv, undefined, { from: 'superVillain' })
  if (cardOf(sv).reward) andThen(st, step(baseId(sv), 'reward', pid, { inst: sv }))
}

/** Etrigan, Soul Bound: Seal him to defeat the top Nemesis without paying. */
export function defeatFree(st: DcState, pid: string) {
  if (st.superVillains[0] && st.svFaceUp) defeatTop(st, pid)
}

// ── Steps the set itself runs ───────────────────────────────────────────────────────────────────────────────────

function jldStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const by = cont.by
  if (cont.card === '_setup' && cont.step === 'characters') {
    for (const id of st.seatOrder) {
      const p = P(st, id)
      const kept = optionOf(cont, answers, id) ?? p.dealt?.[0] ?? ''
      p.hero = kept
      delete p.dealt
      log(st, 'pick', id, undefined, kept)
    }
    return beginTurn(st, st.seatOrder[Math.floor(rand(st) * st.seatOrder.length)])
  }
  if (cont.card === '_attack' && cont.step === 'defended') return defended(st, cont, answers)
  if (cont.card === '_attack' && cont.step === 'followed') return followed(st, cont, answers)
  if (cont.card === '_turn') return turnStep(st, cont, answers)
  if (cont.step === 'defended') return defendedStep(st, cont, answers)
  if (cont.card === '_jld') {
    // shared continuations: Seal / destroy / Surge what was picked
    if (cont.step === 'seal') { for (const c of picked(cont, answers, by)) seal(st, by, c); return }
    if (cont.step === 'destroy') { for (const c of picked(cont, answers, by)) destroyCard(st, by, c); return }
    if (cont.step === 'surge') { if (optionOf(cont, answers, by) === 'surge') surge(st, by); return }
  }
  if (cont.step === 'banner') return bannerStep(st, cont)
  if (cont.step.startsWith('fa')) return firstAppearanceStep(st, cont, answers)
  if (cont.step.startsWith('reward')) return rewardStep(st, cont, answers)
  return cardStep(st, cont, answers)
}

/** A blue banner (or The Demons Three) going off: the card changed zone. */
function bannerStep(st: DcState, cont: DcCont) {
  const by = cont.by
  const inst = cont.data?.inst as string
  switch (cont.card) {
    case 'wordOfPower': return draw(st, by, 1, inst)
    case 'theDemonsThree': return power(st, by, 3)
    case 'tannarak': if (st.mainDeck[0]) gainTo(st, by, st.mainDeck[0], 'discard'); return
    case 'ancientTomes': return maySurge(st, by, 'ancientTomes', 'Ancient Tomes: you may Surge.')
    case 'manBatSerum':
      return ask(st, 'manBatSerum', by, { [by]: { kind: 'choose', min: 0, max: 1, cards: [...P(st, by).hand, ...P(st, by).discard], verb: 'DESTROY',
        text: 'Man-Bat Serum: you may destroy a card in your hand or discard pile.' } }, step('_jld', 'destroy', by))
    case 'fuseli': {
      const p = P(st, by)
      const cards = [...p.discard, ...p.scorePile]
      return ask(st, 'fuseli', by, { [by]: { kind: 'choose', min: 0, max: 1, cards, verb: 'GIVE',
        text: 'Fuseli: you may pass a card from your discard or score pile to a foe\'s discard pile.' } }, step('fuseli', 'pass', by))
    }
    case 'theHellblazer':
      // during your turn: gain it and play it
      if (!onTurn(st, by)) return
      if (!pull(st, inst)) return
      turnOf(st).played.push(inst)
      log(st, 'gain', by, inst)
      return void st.queue.unshift({ k: 'play', pid: by, inst, replay: true })
  }
}

// ── Scoring and the rest ────────────────────────────────────────────────────────────────────────────────────────

export const JLD_RULES: DcRules = {
  setup, play, step: jldStep, defenses, endTurn: endTurnStep, defeated, canPlay, gained,
  tieOnCards: true,
  peeks: new Set(['madameXanadu', 'sealingSpell', 'helmetOfFate', 'klarion', 'cloakOfCyra', 'nandaParbat', 'limboTown']),
}

/** The character ids a player was dealt or keeps, named: for the screens. */
export const characterName = (id: string) => (id ? dcHero(id).name : '')

/** Whether a card is a Transform card (it names what it becomes), for the screens' "✦ Transforms" tag. */
export const transforms = (id: string) => !!dcCard(id).transformsInto

/** Whether a Transform card's condition holds now, so the hand can show TRANSFORM READY (jldCards.ts decides). */
export { transformReady } from './jldCards'

/** The borrowed Locations a player has lent this turn (their seat is dashed). */
export const lentBy = (st: DcState, pid: string): DcBorrowed[] => (st.turn?.borrowed ?? []).filter(b => b.control && b.owner === pid)

/** For tests and the screens: the cards in play in front of pid that they own (their Ongoing cards). */
export const ongoingOf = (p: DcPlayer) => p.locations

export type { PromptIn, LogExtra }
export { staysInPlay }
