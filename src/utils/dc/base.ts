// DC Deck-Building Game, the base set: what its cards and heroes do, its deal, the end of its turn. The engine both
// sets share is core.ts; this module only supplies the base set's DcRules.
import type { DcAnswer, DcCardType, DcCont, DcOp, DcPlayer, DcState } from '../../types/dc'
import { KICK, MAIN_DECK, PUNCH, SUPER_VILLAINS, VULNERABILITY, WEAKNESS, dcCard, heroesIn } from '../../data/dcCards'
import {
  HAND_SIZE, LINE_UP_SIZE, P, answersOf, ask, attack, baseId, canAct, cardOf, clone, copiesOf, dataList, destroy,
  discardCard, draw, drawLogged, drawRaw, endGame, everyoneFrom, foesOf, gain, gainWeakness, heroOn, isType,
  log, logHit, optionOf, picked, playBorrowed, rand, rec, refillLineUp, remove, revealHands, show, shuffle, takeFromLineUp,
  takeFromPlayer, topOfDeck, topCards, turnOf, beginTurn,
  spend, wlbEndDraw
} from './core'
import type { DcRules, PromptIn } from './core'
import { BN_MAIN_DECK, BN_SUPER_VILLAINS } from '../../data/dcBnCards'
import { BN_DEFENSES, BN_SIMPLE, bnBegan, bnBump, bnBuried, bnDestroyed, bnDiscarded, bnMem, bnPlayed, bnStays, bnStep, startDraft } from './bn'
import { revisedPlayed, revisedPrice, revisedStep } from './bnRevised'
import { revisedIn } from '../../data/dcBnRevised'
import { passiveCryptPrice, passiveHandSize, passiveLinePlus, passivePlayed, passiveSvBase, passiveVpPlus, wolLocked, wolMade, wolSealed, wolTithe, wolTurnEnded } from './wolPassives'
import { agesEndTurn, agesTakesLeft } from './wolAges'
import { vpPriceNow } from './wolLevers'
import { wolBegan, wolBuried, wolDefeated, wolGameOver, wolSvExtra, wolDefends, wolDestroyed, wolDiscarded, wolDredgeAsk, wolDredgeTake, wolGained, wolPlayed, wolReturnBorrowed, wolSetup, wolStep, wolSweep, wolLineUpOrder , wlbSvLocked, wlbSvPick, wlbSvPriceNow, wlbSvReveal, wlbSvTick } from './wol'
import { wlInfo } from '../../data/dcWolCards'
import { wlbOn } from './wolPatch'
import { wlbRecallCards, wlbDid, wlbRecallMost, wlbRecallNeed, wlbReturnCards } from './wolb'
import { caravanOnly, isMirage, srOn, srReturnMirages, srToll } from './saltroad'
import type { DcBuy } from './core'

/** Ra's al Ghul and seven others */
export const SUPER_VILLAINS_IN_GAME = 8

// ── Setting up ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Deal a new game: heroes at random, starting decks of 7 Punches and 3 Vulnerabilities, the main deck, the Line-Up
 *  and the Super-Villain stack with Ra's al Ghul face up on top. The Flash goes first; otherwise a random player.
 *  Blackest Night (docs/games/dc-blackest-night.md) shuffles its cards into the main deck, puts its four
 *  Super-Villains in with three of the base set's, adds its heroes and gives each player a Crypt. With the draft on
 *  (HERO DRAFT in the lobby) the heroes are drafted instead of dealt (bn.ts), and the draft decides who goes first. */
