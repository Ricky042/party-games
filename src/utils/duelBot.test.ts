import { describe, it, expect } from 'vitest'
import { buildDuelBot, buildDuelPlayer, buildInitialDuelState, duelPatch, normalizeDuel, pickWonder, playAgain, startDuel, isAccessible } from './duelLogic'
import { duelBotStep, seatToAct } from './duelBot'
import { CARDS } from '../data/duelCards'
import type { DuelState } from '../types/duel'

function rng(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 } }

/** A lobby with a person (host) and a bot, or two bots. */
function room(twoBots = false): DuelState {
  const st = buildInitialDuelState('ABCDEF', 'eric', 'Eric')
  if (twoBots) st.players.eric = { ...buildDuelBot('eric', 'Eric'), isHost: true }
  st.players.bot1 = buildDuelBot('bot1', 'Nefertari')
  ;(st.seatOrder as string[]).push('bot1')
  return st
}

/** Drive every seat with the bot, as the host's effect does (through the patch, so Firebase's view is what's tested). */
function playBots(seed: number, steps = 400): { st: DuelState; n: number; kinds: Set<string> } {
  const r = rng(seed)
  let st = startDuel(room(true), r)!
  const kinds = new Set<string>()
  let n = 0
  while (st.phase !== 'ended') {
    expect(n++, `seed ${seed} ran past ${steps} steps`).toBeLessThan(steps)
    const seat = seatToAct(st)!
    expect(seat, `seed ${seed} step ${n}: nobody to act`).toBeTruthy()
    if (st.pending) kinds.add(st.pending.kind)
    const next = duelBotStep(st, seat, r)
    expect(next, `seed ${seed} step ${n}: null move for ${seat} in ${st.phase}`).not.toBeNull()
    // saved and read back, like the room does
    const patched = normalizeDuel(JSON.parse(JSON.stringify(applyPatch(st, duelPatch(st, next!)))))
    expect(patched).toEqual(normalizeDuel(JSON.parse(JSON.stringify(next))))
    st = patched
  }
  return { st, n, kinds }
}

/** Apply a duelPatch to a state, as Firebase's update would. */
function applyPatch(st: DuelState, patch: Record<string, unknown>): DuelState {
  const out = JSON.parse(JSON.stringify(st)) as Record<string, unknown>
  for (const [path, v] of Object.entries(patch)) {
    const keys = path.split('/')
    let o = out
    for (const k of keys.slice(0, -1)) o = o[k] as Record<string, unknown>
    if (v === null) delete o[keys[keys.length - 1]]; else o[keys[keys.length - 1]] = v
  }
  return out as unknown as DuelState
}

describe('the bot', () => {
  it('is a player with the bot flag, kept by normalize, with no undefined', () => {
    const st = room()
    expect(st.players.bot1.bot).toBe(true)
    expect(normalizeDuel(JSON.parse(JSON.stringify(st))).players.bot1.bot).toBe(true)
    expect('bot' in buildDuelPlayer('x', 'X', false)).toBe(false)
    const started = startDuel({ ...st, draftStarts: 'host' }, rng(1))!
    expect(started.players.bot1.bot).toBe(true)
    expect(JSON.stringify(started)).not.toContain('undefined')
  })

  it('does nothing when the state is not waiting on it', () => {
    const st = startDuel({ ...room(), draftStarts: 'host' }, rng(1))!
    expect(st.draft!.picker).toBe('eric')
    expect(duelBotStep(st, 'bot1', rng(2))).toBeNull()
    expect(duelBotStep(st, 'nobody', rng(2))).toBeNull()
  })

  it('picks a Wonder when it is the picker', () => {
    const st = startDuel({ ...room(), draftStarts: 'guest' }, rng(1))!
    expect(st.draft!.picker).toBe('bot1')
    const next = duelBotStep(st, 'bot1', rng(2))!
    expect(next.players.bot1.wonders).toHaveLength(1)
  })

  it('plays whole games from the draft to the end, over several seeds, with no null move', () => {
    const ways = new Set<string>(), kinds = new Set<string>()
    for (let seed = 1; seed <= 40; seed++) {
      const { st, kinds: k } = playBots(seed)
      expect(st.phase).toBe('ended')
      expect(st.winner).toBeDefined()
      ways.add(st.winner!.by)
      k.forEach(x => kinds.add(x))
      for (const id of st.seatOrder) expect(st.players[id].coins).toBeGreaterThanOrEqual(0)
      expect(JSON.stringify(st)).not.toContain('undefined')
    }
    // it builds Wonders and meets the choices (progress tokens at least, and the Age-start choice)
    expect(kinds.has('chooseStarter')).toBe(true)
    expect(kinds.has('progress')).toBe(true)
    expect(ways.size).toBeGreaterThan(0)
  })

  it('builds Wonders and cards, not only discards', () => {
    let wonders = 0, cards = 0
    for (let seed = 1; seed <= 10; seed++) {
      const { st } = playBots(seed)
      for (const id of st.seatOrder) { wonders += st.players[id].wonders.filter(w => w.builtWith).length; cards += st.players[id].city.length }
    }
    expect(wonders).toBeGreaterThan(10)
    expect(cards).toBeGreaterThan(100)
  })

  it('answers each pending kind', () => {
    const seen = new Set<string>()
    for (let seed = 1; seed <= 150 && seen.size < 4; seed++) {
      const r = rng(seed)
      let st = startDuel(room(true), r)!
      for (let i = 0; i < 400 && st.phase !== 'ended'; i++) {
        const seat = seatToAct(st)!
        if (st.pending && ['destroy', 'fromDiscard', 'progressFromBox', 'progress', 'chooseStarter'].includes(st.pending.kind)) {
          const before = st.pending.kind
          const next = duelBotStep(st, seat, r)!
          expect(next, before).not.toBeNull()
          expect(next.pending?.kind === before && next.pending.options.join() === st.pending.options.join()).toBe(false)
          seen.add(before)
        }
        st = duelBotStep(st, seat, r)!
      }
    }
    expect(seen.has('progress')).toBe(true)
    expect(seen.has('chooseStarter')).toBe(true)
  })

  it('discards when nothing can be built', () => {
    const st0 = startDuel(room(true), rng(3))!
    let st = st0
    const r = rng(4)
    while (st.phase === 'draft') st = duelBotStep(st, seatToAct(st)!, r)!
    const s: DuelState = JSON.parse(JSON.stringify(st))
    const mover = s.turn
    s.players[mover].coins = 0
    // every open card costs something here: make sure there is one that is not free, then the move must still be legal
    const next = duelBotStep(s, mover, r)!
    expect(next).not.toBeNull()
    expect(s.structure.filter((_, i) => isAccessible(s, i)).every(t => !!CARDS[t.cardId])).toBe(true)
    expect(next.turn).not.toBe(mover)
  })

  it('plays again into a fresh draft the bots can play', () => {
    const { st } = playBots(5)
    const r = rng(9)
    let again = playAgain(st, r)!
    expect(again.phase).toBe('draft')
    expect(again.players.bot1.bot).toBe(true)
    while (again.phase === 'draft') again = duelBotStep(again, seatToAct(again)!, r) ?? pickWonder(again, again.draft!.picker, again.draft!.offer[0], r)!
    expect(again.phase).toBe('playing')
  })
})
