// Encoder v5 (docs/az.md, S4). Every public or own field changes the input; nothing hidden does (the room dealt again
// encodes byte for byte the same); every legal option encodes apart from the others unless the two are true lookalikes;
// every count of players; the card rows read every field of a card; the rules' numbers are all there.
import { afterEach, describe, expect, it } from 'vitest'
import type { DcCard, DcOp, DcState } from '../../../types/dc'
import { dcCard } from '../../../data/dcCards'
import { WL_BACKS, WL_HEROES, WL_SUPER_VILLAINS } from '../../../data/dcWolCards'
import { knownTopOf, promptOf } from '../core'
import { applyMove } from '../bots/moves'
import type { Move } from '../bots/types'
import { pickLimits } from '../ml/netBot'
import { WL_RULES } from '../wol'
import { syncWlPool } from '../wolPatch'
import type { Choice } from './brain'
import { CARD_DIM, CARD_IDS, CARD_TABLE, NCARDS, cardIdx, cardRow } from './cards'
import { COVERAGE, type Cls } from './coverage'
import { E, G, K, NK, S, SEATS, X, Z, encBytes, encode, manifest } from './encode'
import { pointsOf, rehide } from './testkit'
import type { Point } from './walker'

const byPlayers = new Map([2, 3, 4, 5].map(n => [n, pointsOf(n, 0)]))
const all: Point[] = [...byPlayers.values()].flat()
const bytes = (pt: Point, st = pt.st, choices = pt.choices) => encBytes(encode(st, pt.pid, pt.ask, choices).enc)

describe('az encoder v6: shape', () => {
  it('encodes every decision of 2 to 5 players, within its sizes, the same each time', () => {
    for (const [n, pts] of byPlayers) {
      expect(pts.length).toBeGreaterThan(200)
      for (const pt of pts) {
        const { keep, enc } = encode(pt.st, pt.pid, pt.ask, pt.choices)
        expect(enc.glob.length).toBe(G)
        expect(enc.seat.length).toBe(SEATS * S)
        expect(enc.tokX.length).toBe(enc.nTok * E)
        expect(enc.optNum.length).toBe(enc.nOpt * K)
        expect(keep.length).toBe(enc.nOpt)
        expect(keep.length > 0).toBe(pt.choices.length > 0)
        // one expect per point (an expect per token made this test take minutes under a full run)
        const bad: string[] = []
        for (let i = 0; i < enc.nTok; i++) if (enc.tokZone[i] >= Z || enc.tokCard[i] === 0) bad.push(`token ${i}`)
        for (let i = 0; i < enc.nOpt; i++) {
          if (enc.optKind[i] >= NK) bad.push(`kind ${i}`)
          if (enc.optTok[i * 2] >= enc.nTok || enc.optTok[i * 2 + 1] >= enc.nTok) bad.push(`option token ${i}`)
        }
        for (const a of [enc.glob, enc.seat, enc.tokX, enc.optNum]) if (!a.every(Number.isFinite)) bad.push('not finite')
        // the seats beyond the table's are empty
        if (!enc.seat.subarray(n * S).every(x => x === 0)) bad.push('empty seats')
        expect(bad).toEqual([])
      }
      const pt = pts[Math.floor(pts.length / 2)]
      expect(bytes(pt)).toBe(bytes(pt))
    }
  })

  it('points every card to pick at a token', () => {
    for (const pt of all) {
      if (pt.ask.kind !== 'answer') continue
      const { keep, enc } = encode(pt.st, pt.pid, pt.ask, pt.choices)
      keep.forEach((i, j) => { const c = pt.choices[i]; if ('card' in c && c.card) expect(enc.optTok[j * 2]).toBeGreaterThanOrEqual(0) })
    }
  })

  it('has a manifest', () => {
    const m = manifest()
    expect(m.encoder).toBe(6)
    expect(m.cardHash).toMatch(/^[0-9a-f]{8}$/)
    expect(m.rulesHash).toMatch(/^[0-9a-f]{8}$/)
    const was = WL_RULES.koTax
    WL_RULES.koTax = was + 1
    try { expect(manifest().rulesHash).not.toBe(m.rulesHash) } finally { WL_RULES.koTax = was }
  })
})

