import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { runGame } from '../../../sim/dc/runGame'
import shipped from '../../../data/ml/wolChampion.json'
import { KICK, MAIN_DECK, PUNCH, SUPER_VILLAINS, dcCard } from '../../../data/dcCards'
import { WL_COMMANDERS, WL_HEROES, WL_MAIN_DECK } from '../../../data/dcWolCards'
import type { DcState } from '../../../types/dc'
import { botFor, setChampion } from '../bots/drive'
import { levelIn, levelsFor } from '../bots/levels'
import { RANDOM } from '../bots/random'
import { mulberry32 } from '../bots/rng'
import type { Bot } from '../bots/types'
import { viewOf } from '../bots/view'
import { canAct, clone } from '../core'
import { CARD_DIM, FEATURE_VERSION, cardFeatures, cardKeywords, commanderKeys, suits, type Kw } from './features'
import { BASE_SPACE, CARD_IDS, cardSpaceFor, G, K, KIND, V3_GLOBALS, V3_NUMS, decision, cardIndex, moveOpt, optionOpt, optKey, pickOpt, type Decision, type Opt } from './encode'
import { H, HO, Net, randomWeights, softmax, weightsFrom } from './net'
import { netBot, netChooser, publicOf, walker, type Step } from './netBot'
import { ENGINES, biasOf, engineWeight, styleBias, styleOfSpec, type EngineName } from './styles'
import { adviseTurn } from './advice'
import { gradeTurnMove } from './grades'
import { redactFor } from './moment'
import { promptOf, waitingOn } from '../../dcLogic'
import { legalMoves } from '../bots/moves'

/** Rooms from a few random games, every so often. */
function rooms(n: number): DcState[] {
  const out: DcState[] = []
  for (let g = 0; out.length < n; g++) {
    let k = 0
    runGame({ set: 'wol', players: 2 + (g % 4), seed: 11, game: g, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 1500, onState: st => { if (++k % 40 === 0 && st.phase === 'playing' && out.length < n) out.push(clone(st)) } })
  }
  return out
}

/** Another deal the seat `me` can't tell from this one: the unknown part of my deck reshuffled, and each foe's hand
 *  and deck pooled and dealt again at the same sizes. */
function redeal(st: DcState, me: string, seed: number): DcState {
  const s = clone(st)
  const rng = mulberry32(seed)
  const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  for (const pid of s.seatOrder) {
    const p = s.players[pid]
    if (pid === me) {
      const keep = viewOf(st, me, 'wol').deckTop.length
      p.deck = [...p.deck.slice(0, keep), ...shuffle(p.deck.slice(keep))]
    } else {
      const pool = shuffle([...p.hand, ...p.deck])
      p.hand = pool.slice(0, p.hand.length)
      p.deck = pool.slice(p.hand.length)
      delete p.topKnown
    }
  }
  return s
}

const sortedCtx = (st: DcState, me: string) => {
  const d = decision(viewOf(st, me, 'wol'), publicOf(st, me), { kind: 'move' }, [])
  return { glob: Array.from(d.glob), zones: Array.from(d.zones), cards: Array.from(d.cards) }
}

describe('War of Light ML features', () => {
  it('every card has finite features of the right size', () => {
    for (const id of CARD_IDS.slice(1)) {
      const f = cardFeatures(id)
      expect(f.length).toBe(CARD_DIM)
      expect(f.every(Number.isFinite)).toBe(true)
    }
  })
  it('cards with different effects mostly look different', () => {
    const keys = new Set(CARD_IDS.slice(1).map(id => Array.from(cardFeatures(id)).join(',')))
    expect(keys.size).toBeGreaterThan(CARD_IDS.length * 0.9)
  })
})

