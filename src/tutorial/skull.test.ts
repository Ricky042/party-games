// What Skull's tutorial says happens does happen: the table of four, the scripted stacks and bids, the flips, the win.
import { describe, expect, it } from 'vitest'
import { applyPaths } from '../screens/labPaths'
import { flattenForFirebase } from '../utils/firebasePaths'
import type { SkullUpdate } from '../utils/skullLogic'
import { flipCoasterUpdate, nextRoundUpdate, ownSkullPenaltyUpdate, passBidUpdate, placeCoasterUpdate, raiseBidUpdate, startBidUpdate } from '../utils/skullLogic'
import { replay } from './replay'
import { SKULL_RULES, SKULL_TUTORIAL, SK_ME, skStart } from './skull'

describe('the Skull tutorial', () => {
  const r = replay(SKULL_TUTORIAL, SKULL_RULES)
  it('starts with four seats, round one, your turn, a skull and three roses each', () => {
    const st = skStart()
    expect(st.seatOrder).toEqual(['sam', 'priya', 'dela', 'marcus'])
    expect(st.phase).toBe('placing')
    expect(st.currentTurnId).toBe(SK_ME)
    for (const p of Object.values(st.players)) expect([...p.hand].sort()).toEqual(['flower', 'flower', 'flower', 'skull'])
  })
  it('puts a skull at the bottom of Marcus’s stack and roses everywhere else', () => {
    const t = r.at.bidIntro
    expect(t.players.marcus.stack).toEqual(['skull', 'flower'])
    expect(t.players.priya.stack).toEqual(['flower', 'flower'])
    expect(t.players.dela.stack).toEqual(['flower', 'flower'])
    expect(t.players[SK_ME].stack).toEqual(['flower', 'flower'])
    expect(t.currentTurnId).toBe(SK_ME)
  })
  it('has Priya raise to 2 and the others pass, before you raise to 3', () => {
    const t = r.at.raise
    expect(t.phase).toBe('bidding')
    expect(t.currentBid).toBe(2)
    expect(t.highBidderId).toBe('priya')
    expect(t.players.dela.passed && t.players.marcus.passed).toBe(true)
    expect(r.at.priyaPass.currentBid).toBe(3)
  })
  it('has you flip two of your own then one of Priya’s, and win a token', () => {
    expect(r.at.flipOwn.phase).toBe('flipping')
    expect(r.at.flipPriya.flippedCounts[SK_ME]).toBe(2)
    expect(r.at.won.roundResult).toBe('success')
    expect(r.at.won.players[SK_ME].tokens).toBe(1)
    expect(r.at.won.winner).toBeNull()
  })
  it('ends in round two with everyone’s coasters back in hand and you to place', () => {
    const st = r.st
    expect(st.round).toBe(2)
    expect(st.phase).toBe('placing')
    expect(st.currentTurnId).toBe(SK_ME)
    for (const p of Object.values(st.players)) { expect(p.hand).toHaveLength(4); expect(p.stack).toEqual([]) }
  })
  it('never stalls when the bots play on and you play the legal moves of each phase at random (seeded)', () => {
    const real = Math.random
    try {
      for (let seed = 1; seed <= 150; seed++) {
        let a = seed
        const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
        Math.random = rnd
        let st = skStart()
        for (let k = 0; k < 400 && !SKULL_RULES.ended(st); k++) {
          if (SKULL_RULES.myMove(st)) {
            const p = st.players[SK_ME]
            const total = st.seatOrder.reduce((n, id) => n + (st.players[id].eliminated ? 0 : st.players[id].stack.length), 0)
            const opts: (() => SkullUpdate | null)[] = []
            if (st.phase === 'placing') {
              opts.push(() => placeCoasterUpdate(st, SK_ME, p.hand[Math.floor(rnd() * p.hand.length)] ?? 'flower'))
              opts.push(() => startBidUpdate(st, SK_ME, 1 + Math.floor(rnd() * Math.max(1, total))))
            } else if (st.phase === 'bidding') {
              opts.push(() => raiseBidUpdate(st, SK_ME, st.currentBid + 1), () => passBidUpdate(st, SK_ME))
            } else if (st.phase === 'flipping') {
              for (const id of st.seatOrder) opts.push(() => flipCoasterUpdate(st, SK_ME, id, rnd))
            } else if (st.phase === 'roundEnd') {
              opts.push(() => (st.ownSkullPenaltyPending ? ownSkullPenaltyUpdate(st, SK_ME, rnd() < 0.5 ? 'flower' : 'skull') : nextRoundUpdate(st)))
            }
            const us = opts.map(o => o()).filter((u): u is SkullUpdate => !!u)
            expect(us.length, `seed ${seed}: a move for you in ${st.phase}`).toBeGreaterThan(0)
            st = SKULL_RULES.normalize(applyPaths(st, flattenForFirebase(us[Math.floor(rnd() * us.length)]), x => x))
          } else {
            const n = SKULL_RULES.freeBot(st)
            expect(n, `seed ${seed}: a bot move in ${st.phase}`).not.toBeNull()
            st = n!
          }
        }
      }
    } finally { Math.random = real }
  })
})
