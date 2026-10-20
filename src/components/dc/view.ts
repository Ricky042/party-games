// What the DC screens show, from the engine's state: card faces, prompt wording, attack wording. No rules here: the
// engine (utils/dcLogic.ts) decides; this only names things for the design's components.
import type { DcPrompt, DcState } from '../../types/dc'
import type { CardFaceData, HeroId } from './types'
import type { Seat } from './PlayerStrip'
import { dcCard, dcHero } from '../../data/dcCards'
import { baseId, printedPower } from '../../utils/dcLogic'

/** A card's printed text on one line. Tiles and rows drop a Location's first sentence (it's the same on all five). */
export function textOf(id: string, short = false): string {
  const lines = dcCard(id).text.split('\n')
  const kept = short && dcCard(id).type === 'location' ? lines.filter(l => l.startsWith('Ongoing')).map(l => l.replace(/^Ongoing: /, '')) : lines
  return kept.join(' ') || (id === 'vulnerability' ? 'Does nothing.' : '')
}

/** A face for an instance (`kick#3`) or a card id. `short` for tiles and rows. */
export function faceOf(instOrId: string, short = true): CardFaceData {
  const c = dcCard(baseId(instOrId))
  return {
    id: c.id, name: c.name, type: c.type, cost: c.cost, vp: c.vp ?? '*', text: textOf(c.id, short),
    ...(c.superVillain ? { superVillain: true } : {}),
    ...(printedPower(c.id) !== undefined ? { power: printedPower(c.id) } : {}),
  }
}

export const heroName = (id: string) => (id ? dcHero(id).name : '')
export const heroText = (id: string) => (id ? dcHero(id).text.replace(/^You go first\.\n/, '') : '')

/** The seats for the player strip, from `me`'s point of view. */
export function seatsOf(st: DcState, me: string, isAway: (id: string) => boolean): Seat[] {
  return st.seatOrder.filter(id => st.players[id]).map(id => {
    const p = st.players[id]
    return {
      id, name: p.name, initial: (p.name.trim()[0] ?? '?').toUpperCase(),
      ...(p.hero ? { hero: p.hero as HeroId, heroName: heroName(p.hero) } : {}),
      isYou: id === me, isTurn: st.turn?.pid === id, away: isAway(id), heroFaceDown: !!p.heroDown,
    }
  })
}

/** The word a chosen card is stamped with, and the verb in the count bar, for each prompt (by the card asking). */
export function actOf(pr: DcPrompt): { stamp: string; verb: string } {
  const fa = pr.by === ''
  const id = pr.cardId
  const destroy = { stamp: 'DESTROY', verb: 'DESTROY' }
  const discard = { stamp: 'DISCARD', verb: 'DISCARD' }
  const take = { stamp: 'KEEP', verb: 'TAKE' }
  const play = { stamp: 'PLAY', verb: 'PLAY' }
  const give = { stamp: 'GIVE', verb: 'GIVE' }
  if (fa) {
    if (id === 'darkseid' || id === 'sinestro') return discard
    if (id === 'deathstroke') return destroy
    return give // The Anti-Monitor, Brainiac, The Joker
  }
  switch (id) {
    case 'bane': case 'penguin': return discard
    case 'darkKnight': case 'robin': case 'batSignal': return take
    case 'emeraldKnight': case 'clayface': case 'starro': case 'xRayVision': return play
    case 'cheetah': case 'deathstroke': return { stamp: 'GAIN', verb: 'GAIN' }
    case 'zatannaZatara': return { stamp: 'BOTTOM', verb: 'PUT UNDER' }
    case 'harleyQuinn': case '_turn': return { stamp: 'ON TOP', verb: 'PUT ON TOP' }
    default: return destroy
  }
}

/** The card asking, for the top of a choice: the Super-Villain or card's id ('_turn' has none). */
export const askingCardOf = (pr: DcPrompt) => (pr.cardId === '_turn' ? 'aquamansTrident' : pr.cardId)

/** What a defence does, said on its row (S4). */
export function defenseLine(inst: string, attackName: string): string {
  switch (baseId(inst)) {
    case 'blueBeetle': return `Reveal it to stop ${attackName}. It stays in your hand.`
    case 'lassoOfTruth': return `Discard it to stop ${attackName}, then draw a card.`
    case 'superSpeed': case 'capeAndCowl': return `Discard it to stop ${attackName}, then draw two cards.`
    case 'bulletproof': return `Discard it to stop ${attackName}, draw a card, and you may destroy a card in your discard pile.`
    default: return `Stops ${attackName}.`
  }
}