describe('az encoder v5: what is hidden', () => {
  it('is byte for byte the same for any deal of what the seat cannot know', () => {
    let changed = 0
    for (const pt of all.filter((_, i) => i % 5 === 0)) {
      const a = bytes(pt)
      for (const seed of [1, 2]) {
        const other = rehide(pt.st, pt.pid, seed, true)
        if (JSON.stringify(other.players) !== JSON.stringify(pt.st.players)) changed++
        expect(bytes(pt, other)).toBe(a)
      }
    }
    expect(changed).toBeGreaterThan(100)
  })

  it("never reads another seat's answer, or what another seat is asked to pick", () => {
    const pt = all.find(p => [p.st.pending, p.st.bg?.pending].some(q => q && Object.keys(q.prompts).some(id => id !== p.pid && q.prompts[id].kind !== 'option')))!
    const st = structuredClone(pt.st)
    const q = [st.pending, st.bg?.pending].find(x => x && Object.keys(x.prompts).some(id => id !== pt.pid && x.prompts[id].kind !== 'option'))!
    const foe = Object.keys(q.prompts).find(id => id !== pt.pid && q.prompts[id].kind !== 'option')!
    q.prompts[foe] = { ...q.prompts[foe], cards: [...q.prompts[foe].cards].reverse().slice(0, 1), min: 0, max: 7, text: 'other', counts: [0, 1] }
    expect(bytes(pt, st)).toBe(bytes(pt))
  })
})

// ── Every public and own field changes the input ─────────────────────────────────────────────────────────────────

/** A mutation: `prep` (both sides) then `go` (one side). */
interface Mut { prep?: (st: DcState, x: Ctx) => void; go: (st: DcState, x: Ctx) => void; base?: 'move' | 'answer' }
interface Ctx { pid: string; foe: string; other: (id: string) => string }

const fresh = (id: string) => `${id}#9${Math.floor(Math.random() * 1e6)}`
const newCard = (not: string) => CARD_IDS.find(id => id && id !== not.split('#')[0] && dcCard(id).type === 'hero')!
const swapCard = (inst: string) => `${newCard(inst)}#900`
const T = (st: DcState) => st.turn!
/** The room made a War of Light Balanced one, its overlay laid on the cards (afterEach lifts it). */
const balanced = (st: DcState) => { st.wlPool = 'balanced'; syncWlPool(st) }
afterEach(() => syncWlPool(null))
const live = (st: DcState) => st.lineUp.filter(Boolean)
const opPrep = (op: DcOp) => (st: DcState) => { st.queue = [structuredClone(op)] }
const onOp = (op: DcOp, f: (o: DcOp & Record<string, unknown>, x: Ctx) => void): Mut => ({ prep: opPrep(op), go: (st, x) => f(st.queue[0] as DcOp & Record<string, unknown>, x) })

