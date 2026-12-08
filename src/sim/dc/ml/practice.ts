// War of Light ML bot (docs/ml.md, "Practice games"): games that put the learner somewhere it rarely goes by itself. One
// seat (lineup[0]) is the practice seat: it may be dealt a chosen commander, the game may bring a chosen Super-Villain
// next, and some of its turn moves are made for it. Those are recorded as forced (src 1), which the trainer weighs by
// how they turned out (ml/wolml/ppo.py): a forced move that loses is learned against. In look-ahead practice the moves
// are the net's own, thought out in guessed worlds (search.ts) and recorded as src 2: what the trainer moves the policy
// towards. Nothing here rewards anything. The base set has two kinds: look-ahead, and hero practice (a chosen hero, its
// buys pushed towards the cards that hero rewards: baseHeroFit), so the weak heroes get played well (decision 583).
import { waitingOn } from '../../../utils/dcLogic'
import type { DcState } from '../../../types/dc'
import type { Move } from '../../../utils/dc/bots/types'
import { baseId, cardOf, clone, ownedCards } from '../../../utils/dc/core'
import { baseHeroFit } from '../../../utils/dc/bots/baseOps'
import { BASE_CARD_IDS, CARD_IDS, V3_NUMS } from '../../../utils/dc/ml/encode'
import type { Net } from '../../../utils/dc/ml/net'
import type { Forcer, Item } from '../../../utils/dc/ml/netBot'
import { passiveMove, type PassiveRules } from '../../../utils/dc/ml/rules'
import { thinkingBot } from '../../../utils/dc/ml/search'
import { STYLE_BETA, engineWeight, isEngine, type EngineName } from '../../../utils/dc/ml/styles'
import { suits } from '../../../utils/dc/ml/features'
import { WL_HEROES } from '../../../data/dcWolCards'
import { wlbOn } from '../../../utils/dc/wolPatch'

export type PracticeKind = 'commander' | 'passive' | 'opening' | 'user' | 'search' | 'engine' | 'hero'

/** The kinds the base set can play: the others are War of Light's (its commanders, Super-Villains and engines). */
export const BASE_PRACTICE: readonly PracticeKind[] = ['search', 'hero']

/** The Super-Villains a game can be told to bring next: those whose passive asks something of the player. Nekron is every
 *  game's first, so he needs no practice and can't be placed. */
export const SITUATIONS = {
  butcher: 'wlSvButcher', atrocitus: 'wlSvAtrocitus', krona: 'wlSvKrona', parallax: 'wlSvParallax', antiMonitor: 'wlSvAntiMonitor',
} as const
export type Situation = keyof typeof SITUATIONS

export type Practice = {
  kind: PracticeKind
  /** the chance a forced move is taken, each time one could be; search: the chance a turn is thought out */
  p: number
  /** the practice seat's commander or base hero (the seat dealt it, if any, gets the practice seat's own) */
  hero?: string
  /** the Super-Villain who follows Nekron */
  sv?: Situation
  /** opening and engine: the seat's first this many turns */
  turns?: number
  /** engine: whose cards are bought (styles.ts ENGINES) */
  engine?: EngineName
  /** user: the cards to buy, each once for each time it is listed */
  cards?: string[]
  /** search: the guessed worlds a choice is tried in, and the next best plays tried beside the net's own move */
  worlds?: number
  top?: number
  /** search: at most this many choices of a turn are thought out (a long turn costs far more the more it has left) */
  most?: number
}

/** The seat (from 0) that lineup[0] takes in game `g` of an `n`-seat table: the runner turns the bots round the seats,
 *  game by game (runGame). */
export const heroSeat = (n: number, g: number) => (n - (g % n)) % n

/** runGame's `prepare` for a practice game: the dealt room with the practice seat's commander and the Super-Villain
 *  after Nekron as asked. */
export function practiceStart(p: Practice, seat: number): (st: DcState) => DcState {
  return dealt => {
    const st = clone(dealt)
    if (p.hero) {
      const mine = st.players[st.seatOrder[seat]]
      const holder = st.seatOrder.map(id => st.players[id]).find(x => x.hero === p.hero)
      if (holder) holder.hero = mine.hero
      mine.hero = p.hero
    }
    if (p.sv) {
      const id = SITUATIONS[p.sv]
      if (!id) throw new Error(`practice: no such situation ${p.sv}`)
      // Nekron stays on top, face up: the one asked for comes next, from further down the pile or in place of another
      const pile = st.superVillains
      const at = pile.findIndex(c => baseId(c) === id)
      if (at > 1) [pile[1], pile[at]] = [pile[at], pile[1]]
      else if (at < 0) pile[1] = `${id}#0`
    }
    return st
  }
}