/** What taking an attack costs, for the TAKE IT button. */
export function takeItLine(cardId: string, fa: boolean, st: DcState): string {
  if (fa) {
    switch (cardId) {
      case 'antiMonitor': return 'GIVE A CARD TO THE LINE-UP'
      case 'atrocitus': return 'LOSE A RANDOM CARD'
      case 'blackManta': return 'DISCARD YOUR TOP CARD'
      case 'brainiac': return 'SWAP TWO CARDS'
      case 'captainCold': return 'YOUR HERO FREEZES'
      case 'darkseid': return 'DISCARD 2'
      case 'deathstroke': return 'DESTROY A CARD'
      case 'joker': return 'PASS A CARD LEFT'
      case 'lexLuthor': {
        const n = st.lineUp.filter(c => c && dcCard(baseId(c)).type === 'villain').length
        return n ? `GAIN ${n} WEAKNESS${n > 1 ? 'ES' : ''}` : 'NOTHING HAPPENS'
      }
      case 'parallax': return 'DISCARD CHEAP CARDS'
      case 'sinestro': return 'DISCARD FOR HEROES'
    }
  }
  switch (cardId) {
    case 'bane': return 'DISCARD A CARD'
    case 'harleyQuinn': return 'A STARTER ON YOUR DECK'
    case 'poisonIvy': return 'DISCARD YOUR TOP CARD'
    case 'scarecrow': return 'GAIN A WEAKNESS'
    case 'starro': return 'DISCARD YOUR TOP CARD'
  }
  return ''
}

/** The attack's words: a card's "Attack:" line, or a Super-Villain's First Appearance. */
export function attackText(cardId: string, fa: boolean): string {
  const c = dcCard(cardId)
  if (fa) return (c.firstAppearance ?? '').replace(/\bhis\b/g, 'their').replace(/\bhe\b/g, 'they')
  const line = c.text.split('\n').find(l => l.startsWith('Attack:')) ?? c.text
  return line.replace(/^Attack: /, '').replace(/\bhis\b/g, 'their')
}

/** "Sam (Batman)" */
export function playerLabel(st: DcState, pid: string): string {
  const p = st.players[pid]
  if (!p) return ''
  return p.hero ? `${p.name} (${heroName(p.hero)})` : p.name
}

/** One line for something that happened, for the watching screen's live line. */
export function logLine(st: DcState, e: DcState['log'][number]): string {
  const who = st.players[e.by]?.name ?? ''
  const card = e.card ? dcCard(baseId(e.card)).name : ''
  switch (e.kind) {
    case 'play': return `${who} played ${card}.`
    case 'buy': return `${who} bought ${card}.`
    case 'gain': return `${who} gained ${card}.`
    case 'defeat': return `${who} defeated ${card}!`
    case 'destroy': return `${who} destroyed ${card}.`
    case 'attack': return `${who} attacked with ${card}.`
    case 'defend': return `${who} blocked with ${card}.`
    case 'hit': return `${who} took it.`
    case 'reveal': return e.by ? `${who} revealed ${card}.` : `New Super-Villain: ${card}.`
    case 'turn': return `${who}'s turn.`
    case 'end': return 'The end.'
    case 'draw': return `${who} drew ${e.count ?? 1} card${(e.count ?? 1) > 1 ? 's' : ''}.`
    case 'discard': return `${who} discarded ${card}.`
    case 'shuffle': return `${who} shuffled their discard pile.`
    case 'topdeck': return `${who} put ${card || 'a card'} on top of their deck.`
    case 'cleanup': return `${who} ended their turn.`
    case 'refill': return 'The Line-Up refilled.'
    case 'freeze': return 'Captain Cold froze every hero.'
    case 'thaw': return 'The heroes thawed.'
    case 'undo': return `${who} took a move back.`
    case 'show': return `${e.source ? dcCard(baseId(e.source)).name + ': ' : ''}${who}'s top card is ${card}${e.note ? ' (' + e.note.toLowerCase() + ')' : ''}.`
    case 'tuck': return `Atrocitus put a card from ${who}'s hand under their hero.`
    case 'untuck': return `${who}'s card from under their hero went back on top of their deck.`
    case 'seal': return `${who} Sealed ${card}.`
    case 'transform': return `${who} Transformed ${card} into ${e.to ? dcCard(e.to).name : 'nothing'}.`
    case 'revert': return `${who}'s ${card} Reverted${e.to ? ' into ' + dcCard(e.to).name : ''}.`
    case 'surge': return `${card} Surged into the Line-Up.`
    case 'return': return `${who} returned a Weakness to its stack.`
    case 'control': return `${who} took control of ${card} until the end of the turn.`
    case 'pick': return `${who} chose ${e.to ? heroName(e.to) : 'a character'}.`
  }
}
