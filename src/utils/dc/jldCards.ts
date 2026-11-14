// DC Deck-Building Game, Justice League Dark: what every card does, step by step, keyed `card/step` as in base.ts;
// the Nemeses' First Appearances and Rewards; and the steps characters and Locations set off. The set's mechanics
// (Seal, Transform, Surge, control…) are in jld.ts. Card text: src/data/dcJldCards.ts; rulings: rulebook pp. 13–14.
import type { DcAnswer, DcCardType, DcCont, DcState } from '../../types/dc'
import { dcCard, dcHero } from '../../data/dcCards'
import {
  P, answersOf, ask, attack, baseId, cardOf, dataList, draw, drawLogged, foesOf, log, optionOf, picked, playBorrowed,
  rand, remove, show, shuffle, topCards, turnOf,
  spend,
} from './core'
import type { PromptIn } from './core'
import {
  baseVersionOf, bump, controlled, controlledOf, defeatFree, destroyCard, discard, gainTo, gainWeakness, mem, maySurge,
  moveOwn, nameOf, onTurn, power, pull, realType, revert, seal, sealedOf, step, surge, andThen, topOf, transform,
  transformSource, typeIs,
} from './jld'

type Answers = Record<string, DcAnswer> | undefined

// ── Asking ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** Ask `by` to pick cards, then carry on at `card/next`. */
function choose(st: DcState, card: string, by: string, cards: string[], min: number, max: number, verb: string, text: string,
  next: string, data?: Record<string, unknown>) {
  ask(st, card, by, { [by]: { kind: 'choose', min, max, cards, verb, text } }, step(card, next, by, data))
}
/** Ask `by` to pick cards and Seal them. */
const chooseSeal = (st: DcState, card: string, by: string, cards: string[], min: number, max: number, text: string) =>
  ask(st, card, by, { [by]: { kind: 'choose', min, max, cards, verb: 'SEAL', text } }, step('_jld', 'seal', by))
const chooseDestroy = (st: DcState, card: string, by: string, cards: string[], min: number, max: number, text: string) =>
  ask(st, card, by, { [by]: { kind: 'choose', min, max, cards, verb: 'DESTROY', text } }, step('_jld', 'destroy', by))
/** A yes-or-no question about a card. */
function yesNo(st: DcState, card: string, by: string, yes: string, no: string, text: string, next: string, data?: Record<string, unknown>, showCards?: string[]) {
  ask(st, card, by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], text, options: [{ id: 'yes', label: yes }, { id: 'no', label: no }],
    ...(showCards?.length ? { show: showCards } : {}) } }, step(card, next, by, data))
}
const yes = (cont: DcCont, answers: Answers) => optionOf(cont, answers, cont.by) === 'yes'

const hand = (st: DcState, pid: string) => P(st, pid).hand
const disc = (st: DcState, pid: string) => P(st, pid).discard
const pile = (st: DcState, pid: string) => P(st, pid).scorePile
const lineUp = (st: DcState, pred: (inst: string) => boolean = () => true) => st.lineUp.filter(c => c && pred(c))
const ofType = (...types: DcCardType[]) => (inst: string) => typeIs(inst, ...types)
const costAtLeast = (n: number) => (inst: string) => cardOf(inst).cost >= n
const costAtMost = (n: number) => (inst: string) => cardOf(inst).cost <= n

/** "Seal a [type] from the Line-Up. If you cannot, +2 Power." */
function sealFromLineUpOr(st: DcState, card: string, by: string, type: DcCardType, orPower: number) {
  const cands = lineUp(st, ofType(type))
  if (!cands.length) return power(st, by, orPower)
  chooseSeal(st, card, by, cands, 1, 1, `${nameOf(card)}: Seal a ${dcTypeWord(type)} from the Line-Up.`)
}
const dcTypeWord = (t: DcCardType) => ({ hero: 'Hero', villain: 'Villain', superPower: 'Super Power', equipment: 'Equipment', location: 'Location', starter: 'Starter', weakness: 'Weakness', none: 'card' })[t]

// ── Transforming ────────────────────────────────────────────────────────────────────────────────────────────────

interface Tf {
  /** the condition, checked when the card is played (meeting it later doesn't count) */
  can(st: DcState, by: string, inst: string): boolean
  /** a cost to pick first: cards and what's done to them */
  pay?(st: DcState, by: string, inst: string): { cards: string[]; act: 'discard' | 'seal' | 'destroy'; n: number; text: string }
  /** what it becomes (Mary Bromfield's depends on the card discarded) */
  into(paid: string[]): string
  dest?: 'discard'
  /** the "Otherwise" button; empty: the card has no Otherwise (Incantation, Sealed Defense) */
  otherwise: string
  else?(st: DcState, by: string, inst: string): void
}

const sealedCount = (st: DcState, by: string, type: DcCardType) => sealedOf(st, by, type).length
const distinctTypes = (cards: string[]) => new Set(cards.map(realType).filter(Boolean)).size

const TRANSFORM: Record<string, Tf> = {
  billyBatsonChosen: {
    can: (st, by) => hand(st, by).some(ofType('superPower')),
    pay: (st, by) => ({ cards: hand(st, by).filter(ofType('superPower')), act: 'discard', n: 1, text: 'Billy Batson: discard a Super Power to Transform.' }),
    into: () => 'shazamChampionOfMagic', otherwise: '+1 Power', else: (st, by) => power(st, by, 1),
  },
  drKirkLangstrom: {
    can: (st, by) => hand(st, by).some(ofType('equipment')),
    pay: (st, by) => ({ cards: hand(st, by).filter(ofType('equipment')), act: 'discard', n: 1, text: 'Dr. Kirk Langstrom: discard an Equipment to Transform.' }),
    into: () => 'manBatMutatedScientist', otherwise: 'Seal a card instead',
    else: (st, by) => chooseSeal(st, 'drKirkLangstrom', by, [...hand(st, by), ...disc(st, by)], 0, 1, 'Dr. Kirk Langstrom: you may Seal a card in your hand or discard pile.'),
  },
  maryBromfield: {
    can: (st, by) => hand(st, by).some(ofType('hero', 'villain')),
    pay: (st, by) => ({ cards: hand(st, by).filter(ofType('hero', 'villain')), act: 'discard', n: 1,
      text: 'Mary Bromfield: discard a Hero (Mary Marvel, New Champion) or a Villain (Mary Marvel, Corrupted).' }),
    into: paid => (paid[0] && typeIs(paid[0], 'villain') ? 'maryMarvelCorrupted' : 'maryMarvelNewChampion'),
    otherwise: '+2 Power', else: (st, by) => power(st, by, 2),
  },
  ragmanRedeemer: {
    can: (st, by) => sealedCount(st, by, 'villain') >= 5,
    into: () => 'ragmanSoulPowered', otherwise: 'Seal a Villain from the Line-Up',
    else: (st, by) => sealFromLineUpOr(st, 'ragmanRedeemer', by, 'villain', 2),
  },
  wonderWomanJld: {
    can: (st, by, inst) => {
      const zone = [...turnOf(st).played, ...disc(st, by)].filter(c => c !== inst)
      return zone.some(c => cardOf(c).attack) && zone.some(c => cardOf(c).defense)
    },
    into: () => 'witchmarkedWonderWoman', otherwise: '+3 Power', else: (st, by) => power(st, by, 3),
  },
  arionTheSorcerer: {
    can: (st, by) => controlledOf(st, by, 'superPower').length > 0 && controlledOf(st, by, 'equipment').length > 0,
    into: () => 'arionRisen', otherwise: '+3 Power', else: (st, by) => power(st, by, 3),
  },
  circeWitchOfAeaea: {
    can: (st, by) => sealedCount(st, by, 'superPower') >= 4,
    into: () => 'witchmarkedCirce', otherwise: 'Seal a Super Power from the Line-Up',
    else: (st, by) => sealFromLineUpOr(st, 'circeWitchOfAeaea', by, 'superPower', 2),
  },
  felixFaustPowerHungry: {
    can: (st, by) => sealedCount(st, by, 'equipment') >= 4,
    into: () => 'felixFaustUnbound', otherwise: 'Seal an Equipment from the Line-Up',
    else: (st, by) => sealFromLineUpOr(st, 'felixFaustPowerHungry', by, 'equipment', 2),
  },
  floronicManWoodrue: {
    can: (st, by) => controlledOf(st, by, 'location').length > 0,
    pay: (st, by) => ({ cards: controlledOf(st, by, 'location'), act: 'seal', n: 1, text: 'Floronic Man: Seal a Location you control to Transform.' }),
    into: () => 'newAvatarOfTheGreen', otherwise: '+3 Power', else: (st, by) => power(st, by, 3),
  },
  eightDimensionalMap: {
    can: (st, by) => hand(st, by).some(costAtLeast(5)),
    pay: (st, by) => ({ cards: hand(st, by).filter(costAtLeast(5)), act: 'discard', n: 1, text: 'Eight-Dimensional Map: discard a card with cost 5 or more to Transform.' }),
    into: () => 'theBooksOfMagic', otherwise: 'Draw a card', else: (st, by, inst) => draw(st, by, 1, inst),
  },
  heartOfDarkness: {
    can: (st, by) => sealedCount(st, by, 'hero') >= 5,
    into: () => 'eclipsoPossessor', otherwise: 'Seal a Hero from the Line-Up',
    else: (st, by) => sealFromLineUpOr(st, 'heartOfDarkness', by, 'hero', 2),
  },
  moonbladeNewMoon: {
    can: st => mem(st, 'destroyed') > 0,
    into: () => 'moonbladeFullMoon', otherwise: '+2 Power', else: (st, by) => power(st, by, 2),
  },
  scarabNecklace: {
    can: (st, by) => distinctTypes(controlled(st, by)) >= 5,
    into: () => 'blackAdamCorrupted', otherwise: 'Draw a card, then destroy',
    else: (st, by, inst) => {
      draw(st, by, 1, inst)
      andThen(st, step('scarabNecklace', 'destroy', by))
    },
  },
  vestmentsOfFate: {
    can: (st, by) => hand(st, by).some(ofType('hero')) && !P(st, by).hero2,
    pay: (st, by) => ({ cards: hand(st, by).filter(ofType('hero')), act: 'seal', n: 1, text: 'Vestments of Fate: Seal a Hero from your hand to Transform.' }),
    into: () => 'doctorFateLordOfOrder', otherwise: 'Draw 2 cards', else: (st, by, inst) => draw(st, by, 2, inst),
  },
  incantation: {
    can: (st, by) => pile(st, by).length >= 4 && st.kicks.length > 0,
    pay: (st, by) => ({ cards: [...pile(st, by)], act: 'destroy', n: 4, text: 'Incantation: destroy 4 of your Sealed cards to Transform.' }),
    into: () => 'mysticRitual', otherwise: '',
  },
  sealedDefense: {
    can: (st, by) => onTurn(st, by) && turnOf(st).power >= 3,
    into: () => 'defend', otherwise: '',
  },
}

