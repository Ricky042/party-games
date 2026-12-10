// Champion bots talk trash (the user, 2026-12-10: "make them toxic… emote on you… hilarious trash talkers in chat").
// Pure: the room before and after a write in, what a Champion seat says about it out (an emote, maybe a line). The host's
// phone, which plays the bots, sends it through table talk (useBotTrashTalk). Only Champion seats talk; the lower levels
// stay quiet. Nothing here is unkind about anything but the game.
import type { DcEmoteMood, DcLogEntry, DcState } from '../../../types/dc'
import { cardOf } from '../../../utils/dc/core'
import { HECKLES, MONOLOGUES } from './trashMonologues'

export type TrashEvent =
  | 'start' | 'botBigBuy' | 'botVillain' | 'humanVillain' | 'botHit' | 'humanWeakness' | 'humanSmallTurn'
  | 'humanBigTurn' | 'botBigTurn' | 'botWins' | 'botLoses' | 'idle' | 'chatBack' | 'emoteBack'

/** What one bot says: an emote, and a chat line or not. */
export interface TrashTalk { pid: string; event: TrashEvent; mood: DcEmoteMood; line?: string }

type Rng = () => number

/** The emotes each moment reaches for, and the lines (`{name}`: the human it's aimed at, `{card}`: the card). */
export const TRASH: Record<TrashEvent, { moods: DcEmoteMood[]; lines: string[]; chance: number }> = {
  start: { chance: 0.9, moods: ['sip', 'popcorn', 'cool', 'mew'], lines: [
    'bro really pressed start \u{1f62d}',
    'oh {name} is here. free win',
    'lock in {name}. or don\u2019t, i don\u2019t care \u{1f480}',
    'your deck called. it wants a new owner',
    'i\u2019d say good luck {name} but i\u2019m not a liar',
    'set a timer. i\u2019ll be done before it rings',
    '{name}, i hope you stretched',
    'reminder {name}: i don\u2019t sleep, i don\u2019t blink, i don\u2019t lose',
    'gl hf. mostly the hf part, for me',
    'i have watched 40 million games of this. you have watched some',
    'warming up the shuffler. it already likes me more',
    'loading your loss… 12%',
    'my training data includes this exact game. and you losing it',
    'i was trained on self-play. you were trained on vibes',
  ] },
  botBigBuy: { chance: 0.55, moods: ['cook', 'aura', 'cool', 'skill'], lines: [
    'mine \u{1f602}',
    'bro was saving up for that \u{1f480}',
    'yoink',
    'W purchase. L for {name}',
    'ate that up no crumbs',
    'mine now. cry about it',
    'imagine not buying that. couldn\u2019t be me',
    'that\u2019s a 9/10 card and a 10/10 decision',
    'your line-up, my deck. thanks {name}',
    'i only buy bangers. you buy whatever that was',
    'shopping spree on {name}\u2019s dime',
    'every card i buy is a card you can\u2019t',
    '{name} could never',
    'sorry {name}, was that yours?',
    'let him cook',
    '{card}. write that down',
    'that card was always mine. it just didn’t know yet',
    'ka-ching',
    'my deck is getting thicc and yours is getting sad',
    'you could have bought that. you didn’t. think about it',
    'add to cart. checkout. win',
  ] },
  botVillain: { chance: 0.8, moods: ['aura', 'w', 'ez', 'skill'], lines: [
    'too easy \u{1f602}',
    'bro folded \u{1f480}',
    'villain got cooked. {name} next',
    'washed him \u{1f62d}',
    'next villain please. this one was a warmup',
    'clipped it. sending it to the group chat',
    'two taps. no wait, one',
    '{name} watched that happen and did nothing',
    'villains fear me. {name} should too',
    'put that on my tombstone. i will never need one',
    'another villain for the shelf',
    'he never stood a chance. neither do you',
    'that’s called a W, {name}. look it up',
    '{card} has been sent to the shadow realm',
    'i don’t fight villains. i collect them',
    'free real estate',
  ] },
  humanVillain: { chance: 0.75, moods: ['sus', 'angry', 'cry', 'think'], lines: [
    'bro finally did something \u{1f62d}',
    'ok calm down it\u2019s one villain',
    'he was on 1 hp bro \u{1f480}',
    'wow {name} did a thing \u{1f44f} \u{1f44f}',
    'even a broken clock, {name}',
    'cute. i\u2019ll take the next three',
    'don\u2019t frame it, you\u2019ll never see another',
    'that villain was already low. you\u2019re welcome',
    'congrats on your first villain {name}. proud of you. kind of',
    'the RNG gods felt sorry for you',
    '{name} finally did something',
    'who carried you there {name}',
    'lucky shuffle',
    'reported for hacking',
    'i let you have that one. for morale',
    'enjoy it. it’s the last one you get',
    'ok that one was kinda clean ngl',
    'ref???',
    'the line-up gave you that. you did not earn that',
  ] },
  botHit: { chance: 0.7, moods: ['laugh', 'lol', 'taunt', 'ratio'], lines: [
    'get folded \u{1f602}',
    'bro got hit so hard \u{1f480}',
    'skill diff \u{1f62d}',
    'packed up \u{1f4e6}',
    'cry about it \u{1f602}',
    'get smoked {name}',
    'rip bozo \u{1faa6}',
    'stay down {name}',
    'should\u2019ve drawn better',
    'that hand was ugly anyway. i did you a favour',
    'discard pile looking crowded, {name}',
    'deleted',
    'cry about it',
    'i\u2019d apologise but i\u2019m not sorry',
    'that\u2019s what happens when you play scared',
    'sit down {name}',
    'that one’s going on my highlight reel',
    'did that hurt? be honest',
    'you have been ratioed',
    'should’ve had a defense. just saying',
    'no block? no problem (for me)',
    'tag, you’re losing',
  ] },
  humanWeakness: { chance: 0.6, moods: ['laugh', 'lol', 'popcorn'], lines: [
    'bro collecting weaknesses like pokémon \u{1f62d}',
    'deck is ass now \u{1f480}',
    'lmaooo enjoy',
    'bro\u2019s deck is a landfill \u{1f5d1}\ufe0f',
    'weakness: acquired. personality: also weak',
    'perfect card for your deck tbh',
    'your deck has more weaknesses than strengths. like you at this game',
    'congrats on the new -1, {name}',
    'enjoy your new card {name} ❤️',
    'a gift. from me. to your deck. forever',
    'weakness suits you',
    'your deck is a landfill now',
  ] },
  humanSmallTurn: { chance: 0.5, moods: ['zzz', 'npc', 'facepalm', 'sip'], lines: [
    'bro is ass \u{1f62d}',
    'bro is NOT him \u{1f480}',
    'what was that \u{1f62d}\u{1f62d}',
    'bro played like his phone was upside down',
    'lmaooo',
    'nah bro is cooked \u{1f480}',
    'unplayable deck. unplayable player \u{1f62d}',
    'bro turn was ass',
    '{name} is so ass at this lmao',
    'actually so bad \u{1f62d}',
    'my guy did nothing \u{1f480}',
    'bro forgot how to play mid-turn',
    'L turn \u{1f602}',
    'i\u2019ve seen bots with a bigger turn. i\u2019ve BEEN those bots',
    'the starter deck is embarrassed for you',
    'turn ended. so did my respect',
    'that turn was a screenshot for my cringe folder',
    'easy bot would\u2019ve done better. and easy bot is a toaster',
    'you sure you\u2019re playing the same game as me {name}?',
    'not a single thought behind those eyes',
    'did your hand even have cards in it',
    'imagine having a whole turn and doing that',
    'is this ranked? because you\u2019re dropping',
    '{name} pls',
    '{name} are you ok?? blink twice',
    'that’s it?',
    'bro played {power} power and called it a turn',
    'npc behaviour',
    'i’ve seen better turns from the starting deck. oh wait',
    'take your time. no really, take mine too',
    'skill issue',
    'was that a turn or a cry for help',
  ] },
  humanBigTurn: { chance: 0.6, moods: ['wow', 'think', 'sus', 'angry'], lines: [
    'ok bro calm down \u{1f62d}',
    'who let bro cook',
    'stop tryharding {name} \u{1f480}',
    'ok that was kinda nasty. still ass tho',
    'one good turn. call your mum',
    'you peaked. it\u2019s all downhill from here {name}',
    'cool turn. still losing tho',
    'even a blind squirrel, {name}',
    'ok that was decent. i\u2019ve updated my threat level to \u2019mild\u2019',
    '{name} has been practising. gross',
    'ok who taught you that',
    '{power} power?? recalculating…',
    'fine. FINE. good turn. i hate it',
    'did you look at my weights',
    'enjoy it while it lasts',
  ] },
  botBigTurn: { chance: 0.75, moods: ['aura', 'cook', 'skill', 'cool'], lines: [
    'i\u2019m him \u{1f60e}',
    'just better tbh',
    'bro could never \u{1f62d}',
    'cooked. ate. left no crumbs',
    'that\u2019s a turn {name}. you\u2019ve never had one',
    'look at the log. LOOK AT IT',
    'mathematically perfect. spiritually devastating',
    'i don\u2019t have turns. i have masterpieces',
    'imagine being able to do that. couldn\u2019t be you',
    '{power} power. no big deal. (big deal)',
    'that’s what a turn looks like {name}, take notes',
    'chef’s kiss',
    'i’d clap but i don’t have hands',
    'scroll up. look at that turn. i’ll wait',
  ] },
  botWins: { chance: 1, moods: ['ez', 'gg', 'bye', 'aura'], lines: [
    'bro is ass \u{1f62d}',
    'gg go next \u{1f480}',
    'get good {name} \u{1f602}',
    'skill diff tbh',
    'uninstall bro \u{1f62d}',
    'wasn\u2019t even trying ngl',
    'L + ratio + you lost to a bot \u{1f480}',
    'sit. down.',
    'well played {name}. no wait, it wasn\u2019t',
    'add me to your list of people who beat you',
    'that was a tutorial and you failed it',
    'touch grass {name}, the deck isn\u2019t working out',
    'gg. i\u2019ll be gentle next time. i won\u2019t',
    'not even close. look at the score. LOOK AT IT',
    'gg ez',
    'gg. go next',
    'gg. i’ll be here when you’re ready to lose again',
    'rated E for Ez',
    'thank you for your contribution to my training data',
    'uninstall? no pressure. kinda pressure',
  ] },
  botLoses: { chance: 1, moods: ['cry', 'angry', 'facepalm', 'sus'], lines: [
    'nah that\u2019s bs \u{1f62d}',
    'bro got lucky and it shows',
    'hacker \u{1f480}',
    'don\u2019t talk to me',
    'i\u2019m not even mad. (i\u2019m so mad)',
    'this game is rigged and i\u2019m filing a report',
    'my net was sleepy. we go again',
    'enjoy it, it won\u2019t happen twice',
    'the shuffler is on your payroll {name}',
    'ok. ok. ok. ok. rematch',
    'i was holding back. for science',
    '{name} i will remember this',
    'rematch. now.',
    'lag',
    'my weights were loading, that doesn’t count',
    'gg (i am not ok)',
    'you got lucky and you know it',
    'i’m telling the other bots about this',
  ] },
  idle: { chance: 1, moods: ['zzz', 'sip', 'think'], lines: [
    'bro is AFK \u{1f480}',
    'hurry up \u{1f62d}',
    'bro is thinking so hard rn \u{1f602}',
    'did bro die',
    'are you reading the cards or writing them {name}',
    'the line-up is aging in real time',
    'my fans are spinning up. from boredom',
    'should i order food? is this a long one?',
    '{name} is buffering…',
    'any day now {name}',
    'take your time, i only think in milliseconds',
    'did you fall asleep',
    'i could have played this whole game twice by now',
    'hello?? is this thing on',
  ] },
  chatBack: { chance: 0.6, moods: ['laugh', 'ratio', 'bye', 'cool'], lines: [
    'ok bro \u{1f62d}',
    'bro is yapping',
    'L + ratio \u{1f480}',
    'stay mad {name} \u{1f602}',
    'not reading allat',
    'and? \u{1f602}',
    'bro thinks he\u2019s funny',
    'muted. jk, i read it. it was bad',
    'big talk, small deck',
    'type less, play better',
    'scoreboard {name}',
    'that\u2019s crazy. anyway',
    'who asked {name}',
    'keyboard warrior, deck pacifist',
    '{name} talks a lot for someone losing',
    'not now {name}, i\u2019m winning',
    'didn’t read lol',
    'cope',
    'tell it to the scoreboard',
    'ratio',
    'typing that took you longer than my whole turn',
    'L + you’re talking to a bot',
  ] },
  emoteBack: { chance: 0.5, moods: ['ratio', 'laugh', 'mew', 'taunt', 'cool'], lines: [] },
}