const MUT: Record<string, Record<string, Mut>> = {
  state: {
    phase: { go: st => { st.phase = 'ended' } },
    players: { go: (st, x) => { st.players[x.foe].wlBeat = 3 } },
    seatOrder: { go: (st, x) => { st.seatOrder = [x.pid, ...st.seatOrder.filter(id => id !== x.pid).reverse()] } },
    wlOrder: { go: st => { st.wlOrder = [...(st.wlOrder ?? [])].reverse() } },
    wlEvolve: { prep: (st, x) => { st.players[x.pid].discard.push(`${WL_BACKS[0].id}#90`) }, go: st => { st.wlEvolve = { ...st.wlEvolve, [`${WL_BACKS[0].id}_90`]: 2 } } },
    wlWeapons: { go: (st, x) => { st.wlWeapons = [st.players[x.pid].hand[0]] } },
    wlHoard: { go: st => { st.wlHoard = [...(st.wlHoard ?? []), 'punch#901'] } },
    wlHoardFrom: { prep: (st, x) => { st.wlHoard = ['punch#901']; st.wlHoardFrom = [x.foe] }, go: (st, x) => { st.wlHoardFrom = [x.pid] } },
    wlDamage: { go: (st, x) => { st.wlDamage = { [x.pid]: 4 } } },
    wlFed: { go: st => { st.wlFed = 2 } },
    wlClock: { go: st => { st.wlClock = (st.wlClock ?? 0) + 7 } },
    wlLastPower: { go: (st, x) => { st.wlLastPower = { ...st.wlLastPower, [x.foe]: 19 } } },
    wlDark: { go: st => { st.wlDark = ['yellow', 'black', 'red', 'white', 'blue', 'violet', 'orange', 'indigo', 'green'] } },
    wlFirst: { go: (st, x) => { st.wlFirst = x.other(st.wlFirst ?? '') } },
    wlFinal: { go: st => { st.wlFinal = true } },
    draft: { go: st => { if (st.draft) delete st.draft; else st.draft = true } },
    mainDeck: { go: st => { st.mainDeck[0] = swapCard(st.mainDeck[0]) } },
    lineUp: { go: st => { st.lineUp[st.lineUp.indexOf(live(st)[0])] = '' } },
    kicks: { go: st => { st.kicks.pop() } },
    weaknesses: { go: st => { st.weaknesses.pop() } },
    superVillains: { go: st => { st.superVillains.pop() } },
    svFaceUp: { go: st => { st.svFaceUp = !st.svFaceUp } },
    destroyed: { go: st => { st.destroyed.push('punch#902') } },
    turn: { go: st => { delete st.turn } },
    queue: { go: (st, x) => { st.queue.push({ k: 'after', pid: x.pid, draws: 1 }) } },
    pending: { go: (st, x) => { st.pending = { id: 9, prompts: { [x.foe]: { kind: 'defend', cardId: 'punch', by: x.pid, text: '', cards: [], min: 0, max: 1 } }, answers: {}, cont: { card: '_wl', step: 'x', by: x.pid } } } },
    bg: { go: st => { st.bg = { queue: [] } } },
    turnCount: { go: st => { st.turnCount = (st.turnCount ?? 0) + 3 } },
    kicked: { go: (st, x) => { st.kicked = [x.foe] } },
  },
  player: {
    hero: { go: (st, x) => { st.players[x.foe].hero = WL_HEROES.find(h => h.id !== st.players[x.foe].hero)!.id } },
    deck: { go: (st, x) => { const d = st.players[x.pid].deck; d[d.length - 1] = swapCard(d[d.length - 1]) } },
    hand: { go: (st, x) => { const h = st.players[x.pid].hand; h[h.length - 1] = swapCard(h[h.length - 1]) } },
    topKnown: { prep: (st, x) => { delete st.players[x.pid].topKnown }, go: (st, x) => { st.players[x.pid].topKnown = [st.players[x.pid].deck[0]] } },
    discard: { go: (st, x) => { st.players[x.foe].discard.push('punch#903') } },
    locations: { go: (st, x) => { st.players[x.foe].locations.push(fresh(CARD_IDS.find(id => id && dcCard(id).ongoing)!)) } },
    crypt: { go: (st, x) => { st.players[x.pid].crypt = [...(st.players[x.pid].crypt ?? []), 'punch#904'] } },
    wlVp: { go: (st, x) => { st.players[x.pid].wlVp = [...(st.players[x.pid].wlVp ?? []), 'wlVp#900'] } },
    wlTrophies: { go: (st, x) => { st.players[x.foe].wlTrophies = [...(st.players[x.foe].wlTrophies ?? []), `${WL_SUPER_VILLAINS[0].id}#90`] } },
    wlBeat: { go: (st, x) => { st.players[x.foe].wlBeat = (st.players[x.foe].wlBeat ?? 0) + 2 } },
    wlPassVp: { go: (st, x) => { st.players[x.foe].wlPassVp = 3 } },
    wlBank: { go: (st, x) => { st.players[x.foe].wlBank = 4 } },
    heroDown: { go: (st, x) => { st.players[x.foe].heroDown = true } },
    cmdTax: { go: (st, x) => { st.players[x.pid].cmdTax = (st.players[x.pid].cmdTax ?? 0) + 2 } },
    cmdKo: { go: (st, x) => { st.players[x.pid].cmdKo = (st.players[x.pid].cmdKo ?? 0) + 2 } },
    // War of Light Balanced's (encoder v6): read only in a Balanced room
    wlbWill: { prep: balanced, go: (st, x) => { st.players[x.foe].wlbWill = 4 } },
    wlbMad: { prep: balanced, go: (st, x) => { st.players[x.pid].wlbMad = [`${WL_BACKS[0].id}#91`] } },
    wlbRecalled: { prep: balanced, go: (st, x) => { st.players[x.foe].wlbRecalled = 2 } },
    // (read through the commanders' unlocks)
    wlbDid: { prep: (st, x) => { balanced(st); Object.assign(st.players[x.foe], { hand: [], deck: [], discard: [], locations: [] }) }, go: (st, x) => { st.players[x.foe].wlbDid = { madness: 3, construct: 3, surveil: 3, recall: 3, pilePlay: 3, delve: 3, entomb: 3, destroyed: 3, willSpent: 3, resurrect: 3 } } },
    // a foe who owns nothing has unlocked no commander; one called counts as unlocked
    wlbCmd: { prep: (st, x) => { balanced(st); Object.assign(st.players[x.foe], { hand: [], deck: [], discard: [], locations: [] }) }, go: (st, x) => { st.players[x.foe].wlbCmd = WL_HEROES[0].cmd } },
  },
  turn: {
    pid: { go: (st, x) => { T(st).pid = x.foe } },
    power: { go: st => { T(st).power += 3 } },
    spent: { go: st => { T(st).spent = (T(st).spent ?? 0) + 2 } },
    played: { go: st => { T(st).played.push('punch#905') } },
    playedIds: { go: st => { T(st).playedIds.push('punch') } },
    playedInsts: { go: st => { T(st).playedInsts.push('punch#905') } },
    borrowed: { go: st => { T(st).borrowed.push({ inst: live(st)[0], slot: 0 }) } },
    types: { go: st => { T(st).types = ['hero', 'villain', 'superPower', 'equipment', 'location', 'starter', 'weakness', 'none'].filter(t => !T(st).types.includes(t as never)) as never } },
    played23: { go: st => { T(st).played23 = !T(st).played23 } },
    gained: { go: (st, x) => { T(st).gained.push(st.players[x.pid].hand[0]) } },
    villains: { go: st => { T(st).villains += 1 } },
    flashUsed: { go: st => { T(st).flashUsed = !T(st).flashUsed } },
    flashOwed: { go: st => { T(st).flashOwed = !T(st).flashOwed } },
    svDiscount: { go: st => { T(st).svDiscount += 2 } },
    topDeck: { go: st => { T(st).topDeck += 1 } },
    highTechOwed: { go: st => { T(st).highTechOwed += 1 } },
    darkKnightOwed: { go: st => { T(st).darkKnightOwed += 1 } },
    riddler: { go: st => { T(st).riddler = !T(st).riddler } },
    lanternDone: { go: st => { T(st).lanternDone = !T(st).lanternDone } },
    cyborgPower: { go: st => { T(st).cyborgPower = !T(st).cyborgPower } },
    cyborgDraw: { go: st => { T(st).cyborgDraw = !T(st).cyborgDraw } },
    defeated: { go: st => { T(st).defeated = !T(st).defeated } },
    ending: { go: st => { T(st).ending = !T(st).ending } },
    mem: { go: st => { T(st).mem = { ...T(st).mem, discHand: (T(st).mem?.discHand ?? 0) + 2 } } },
    wlBorrowed: { go: (st, x) => { T(st).wlBorrowed = [`punch#906|${x.foe}`] } },
    wlRedirect: { go: (st, x) => { T(st).wlRedirect = x.foe } },
    wlLocked: { go: st => { T(st).wlLocked = true } },
    wlTithe: { go: st => { T(st).wlTithe = (T(st).wlTithe ?? 0) + 2 } },
    wlGot: { go: st => { T(st).wlGot = (T(st).wlGot ?? 0) + 3 } },
  },
  prompt: Object.fromEntries(Object.entries({
    kind: p => { p.kind = 'defend' },
    cardId: p => { p.cardId = 'wlVp' },
    by: (p, x) => { p.by = x.foe },
    cards: p => { p.cards = p.cards.slice(1) },
    min: p => { p.min = 1 },
    max: p => { p.max = 3 },
    counts: p => { p.counts = [0, 2] },
    ordered: p => { p.ordered = true },
    distinct: p => { p.distinct = 'name' },
    verb: p => { p.verb = 'SEAL' },
    show: (p, x, st) => { p.show = [st.players[x.pid].discard[0] ?? 'punch#907'] },
    options: p => { p.options = [{ id: 'a', label: 'A' }] },
  } as Record<string, (p: NonNullable<DcState['pending']>['prompts'][string], x: Ctx, st: DcState) => void>).map(([k, f]) => [k, { base: 'answer', go: (st, x) => f(st.pending!.prompts[x.pid], x, st) } as Mut])),
  pending: {
    prompts: { base: 'answer', go: (st, x) => { st.pending!.prompts[x.foe] = { kind: 'choose', cardId: 'punch', by: x.pid, text: '', cards: [], min: 0, max: 0 } } },
    answers: { base: 'answer', prep: (st, x) => { st.pending!.prompts[x.foe] = { kind: 'choose', cardId: 'punch', by: x.pid, text: '', cards: [], min: 0, max: 0 } }, go: (st, x) => { st.pending!.answers[x.foe] = { cards: [], none: true } } },
    cont: { base: 'answer', go: st => { st.pending!.cont = { ...st.pending!.cont, step: 'other' } } },
    atk: { base: 'answer', go: st => { st.pending!.atk = 3 } },
  },
  cont: {
    card: { base: 'answer', go: st => { st.pending!.cont.card = '_bn' } },
    step: { base: 'answer', go: st => { st.pending!.cont.step = 'surveilled' } },
    by: { base: 'answer', go: (st, x) => { st.pending!.cont.by = x.foe } },
    data: { base: 'answer', go: st => { st.pending!.cont.data = { ...st.pending!.cont.data, n: 3 } } },
  },
  thread: {
    queue: { prep: st => { st.bg = { queue: [] } }, go: (st, x) => { st.bg!.queue.push({ k: 'after', pid: x.pid, draws: 1 }) } },
    pending: { prep: st => { st.bg = { queue: [] } }, go: (st, x) => { st.bg!.pending = { id: 8, prompts: { [x.foe]: { kind: 'defend', cardId: 'punch', by: x.pid, text: '', cards: [], min: 0, max: 1 } }, answers: {}, cont: { card: '_wl', step: 'x', by: x.pid } } } },
  },
  borrowed: Object.fromEntries(Object.entries({
    inst: (b, st) => { b.inst = live(st)[1] ?? 'punch#908' },
    slot: b => { b.slot = 3 },
    control: b => { b.control = true },
    owner: (b, _st, x) => { b.owner = x.foe },
    returns: b => { b.returns = true },
  } as Record<string, (b: NonNullable<DcState['turn']>['borrowed'][number], st: DcState, x: Ctx) => void>).map(([k, f]) => [k, {
    prep: st => { T(st).borrowed = [{ inst: live(st)[0], slot: 0 }] }, go: (st, x) => f(T(st).borrowed[0], st, x),
  } as Mut])),
  op: {
    k: onOp({ k: 'after', pid: '', draws: 1 }, o => { o.k = 'play' as never }),
    pid: { prep: (st, x) => { st.queue = [{ k: 'after', pid: x.pid, draws: 1 }] }, go: (st, x) => { (st.queue[0] as { pid: string }).pid = x.foe } },
    inst: { prep: (st, x) => { st.queue = [{ k: 'play', pid: x.pid, inst: st.players[x.pid].hand[0] }] }, go: (st, x) => { (st.queue[0] as { inst: string }).inst = st.players[x.pid].discard[0] ?? st.players[x.pid].hand[1] } },
    replay: onOp({ k: 'after', pid: '', draws: 1 }, o => { o.replay = true }),
    draws: onOp({ k: 'after', pid: '', draws: 1 }, o => { o.draws = 2 }),
    p0: onOp({ k: 'after', pid: '', draws: 1 }, o => { o.p0 = 3 }),
    srcs: onOp({ k: 'after', pid: '', draws: 1 }, o => { o.srcs = ['wlVp'] }),
    to: onOp({ k: 'after', pid: '', draws: 1 }, (o, x) => { o.to = x.foe }),
    nested: onOp({ k: 'after', pid: '', draws: 1 }, o => { o.nested = 2 }),
    cont: onOp({ k: 'cont', cont: { card: '_wl', step: 'a', by: '' } }, o => { (o.cont as { step: string }).step = 'b' }),
    by: onOp({ k: 'attack', by: '', cardId: 'punch', targets: [], step: 'a' }, (o, x) => { o.by = x.foe }),
    cardId: onOp({ k: 'attack', by: '', cardId: 'punch', targets: [], step: 'a' }, o => { o.cardId = 'wlVp' }),
    targets: onOp({ k: 'attack', by: '', cardId: 'punch', targets: [], step: 'a' }, (o, x) => { o.targets = [x.foe] }),
    step: onOp({ k: 'attack', by: '', cardId: 'punch', targets: [], step: 'a' }, o => { o.step = 'b' }),
    data: onOp({ k: 'attack', by: '', cardId: 'punch', targets: [], step: 'a', data: { n: 1 } }, o => { o.data = { n: 2 } }),
  },
}

