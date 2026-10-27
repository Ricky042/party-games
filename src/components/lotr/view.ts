// Duel for Middle-earth: what the screens say about a card, a Landmark or a token (spec F, R1–R3; sentence case).
import type { Card, LotrState, Region, Skill, Slot } from '../../types/lotr'
import { CARDS, LANDMARKS, REGION_NAMES, TOKENS } from '../../data/lotrCards'
import { cardPrice, isAvailable, landmarkPrice, revealsIfTaken } from '../../utils/lotrLogic'

export const SKILL_NAME: Record<Skill, string> = { ruse: 'Ruse', strength: 'Strength', courage: 'Courage', knowledge: 'Knowledge', leadership: 'Leadership' }
export const RACE_NAME = { elves: 'Elves', ents: 'Ents', hobbits: 'Hobbits', humans: 'Humans', dwarves: 'Dwarves', wizards: 'Wizards', eagle: 'Eagle' } as const
export const CHAIN_NAME: Record<string, string> = {
  horse: 'horse', tankard: 'tankard', fish: 'fish', horseshoe: 'horseshoe', pot: 'cooking pot', anvil: 'anvil', harp: 'harp', bow: 'bow',
  helmet: 'helmet', sword: 'sword', chest: 'treasure chest', campfire: 'campfire', scroll: 'scroll', acorn: 'acorn', map: 'map', orcHelm: 'orc helm', axe: 'axe',
}
export const CHAPTER_ROMAN = ['', 'I', 'II', 'III'] as const
const COLOUR_KIND = { grey: 'A Skill card', yellow: 'A Coin card', blue: 'A Quest card', green: 'A Race card', red: 'A Units card', purple: 'A Maneuver card' } as const

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** The card's name in the reads ("2 rings", "Strength", "Humans"). Cards have no printed names. */
export function cardTitle(c: Card): string {
  switch (c.colour) {
    case 'grey': return c.choice ? c.choice.map(s => SKILL_NAME[s]).join(' / ') : list((c.gives ?? []).map(s => SKILL_NAME[s]))
    case 'yellow': return plural(c.gain ?? 0, 'coin')
    case 'blue': return plural(c.rings ?? 0, 'ring')
    case 'green': return RACE_NAME[c.race ?? 'elves']
    case 'red': return plural(c.units ?? 0, 'unit')
    case 'purple': return '3 maneuvers'
  }
}
export const cardKind = (c: Card) => `${COLOUR_KIND[c.colour]}, chapter ${CHAPTER_ROMAN[c.chapter]}`

const MANEUVER_TEXT = { move: 'move one of your units to a neighbouring Region', loseCoin: 'your opponent loses a coin', removeUnit: 'remove an enemy unit' } as const

/** What playing it does, in one sentence (R1 row 1). */
export function cardEffect(c: Card, fellowship: boolean): string {
  switch (c.colour) {
    case 'grey': return c.choice
      ? `Each turn, one of ${list(c.choice.map(s => SKILL_NAME[s]))}: your choice when you pay.`
      : `Gives ${list((c.gives ?? []).map(s => SKILL_NAME[s]))} every turn, to pay for cards and Landmarks.`
    case 'yellow': return `Take ${plural(c.gain ?? 0, 'coin')} from the reserve.`
    case 'blue': return fellowship
      ? `Frodo and Sam walk ${plural(c.rings ?? 0, 'step')} towards Mount Doom.`
      : `The Nazgûl close ${plural(c.rings ?? 0, 'step')} on Frodo and Sam.`
    case 'green': return `A ${RACE_NAME[c.race ?? 'elves']} symbol: two of a Race, or three different, bring an Alliance.`
    case 'red': return `Place ${plural(c.units ?? 0, 'unit')} in ${REGION_NAMES[(c.regions ?? ['gondor'])[0]]} or ${REGION_NAMES[(c.regions ?? ['gondor', 'mordor'])[1]]}.`
    case 'purple': return `In order: ${(c.maneuvers ?? []).map(m => MANEUVER_TEXT[m]).join('; ')}.`
  }
}

/** The cost line against what you have (R1 row 2). */
export function costSentence(st: LotrState, pid: string, c: Card): { text: string; good: string | null } {
  const p = cardPrice(st, pid, c)
  if (p.chained) return { text: `You hold the ${CHAIN_NAME[c.chainFrom ?? ''] ?? 'chain'}.`, good: 'It costs nothing.' }
  const parts: string[] = []
  if (c.coins) parts.push(plural(c.coins, 'coin'))
  if (c.skills?.length) parts.push(list(c.skills.map(s => SKILL_NAME[s])))
  if (!parts.length) return { text: 'No cost.', good: 'Free.' }
  const head = `Costs ${parts.join(' and ')}.`
  if (p.total === 0) return { text: head, good: 'Your grey cards cover it, so it is free.' }
  if (!p.missing) return { text: head, good: null }
  const lack = p.missing ? `You lack ${plural(p.missing, 'skill')}` : ''
  return { text: `${head} ${lack}${lack && c.coins ? ', plus its coins' : ''}${lack || c.coins ? ':' : ''}`, good: `${plural(p.total, 'coin')}.` }
}

/** Available, face-up cards, left to right as they lie in the layout (the order the front row shows). */
export function frontSlots(st: LotrState): { slot: Slot; i: number }[] {
  return st.layout.map((slot, i) => ({ slot, i })).filter(({ slot, i }) => isAvailable(st, i) && slot.faceUp)
    .sort((a, b) => a.slot.x - b.slot.x || a.slot.row - b.slot.row)
}

/** The card the tray selects first: the first free one, else the cheapest (G). */
export function preselect(st: LotrState, pid: string): number | null {
  const fr = frontSlots(st)
  if (!fr.length) return null
  const priced = fr.map(f => ({ i: f.i, t: cardPrice(st, pid, CARDS[f.slot.cardId]).total }))
  return (priced.find(p => p.t === 0) ?? [...priced].sort((a, b) => a.t - b.t)[0]).i
}

export const reveals = revealsIfTaken

export function landmarkSentences(st: LotrState, pid: string, id: string): { places: string; cost: string; total: number; short: number } {
  const lm = LANDMARKS[id]
  const p = landmarkPrice(st, pid, id)
  const extra: string[] = []
  for (const e of lm.effects) {
    if (e.kind === 'fromDiscard') extra.push('then take every card in the discard, choose one and play it for free')
    if (e.kind === 'moves') extra.push(`then make ${plural(e.n, 'movement')}`)
    if (e.kind === 'coins') extra.push(`take ${e.n} coins`)
    if (e.kind === 'raceTokens') extra.push('then take the top two Alliance tokens of a Race of your choice and keep one')
    if (e.kind === 'discardGrey') extra.push("then discard one of your opponent's grey cards")
    if (e.kind === 'quest') extra.push(`and moves ${plural(e.n, 'step')} on the Quest`)
  }
  const places = `Places a fortress in ${REGION_NAMES[lm.region]}${lm.units ? ` and ${plural(lm.units, 'unit')} there` : ''}${extra.length ? `, ${extra.join(', ')}` : ''}.`
  const skills = list(lm.skills.map(s => SKILL_NAME[s]))
  const cost = `Costs ${skills}, plus 1 coin for each fortress you already have${lm.costConfirmed ? '' : ' (cost not yet checked against the printed tile)'}.`
  return { places, cost, total: p.total, short: Math.max(0, p.total - st.players[pid].coins) }
}

export const tokenText = (id: keyof typeof TOKENS) => TOKENS[id].text
export const regionName = (r: Region) => REGION_NAMES[r]
