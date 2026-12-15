// Emerald Dawn overlay v9 (decision 659, from the G12 study): Delve and Will buffed, Ra's al Ghul pays on the second play
// from the pile, the 6-Power commanders cost 5, Jessica Cruz gains Will on each destroy (2 a turn), Locations cost 4, each
// Victory Point bought in a turn costs 1 more, and every third Super-Villain is picked at random.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { DcState } from '../../types/dc'
import { WL_COMMANDERS, WL_MAIN_DECK } from '../../data/dcWolCards'
import { buildDcPlayer, buildInitialDcState, buyCard, cardOf, priceOf, setDcBaseOptions, startDc } from '../dcLogic'
import { wlbSvPick, wolFire } from './wol'
import { syncWlPool } from './wolPatch'
import { WLB_RULES } from './wolbRules'

beforeAll(() => { syncWlPool({ wol: true, wlPool: 'balanced' }) })
afterAll(() => { syncWlPool(null) })

const must = <T,>(x: T | null | undefined): T => { if (x == null) throw new Error('refused'); return x }
function game(n: number, seed = 7): DcState {
  const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) { lobby.players[`p${i}`] = buildDcPlayer(`p${i}`, `P${i}`, false, i); lobby.seatOrder.push(`p${i}`) }
  const st = must(startDc(must(setDcBaseOptions(lobby, { balanced: true })), seed))
  st.turn!.pid = st.seatOrder[0]
  st.turn!.mem = {}
  return st
}
/** the trigger lines `src` queued: how many times it went off */
const wentOff = (st: DcState, src: string) => st.queue.filter(q => q.k === 'cont' && (q.cont.data as { src?: string } | undefined)?.src === src).length

describe('Emerald Dawn v9', () => {
  it("Ra's al Ghul costs 5 and pays only on the second play from the pile each turn", () => {
    expect(cardOf('wlcHawkman').cost).toBe(5)
    const st = game(2)
    st.players.p0.locations.push('wlcHawkman#0')
    wolFire(st, 'p0', 'pilePlay')
    expect(wentOff(st, 'wlcHawkman#0')).toBe(0)
    wolFire(st, 'p0', 'pilePlay')
    expect(wentOff(st, 'wlcHawkman#0')).toBe(1)
    wolFire(st, 'p0', 'pilePlay')
    expect(wentOff(st, 'wlcHawkman#0')).toBe(1)
  })
  it('Jessica Cruz gains Will on each of the first two destroys a turn', () => {
    const st = game(2)
    st.players.p0.locations.push('wlcStarSapphire#0')
    for (let i = 0; i < 3; i++) wolFire(st, 'p0', 'destroyed')
    expect(wentOff(st, 'wlcStarSapphire#0')).toBe(2)
  })
  it('no commander costs 6 any more; Locations cost 4 at most', () => {
    expect(WL_COMMANDERS.map(c => c.cost).sort()).toEqual([4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5])
    for (const c of WL_MAIN_DECK.filter(c => c.type === 'location' && c.copies > 0)) expect(c.cost, c.id).toBeLessThanOrEqual(4)
  })
  it('spending Will draws a card; every Delve step gives Power', () => {
    for (const c of WL_MAIN_DECK.filter(c => c.copies > 0)) {
      if (c.wl?.will) expect(c.wl.will.ops.some(o => o.k === 'draw'), c.id).toBe(true)
      if (c.wl?.delve) {
        expect(c.wl.delve.steps[0].min, c.id).toBeLessThanOrEqual(4)
        for (const s of c.wl.delve.steps) expect(s.ops.some(o => o.k === 'power'), c.id).toBe(true)
      }
    }
  })
  it('each Victory Point bought in a turn costs 1 more than the last', () => {
    let st = game(2)
    st.turn!.power = 30
    const paid: number[] = []
    for (let i = 0; i < 3; i++) {
      const price = must(priceOf(st, { from: 'kick' }))
      const before = st.turn!.power
      st = must(buyCard(st, 'p0', { from: 'kick' }))
      expect(before - st.turn!.power).toBe(price)
      paid.push(price)
    }
    expect(paid).toEqual([3, 4, 5])
  })
  it('every third villain is picked at random, not to suit the table', () => {
    expect(WLB_RULES.svWildEvery).toBe(3)
    const picks = (beaten: number) => Array.from({ length: 24 }, (_, seed) => {
      const st = game(2, seed + 1)
      const red = WL_MAIN_DECK.filter(c => c.wl?.colour === 'red' && c.copies > 0).map(c => `${c.id}#90`)
      for (const id of st.seatOrder) st.players[id].discard = [...red]
      st.players.p0.wlBeat = beaten
      delete st.wlbSvLast
      wlbSvPick(st)
      return cardOf(st.superVillains[0]).wl!.colour
    })
    // the second villain suits the table: red every time
    expect(new Set(picks(1))).toEqual(new Set(['red']))
    // the third is drawn at random: other colours come up
    expect(new Set(picks(2)).size).toBeGreaterThan(2)
  })
})
