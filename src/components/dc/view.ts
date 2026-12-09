// What the DC screens show, from the engine's state: card faces, prompt wording, attack wording. No rules here: the
// engine (utils/dcLogic.ts) decides; this only names things for the design's components.
import { FORGE_LINES, forgeLineText } from '../../data/dcForgeLines'
import type { DcPrompt, DcState } from '../../types/dc'
import type { CardFaceData, HeroId } from './types'
import type { Seat } from './PlayerStrip'
import { SUPER_HEROES, dcCard, dcHero } from '../../data/dcCards'
import { baseId, jldPrintedPower, lentBy, liveLog, printedPower, KO_TAX, WL_RULES, wolCallCost, wolCommanderInst, zonesHash, zonesSig } from '../../utils/dcLogic'
import { CORPS_HEX } from './wlLook'
import { setDcSkin } from './tokens'
import { JLD_CHARACTERS, JLD_MAIN_DECK, JLD_STARTERS, jldCardOrNull } from '../../data/dcJldCards'
import { BN_REVISED_HERO_TEXT, revisedCard, revisedView, revisionOf } from '../../data/dcBnRevised'
import { BN_HEROES, BN_REVISED_HEROES } from '../../data/dcBnCards'
import { WL_HEROES, wlCardOrNull, wlCommander } from '../../data/dcWolCards'
import type { WlFoeOp, WlOp } from '../../data/dcWolCards'
import { SR_NO_HOUSE } from '../../data/dcSaltroadCards'
import { masterOf, srLegend, srOn } from '../../utils/dc/saltroad'
import { wlbOn } from '../../utils/dc/wolPatch'
import { wlbSpectrum } from '../../utils/dc/wol'

// The screens draw one game at a time and say whether it's a War of Light game (DcGameScreen, DcEndScreen), as they do
// for Blackest Night's revised cards: there, a card with no Corps (Punch, Vulnerability, Weakness) is the plain cream
// card (README_ROUND_W.md W1). The engine never reads this.
let wolShown = false
/** Saltroad (st.wlPool 'saltroad'): War of Light's engine in its own skin (tokens.ts setDcSkin) */
let saltShown = false
/** Lantern Forge (st.wlPool 'forge'): a card with a Battery line says it on its face */
let forgeShown = false
export const setForgeView = (on: boolean) => { forgeShown = on }
export const forgeView = () => forgeShown
export const setWolView = (on: boolean, evolve?: Record<string, number>, weapons?: readonly string[], salt?: boolean) => {
  wolShown = on; wolEvolves = on ? (evolve ?? {}) : {}; wolWeapons = new Set(on ? weapons : []); saltShown = on && !!salt; setDcSkin(saltShown ? 'salt' : 'dc')
}
/** War of Light: the Evolve counters on Black Lantern sides, by instance, so a card's face can say its own */
let wolEvolves: Record<string, number> = {}
/** War of Light: the Super-Villains taken as weapons, worth less wherever they are */
let wolWeapons = new Set<string>()
export const wolView = () => wolShown
/** What setWolView was last given, so a screen drawn over another (a past game's review) can put it back. */
export const wolViewArgs = (): [boolean, Record<string, number>, string[], boolean] => [wolShown, wolEvolves, [...wolWeapons], saltShown]

/** A card's Corps on its face: a War of Light card's own, or none for a starter, a Victory Point or a
 *  Weakness in a War of Light game. */
function corpsOf(c: ReturnType<typeof dcCard>): CardFaceData['corps'] {
  const wl = wlCardOrNull(c.id)
  // Saltroad's starters, Thirst and Waterskins carry a placeholder House the rules never read: they have none
  if (wl?.wl && SR_NO_HOUSE.has(c.id)) return 'none'
  if (wl?.wl) return wl.wl.colour
  return wolShown && (c.type === 'starter' || c.type === 'weakness' || c.id === 'wlVp') ? 'none' : undefined
}

/** A card as the game on screen has it: in a Blackest Night game, half the base set is revised (data/dcBnRevised.ts). */
const shownCard = (id: string) => (revisedView() ? revisedCard(dcCard(id)) : dcCard(id))

/** A card's printed text on one line. Tiles and rows drop a base-set Location's first sentence (it's the same on all
 *  five); Justice League Dark's cards drop the blue banner (shown on its own) and the starter-deck notes, and short
 *  faces drop "Ongoing:" and a Nemesis's First Appearance (it has happened by the time anyone reads it in a pile). */
export function textOf(id: string, short = false, printed = false): string {
  const c = printed ? dcCard(id) : shownCard(id)
  let lines = c.text.split('\n')
  if (short && c.type === 'location' && !c.edition) lines = lines.filter(l => l.startsWith('Ongoing')).map(l => l.replace(/^Ongoing: /, ''))
  if (c.edition) {
    lines = lines.filter(l => l !== c.afterBanner && !/^\(.*\)\.?$/.test(l))
    if (short) lines = lines.map(l => l.replace(/^Ongoing: /, '')).filter(l => !/First Appearance/.test(l))
    // a Nemesis drawn in full: its attack and Reward are drawn in their own bands under the text (the reveal, a card
    // read in full), so they aren't printed twice
    else if (c.superVillain) lines = lines.filter(l => !/First Appearance/.test(l) && !/^Reward: /.test(l))
  }
  // the printed lines stay apart (the card faces draw each as its own paragraph); one line when short and in a row
  // War of Light: "Beaten: a Trophy or a Weapon" matters on the stack, read in full; a tile or row leaves it out
  if (short) lines = lines.filter(l => !l.startsWith('Beaten: '))
  return lines.join('\n') || (/^vulnerability/.test(id) ? 'Does nothing.' : '')
}

/** War of Light's Black Lantern fronts say so in their text: the tag joins the Power line when there is one ("+1 Power BLACK LANTERN"), else its own line. */
function withBlackLantern(t: string, on: boolean): string {
  if (!on) return t
  const [first, ...rest] = t.split('\n')
  return /^\+\d+ Power$/.test(first) ? [first + ' Black Lantern.', ...rest].join('\n') : t + '\nBlack Lantern.'
}

/** A face for an instance (`kick#3`), a card id, or a character's id (Justice League Dark's choices name them).
 *  `short` for tiles and rows. */

export function faceOf(instOrId: string, short = true): CardFaceData {
  const id = baseId(instOrId)
  // a character as the card asking: a Justice League Dark character, or a base hero (Aquaman's end-of-turn question)
  if (!jldCardOrNull(id) && (JLD_CHARACTERS.some(x => x.id === id) || SUPER_HEROES.some(x => x.id === id))) {
    const h = dcHero(id)
    return { id, name: h.name, type: 'hero', cost: 0, vp: '', text: h.text, character: true }
  }
  const c = dcCard(id)
  // Blackest Night's revised base set: its text, its own +N, and the printed text for the card view's switch
  const rev = revisedView() ? revisionOf(c.id) : undefined
  const pw = rev ? rev.power : c.edition ? jldPrintedPower(c.id) : printedPower(c.id)
  const from = c.transformed ? baseVersionName(c.id) : undefined
  const corps = corpsOf(c)
  const weapon = wolWeapons.has(instOrId)
  const text = withBlackLantern(textOf(c.id, short), wolShown && !!c.blBack && c.id.startsWith('wl')) + (wolShown && c.blFront && instOrId.includes('#') ? `\nEvolves: ${Math.min(5, wolEvolves[instOrId.replace(/#/g, '_')] ?? 0)}` : '')
  return {
    // a War of Light Black Lantern side says its own Evolve counters (an instance, in a game)
    id: c.id, name: c.name, type: c.type, cost: c.cost, vp: weapon ? WL_RULES.weaponVp : c.vp ?? '*',
    text: (weapon ? text.replace(/^Beaten: .*$/m, `A Weapon: worth ${WL_RULES.weaponVp} VP.`) : text) + (forgeShown && FORGE_LINES[c.id] ? `\nBattery — ${forgeLineText(c.id)}` : ''),
    ...(rev ? { revised: { printed: textOf(c.id, short, true), ...(rev.rise ? { rise: true } : {}) } } : {}),
    ...(c.superVillain ? { superVillain: true } : {}),
    ...(pw !== undefined ? { power: pw } : {}),
    ...(c.transformed ? { transformed: true, ...(from ? { from } : {}) } : {}),
    ...(c.afterBanner ? { banner: c.afterBanner } : {}),
    ...(c.level ? { level: c.level } : {}),
    ...(c.transformsInto ? { transforms: true } : {}),
    // Blackest Night's two-sided cards: either side names the other
    ...(c.blBack ? { bl: { side: 'front' as const, other: c.blBack, otherName: dcCard(c.blBack).name } } : {}),
    ...(c.blFront ? { bl: { side: 'back' as const, other: c.blFront, otherName: dcCard(c.blFront).name } } : {}),
    ...(corps ? { corps } : {}),
    // Saltroad: a pair card's second House (its name bar is split between the two)
    ...(corps && corps !== 'none' && c.id.startsWith('sr') && pairOf(c.id) ? { corps2: pairOf(c.id)! } : {}),
    // Saltroad's Boons are its commanders' cards
    ...(c.id.startsWith('wlc') || c.id.startsWith('srb') ? { commander: true } : {}),
  }
}

/** Saltroad: a pair card's second House, when it is one of the four. */
function pairOf(id: string): CardFaceData['corps2'] {
  const p = wlCardOrNull(id)?.wl?.pair
  return p === 'wardens' || p === 'runners' || p === 'embers' || p === 'ledgers' ? p : undefined
}

