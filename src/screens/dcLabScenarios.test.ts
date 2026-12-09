// Every motion lab situation builds, and each of its steps is a legal move at that point (other seats answering as the
// lab makes them: a Defense if they hold one, else the plainest answer), so ▶ never stops on "couldn't run".
import { describe, expect, it } from 'vitest'
import type { DcState } from '../types/dc'
import { SCENARIOS as BASE } from './dcLabScenarios'
import { JLD_SCENARIOS } from './dcJldLabScenarios'

const SCENARIOS = [...BASE, ...JLD_SCENARIOS]
import { answerDc, defaultAnswer, promptOf } from '../utils/dcLogic'
import { adviseAnswer, adviseTurn, redactFor } from '../utils/dc/ml/advice'
import { Net, randomWeights } from '../utils/dc/ml/net'

function othersAnswer(st: DcState, me: string): DcState {
  let s = st
  for (let i = 0; i < 20 && s.pending; i++) {
    const pend = s.pending
    const pid = Object.keys(pend.prompts).find(p => p !== me && !pend.answers[p])
    if (!pid) break
    const pr = pend.prompts[pid]
    s = answerDc(s, pid, pr.kind === 'defend' && pr.cards.length ? { cards: [pr.cards[0]] } : defaultAnswer(pr)) ?? s
  }
  return s
}

describe('DC motion lab situations', () => {
  it('the Champion hint situations hold only cards the net knows, before and after their steps', () => {
    const net = new Net(randomWeights(1))
    for (const sc of SCENARIOS.filter(s => s.id.startsWith('wl-hints'))) {
      let st = sc.build()
      for (const step of [null, ...sc.steps]) {
        if (step) st = step.run(othersAnswer(st, sc.me))!
        const advice = promptOf(st, sc.me) ? adviseAnswer(net, redactFor(st, sc.me), sc.me, []) : st.turn?.pid === sc.me ? adviseTurn(net, redactFor(st, sc.me), sc.me) : null
        if (promptOf(st, sc.me) || st.turn?.pid === sc.me) expect(advice, sc.id).not.toBeNull()
      }
    }
  })
  for (const sc of SCENARIOS) {
    it(sc.title, () => {
      let st = sc.build()
      // (Blackest Night's and War of Light's lobby, the solo challenges' lobbies, and the end situations, show those screens)
      expect(st.phase).toBe(/^(bn|wl|sr|wl-forge|wl-balanced)-lobby/.test(sc.id) || /^solo-(lobby|ladder|done)$/.test(sc.id) ? 'lobby' : sc.id === 'bn-end' || sc.id === 'wl-vp-end' || sc.id === 'wl-spoils-end' || /^(wl-)?review/.test(sc.id) || /^solo-(cleared|lost|daily)$/.test(sc.id) ? 'ended' : 'playing')
      if (sc.steps.length) expect(st.logCount).toBeGreaterThan(1)
      sc.steps.forEach((step, i) => {
        const next = step.run(othersAnswer(st, sc.me))
        if (!next) throw new Error(`${sc.id}: step ${i + 1} couldn't run`)
        st = next
      })
      // (Play All's situations leave the tapping to you; table talk's only make the other seats send)
      if (sc.steps.some(s => !s.say)) expect(st.logCount).toBeGreaterThan(2)
    })
  }
})