describe('War of Light ML encoder', () => {
  const sample = rooms(30)
  it('knows every card a game holds', () => {
    for (const st of sample) for (const pid of st.seatOrder) {
      const p = st.players[pid]
      for (const c of [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...(p.crypt ?? []), ...st.lineUp.filter(Boolean)]) expect(() => cardIndex(c)).not.toThrow()
    }
  })
  it('sees the Super-Villain passives and the turn counts: each changes what the net is told', () => {
    const st = sample.find(s => s.turn)!
    const me = st.turn!.pid
    const foe = st.seatOrder.find(x => x !== me)!
    const changes: ((s: DcState) => void)[] = [
      s => { s.wlClock = (s.wlClock ?? 0) + 3 }, s => { s.turn!.wlLocked = true }, s => { s.wlDark = ['green'] },
      s => { s.turn!.wlRedirect = foe }, s => { s.wlLastPower = { [foe]: 17 } }, s => { s.wlDamage = { [foe]: 9 } },
      s => { s.wlFed = (s.wlFed ?? 0) + 2 }, s => { s.wlHoard = [...(s.wlHoard ?? []), s.mainDeck[0]] },
      s => { s.players[me].cmdTax = (s.players[me].cmdTax ?? 0) + 2 }, s => { s.players[foe].wlBank = 4 },
      s => { s.players[foe].wlBeat = (s.players[foe].wlBeat ?? 0) + 1 }, s => { s.turn!.spent = (s.turn!.spent ?? 0) + 7 },
      s => { s.turn!.mem = { ...s.turn!.mem, discHand: 3 } }, s => { s.turn!.mem = { ...s.turn!.mem, pilePlay: 2 } },
    ]
    const before = JSON.stringify(sortedCtx(st, me))
    const unseen = changes.flatMap((change, i) => { const s = clone(st); change(s); return JSON.stringify(sortedCtx(s, me)) === before ? [i] : [] })
    expect(unseen).toEqual([])
  })
  it('sees only what the seat can see: two deals it cannot tell apart encode the same', () => {
    for (const [i, st] of sample.entries()) for (const me of st.seatOrder) {
      expect(sortedCtx(redeal(st, me, i + 1), me)).toEqual(sortedCtx(st, me))
    }
  })
})

describe('War of Light ML options', () => {
  it('never shows two ids of one option prompt as the same choice', () => {
    for (const ids of [['trophy', 'weapon'], ['1', '2', '3', '5', '8', 'all'], WL_HEROES.map(h => h.id)]) {
      expect(new Set(ids.map(id => optKey(optionOpt(id)))).size).toBe(ids.length)
    }
  })
  it('merges only lookalikes: the same card, in the same kind of place, of the same player', () => {
    /** the truth, from the room: whose the card is and what it lies in */
    const truth = (st: DcState, card: string) => {
      const base = card.split('#')[0]
      for (const pid of st.seatOrder) {
        const p = st.players[pid]
        const zones = { hand: p.hand, discard: p.discard, crypt: p.crypt ?? [], inPlay: [...p.locations, ...(st.turn?.pid === pid ? st.turn.played : [])] }
        for (const [zone, list] of Object.entries(zones)) if (list.includes(card)) return `${base} ${pid} ${zone}`
      }
      return `${base} ${st.lineUp.includes(card) ? 'lineUp' : 'elsewhere'}`
    }
    const wrong = new Set<string>()
    let merged = 0
    const spy: Bot = {
      ...RANDOM,
      answerAt(st, pid, pr) {
        if (pr.kind !== 'option') {
          const v = viewOf(st, pid, 'wol')
          const seen = new Map<string, string>()
          for (const c of pr.cards) {
            const key = optKey(pickOpt(c, v, publicOf(st, pid)))
            const was = seen.get(key)
            if (was === undefined) seen.set(key, truth(st, c))
            else { merged += 1; if (was !== truth(st, c)) wrong.add(`${pr.cardId}: ${was} | ${truth(st, c)}`) }
          }
        }
        return undefined
      },
    }
    for (let g = 0; g < 24; g++) runGame({ set: 'wol', players: 2 + (g % 4), seed: 5, game: g, bots: spy, roundTripEvery: 0, keepLog: false, moveCap: 1500 })
    expect([...wrong]).toEqual([])
    expect(merged).toBeGreaterThan(0)
  })
})