/** The middle of a 4-player game: the seat to move, with cards in every pile to read. */
function baseMove(): Point {
  const pts = byPlayers.get(4)!
  for (let i = Math.floor(pts.length / 2); i < pts.length; i++) {
    const pt = pts[i]
    const p = pt.st.players[pt.pid]
    if (pt.ask.kind === 'move' && p.hand.length >= 3 && p.deck.length >= 3 && p.discard.length >= 1 && live(pt.st).length >= 2 && pt.st.svFaceUp && pt.st.wlOrder) return pt
  }
  throw new Error('no base point')
}
/** The same room with a prompt to the seat: choose up to two of its hand. */
function baseAnswer(mv: Point): Point {
  const st = structuredClone(mv.st)
  const p = st.players[mv.pid]
  st.pending = {
    id: 1, prompts: { [mv.pid]: { kind: 'choose', cardId: p.hand[0].split('#')[0], by: mv.pid, text: 'Destroy', cards: p.hand.slice(0, 3), min: 0, max: 2, verb: 'DESTROY' } },
    answers: {}, cont: { card: '_wl', step: 'destroyed', by: mv.pid, data: { src: p.hand[0], n: 1 } },
  }
  const prompt = st.pending.prompts[mv.pid]
  return { st, pid: mv.pid, ask: { kind: 'answer', prompt, picked: [] }, choices: [...prompt.cards.map(c => ({ card: c })), { card: null }] }
}