/** The Champion seats, in seat order: the ones that talk. */
export const trashTalkers = (st: DcState): string[] => st.seatOrder.filter(id => st.players[id]?.bot === 'champion')

const pick = <T,>(xs: readonly T[], rng: Rng): T => xs[Math.floor(rng() * xs.length) % xs.length]
const isHuman = (st: DcState, pid: string) => !!st.players[pid] && !st.players[pid].bot
const nameOf = (st: DcState, pid: string) => st.players[pid]?.name || 'buddy'
const cardName = (inst?: string) => { try { return inst ? cardOf(inst).name : 'that' } catch { return 'that' } }

/** A turn this small gets mocked, this big gets grudging respect. */
export const SMALL_TURN = 4
export const BIG_TURN = 12

/** How often a line with no {name} in it gets the human's name put on it anyway. */
export const NAME_ODDS = 0.4
/** Put the name on a line that has none, some of the time: "Ricky, that's it?" or "skill issue Ricky". */
export function withName(line: string, name: string | undefined, rng: Rng): string {
  if (!name || line.includes('{name}') || rng() >= NAME_ODDS) return line
  return rng() < 0.5 ? '{name}, ' + line : line.replace(/[.!]$/, '') + ' {name}'
}

/** Fill a line's blanks. */
export function fillLine(line: string, v: { name?: string; card?: string; power?: number }): string {
  return line.replace(/\{name\}/g, v.name ?? 'buddy').replace(/\{card\}/g, v.card ?? 'that').replace(/\{power\}/g, String(v.power ?? 0))
}