/** Whether a Transform card in hand could Transform if played now: the hand shows TRANSFORM READY. */
export function transformReady(st: DcState, pid: string, inst: string): boolean {
  const tf = TRANSFORM[baseId(inst)]
  return !!tf && !!st.turn && st.turn.pid === pid && tf.can(st, pid, inst)
}

/** A Transform card played: if its condition holds, ask Transform or Otherwise; if not, the Otherwise text. */
function offerTransform(st: DcState, by: string, inst: string) {
  const id = baseId(inst)
  const tf = TRANSFORM[id]
  if (!tf.can(st, by, inst)) return tf.else?.(st, by, inst)
  const into = tf.into([])
  const src = transformSource(st, by, into)
  const where = src === 'character' ? '' : src ? '' : ' (none left: you\'d gain nothing)'
  const intoName = id === 'maryBromfield' ? 'Mary Marvel' : src === 'character' ? dcHero(into).name : dcCard(into).name
  ask(st, id, by, { [by]: {
    kind: 'option', min: 1, max: 1, cards: [], show: [inst],
    options: [{ id: 'transform', label: `Transform into ${intoName}${where}` }, { id: 'otherwise', label: tf.otherwise || 'Don\'t' }],
    text: `${cardOf(inst).name}: Transform, or not?`,
  } }, step(id, 'tf', by, { inst }))
}

function transformChosen(st: DcState, cont: DcCont, answers: Answers) {
  const by = cont.by
  const inst = cont.data?.inst as string
  const tf = TRANSFORM[cont.card]
  if (optionOf(cont, answers, by) !== 'transform') return tf.else?.(st, by, inst)
  if (cont.card === 'sealedDefense') { spend(st, 3); return transform(st, by, inst, 'defend') }
  const pay = tf.pay?.(st, by, inst)
  if (!pay) return transform(st, by, inst, tf.into([]), tf.dest)
  ask(st, cont.card, by, { [by]: { kind: 'choose', min: pay.n, max: pay.n, cards: pay.cards, text: pay.text,
    verb: pay.act === 'discard' ? 'DISCARD' : pay.act === 'seal' ? 'SEAL' : 'DESTROY' } }, step(cont.card, 'tfPaid', by, { inst, act: pay.act }))
}

function transformPaid(st: DcState, cont: DcCont, answers: Answers) {
  const by = cont.by
  const inst = cont.data?.inst as string
  const paid = picked(cont, answers, by)
  const act = cont.data?.act as string
  for (const c of paid) {
    if (act === 'discard') discard(st, by, c)
    else if (act === 'seal') seal(st, by, c)
    else destroyCard(st, by, c)
  }
  const tf = TRANSFORM[cont.card]
  transform(st, by, inst, tf.into(paid), tf.dest)
}

/** Revert: Transformed cards check their Revert when played. */
function checkRevert(st: DcState, by: string, inst: string) {
  const p = P(st, by)
  const none = (type: DcCardType) => !p.discard.some(ofType(type))
  switch (baseId(inst)) {
    case 'maryMarvelNewChampion': if (none('hero')) revert(st, by, inst); return
    case 'maryMarvelCorrupted': if (none('villain')) revert(st, by, inst); return
    case 'shazamChampionOfMagic': if (none('superPower')) revert(st, by, inst); return
    case 'manBatMutatedScientist': if (none('equipment')) revert(st, by, inst); return
    case 'darkRaven':
      if (controlledOf(st, by, 'hero').length >= 2) yesNo(st, 'darkRaven', by, 'Revert', 'Keep Dark Raven',
        'Dark Raven: you control 2 or more Heroes. Return Dark Raven to the Transformation Zone and gain Raven from your score pile?', 'revert', { inst })
      return
    case 'juneMooneFreelancer':
      if (turnOf(st).gained.length >= 3) yesNo(st, 'juneMooneFreelancer', by, 'Revert', 'Keep June Moone',
        'June Moone: you gained 3 or more cards this turn. Seal June Moone and gain Enchantress from your score pile?', 'revert', { inst })
  }
}

// ── Each card ───────────────────────────────────────────────────────────────────────────────────────────────────

const SIMPLE: Record<string, number> = {
  punchJld: 1, theHellblazer: 2, khalidNassour: 2, theDemonsThree: 2, fuseli: 1, misterE: 2, solomonGrundyJld: 2,
  tannarak: 2, wordOfPower: 2, ancientTomes: 1, manBatSerum: 2, swordOfNight: 2, vulnerabilityJld: 0,
  hallOfJusticeArchives: 0, houseOfMystery: 0, houseOfSecrets: 0, limboTown: 0, myrra: 0, nandaParbat: 0, oblivionBar: 0,
  towerOfFate: 0, treeOfWonder: 0,
}

/** The Power a card always gives, for the +N tag on a played card; undefined when it depends. */
export const jldPrintedPower = (id: string): number | undefined => (SIMPLE[id] || undefined) ?? (id === 'mysticRitual' ? 2 : undefined)