describe('War of Light ML net bot', () => {
  it('plays whole games with a fresh net, 2 to 5 players, with nothing refused', () => {
    const bot = netBot(new Net(randomWeights(5)), { sample: true })
    for (let g = 0; g < 4; g++) {
      const r = runGame({ set: 'wol', players: 2 + g, seed: 21, game: g, bots: bot, roundTripEvery: 7, keepLog: false, answerFirst: 0, moveCap: 2500 })
      expect(r.issues.filter(i => i.kind !== 'moveCap' as string).map(i => `${i.kind}: ${i.message.slice(0, 200)}`)).toEqual([])
    }
  }, 120_000)
  it('is offered as Champion only where a net has shipped (War of Light and the base set)', () => {
    expect(levelsFor('wol')).toContain('champion')
    expect(levelsFor('base')).toContain('champion')
    expect(levelsFor('jld')).not.toContain('champion')
    expect(levelIn('champion', 'wol')).toBe('champion')
    expect(levelIn('champion', 'base')).toBe('champion')
    expect(levelIn('champion', 'jld')).toBe('expert')
    expect(levelIn('master', 'bn')).toBe('expert')
    expect(levelIn('master', 'base')).toBe('master')
    expect(levelIn('hard', 'base')).toBe('hard')
    expect(botFor('champion', 'wol').name).toBe('master')
    setChampion(netBot(new Net(randomWeights(3)), { name: 'champion' }))
    expect(botFor('champion', 'wol').name).toBe('champion')
    expect(botFor('champion', 'base').name).toBe('master')
    setChampion(netBot(new Net(randomWeights(4)), { name: 'champion' }), 'base')
    expect(botFor('champion', 'base').name).toBe('champion')
  })
  it('the best-move bot plays the same game twice', () => {
    const play = () => runGame({ set: 'wol', players: 3, seed: 4, game: 0, bots: netBot(new Net(randomWeights(9))), roundTripEvery: 0, keepLog: false, answerFirst: 0, moveCap: 1500 })
    const a = play()
    const b = play()
    expect([b.moves, b.winners, b.scores]).toEqual([a.moves, a.winners, a.scores])
  }, 60_000)
})

// Version 4 added inputs and changed nothing else: with them taken out, it says what version 3 said.
/** The three games below as the version 3 code played them (taken before version 4's inputs went in), and the cards and
 *  rules they were played on: once those change the games do too, and the check against them no longer says anything. */
const V3_GOLDEN = { sha: '5c942a378b12cd21', decisions: 1586 }
const V3_ENGINE = '4200970fdaee016c'
const GAMES = [[2, 31], [3, 32], [5, 33]] as const
const play = (bots: Bot, players: number, seed: number) => runGame({ set: 'wol', players, seed, game: 0, bots, roundTripEvery: 0, keepLog: false, answerFirst: 0, moveCap: 600 })

/** A decision as version 3 saw it: the inputs version 4 added, zeroed. */
const asV3 = (d: Decision): Decision => ({
  ...d,
  glob: d.glob.map((x, i) => (i < V3_GLOBALS ? x : 0)),
  options: d.options.map(o => ({ ...o, num: o.num.map((x, i) => (i < V3_NUMS ? x : 0)) })),
})

/** A fresh net blind to version 4's inputs: their weights zeroed, as ml/wolml/surgery.py leaves a version 3 net. */
function blind(seed: number) {
  const w = randomWeights(seed)
  for (let r = 0; r < H; r++) w.Wg.fill(0, r * G + V3_GLOBALS, (r + 1) * G)
  for (let r = 0; r < HO; r++) w.Bn.fill(0, r * K + V3_NUMS, (r + 1) * K)
  return w
}