describe('az encoder v6: what is public', () => {
  const mv = baseMove()
  const ans = baseAnswer(mv)
  const ctx = (st: DcState, pid: string): Ctx => ({ pid, foe: st.seatOrder[(st.seatOrder.indexOf(pid) + 1) % st.seatOrder.length], other: id => st.seatOrder.find(x => x !== id)! })
  const run = (m: Mut) => {
    const b = m.base === 'answer' ? ans : mv
    const a = structuredClone(b.st)
    m.prep?.(a, ctx(a, b.pid))
    const z = structuredClone(a)
    m.go(z, ctx(z, b.pid))
    const askOf = (st: DcState) => (b.ask.kind === 'answer' ? { kind: 'answer' as const, prompt: promptOf(st, b.pid)?.prompt ?? b.ask.prompt, picked: [] } : b.ask)
    return [encBytes(encode(a, b.pid, askOf(a), b.choices).enc), encBytes(encode(z, b.pid, askOf(z), b.choices).enc)]
  }

  for (const [table, cls] of Object.entries(COVERAGE) as [string, Record<string, Cls>][]) {
    if (table === 'card' || table === 'wl' || table === 'answer') continue
    for (const [key, c] of Object.entries(cls)) {
      if (c !== 'public' && c !== 'own') continue
      it(`reads ${table}.${key}`, () => {
        const m = MUT[table]?.[key]
        expect(m, `no way to change ${table}.${key} in encode.test.ts`).toBeDefined()
        const [a, z] = run(m!)
        expect(z).not.toBe(a)
      })
    }
  }

  it('reads nothing irrelevant', () => {
    const same = (f: (st: DcState, x: Ctx) => void, b = mv) => {
      const z = structuredClone(b.st)
      f(z, ctx(z, b.pid))
      expect(encBytes(encode(z, b.pid, b.ask.kind === 'answer' ? { ...b.ask, prompt: promptOf(z, b.pid)!.prompt } : b.ask, b.choices).enc)).toBe(bytes(b))
    }
    same(st => { st.roomCode = 'ZZZZ'; st.hostId = 'x'; st.createdAt = 1; st.promptCount += 5; st.logCount += 9; st.log = [] })
    same(st => { for (const p of Object.values(st.players)) { p.name = 'n'; p.connected = !p.connected; p.isHost = !p.isHost; p.bot = 'easy'; p.seatIndex = 9 } })
    same(st => { st.kickVotes = { a: ['b'] }; st.champHints = true; st.scores = []; st.winners = [] })
    same(st => { st.pending!.prompts[Object.keys(st.pending!.prompts)[0]].text = 'other words'; st.pending!.id = 77 }, ans)
  })

  /** Two cards of a foe's hand with different ids. */
  const twoOf = (st: DcState, id: string) => {
    const h = st.players[id].hand
    for (const a of h) for (const b of h) if (a.split('#')[0] !== b.split('#')[0]) return [a, b]
    throw new Error('no two cards')
  }
  const foeWithTwo = (st: DcState, pid: string) => st.seatOrder.find(id => id !== pid && new Set(st.players[id].hand.map(c => c.split('#')[0])).size > 1)!

  it("reads the turn's memory of a card on its token (keys write '#' as '_'), and never a hidden card's name", () => {
    const st = structuredClone(mv.st)
    const inst = st.players[mv.pid].discard[st.players[mv.pid].discard.length - 1]
    st.turn!.mem = { ...st.turn!.mem, [`u:${inst.replace(/#/g, '_')}`]: 1 }
    const marked = (s: DcState) => { const e = encode(s, mv.pid, mv.ask, mv.choices).enc; return [...Array(e.nTok).keys()].filter(i => e.tokX[i * E + X.mem] > 0).map(i => CARD_IDS[e.tokCard[i]]) }
    const was = marked(mv.st), now = marked(st)
    expect(now.length).toBe(was.length + 1)
    expect(now.filter(c => c === inst.split('#')[0]).length).toBe(was.filter(c => c === inst.split('#')[0]).length + 1)
    // a hidden card named in the memory is a '?', whichever it is
    const foe = foeWithTwo(mv.st, mv.pid)
    const [a, b] = twoOf(mv.st, foe)
    const named = (c: string) => { const z = structuredClone(mv.st); z.turn!.mem = { ...z.turn!.mem, [`u:${c.replace(/#/g, '_')}`]: 1 }; return z }
    expect(bytes(mv, named(a))).toBe(bytes(mv, named(b)))
  })

  it("marks a commander's token when the memory names it (`t:wlcAtom_p0:0`: an instance with a seat id)", () => {
    const st = structuredClone(mv.st)
    const p = st.players[mv.pid]
    const cmd = WL_HEROES.find(h => h.id === p.hero)?.cmd
    if (!cmd) return
    st.turn!.mem = { ...st.turn!.mem, [`t:${cmd}_${mv.pid}:0`]: 1 }
    const e = encode(st, mv.pid, mv.ask, mv.choices).enc
    expect([...Array(e.nTok).keys()].some(i => e.tokX[i * E + X.mem] > 0 && CARD_IDS[e.tokCard[i]] === cmd)).toBe(true)
  })

  it('shows the asker what each foe answered, and no one else', () => {
    const foe = foeWithTwo(mv.st, mv.pid)
    const [a, b] = twoOf(mv.st, foe)
    const third = mv.st.seatOrder.find(id => id !== mv.pid && id !== foe)!
    const room = (by: string, c: string) => {
      const st = structuredClone(mv.st)
      st.bg = { queue: [], pending: { id: 5, prompts: { [foe]: { kind: 'choose', cardId: 'punch', by, text: '', cards: [...st.players[foe].hand], min: 1, max: 1, verb: 'DISCARD' } }, answers: { [foe]: { cards: [c] } }, cont: { card: '_wl', step: 'foe', by } } }
      return st
    }
    expect(bytes(mv, room(mv.pid, a))).not.toBe(bytes(mv, room(mv.pid, b)))
    expect(bytes(mv, room(third, a))).toBe(bytes(mv, room(third, b)))
  })
})

