// Wingspan Pocket: what the screens ask of the state (no rules here; those are wingspanLogic.ts). Pure.
import type { WingspanLogEntry, WingspanState, WingspanTask } from '../../types/wingspan'
import { FOOD_LABEL, aOrAn, birdOf, foodsOf, pokemonName } from './cards'
import { canAfford } from './cost'
import type { Atom } from './powers'
import { isGreen, powerSentence } from './powers'
import type { WingspanAnswer } from './wingspanLogic'
import {
  PARTY_MAX, anyoneStarting, currentPowerAt, drawPicks, effectiveAtom, eggTargets, greensFor, legalAnswers,
  matchingFoodDecks, powerOf, taskAnswers,
} from './wingspanLogic'

export type WingspanAction =
  | 'chooseStart' | 'play' | 'draw' | 'clearFood' | 'eggs' | 'pass' | 'activate' | 'skipPower' | 'endTurn' | 'answer' | 'copyGreen'

const name = (st: WingspanState, pid: string) => st.players[pid]?.name ?? 'Someone'
const itemName = (cardId: string) => foodsOf(cardId).map(f => FOOD_LABEL[f]).join('/')

/** The Pokémon in the player's Bag they could catch now, by Bag place. */
export function playableBag(st: WingspanState, pid: string): number[] {
  const p = st.players[pid]
  if (!p || p.party.length >= PARTY_MAX) return []
  const g = greensFor(st, pid)
  return p.bag.map((c, i) => (c.side === 'bird' && canAfford(p, i, g) ? i : -1)).filter(i => i >= 0)
}

/** Green Abilities in other Parties the player's Lyrebird could copy this turn. */
export function copyableGreens(st: WingspanState, pid: string): { owner: string; at: number }[] {
  const t = st.turn
  if (st.phase !== 'playing' || t?.player !== pid || t.copiedGreen) return []
  if (!st.players[pid]?.party.some(m => powerOf(m.card)?.kind === 'copyGreen')) return []
  return st.seatOrder.filter(id => id !== pid).flatMap(owner =>
    (st.players[owner]?.party ?? []).map((m, at) => ({ owner, at, e: powerOf(m.card) }))
      .filter(x => x.e && isGreen(x.e) && x.e.kind !== 'copyGreen').map(({ owner: o, at }) => ({ owner: o, at })))
}

/**
 * Why an action can't be taken now, in one sentence; null when it can.
 */
export function whyDisabled(st: WingspanState, pid: string, action: WingspanAction): string | null {
  if (st.phase === 'lobby') return 'The game hasn\'t started.'
  if (st.phase === 'ended') return 'The game is over.'
  const me = st.players[pid]
  if (!me) return 'You aren\'t at this table.'
  const t = st.turn!
  if (action === 'chooseStart') return me.starting?.length ? null : 'You have already picked your starting Pokémon.'
  if (anyoneStarting(st)) return me.starting?.length ? 'Pick your two starting Pokémon first.' : 'Waiting for everyone to pick their starting Pokémon.'
  if (action === 'answer') {
    if (!t.pending) return 'Nothing is waiting for an answer.'
    return t.pending.who === pid ? null : `Waiting for ${name(st, t.pending.who)}.`
  }
  if (t.player !== pid) return `It's ${name(st, t.player)}'s turn.`
  if (action === 'copyGreen') {
    if (t.copiedGreen) return 'You have already copied an Ability this turn.'
    return copyableGreens(st, pid).length ? null : 'There is no Ability in another Party to copy.'
  }
  if (t.pending) return t.pending.who === pid ? 'Answer the Move\'s question first.' : `Waiting for ${name(st, t.pending.who)}.`
  const actionStep = t.step === 'action'
  switch (action) {
    case 'play':
      if (!actionStep || t.action) return 'You have already taken your action this turn.'
      if (me.party.length >= PARTY_MAX) return 'Your Party is full.'
      if (!me.bag.some(c => c.side === 'bird')) return 'There are no Pokémon in your Bag.'
      return playableBag(st, pid).length ? null : 'You can\'t pay for any Pokémon in your Bag.'
    case 'draw':
      if (!actionStep || (t.action && t.action !== 'draw')) return 'You have already taken your action this turn.'
      return drawPicks(st).length ? null : 'There is nothing left to draw.'
    case 'clearFood':
      if (!actionStep || (t.action && t.action !== 'draw')) return 'You can only clear the items while drawing.'
      return matchingFoodDecks(st).length >= 3 ? null : 'Fewer than 3 face-up items are the same.'
    case 'eggs':
      if (!actionStep || t.action) return 'You have already taken your action this turn.'
      return eggTargets(me).length ? null : 'Every card is full of eggs.'
    case 'pass':
      if (!actionStep || t.action) return 'You have already taken your action this turn.'
      return playableBag(st, pid).length || drawPicks(st).length || eggTargets(me).length ? 'You still have an action you can take.' : null
    case 'activate':
    case 'skipPower':
      if (actionStep) return 'Take your action first.'
      if (t.queue.length) return 'A Move is still being used.'
      return currentPowerAt(st) >= 0 ? null : 'There are no more Moves to use this turn.'
    case 'endTurn':
      if (actionStep) return t.action === 'draw' ? 'Draw your second card first.' : 'Take your action first.'
      return t.queue.length ? 'A Move is still being used.' : null
  }
  return null
}

/** Every action the player could take now. */
export function legalActions(st: WingspanState, pid: string): WingspanAction[] {
  const all: WingspanAction[] = ['chooseStart', 'play', 'draw', 'clearFood', 'eggs', 'pass', 'activate', 'skipPower', 'endTurn', 'answer', 'copyGreen']
  return all.filter(a => whyDisabled(st, pid, a) === null)
}

