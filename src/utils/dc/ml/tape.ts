// War of Light ML bot (docs/ml.md "Learning from the user's games"): the tape of one game against the Champion, read off
// the room's log as the host's phone sees it, for the trainer to learn from. It holds card and hero ids and numbers
// only: no names, no ids of players, seats or rooms (a commander's card is named for its owner, so none is kept). Pure.
import { wlCommander } from '../../../data/dcWolCards'
import type { DcState } from '../../../types/dc'
import { baseId, ownedCards } from '../core'

export interface TapeSeat {
  /** a human, the Champion, or another bot */
  k: 'h' | 'c' | 'b'
  hero: string
  w: boolean
  vp: number
  /** the seat's own turn the commander was first called on (-1: never) */
  called: number
  /** [own turn, card id, 'vp' (a Kick) or 'sv' (a Super-Villain)] */
  buys: [number, string][]
  /** cards fed to the Butcher */
  fed: number
  /** card id → how many it ended with (commanders aside) */
  own: Record<string, number>
  /** voted out of the game */
  x?: true
}

export interface WolTape {
  v: 1
  n: number
  build: string
  /** which Champion weights this phone played ('': it never got them, and Master played its seats) */
  champ: string
  /** part of the game wasn't seen (the host's phone reloaded, or took over as host) */
  partial: boolean
  turns: number
  /** in turn order */
  seats: TapeSeat[]
}

/** Something that happened, at the log entry it was seen at (so an undo can take it back). */
type Event = { n: number; pid: string } & ({ what: 'turn' | 'call' } | { what: 'buy'; id: string } | { what: 'fed'; count: number })

/** Whether a game is one to keep a tape of: War of Light, with the Champion and a human. */
export function tapeWorthy(st: DcState): boolean {
  const seats = st.seatOrder.map(id => st.players[id])
  return !!st.wol && seats.some(p => p?.bot === 'champion') && seats.some(p => p && !p.bot)
}

/** One game watched: `feed` every state the room goes through, `finish` once it is over. */
export class TapeRecorder {
  private seen = 0
  private partial = false
  private fed = 0
  private turn = ''
  private events: Event[] = []
  private started = false

  /** The room's log ran backwards: another game. */
  stale(st: DcState): boolean { return st.logCount < this.seen }

  feed(st: DcState) {
    if (!this.started) {
      this.started = true
      // fed before the first look: whose it was can't be told any more
      if (st.wlFed) this.partial = true
    }
    // entries came and went unseen (the log keeps only its newest)
    if (st.logCount > this.seen && (st.log[0]?.n ?? Infinity) > this.seen + 1) this.partial = true
    for (const e of st.log) {
      if (e.n <= this.seen) continue
      this.seen = e.n
      if (e.kind === 'undo') {
        // the moves taken back: the `count` entries before this one
        const kept = e.n - 1 - (e.count ?? 0)
        this.events = this.events.filter(x => x.n <= kept)
      } else if (e.kind === 'turn') {
        this.turn = e.by
        this.events.push({ n: e.n, pid: e.by, what: 'turn' })
      } else if ((e.kind === 'buy' || e.kind === 'defeat') && e.by === this.turn) {
        const id = e.kind === 'defeat' ? 'sv' : e.from === 'kick' ? 'vp' : e.card ? baseId(e.card) : '?'
        this.events.push({ n: e.n, pid: e.by, what: 'buy', id })
      } else if (e.kind === 'play' && e.card && wlCommander(baseId(e.card))) {
        this.events.push({ n: e.n, pid: e.by, what: 'call' })
      }
    }
    const fed = st.wlFed ?? 0
    if (fed > this.fed && st.turn) this.events.push({ n: st.logCount, pid: st.turn.pid, what: 'fed', count: fed - this.fed })
    this.fed = fed
  }

  /** The tape of a game that has ended (null while it hasn't). */
  finish(st: DcState, meta: { build: string; champ: string }): WolTape | null {
    if (st.phase !== 'ended' || !st.scores || !st.winners) return null
    this.feed(st)
    const seats = st.seatOrder.map((id): TapeSeat => {
      const p = st.players[id]
      const seat: TapeSeat = { k: !p.bot ? 'h' : p.bot === 'champion' ? 'c' : 'b', hero: p.hero, w: st.winners!.includes(id),
        vp: st.scores!.find(s => s.pid === id)?.vp ?? 0, called: -1, buys: [], fed: 0, own: {} }
      let turn = 0
      for (const e of this.events) {
        if (e.pid !== id) continue
        if (e.what === 'turn') turn += 1
        else if (e.what === 'buy') seat.buys.push([turn, e.id])
        else if (e.what === 'fed') seat.fed += e.count
        else if (seat.called < 0) seat.called = turn
      }
      for (const c of ownedCards(p)) {
        const card = baseId(c)
        if (!wlCommander(card)) seat.own[card] = (seat.own[card] ?? 0) + 1
      }
      if (st.kicked?.includes(id)) seat.x = true
      return seat
    })
    return { v: 1, n: seats.length, build: meta.build, champ: meta.champ, partial: this.partial, turns: st.turnCount ?? this.events.filter(e => e.what === 'turn').length, seats }
  }
}