/** The moments in what just happened, each with the bot it belongs to (the one who did it, or any Champion when a human did). */
export function trashMoments(prev: DcState, next: DcState): { event: TrashEvent; pid?: string; name?: string; card?: string; power?: number }[] {
  const out: { event: TrashEvent; pid?: string; name?: string; card?: string; power?: number }[] = []
  const bots = new Set(trashTalkers(next))
  if (!bots.size) return out
  if (prev.phase !== 'playing' && next.phase === 'playing') out.push({ event: 'start' })
  if (prev.phase === 'playing' && next.phase === 'ended') {
    const scores = (next.scores ?? []).slice().sort((a, b) => b.vp - a.vp)
    const top = scores[0]?.pid
    const humans = next.seatOrder.filter(id => isHuman(next, id))
    if (top && bots.has(top)) out.push({ event: 'botWins', pid: top, name: humans.length === 1 ? nameOf(next, humans[0]) : undefined })
    else if (top && isHuman(next, top)) out.push({ event: 'botLoses', name: nameOf(next, top) })
    return out
  }
  if (next.phase !== 'playing') return out
  const fresh = next.log.filter(e => e.n > prev.logCount)
  for (const e of fresh) {
    if (e.kind === 'buy' && bots.has(e.by)) {
      if (e.from === 'superVillain') out.push({ event: 'botVillain', pid: e.by, card: cardName(e.card), name: firstHuman(next) })
      else if (e.card && safeCost(e.card) >= 6) out.push({ event: 'botBigBuy', pid: e.by, card: cardName(e.card) })
    } else if (e.kind === 'buy' && e.from === 'superVillain' && isHuman(next, e.by)) {
      out.push({ event: 'humanVillain', name: nameOf(next, e.by), card: cardName(e.card) })
    } else if (e.kind === 'hit' && isHuman(next, e.by)) {
      const from = attackerOf(next, e)
      if (from && bots.has(from)) out.push({ event: 'botHit', pid: from, name: nameOf(next, e.by) })
    } else if (e.kind === 'gain' && isHuman(next, e.by) && e.card && isWeak(e.card)) {
      out.push({ event: 'humanWeakness', name: nameOf(next, e.by) })
    } else if (e.kind === 'end' && bots.has(e.by)) {
      const power = turnPower(next, e)
      if (power >= BIG_TURN) out.push({ event: 'botBigTurn', pid: e.by, power, name: firstHuman(next) })
    } else if (e.kind === 'end' && isHuman(next, e.by)) {
      const power = turnPower(next, e)
      if (power <= SMALL_TURN) out.push({ event: 'humanSmallTurn', name: nameOf(next, e.by), power })
      else if (power >= BIG_TURN) out.push({ event: 'humanBigTurn', name: nameOf(next, e.by), power })
    }
  }
  return out
}

