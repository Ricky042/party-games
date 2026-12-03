// Last Light's foes acting: a Reaction (the foe's printed Attack, every round, on every player who takes it) and a
// Super-Villain's First Appearance. The host's phone runs these on each player in turn, between rounds.
import { llFoe } from '../../data/llFoes'
import type { WlColour } from '../../data/dcWolCards'
import type { LlFoeOp, LlPlayer } from '../../types/lastLight'
import { cardOf, deliriumCount, destroyCard, nextRand, type LlEnv } from './ops'
import { WEAKNESS, PUNCH, VULNERABILITY } from '../../data/dcCards'

/** A new Weakness into the player's discard pile. */
export function gainWeakness(p: LlPlayer) {
  p.discard.push(`${WEAKNESS.id}#${p.seatIndex}w${p.made}`)
  p.made++
}

const topOf = (p: LlPlayer): string | undefined => p.deck[0]

/** One of a foe's ops on one player. */
export function foeOp(p: LlPlayer, _env: LlEnv, op: LlFoeOp) {
  switch (op.k) {
    case 'weakness': gainWeakness(p); return
    case 'weaknessIfCommander': if (p.cmdCalled) gainWeakness(p); return
    case 'weaknessUnlessDelirium': if (deliriumCount(p) < op.n) gainWeakness(p); return
    case 'mill': for (let i = 0; i < op.n && p.deck.length; i++) p.discard.push(p.deck.shift()!); return
    case 'discardRandom':
      for (let i = 0; i < op.n && p.hand.length; i++) {
        const [r, s] = nextRand(p.seed); p.seed = s
        p.discard.push(...p.hand.splice(Math.floor(r * p.hand.length), 1))
      }
      return
    case 'destroyTopIfCost': {
      const top = topOf(p)
      if (!top) return
      if (cardOf(top).cost >= 1) destroyCard(p, top, true)
      else p.discard.push(p.deck.shift()!)
      return
    }
    case 'topdeckStarter': {
      // their choice: the Punch, the better card to draw again
      const i = [PUNCH.id, VULNERABILITY.id].map(id => p.discard.findIndex(c => c.startsWith(id + '#'))).find(x => x >= 0)
      if (i === undefined) return
      p.deck.unshift(...p.discard.splice(i, 1))
      return
    }
    case 'topdeckHand': {
      if (!p.hand.length) return
      if (p.hand.length === 1) { p.deck.unshift(p.hand.shift()!); return }
      // a choice: answered on the player's phone before they play
      p.ask = { kind: 'topdeck', cards: [...p.hand], min: 1, max: 1, src: '', title: 'Put a card from your hand on top of your deck' }
      return
    }
    case 'discardOrWeakness': {
      if (!p.hand.length) { gainWeakness(p); return }
      const cheapest = [...p.hand].sort((a, b) => cardOf(a).cost - cardOf(b).cost)[0]
      p.hand.splice(p.hand.indexOf(cheapest), 1); p.discard.push(cheapest)
      return
    }
    case 'destroyHighest': {
      if (!p.hand.length) return
      const top = [...p.hand].sort((a, b) => cardOf(b).cost - cardOf(a).cost)[0]
      destroyCard(p, top, true)
      return
    }
    default: return  // Ongoing cards and Locations are not in this slice
  }
}

/** Every op of a foe's Reaction (and its riders'), on one player who takes it. */
export function takeReaction(p: LlPlayer, env: LlEnv, foes: string[]) {
  for (const id of foes) for (const op of llFoe(id).reaction) foeOp(p, env, op)
}

/** A Super-Villain's First Appearance, on one player. */
export function firstAppearance(p: LlPlayer, env: LlEnv, foe: string) {
  for (const op of llFoe(foe).fa ?? []) foeOp(p, env, op)
}

/** The colours a foe's Bonds call for: LIGHT's Corps, and each keyword's own (the Line-Up answers with them). */
const KEYWORD_COLOUR: Partial<Record<string, WlColour>> = { madness: 'yellow', undying: 'black', devour: 'red', resurrect: 'white', mill: 'blue', delirium: 'violet' }
export function foeColours(foe: string): WlColour[] {
  const s = new Set<WlColour>()
  for (const b of llFoe(foe).bonds) {
    if (b.colour) s.add(b.colour)
    const k = KEYWORD_COLOUR[b.k]
    if (k) s.add(k)
  }
  const own = cardOf(foe).wl?.colour
  if (!s.size && own) s.add(own)
  return [...s]
}