/** The card a Transformed card came from, by name ("Billy Batson, Chosen"). */
function baseVersionName(id: string): string | undefined {
  const c = dcCard(id)
  const base = c.revertsTo ?? [...JLD_MAIN_DECK, ...JLD_STARTERS].find(x => x.transformsInto?.includes(id))?.id
  return base ? dcCard(base).name : undefined
}

export const heroName = (id: string) => (id ? dcHero(id).name : '')

const HERO_IDS = new Set([...SUPER_HEROES, ...BN_HEROES, ...BN_REVISED_HEROES, ...JLD_CHARACTERS].map(h => h.id))
/** The name of a card, a hero or a character (a log entry's source can be any of them). */
export const anyName = (id: string) => { const b = baseId(id); return HERO_IDS.has(b) && !jldCardOrNull(b) ? dcHero(b).name : dcCard(b).name }
/** A hero's ability as the game on screen has it: The Flash and Green Lantern are revised in a Blackest Night game (#273). */
export const heroText = (id: string) => (id ? ((revisedView() && BN_REVISED_HERO_TEXT[id]) || dcHero(id).text).replace(/^You go first\.\n/, '') : '')

/** The seats for the player strip, from `me`'s point of view. */
/** War of Light Balanced: the face a player's called commander wears. */
const cmdFace = (cmd: string | undefined) => (cmd ? WL_HEROES.find(h => h.cmd === cmd)?.id ?? '' : '')

export function seatsOf(st: DcState, me: string, isAway: (id: string) => boolean): Seat[] {
  return st.seatOrder.filter(id => st.players[id]).map(id => {
    const p = st.players[id]
    return {
      id, name: p.bot ? `${p.name} · bot` : p.name, initial: (p.name.trim()[0] ?? '?').toUpperCase(),
      // War of Light Balanced: no hero is dealt; the disc takes the commander's face once one is called
      ...(p.hero || cmdFace(p.wlbCmd) ? { hero: (p.hero || cmdFace(p.wlbCmd)) as HeroId, heroName: heroName(p.hero || cmdFace(p.wlbCmd)) } : {}),
      // Emerald Dawn: until a commander is called, the disc is a ring of the colours they are collecting
      ...(wlbOn(st) && !p.hero && !cmdFace(p.wlbCmd) ? { spectrum: wlbSpectrum(st, id) } : {}),
      isYou: id === me, isTurn: st.turn?.pid === id, away: isAway(id), heroFaceDown: !!p.heroDown,
      ...(st.set === 'jld' ? { sealed: p.scorePile.length, ...(lentBy(st, id).length ? { lending: true } : {}) } : {}),
      // Blackest Night: every seat shows its Crypt (Saltroad's Tomb only once it holds a card: the Legend and Vow come first)
      ...((st.bn || (st.wol && !wlbOn(st))) && !(srOn(st) && !(p.crypt ?? []).length) ? { crypt: (p.crypt ?? []).length } : {}),
      // War of Light: the Victory Points they have bought (every seat shows it)
      ...(st.wol && !srOn(st) ? { vp: (p.wlVp ?? []).length } : {}),
      // War of Light Balanced: their Will (public), a bar under the disc; the Crypt count is in their sheet
      ...(wlbOn(st) ? { willBar: p.wlbWill ?? 0, cryptN: (p.crypt ?? []).length } : {}),
      // War of Light: their commander's crown (W3)
      ...(st.wol && !srOn(st) ? crownOf(st, id) : {}),
      // Saltroad: their Legend (Raids go by it, so every seat shows it) and their Vow, kept or locked, in the crown's place
      ...(srOn(st) ? srSeat(st, id) : {}),
    }
  })
}

