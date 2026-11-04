import { describe, expect, it } from 'vitest'
import type { DcState } from '../types/dc'
import { answerDc, buyCard, endTurn, nextPlayAll, playCard, promptOf, settleDc, waitingOn } from '../utils/dcLogic'
import { DC_ME, DC_THEM, DC_TUTORIAL, dcBaseStart, dcMine, dcPriya } from './dc'

/** The screen settles a prompt once everyone has answered. */
const settle = (st: DcState) => settleDc(st) ?? st

function priyaTurn(st: DcState): DcState {
  let s = st
  for (let k = 0; k < 40 && !dcMine(s); k++) {
    const n = dcPriya(s)
    expect(n, `Priya has a move at ${k}`).not.toBeNull()
    s = n!
  }
  expect(dcMine(s)).toBe(true)
  return s
}

/** What the screen would send for each move step, the way a player following the guide would. */
function moveFor(id: string, st: DcState): DcState | null {
  if (id.startsWith('play-')) return playCard(st, DC_ME, id.slice(5))
  if (id.startsWith('playAll')) { const n = nextPlayAll(st, DC_ME); return n ? playCard(st, DC_ME, n.card) : null }
  if (id === 'buy') return buyCard(st, DC_ME, { from: 'lineUp', inst: 'superSpeed#50' })
  if (id === 'kick') return buyCard(st, DC_ME, { from: 'kick' })
  if (id === 'endTurn' || id === 'free') return endTurn(st, DC_ME)
  const pr = promptOf(st, DC_ME)?.prompt
  expect(pr, `${id} has a question for you`).toBeTruthy()
  if (id === 'defend') return answerDc(st, DC_ME, { cards: pr!.cards.filter(c => c.startsWith('lassoOfTruth')) })
  const option = pr!.options?.find(o => o.id === id)?.id
  expect(option, `${id} is offered (${pr!.options?.map(o => o.id).join(', ')})`).toBeTruthy()
  return answerDc(st, DC_ME, { cards: [], option })
}

function playThrough() {
  let st = DC_TUTORIAL.start()
  const seen: { id: string; st: DcState }[] = []
  for (const step of DC_TUTORIAL.steps) {
    if (step.table) st = step.table()
    seen.push({ id: step.id, st })
    if (step.go === 'watch') { st = priyaTurn(st); continue }
    if (step.go !== 'move' || step.until) continue
    for (let k = 0; k < 12 && !step.done!(st); k++) {
      const next = moveFor(step.id, st)
      expect(next, `${step.id}, move ${k}`).not.toBeNull()
      expect(step.accept!(st, next!), `${step.id} accepts it`).toBe(true)
      st = settle(next!)
    }
    expect(step.done!(st), `${step.id} is done`).toBe(true)
  }
  return { st, seen }
}

describe('DC tutorial', () => {
  it('starts on your turn with the rigged hand', () => {
    const st = dcBaseStart()
    expect(st.turn?.pid).toBe(DC_ME)
    expect(st.players[DC_ME].hero).toBe('cyborg')
    expect(st.players[DC_ME].hand).toContain('kick#50')
    expect(st.lineUp).toContain('superSpeed#50')
  })

  it('plays both parts through the rules', () => {
    const { st, seen } = playThrough()
    const at = (id: string) => seen.find(s => s.id === id)!.st
    // six Power after the first hand: three Punches, the Kick, Cyborg's +1
    expect(at('power').turn?.power).toBe(6)
    // Priya's Bane asked you to defend, and you hold the Lasso
    expect(promptOf(at('defend'), DC_ME)?.prompt.kind).toBe('defend')
    expect(at('defend').players[DC_ME].hand).toContain('lassoOfTruth#50')
    // the bought cards are in your deck again by your second turn
    const mine = (s: DcState) => [...s.players[DC_ME].hand, ...s.players[DC_ME].deck, ...s.players[DC_ME].discard]
    expect(mine(at('shuffle'))).toEqual(expect.arrayContaining(['superSpeed#50']))
    // Justice League Dark: the Surge and the Transform happened
    expect(at('transform').lineUp.length).toBeGreaterThan(5)
    expect(at('seal').players[DC_ME].scorePile).toContain('sealedDefense#60')
    expect(at('seal').players[DC_ME].hand.some(c => c.startsWith('defend'))).toBe(true)
    // Doctor Fate's draw for the first Seal: the Punch and Vulnerability left, Defend, and one more
    expect(at('seal').players[DC_ME].hand.length).toBe(4)
    expect(st.set).toBe('jld')
  })

  it('turns away a card it didn’t ask for', () => {
    const st = dcBaseStart()
    const step = DC_TUTORIAL.steps.find(s => s.id === 'play-kick#50')!
    expect(step.accept!(st, playCard(st, DC_ME, 'punch#50')!)).toBe(false)
  })

  it('Priya waits while you have a question', () => {
    let st = dcBaseStart()
    st = endTurn(st, DC_ME)!
    st = priyaTurn(st)
    expect(waitingOn(st)).toContain(DC_ME)
    expect(dcPriya(st)).toBeNull()
    expect(st.turn?.pid).toBe(DC_THEM)
  })
})