/** Every decision of three seeded games by that net's best-move bot, as version 3 saw them, and how they ended. */
function v3Trace() {
  const h = createHash('sha256')
  const bytes = (a: Float32Array | Uint8Array | Uint16Array) => h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength))
  let decisions = 0
  const bot = netBot(new Net(blind(7)), {
    record: s => {
      decisions += 1
      const d = asV3(s.d)
      bytes(d.glob); bytes(d.zones); bytes(d.cards)
      for (const o of d.options) { h.update(`${o.kind},${o.c1},${o.c2};`); bytes(o.num) }
      h.update(`>${s.chosen}|`)
    },
  })
  for (const [players, seed] of GAMES) {
    const r = play(bot, players, seed)
    h.update(JSON.stringify([r.moves, r.winners, r.scores]))
  }
  return { sha: h.digest('hex').slice(0, 16), decisions }
}

/** What those games are played on: the cards, the rules and the runner (not the net's own code). */
function engineSha(): string {
  const files = [
    ...readdirSync('src/data').filter(f => f.startsWith('dc')).map(f => `src/data/${f}`),
    'src/utils/dcLogic.ts',
    ...(readdirSync('src/utils/dc', { recursive: true }) as string[]).map(f => `src/utils/dc/${f.replace(/\\/g, '/')}`).filter(f => !f.startsWith('src/utils/dc/ml/')),
    ...['runGame', 'moves', 'rng', 'setups', 'view', 'types'].map(f => `src/sim/dc/${f}.ts`),
  ].filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts')).sort()
  const h = createHash('sha256')
  for (const f of files) h.update(f).update(readFileSync(f, 'utf8').replace(/\r\n/g, '\n'))
  return h.digest('hex').slice(0, 16)
}