/** The word a chosen card is stamped with, and the verb in the count bar, for each prompt (by the card asking). */
export function actOf(pr: DcPrompt): { stamp: string; verb: string } {
  // Justice League Dark's prompts say what picking does
  if (pr.verb) return { stamp: pr.verb === 'TOP' ? 'ON TOP' : pr.verb, verb: VERB_WORD[pr.verb] ?? pr.verb }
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

const VERB_WORD: Record<string, string> = { BOTTOM: 'PUT UNDER', TOP: 'PUT ON TOP', SHUFFLE: 'SHUFFLE IN', 'LOSE 1': 'TAKE A COUNTER FROM' }

/** The card asking, for the top of a choice: the Super-Villain or card's id (the end of a turn, '_turn', names the card
 *  or hero behind it in `from`; a choice of characters shows the first). */
export const askingCardOf = (pr: DcPrompt) => (pr.cardId === '_turn' ? (pr.from ?? (pr.kind === 'choose' ? pr.cards[0] : '') ?? '') : pr.cardId === '_characters' ? (pr.options?.[0]?.id ?? '')
  // Saltroad's full Caravan (SEND AWAY) and Lantern Forge's full Battery (DISCHARGE) have no card asking: the card just
  // hitched or charged, the last
  : pr.cardId === '_sr' || pr.cardId === '_fg' ? (pr.cards[pr.cards.length - 1] ?? '') : pr.cardId)

/** What a defence does, said on its row (S4). */
export function defenseLine(inst: string, attackName: string): string {
  switch (baseId(inst)) {
    case 'blueBeetle': return `Reveal it to stop ${attackName}. It stays in your hand.`
    case 'lassoOfTruth': return `Discard it to stop ${attackName}, then draw a card.`
    case 'superSpeed': case 'capeAndCowl': return `Discard it to stop ${attackName}, then draw two cards.`
    case 'bulletproof': return `Discard it to stop ${attackName}, draw a card, and you may destroy a card in your discard pile.`
    case 'incorporeal': return `Reveal it to stop ${attackName}. It stays in your hand.`
    case 'magicalShield': return `It goes from in front of you to the bottom of your deck, and stops ${attackName}.`
    case 'enchantressDzamor': return `Seal it to stop ${attackName}: she Transforms into June Moone, and the attacker Seals the Attack card.`
    case 'traci13': return `Seal it to stop ${attackName}, then draw two cards.`
    case 'solomonGrundyJld': return `Stop ${attackName}: he goes to the bottom of your deck, then draw a card.`
    case 'jasonBloodSoulBound': return `Discard it to stop ${attackName}, then draw two cards or Transform into Etrigan.`
    case 'khalidNassour': return `Discard it to stop ${attackName}, draw a card, and you may Seal a card.`
    case 'chainsOfFate': return `Discard it to stop ${attackName}, draw two cards, and you may Seal a card.`
    case 'misterE': return `Discard it to stop ${attackName}, look at your top card (Seal it or not), then draw two.`
    case 'raeppasid': return `Discard it to stop ${attackName}; you may put a discard under your deck, then draw a card.`
    case 'sealingSpell': return `Discard it to stop ${attackName}, then draw a card.`
    case 'breastplateOfHoku': return `Discard it to stop ${attackName}, draw a card, and Seal the top of the main deck.`
    case 'swordOfNight': return `Discard it to stop ${attackName}, take a Location from your discard or score pile, then draw.`
    default: return `Stops ${attackName}.`
  }
}

/** What taking an attack costs, for the TAKE IT button. */
export function takeItLine(cardId: string, fa: boolean, st: DcState): string {
  const wl = wlCardOrNull(cardId)?.wl
  if (wl) {
    const ops: WlFoeOp[] = fa ? (wl.fa ?? []) : JSON.parse(JSON.stringify(wl.fx ?? []).match(/"k":"attack","foe":(\[.*?\])\}/)?.[1] ?? '[]')
    return ops.map(o => WL_HIT_WORD[o.k]?.(o) ?? '').filter(Boolean).join(' + ')
  }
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

/** War of Light Balanced: a card's ops in capitals for an option's label (+2 POWER, DRAW A CARD). */
const opsWords = (ops: WlOp[] | undefined): string => (ops ?? []).flatMap(o => {
  switch (o.k) {
    case 'power': return [`+${o.n ?? 1} POWER`]
    case 'draw': return [o.n === 1 ? 'DRAW A CARD' : `DRAW ${o.n}`]
    case 'surveil': return [`SURVEIL ${o.n}`]
    case 'resurrect': return [`RESURRECT ${o.n}`]
    case 'entomb': return [`ENTOMB ${o.n}`]
    default: return []
  }
}).join(', ')
/** War of Light Balanced: the play-mode options of a Delve or Will card, each with what it gives. */
export function wlbModeOptions(inst: string, options: { id: string; label: string }[]): { id: string; label: string }[] {
  const wl = inst ? wlCardOrNull(baseId(inst))?.wl : undefined
  if (!wl) return options
  return options.map(o => {
    if (o.id === 'plain') { const w = opsWords(wl.fx as WlOp[] | undefined); return { ...o, label: w ? `PLAIN · ${w}` : 'PLAIN' } }
    if (o.id === 'will' && wl.will) { const w = opsWords(wl.will.ops as WlOp[]); return { ...o, label: `SPEND ${wl.will.n} WILL${w ? ' · ' + w : ''}` } }
    if (o.id === 'delve' && wl.delve) {
      const steps = wl.delve.steps as { min: number; ops: WlOp[] }[]
      const top = [...steps].sort((a, b) => b.min - a.min)[0]
      return { ...o, label: `DELVE ${steps.map(s => s.min + '+').join(' / ')}${top ? ' · UP TO ' + (opsWords(top.ops as WlOp[]) || '…') : ''}` }
    }
    return o
  })
}

/** War of Light: what taking a hit costs, for TAKE IT. */
const WL_HIT_WORD: Partial<Record<WlFoeOp['k'], (o: WlFoeOp) => string>> = {
  weakness: () => 'GAIN A WEAKNESS', discardOrWeakness: () => 'DISCARD A CARD OR GAIN A WEAKNESS', topdeckHand: () => 'A CARD BACK ON YOUR DECK', topdeckStarter: () => 'A STARTER ON YOUR DECK',
  mill: o => (o.k === 'mill' ? `LOSE YOUR TOP ${o.n}` : ''), playTop: () => 'DISCARD YOUR TOP CARD', destroyTopIfCost: () => 'DISCARD YOUR TOP CARD',
  discardRandom: o => (o.k === 'discardRandom' && o.n > 1 ? `DISCARD ${o.n} AT RANDOM` : 'DISCARD AT RANDOM'), destroyRandomHand: () => 'LOSE A RANDOM CARD',
  destroyRandomOngoing: () => 'LOSE A CARD IN PLAY', destroyHighest: () => 'LOSE YOUR PRICIEST CARD',
}

/** The attack's words: a card's "Attack:" line, or a Super-Villain's First Appearance. */
export function attackText(cardId: string, fa: boolean): string {
  const c = shownCard(cardId)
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
/** Justice League Dark: does a choice that's just come up wait for what you've just played to land? (Yours, and not at a turn's start.) */
export function promptWaitsForPlay(log: { kind: string; by?: string }[], me: string): boolean {
  return log[log.length - 1]?.kind !== 'turn' && log.slice(-4).some(e => e.kind === 'play' && e.by === me)
}

/** A line that can't be read (an id it doesn't know) is left blank: one bad entry stays in the room's log, so throwing
 *  here broke the screen on every reload (#347). */
export function logLine(st: DcState, e: DcState['log'][number]): string {
  try { return logLineOf(st, e) } catch (err) { console.error('DC log line', e, err); return '' }
}

function logLineOf(st: DcState, e: DcState['log'][number]): string {
  const who = st.players[e.by]?.name ?? ''
  const card = e.card ? dcCard(baseId(e.card)).name : ''
  switch (e.kind) {
    case 'play': return `${who} played ${card}.`
    case 'buy': return e.from === 'crypt' ? `${who} bought ${card} out of ${e.victim && e.victim !== e.by ? (st.players[e.victim]?.name ?? 'a foe') + '’s' : 'their'} Crypt.` : `${who} bought ${card}.`
    case 'gain': return `${who} gained ${card}.`
    case 'defeat': return e.note === 'battery' ? `${who} defeated ${card}! It joins their Battery, outside its slots.` : `${who} defeated ${card}!`
    case 'spoils': return `${who} ${e.note === 'weapon' ? 'took' : 'kept'} ${card} as a ${e.note === 'weapon' ? 'weapon' : 'trophy'} · ${e.count ?? 0} VP.`
    case 'destroy': return e.note === 'salvage' ? `${who} salvaged ${card}.` : `${who} destroyed ${card}.`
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
    case 'show': return `${e.source ? anyName(e.source) + ': ' : ''}${who === 'You' ? 'Your' : who + '’s'} top card is ${card}${e.note ? ' (' + e.note.toLowerCase() + ')' : ''}.`
    case 'tuck': return `Atrocitus put a card from ${who}'s hand under their hero.`
    case 'untuck': return `${who}'s card from under their hero went back on top of their deck.`
    case 'seal': return `${who} Sealed ${card}.`
    case 'transform': return `${who} Transformed ${card} into ${e.to ? anyName(e.to) : 'nothing'}.`
    case 'revert': return `${who}'s ${card} Reverted${e.to ? ' into ' + anyName(e.to) : ''}.`
    case 'surge': return `${card} Surged into the Line-Up.`
    case 'flip': return `${card} turned face up in the structure.`
    case 'sweep': return e.note === 'erode' ? `${card} eroded from the structure.` : e.by ? `${who} cycled ${card} to the bottom of the main deck.` : `${card} left the Line-Up for the bottom of the main deck.`
    case 'return': return `${who} returned a Weakness to its stack.`
    case 'control': return `${who} took control of ${card} until the end of the turn.`
    case 'pick': return `${who} chose ${e.to ? heroName(e.to) : 'a character'}.`
    case 'pass': return e.to ? `${who} passed ${card} to ${st.players[e.to]?.name ?? ''}.` : `${who} added ${card} to the Line-Up.`
    case 'swap': return `${who} was dealt a card in the swap.`
    case 'kick': return `${who} was voted out. Their turns pass.`
    case 'skip': return `${st.players[e.to ?? '']?.name ?? 'The host'} skipped ${who}'s turn (away).`
    // the graveyard set
    case 'madness': return `${who} discarded ${card}: Madness, played.`
    case 'madnessBack': return `${card} (Madness) went back into ${who}'s hand.`
    case 'replay': return `${who} played ${card} from their discard pile.`
    case 'salvage': return `${who} salvaged ${card}: ${e.count ?? 0} scrapped.`
    case 'cycle': return `${who} cycled ${card}.`
    // `to` is the foe the card came from (a player id, never a card: #347)
    case 'take': if (e.note === 'hoard') return `${who} took ${card} from under Agent Orange.`
      if (e.note === 'hoardBack') return `${card} went back from under Agent Orange to ${who}'s discard pile.`
      if (e.note === 'bottle') return `${who} took ${card} from under Brainiac into their discard pile.`
      return `${who} ${e.from === 'crypt' ? 'Resurrected' : 'took'} ${card} from ${e.to && e.to !== e.by ? (st.players[e.to]?.name ?? 'a foe') + '’s' : 'their'} ${e.from === 'crypt' ? 'Crypt' : e.from === 'scorePile' ? 'score pile' : e.from === 'played' || e.from === 'locations' ? 'cards in play' : e.from === 'deck' ? 'deck' : 'discard pile'}.`
    // a card out of a hand is private: the log doesn't name it
    case 'bottom': return e.to === 'mainDeck' ? `${who} put ${card} from their score pile on the bottom of the main deck.` : `${who} put ${e.from === 'hand' ? 'a card from their hand' : card} on the bottom of their deck.`
    case 'shuffleIn': return `${who} shuffled ${card} from their discard pile into their deck.`
    case 'flashback': return `${card} was destroyed (Flashback).`
    case 'rebirth': return `${card} was destroyed: ${e.to ? anyName(e.to) : 'its back'} reborn into ${who}'s ${wolShown ? 'discard pile' : 'hand'}.`
    case 'offering': return `${who} offered ${e.to ? anyName(e.to) : 'a card'} to ${card}.`
    case 'morbid': return `${card} · Morbid.`
    case 'delirium': return `${card} · Delirium.`
    // Super-Villain passives (wolPassives.ts): Parallax's Possession, Krona's clock
    case 'keyword': {
      const to = st.players[e.to ?? '']?.name ?? 'the next player'
      if (e.note === 'possessed') return `${who} is possessed: their first card's Power goes to ${to}.`
      if (e.note === 'share') return `Parallax: ${e.power ?? 0} of ${who}'s Power goes to ${to}, paid at the start of their next turn.`
      if (e.note === 'stolen') return `Agent Orange stole ${card || 'a card'} from ${who}'s hand.`
      if (e.note === 'siphon') return `${who}'s ${card} made ${e.power ?? 0} Power: it goes to ${to}.`
      if (e.note === 'bank') return `${who} was paid ${e.power ?? 0} Power banked by Parallax.`
      if (e.note === 'age') return `Age ${['I', 'II', 'III'][(e.count ?? 2) - 1] ?? ''} begins: a new structure is dealt.`
      if (e.note === 'final') return `LAST ROUND: the game ends once everyone has had as many turns (${e.count ?? 0} more to go).`
      if (e.note?.startsWith('dark:')) return `Colours go dark: ${e.note.slice(5).split(',').map(c => c.toUpperCase()).join(', ')}. Their keywords are off for the next player's turn.`
      // Saltroad: Omens say where they came from (the user, 2026-12-06: "i feel like im randomly getting omen")
      if (e.note === 'lowSun') return `Low Sun: ${who} has the fewest Legend: +${e.count ?? 2} Omens.`
      if (e.note === 'omen') return `${card ? card + ': ' : ''}+${e.count ?? 1} Omen${(e.count ?? 1) === 1 ? '' : 's'} for ${who}.`
      // War of Light Balanced's keywords (docs/games/dc-war-of-light-rework.md)
      if (e.note === 'delve') return `${who} Delved with ${card}: ${e.count ?? 0} cost destroyed from their discard pile.`
      if (e.note === 'will') return `${who} spent ${e.count ?? 0} Will on ${card}.`
      if (e.note === 'willGain') return `${who} gained ${e.count ?? 1} Will${card ? ' (' + card + ')' : ''}.`
      if (e.note === 'entomb') return `${who} Entombed ${card || 'a card'} from the Line-Up into their Crypt.`
      if (e.note === 'ember') return `${card} was destroyed: Ember. Its effect happens.`
      if (e.note === 'recall') return `${who} Recalled ${card}: ${e.count ?? 1} off their deck into the discard pile.`
      if (e.note === 'returned') return `${who} shuffled ${card} back from their Crypt.`
      if (e.note === 'cleared') return `${who} called a commander: ${e.count ?? 0} Punches and Vulnerabilities cleared out of the game.`
      if (e.note === 'madHeld') return `${card} (Madness) waits for the start of ${who}'s next turn.`
      if (e.note === 'bottled') return `${card} was bottled under Brainiac.`
      if (e.note === 'clock') return `CLOCK STRUCK: ${who}'s card was the ${WL_RULES.kronaClock}th. They can play no more cards this turn.`
      return `${card} · ${(e.note ?? '').replace(/^./, m => m.toUpperCase())}.`
    }
    case 'ongoing': return `${card} went off.`
    case 'surveil': return `${who} surveilled with ${card}: ${e.count ?? 0} into the discard pile.`
  }
}

// ── Reading the log: the log sheet, the panel for what was done to you, the recap of a turn ──────────────────────

export interface LogRow { n: number; card?: string; line: string; by?: string
  /** Round A 4: the small news line's source words, sentence and result tag; whose disc goes beside the source */
  src?: string; text?: string; tag?: ResultTag; srcBy?: string
}
export interface LogTurn {
  n: number; title: string; rows: LogRow[]
  /** Round A 4's heading: whose turn, its number (when the room counted it), the Power made (NOW · for the turn on) */
  pid?: string; no?: number; power?: number; now?: boolean
}

/** The small news line's parts for a log row (Round A 4): what the turn's player did (PLAYED, BOUGHT…) or what their
 *  card did to someone (SAM’S BANE → YOU, with Sam's disc), the sentence, the result tag. */
function logNews(st: DcState, e: DcState['log'][number], turnPid: string, source: string, me: string): Pick<LogRow, 'src' | 'text' | 'tag' | 'srcBy'> {
  const name = e.card ? anyName(e.card) : ''
  if (e.by === turnPid) {
    if (e.kind === 'play') {
      // no Power: what it does instead, its first sentence (Bane · Attack: Each foe chooses and discards a card)
      const first = e.card ? (dcCard(baseId(e.card)).text ?? '').split(/\n|(?<=\.)\s/)[0].replace(/\.$/, '') : ''
      return { src: 'PLAYED', text: e.power ? `${name} · +${e.power} Power` : first && first.length <= 70 ? `${name} · ${first}` : name, tag: ['▶ PLAYED', 'n'] }
    }
    if (e.kind === 'buy' && e.card) return { src: 'BOUGHT', text: `${name} · ${dcCard(baseId(e.card)).cost} Power`, tag: ['▲ BOUGHT', 'gain'] }
    // War of Light: what it's worth waits on the trophy-or-weapon choice (the last one is a trophy at once)
    if (e.kind === 'defeat' && e.card) { const vp = wolShown && e.note !== 'trophy' && e.note !== 'battery' ? 0 : dcCard(baseId(e.card)).vp; return { src: 'DEFEATED', text: vp ? `${name} · ${vp} VP` : name, tag: ['★ DEFEATED', 'gain'] } }
    if (e.kind === 'spoils') return { src: e.note === 'weapon' ? 'WEAPON' : 'TROPHY', text: `${name} · ${e.count ?? 0} VP`, tag: [e.note === 'weapon' ? '▲ WEAPON' : '★ TROPHY', 'gain'] }
    if (e.kind === 'gain' && e.from !== 'weakness') return { src: 'GAINED', text: name, tag: ['▲ GAINED', 'gain'] }
    return { src: source ? source.toUpperCase() : 'THEIR TURN', text: logRowLine(st, e) }
  }
  const who = e.by === me ? 'YOU' : (st.players[e.by]?.name ?? '').toUpperCase()
  return { src: source ? `${source.toUpperCase()} → ${who}` : who, text: logRowLine(st, e), tag: happenedTag(e, me), ...(source ? { srcBy: turnPid } : {}) }
}

/** Kinds that say nothing to someone reading back over the game. */
export const LOG_QUIET: ReadonlySet<DcState['log'][number]['kind']> = new Set(['turn', 'refill', 'shuffle', 'cleanup', 'undo', 'end', 'pick', 'hit'])

/** One thing that happened, as the log tells it: what a card made, and what set a draw off. */
function logRowLine(st: DcState, e: DcState['log'][number]): string {
  const line = logLine(st, e)
  if (e.kind === 'play' && e.power) return line.replace(/\.$/, '') + ` · +${e.power} Power.`
  if (e.kind === 'draw' && e.source) return line.replace(/\.$/, '') + ` (${anyName(e.source)}).`
  return line
}

/** The log by turn, newest first. What an undo took back is gone; the log holds the last 120 entries. */
export function logTurns(st: DcState, me = ''): LogTurn[] {
  const turns: LogTurn[] = []
  let cur: LogTurn | null = null
  // the card of the turn's player that's doing things now (SAM’S BANE), for what it does to others
  let source = ''
  for (const e of liveLog(st.log)) {
    if (e.kind === 'turn') {
      const p = st.players[e.by]
      cur = { n: e.n, title: `${(me && e.by === me ? 'YOU' : p?.name ?? '').toUpperCase()}${p?.hero ? ' · ' + heroName(p.hero).toUpperCase() : ''}`, rows: [], pid: e.by, ...(e.count ? { no: e.count } : {}) }
      turns.push(cur)
      source = ''
      continue
    }
    if (cur && e.kind === 'cleanup' && e.by === cur.pid && typeof e.power === 'number') cur.power = e.power
    if (LOG_QUIET.has(e.kind) || !cur) continue
    // the attack says itself on the PLAYED line (Round A 4); keep only what it did
    if (e.kind === 'attack') continue
    if (e.kind === 'play' && e.by === cur.pid && e.card) source = `${st.players[e.by]?.name ?? ''}’s ${anyName(e.card)}`
    // a swap's card is private: its row shows no card
    cur.rows.push({ n: e.n, line: logRowLine(st, e), ...(e.by ? { by: e.by } : {}), ...(e.card && e.kind !== 'swap' && !(e.kind === 'bottom' && e.from === 'hand' && e.by !== me) ? { card: e.card } : {}), ...logNews(st, e, cur.pid ?? '', source, me) })
  }
  // the turn on: NOW, and the Power made so far
  const last = turns[turns.length - 1]
  if (last && st.turn && st.turn.pid === last.pid && !last.power) { last.now = true; last.power = st.turn.power + (st.turn.spent ?? 0) }
  // newest first, the turns and what happened in each
  for (const t of turns) t.rows.reverse()
  return turns.filter(t => t.rows.length || t.now).reverse()
}

/** A news line's result tag (final_A/dc-pass, Round A 1): a word with an arrow, never colour alone. */
export type ResultTag = [string, 'loss' | 'gain' | 'n' | 'ok']
export interface HappenedItem {
  n: number; card?: string; line: string; source: string
  /** the result tag, its word and its look */
  tag?: ResultTag
  /** whose card did it (their disc beside the source), the card that did it (the header's thumb), whose turn it was */
  by?: string; srcCard?: string; turn?: string
  /** an Attack that didn't affect you (Round A 2): the Attack, and the Defense you stopped it with. `meant`: what it was
   *  meant to do (its text); `why`: why it did nothing to you; `atkN`: its entry in the log (one screen for each Attack) */
  scratch?: { attack: string; defense?: string; meant?: string; why?: string; atkN?: number }
  /** which kind of thing this was (its headline, its look) */
  fx?: NewsFx
  /** what the card that did it was meant to do (the Attack's text), for the header */
  meant?: string
  /** the Attack's entry in the log, for news that stands for the whole Attack (a card only shown): once per Attack */
  atkN?: number
}

/** The kinds of news: each has its own headline and look (newsHead). `hit` is the general one (several things at once). */
export type NewsFx = 'hit' | 'dredge' | 'resurrect' | 'retrieve' | 'cycle' | 'surveil' | 'madness' | 'discard' | 'topdiscard' | 'destroy'
  | 'ko' | 'weakness' | 'gain' | 'gift' | 'taken' | 'swap' | 'pass' | 'topdeck' | 'tuck' | 'seal' | 'control' | 'freeze' | 'surge' | 'tax'
  /** a card to the bottom of your deck; a Sealed card lost to the main deck; cards shuffled into your deck; an Attack
   *  that only turned a card of yours over (`shown`: off your deck; `revealed`: out of your hand) */
  | 'bottom' | 'unseal' | 'shuffleIn' | 'shown' | 'revealed'
  /** a foe played a card of yours without taking it (X-Ray Vision, Deadman): it stays, or comes back, on your deck */
  | 'borrowed'

export interface NewsHead { title: string; fx: NewsFx; a: string; b: string; own: boolean }
const HEADS: Record<NewsFx, [string, string, string]> = {
  hit: ['YOU WERE HIT!', '#d02d27', '#b8231e'],
  dredge: ['YOU DREDGED!', '#1d5a5e', '#256c70'],
  resurrect: ['YOU RESURRECTED!', '#2d6a4f', '#245a42'],
  retrieve: ['BACK IN YOUR HAND!', '#2d6a4f', '#245a42'],
  cycle: ['YOU CYCLED!', '#1f4a73', '#2b5d8f'],
  surveil: ['YOU SURVEILLED!', '#1f4a73', '#2b5d8f'],
  madness: ['MADNESS!', '#5a2a6b', '#6b3480'],
  discard: ['FORCED TO DISCARD!', '#d02d27', '#b8231e'],
  topdiscard: ['TOP CARD DISCARDED!', '#b8231e', '#9c1c17'],
  destroy: ['CARD DESTROYED!', '#8c1d18', '#a3241e'],
  ko: ['KNOCKED OUT!', '#8c1d18', '#a3241e'],
  weakness: ['WEAKNESS!', '#5b6a1e', '#4a5818'],
  gain: ['YOU GAINED!', '#2d6a4f', '#245a42'],
  gift: ['A CARD FOR YOU!', '#6b5320', '#7d6226'],
  taken: ['CARD TAKEN!', '#d02d27', '#b8231e'],
  swap: ['CARDS SWAPPED!', '#6b5320', '#7d6226'],
  pass: ['CARD PASSED!', '#6b5320', '#7d6226'],
  topdeck: ['ON TOP OF YOUR DECK!', '#3a2e24', '#4a3b2e'],
  tuck: ['UNDER YOUR HERO!', '#3a2e24', '#4a3b2e'],
  seal: ['CARD SEALED!', '#3d2a63', '#4b3378'],
  control: ['CARD TAKEN OVER!', '#d02d27', '#b8231e'],
  freeze: ['HERO FROZEN!', '#2a5f8a', '#336f9e'],
  surge: ['TO THE LINE-UP!', '#3a2e24', '#4a3b2e'],
  tax: ['COMMANDER COSTS MORE!', '#6b5320', '#7d6226'],
  bottom: ['UNDER YOUR DECK!', '#3a2e24', '#4a3b2e'],
  unseal: ['SEALED CARD LOST!', '#3d2a63', '#4b3378'],
  shuffleIn: ['SHUFFLED IN!', '#3a2e24', '#4a3b2e'],
  shown: ['CARD SHOWN!', '#1f4a73', '#2b5d8f'],
  revealed: ['YOU REVEALED!', '#1f4a73', '#2b5d8f'],
  borrowed: ['YOUR CARD PLAYED!', '#1f4a73', '#2b5d8f'],
}
/** Your own cards' doing, not an Attack's: nothing here reads 'you were hit'. */
const OWN_FX: ReadonlySet<NewsFx> = new Set(['dredge', 'resurrect', 'retrieve', 'cycle', 'surveil'])

/** The headline for a sheet of news, chosen from what the items are: one kind of thing says it; a mix is a hit
 *  (Poison Ivy's discard and Weakness), unless all of it was your own doing. */
export function newsHead(items: Pick<HappenedItem, 'fx'>[]): NewsHead {
  const kinds = [...new Set(items.map(x => x.fx ?? 'hit'))]
  const fx: NewsFx = kinds.length === 1 ? kinds[0] : kinds.every(k => OWN_FX.has(k)) ? kinds[0] : 'hit'
  const [title, a, b] = HEADS[fx]
  return { title, fx, a, b, own: OWN_FX.has(fx) }
}

/** What an Attack was meant to do, in its own words ('' when the card says nothing of an Attack). */
export function meantOf(cardId: string, fa: boolean): string {
  const id = baseId(cardId)
  const c = dcCard(id)
  if (!fa && !(c.text ?? '').includes('Attack:')) return ''
  const t = attackText(id, fa)
  return t.replace(/^./, ch => ch.toUpperCase())
}

/** The Attack that's `n` in the log, or the latest of `card` (by `by`) before it. */
function latestAttack(st: DcState, card: string, by?: string, before = Infinity) {
  return [...liveLog(st.log)].reverse().find(e => e.kind === 'attack' && e.n < before && e.card && baseId(e.card) === baseId(card) && (!by || e.by === by))
}

/** Why an Attack did nothing to `me` (guessed from what it asks for and what they have). */
function whyUntouched(st: DcState, me: string, meant: string, defense?: string): string {
  if (defense) return 'You discarded ' + dcCard(baseId(defense)).name + ' to avoid it.'
  const p = st.players[me]
  const m = meant.toLowerCase()
  if (p && /top card of (their|your) deck/.test(m) && !p.deck.length) return 'Your deck had no card for it to take.'
  if (p && /discard/.test(m) && !p.hand.length) return 'You had no cards in your hand to discard.'
  if (/costs?\s+\d\+|costs? (1|2|3) or more/.test(m)) return 'The card it looked at cost nothing, so nothing happened to you.'
  return 'None of its effect applied to your cards.'
}

/** The NOT A SCRATCH! screen's item for an Attack that did nothing to `me`: what it was meant to do, and why it didn't.
 *  `atkN` is the Attack's entry in the log (one screen per Attack, however often it hits). */
export function scratchItem(st: DcState, me: string, a: { attack: string; defense?: string; by?: string; atkN?: number; n: number }): HappenedItem {
  const id = baseId(a.attack)
  const name = dcCard(id).name
  const atk = a.atkN !== undefined ? undefined : latestAttack(st, id, a.by)
  const atkN = a.atkN ?? atk?.n
  const by = a.by || atk?.by || undefined
  const meant = meantOf(id, !by)
  return {
    n: a.n, card: a.defense ?? id, line: a.defense ? `You avoided ${name}.` : `${name} didn’t affect you.`,
    source: by ? `${st.players[by]?.name ?? ''}’s ${name}` : `${name} appeared`, ...(by ? { by } : {}),
    scratch: { attack: id, ...(a.defense ? { defense: a.defense } : {}), ...(meant ? { meant } : {}), why: whyUntouched(st, me, meant, a.defense), atkN: atkN ?? a.n },
  }
}

/** An Attack whose effect on the players it hits is written nowhere but in their state: `e` is `me` being hit by a
 *  First Appearance that makes calling a commander cost more (War of Light's Volthoom). The hit itself is the news. */
function taxHit(e: DcState['log'][number], me: string): boolean {
  return e.kind === 'hit' && e.by === me && !!e.card && !!wlCardOrNull(baseId(e.card))?.wl?.fa?.some(o => o.k === 'taxUp')
}

// Where your cards are, and what stands against you (the engine's, so a hit's log entry can carry it: utils/dc/core)
export { zonesHash, zonesSig }

/** Whether none of `me`'s cards moved over the Attack whose hit is log entry `n`: for what the log doesn't say
 *  (untouchedBy reads the log first; this is only the net under it). From how their cards stood when it reached them
 *  (the hit's own `sig`; `base`, the phone's last look before it, for a hit written without one) to how they stood
 *  when the next Attack reached them, or now if none has. `fresh`: the hit came and finished in the one update, so
 *  the next hit is a true end to it; one that was still going when the last update came (someone was choosing) may
 *  have done its work after a later Attack landed, so it is judged against now. Two Attacks seen in one update are
 *  each judged on their own this way (the second's NOT A SCRATCH! used to be lost to what the first did).
 *  A hit the engine has closed says it itself (`moved`: whether a card of theirs moved in that Attack's own steps),
 *  which holds even when another Attack landed while this one was still waiting on a player; the signatures are for
 *  hits written before that. */
export function unmovedBy(st: DcState, me: string, n: number, base: number, fresh: boolean): boolean {
  const hit = st.log.find(e => e.n === n)
  if (hit?.moved !== undefined) return !hit.moved
  const from = hit?.sig ?? base
  const next = fresh ? st.log.find(e => e.n > n && e.kind === 'hit' && e.by === me && e.sig !== undefined) : undefined
  return from === (next?.sig ?? zonesHash(st, me))
}

/** The result tag for a log entry done to you (design's words: DISCARDED, WEAKNESS, SWAPPED, TO HAND…). */
function happenedTag(e: DcState['log'][number], me: string): ResultTag {
  switch (e.kind) {
    case 'discard': return ['▼ DISCARDED', 'loss']
    // War of Light W5b: a commander isn't destroyed, it's knocked out (back beside you, calling it costs 2 more)
    case 'destroy': return e.card && wlCommander(baseId(e.card)) ? ['◀ KNOCKED OUT', 'loss'] : ['✕ DESTROYED', 'loss']
    case 'gain': return e.from === 'weakness' ? ['▼ WEAKNESS', 'loss'] : ['▲ GAINED', 'gain']
    case 'take': return e.by !== me ? ['✕ TAKEN', 'loss'] : e.note === 'hoardBack' ? ['▲ BACK', 'gain'] : e.note === 'hoard' ? ['▲ GAINED', 'gain'] : isDredge(e) ? ['▲ DREDGED', 'gain'] : e.from === 'crypt' ? ['▲ RESURRECTED', 'gain'] : ['▲ TO HAND', 'gain']
    case 'buy': return ['✕ TAKEN', 'loss']
    case 'cycle': return ['↻ CYCLED', 'n']
    case 'surveil': return ['■ SURVEILLED', 'n']
    case 'madness': return ['▼ DISCARDED', 'loss']
    case 'topdeck': case 'untuck': return ['■ ON TOP', 'n']
    case 'tuck': return ['■ UNDER HERO', 'n']
    case 'seal': return ['⦿ SEALED', 'loss']
    case 'swap': return e.victim === me ? ['⇄ SWAPPED', 'n'] : e.by === me ? ['▲ TO HAND', 'gain'] : ['⇄ SWAPPED', 'n']
    case 'pass': return e.to === me ? ['▲ GAINED', 'gain'] : ['▶ PASSED', 'n']
    case 'control': return ['⇄ TAKEN FOR A TURN', 'n']
    case 'freeze': return ['❄ FROZEN', 'n']
    case 'surge': return ['▶ TO THE LINE-UP', 'n']
    case 'hit': return ['▲ COSTS 2 MORE', 'loss']
    case 'keyword': return e.note === 'stolen' ? ['✕ STOLEN', 'loss'] : ['■ CHANGED', 'n']
    case 'play': return ['▶ PLAYED', 'n']
    case 'bottom': return e.to === 'mainDeck' ? ['✕ LOST', 'loss'] : ['■ UNDER DECK', 'n']
    case 'shuffleIn': return ['↻ SHUFFLED IN', 'n']
    default: return ['■ CHANGED', 'n']
  }
}

/** Where a card taken back into a hand came from, in words: a take-back is not always from the discard pile (a card
 *  in play this turn, a Location, the score pile). */
const takenFrom = (from?: string) => (from === 'scorePile' ? 'your score pile' : from === 'played' || from === 'locations' ? 'play' : from === 'deck' ? 'your deck' : 'your discard pile')

const PILE_WORD: Record<string, string> = { hand: 'hand', discard: 'discard pile', scorePile: 'score pile', deck: 'deck', played: 'cards in play', locations: 'cards in play' }

/** What was done to `me` in this entry, in words; null when it's nothing of theirs. */
function happenedLine(st: DcState, e: DcState['log'][number], me: string): string | null {
  const who = st.players[e.by]?.name ?? ''
  const card = e.card ? dcCard(baseId(e.card)).name : ''
  if (e.by === me) {
    switch (e.kind) {
      case 'discard': return e.from === 'deck' ? `${card}, the top of your deck, was discarded.` : e.from === 'locations' ? `${card} left play and was discarded.` : `${card} was discarded from your hand.`
      case 'topdeck': return `${card} went on top of your deck.`
      case 'seal': return `${card} went into your score pile.`
      case 'destroy': return e.source ? `${card}, from the top of your deck, was destroyed to pay for Dredge.` : `${card} was destroyed.`
      case 'take': if (e.note === 'hoardBack') return `${card} came back from under Agent Orange to your discard pile.`
        if (e.note === 'hoard') return `You took ${card} from under Agent Orange.`
        return isDredge(e) ? `You dredged ${card} back into your hand.` : e.from === 'crypt' ? `You Resurrected ${card} from ${e.to && e.to !== me ? (st.players[e.to]?.name ?? 'a foe') + '’s' : 'your'} Crypt.` : `${card} came back into your hand from ${takenFrom(e.from)}.`
      // moves that were said nowhere (the user, 2026-11-14): Doctor Mist, Zatanna Zatara, Lord Satanus, Doctor Destiny
      case 'bottom': return e.to === 'mainDeck' ? `${card} left your score pile for the bottom of the main deck.` : `${card} went from your ${PILE_WORD[e.from ?? ''] ?? 'cards'} to the bottom of your deck.`
      case 'shuffleIn': return `${card} was shuffled from your discard pile into your deck.`
      case 'cycle': return `You Cycled ${card}.`
      case 'surveil': return `You surveilled: ${e.count ?? 0} into the discard pile.`
      case 'gain': return e.to ? `${st.players[e.to]?.name ?? ''} gave you ${card}.` : e.from === 'weakness' ? 'You gained a Weakness.' : `You gained ${card}.`
      case 'tuck': return `${card} went under your hero until Atrocitus falls.`
      case 'untuck': return `${card} came back on top of your deck.`
      // Brainiac (#277): say whose card it was, so a card back in your own hand reads as luck, not as nothing happening
      case 'swap': return !e.victim ? `You were dealt ${card} in the swap.` : e.victim === me ? `Your own ${card} came back to you in the swap.` : `You were dealt ${st.players[e.victim]?.name ?? ''}’s ${card} in the swap.`
      case 'pass': return e.to ? `${card} went to ${st.players[e.to]?.name ?? ''}’s discard pile.` : `${card} went from your hand into the Line-Up.`
      // Madness: the discard that played itself (it was said nowhere on your screen)
      case 'madness': return `${card} was discarded, and its Madness played it.`
      case 'keyword': return e.note === 'stolen' ? `Agent Orange stole ${card || 'a card'} from your hand. Beat him to win it back.` : null
      case 'surge': return e.from === 'discard' ? `${card} went from your discard pile into the Line-Up.` : null
      // Volthoom's First Appearance: nothing of yours moves and nothing else is logged, so the hit says it
      case 'hit': {
        if (!taxHit(e, me)) return null
        const cmd = wolCommanderInst(st, me), cost = wolCallCost(st, me)
        return cmd && cost !== null ? `Calling ${dcCard(baseId(cmd)).name} now costs ${cost}: 2 more, for the rest of the game.` : 'Calling a commander costs you 2 more for the rest of the game.'
      }
      default: return null
    }
  }
  if (e.kind === 'seal' && e.to === me) return `${who} Sealed your ${card}.`
  if (e.kind === 'destroy' && e.victim === me) return `${who} destroyed your ${card}.`
  if (e.kind === 'swap' && e.victim === me) return `Your ${card} went to ${who} in the swap.`
  if ((e.kind === 'gain' || e.kind === 'buy') && e.victim === me) return `${who} took your ${card}.`
  if (e.kind === 'control' && e.to === me) return `${who} took control of your ${card} until the end of their turn.`
  if (e.kind === 'pass' && e.to === me) return `${who} passed you ${card}.`
  // a card taken out of your discard pile or Crypt (Resurrect, Dredge-like effects): nothing said so before
  if (e.kind === 'take' && e.to === me && e.by !== me) return `${who} took your ${card} out of ${e.from === 'crypt' ? 'your Crypt' : takenFrom(e.from)}.`
  // a card of yours a foe played without taking it (X-Ray Vision, Deadman): happenedTo marks the play with `victim`
  if (e.kind === 'play' && e.victim === me && e.card) {
    const back = st.players[me]?.deck.includes(e.card) ? ' It is back on top of your deck.'
      : st.turn?.borrowed.some(b => b.inst === e.card && b.owner === me) ? ` It goes back on top of your deck when ${who}’s turn ends.` : ''
    return `${who} played your ${card}, the top card of your deck.${back}`
  }
  if (e.kind === 'freeze' && st.players[me]?.heroDown) return 'Your hero was frozen.'
  return null
}

/** What was done to `me` since log entry `from`: only what someone else's card did. Your own turn is left out (you did it),
 *  and so are cards you picked yourself (`picks`). Each says whose card did it. */
/** A take that was a Dredge (a card's own effect that pays with deck cards). The Unburied also logs a source, but it is a plain
 *  discard-for-hand trade, so it reads as a card back in your hand. */
function isDredge(e: DcState['log'][number]): boolean { return !!e.source && baseId(e.source) !== 'bnUnburied' }

/** Which kind of news an entry done to `me` is (its headline and look). */
function fxOf(e: DcState['log'][number], me: string): NewsFx {
  if (e.by === me) {
    switch (e.kind) {
      case 'discard': return e.from === 'deck' ? 'topdiscard' : 'discard'
      case 'destroy': return e.source ? 'dredge' : e.card && wlCommander(baseId(e.card)) ? 'ko' : 'destroy'
      case 'take': return isDredge(e) ? 'dredge' : e.from === 'crypt' ? 'resurrect' : 'retrieve'
      case 'gain': return e.to ? 'gift' : e.from === 'weakness' ? 'weakness' : 'gain'
      case 'cycle': return 'cycle'
      case 'surveil': return 'surveil'
      case 'madness': return 'madness'
      case 'topdeck': case 'untuck': return 'topdeck'
      case 'tuck': return 'tuck'
      case 'seal': return 'seal'
      case 'swap': return 'swap'
      case 'pass': return 'pass'
      case 'surge': return 'surge'
      case 'hit': return 'tax'
      case 'bottom': return e.to === 'mainDeck' ? 'unseal' : 'bottom'
      case 'shuffleIn': return 'shuffleIn'
      default: return 'hit'
    }
  }
  switch (e.kind) {
    case 'seal': return 'seal'
    case 'destroy': return 'destroy'
    case 'swap': return 'swap'
    case 'gain': case 'buy': case 'take': return 'taken'
    case 'control': return 'control'
    case 'pass': return 'pass'
    case 'freeze': return 'freeze'
    case 'play': return 'borrowed'
    default: return 'hit'
  }
}

/** Where a card that isn't yours comes from (the Line-Up, a stack): destroying or Sealing it there is no news of your cards. */
const NOT_YOURS: ReadonlySet<string> = new Set(['lineUp', 'mainDeck', 'kick', 'superVillain', 'weakness', 'destroyed', 'transformZone'])

/** On your own turn: is this entry one of your cards moving in a way worth a banner? Not the plain ones (a play, a buy,
 *  a gain, a draw, the clean-up: they have their own motion), and not a card that wasn't yours. */
function ownNews(e: DcState['log'][number], me: string): boolean {
  if (e.by !== me) return false
  if (e.victim && e.victim !== me) return false
  if (e.kind === 'gain') return e.from === 'weakness'
  if (e.from && NOT_YOURS.has(e.from)) return false
  return e.kind !== 'hit' && e.kind !== 'swap' && e.kind !== 'pass'
}

/** What your own cards did with your cards on your own turn since log entry `from` (a Resurrect, a card back from
 *  your discard pile, Madness, a Dredge, a card onto or under your deck…): small news, for the banner (ownBanners). */
/** Only what the motion layer says nothing about gets a pill: a discard, Madness, a Resurrect, a destroy, a Seal, a card on
 *  top of or tucked under your hero, to the Line-Up, a Weakness have a beat of their own, and a Surveil its own screen. */
const PILL_FX: ReadonlySet<NewsFx> = new Set(['dredge', 'retrieve', 'cycle', 'bottom', 'unseal', 'shuffleIn', 'tax', 'gift'])

export function ownTurnNews(st: DcState, me: string, from: number): HappenedItem[] {
  const items = happenedTo(st, me, from, new Set(), true)
  // Madness is said by itself, not also as the discard that set it off
  const mad = new Set(items.filter(x => x.fx === 'madness').map(x => x.card))
  return items.filter(x => x.fx && PILL_FX.has(x.fx) && !((x.fx === 'discard' || x.fx === 'topdiscard') && mad.has(x.card)))
}

/** The small banner for your own turn's news: one for each run of the same kind of thing. */
export interface OwnBanner { key: string; n: number; fx: NewsFx; title: string; a: string; b: string; card?: string; name: string; line: string }
/** Your own doing reads as yours: nothing was forced. */
const OWN_TITLE: Partial<Record<NewsFx, string>> = { discard: 'YOU DISCARDED!', destroy: 'YOU DESTROYED!', seal: 'YOU SEALED!' }

export function ownBanners(items: HappenedItem[]): OwnBanner[] {
  const groups: { fx: NewsFx; items: HappenedItem[] }[] = []
  for (const x of items) {
    const fx = x.fx ?? 'hit'
    const last = groups[groups.length - 1]
    if (last && last.fx === fx) last.items.push(x)
    else groups.push({ fx, items: [x] })
  }
  return groups.map(({ fx, items: xs }) => {
    // a Dredge is the card that came back; what it destroyed off your deck is its cost
    const back = fx === 'dredge' ? xs.filter(x => x.tag?.[0] === '▲ DREDGED') : []
    const first = back[0] ?? xs[0]
    const named = (back.length ? back : xs).filter(x => x.card)
    const names = [...new Set(named.map(x => dcCard(baseId(x.card!)).name))]
    // what it destroyed off your deck, named, not counted (the user: it said what came back, never what it destroyed)
    const paid = back.length ? xs.filter(x => !back.includes(x) && x.card).map(x => dcCard(baseId(x.card!)).name) : []
    const line = back.length ? andList(back.map(x => x.line.replace(/\.$/, ''))) + (paid.length ? `; destroyed off your deck to pay: ${andList(paid)}.` : '.')
      : xs.length <= 2 ? xs.map(x => x.line).join(' ') : `${first.line} And ${xs.length - 1} more.`
    const [title, a, b] = HEADS[fx]
    return {
      key: 'own:' + first.n, n: first.n, fx, title: OWN_TITLE[fx] ?? title, a, b, line,
      name: names.length > 2 ? `${named.length} cards` : andList(names), ...(first.card ? { card: first.card } : {}),
    }
  })
}

export function happenedTo(st: DcState, me: string, from: number, picks: ReadonlySet<string>, ownTurn = false): HappenedItem[] {
  const out: HappenedItem[] = []
  let turnPid = ''
  let between = false
  let source = ''
  let by = ''
  let srcCard = ''
  let fa = false
  let defended = false
  // the Defense you just used: what it does to your own cards (Sapphire Gaze's mill) is its doing, not the Attack's
  let defCard = ''
  const live = liveLog(st.log)
  // each Attack by its id: an entry written under one names that Attack, wherever it falls in the log (another may
  // have landed while it waited on a player)
  const attacks = new Map(live.filter(e => e.kind === 'attack' && e.card && e.by).map(e => [e.n, e]))
  // cards of yours turned over this turn, and by what: a foe who then plays one borrowed it (X-Ray Vision, Deadman)
  const shownMine = new Map<string, string>()
  for (const e0 of live) {
    let e = e0
    if (e.kind === 'turn') { turnPid = e.by; between = false; source = ''; by = ''; srcCard = ''; fa = false; defended = false; defCard = ''; shownMine.clear(); continue }
    if (e.kind === 'show' && e.by === me && e.card && e.source) shownMine.set(e.card, e.source)
    const lentTo = e.kind === 'play' && e.by !== me && !!e.card && shownMine.has(e.card) ? shownMine.get(e.card)! : ''
    if (lentTo) { e = { ...e, victim: me }; shownMine.delete(e.card!) } // (once: a replay of it is not a second borrow)
    if (e.kind === 'defend' && e.by === me) { defended = true; defCard = e.card ?? '' }
    else if (e.kind === 'attack' || e.kind === 'play' || (e.kind === 'reveal' && !e.by)) defended = false
    if (e.kind === 'cleanup' || (e.kind === 'reveal' && !e.by)) between = true
    if (e.kind === 'reveal' && !e.by && e.card) { source = `${dcCard(baseId(e.card)).name} appeared`; by = ''; srcCard = e.card; fa = true }
    else if ((e.kind === 'play' || e.kind === 'attack') && e.card && e.by) { source = `${st.players[e.by]?.name ?? ''}’s ${dcCard(baseId(e.card)).name}`; by = e.by; srcCard = e.card; fa = false }
    if (e.n <= from || (turnPid === me && !between) !== ownTurn) continue
    if (ownTurn && !ownNews(e, me)) continue
    // ... except Brainiac's swap: you picked the cards you put in, and what came of them is the news (#277); and a Dredge
    // you chose is still said (its deck cards are the cost), as it's the one thing you did that nobody else sees
    // (a discard a foe's card forced on you is still news: you chose which, they made you)
    // ... and so is a card a foe's card made you put under your deck, shuffle in or take back (Doctor Mist, Zatanna
    // Zatara, Doctor Destiny, Polymorph: the user, 2026-11-14), on your own turn too once it's over (a First Appearance)
    // (a borrowed card's play names what borrowed it, not itself)
    const atk = e.atk !== undefined ? attacks.get(e.atk) : undefined
    const at = lentTo ? { source: `${st.players[e.by]?.name ?? ''}’s ${anyName(lentTo)}`, by: e.by, srcCard: lentTo, fa: false }
      : atk ? { source: `${st.players[atk.by]?.name ?? ''}’s ${dcCard(baseId(atk.card!)).name}`, by: atk.by, srcCard: atk.card!, fa: false }
        : { source, by, srcCard, fa }
    const forced = e.by === me && !(defended && (e.kind === 'bottom' || e.kind === 'take')) && (turnPid !== me || between) && (e.kind === 'bottom' || e.kind === 'shuffleIn' || (e.kind === 'take' && !e.source))
    // a Defense's own take-back or bottom-of-deck move (Sword of Night, Raeppasid) is yours, not the Attack's doing
    if (defended && e.by === me && (e.kind === 'bottom' || e.kind === 'take') && !e.source) continue
    if (e.card && picks.has(e.card) && e.kind !== 'swap' && !forced && !(e.kind === 'take' && e.source)) continue
    let line = happenedLine(st, e, me)
    // an effect of your own card names it, never the last card played (Dredge came out as a foe's Attack)
    const own = e.by === me && !!e.source && (e.kind === 'take' || e.kind === 'destroy' || e.kind === 'discard')
    // Recall's discards off your own deck are its cost, chosen by you: nothing done to you
    if (own && e.kind === 'discard') continue
    const byDefense = !own && defended && !!defCard && e.by === me && e.atk === undefined && (e.kind === 'discard' || e.kind === 'topdeck' || e.kind === 'destroy')
    const fx = fxOf(e, me)
    const mad = fx === 'madness' && !!e.card
    const eSource = byDefense ? `Your ${dcCard(baseId(defCard)).name}` : own ? `Your ${dcCard(baseId(e.source!)).name}` : mad ? `${dcCard(baseId(e.card!)).name} · Madness` : ownTurn && srcCard ? `Your ${dcCard(baseId(srcCard)).name}` : at.source
    const eSrcCard = byDefense ? defCard : own ? e.source! : mad ? e.card! : at.srcCard
    const eBy = own || byDefense ? me : mad ? '' : at.by
    const meant = own || byDefense || mad || lentTo ? '' : eSrcCard ? meantOf(eSrcCard, at.fa) : ''
    // a swap's card, and anything of yours, you may read; so the row carries it
    // W5b: a knocked-out commander says its new price (it was cost - 2 before, it's cost now)
    const ko = e.kind === 'destroy' && e.by === me && e.card && wlCommander(baseId(e.card)) ? wolCallCost(st, me) : null
    if (ko !== null && e.card) line = `Your ${dcCard(baseId(e.card)).name} was knocked out. Calling it now costs ${ko} (${ko - KO_TAX} + ${KO_TAX}).`
    if (line) out.push({ n: e.n, line, source: eSource, fx, tag: happenedTag(e, me), ...(e.card ? { card: e.card } : {}), ...(eBy ? { by: eBy } : {}), ...(eSrcCard ? { srcCard: eSrcCard } : {}), ...(meant ? { meant } : {}), ...(turnPid && !between && !at.fa ? { turn: st.players[turnPid]?.name ?? '' } : {}) })
  }
  return out
}

/** What came of an attack that hit `me` (its `hit` entry, `n`): 'going' while it isn't over (someone is still choosing),
 *  'touched' if it did something to them (or they chose something for it), or, finished having done nothing to them,
 *  who it was from, for the panel to say it didn't affect them. */
export interface Untouched { source: string; card: string; atkN: number; by?: string
  /** your cards it turned over for everyone, when that's all it did (`from` 'hand': out of your hand) */
  shown?: { card: string; note?: string; from?: string }[] }

/** The news for an Attack that only turned cards of yours over (untouchedBy's `shown`): its own headline, the Attack's
 *  words, which card, and that nothing came of it. `nothing`: none of your cards moved (zonesSig); when one did with
 *  nothing in the log to say how, the line stops at what was shown. `n` is the hit's entry in the log. */
export function shownItem(st: DcState, me: string, what: Untouched, n: number, nothing = true): HappenedItem {
  const shown = what.shown ?? []
  const hand = shown.some(c => c.from === 'hand')
  const atk = dcCard(baseId(what.card)).name
  const name = (c: string) => dcCard(baseId(c)).name
  const one = shown.length === 1 ? shown[0] : null
  const said = (c: { note?: string }) => !!c.note && !/^revealed$/i.test(c.note)
  const note = one && said(one) ? ` (${one.note})` : ''
  const marked = shown.filter(said).length
  const what1 = one
    ? (hand ? `You showed ${name(one.card)} from your hand${note}.` : `${atk} turned over ${name(one.card)}, the top of your deck${note}.`)
    : hand ? `You showed your hand: ${shown.length} cards${marked ? `, ${marked} of them counting` : ', none that it was looking for'}.`
      : `${atk} turned over ${shown.length} of your cards: ${andList(shown.map(c => name(c.card)))}.`
  const meant = meantOf(what.card, !what.by)
  const card = (one ?? shown[0])?.card
  return {
    n, atkN: what.atkN, fx: hand ? 'revealed' : 'shown', tag: ['■ SHOWN', 'n'], source: what.source, srcCard: what.card,
    line: what1 + (nothing ? (one && !hand ? ' Nothing else happened to your cards.' : ' Nothing came of it.') : ''),
    ...(card ? { card } : {}), ...(what.by ? { by: what.by } : {}), ...(meant ? { meant } : {}),
    ...(st.turn && st.turn.pid !== me ? { turn: st.players[st.turn.pid]?.name ?? '' } : {}),
  }
}

export function untouchedBy(st: DcState, me: string, n: number): Untouched | 'going' | 'touched' {
  const live = liveLog(st.log)
  const i = live.findIndex(e => e.n === n)
  const hit = live[i]
  if (!hit || hit.kind !== 'hit' || hit.by !== me || !hit.card) return 'touched'
  const id = baseId(hit.card)
  // its effect is in the hit itself (Volthoom: your commander costs more), and has its own news
  if (taxHit(hit, me)) return 'touched'
  const said = (attack: DcState['log'][number] | undefined, shown: NonNullable<Untouched['shown']>): Untouched => {
    const name = dcCard(id).name
    return { card: id, atkN: attack?.n ?? n, ...(attack?.by ? { by: attack.by } : {}), source: attack?.by ? `${st.players[attack.by]?.name ?? ''}’s ${name}` : `${name} appeared`, ...(shown.length ? { shown } : {}) }
  }
  // the engine marked the hit with its Attack: what came of it is every entry written under that Attack, wherever it
  // is in the log (another Attack may have landed while this one waited on a player, and its entries are not this
  // one's); and it is going for as long as any of its work is left, on either track
  if (hit.atk !== undefined) {
    const a = hit.atk
    if (st.pending?.atk === a || st.bg?.pending?.atk === a || st.queue.some(op => op.atk === a) || st.bg?.queue.some(op => op.atk === a)) return 'going'
    const mine: NonNullable<Untouched['shown']> = []
    for (const e of live.slice(i + 1)) {
      if (e.atk !== a || e.kind === 'hit') continue
      if (e.kind === 'show') { if (e.by === me && e.card) mine.push({ card: e.card, ...(e.note ? { note: e.note } : {}), ...(e.from ? { from: e.from } : {}) }); continue }
      if (e.by === me || e.to === me || e.victim === me) return 'touched'
      if (e.kind === 'freeze' && st.players[me]?.heroDown) return 'touched'
    }
    return said(live.find(e => e.n === a && e.kind === 'attack'), mine)
  }
  // still going: a prompt of this attack's open on either track
  const going = (q: DcState['pending']) => !!q && (q.cont.card === id || q.cont.data?.cardId === id || (q.cont.data?.next as { card?: string } | undefined)?.card === id)
  if (going(st.pending) || going(st.bg?.pending)) return 'going'
  // what came of it, up to whatever comes next at the table (another attack, a card played, a buy, the turn's end)
  let done = false
  const shown: NonNullable<Untouched['shown']> = []
  const see = (e: DcState['log'][number]) => { if (e.card) shown.push({ card: e.card, ...(e.note ? { note: e.note } : {}), ...(e.from ? { from: e.from } : {}) }) }
  const after = live.slice(i + 1)
  let k = 0
  for (; k < after.length; k++) {
    const e = after[k]
    if (e.kind === 'attack' || e.kind === 'turn' || e.kind === 'cleanup' || e.kind === 'buy' || e.kind === 'defeat' || (e.kind === 'play' && e.by !== me) || (e.kind === 'hit' && e.by === me)) { done = true; break }
    // a card of yours only turned over isn't one touched: it's kept, to be said as that (CARD SHOWN!, YOU REVEALED!)
    if (e.kind === 'show' && e.by === me) { if (!e.source || baseId(e.source) === id) see(e); continue }
    if (e.by === me || e.to === me || e.victim === me) return 'touched'
    if (e.kind === 'freeze' && st.players[me]?.heroDown) return 'touched'
  }
  // the attacker played on while you answered (attacks run on their own track), so what it then did with your answer
  // is logged after their next card: a card of yours it turned over for everyone (Possession) names the Attack itself
  for (const e of after.slice(k)) {
    if (e.kind === 'turn' || e.kind === 'cleanup' || (e.kind === 'hit' && e.by === me)) break
    if (e.kind === 'show' && e.by === me && e.source && baseId(e.source) === id) see(e)
  }
  // nothing after it yet: finished only if nothing at all is waiting
  if (!done && (st.pending || st.bg?.pending || st.queue.length)) return 'going'
  const attack = [...live.slice(0, i)].reverse().find(e => e.kind === 'attack' && e.card && baseId(e.card) === id)
  return said(attack, shown)
}

export interface TurnRecapData {
  pid: string; name: string; cards: { inst: string; how: 'BOUGHT' | 'GAINED' | 'DEFEATED' | 'SEALED' }[]
  /** the Power they made that turn (the cleanup's total), when known */
  power?: number
  /** the Weaknesses their cards gave: one of them (for its picture) and who gained them, in seat order */
  weakness?: string; gave: string[]
  /** the sentence under the cards: Bought Robin and Kick · defeated Black Manta (+4 VP) · Priya and Jo each gained a Weakness */
  line: string
}

/** "A", "A and B", "A, B and C" */
export const andList = (xs: string[]) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]

/** What the player before the newest turn took from the table, for the players after them. Null if nothing, or it was `me`. */
export function turnRecap(st: DcState, me: string): TurnRecapData | null {
  const live = liveLog(st.log)
  const starts = live.filter(e => e.kind === 'turn')
  const last = starts[starts.length - 1], before = starts[starts.length - 2]
  if (!last || !before || before.by === me) return null
  const cards: TurnRecapData['cards'] = []
  const gaveTo = new Set<string>()
  let weakness: string | undefined, power: number | undefined
  for (const e of live) {
    if (e.n <= before.n || e.n >= last.n) continue
    if (e.kind === 'cleanup' && e.by === before.by && typeof e.power === 'number') power = e.power
    // a Weakness a foe gained on their turn: their cards gave it (Poison Ivy, Black Manta's First Appearance…)
    if (e.kind === 'gain' && e.from === 'weakness' && e.by !== before.by && e.card) { gaveTo.add(e.by); weakness ??= e.card; continue }
    if (e.by !== before.by || !e.card) continue
    if (e.kind === 'defeat') cards.push({ inst: e.card, how: 'DEFEATED' })
    else if (e.kind === 'buy' && !live.some(x => x.kind === 'defeat' && x.card === e.card)) cards.push({ inst: e.card, how: 'BOUGHT' })
    else if (e.kind === 'gain' && e.from !== 'weakness') cards.push({ inst: e.card, how: 'GAINED' })
    else if (e.kind === 'seal' && e.from === 'lineUp') cards.push({ inst: e.card, how: 'SEALED' })
  }
  const gave = st.seatOrder.filter(pid => gaveTo.has(pid))
  if (!cards.length && !gave.length) return null
  const named = (how: TurnRecapData['cards'][number]['how']) => cards.filter(c => c.how === how).map(c => dcCard(baseId(c.inst)).name)
  const who = gave.map(pid => (pid === me ? 'you' : st.players[pid]?.name ?? ''))
  const parts = [
    named('BOUGHT').length ? 'bought ' + andList(named('BOUGHT')) : '',
    named('GAINED').length ? 'gained ' + andList(named('GAINED')) : '',
    ...cards.filter(c => c.how === 'DEFEATED').map(c => {
      const d = dcCard(baseId(c.inst))
      // War of Light: taken as a weapon, it's worth less
      const spoils = live.find(e => e.kind === 'spoils' && e.card === c.inst && e.note === 'weapon')
      return spoils ? `defeated ${d.name} and took it as a weapon (+${spoils.count ?? 0} VP)` : `defeated ${d.name}${d.vp ? ` (+${d.vp} VP)` : ''}`
    }),
    named('SEALED').length ? 'Sealed ' + andList(named('SEALED')) : '',
    who.length ? `${andList(who)} ${who.length > 1 ? 'each gained' : 'gained'} a Weakness` : '',
  ].filter(Boolean)
  const line = parts.join(' · ').replace(/^./, c => c.toUpperCase())
  return { pid: before.by, name: st.players[before.by]?.name ?? '', cards, gave, line, ...(weakness ? { weakness } : {}), ...(power !== undefined ? { power } : {}) }
}

/** Saltroad: a seat's Legend and its Master's Vow (the House's colour, kept or locked). */
function srSeat(st: DcState, pid: string): Pick<Seat, 'legend' | 'vow'> {
  const m = masterOf(pid, st)
  const p = st.players[pid]
  const house = m?.wl.colour
  return {
    legend: srLegend(st, pid),
    ...(m && p && (house === 'wardens' || house === 'runners' || house === 'embers' || house === 'ledgers')
      ? { vow: { house, kept: !!p.srVowKept, at: Math.min(p.srVow ?? 0, m.vow.n), n: m.vow.n } } : {}),
  }
}

/** War of Light: a player's commander for the crown on their token (W3): its Corps colour, in play or waiting. */
function crownOf(st: DcState, pid: string): { cmd?: Seat['cmd'] } {
  // the commander actually in play wins (under Volthoom the one waiting beside you is the stolen one)
  const inst = st.players[pid].locations.find(l => !!wlCommander(baseId(l))) ?? wolCommanderInst(st, pid)
  const c = inst ? wlCardOrNull(baseId(inst)) : undefined
  if (!inst || !c?.wl) return {}
  const hx = CORPS_HEX[c.wl.colour]
  return { cmd: { hex: hx.hex, light: hx.light, inPlay: st.players[pid].locations.includes(inst), name: c.name } }
}