describe('az encoder v5: cards and rules', () => {
  it('describes every card by its data: changing any field read changes its row', () => {
    const muts: Record<string, (c: DcCard) => void> = {
      id: c => { c.id = 'renamed' }, type: c => { c.type = c.type === 'hero' ? 'villain' : 'hero' }, cost: c => { c.cost += 1 },
      vp: c => { c.vp = (c.vp ?? 0) + 1 }, copies: c => { c.copies += 1 }, defense: c => { c.defense = c.defense ? undefined : true },
      attack: c => { c.attack = c.attack ? undefined : true }, superVillain: c => { c.superVillain = c.superVillain ? undefined : true },
      ongoing: c => { c.ongoing = c.ongoing ? undefined : true }, unavoidable: c => { c.unavoidable = c.unavoidable ? undefined : true },
      wl: c => { c.wl = c.wl ? undefined : { colour: 'red' } }, rise: c => { c.rise = c.rise ? undefined : true },
      blBack: c => { c.blBack = c.blBack ? undefined : WL_BACKS[0].id }, blFront: c => { c.blFront = c.blFront ? undefined : 'x' },
    }
    const starter = dcCard('punch')
    for (const [k, c] of Object.entries(COVERAGE.card)) {
      const copy = structuredClone(starter)
      if (c === 'irrelevant') { (copy as unknown as Record<string, unknown>)[k] = 'changed'; expect(Array.from(cardRow(copy)), k).toEqual(Array.from(cardRow(starter))); continue }
      expect(muts[k], `no way to change card.${k}`).toBeDefined()
      muts[k](copy)
      expect(Array.from(cardRow(copy)), k).not.toEqual(Array.from(cardRow(starter)))
    }
    // every section of an effect, on a War of Light card
    const wlCard = dcCard(CARD_IDS.find(id => id && dcCard(id).wl?.fx)!)
    for (const [k, c] of Object.entries(COVERAGE.wl)) {
      const copy = structuredClone(wlCard)
      const wl = copy.wl as unknown as Record<string, unknown>
      wl[k] = k === 'colour' ? (wl.colour === 'red' ? 'blue' : 'red') : k === 'vp' ? 'types' : k === 'double' ? 'madness' : k === 'undying' ? (wl.undying ? undefined : true)
        : k === 'use' ? { cost: { k: 'none' }, ops: [{ k: 'draw', n: 1 }], label: 'x' } : k === 'role' ? ['payoff'] : typeof wl[k] === 'number' || wl[k] === undefined && /Less|Plus|dredge|Grant/.test(k) ? Number(wl[k] ?? 0) + 1 : [{ k: 'draw', n: 2 }]
      if (c === 'irrelevant') expect(Array.from(cardRow(copy)), `wl.${k}`).toEqual(Array.from(cardRow(wlCard)))
      else expect(Array.from(cardRow(copy)), `wl.${k}`).not.toEqual(Array.from(cardRow(wlCard)))
    }
  })

  it('tells every two cards apart', () => {
    const rows = new Map<string, string>()
    const dup: string[] = []
    for (let i = 1; i < NCARDS; i++) {
      const k = Array.from(CARD_TABLE.subarray(i * CARD_DIM, (i + 1) * CARD_DIM)).join(',')
      if (rows.has(k)) dup.push(`${rows.get(k)} = ${CARD_IDS[i]}`)
      else rows.set(k, CARD_IDS[i])
    }
    expect(dup).toEqual([])
    expect(cardIdx('nothing#1')).toBe(0)
  })

  it("reads every rule's number", () => {
    const pt = baseMove()
    const a = bytes(pt)
    for (const k of Object.keys(WL_RULES) as (keyof typeof WL_RULES)[]) {
      const was = WL_RULES[k]
      WL_RULES[k] = was + 1
      try { expect(bytes(pt), k).not.toBe(a) } finally { WL_RULES[k] = was }
    }
  })
})