function setup(s: DcState) {
  // War of Light is a set of its own: its own main deck, Super-Villains and heroes (wol.ts)
  if (s.wol) return wolSetup(s)
  const ids = s.seatOrder
  const drafting = !!s.draft
  // dealt: from the base set's seven and the added expansion's heroes (the base set alone deals as it always has)
  const heroes = shuffle(s, heroesIn(s).map(h => h.id))
  ids.forEach((id, i) => {
    const p = s.players[id]
    p.hero = drafting ? '' : heroes[i]
    if (s.bn) p.crypt = []
    p.deck = shuffle(s, [...copiesOf(PUNCH, i * 7, 7), ...copiesOf(VULNERABILITY, i * 3, 3)])
    drawRaw(s, id, HAND_SIZE)
  })
  s.mainDeck = shuffle(s, [...MAIN_DECK, ...(s.bn ? BN_MAIN_DECK : [])].flatMap(c => copiesOf(c)))
  s.kicks = copiesOf(KICK)
  s.weaknesses = copiesOf(WEAKNESS)
  const others = shuffle(s, SUPER_VILLAINS.filter(c => c.id !== 'rasAlGhul').map(c => `${c.id}#0`))
  // Blackest Night's four always, with three of the base set's (shuffled again only then, so a base-set deal is as it was)
  const bnSv = BN_SUPER_VILLAINS.map(c => `${c.id}#0`)
  s.superVillains = ['rasAlGhul#0', ...(s.bn ? shuffle(s, [...others.slice(0, SUPER_VILLAINS_IN_GAME - 1 - bnSv.length), ...bnSv]) : others.slice(0, SUPER_VILLAINS_IN_GAME - 1))]
  refillLineUp(s)
  // the deal isn't news: the log starts with the first turn
  s.log = []
  s.logCount = 0
  if (drafting) return startDraft(s)
  const flash = ids.find(id => s.players[id].hero === 'flash')
  beginTurn(s, flash ?? ids[Math.floor(rand(s) * ids.length)])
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
  // Blackest Night, revised (#272): Nightwing is Batman for Heroes; Black Canary, +2 an Attack, and the first draws
  if (heroOn(st, pid, 'bnNightwing') && c.type === 'hero') t.power += 1
  if (heroOn(st, pid, 'bnBlackCanary') && c.attack) {
    t.power += 2
    if (!bnMem(st, 'canary')) { bnBump(st, 'canary'); srcs.push('bnBlackCanary') }
  }
  if (heroOn(st, pid, 'cyborg')) {
    if (c.type === 'superPower' && !t.cyborgPower) { t.cyborgPower = true; t.power += 1 }
    // Blackest Night, revised (#276): the card only once both a Super Power and an Equipment are played
    const drawsNow = revisedIn(st)
      ? t.cyborgPower && (c.type === 'equipment' || t.playedIds.some(id => dcCard(id).type === 'equipment'))
      : c.type === 'equipment'
    if (drawsNow && !t.cyborgDraw) { t.cyborgDraw = true; srcs.push('cyborg') }
  }
  if ((c.type === 'superPower' || c.type === 'equipment') && t.highTechOwed) { hiTechAdd = 2 * t.highTechOwed; t.power += hiTechAdd; t.highTechOwed = 0 }
  bnPlayed(st, pid, inst)
  wolPlayed(st, pid, inst)
  // War of Light's passives: a card played ticks Krona's clock; a possessed player's first card sends its Power away (core.ts, 'after')
  let to: string | undefined
  if (st.wol) {
    passivePlayed(st, pid, inst)
    if (first && t.wlRedirect) { to = t.wlRedirect; delete t.wlRedirect }
  }

  t.playedIds.push(c.id)
  t.playedInsts.push(inst)
  if (!t.types.includes(c.type)) t.types.push(c.type)
  if (c.cost === 2 || c.cost === 3) t.played23 = true
  // Blackest Night's revised Locations: the third of their kind, +2 Power
  revisedPlayed(st, pid, inst)
  if (heroOn(st, pid, 'greenLantern')) {
    const names = new Set(t.playedIds.filter(id => dcCard(id).cost >= 1))
    if (!t.lanternDone) { if (names.size >= 3) { t.lanternDone = true; t.power += 3 } }
    // revised (#273): +1 for each new name past the third
    else if (revisedIn(st) && c.cost >= 1 && t.playedIds.indexOf(c.id) === t.playedIds.length - 1) t.power += 1
  }
  // what the hero's ability added (High-Tech Hero's +2s are that card's Power, not the hero's)
  log(st, 'play', pid, inst, undefined, { bonus: t.power - heroP0 - hiTechAdd || undefined })

  const ops: DcOp[] = [{ k: 'cont', cont: { card: c.id, step: 'play', by: pid, data: { inst, first } } }]
  if (c.id === 'catwoman' && t.darkKnightOwed) ops.push({ k: 'cont', cont: { card: 'darkKnight', step: 'catwoman', by: pid } })
  ops.push({ k: 'after', pid, draws: srcs.length, srcs, logN: st.logCount, p0, ...(to ? { to } : {}) })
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
  ...BN_SIMPLE,
}