export function cardStep(st: DcState, cont: DcCont, answers: Answers) {
  const by = cont.by
  const inst = cont.data?.inst as string | undefined
  const p = by ? P(st, by) : undefined
  if (!p) return
  if (cont.step === 'play') {
    if (SIMPLE[cont.card] !== undefined) return power(st, by, SIMPLE[cont.card])
    if (cardOf(inst ?? `${cont.card}#0`).superVillain) return // a Nemesis played has no ability (rulebook p. 8)
  }
  if (cont.step === 'tf') return transformChosen(st, cont, answers)
  if (cont.step === 'tfPaid') return transformPaid(st, cont, answers)

  switch (`${cont.card}/${cont.step}`) {
    // ── Starters, the stacks ──
    case 'incantation/play': power(st, by, 1); return offerTransform(st, by, inst!)
    case 'sealedDefense/play': return offerTransform(st, by, inst!)
    case 'mysticRitual/play': power(st, by, 2); return maySurge(st, by, 'mysticRitual', 'Mystic Ritual: you may Surge.')
    case 'defend/play': return maySurge(st, by, 'defend', 'Defend: you may Surge.')
    case 'weaknessJld/play':
      // played only to return it: discard 2 other cards
      if (remove(turnOf(st).played, inst!)) p.hand.push(inst!)
      return choose(st, 'weaknessJld', by, p.hand.filter(c => c !== inst), 2, 2, 'DISCARD',
        'Weakness: discard 2 other cards to return it to its stack.', 'return', { inst })
    case 'weaknessJld/return': {
      for (const c of picked(cont, answers, by)) discard(st, by, c)
      if (remove(p.hand, inst!)) { st.weaknesses.push(inst!); log(st, 'return', by, inst) }
      return
    }

    // ── Transform cards ──
    case 'billyBatsonChosen/play': case 'drKirkLangstrom/play': case 'maryBromfield/play': case 'ragmanRedeemer/play':
    case 'wonderWomanJld/play': case 'arionTheSorcerer/play': case 'circeWitchOfAeaea/play': case 'felixFaustPowerHungry/play':
    case 'floronicManWoodrue/play': case 'eightDimensionalMap/play': case 'heartOfDarkness/play': case 'moonbladeNewMoon/play':
    case 'scarabNecklace/play': case 'vestmentsOfFate/play':
      return offerTransform(st, by, inst!)
    case 'scarabNecklace/destroy':
      return chooseDestroy(st, 'scarabNecklace', by, [...p.hand, ...p.discard, ...p.scorePile], 0, 1, 'Scarab Necklace: you may destroy a card in your hand, discard pile or score pile.')
    case 'ravenRachel/play':
      power(st, by, 1)
      return choose(st, 'ravenRachel', by, [...p.hand], 1, 1, 'DESTROY', 'Raven: destroy a card in your hand. If it costs 1 or more, she Transforms into Dark Raven.', 'destroyed', { inst })
    case 'ravenRachel/destroyed': {
      const c = picked(cont, answers, by)[0]
      if (!c) return
      destroyCard(st, by, c)
      if (cardOf(c).cost >= 1) transform(st, by, inst!, 'darkRaven', 'discard')
      return
    }

    // ── Heroes ──
    case 'blackAlice/play': return power(st, by, sealedOf(st, by, 'superPower').length ? 3 : 1)
    case 'deadman/play': return attack(st, by, 'deadman', foesOf(st, by), 'hit', { inst })
    case 'deadman/hit': {
      const shown: string[] = []
      for (const f of dataList(cont, 'hits')) {
        const top = topOf(st, f)
        if (!top) continue
        show(st, f, top, 'deadman')
        if (!typeIs(top, 'location')) shown.push(top)
      }
      return choose(st, 'deadman', by, shown, 0, 1, 'PLAY', 'Deadman: you may play one of the revealed cards (it goes back). If you don\'t play one with cost 1 or more, draw a card.', 'played')
    }
    case 'deadman/played': {
      const c = picked(cont, answers, by)[0]
      andThen(st, step('deadman', 'draw', by, { c: c ?? '' }))
      if (c) playBorrowed(st, by, c)
      return
    }
    case 'deadman/draw': { const c = cont.data?.c as string; if (!c || cardOf(c).cost < 1) draw(st, by, 1, 'deadman#0'); return }
    case 'detectiveChimp/play': {
      power(st, by, 2)
      if (!controlledOf(st, by, 'equipment').length || !st.mainDeck[0]) return
      const top = st.mainDeck[0]
      log(st, 'show', by, top, undefined, { source: inst, note: 'The top of the main deck' })
      return ask(st, 'detectiveChimp', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [top],
        options: [{ id: 'gain', label: `Gain ${nameOf(top)}` }, { id: 'seal', label: `Seal ${nameOf(top)}` }],
        text: `Detective Chimp: the top of the main deck is ${nameOf(top)}. Gain it or Seal it.` } }, step('detectiveChimp', 'chosen', by, { top }))
    }
    case 'detectiveChimp/chosen': {
      const top = cont.data?.top as string
      if (st.mainDeck[0] !== top) return
      return void (optionOf(cont, answers, by) === 'seal' ? seal(st, by, top) : gainTo(st, by, top))
    }
    case 'doctorMist/play': power(st, by, 3); return attack(st, by, 'doctorMist', foesOf(st, by), 'hit', { inst })
    case 'doctorMist/hit': {
      const prompts: Record<string, PromptIn> = {}
      for (const f of dataList(cont, 'hits')) prompts[f] = { kind: 'choose', min: 1, max: 1, verb: 'BOTTOM',
        cards: [...P(st, f).discard, ...P(st, f).scorePile].filter(c => cardOf(c).cost === 0),
        text: 'Doctor Mist: put a card with cost 0 from your discard or score pile on the bottom of your deck.' }
      return ask(st, 'doctorMist', by, prompts, step('doctorMist', 'bottom', by))
    }
    case 'doctorMist/bottom':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) moveOwn(st, f, c, 'bottom')
      return
    case 'jasonBloodSoulBound/play': return power(st, by, 3)
    case 'kentNelson/play':
      return choose(st, 'kentNelson', by, lineUp(st, costAtMost(5)), 1, 1, 'PLAY', 'Kent Nelson: play a card with cost 5 or less from the Line-Up. Then Seal it.', 'chosen')
    case 'kentNelson/chosen': {
      const c = picked(cont, answers, by)[0]
      if (!c) return
      const slot = st.lineUp.indexOf(c)
      if (slot < 0) return
      st.lineUp[slot] = ''
      turnOf(st).borrowed.push({ inst: c, slot })
      andThen(st, step('kentNelson', 'seal', by, { c }))
      return playBorrowed(st, by, c)
    }
    case 'kentNelson/seal': {
      const c = cont.data?.c as string
      if (!pile(st, by).includes(c)) seal(st, by, c)
      return
    }
    case 'madameXanadu/play': {
      power(st, by, 2)
      const top = topOf(st, by)
      if (!top) return
      return ask(st, 'madameXanadu', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [top],
        options: [{ id: 'top', label: 'Leave it on top' }, { id: 'bottom', label: 'Put it on the bottom' }, { id: 'discard', label: 'Discard it' }],
        text: `Madame Xanadu: the top card of your deck is ${nameOf(top)}.` } }, step('madameXanadu', 'chosen', by, { top }))
    }
    case 'madameXanadu/chosen': {
      const top = cont.data?.top as string
      if (p.deck[0] !== top) return
      const o = optionOf(cont, answers, by)
      if (o === 'bottom') { p.deck.shift(); p.deck.push(top) } else if (o === 'discard') discard(st, by, top, 'deck')
      return
    }
    case 'nightmareNurse/play':
      power(st, by, 1)
      return chooseDestroy(st, 'nightmareNurse', by, [...p.discard, ...p.scorePile], 0, 1, 'Nightmare Nurse: you may destroy a card in your discard or score pile.')
    case 'shadeTheChangingMan/play':
      power(st, by, 2)
      if (controlled(st, by).some(c => cardOf(c).transformed)) draw(st, by, 1, inst)
      return
    case 'traci13/play': return draw(st, by, 1, inst)
    case 'zachZatara/play':
      power(st, by, 1)
      return choose(st, 'zachZatara', by, [...p.discard], 0, 1, 'BOTTOM', 'Zach Zatara: you may put a card from your discard pile on the bottom of your deck.', 'bottom')
    case 'zachZatara/bottom': case 'zatanna/bottom2':
      for (const c of picked(cont, answers, by)) moveOwn(st, by, c, 'bottom')
      return
    case 'zatannaZataraJld/play': {
      power(st, by, 2)
      const bottom = p.deck.pop()
      if (!bottom) return
      if (typeIs(bottom, 'location') || cardOf(bottom).ongoing) p.locations.push(bottom)
      else turnOf(st).played.push(bottom)
      andThen(st, step('zatannaZataraJld', 'again', by, { c: bottom }))
      return void st.queue.unshift({ k: 'play', pid: by, inst: bottom, replay: true })
    }
    case 'zatannaZataraJld/again': {
      // only if it's still in play (rulebook p. 14)
      const c = cont.data?.c as string
      if (controlled(st, by).includes(c)) playBorrowed(st, by, c)
      return
    }

    // ── Villains ──
    case 'ember/play': power(st, by, 2); return yesNo(st, 'ember', by, 'Seal Ember', 'Don\'t', 'Ember: you may Seal this card. If you do, destroy any number of cards in the Line-Up, then refill it.', 'sealed', { inst })
    case 'ember/sealed':
      if (!yes(cont, answers) || !seal(st, by, inst!)) return
      return choose(st, 'ember', by, lineUp(st), 0, 99, 'DESTROY', 'Ember: destroy any number of cards in the Line-Up. Then it\'s refilled.', 'destroy')
    case 'ember/destroy': {
      for (const c of picked(cont, answers, by)) destroyCard(st, by, c)
      // "Then, refill the Line-Up": the gaps are filled from the main deck (to five, as at the end of a turn)
      const gaps: number[] = []
      for (let i = 0; i < st.lineUp.length; i++) if (!st.lineUp[i] && st.mainDeck.length) { st.lineUp[i] = st.mainDeck.shift() as string; gaps.push(i) }
      if (gaps.length) log(st, 'refill', '', undefined, undefined, { slots: gaps })
      return
    }
    case 'jinx/play':
      draw(st, by, 1, inst)
      if (!controlledOf(st, by, 'location').length) return
      power(st, by, 2)
      return chooseDestroy(st, 'jinx', by, [...p.discard, ...p.scorePile], 0, 1, 'Jinx: you may destroy a card in your discard or score pile.')
    case 'klarion/play': {
      power(st, by, 3)
      const top3 = topCards(st, by, 3)
      if (!top3.length) return
      for (const c of top3) show(st, by, c, 'klarion')
      return choose(st, 'klarion', by, top3.filter(costAtMost(3)), 0, 1, 'DRAW', 'Klarion: the top 3 cards of your deck. Draw one with cost 3 or less; the rest go back in the order you choose.', 'drawn', { top3 })
    }
    case 'klarion/drawn': {
      const c = picked(cont, answers, by)[0]
      if (c && remove(p.deck, c)) { p.hand.push(c); log(st, 'draw', by, undefined, undefined, { count: 1, source: 'klarion#0' }) }
      const rest = dataList(cont, 'top3').filter(x => x !== c && p.deck.includes(x))
      if (rest.length < 2) return
      return ask(st, 'klarion', by, { [by]: { kind: 'choose', min: rest.length, max: rest.length, cards: rest, ordered: true, verb: 'TOP',
        text: 'Klarion: put these back on your deck. The first you pick ends up on top.' } }, step('_jld', 'order', by, { cards: rest }))
    }
    case 'nergal/play': power(st, by, 3); return attack(st, by, 'nergal', foesOf(st, by), 'hit', { inst })
    case 'nergal/hit':
      for (const f of dataList(cont, 'hits')) {
        const top = topOf(st, f)
        if (!top) continue
        const n = Math.max(0, cardOf(top).vp ?? 0)
        show(st, f, top, 'nergal', n ? `${n} VP: gains ${n} Weakness${n > 1 ? 'es' : ''}` : 'No VP: no Weakness')
        for (let i = 0; i < n; i++) gainWeakness(st, f)
      }
      return
    case 'nickNecro/play': return power(st, by, sealedOf(st, by, 'equipment').length ? 3 : 1)
    case 'papaMidnite/play':
      power(st, by, 2)
      return choose(st, 'papaMidnite', by, [...p.hand, ...p.discard], 0, 1, 'SEAL', 'Papa Midnite: you may Seal a card in your hand or discard pile. If it costs 1 or more, draw a card.', 'sealed')
    case 'papaMidnite/sealed': {
      const c = picked(cont, answers, by)[0]
      if (c && seal(st, by, c) && cardOf(c).cost >= 1) draw(st, by, 1, 'papaMidnite#0')
      return
    }
    case 'teekl/play':
      return choose(st, 'teekl', by, [...p.discard], 0, 1, 'TOP', 'Teekl: you may put a card from your discard pile on top of your deck. If you don\'t, +2 Power.', 'top')
    case 'teekl/top': {
      const c = picked(cont, answers, by)[0]
      if (c) moveOwn(st, by, c, 'top'); else power(st, by, 2)
      return
    }
    case 'witchmarkedBlackOrchid/play': {
      power(st, by, 2)
      const foes = foesOf(st, by)
      return ask(st, 'witchmarkedBlackOrchid', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [],
        options: foes.map(f => ({ id: f, label: P(st, f).name })),
        text: 'Witchmarked Black Orchid: attack which foe? They put an Ongoing card they control into their discard pile.' } },
      step('witchmarkedBlackOrchid', 'target', by, { inst }))
    }
    case 'witchmarkedBlackOrchid/target': {
      const f = optionOf(cont, answers, by)
      if (f) attack(st, by, 'witchmarkedBlackOrchid', [f], 'hit', { inst })
      return
    }
    case 'witchmarkedBlackOrchid/hit': {
      const prompts: Record<string, PromptIn> = {}
      for (const f of dataList(cont, 'hits')) prompts[f] = { kind: 'choose', min: 1, max: 1, cards: [...P(st, f).locations], verb: 'DISCARD',
        text: 'Witchmarked Black Orchid: put an Ongoing card you control into your discard pile.' }
      return ask(st, 'witchmarkedBlackOrchid', by, prompts, step('witchmarkedBlackOrchid', 'off', by))
    }
    case 'witchmarkedBlackOrchid/off':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) if (remove(P(st, f).locations, c)) { P(st, f).discard.push(c); log(st, 'discard', f, c, undefined, { from: 'locations' }) }
      return
    case 'witchmarkedManitouDawn/play':
      power(st, by, 2)
      return yesNo(st, 'witchmarkedManitouDawn', by, 'Seal it', 'Don\'t', 'Witchmarked Manitou Dawn: you may Seal this card. If you do, each foe gains a Weakness.', 'sealed', { inst })
    case 'witchmarkedManitouDawn/sealed':
      if (yes(cont, answers) && seal(st, by, inst!)) for (const f of foesOf(st, by)) gainWeakness(st, f)
      return
    case 'witchmarkedWitchfire/play':
      power(st, by, 1)
      return yesNo(st, 'witchmarkedWitchfire', by, 'Seal it', 'Don\'t', 'Witchmarked Witchfire: you may Seal this card. If you do, destroy a card in your hand or score pile.', 'sealed', { inst })
    case 'witchmarkedWitchfire/sealed':
      if (!yes(cont, answers) || !seal(st, by, inst!)) return
      return chooseDestroy(st, 'witchmarkedWitchfire', by, [...p.hand, ...p.scorePile], 1, 1, 'Witchmarked Witchfire: destroy a card in your hand or score pile.')

    // ── Super Powers ──
    case 'ankhPortal/play': power(st, by, 2); if (sealedOf(st, by, 'hero').length) draw(st, by, 1, inst); return
    case 'chainsOfFate/play':
      power(st, by, 2)
      return chooseSeal(st, 'chainsOfFate', by, [...p.hand, ...p.discard], 0, 1, 'Chains of Fate: you may Seal a card in your hand or discard pile.')
    case 'channelTheGreen/play': return power(st, by, 2 + controlledOf(st, by, 'location').length)
    case 'eldritchMagic/play':
      power(st, by, 2)
      return choose(st, 'eldritchMagic', by, p.discard.filter(c => cardOf(c).transformsInto || cardOf(c).revertsTo), 0, 1, 'TOP',
        'Eldritch Magic: you may put a Transform or Revert card from your discard pile on top of your deck.', 'top')
    case 'eldritchMagic/top': case 'witchmarkedWonderWoman/top':
      for (const c of [...picked(cont, answers, by)].reverse()) moveOwn(st, by, c, 'top')
      return
    case 'incorporeal/play':
      return choose(st, 'incorporeal', by, lineUp(st, ofType('hero', 'villain')), 1, 1, 'PLAY', 'Incorporeal: play a Hero or Villain from the Line-Up. It goes back at the end of the turn.', 'chosen')
    case 'incorporeal/chosen': {
      const c = picked(cont, answers, by)[0]
      if (!c) return
      const slot = st.lineUp.indexOf(c)
      if (slot < 0) return
      st.lineUp[slot] = ''
      turnOf(st).borrowed.push({ inst: c, slot, returns: true })
      return playBorrowed(st, by, c)
    }
    case 'leatherWings/play': return power(st, by, controlled(st, by).some(c => cardOf(c).transformed) ? 3 : 1)
    case 'magicalPortal/play': power(st, by, 1); return bump(st, 'portal')
    case 'magicalShield/play':
      return chooseSeal(st, 'magicalShield', by, [...p.hand], 0, 1, 'Magical Shield: you may Seal a card in your hand.')
    case 'noitanivid/play':
      draw(st, by, 2, inst)
      return choose(st, 'noitanivid', by, [...p.hand], 1, 1, 'BOTTOM', 'Noitanivid: put a card from your hand on the bottom of your deck.', 'bottom')
    case 'noitanivid/bottom': for (const c of picked(cont, answers, by)) moveOwn(st, by, c, 'bottom'); return
    case 'polymorph/play': power(st, by, 3); return attack(st, by, 'polymorph', foesOf(st, by), 'hit', { inst })
    case 'polymorph/hit': {
      const prompts: Record<string, PromptIn> = {}
      for (const f of dataList(cont, 'hits')) prompts[f] = { kind: 'choose', min: 1, max: 1, cards: P(st, f).hand.filter(costAtLeast(4)), verb: 'DISCARD',
        text: 'Polymorph: discard a card with cost 4 or more. If you do, put a card with cost 0 from your discard pile into your hand.' }
      return ask(st, 'polymorph', by, prompts, step('polymorph', 'discarded', by))
    }
    case 'polymorph/discarded': {
      const prompts: Record<string, PromptIn> = {}
      for (const [f, a] of Object.entries(answersOf(cont, answers))) {
        if (!a.cards.length) continue
        for (const c of a.cards) discard(st, f, c)
        prompts[f] = { kind: 'choose', min: 1, max: 1, cards: P(st, f).discard.filter(c => cardOf(c).cost === 0), verb: 'TAKE',
          text: 'Polymorph: put a card with cost 0 from your discard pile into your hand.' }
      }
      return ask(st, 'polymorph', by, prompts, step('polymorph', 'take', by))
    }
    case 'polymorph/take':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) moveOwn(st, f, c, 'hand')
      return
    case 'possession/play': return attack(st, by, 'possession', foesOf(st, by), 'hit', { inst })
    case 'possession/hit': {
      const prompts: Record<string, PromptIn> = {}
      for (const f of dataList(cont, 'hits')) prompts[f] = { kind: 'choose', min: 1, max: 1, verb: 'REVEAL',
        cards: P(st, f).hand.filter(c => cardOf(c).cost >= 1 && !cardOf(c).ongoing && !typeIs(c, 'location')),
        text: 'Possession: reveal a card with cost 1 or more (not an Ongoing card) from your hand.' }
      return ask(st, 'possession', by, prompts, step('possession', 'revealed', by))
    }
    case 'possession/revealed': {
      const shown = Object.entries(answersOf(cont, answers)).flatMap(([f, a]) => a.cards.map(c => (show(st, f, c, 'possession', 'Revealed'), c)))
      return choose(st, 'possession', by, shown, 0, 1, 'PLAY', 'Possession: you may play one of the revealed cards. It goes back to its owner.', 'play2')
    }
    case 'possession/play2': {
      const c = picked(cont, answers, by)[0]
      if (c) playBorrowed(st, by, c)
      return
    }
    case 'raeppasid/play': draw(st, by, 1, inst); return maySurge(st, by, 'raeppasid', 'Raeppasid: you may Surge.')
    case 'ripAsunder/play': power(st, by, 3); return attack(st, by, 'ripAsunder', foesOf(st, by), 'hit', { inst })
    case 'ripAsunder/hit': {
      const prompts: Record<string, PromptIn> = {}
      for (const f of dataList(cont, 'hits')) prompts[f] = { kind: 'choose', min: 1, max: 1, verb: 'REVERT',
        cards: P(st, f).discard.filter(c => cardOf(c).transformed),
        text: 'Rip Asunder: Revert a Transformed card in your discard pile (Seal it, and its other side comes out of your score pile).' }
      return ask(st, 'ripAsunder', by, prompts, step('ripAsunder', 'revert', by))
    }
    case 'ripAsunder/revert':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) revert(st, f, c)
      return
    case 'sealingSpell/play': {
      const top = topOf(st, by)
      if (!top) return
      return ask(st, 'sealingSpell', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [top],
        options: [{ id: 'seal', label: `Seal ${nameOf(top)}` }, { id: 'return', label: 'Put it back' }],
        text: `Sealing Spell: the top card of your deck is ${nameOf(top)}. Seal it or put it back.` } }, step('sealingSpell', 'chosen', by, { top }))
    }
    case 'sealingSpell/chosen': case 'nandaParbat/chosen': {
      const top = cont.data?.top as string
      if (p.deck[0] !== top) return
      const o = optionOf(cont, answers, by)
      if (o === 'seal') seal(st, by, top)
      else if (o === 'draw') { p.deck.shift(); p.hand.push(top); log(st, 'draw', by, undefined, undefined, { count: 1, source: 'nandaParbat#0' }) }
      return
    }
    case 'sigilOfFate/play': return power(st, by, 1 + distinctTypes(p.scorePile))
    case 'soulSiphon/play':
      surge(st, by)
      return chooseSeal(st, 'soulSiphon', by, lineUp(st), 0, 1, 'Soul Siphon: you may Seal a card from the Line-Up.')
    case 'witchmarkOfHecate/play':
      power(st, by, 2)
      return yesNo(st, 'witchmarkOfHecate', by, 'Seal it', 'Don\'t', 'Witchmark of Hecate: you may Seal this card. If you do, put a card from your discard pile into your hand.', 'sealed', { inst })
    case 'witchmarkOfHecate/sealed':
      if (!yes(cont, answers) || !seal(st, by, inst!)) return
      return choose(st, 'witchmarkOfHecate', by, [...p.discard], 1, 1, 'TAKE', 'Witchmark of Hecate: put a card from your discard pile into your hand.', 'take')
    case 'witchmarkOfHecate/take': case 'skeletonKey/take': case 'felixFaustUnbound/take': case 'witchmarkedCirce/take':
    case 'bootsOfDelphi/take2':
      for (const c of picked(cont, answers, by)) moveOwn(st, by, c, 'hand')
      return

    // ── Equipment ──
    case 'aceOfWinchesters/play':
      power(st, by, 1)
      return choose(st, 'aceOfWinchesters', by, lineUp(st), 0, 1, 'DESTROY', 'Ace of Winchesters: you may destroy a card in the Line-Up. If it costs 5 or more, draw a card.', 'destroy')
    case 'aceOfWinchesters/destroy': {
      const c = picked(cont, answers, by)[0]
      if (c && destroyCard(st, by, c) && cardOf(c).cost >= 5) draw(st, by, 1, 'aceOfWinchesters#0')
      return
    }
    case 'bootsOfDelphi/play':
      return choose(st, 'bootsOfDelphi', by, [...lineUp(st, ofType('location')), ...p.scorePile.filter(ofType('location'))], 0, 1, 'TAKE',
        'Boots of Delphi: you may gain a Location from the Line-Up or your score pile into your hand. If you don\'t, +2 Power.', 'take')
    case 'bootsOfDelphi/take': {
      const c = picked(cont, answers, by)[0]
      if (!c) return power(st, by, 2)
      if (p.scorePile.includes(c)) moveOwn(st, by, c, 'hand'); else gainTo(st, by, c, 'hand')
      return
    }
    case 'breastplateOfHoku/play':
      for (const c of st.mainDeck.slice(0, 2)) seal(st, by, c)
      return
    case 'cloakOfCyra/play': {
      const top = topOf(st, by)
      if (!top) return
      const cost = cardOf(top).cost
      show(st, by, top, 'cloakOfCyra', cost <= 3 ? 'Cost 3 or less: drawn' : `+${cost} Power`)
      if (cost <= 3) { p.deck.shift(); p.hand.push(top); log(st, 'draw', by, undefined, undefined, { count: 1, source: inst }) } else power(st, by, cost)
      return
    }
    case 'dreamstone/play': power(st, by, 2); return attack(st, by, 'dreamstone', foesOf(st, by), 'hit', { inst })
    case 'dreamstone/hit': for (const f of dataList(cont, 'hits')) gainWeakness(st, f); return
    case 'gauntletsOfMyrath/play': power(st, by, 2); if (p.scorePile.length >= 5) draw(st, by, 1, inst); return
    case 'helmetOfFate/play': {
      const top3 = topCards(st, by, 3)
      if (!top3.length) return
      return choose(st, 'helmetOfFate', by, top3, 1, 1, 'DRAW', 'Helmet of Fate: the top 3 cards of your deck. Draw one, Seal one, and put one on the top or bottom.', 'drawn', { top3 })
    }
    case 'helmetOfFate/drawn': {
      const c = picked(cont, answers, by)[0]
      if (c && remove(p.deck, c)) { p.hand.push(c); log(st, 'draw', by, undefined, undefined, { count: 1, source: 'helmetOfFate#0' }) }
      const rest = dataList(cont, 'top3').filter(x => p.deck.includes(x))
      if (!rest.length) return
      return choose(st, 'helmetOfFate', by, rest, 1, 1, 'SEAL', 'Helmet of Fate: Seal one.', 'sealed', { rest })
    }
    case 'helmetOfFate/sealed': {
      const c = picked(cont, answers, by)[0]
      if (c) seal(st, by, c)
      const last = dataList(cont, 'rest').find(x => x !== c && p.deck.includes(x))
      if (!last) return
      return ask(st, 'helmetOfFate', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [last],
        options: [{ id: 'top', label: 'On top' }, { id: 'bottom', label: 'On the bottom' }],
        text: `Helmet of Fate: put ${nameOf(last)} on the top or the bottom of your deck.` } }, step('helmetOfFate', 'last', by, { last }))
    }
    case 'helmetOfFate/last': {
      const last = cont.data?.last as string
      if (remove(p.deck, last)) { if (optionOf(cont, answers, by) === 'bottom') p.deck.push(last); else p.deck.unshift(last) }
      return
    }
    case 'houdiniKey/play': {
      power(st, by, 1)
      const cands = [...lineUp(st, ofType('location')), ...foesOf(st, by).flatMap(f => P(st, f).locations.filter(ofType('location')))]
        .filter(c => !turnOf(st).borrowed.some(b => b.inst === c))
      return choose(st, 'houdiniKey', by, cands, 1, 1, 'TAKE', 'Houdini Key: take control of a Location in the Line-Up or in front of a foe until the end of your turn.', 'control')
    }
    case 'houdiniKey/control': for (const c of picked(cont, answers, by)) takeControl(st, by, c); return
    case 'skeletonKey/play':
      power(st, by, 2)
      return yesNo(st, 'skeletonKey', by, 'Seal it', 'Don\'t', 'Skeleton Key: you may Seal this card. If you do, put a Transform card from your discard pile into your hand.', 'sealed', { inst })
    case 'skeletonKey/sealed':
      if (!yes(cont, answers) || !seal(st, by, inst!)) return
      return choose(st, 'skeletonKey', by, p.discard.filter(c => cardOf(c).transformsInto), 1, 1, 'TAKE', 'Skeleton Key: put a Transform card from your discard pile into your hand.', 'take')
    case 'staffOfMerlin/play':
      power(st, by, 2)
      return choose(st, 'staffOfMerlin', by, p.scorePile.filter(c => !cardOf(c).transformsInto && !cardOf(c).superVillain), 0, 1, 'PLAY',
        'Staff of Merlin: play a non-Transform card from your score pile. If you do, it\'s destroyed afterwards.', 'play2')
    case 'staffOfMerlin/play2': {
      const c = picked(cont, answers, by)[0]
      if (!c || !pull(st, c)) return
      turnOf(st).played.push(c)
      andThen(st, step('staffOfMerlin', 'destroy', by, { c }))
      return void st.queue.unshift({ k: 'play', pid: by, inst: c, replay: true })
    }
    case 'staffOfMerlin/destroy': { const c = cont.data?.c as string; if (controlled(st, by).includes(c)) destroyCard(st, by, c); return }
    case 'suitOfSouls/play': power(st, by, 2); if (sealedOf(st, by, 'villain').length) draw(st, by, 1, inst); return

    // ── Transformed cards ──
    case 'maryMarvelNewChampion/play': case 'maryMarvelCorrupted/play': power(st, by, 4); return checkRevert(st, by, inst!)
    case 'shazamChampionOfMagic/play': power(st, by, 3); return checkRevert(st, by, inst!)
    case 'ragmanSoulPowered/play': return power(st, by, sealedOf(st, by, 'villain').length)
    case 'eclipsoPossessor/play': return power(st, by, sealedOf(st, by, 'hero').length)
    case 'witchmarkedWonderWoman/play':
      power(st, by, 4)
      return choose(st, 'witchmarkedWonderWoman', by, p.discard.filter(c => cardOf(c).attack || cardOf(c).defense), 0, 2, 'TOP',
        'Witchmarked Wonder Woman: you may put a Defense and/or an Attack card from your discard pile on top of your deck.', 'top')
    case 'arionRisen/play':
      power(st, by, 2)
      return yesNo(st, 'arionRisen', by, 'Yes', 'No', 'Arion, Risen: put your deck into your discard pile, then a card from your discard pile into your hand?', 'chosen')
    case 'arionRisen/chosen':
      if (!yes(cont, answers)) return
      p.discard.push(...p.deck)
      p.deck = []
      return choose(st, 'arionRisen', by, [...p.discard], 1, 1, 'TAKE', 'Arion, Risen: put a card from your discard pile into your hand.', 'take')
    case 'arionRisen/take': for (const c of picked(cont, answers, by)) moveOwn(st, by, c, 'hand'); return
    case 'blackAdamCorrupted/play': {
      const cands = p.discard.filter(c => cardOf(c).cost <= 5 && realType(c))
      if (!cands.length) return power(st, by, 3)
      return ask(st, 'blackAdamCorrupted', by, { [by]: { kind: 'choose', min: 0, max: 7, cards: cands, distinct: 'type', verb: 'TAKE',
        text: 'Black Adam: put any number of cards with cost 5 or less and different card types from your discard pile into your hand. If you take none, +3 Power.' } },
      step('blackAdamCorrupted', 'take', by))
    }
    case 'blackAdamCorrupted/take': {
      const cs = picked(cont, answers, by)
      if (!cs.length) return power(st, by, 3)
      for (const c of cs) moveOwn(st, by, c, 'hand')
      return
    }
    case 'darkRaven/play': power(st, by, 5); gainWeakness(st, by); return checkRevert(st, by, inst!)
    case 'darkRaven/revert': if (yes(cont, answers)) revert(st, by, inst!, 'zone'); return
    case 'juneMooneFreelancer/play': power(st, by, 2); return checkRevert(st, by, inst!)
    case 'juneMooneFreelancer/revert': if (yes(cont, answers)) revert(st, by, inst!); return
    case 'manBatMutatedScientist/play':
      power(st, by, 2)
      andThen(st, step('manBatMutatedScientist', 'revert', by, { inst }))
      return choose(st, 'manBatMutatedScientist', by, controlled(st, by).filter(c => c !== inst), 0, 1, 'DESTROY', 'Man-Bat: you may destroy a card you control.', 'destroy')
    case 'manBatMutatedScientist/destroy': for (const c of picked(cont, answers, by)) destroyCard(st, by, c); return
    case 'manBatMutatedScientist/revert': return checkRevert(st, by, inst!)
    case 'etriganSoulBound/play':
      if (!st.superVillains[0] || !st.svFaceUp) return
      return yesNo(st, 'etriganSoulBound', by, `Seal Etrigan: defeat ${nameOf(st.superVillains[0])}`, 'Not now',
        `Etrigan: Seal him to defeat ${nameOf(st.superVillains[0])} without paying?`, 'deal', { inst })
    case 'etriganSoulBound/deal':
      if (yes(cont, answers) && st.svFaceUp && st.superVillains[0] && seal(st, by, inst!)) defeatFree(st, by)
      return
    case 'felixFaustUnbound/play':
      power(st, by, 2)
      return choose(st, 'felixFaustUnbound', by, [...p.discard, ...p.scorePile].filter(ofType('equipment')), 0, 1, 'TAKE',
        'Felix Faust: you may put an Equipment from your discard or score pile into your hand.', 'take')
    case 'witchmarkedCirce/play':
      power(st, by, 2)
      return choose(st, 'witchmarkedCirce', by, [...p.discard, ...p.scorePile].filter(ofType('superPower')), 0, 1, 'TAKE',
        'Witchmarked Circe: you may put a Super Power from your discard or score pile into your hand.', 'take')
    case 'newAvatarOfTheGreen/play':
      draw(st, by, 2, inst)
      for (const c of [...lineUp(st, ofType('location')), ...foesOf(st, by).flatMap(f => P(st, f).locations.filter(ofType('location')))]) takeControl(st, by, c)
      return
    case 'teeklFamiliar/play':
      return choose(st, 'teeklFamiliar', by, [...st.destroyed], 0, 1, 'TAKE', 'Teekl: you may gain a card from the destroyed pile into your hand. If you don\'t, +2 Power.', 'gain')
    case 'teeklFamiliar/gain': {
      const c = picked(cont, answers, by)[0]
      if (c) gainTo(st, by, c, 'hand'); else power(st, by, 2)
      return
    }
    case 'theBooksOfMagic/play': return draw(st, by, 2, inst)
    case 'moonbladeFullMoon/play': power(st, by, 3); return attack(st, by, 'moonbladeFullMoon', foesOf(st, by), 'hit', { inst })
    case 'moonbladeFullMoon/hit': {
      const shown: string[] = []
      for (const f of dataList(cont, 'hits')) { const top = topOf(st, f); if (top) { show(st, f, top, 'moonbladeFullMoon'); shown.push(top) } }
      return choose(st, 'moonbladeFullMoon', by, shown, 0, 1, 'SEAL', 'Moonblade: you may Seal one of the revealed cards. If it costs 3 or more, Moonblade Reverts.', 'sealed', { inst })
    }
    case 'moonbladeFullMoon/sealed': {
      const c = picked(cont, answers, by)[0]
      if (c && seal(st, by, c) && cardOf(c).cost >= 3 && inst && controlled(st, by).includes(inst)) revert(st, by, inst)
      return
    }

    // ── Characters ──
    case 'johnConstantineCharacter/seal': {
      const c = cont.data?.c as string ?? inst
      if (!c || !controlled(st, by).includes(c)) return
      return yesNo(st, 'johnConstantineCharacter', by, `Seal ${nameOf(c)}`, 'Don\'t', `John Constantine: you may Seal ${nameOf(c)}. If you do, draw a card.`, 'sealed', { c }, [c])
    }
    case 'johnConstantineCharacter/sealed': { const c = cont.data?.c as string; if (yes(cont, answers) && seal(st, by, c)) draw(st, by, 1, 'johnConstantineCharacter'); return }
    case 'manBatCharacter/discard':
      return choose(st, 'manBatCharacter', by, [...p.hand], 0, 1, 'DISCARD', 'Man-Bat: discard a card. If you do, draw a card.', 'drew')
    case 'manBatCharacter/drew': { const c = picked(cont, answers, by)[0]; if (c && discard(st, by, c)) draw(st, by, 1, 'manBatCharacter'); return }
    case 'zatanna/bottom':
      return choose(st, 'zatanna', by, [...p.discard], 0, 1, 'BOTTOM', 'Zatanna: you may put a card from your discard pile on the bottom of your deck.', 'bottom2')
    case 'swampThingJld/surge': for (const c of picked(cont, answers, by)) if (discard(st, by, c, 'hand', 'swampThingJld')) surge(st, by); return
    case 'deadmanCharacter/paid': {
      const c = picked(cont, answers, by)[0]
      if (!c || !discard(st, by, c, 'hand', 'deadmanCharacter')) return
      const foes = foesOf(st, by).filter(f => P(st, f).deck.length + P(st, f).discard.length > 0)
      return ask(st, 'deadmanCharacter', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], options: foes.map(f => ({ id: f, label: P(st, f).name })),
        text: 'Deadman: play the top card of whose deck? It goes back on top at the end of the turn.' } }, step('deadmanCharacter', 'foe', by))
    }
    case 'deadmanCharacter/foe': {
      const f = optionOf(cont, answers, by)
      if (!f) return
      const top = topOf(st, f)
      if (!top || !remove(P(st, f).deck, top)) return
      show(st, f, top, 'deadmanCharacter', 'Played by Deadman')
      turnOf(st).borrowed.push({ inst: top, slot: -1, owner: f })
      return playBorrowed(st, by, top)
    }
    case 'madameXanaduCharacter/reveal': {
      const top = topOf(st, by)
      if (!top) return
      const types = new Set<DcCardType>(turnOf(st).playedIds.map(id => dcCard(id).type).filter(t => t !== 'starter'))
      const shares = cardOf(top).type !== 'starter' && types.has(cardOf(top).type)
      show(st, by, top, 'madameXanaduCharacter', shares ? 'Shares a card type: drawn' : 'No shared type')
      if (shares) { p.deck.shift(); p.hand.push(top); log(st, 'draw', by, undefined, undefined, { count: 1, source: 'madameXanaduCharacter' }); return }
      return yesNo(st, 'madameXanaduCharacter', by, 'Discard it', 'Leave it', `Madame Xanadu: you may discard ${nameOf(top)}.`, 'discard', { top }, [top])
    }
    case 'madameXanaduCharacter/discard': { const top = cont.data?.top as string; if (yes(cont, answers) && p.deck[0] === top) discard(st, by, top, 'deck'); return }

    // ── Locations ──
    case 'houseOfSecrets/surge': return maySurge(st, by, 'houseOfSecrets', 'House of Secrets: you may Surge.')
    case 'oblivionBar/look': {
      const top = topOf(st, by)
      if (!top) return
      return ask(st, 'oblivionBar', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [top],
        options: [{ id: 'destroy', label: `Destroy ${nameOf(top)}` }, { id: 'return', label: 'Put it back' }],
        text: `Oblivion Bar: the top card of your deck is ${nameOf(top)}. Destroy it or put it back.` } }, step('oblivionBar', 'chosen', by, { top }))
    }
    case 'oblivionBar/chosen': { const top = cont.data?.top as string; if (optionOf(cont, answers, by) === 'destroy' && p.deck[0] === top) destroyCard(st, by, top); return }
    case 'limboTown/look': {
      const top3 = topCards(st, by, 3)
      if (top3.length < 2) return
      return ask(st, 'limboTown', by, { [by]: { kind: 'choose', min: top3.length, max: top3.length, cards: top3, ordered: true, verb: 'TOP',
        text: 'Limbo Town: put the top cards of your deck back in any order. The first you pick ends up on top.' } }, step('_jld', 'order', by, { cards: top3 }))
    }
    case 'nandaParbat/look': {
      const top = topOf(st, by)
      if (!top) return
      return ask(st, 'nandaParbat', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [top],
        options: [{ id: 'draw', label: `Draw ${nameOf(top)}` }, { id: 'seal', label: `Seal ${nameOf(top)}` }],
        text: `Nanda Parbat: the top card of your deck is ${nameOf(top)}. Draw it or Seal it.` } }, step('nandaParbat', 'chosen', by, { top }))
    }
    case 'fuseli/pass': {
      const c = picked(cont, answers, by)[0]
      if (!c) return
      return ask(st, 'fuseli', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [c], options: foesOf(st, by).map(f => ({ id: f, label: P(st, f).name })),
        text: `Fuseli: pass ${nameOf(c)} to whose discard pile?` } }, step('fuseli', 'to', by, { c }))
    }
    case 'fuseli/to': {
      const c = cont.data?.c as string
      const f = optionOf(cont, answers, by)
      if (f && pull(st, c)) { P(st, f).discard.push(c); log(st, 'gain', f, c, by) }
      return
    }
  }
  if (cont.card === '_jld' && cont.step === 'order') {
    // put these back on top of the deck, the first picked on top
    const order = picked(cont, answers, by)
    const cards = dataList(cont, 'cards')
    const rest = p.deck.filter(c => !cards.includes(c))
    p.deck = [...order.filter(c => cards.includes(c)), ...cards.filter(c => !order.includes(c) && p.deck.includes(c)), ...rest]
  }
}