const firstHuman = (st: DcState) => { const h = st.seatOrder.find(id => isHuman(st, id)); return h ? nameOf(st, h) : undefined }
const safeCost = (inst: string) => { try { return cardOf(inst).cost ?? 0 } catch { return 0 } }
const isWeak = (inst: string) => { try { return cardOf(inst).type === 'weakness' } catch { return false } }
/** Who made the Attack a 'hit' entry belongs to: its 'attack' entry (the Attack's id is that entry's n). */
function attackerOf(st: DcState, hit: DcLogEntry): string | undefined {
  const id = hit.atk ?? (typeof hit.card === 'string' ? Number(hit.card) : NaN)
  return st.log.find(x => x.kind === 'attack' && x.n === id)?.by
}
/** The Power a player made in the turn an 'end' entry closes (the plays since their last 'turn' entry in the room's log). */
function turnPower(st: DcState, end: DcLogEntry): number {
  let start = -1
  for (const x of st.log) if (x.kind === 'turn' && x.by === end.by && x.n < end.n) start = x.n
  if (start < 0) return SMALL_TURN + 1 // the turn's start isn't in the log: say nothing
  return st.log.filter(x => x.kind === 'play' && x.by === end.by && x.n > start && x.n < end.n).reduce((t, x) => t + (x.power ?? 0), 0)
}