/** The Power a card always gives (Punch 1, Kick 2), for the +N tag on a played card; undefined when it depends. */
export const printedPower = (id: string): number | undefined => SIMPLE[id]?.power

/** The instance of a card that is playing a borrowed card now: the last one of that card played this turn. */
const resolvingInst = (st: DcState, id: string): string | undefined => {
  const ins = st.turn?.playedInsts ?? []
  for (let i = ins.length - 1; i >= 0; i--) if (baseId(ins[i]) === id) return ins[i]
  return undefined
}

/** Each card's effect, step by step. `answers` are the prompt's, when the step follows one. */
function step(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const by = cont.by
  const t = st.turn
  const p = by ? P(st, by) : undefined
  const key = `${cont.card}/${cont.step}`

  // War of Light's cards, its First Appearances and its Attacks' hits (wol.ts)
  if (st.wol && wolStep(st, cont, answers)) return
  // a Blackest Night game plays half the base set revised (bnRevised.ts); the rest as printed
  if (revisedStep(st, cont, answers)) return
  if (cont.step === 'play' && SIMPLE[cont.card]) {
    const s = SIMPLE[cont.card]
    if (s.power) power(st, s.power)
    if (s.draw) draw(st, by, s.draw, cont.data?.inst as string | undefined)
    return
  }
  // Blackest Night's cards, its First Appearances, Flashback's end and the hero draft
  if (bnStep(st, cont, answers)) return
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
      for (const c of picked(cont, answers, by)) if (remove(p!.discard, c)) { p!.hand.push(c); log(st, 'take', by, c, undefined, { from: 'discard' }) }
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
      return playBorrowed(st, by, c, resolvingInst(st, 'emeraldKnight'))
    }
    case 'jonnJonnz/play': {
      const top = st.superVillains[0]
      // TODO(DC Q-jonn): the stack's top is face down after a defeat this turn; J'onn then does nothing.
      if (top && st.svFaceUp) playBorrowed(st, by, top, resolvingInst(st, 'jonnJonnz'))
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
      for (const c of p!.discard.filter(x => isType(x, 'superPower'))) { remove(p!.discard, c); p!.hand.push(c); log(st, 'take', by, c, undefined, { from: 'discard' }) }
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
      for (const c of picked(cont, answers, by)) if (remove(p!.discard, c)) { p!.hand.push(c); log(st, 'take', by, c, undefined, { from: 'discard' }) }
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
      for (const c of picked(cont, answers, by)) if (remove(p!.discard, c)) { p!.deck.push(c); log(st, 'bottom', by, c, undefined, { from: 'discard' }) }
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
      // Not another Clayface: two of them would replay each other for ever. Not a card still resolving either (the
      // official ruling, 2026-12-02): X-Ray Vision or Starro that played this Clayface can't be played again by it.
      const busy = new Set(t!.resolving ?? [])
      const cands = t!.playedInsts.filter(c => baseId(c) !== 'clayface' && !busy.has(c))
      return ask(st, 'clayface', by, { [by]: {
        kind: 'choose', min: 1, max: 1, cards: [...new Set(cands)],
        text: 'Clayface: choose a card you played this turn to play again.',
      } }, { card: 'clayface', step: 'again', by })
    }
    case 'clayface/again': {
      const c = picked(cont, answers, by)[0]
      if (c) playBorrowed(st, by, c, resolvingInst(st, 'clayface'))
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
      for (const c of [...picked(cont, answers, by)].reverse()) playBorrowed(st, by, c, resolvingInst(st, cont.card))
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
      // A borrowed card stays on its owner's deck while it is played (playBorrowed), but on the table it has left it: a
      // borrowed X-Ray Vision, and any card still resolving, is not the top card, so the one under it is revealed (else a
      // borrowed X-Ray Vision revealed and played itself for ever).
      const self = resolvingInst(st, 'xRayVision')
      const busy = new Set([...(t?.resolving ?? []), ...(self ? [self] : [])])
      for (const f of foesOf(st, by)) {
        let top = topOfDeck(st, f)
        for (let k = 2; top && busy.has(top) && k <= busy.size + 1; k++) top = topCards(st, f, k)[k - 1] ?? null
        if (top && busy.has(top)) top = null
        if (top) show(st, f, top, 'xRayVision')
        if (top && !isType(top, 'location')) shown.push(top)
      }
      return ask(st, 'xRayVision', by, { [by]: {
        kind: 'choose', min: 0, max: 1, cards: shown, text: 'X-Ray Vision: you may play one of the revealed cards this turn; it goes back on its owner\'s deck.',
      } }, { card: 'xRayVision', step: 'play2', by })
    }
    case 'xRayVision/play2': {
      const c = picked(cont, answers, by)[0]
      if (c) playBorrowed(st, by, c, resolvingInst(st, 'xRayVision'))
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
        show(st, f, c, 'brainiac', isType(c, 'location') ? 'A Location: not played' : 'Played', 'hand')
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
      show(st, by, top, 'sinestro', isType(top, 'hero') ? 'A Hero: +3 Power, destroyed' : 'Into the hand', 'mainDeck')
      if (isType(top, 'hero')) { power(st, 3); destroy(st, by, top, 'mainDeck') } else { p!.hand.push(top); log(st, 'gain', by, top, undefined, { from: 'mainDeck' }) }
      return
    }

    // a borrowed play is done: the card that played it has finished resolving (playBorrowed)
    case '_resolved/done': {
      if (!t) return
      const r = t.resolving ?? []
      const i = r.lastIndexOf(cont.data?.inst as string)
      if (i >= 0) r.splice(i, 1)
      if (!r.length) delete t.resolving
      return
    }
    // ── An attack's defences ──
    case '_attack/defended': {
      const all = answersOf(cont, answers)
      const targets = dataList(cont, 'targets')
      const bullet: string[] = []
      const hits: string[] = []
      const more: [string, string][] = []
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
        else if (BN_DEFENSES.has(id) || wlInfo(id)?.defend) more.push([f, d])
      }
      for (const f of hits) logHit(st, f, (cont.data?.cardId as string) ?? '')
      const next: DcCont = { card: cont.data?.cardId as string, step: cont.data?.step as string, by, data: { ...(cont.data ?? {}), hits, answers: {} } }
      // Blackest Night's Defenses that surveil or take a card back, one defender after another, before the hit
      if (more.length && st.wol) return wolDefends(st, more, next)
      if (more.length) return void st.queue.unshift({ k: 'cont', cont: { card: '_bn', step: 'defend', by, data: { list: more, i: 0, after: next } } })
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
/** The Joker's First Appearance: who `pid` passes to, the first player on their left that it hit. A player who
 *  avoided it (a Defense) neither passes nor is given a card, so the pass goes on round to the next (the user,
 *  2026-11-14). `pid` itself when it hit nobody else. */