/** Take control of a Location (in the Line-Up or a foe's) until the end of the turn: it stays where it is. */
function takeControl(st: DcState, by: string, inst: string) {
  const t = turnOf(st)
  if (t.borrowed.some(b => b.inst === inst)) return
  const slot = st.lineUp.indexOf(inst)
  const owner = st.seatOrder.find(f => P(st, f).locations.includes(inst))
  if (slot < 0 && !owner) return
  t.borrowed.push({ inst, slot, control: true, ...(owner ? { owner } : {}) })
  log(st, 'control', by, inst, owner)
}

// ── First Appearances ───────────────────────────────────────────────────────────────────────────────────────────

export function firstAppearanceStep(st: DcState, cont: DcCont, answers: Answers) {
  const hits = dataList(cont, 'hits')
  const id = cont.card
  const each = (fn: (pid: string) => PromptIn | null) => {
    const prompts: Record<string, PromptIn> = {}
    for (const f of hits) { const pr = fn(f); if (pr) prompts[f] = pr }
    return prompts
  }
  const goOn = (name: string, data: Record<string, unknown> = {}) => step(id, name, '', { hits, ...data })
  const all = () => answersOf(cont, answers)

  switch (`${id}/${cont.step}`) {
    case 'antonArcane/fa': {
      const shown: Record<string, string> = {}
      for (const f of hits) {
        const d = P(st, f).discard
        if (!d.length) { gainWeakness(st, f); continue }
        const c = d[Math.floor(rand(st) * d.length)]
        show(st, f, c, 'antonArcane', 'A random card from the discard pile')
        shown[f] = c
      }
      return ask(st, id, '', Object.fromEntries(Object.entries(shown).map(([f, c]) => [f, { kind: 'option' as const, min: 1, max: 1, cards: [], show: [c],
        options: [{ id: 'destroy', label: `Destroy ${nameOf(c)}` }, { id: 'keep', label: 'Keep it' }],
        text: `Anton Arcane: ${nameOf(c)} from your discard pile. Destroy it? If you don't destroy a card with cost 1 or more, you gain a Weakness.` }])), goOn('fa2', { shown }))
    }
    case 'antonArcane/fa2': {
      const shown = (cont.data?.shown ?? {}) as Record<string, string>
      for (const [f, c] of Object.entries(shown)) {
        const gone = optionOf(cont, answers, f) === 'destroy' && destroyCard(st, f, c)
        if (!gone || cardOf(c).cost < 1) gainWeakness(st, f)
      }
      return
    }
    case 'brotherNight/fa': case 'morgaineLeFey/fa': {
      const type: DcCardType = id === 'brotherNight' ? 'hero' : 'equipment'
      return ask(st, id, '', each(f => ({ kind: 'choose', min: 0, max: 1, verb: 'SEAL', cards: [...P(st, f).hand, ...P(st, f).discard].filter(ofType(type)),
        text: `${nameOf(id)} appears: Seal a${type === 'hero' ? ' Hero' : 'n Equipment'} from your hand or discard pile, or gain a Weakness.` })), goOn('fa2'))
    }
    case 'brotherNight/fa2': case 'morgaineLeFey/fa2':
      for (const f of hits) { const c = all()[f]?.cards[0]; if (!c || !seal(st, f, c)) gainWeakness(st, f) }
      return
    case 'doctorDestiny/fa':
      return ask(st, id, '', each(f => {
        const cands = P(st, f).discard.filter(c => cardOf(c).cost === 0)
        const n = Math.min(3, new Set(cands.map(c => cardOf(c).name)).size)
        return { kind: 'choose', min: n, max: n, cards: cands, distinct: 'name', verb: 'SHUFFLE',
          text: `Doctor Destiny appears: shuffle 3 different cards with cost 0 from your discard pile into your deck${n < 3 ? ` (you have ${n}; discard a card for each missing)` : ''}.` }
      }), goOn('fa2'))
    case 'doctorDestiny/fa2': {
      const prompts: Record<string, PromptIn> = {}
      for (const f of hits) {
        const q = P(st, f)
        const cs = (all()[f]?.cards ?? []).filter(c => remove(q.discard, c))
        for (const c of cs) log(st, 'shuffleIn', f, c, undefined, { from: 'discard' })
        if (cs.length) { q.deck = shuffle(st, [...q.deck, ...cs]); log(st, 'shuffle', f) }
        const missing = 3 - cs.length
        if (missing > 0 && q.hand.length) prompts[f] = { kind: 'choose', min: missing, max: missing, cards: [...q.hand], verb: 'DISCARD',
          text: `Doctor Destiny: discard ${missing} card${missing > 1 ? 's' : ''}.` }
      }
      return ask(st, id, '', prompts, goOn('fa3'))
    }
    case 'doctorDestiny/fa3': case 'theOtherkind/fa3':
      for (const [f, a] of Object.entries(all())) for (const c of a.cards) discard(st, f, c)
      return
    case 'manBat/fa': for (const f of hits) gainWeakness(st, f, 'bottom'); return
    case 'theOtherkind/fa': {
      const most = Math.max(...st.seatOrder.map(f => P(st, f).scorePile.length))
      for (const f of hits) if (P(st, f).scorePile.length === most) gainWeakness(st, f)
      return ask(st, id, '', each(f => ({ kind: 'choose', min: 1, max: 1, cards: [...P(st, f).hand], verb: 'DISCARD', text: 'The Otherkind appears: discard a card.' })), goOn('fa3'))
    }
    case 'queenOfFables/fa': {
      const prompts: Record<string, PromptIn> = {}
      for (const f of hits) {
        const top = topOf(st, f)
        if (!top) continue
        seal(st, f, top)
        if (cardOf(top).cost === 0 && P(st, f).hand.length) prompts[f] = { kind: 'choose', min: 1, max: 1, cards: [...P(st, f).hand], verb: 'DISCARD',
          text: `Queen of Fables: you Sealed ${nameOf(top)} (cost 0). Discard a card.` }
      }
      return ask(st, id, '', prompts, goOn('fa3x'))
    }
    case 'queenOfFables/fa3x':
      for (const [f, a] of Object.entries(all())) for (const c of a.cards) discard(st, f, c)
      return
    case 'zatannaZataraNemesis/fa':
      return ask(st, id, '', each(f => ({ kind: 'choose', min: 2, max: 2, cards: [...P(st, f).hand], verb: 'BOTTOM',
        text: 'Zatanna Zatara appears: put 2 cards from your hand on the bottom of your deck.' })), goOn('fa2'))
    case 'zatannaZataraNemesis/fa2':
      for (const [f, a] of Object.entries(all())) for (const c of a.cards) moveOwn(st, f, c, 'bottom')
      return
    case 'johnConstantine/fa': {
      const revealed: Record<string, string[]> = {}
      for (const f of hits) {
        const top4 = topCards(st, f, 4)
        for (const c of top4) show(st, f, c, 'johnConstantine')
        revealed[f] = top4
      }
      return ask(st, id, '', Object.fromEntries(Object.entries(revealed).map(([f, cs]) => [f, { kind: 'choose' as const, min: 1, max: 1, cards: cs.filter(costAtLeast(1)), verb: 'DESTROY',
        text: 'John Constantine appears: destroy one of your top 4 cards with cost 1 or more; the rest are discarded.' }])), goOn('fa2', { revealed }))
    }
    case 'johnConstantine/fa2': {
      const revealed = (cont.data?.revealed ?? {}) as Record<string, string[]>
      for (const [f, cs] of Object.entries(revealed)) {
        const kill = all()[f]?.cards[0]
        for (const c of cs) { if (c === kill) destroyCard(st, f, c); else discard(st, f, c, 'deck') }
      }
      return
    }
    case 'klarionNemesis/fa':
      return ask(st, id, '', each(f => ({ kind: 'choose', min: 1, max: 1, verb: 'SEAL', cards: [...P(st, f).hand, ...P(st, f).discard].filter(costAtLeast(1)),
        text: 'Klarion appears: Seal a card with cost 1 or more from your hand or discard pile.' })), goOn('fa2'))
    case 'klarionNemesis/fa2': case 'upsideDownMan/fa2x':
      for (const [f, a] of Object.entries(all())) for (const c of a.cards) seal(st, f, c)
      return
    case 'lordSatanus/fa':
      return ask(st, id, '', each(f => {
        const cands = P(st, f).scorePile.filter(c => typeIs(c, 'villain') && !cardOf(c).superVillain)
        return { kind: 'choose', min: Math.min(2, cands.length), max: 2, cards: cands, verb: 'BOTTOM',
          text: 'Lord Satanus appears: put 2 Sealed Villains (not Nemeses) on the bottom of the main deck. A Weakness for each you can\'t.' }
      }), goOn('fa2'))
    case 'lordSatanus/fa2':
      for (const f of hits) {
        const cs = all()[f]?.cards ?? []
        for (const c of cs) if (remove(P(st, f).scorePile, c)) { st.mainDeck.push(c); log(st, 'bottom', f, c, 'mainDeck', { from: 'scorePile' }) }
        for (let i = cs.length; i < 2; i++) gainWeakness(st, f)
      }
      return
    case 'theLordsOfOrder/fa':
      for (const f of hits) for (let i = 0; i < Math.floor(P(st, f).scorePile.length / 5); i++) gainWeakness(st, f)
      return
    case 'merlin/fa':
      return ask(st, id, '', each(f => ({ kind: 'choose', min: 1, max: 1, verb: 'GIVE', cards: [...P(st, f).discard, ...P(st, f).scorePile].filter(ofType('superPower')),
        text: 'Merlin appears: put a Super Power from your discard or score pile into the Line-Up, or gain a Weakness.' })), goOn('fa2'))
    case 'mordru/fa':
      return ask(st, id, '', each(f => ({ kind: 'choose', min: 1, max: 1, verb: 'GIVE',
        cards: [...P(st, f).hand, ...P(st, f).discard].filter(c => cardOf(c).transformsInto && !typeIs(c, 'starter')),
        text: 'Mordru appears: put a Transform card (not a Starter) from your hand or discard pile into the Line-Up, or gain a Weakness.' })), goOn('fa2'))
    case 'merlin/fa2': case 'mordru/fa2':
      for (const f of hits) {
        const c = all()[f]?.cards[0]
        if (c && pull(st, c)) { st.lineUp.push(c); log(st, 'surge', f, c, undefined, { slot: st.lineUp.length - 1, from: 'discard' }) } else gainWeakness(st, f)
      }
      return
    case 'neron/fa':
      for (const f of hits) {
        const top = st.mainDeck[0]
        if (!top) continue
        gainTo(st, f, top)
        for (let i = 0; i < Math.max(0, cardOf(top).vp ?? 0); i++) gainWeakness(st, f)
      }
      return
    case 'upsideDownMan/fa':
      return ask(st, id, '', each(f => ({ kind: 'choose', min: 0, max: 4, distinct: 'type', verb: 'DESTROY', cards: P(st, f).scorePile.filter(c => realType(c)),
        text: 'Upside-Down Man appears: destroy up to 4 Sealed cards with different card types. A Weakness for each you don\'t.' })), goOn('fa2'))
    case 'upsideDownMan/fa2':
      for (const f of hits) {
        const cs = all()[f]?.cards ?? []
        for (const c of cs) destroyCard(st, f, c)
        for (let i = cs.length; i < 4; i++) gainWeakness(st, f)
      }
      return
    case 'xanadothLordOfChaos/fa':
      for (const f of hits) {
        const q = P(st, f)
        if (q.hand.length) destroyCard(st, f, q.hand[Math.floor(rand(st) * q.hand.length)])
        const top = topOf(st, f)
        if (top) destroyCard(st, f, top)
      }
      return
  }
}