const forAtom = (a: Atom): string => {
  switch (a.kind) {
    case 'draw':
      if (a.what === 'bird') return 'Choose a Pokémon in the Tall Grass to take.'
      if (a.what === 'card') return 'Choose a Pokémon or a deck to draw from.'
      return a.what === 'any' ? 'Choose a deck to draw an item from.' : `Choose a deck showing ${FOOD_LABEL[a.what]} to draw from.`
    case 'tuck':
      return a.what === 'bird' ? 'Choose a Pokémon in your Bag to train here.'
        : a.what === 'card' ? 'Choose any card in your Bag to train here.'
          : `Choose ${a.what === 'any' ? 'an item' : aOrAn(FOOD_LABEL[a.what])} in your Bag to train here.`
    case 'discard':
      return a.what === 'egg' ? 'Choose an egg to remove.'
        : a.what === 'bird' ? 'Choose a Pokémon in your Bag to discard.'
          : `Choose ${a.what === 'any' ? 'an item' : aOrAn(FOOD_LABEL[a.what])} in your Bag to discard.`
    case 'gain': return `Choose ${a.what === 'any' ? 'an item' : aOrAn(FOOD_LABEL[a.what])} in the discard pile to take.`
    case 'layEgg': return a.where === 'this' ? 'Lay an egg on this Pokémon?' : 'Choose where to lay an egg.'
    case 'hunt': return `Battle: choose a deck to reveal (under ${a.under} cm is trained here).`
  }
}

export interface PendingPrompt {
  /** who answers */
  who: string
  /** the card whose Move is asking */
  card: string
  /** the question in one sentence */
  text: string
  /** its answers (skipping last) for the one who answers; empty for anyone else */
  answers: WingspanAnswer[]
}

/** What the pending choice is asking, or null. */
export function pendingPrompt(st: WingspanState, pid: string): PendingPrompt | null {
  const task: WingspanTask | undefined = st.turn?.pending
  if (!task) return null
  const g = greensFor(st, task.who)
  let text: string
  switch (task.t) {
    case 'option': text = `Choose one: ${(task.options ?? []).map((_, i) => String.fromCharCode(65 + i)).join(' or ')}.`; break
    case 'pay': text = `Pay to use the Move: ${forAtom(effectiveAtom(task.atoms![0], g)).replace(/\.$/, '')}${task.atoms!.length > 1 ? ' (or the other cost)' : ''}.`; break
    case 'atom': text = forAtom(effectiveAtom(task.atoms![0], g)); break
    case 'allDeck': text = 'Choose a deck: every player takes its top card in turn, you first.'; break
    case 'copyOwn': text = 'Choose another of your Pokémon whose Move to use.'; break
    case 'copyRight': text = `Choose a Move in ${name(st, rightOf(st, task.who))}'s Party to use.`; break
  }
  return { who: task.who, card: task.card, text, answers: task.who === pid ? legalAnswers(st, pid) : [] }
}

const rightOf = (st: WingspanState, pid: string) => {
  const n = st.seatOrder.length
  return st.seatOrder[(st.seatOrder.indexOf(pid) + n - 1) % n]
}

/** An answer for the pending task chosen without asking (the host passing over an away player's question, or a
 *  test driver): the first legal one, or skipping when there's none. */
export function autoAnswer(st: WingspanState): WingspanAnswer | null {
  const task = st.turn?.pending
  if (!task) return null
  return taskAnswers(st, task)[0] ?? { kind: 'skip' }
}

/** The teaching sentence for a card's power. */
export const cardPowerText = (cardId: string) => { const e = powerOf(cardId); return e ? powerSentence(e) : '' }

/** A log entry as a line of text. */
export function logLine(st: WingspanState, e: WingspanLogEntry): string {
  const who = e.p ? name(st, e.p) : 'The table'
  const poke = e.c ? pokemonName(e.c) : ''
  switch (e.k) {
    case 'play': return `${who} caught ${poke}.`
    case 'draw': return `${who} took ${poke}.`
    case 'drawFood': return `${who} drew ${e.c ? aOrAn(itemName(e.c)) : 'an item'}.`
    case 'eggs': return `${who} laid ${e.n === 1 ? 'an egg' : `${e.n ?? 0} eggs`}.`
    case 'pass': return `${who} had no action to take.`
    case 'clear': return `${who} cleared ${e.n ?? 3} matching items from the decks.`
    case 'power': return `${who} used ${poke}'s Move.`
    case 'skipPower': return `${who} passed over ${poke}'s Move.`
    case 'tuck': return `${who} trained a card behind ${poke}.`
    case 'huntWin': return `${who} won a Battle against ${poke}.`
    case 'huntMiss': return `${who} lost a Battle: ${poke} got away.`
    case 'layEgg': return `${who} laid an egg${e.n === -1 ? ' in Day Care' : ''}.`
    case 'discard': return e.n === -1 ? `${who} removed an egg.` : `${who} discarded ${e.c && birdOf(e.c) ? aOrAn(itemName(e.c)) : 'a card'}.`
    case 'gain': return `${who} took ${e.c ? aOrAn(itemName(e.c)) : 'an item'} from the discard pile.`
    case 'copyGreen': return `${who} copied ${poke}'s Ability.`
    case 'final': return e.n === 1 ? 'The decks have run dry: this is the final round.' : `${who} has a full Party: this is the final round.`
    case 'reshuffle': return `Deck ${(e.n ?? 0) + 1} ran out and was rebuilt.`
    case 'end': return 'The game is over.'
    case 'skipTurn': return `${who}'s turn was passed over.`
  }
}

/** The log, newest last, as lines. */
export const logLines = (st: WingspanState) => st.log.map(e => logLine(st, e))
