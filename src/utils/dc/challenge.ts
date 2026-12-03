// Solo challenges (docs/games/dc.md "Solo challenges"): two ladders of six rungs, the base set's and War of Light's, and
// the day's deal against the Champion. Each is a two-seat game, you and one bot, dealt from a seed: a fixed deal is the
// same every try; a hero rung picks, from a fresh salt, the first seed that deals you the rung's hero (and, where the
// rung says so, puts the bot first). The engine is never changed: a challenge is a lobby, a seed and a stamp
// (`challenge`) the engine never reads. Pure.
import type { DcChallenge, DcState } from '../../types/dc'
import { buildDcBot, setDcBaseOptions, setDcOptions, startDc } from './core'
import { dailySeed, dailySet } from '../board/daily'

export type ChallengeSet = 'base' | 'wol'
export type ChallengeLevel = DcChallenge['level']

export interface Rung {
  /** 'base-3', 'wol-6' */
  id: string
  set: ChallengeSet
  n: 1 | 2 | 3 | 4 | 5 | 6
  level: ChallengeLevel
  /** a fixed deal (the same cards every try) or a hero you must play */
  kind: 'deal' | 'hero'
  seed?: number
  hero?: string
  /** the bot takes the first turn */
  botFirst?: true
  /** the hero's name, for the line */
  heroName?: string
}

/** The bot's seat id in every challenge. */
export const CHALLENGE_BOT = 'champ'
export const LEVEL_LABEL: Record<ChallengeLevel, string> = { expert: 'Expert', master: 'Master', champion: 'The Champion' }

// a fixed deal's heroName is the hero its seed deals you (pinned in challenge.test.ts)
const deal = (set: ChallengeSet, n: Rung['n'], level: ChallengeLevel, seed: number, heroName: string): Rung => ({ id: `${set}-${n}`, set, n, level, kind: 'deal', seed, heroName })
const hero = (set: ChallengeSet, n: Rung['n'], level: ChallengeLevel, id: string, heroName: string, botFirst = false): Rung =>
  ({ id: `${set}-${n}`, set, n, level, kind: 'hero', hero: id, heroName, ...(botFirst ? { botFirst: true as const } : {}) })

/** The two ladders: Expert, Expert, Master, Master, Champion, Champion; odd rungs a fixed deal, even rungs a hero.
 *  Retuning a rung is one line here (its deal is pinned in challenge.test.ts). */
export const RUNGS: Rung[] = [
  deal('base', 1, 'expert', 101, 'Cyborg'),
  hero('base', 2, 'expert', 'aquaman', 'Aquaman'),
  deal('base', 3, 'master', 303, 'The Flash'),
  hero('base', 4, 'master', 'greenLantern', 'Green Lantern'),
  deal('base', 5, 'champion', 505, 'Superman'),
  hero('base', 6, 'champion', 'cyborg', 'Cyborg', true),
  deal('wol', 1, 'expert', 202, 'Black Hand'),
  hero('wol', 2, 'expert', 'wlhKyle', 'Kyle Rayner'),
  deal('wol', 3, 'master', 404, 'Hawkman'),
  hero('wol', 4, 'master', 'wlhBlackHand', 'Black Hand'),
  deal('wol', 5, 'champion', 606, 'Mera'),
  hero('wol', 6, 'champion', 'wlhPsychoPirate', 'Psycho-Pirate', true),
]

export const rungsOf = (set: ChallengeSet) => RUNGS.filter(r => r.set === set)
export const rungById = (id: string) => RUNGS.find(r => r.id === id)

/** A rung's line under its name. */
export function rungLine(r: Rung): string {
  if (r.kind === 'deal') return `A fixed deal · you play ${r.heroName}`
  return `You play ${r.heroName}${r.botFirst ? ` · ${r.level === 'champion' ? 'Champion' : 'bot'} first` : ''}`
}

/** The lobby a challenge is dealt from: this set alone (no Blackest Night, draft, hints or grades), you and one bot at
 *  `level`, in that order. Null outside a lobby or when you aren't seated. */
export function challengeLobby(gs: DcState, me: string, set: ChallengeSet, level: ChallengeLevel): DcState | null {
  if (gs.phase !== 'lobby' || !gs.players[me]) return null
  const base = setDcOptions(gs, 'base')
  const s = base && setDcBaseOptions(base, { wol: set === 'wol', bn: false, draft: false, hints: false, grades: false, printed: false })
  if (!s) return null
  const mine = { ...s.players[me], seatIndex: 0 }
  s.players = { [me]: mine, [CHALLENGE_BOT]: buildDcBot(CHALLENGE_BOT, LEVEL_LABEL[level], level, 1) }
  s.seatOrder = [me, CHALLENGE_BOT]
  delete s.challenge
  return s
}

/** A 32-bit mix (a salt and a try into a seed). */
function mix(n: number): number {
  let h = n | 0
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) | 0
}

/** The most seeds a hero rung tries before it gives up. */
export const HERO_TRIES = 2000

/** Deal a rung from its lobby (challengeLobby): a fixed deal from its seed; a hero rung from the first seed after `salt`
 *  that deals you its hero (and puts the bot first, where it says). Null if no deal could be made. */
export function dealRung(lobby: DcState, me: string, rung: Rung, salt: number): DcState | null {
  const stamp = (next: DcState, seed: number): DcState => ({
    ...next, challenge: { kind: 'ladder', id: rung.id, set: rung.set, level: rung.level, seed, ...(rung.hero ? { hero: rung.hero } : {}) },
  })
  if (rung.kind === 'deal') {
    const next = startDc(lobby, rung.seed ?? 0)
    return next ? stamp(next, rung.seed ?? 0) : null
  }
  for (let k = 0; k < HERO_TRIES; k++) {
    const seed = mix(salt + k * 0x9e3779b9)
    const next = startDc(lobby, seed)
    if (!next) return null
    if (next.players[me]?.hero !== rung.hero) continue
    if (rung.botFirst && next.turn?.pid !== CHALLENGE_BOT) continue
    return stamp(next, seed)
  }
  return null
}

/** Deal the day's deal from its lobby (challengeLobby with the day's set and the Champion): the same for everyone. */
export function dealDaily(lobby: DcState, key: string, ranked: boolean): DcState | null {
  const set = dailySet(key)
  const seed = dailySeed(key, set)
  const next = startDc(lobby, seed)
  if (!next) return null
  return { ...next, challenge: { kind: 'daily', id: key, set, level: 'champion', seed, ...(ranked ? { ranked: true as const } : {}) } }
}

/** Who won a finished challenge, for you: 'w' alone, 'd' shared with the bot, 'l' otherwise; and the VP of each. */
export function challengeResult(gs: DcState, me: string): { res: 'w' | 'd' | 'l'; vp: number; opp: number } | null {
  if (gs.phase !== 'ended' || !gs.challenge) return null
  const winners = gs.winners ?? []
  const res = winners.includes(me) ? (winners.length > 1 ? 'd' : 'w') : 'l'
  const vp = gs.scores?.find(s => s.pid === me)?.vp ?? 0
  const opp = gs.scores?.find(s => s.pid !== me)?.vp ?? 0
  return { res, vp, opp }
}