describe('War of Light ML feature version 4', () => {
  it.runIf((FEATURE_VERSION as number) === 4 && engineSha() === V3_ENGINE)('with its new inputs taken out, says and plays what version 3 did', () => {
    expect(v3Trace()).toEqual(V3_GOLDEN)
  }, 120_000)

  // while the app ships a version 3 net brought over by ml/wolml/surgery.py (a net trained on version 4 uses the inputs)
  it.runIf('surgery' in shipped)('the shipped version 3 champion pays the new inputs no attention: the same numbers, the same game', () => {
    const b = new Uint8Array(readFileSync('src/data/ml/wolChampion.bin'))
    const net = new Net(weightsFrom(new Float32Array(b.buffer)))
    const blindfold = walker('v3', netChooser({ logits: (d: Decision) => net.logits(asV3(d)) } as unknown as Net))
    let decisions = 0
    let fed = 0
    let differ = 0
    const same = (a: Float64Array, c: Float64Array) => a.length === c.length && a.every((x, i) => x === c[i])
    for (const [players, seed] of GAMES) {
      const seen = netBot(net, {
        record: s => {
          const old = asV3(s.d)
          const [now, was] = [net.context(s.d), net.context(old)]
          decisions += 1
          if (s.d.glob.some((x, i) => x !== old.glob[i]) || s.d.options.some((o, i) => o.num.some((x, j) => x !== old.options[i].num[j]))) fed += 1
          if (!same(net.logits(s.d, now), net.logits(old, was)) || !same(net.value(now, players), net.value(was, players))) differ += 1
        },
      })
      const a = play(seen, players, seed)
      const c = play(blindfold, players, seed)
      expect([a.moves, a.winners, a.scores]).toEqual([c.moves, c.winners, c.scores])
    }
    expect(decisions).toBeGreaterThan(300)
    expect(fed).toBeGreaterThan(decisions / 2)
    expect(differ).toBe(0)
  }, 120_000)

  it('says when the last round has started, who still gets a turn, and how many do', () => {
    let room: DcState | null = null
    runGame({ set: 'wol', players: 4, seed: 11, game: 0, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 80, onState: s => { if (!room && s.phase === 'playing' && s.turn) room = clone(s) } })
    const st = room as unknown as DcState
    const at = st.seatOrder.indexOf(st.turn!.pid)
    const [turn, next, first] = [0, 1, 2].map(i => st.seatOrder[(at + i) % 4])
    st.wlFirst = first
    delete st.wlFinal
    const four = (pid: string) => Array.from(decision(viewOf(st, pid, 'wol'), publicOf(st, pid), { kind: 'move' }, []).glob.slice(V3_GLOBALS, V3_GLOBALS + 4))
    const withoutFit = (g: number[]) => [g[0], g[1], g[3]]
    expect(withoutFit(four(next))).toEqual([0, 0, 0.25])
    st.wlFinal = true
    expect(withoutFit(four(next))).toEqual([1, 1, 0.25])
    expect(withoutFit(four(turn))).toEqual([1, 0, 0.25])
    expect(withoutFit(four(first))).toEqual([1, 0, 0.25])
  })

  it('knows what each commander rewards', () => {
    expect(Object.fromEntries(WL_COMMANDERS.map(c => [c.id, [...commanderKeys(c.id)]]))).toEqual({
      wlcPsychoPirate: ['Madness', 'Discard'], wlcSinestro: ['Madness'], wlcHawkman: ['Undying', 'Dredge', 'PilePlay'], wlcBlackHand: ['Undying', 'PilePlay'],
      wlcBlackRacer: ['Devour', 'Destroy'], wlcMera: ['Devour'], wlcChampion: ['Resurrect'], wlcKyle: ['Resurrect'], wlcAtom: ['Mill', 'Delirium'],
      wlcAquaman: ['Mill', 'Delirium'], wlcStarSapphire: ['Madness', 'Discard'], wlcWonderWoman: [],
    })
    for (const c of WL_COMMANDERS) {
      const fit = WL_MAIN_DECK.filter(x => suits(x.id, c.id)).length
      expect(fit > 0, c.id).toBe(c.id !== 'wlcWonderWoman')
      expect(fit, c.id).toBeLessThan(WL_MAIN_DECK.length / 2)
    }
  })

  it('marks a card that suits the commander, and says how much of the deck does', () => {
    const st = rooms(1)[0]
    const me = st.turn!.pid
    const mad = WL_MAIN_DECK.find(c => c.wl?.madness)!.id
    const not = WL_MAIN_DECK.find(c => !suits(c.id, 'wlcSinestro'))!.id
    const v = { ...viewOf(st, me, 'wol'), owned: [mad, not, PUNCH.id, 'wlcSinestro'] }
    const pub = { ...publicOf(st, me), commander: 'wlcSinestro' }
    expect(pickOpt(mad, v, pub).num[V3_NUMS]).toBe(1)
    expect(pickOpt(not, v, pub).num[V3_NUMS]).toBe(0)
    expect(moveOpt({ kind: 'play', pid: me, inst: mad }, v, pub, null).num[V3_NUMS]).toBe(1)
    expect(moveOpt({ kind: 'buy', pid: me, buy: { from: 'lineUp', inst: mad } }, v, pub, 3).num[V3_NUMS]).toBe(1)
    expect(pickOpt(mad, v, { ...pub, commander: null }).num[V3_NUMS]).toBe(0)
    // starters and the commander don't count: one card of the two others suits
    expect(decision(v, pub, { kind: 'move' }, []).glob[V3_GLOBALS + 2]).toBe(0.5)
  })
})