export function jokerLeftOf(st: DcState, pid: string, hits: string[]): string {
  return foesOf(st, pid).find(f => hits.includes(f)) ?? pid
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
      revealHands(st, hits, id, c => (cardOf(c).cost >= 1 ? 'Cost 1+' : undefined))
      return ask(st, id, '', each((_, p) => ({ kind: 'choose', min: 1, max: 1, cards: p.hand.filter(c => cardOf(c).cost >= 1),
        text: 'The Anti-Monitor appears: choose a card with cost 1 or more from your hand to add to the Line-Up.' })), goOn('fa2'))
    case 'antiMonitor/fa2':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) if (remove(P(st, f).hand, c)) { st.lineUp.push(c); log(st, 'pass', f, c) }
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
      // whose each card was, so the news can say what came back and what went where (the user couldn't tell, #277)
      const owner: Record<string, string> = {}
      for (const f of hits) {
        const cs = (all[f]?.cards ?? []).filter(c => remove(P(st, f).hand, c))
        counts.push([f, cs.length])
        pool.push(...cs)
        for (const c of cs) owner[c] = f
      }
      pool = shuffle(st, pool)
      for (const [f, n] of counts) for (const c of pool.splice(0, n)) { P(st, f).hand.push(c); log(st, 'swap', f, c, undefined, { victim: owner[c] }) }
      return
    }
    case 'captainCold/fa':
      for (const f of hits) P(st, f).heroDown = true
      if (hits.length) log(st, 'freeze', '')
      return
    case 'darkseid/fa':
      for (const f of hits) { const v = P(st, f).hand.find(c => isType(c, 'villain')); if (v) show(st, f, v, id, 'A Villain: no discard', 'hand') }
      return ask(st, id, '', each((_, p) => (p.hand.some(c => isType(c, 'villain')) ? null : {
        kind: 'choose', min: 2, max: 2, cards: [...p.hand], text: 'Darkseid appears: you have no Villain to reveal. Discard two cards.' })), goOn('fa2'))
    case 'darkseid/fa2':
    case 'sinestro/fa2':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) discardCard(st, f, c)
      return
    case 'deathstroke/fa':
      revealHands(st, hits, id, c => (isType(c, 'hero') ? 'Hero' : isType(c, 'superPower') ? 'Super Power' : isType(c, 'equipment') ? 'Equipment' : undefined))
      return ask(st, id, '', each((_, p) => ({ kind: 'choose', min: 1, max: 1, cards: [...p.hand, ...p.discard].filter(c => isType(c, 'hero', 'superPower', 'equipment')),
        text: 'Deathstroke appears: destroy a Hero, Super Power or Equipment in your hand or discard pile.' })), goOn('fa2'))
    case 'deathstroke/fa2':
      for (const [f, a] of Object.entries(answersOf(cont, answers))) for (const c of a.cards) { const from = takeFromPlayer(P(st, f), c); if (from) destroy(st, f, c, from) }
      return
    case 'joker/fa':
      // a player who avoided it is skipped: the rest pass among themselves, and one player alone has nobody to pass to
      if (hits.length < 2) return
      return ask(st, id, '', each((f, p) => ({ kind: 'choose', min: 1, max: 1, cards: [...p.hand],
        text: `The Joker appears: choose a card from your hand to put into ${P(st, jokerLeftOf(st, f, hits)).name}'s discard pile.` })), goOn('fa2'))
    case 'joker/fa2': {
      const all = answersOf(cont, answers)
      for (const f of hits) {
        const c = all[f]?.cards[0]
        const to = jokerLeftOf(st, f, hits)
        if (!c || to === f || !remove(P(st, f).hand, c)) continue
        P(st, to).discard.push(c)
        log(st, 'pass', f, c, to)
        if (cardOf(c).cost >= 1) gainWeakness(st, to, true)
      }
      return
    }
    case 'lexLuthor/fa': {
      const n = st.lineUp.filter(c => c && isType(c, 'villain')).length
      for (const f of hits) for (let i = 0; i < n; i++) gainWeakness(st, f)
      return
    }
    case 'parallax/fa':
      revealHands(st, hits, id, c => (cardOf(c).cost <= 2 ? 'Discarded' : undefined))
      for (const f of hits) {
        const p = P(st, f)
        for (const c of p.hand.filter(x => cardOf(x).cost <= 2)) discardCard(st, f, c)
      }
      return
    case 'sinestro/fa':
      revealHands(st, hits, id, c => (isType(c, 'hero') ? 'Hero' : undefined))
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

