// A made-up DC game's log for the labs (the full log, the review's numbers, a past game in the app lab): every seat's
// turns, each a couple of plays, a buy, now and then a Super-Villain beaten, and the Power made. No engine: plain
// entries, the same every time.
import type { DcLogEntry } from '../types/dc'
import type { Mark } from '../components/dc/moveGrades'

const BASE_PLAYS = ['punch', 'kick', 'superStrength', 'kidFlash', 'robin', 'xRayVision', 'utilityBelt']
const BASE_BUYS = ['kick', 'robin', 'xRayVision', 'utilityBelt', 'riddler', 'superStrength']
const BASE_SV = ['blackManta', 'darkseid', 'joker', 'sinestro']
const WOL_PLAYS = ['punch', 'wlCarol', 'wlBloodRage', 'wlBleez', 'wlSaintWalker', 'wlRedRing']
const WOL_BUYS = ['wlSaintWalker', 'wlRedRing', 'wlScarecrow', 'wlLazarusPit', 'wlCarol', 'wlBloodRage']
const WOL_SV = ['wlSvNekron', 'wlSvParallax', 'wlSvKrona', 'wlSvRelic']

/** `rounds` whole rounds at the seats; `ended`: the game's last entry; `current`: one more turn begun, theirs. */
export function labLog(seats: readonly string[], o: { rounds: number; wol?: boolean; ended?: boolean; current?: string }): DcLogEntry[] {
  const out: DcLogEntry[] = []
  const plays = o.wol ? WOL_PLAYS : BASE_PLAYS, buys = o.wol ? WOL_BUYS : BASE_BUYS, svs = o.wol ? WOL_SV : BASE_SV
  let n = 0, inst = 90, sv = 0
  const add = (e: Omit<DcLogEntry, 'n'>) => { out.push({ n: ++n, ...e } as DcLogEntry) }
  const turns = o.rounds * seats.length
  for (let c = 1; c <= turns; c++) {
    const pid = seats[(c - 1) % seats.length]
    const seat = (c - 1) % seats.length, round = Math.floor((c - 1) / seats.length) + 1
    add({ kind: 'turn', by: pid, count: c })
    // each seat's own curve: some start fast, some grow
    const made = Math.max(2, Math.round(3 + round * (0.6 + 0.25 * seat) + ((c * 7 + seat * 3) % 5) - (seat === 1 && round > 4 ? 2 : 0)))
    const a = Math.ceil(made / 2), b = made - a
    add({ kind: 'play', by: pid, card: `${plays[(c + seat) % plays.length]}#${inst++}`, power: a })
    add({ kind: 'play', by: pid, card: `${plays[(c * 3 + 1) % plays.length]}#${inst++}`, power: b })
    if (made >= 9 && c % 3 === 0 && sv < svs.length) {
      const card = `${svs[sv++]}#0`
      add({ kind: 'defeat', by: pid, card, ...(o.wol ? { note: 'trophy' } : {}) })
      if (o.wol) add({ kind: 'spoils', by: pid, card, note: 'trophy', count: 5 })
    } else add({ kind: 'buy', by: pid, card: `${buys[(c * 5 + seat) % buys.length]}#${inst++}`, from: 'lineUp', slot: c % 5 })
    add({ kind: 'cleanup', by: pid, power: made })
  }
  if (o.ended) add({ kind: 'end', by: '' })
  if (o.current) add({ kind: 'turn', by: o.current, count: turns + 1 })
  return out
}

/** Marks put on `me`'s rows of the log: a mark made on your k-th turn goes on that turn's buy (or play), or on the
 *  turn's heading when it was ending the turn. */
export function marksOnLog(marks: readonly Mark[], log: readonly DcLogEntry[], me: string): Mark[] {
  const mine = log.filter(e => e.kind === 'turn' && e.by === me)
  return marks.map(m => {
    const t = mine[(m.ownTurn ?? 1) - 1]
    if (!t) return m
    if (/^End turn/.test(m.label)) return { ...m, turnN: t.n }
    const next = log.find(e => e.n > t.n && e.by === me && (/^Buy/.test(m.label) ? e.kind === 'buy' || e.kind === 'defeat' : e.kind === 'play'))
    return next ? { ...m, n: next.n, logKind: next.kind, card: next.card ?? '' } : m
  })
}
