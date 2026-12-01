// War of Light "az" (docs/az.md, S7): the engine's fingerprint. rulesHash covers WL_RULES' numbers and CARD_HASH the card
// table, so neither moves when the engine's code for a card is fixed. This does: a fixed set of seeded games at 2 to 5
// players, played by a seeded generator under one fixed order (below; no net, no bot anyone tunes), hashing every room
// the games pass through and how many choices each decision offered. A model's manifest and every shard carry it, and
// the trainer leaves out rows made under another one, as it does for other rules.
//
// A game shows only the cards it reaches (docs/az.md, S7: a fix to what these games never do goes unseen). The
// Super-Villains are arranged so that each one's passive gets games of its own: left to the deal, the one every game
// starts with is on top most of the time and some of the others hardly ever.
//
// Not hashed: the log and the sentences a prompt shows (so rewording changes nothing). It does move with anything that
// moves a game: the order of legal moves or of a room's fields, an extra log entry (the dice are made from their count),
// the setup, and the actor's own game loop (actor.ts playRoom), which these games are played by. Sim and training only:
// the app never loads az.
import { createHash } from 'node:crypto'
import { WL_SUPER_VILLAINS } from '../../../data/dcWolCards'
import type { DcState } from '../../../types/dc'
import { mix, mulberry32 } from '../../../utils/dc/bots/rng'
import type { Move } from '../../../utils/dc/bots/types'
import { playRoom } from './actor'

/** The games hashed and the turn each is cut at (docs/az.md, S7: what they reach, and what they cost). */
export const FINGERPRINT_GAMES = 20
export const FINGERPRINT_TURNS = 100
const SEED = 0x57a1

/** the log, and fields that hold only words for people */
const WORDS: ReadonlySet<string> = new Set(['log', 'text', 'label', 'note', 'verb'])
const rules = (key: string, value: unknown) => (WORDS.has(key) ? undefined : value)

export interface FingerprintOptions {
  games?: number
  turnCap?: number
  /** each room as the games reach it, with the game's number (for measuring what they reach) */
  onState?: (st: DcState, game: number) => void
}

/** How often a game of even number plays a card when it could also do something else. */
const EVEN_PLAYS_FIRST = 0.75

/** The moves of a turn the chooser draws from (empty: whatever is left): the cards to play while there are any, otherwise
 *  anything but ending the turn. Drawn evenly from everything, the games end their turns early and buy little; and with
 *  every card played first, an ability that needs a card in hand is never used, so every other game does so only
 *  EVEN_PLAYS_FIRST of the time. */
function preferred(moves: readonly Move[], dice: () => number, game: number): number[] {
  const where = (keep: (m: Move) => boolean) => moves.flatMap((m, i) => (keep(m) ? [i] : []))
  const plays = where(m => m.kind === 'play')
  const playFirst = game % 2 === 1 || dice() < EVEN_PLAYS_FIRST
  return plays.length && playFirst ? plays : where(m => m.kind !== 'end')
}

/** Game `game`'s Super-Villain stack: the nine that don't start a game take turns, on top from the first turn in the
 *  first nine games, then next in line in the nine after (so its First Appearance comes when the first is beaten), and
 *  the games past those as dealt. */
function arrange(st: DcState, game: number) {
  const others = WL_SUPER_VILLAINS.length - 1
  if (game >= 2 * others) return
  const inst = `${WL_SUPER_VILLAINS[1 + (game % others)].id}#0`
  const list = st.superVillains.filter(c => c !== inst)
  list.splice(game < others ? 0 : 1, 0, inst)
  st.superVillains = list.slice(0, st.superVillains.length)
}

/** The fingerprint of the engine as it is now. */
export function fingerprintOf(o: FingerprintOptions = {}): string {
  const games = o.games ?? FINGERPRINT_GAMES, turnCap = o.turnCap ?? FINGERPRINT_TURNS
  const h = createHash('sha256')
  for (let game = 0; game < games; game++) {
    const dice = mulberry32(mix(SEED, game, 9))
    const out = playRoom({
      players: 2 + (game % 4), seed: SEED, game, turnCap, checkEvery: 0,
      prepare: st => arrange(st, game),
      decide: pt => {
        const from = pt.ask.kind === 'move' ? preferred(pt.choices as Move[], dice, game) : []
        const index = from.length ? from[Math.floor(dice() * from.length)] : Math.floor(dice() * pt.choices.length)
        h.update(`${pt.choices.length}:${index};`)
        return { index }
      },
      onState: st => {
        h.update(JSON.stringify(st, rules))
        o.onState?.(st, game)
      },
    })
    // a game the engine fails in counts as that, not by the message (its paths differ between builds)
    h.update(JSON.stringify([out.moves, out.end.winners ?? null, out.end.scores ?? null, out.gaveUp, out.refusedAnswers, !!out.error]))
  }
  return h.digest('hex').slice(0, 16)
}

let kept: string | null = null
/** The fingerprint, worked out once a process (a few seconds). */
export const engineFingerprint = (): string => (kept ??= fingerprintOf())