/** The end-of-turn draw: War of Light's Dredge asked first (a card in the pile may come back in a drawn card's place;
 *  none in War of Light Balanced, whose cards have no Dredge), then the new hand, then the refill. */
function endDraw(st: DcState, pid: string, n: number): void {
  if (wolDredgeAsk(st, pid, n, { card: '_turn', step: 'drawn', by: pid, data: { n } }, true)) return
  if (st.wol && wlbOn(st)) wlbEndDraw(() => drawRaw(st, pid, n))
  else drawRaw(st, pid, n)
  return turnStep(st, { card: '_turn', step: 'refill', by: pid })
}

function turnStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>) {
  const t = turnOf(st)
  const pid = t.pid
  const p = P(st, pid)
  switch (cont.step) {
    // Saltroad, Stash: keep one card from your hand for your next turn (not a Mirage: it goes back to its stack)
    case 'stash': {
      const cands = p.hand.filter(c => !isMirage(c))
      return ask(st, '_turn', pid, { [pid]: {
        kind: 'choose', min: 0, max: 1, cards: cands, verb: 'KEEP', from: 'srWaterskin',
        text: 'Stash: you may keep one card from your hand for your next turn. You then draw up to five.',
      } }, { card: '_turn', step: 'stashed', by: pid })
    }
    case 'stashed': {
      const keep = picked(cont, answers, pid)[0]
      if (keep && p.hand.includes(keep)) t.srStash = keep
      return turnStep(st, afterStash(st))
    }
    case 'topDeck': {
      const cands = topDeckChoices(st)
      // the card or hero behind the question: a Trident played, else Grundy's own line, else Aquaman
      const from = t.topDeck > 0 ? 'aquamansTrident' : cands.some(c => baseId(c) === 'solomonGrundy') && !heroOn(st, pid, 'aquaman') ? 'solomonGrundy' : 'aquaman'
      return ask(st, '_turn', pid, { [pid]: {
        kind: 'choose', min: 0, max: cands.length, cards: cands, from,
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
      // the Power made this turn, for the recap (Round A 3): what's left and what was spent
      // (War of Light: Parallax's last tithe first, and the Power made counts it but not banked Power paid in)
      if (st.wol) wolTithe(st)
      log(st, 'cleanup', pid, undefined, undefined, { power: st.wol ? wolMade(t) : t.power + (t.spent ?? 0) })
      // War of Light: a foe's cards Resurrected this turn go back to their Crypt, played or not
      wolReturnBorrowed(st, pid)
      // a Super-Villain's passive at the end of the turn (Superboy-Prime's Tantrum), before the cards go to the discard pile
      if (st.wol) wolTurnEnded(st, pid)
      const ras = t.played.filter(c => baseId(c) === 'rasAlGhul')
      // Saltroad: the Mirages go back to their stack; the card Stashed stays in hand
      if (srOn(st)) srReturnMirages(st, pid)
      const keep = t.srStash && p.hand.includes(t.srStash) ? t.srStash : undefined
      if (keep) remove(p.hand, keep)
      p.discard.push(...t.played.filter(c => !ras.includes(c)), ...p.hand)
      p.hand = keep ? [keep] : []
      t.played = []
      p.deck.push(...ras)
      const n = (st.wol ? passiveHandSize(st) ?? HAND_SIZE : HAND_SIZE) - (keep ? 1 : 0) + t.villains * (heroOn(st, pid, 'wonderWoman') ? 1 : 0)
      // War of Light Balanced: Recall, then the return at a reshuffle, then the draw (wlbDraw)
      if (st.wol && wlbOn(st)) return turnStep(st, { card: '_turn', step: 'wlbRecall', by: pid, data: { n } })
      return endDraw(st, pid, n)
    }
    case 'drawn':
      drawRaw(st, pid, wolDredgeTake(st, pid, picked(cont, answers, pid), (cont.data?.n as number) ?? HAND_SIZE))
      return turnStep(st, { card: '_turn', step: 'refill', by: pid })
    // War of Light Balanced, Recall N: instead of drawing a card, discard the top N cards of your deck and put the Recall
    // card from your pile into your hand (asked once, at this draw only; never a reshuffle for it)
    case 'wlbRecall': {
      const n = (cont.data?.n as number) ?? HAND_SIZE
      delete p.wlbRecalled
      const cards = wlbRecallCards(st, pid)
      const most = Math.min(n, wlbRecallMost(st, pid), cards.length)
      if (most <= 0) return turnStep(st, { card: '_turn', step: 'wlbReturn', by: pid, data: { n } })
      return ask(st, '_turn', pid, { [pid]: {
        kind: 'choose', min: 0, max: most, cards, verb: 'RECALL', from: cards[0],
        text: `Recall: instead of drawing a card, discard the top cards of your deck (the number on the card) and put it into your hand.${most > 1 ? ` Up to ${most}.` : ''}`,
      } }, { card: '_turn', step: 'wlbRecalled', by: pid, data: { n } })
    }
    case 'wlbRecalled': {
      let n = (cont.data?.n as number) ?? HAND_SIZE
      let k = 0
      for (const c of picked(cont, answers, pid).slice(0, wlbRecallMost(st, pid))) {
        const need = wlbRecallNeed(st, pid, c)
        if (n <= 0 || !p.discard.includes(c) || p.deck.length < need) continue
        // the discards may set off Madness: it waits for the start of the next turn (wolDiscarded)
        log(st, 'keyword', pid, c, undefined, { note: 'recall', count: need })
        wlbDid(st, pid, 'recall')
        wlbEndDraw(() => { for (const top of p.deck.slice(0, need)) discardCard(st, pid, top, 'deck', c) })
        remove(p.discard, c)
        p.hand.push(c)
        n -= 1
        k += 1
      }
      if (k) p.wlbRecalled = k
      return turnStep(st, { card: '_turn', step: 'wlbReturn', by: pid, data: { n } })
    }
    // the draw will reshuffle: Ember cards and Black Lantern sides may go back from the Crypt into the deck first
    case 'wlbReturn': {
      const n = (cont.data?.n as number) ?? HAND_SIZE
      // Eclipso on top: the Crypt stays shut, nothing comes back from it
      const cards = p.deck.length < n && p.discard.length && !wolSealed(st) ? wlbReturnCards(st, pid) : []
      if (!cards.length) return endDraw(st, pid, n)
      return ask(st, '_turn', pid, { [pid]: {
        kind: 'choose', min: 0, max: cards.length, cards, verb: 'RETURN', from: cards[0],
        text: 'Your deck is reshuffled for this draw: you may shuffle any of these back from your Crypt into it.',
      } }, { card: '_turn', step: 'wlbReturned', by: pid, data: { n } })
    }
    case 'wlbReturned': {
      const back = picked(cont, answers, pid).filter(c => wlbReturnCards(st, pid).includes(c) && remove(p.crypt ?? [], c))
      p.discard.push(...back)
      for (const c of back) log(st, 'keyword', pid, c, undefined, { note: 'returned' })
      return endDraw(st, pid, (cont.data?.n as number) ?? HAND_SIZE)
    }
    case 'refill': {
      // Lantern Ages: the structure erodes and the next Age is dealt in the sweep's and the refill's place
      const filled = st.wlAges ? agesEndTurn(st) : (wolSweep(st), refillLineUp(st))
      // Saltroad: the Road running out ends the game too (the round is played out), or a Line-Up nobody buys from stalls
      const roadOut = srOn(st) && !st.mainDeck.length
      // War of Light plays the round out (equal turns): the game ends on the seat before whoever went first
      const over = () => !st.wol || wolGameOver(st, pid)
      const next = () => void st.queue.unshift({ k: 'cont', cont: { card: '_turn', step: 'next', by: pid } })
      // in the last round an empty main deck no longer matters; the next Super-Villain is still turned over below
      if (st.wlFinal ? over() : (!filled || roadOut) && over()) return endGame(st)
      if (!st.wlAges) wolLineUpOrder(st)
      if (!st.svFaceUp) {
        if (!st.superVillains[0]) return over() ? endGame(st) : next()
        wlbSvPick(st)
        const top = st.superVillains[0]
        st.svFaceUp = true
        wlbSvReveal(st)
        log(st, 'reveal', '', top)
        st.queue.unshift({ k: 'cont', cont: { card: '_turn', step: 'next', by: pid } })
        if (cardOf(top).firstAppearance) attack(st, '', baseId(top), everyoneFrom(st, pid), 'fa')
        return
      }
      wlbSvTick(st)
      return void st.queue.unshift({ k: 'cont', cont: { card: '_turn', step: 'next', by: pid } })
    }
  }
}

// ── Defeating a Super-Villain ───────────────────────────────────────────────────────────────────────────────────

/** Into the discard pile; Atrocitus gives back the cards under the heroes, Captain Cold turns the heroes face up. */
function defeated(s: DcState, pid: string, sv: string) {
  if (s.wol) return wolDefeated(s, pid, sv)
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

/** The Flash: the first time a card tells you to draw each turn, one more, owed until the card has resolved
 *  (rulebook FAQ: Penguin). Revised (#273): +1 Power for each card played this turn that has you draw, once a card
 *  (a Location's draw, a Defense's and the end of the turn's don't count). */
function drew(st: DcState, pid: string, n: number, source?: string) {
  const t = st.turn
  if (!t || n <= 0 || !heroOn(st, pid, 'flash')) return
  if (!t.flashUsed) {
    t.flashUsed = true
    t.flashOwed = true
  }
  if (revisedIn(st) && source && t.playedInsts.includes(source) && !isType(source, 'location') && !bnMem(st, 'flash:' + source)) {
    bnBump(st, 'flash:' + source)
    t.power += 1
  }
}

function endTurnStep(st: DcState): DcCont {
  // Saltroad: Stash first, when there's a card to keep
  if (srOn(st) && P(st, turnOf(st).pid).hand.some(c => !isMirage(c))) return { card: '_turn', step: 'stash', by: turnOf(st).pid }
  return afterStash(st)
}

function afterStash(st: DcState): DcCont {
  return topDeckChoices(st).length ? { card: '_turn', step: 'topDeck', by: turnOf(st).pid } : { card: '_turn', step: 'cleanUp', by: turnOf(st).pid, data: { answers: {} } }
}

// ── Moves only the base set has ─────────────────────────────────────────────────────────────────────────────────

/** The Riddler's ability: pay 3 Power, gain the top card of the main deck. */
export function riddlerGain(st: DcState, pid: string): DcState | null {
  if (!canAct(st, pid) || !st.turn?.riddler || st.turn.power < 3 || !st.mainDeck.length) return null
  const s: DcState = clone(st)
  spend(s, 3)
  gain(s, pid, s.mainDeck.shift() as string, 'gain', { from: 'mainDeck' })
  return s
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

/** A Victory Point's price with Lex Luthor's extra while he's on top (null stays null: not for sale). */
const vpPlus = (st: DcState, n: number | null): number | null => (n === null ? null : n + (st.turn ? passiveVpPlus(st, st.turn.pid) : 0))

/** What a buy costs: as printed (core.ts's own sums), but for the revised Lasso of Truth in a Blackest Night game. */
function price(st: DcState, b: DcBuy): number | null {
  const lasso = revisedPrice(st, b)
  if (lasso !== null) return lasso
  // Lantern Ages: no Victory Points, and no more than the turn's takes from the structure
  if (st.wlAges && b.from === 'kick') return null
  if (st.wlAges && b.from === 'lineUp' && agesTakesLeft(st) <= 0) return null
  if (b.from === 'kick') return st.kicks.length ? (st.wol ? vpPlus(st, vpPriceNow(st, cardOf(st.kicks[st.kicks.length - 1]).cost)) : cardOf(st.kicks[st.kicks.length - 1]).cost) : null
  // War of Light, Nekron's Open Graves: a card out of any Crypt
  if (b.from === 'crypt') return st.wol ? passiveCryptPrice(st, b.owner, b.inst) : null
  // Saltroad: a card from your own Reserve, at its cost
  if (b.from === 'reserve') return srOn(st) && st.turn && (P(st, st.turn.pid).srReserve ?? []).includes(b.inst) ? cardOf(b.inst).cost : null
  if (b.from === 'superVillain') {
    const top = st.superVillains[0]
    // Saltroad: a Calamity also takes its Omen toll; without the Omens it can't be beaten
    if (top && st.turn && (P(st, st.turn.pid).srOmen ?? 0) < srToll(st, top)) return null
    const extra = st.wol && st.turn ? wolSvExtra(st, st.turn.pid).n : 0
    // War of Light Balanced: while he Reigns he can't be beaten
    if (wlbSvLocked(st)) return null
    return top && st.svFaceUp ? Math.max(0, (wlbSvPriceNow(st) ?? (st.wol ? passiveSvBase(st) : null) ?? cardOf(top).cost) + extra - (st.turn?.svDiscount ?? 0)) : null
  }
  return st.lineUp.includes(b.inst) && b.inst ? Math.max(0, cardOf(b.inst).cost + (st.wol ? passiveLinePlus(st, b.inst) : 0)) : null
}

export const BASE_RULES: DcRules = {
  setup, play, step, defeated, drew, endTurn: endTurnStep, staysInPlay: bnStays,
  // Blackest Night's, or War of Light's (each checks its own flag)
  discarded: (st, pid, inst, from) => { bnDiscarded(st, pid, inst, from); wolDiscarded(st, pid, inst, from) },
  buried: (st, pid, inst, from) => bnBuried(st, pid, inst, from) || wolBuried(st, pid, inst, from),
  destroyedBy: (st, pid, inst, from) => { bnDestroyed(st, pid, inst, from); wolDestroyed(st, pid, inst, from) },
  began: (st, pid) => { bnBegan(st, pid); wolBegan(st, pid) },
  gained: (st, pid, inst) => wolGained(st, pid, inst),
  // Saltroad: a card marked Caravan only can only be hitched
  canPlay: (st, _pid, inst) => !wolLocked(st) && !(srOn(st) && caravanOnly(inst)),
  defenses: (st, pid) => P(st, pid).hand.filter(c => cardOf(c).defense),
  price,
  tieOnCards: false,
  peeks: new Set(['nthMetal', 'powerRing', 'xRayVision', 'twoFace']),
}