/** What the passive practice plays for the seat (ml/rules.ts). Which card the Butcher gets is still the net's answer. */
const PASSIVE: PassiveRules = { feed: 'punch', dodge: true, plague: true }

/** The net has come to the end of its plays: what it rates highest is buying or ending the turn. A buy forced before
 *  that would cut the turn's Power short. */
function spending(items: readonly Item<Move>[], scores: ArrayLike<number>): boolean {
  let best = 0
  for (let i = 1; i < items.length; i++) if (scores[i] > scores[best]) best = i
  const kind = items[best].it.kind
  return kind === 'buy' || kind === 'end'
}

const buysWhere = (items: readonly Item<Move>[], which: (x: Item<Move>) => boolean) =>
  items.flatMap((x, i) => (x.it.kind === 'buy' && which(x) ? [i] : []))
const top = (at: readonly number[], scores: ArrayLike<number>) => at.reduce((a, b) => (scores[b] > scores[a] ? b : a))

/** Look-ahead: each turn, with chance p, the choices of the turn that can be tried out in guessed worlds are (the first
 *  `most` of them), by the practice seat's own net, and the move found is the one made. Where there is nothing to try
 *  (answers, no play left to order) the net samples as ever. */
function searchForcer(p: Practice, net: Net): Forcer {
  let searched = false
  const thinker = thinkingBot(net, { worlds: p.worlds ?? 6, top: p.top ?? 3, onSearched: () => { searched = true } })
  const most = p.most ?? Infinity
  let turn = -1
  let left = 0
  return {
    src: 2,
    move(st, pid, items, rng) {
      if (st.turn?.pid !== pid || waitingOn(st).length) return null
      if ((st.turnCount ?? 0) !== turn) { turn = st.turnCount ?? 0; left = rng() < p.p ? most : 0 }
      if (left <= 0) return null
      searched = false
      const m = thinker.plan!(st, pid, items.map(x => x.it), rng)
      if (!searched) return null
      left -= 1
      const i = items.findIndex(x => x.it === m)
      return i < 0 ? null : i
    },
  }
}

/** The practice seat's forcer, for one game. `net`: the seat's own, which look-ahead thinks with. */
export function practiceForcer(p: Practice, net?: Net): Forcer {
  if (p.kind === 'search') {
    if (!net) throw new Error('practice: look-ahead needs the net')
    return searchForcer(p, net)
  }
  if (p.kind === 'engine' && !isEngine(p.engine ?? '')) throw new Error(`practice: no such engine ${p.engine}`)
  const wanted = [...(p.cards ?? [])]
  return {
    src: 1,
    move(st, pid, items, rng, scores) {
      if (p.kind === 'passive') {
        const m = passiveMove(st, pid, items.map(x => x.it), PASSIVE)
        return m && rng() < p.p ? items.findIndex(x => x.it === m) : null
      }
      if ((p.kind === 'opening' || p.kind === 'engine') && (st.turnCount ?? 0) > (p.turns ?? (p.kind === 'engine' ? 6 : 2)) * st.seatOrder.length) return null
      if (!spending(items, scores)) return null
      const card = (x: Item<Move>) => CARD_IDS[x.opt.c1]
      const fit = (x: Item<Move>) => engineWeight(p.engine!, card(x))
      const mine = p.kind === 'hero' ? ownedCards(st.players[pid]).map(cardOf) : []
      // War of Light Balanced: no commander is the seat's until it calls one, so it works toward its hero's
      const toward = p.kind === 'commander' && wlbOn(st) ? WL_HEROES.find(h => h.id === p.hero)?.cmd : undefined
      const at = toward ? buysWhere(items, x => x.opt.c1 > 0 && suits(card(x), toward) === 1)
        : p.kind === 'commander' ? buysWhere(items, x => x.opt.num[V3_NUMS] === 1)
        // (a base game's card indexes are the base card space's)
        : p.kind === 'hero' ? buysWhere(items, x => baseHeroFit(p.hero!, cardOf(BASE_CARD_IDS[x.opt.c1]), mine))
        : p.kind === 'user' ? buysWhere(items, x => wanted.includes(card(x)))
          : p.kind === 'engine' ? buysWhere(items, x => fit(x) > 0)
            : buysWhere(items, () => true)
      if (!at.length || rng() >= p.p) return null
      if (p.kind === 'opening') return at[Math.floor(rng() * at.length)]
      // the net's own rating with the style's nudge on top (an engine's own cards ahead of its partners)
      if (p.kind === 'engine') return top(at, items.map((x, i) => scores[i] + STYLE_BETA * fit(x)))
      const i = top(at, scores)
      if (p.kind === 'user') wanted.splice(wanted.indexOf(card(items[i])), 1)
      return i
    },
  }
}