describe('War of Light ML styles and forced moves', () => {
  const buy = (id: string, kind: number = KIND.buyLineUp): Opt => ({ ...optionOpt('x'), kind, c1: cardIndex(id) })
  const ids = CARD_IDS.slice(1)
  const miller = ids.find(id => cardKeywords(id).has('Mill'))!
  const delirious = ids.find(id => cardKeywords(id).has('Delirium'))!
  const plain = ids.find(id => !cardKeywords(id).has('Mill') && !cardKeywords(id).has('Delirium') && dcCard(id).wl?.colour === 'red')!
  const green = ids.find(id => dcCard(id).wl?.colour === 'green')!

  it('a style nudges the buys that fit it, and nothing else', () => {
    const on = (spec: Parameters<typeof styleOfSpec>[0], o: Opt) => styleBias(styleOfSpec(spec), o)
    expect([on('mill', buy(miller)), on('mill', buy(delirious)), on('mill', buy(plain))]).toEqual([1.5, 1.5, 0])
    expect(on('mill', buy(miller, KIND.play))).toBe(0)
    expect([on('colour:red', buy(plain)), on('colour:red', buy(green)), on('colour:red', buy(plain, KIND.end))]).toEqual([1.5, 0, 0])
    expect([on('rush', buy(plain, KIND.buySv)), on('rush', buy(plain)), on('rush', buy(plain, KIND.end))]).toEqual([1.5, 0, 0])
    expect([on({ kind: 'cards', cards: [green], beta: 2 }, buy(green, KIND.buyCryptFoe)), on({ kind: 'cards', cards: [green] }, buy(plain))]).toEqual([2, 0])
    for (const wrong of ['stall', 'colour:purple', 'colour', 'cards']) expect(() => styleOfSpec(wrong)).toThrow()
    expect(() => styleOfSpec({ kind: 'rush', beta: Number.NaN })).toThrow()
    const d = { options: [buy(plain), buy(plain, KIND.buySv)] } as unknown as Decision
    expect(Array.from(biasOf(styleOfSpec('rush'))(d)!)).toEqual([0, 1.5])
    expect(biasOf(styleOfSpec('colour:green'))(d)).toBeNull()
  })

  it('an engine nudges its own cards by the whole beta and the cards that feed it by half', () => {
    expect(styleOfSpec('engine:madness')).toEqual({ kind: 'engine', engine: 'madness', beta: 1.5 })
    expect(styleOfSpec({ kind: 'engine', engine: 'mill', beta: 2 })).toEqual({ kind: 'engine', engine: 'mill', beta: 2 })
    for (const wrong of ['engine', 'engine:nope', 'engine:toString']) expect(() => styleOfSpec(wrong)).toThrow(/engine/)
    expect(() => styleOfSpec({ kind: 'engine' })).toThrow(/engine/)
    // madness: its own cards Madness or Discard, fed by Mill and Delirium
    const has = (id: string, ...kws: Kw[]) => kws.some(k => cardKeywords(id).has(k))
    const own = (id: string) => has(id, 'Madness', 'Discard'), feeds = (id: string) => has(id, 'Mill', 'Delirium')
    const cards = [ids.find(id => own(id) && !feeds(id))!, ids.find(id => !own(id) && feeds(id))!, ids.find(id => own(id) && feeds(id))!, ids.find(id => !own(id) && !feeds(id))!]
    const on = (id: string, kind?: number, beta?: number) => styleBias(styleOfSpec({ kind: 'engine', engine: 'madness', beta }), buy(id, kind))
    expect(cards.map(id => on(id))).toEqual([1.5, 0.75, 1.5, 0])
    expect(cards.map(id => on(id, KIND.buyCryptOwn, 2))).toEqual([2, 1, 2, 0])
    expect([on(cards[0], KIND.play), on(cards[0], KIND.end), engineWeight('madness', '')]).toEqual([0, 0, 0])
    // every engine has cards of its own in the main deck
    for (const e of Object.keys(ENGINES) as EngineName[]) expect(WL_MAIN_DECK.filter(c => engineWeight(e, c.id) === 1).length, e).toBeGreaterThanOrEqual(10)
  })

  it('every style the engine patches hand out parses', () => {
    const listed = ['engines.json', 'smoke-engines.json'].flatMap(file => (JSON.parse(readFileSync(`ml/wolml/configs/${file}`, 'utf8')).rivals.styles ?? []) as string[])
    expect(listed.length).toBe(8)
    for (const spec of listed) expect(() => styleOfSpec(spec), spec).not.toThrow()
    expect(listed.filter(s => s.startsWith('engine:')).sort()).toEqual(Object.keys(ENGINES).map(e => `engine:${e}`).sort())
  })

  const st = rooms(1)[0]
  const me = st.seatOrder[0]
  const d = decision(viewOf(st, me, 'wol'), publicOf(st, me), { kind: 'move' }, [optionOpt('a'), optionOpt('b'), optionOpt('c')])
  const net = new Net(randomWeights(3))
  const items = d.options.map((opt, i) => ({ opt, it: i }))

  it('a forced choice is recorded as such, with the odds the net gave it at temperature 1', () => {
    const steps: Step[] = []
    const nudge = Float64Array.of(0, 0, 2)
    const choose = netChooser(net, { sample: true, temperature: 3, record: s => steps.push(s), bias: () => nudge })
    let heard: number[] = []
    const rng = () => { throw new Error('a forced choice draws nothing') }
    expect(choose(me, { kind: 'move' }, () => d, items, rng, { src: 1, pick: s => { heard = Array.from(s); return 1 } })).toBe(1)
    const biased = net.logits(d).map((x, i) => x + nudge[i])
    expect(heard).toEqual(Array.from(biased))
    expect([steps[0].src, steps[0].chosen]).toEqual([1, 1])
    expect(steps[0].logp).toBeCloseTo(Math.log(softmax(biased)[1]), 12)
    expect(steps[0].bias).toBe(nudge)
    // declined: the net's own choice, from its nudged odds, unmarked
    const own = choose(me, { kind: 'move' }, () => d, items, () => 0.999999, { src: 1, pick: () => null })
    expect([own, steps[1].src]).toEqual([2, undefined])
    expect(steps[1].logp).toBeCloseTo(Math.log(softmax(biased.map(x => x / 3))[2]), 12)
    expect(() => choose(me, { kind: 'move' }, () => d, items, rng, { src: 1, pick: () => 3 })).toThrow()
  })

  const record = (extra: Parameters<typeof netBot>[1]) => {
    const steps: Step[] = []
    const r = runGame({ set: 'wol', players: 3, seed: 9, game: 0, bots: netBot(net, { sample: true, record: s => steps.push(s), ...extra }), roundTripEvery: 0, keepLog: false, answerFirst: 0, moveCap: 400 })
    return { r, steps }
  }
  it('a forcer that never steps in and a nudge that never applies change nothing', () => {
    const a = record({}), b = record({ bias: () => null, forcer: { src: 1, move: () => null } })
    expect([b.r.moves, b.r.winners]).toEqual([a.r.moves, a.r.winners])
    expect(b.steps.map(s => [s.chosen, s.logp, s.src, s.bias])).toEqual(a.steps.map(s => [s.chosen, s.logp, undefined, undefined]))
  }, 60_000)
  it('a forcer sees only real choices among turn moves, and what it picks is played', () => {
    let took = 0
    // one time in five, the last move offered
    const { r, steps } = record({ forcer: { src: 1, move: (_st, _pid, offered, rng, scores) => {
      expect(offered.length).toBeGreaterThan(1)
      expect(scores.length).toBe(offered.length)
      if (rng() >= 0.2) return null
      took += 1
      return offered.length - 1
    } } })
    expect(r.issues.filter(i => i.kind !== 'moveCap' && i.kind !== 'noBuy')).toEqual([])
    const forced = steps.filter(s => s.src === 1)
    expect(forced.length).toBe(took)
    expect(took).toBeGreaterThan(5)
    expect(steps.length).toBeGreaterThan(took)
    for (const s of forced) expect(s.chosen).toBe(s.d.options.length - 1)
  }, 60_000)
})