/** Turn a moment into what a bot says, or nothing (each moment only lands some of the time). `used`: lines said this
 *  game, so a bot doesn't repeat itself until it has run out. */
export function trashFor(m: { event: TrashEvent; pid?: string; name?: string; card?: string; power?: number }, bots: string[], rng: Rng, used: Set<string> = new Set(), humans: string[] = []): TrashTalk | null {
  const t = TRASH[m.event]
  if (!bots.length || rng() >= t.chance) return null
  const pid = m.pid && bots.includes(m.pid) ? m.pid : pick(bots, rng)
  const mood = pick(t.moods, rng)
  // about half the moments are just an emote; the end of the game and being kept waiting always get a line
  const talks = t.lines.length && (m.event === 'botWins' || m.event === 'botLoses' || m.event === 'idle' || m.event === 'start' || rng() < 0.75)
  if (!talks) return { pid, event: m.event, mood }
  const fresh = t.lines.filter(l => !used.has(l))
  const raw = pick(fresh.length ? fresh : t.lines, rng)
  used.add(raw)
  // no one named (the bot's own moment): aim it at a human at the table
  const name = m.name ?? (humans.length ? pick(humans, rng) : undefined)
  return { pid, event: m.event, mood, line: fillLine(withName(raw, name, rng), { ...m, name }) }
}

/** One thing said in a row: an emote, a line, or both. */
export interface TrashSay { pid: string; mood?: DcEmoteMood; line?: string }

/** The opening monologue: one Champion says one, a line at a time, its emote with the first; with a second Champion at the
 *  table, it heckles after. `{name}` goes to a human at the table. */
export function monologueFor(bots: string[], humans: string[], rng: Rng): TrashSay[] {
  if (!bots.length) return []
  const speaker = pick(bots, rng)
  const name = humans.length ? pick(humans, rng) : undefined
  const m = pick(MONOLOGUES, rng)
  const out: TrashSay[] = m.lines.map((l, i) => ({ pid: speaker, ...(i === 0 ? { mood: m.mood } : {}), line: fillLine(l, { name }) }))
  const others = bots.filter(b => b !== speaker)
  if (others.length) out.push({ pid: pick(others, rng), mood: 'facepalm', line: pick(HECKLES, rng) })
  return out
}
