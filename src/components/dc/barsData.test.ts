import { describe, expect, it } from 'vitest'
import type { DcState } from '../../types/dc'
import { activateDcAbility, answerDc, answerNext, buildDcPlayer, buildInitialDcState, setDcBaseOptions, startDc } from '../../utils/dcLogic'
import { barsOf } from './barsData'

/** A War of Light game on p0's turn against `top`. */
function table(top: string): DcState {
  const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < 3; i++) {
    lobby.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat'][i], false, i)
    lobby.seatOrder.push(`p${i}`)
  }
  let st = startDc(setDcBaseOptions(lobby, { wol: true }) as DcState, 11) as DcState
  for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
  st.turn!.pid = 'p0'
  st.turn!.mem = {}
  st.superVillains = [top, 'wlSvKrona#0']
  st.svFaceUp = true
  const p = st.players.p0
  p.hand = ['punch#a', 'vulnerability#v']
  p.locations = []
  p.hero = ''
  return st
}
const pills = (st: DcState, myTurn = true) => barsOf(st, 'p0', myTurn, st.turn!.power).tap.filter(x => x.ability.startsWith('pv:'))

describe('TAP bar: the Super-Villain passives you press', () => {
  it('the Butcher: first on your turn, used once fed, gone on others’ turns', () => {
    let st = table('wlSvButcher#0')
    expect(barsOf(st, 'p0', true, 0).tap[0]).toMatchObject({ ability: 'pv:feed', name: 'FEED HIM', kind: 'once', ready: true })
    expect(pills(st, false)).toEqual([])
    st = activateDcAbility(st, 'p0', 'pv:feed')!
    st = answerDc(st, 'p0', { cards: ['punch#a'] }) as DcState
    expect(pills(st)[0]).toMatchObject({ kind: 'used', ready: false })
  })
  it('the Anti-Monitor: strike with any Power, short of his price', () => {
    const st = table('wlSvAntiMonitor#0')
    expect(pills(st)[0]).toMatchObject({ ability: 'pv:strike', ready: false, fx: '33 health' })
    st.turn!.power = 1
    expect(pills(st)[0].ready).toBe(true)
    expect(activateDcAbility(st, 'p0', 'pv:strike')).not.toBeNull()
  })
  it('nothing for a passive with no button', () => {
    expect(pills(table('wlSvAtrocitus#0'))).toEqual([])
  })
})