describe('base set ML (the base Champion net)', () => {
  const baseRooms = (n: number): DcState[] => {
    const out: DcState[] = []
    for (let g = 0; out.length < n; g++) {
      let k = 0
      runGame({ set: 'base', players: 2 + (g % 4), seed: 13, game: g, bots: RANDOM, roundTripEvery: 0, keepLog: false, moveCap: 1500, onState: st => { if (++k % 40 === 0 && st.phase === 'playing' && out.length < n) out.push(clone(st)) } })
    }
    return out
  }
  const sample = baseRooms(30)
  const baseCtx = (st: DcState, me: string) => {
    const d = decision(viewOf(st, me, 'base'), publicOf(st, me), { kind: 'move' }, [])
    return { glob: Array.from(d.glob), zones: Array.from(d.zones), cards: Array.from(d.cards) }
  }
  /** as redeal, on the base set's view */
  const baseRedeal = (st: DcState, me: string, seed: number): DcState => {
    const s = clone(st)
    const rng = mulberry32(seed)
    const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
    for (const pid of s.seatOrder) {
      const p = s.players[pid]
      if (pid === me) { const keep = viewOf(st, me, 'base').deckTop.length; p.deck = [...p.deck.slice(0, keep), ...shuffle(p.deck.slice(keep))] }
      else { const pool = shuffle([...p.hand, ...p.deck]); p.hand = pool.slice(0, p.hand.length); p.deck = pool.slice(p.hand.length); delete p.topKnown }
    }
    return s
  }
  it('has its own card space holding every base card, apart from War of Light', () => {
    expect(cardSpaceFor('base')).toBe(BASE_SPACE)
    for (const c of [...MAIN_DECK, ...SUPER_VILLAINS, KICK, PUNCH]) expect(BASE_SPACE.index.has(c.id)).toBe(true)
    expect(() => cardSpaceFor('jld')).toThrow()
  })
  it('every base card has finite features of the right size', () => {
    for (const id of BASE_SPACE.ids.slice(1)) { const f = cardFeatures(id); expect(f.length).toBe(CARD_DIM); expect(f.every(Number.isFinite)).toBe(true) }
  })
  it('knows every card a base game holds', () => {
    for (const st of sample) for (const pid of st.seatOrder) {
      const p = st.players[pid]
      for (const c of [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...st.lineUp.filter(Boolean)]) expect(() => cardIndex(c, BASE_SPACE)).not.toThrow()
    }
  })
  it('sees only what the seat can see: two base deals it cannot tell apart encode the same', () => {
    for (const [i, st] of sample.entries()) for (const me of st.seatOrder) expect(baseCtx(baseRedeal(st, me, i + 1), me)).toEqual(baseCtx(st, me))
  })
  it('the shipped base Champion loads and plays whole base games, best move only, with nothing refused or stalled', () => {
    const buf = readFileSync('src/data/ml/baseChampion.bin')
    const bot = netBot(new Net(weightsFrom(new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4))), { name: 'champion' })
    for (let g = 0; g < 4; g++) {
      const r = runGame({ set: 'base', players: 2 + g, seed: 29, game: g, bots: bot, roundTripEvery: 7, keepLog: false, answerFirst: 0, moveCap: 6000 })
      expect(r.issues.map(i => `${i.kind}: ${i.message.slice(0, 200)}`)).toEqual([])
    }
  }, 120_000)
  it('the shipped base Champion gives hints and grades on base rooms', () => {
    const buf = readFileSync('src/data/ml/baseChampion.bin')
    const champ = new Net(weightsFrom(new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4)))
    let advised = 0
    for (const st of sample) {
      if (advised >= 4 || !st.turn) continue
      const me = st.turn.pid
      const red = redactFor(st, me)
      if (promptOf(red, me) || waitingOn(red).length || !canAct(red, me)) continue
      const a = adviseTurn(champ, red, me)
      if (!a) continue
      advised++
      expect(a.rows.length).toBeGreaterThan(0)
      const m = legalMoves(red, me)[0]
      const g = gradeTurnMove(champ, red, me, m, 5, { worlds: 2, minWorlds: 2 })
      if (g) expect(g.loss).toBeGreaterThanOrEqual(0)
    }
    expect(advised).toBeGreaterThan(0)
  }, 120_000)
  it('plays whole base games with a fresh net, 2 to 5 players, with nothing refused', () => {
    const bot = netBot(new Net(randomWeights(5)), { sample: true })
    for (let g = 0; g < 4; g++) {
      const r = runGame({ set: 'base', players: 2 + g, seed: 23, game: g, bots: bot, roundTripEvery: 7, keepLog: false, answerFirst: 0, moveCap: 2500 })
      expect(r.issues.filter(i => i.kind !== 'moveCap' as string).map(i => `${i.kind}: ${i.message.slice(0, 200)}`)).toEqual([])
    }
  })
})