// ── Options: apart unless true lookalikes ───────────────────────────────────────────────────────────────────────

const isMove = (c: Choice): c is Move => 'kind' in c
/** The instances a choice names. */
const namesOf = (c: Choice): string[] => {
  if (!isMove(c)) return 'card' in c && c.card ? [c.card] : []
  if (c.kind === 'play') return [c.inst]
  if (c.kind === 'buy') return 'inst' in c.buy ? [c.buy.inst] : []
  if (c.kind === 'ability') return c.key.split(/[:|]/).slice(1)
  return []
}
/** A room as JSON with `a` and `b` swapped, read as `sorted` reads it. */
function swapped(st: DcState | null, a: string[], b: string[]): string {
  if (!st) return 'null'
  let j = JSON.stringify(st)
  // a card's name as a whole string or a part of one ('<inst>|<owner>', 'u:<inst>'), and its Evolve key
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  a.forEach((x, i) => {
    const y = b[i]
    for (const [u, v] of [[x, y], [x.replace(/#/g, '_'), y.replace(/#/g, '_')]]) {
      const re = new RegExp(`(?<=["|:])(${esc(u)}|${esc(v)})(?=["|])`, 'g')
      j = j.replace(re, m => (m === u ? v : u))
    }
  })
  return sorted(JSON.parse(j) as DcState)
}
/** A room as JSON with the piles whose order nobody reads sorted: hands, Crypts, cards in play, a discard pile under
 *  its top card, the cards a prompt lists (the encoder reads them so: docs/az.md, S4), and the decks, whose order is
 *  hidden (two lookalikes can leave a discard pile in two orders, and a reshuffle then deals two orders). */
const sorted = (st: DcState | null) => {
  if (!st) return 'null'
  // the log (not read) tells of the cards' past under their names
  const s = { ...structuredClone(st), log: [] }
  for (const [id, p] of Object.entries(s.players)) {
    // a stale entry under the known top means nothing (the engine reads it through knownTopOf)
    if (p.topKnown) p.topKnown = knownTopOf(st, id)
    p.hand.sort(); p.crypt?.sort(); p.locations.sort(); p.deck.sort()
    if (p.discard.length > 1) p.discard = [...p.discard.slice(0, -1).sort(), p.discard[p.discard.length - 1]]
  }
  s.mainDeck.sort()
  for (const q of [s.pending, s.bg?.pending]) for (const pr of Object.values(q?.prompts ?? {})) pr.cards.sort()
  if (s.turn) { s.turn.playedInsts.sort(); s.turn.gained.sort(); s.turn.wlBorrowed?.sort() }
  return JSON.stringify(s)
}
/** The room with the piles the encoder reads unordered put in order, so two lookalikes in them sit side by side and
 *  taking either leaves the same order (a reshuffle then deals the same). */
function settled(st: DcState): DcState {
  const s = structuredClone(st)
  for (const p of Object.values(s.players)) {
    p.hand.sort(); p.crypt?.sort(); p.locations.sort()
    if (p.discard.length > 1) p.discard = [...p.discard.slice(0, -1).sort(), p.discard[p.discard.length - 1]]
  }
  return s
}

/** Whether two choices the encoder merged are true lookalikes: what each leads to is the same room, the two cards
 *  swapped (a move, or the last pick of an answer); else (a pick before the last) the same card in the same place. */
function lookalike(at: Point, a: Choice, b: Choice): boolean {
  const pt = { ...at, st: settled(at.st) }
  const na = namesOf(a), nb = namesOf(b)
  if (isMove(a) && isMove(b)) return swapped(applyMove(pt.st, a), na, nb) === sorted(applyMove(pt.st, b))
  if (isMove(a) || isMove(b)) return false
  if ('option' in a || 'option' in b) return JSON.stringify(a) === JSON.stringify(b)
  if (!a.card || !b.card || pt.ask.kind !== 'answer') return a.card === b.card
  const pr = pt.ask.prompt
  const n = pt.ask.picked.length + 1
  if (!pickLimits(pr).ok(n) || pickLimits(pr).max > n) return a.card.split('#')[0] === b.card.split('#')[0]
  const go = (c: string) => applyMove(pt.st, { kind: 'answer', pid: pt.pid, answer: { cards: [...(pt.ask.kind === 'answer' ? pt.ask.picked : []), c] } })
  return swapped(go(a.card), na, nb) === sorted(go(b.card))
}

describe('az encoder v5: options', () => {
  it('encodes every legal option apart, unless the two are true lookalikes', () => {
    let merged = 0
    const bad: string[] = []
    for (const pt of all) {
      const { keep } = encode(pt.st, pt.pid, pt.ask, pt.choices)
      if (keep.length === pt.choices.length) continue
      const kept = new Set(keep)
      for (let i = 0; i < pt.choices.length; i++) {
        if (kept.has(i)) continue
        const j = keep.find(k => encode(pt.st, pt.pid, pt.ask, [pt.choices[k], pt.choices[i]]).keep.length === 1)!
        merged++
        if (!lookalike(pt, pt.choices[j], pt.choices[i])) bad.push(`${JSON.stringify(pt.choices[j])} ~ ${JSON.stringify(pt.choices[i])}`)
      }
    }
    expect(merged).toBeGreaterThan(100)
    expect(bad.length, bad.slice(0, 12).join('\n')).toBe(0)
  }, 240_000) // about 15 s alone; a full parallel run slows it several times
})