// ── Rewards ─────────────────────────────────────────────────────────────────────────────────────────────────────

export function rewardStep(st: DcState, cont: DcCont, answers: Answers) {
  const by = cont.by
  const p = P(st, by)
  switch (`${cont.card}/${cont.step}`) {
    case 'enchantress/reward': for (const f of foesOf(st, by)) gainWeakness(st, f); return
    case 'hecate/reward': for (const c of st.mainDeck.slice(0, 2)) seal(st, by, c); return
    case 'antonArcane/reward': return chooseSeal(st, 'antonArcane', by, [...st.destroyed], 0, 2, 'Anton Arcane: you may Seal up to 2 cards from the destroyed pile.')
    case 'brotherNight/reward': case 'morgaineLeFey/reward': {
      const type: DcCardType = cont.card === 'brotherNight' ? 'hero' : 'equipment'
      return choose(st, cont.card, by, [...p.scorePile.filter(ofType(type)), ...lineUp(st, ofType(type))], 0, 1, 'GAIN',
        `${nameOf(cont.card)}: you may gain a${type === 'hero' ? ' Hero' : 'n Equipment'} from your score pile or the Line-Up.`, 'reward2')
    }
    case 'brotherNight/reward2': case 'morgaineLeFey/reward2': case 'queenOfFables/reward2':
      for (const c of picked(cont, answers, by)) { if (p.scorePile.includes(c)) moveOwn(st, by, c, 'discard'); else gainTo(st, by, c) }
      return
    case 'doctorDestiny/reward':
      return chooseDestroy(st, 'doctorDestiny', by, [...controlled(st, by), ...p.scorePile], 0, 2, 'Doctor Destiny: you may destroy a card you control and/or one in your score pile.')
    case 'manBat/reward':
      return choose(st, 'manBat', by, [...controlled(st, by), ...p.discard].filter(ofType('villain', 'equipment')), 0, 1, 'TOP',
        'Man-Bat: you may put a Villain or Equipment you control or in your discard pile on top of your deck.', 'reward2')
    case 'manBat/reward2': for (const c of picked(cont, answers, by)) moveOwn(st, by, c, 'top'); return
    case 'theOtherkind/reward':
      for (const f of foesOf(st, by)) { const h = P(st, f).hand; if (h.length) discard(st, f, h[Math.floor(rand(st) * h.length)]) }
      return
    case 'queenOfFables/reward':
      return choose(st, 'queenOfFables', by, lineUp(st, costAtMost(5)), 0, 1, 'GAIN', 'Queen of Fables: you may gain a card with cost 5 or less from the Line-Up.', 'reward2')
    case 'zatannaZataraNemesis/reward':
      return choose(st, 'zatannaZataraNemesis', by, [...controlled(st, by), ...p.discard], 0, 2, 'BOTTOM',
        'Zatanna Zatara: you may put a card you control and/or one from your discard pile on the bottom of your deck.', 'reward2')
    case 'zatannaZataraNemesis/reward2': for (const c of picked(cont, answers, by)) moveOwn(st, by, c, 'bottom'); return
    case 'johnConstantine/reward':
      bump(st, 'extraDraw')
      return chooseDestroy(st, 'johnConstantine', by, lineUp(st), 0, 99, 'John Constantine: destroy any number of cards from the Line-Up. At the end of your turn, draw an extra card.')
    case 'klarionNemesis/reward': {
      const teekl = (st.transformZone ?? []).find(c => baseId(c) === 'teeklFamiliar')
      if (teekl) gainTo(st, by, teekl)
      return
    }
    case 'lordSatanus/reward': case 'merlin/reward': {
      const type: DcCardType = cont.card === 'lordSatanus' ? 'villain' : 'superPower'
      return choose(st, cont.card, by, lineUp(st, ofType(type)), 1, 1, 'SEAL', `${nameOf(cont.card)}: Seal a ${dcTypeWord(type)} from the Line-Up. You may then put it on top of your deck.`, 'reward2')
    }
    case 'lordSatanus/reward2': case 'merlin/reward2': {
      const c = picked(cont, answers, by)[0]
      if (!c || !seal(st, by, c)) return
      return yesNo(st, cont.card, by, 'On top of my deck', 'Leave it Sealed', `${nameOf(cont.card)}: put ${nameOf(c)} on top of your deck?`, 'reward3', { c }, [c])
    }
    case 'lordSatanus/reward3': case 'merlin/reward3': { const c = cont.data?.c as string; if (yes(cont, answers)) moveOwn(st, by, c, 'top'); return }
    case 'theLordsOfOrder/reward': return chooseSeal(st, 'theLordsOfOrder', by, lineUp(st), 0, 2, 'The Lords of Order: Seal up to 2 cards from the Line-Up.')
    case 'mordru/reward':
      return choose(st, 'mordru', by, [...lineUp(st), ...controlled(st, by), ...p.discard].filter(c => cardOf(c).transformsInto && !cardOf(c).transformsInto!.includes('doctorFateLordOfOrder')), 0, 1, 'TRANSFORM',
        'Mordru: you may Transform a card in the Line-Up, that you control, or in your discard pile, without its condition. The new card goes into your discard pile.', 'reward2')
    case 'mordru/reward2': {
      const c = picked(cont, answers, by)[0]
      if (!c) return
      const into = cardOf(c).transformsInto ?? []
      if (into.length < 2) return transform(st, by, c, into[0], 'discard')
      return ask(st, 'mordru', by, { [by]: { kind: 'option', min: 1, max: 1, cards: [], show: [c], options: into.map(i => ({ id: i, label: dcCard(i).name })),
        text: `Mordru: Transform ${nameOf(c)} into which?` } }, step('mordru', 'reward3', by, { c }))
    }
    case 'mordru/reward3': { const c = cont.data?.c as string; const o = optionOf(cont, answers, by); if (o) transform(st, by, c, o, 'discard'); return }
    case 'neron/reward': {
      const foes = foesOf(st, by)
      return choose(st, 'neron', by, [...p.discard, ...p.scorePile], 0, foes.length, 'GIVE',
        `Neron: you may pass a card from your discard or score pile to each foe's hand (in turn order: ${foes.map(f => P(st, f).name).join(', ')}).`, 'reward2')
    }
    case 'neron/reward2': {
      const foes = foesOf(st, by)
      picked(cont, answers, by).forEach((c, i) => { const f = foes[i]; if (f && pull(st, c)) { P(st, f).hand.push(c); log(st, 'gain', f, c, by) } })
      return
    }
  }
}

/** Every card id with a step in this module, for the test that each card does something. */
export const TRANSFORM_IDS = Object.keys(TRANSFORM)
export { baseVersionOf, drawLogged }
