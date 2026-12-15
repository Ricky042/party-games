// War of Light Balanced's cards (src/data/wolBalanced.json laid over War of Light's): the shape of each colour, the Constructs,
// no cut keyword anywhere a Balanced room plays, what each card's text says against what its data does, no Violet, every
// commander unlocked by a keyword, and whole games with the real cards.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { WL_BACKS, WL_COMMANDERS, WL_HEROES, WL_MAIN_DECK, type WlbKw, type WlColour } from '../../data/dcWolCards'
import { WLB_SV_NOMINAL, WLB_VILLAINS } from '../../data/wolbVillains'
import type { DcCard } from '../../types/dc'
import { GREEDY } from './bots/greedy'
import { botFor } from './bots/drive'
import { PASSIVES, passiveKindOf } from './wolPassives'
import type { Bot } from './bots/types'
import { RANDOM } from '../../sim/dc/policies/random'
import { runGame } from '../../sim/dc/runGame'
import { syncWlPool } from './wolPatch'

beforeAll(() => { syncWlPool({ wol: true, wlPool: 'balanced' }) })
afterAll(() => { syncWlPool(null) })

const COLOURS: WlColour[] = ['yellow', 'blue', 'black', 'red', 'white', 'green']
/** designs / copies of each colour's main deck, as War of Light's shape (Green takes Violet's) */
const SHAPE: Record<string, [number, number]> = { yellow: [25, 30], blue: [27, 30], black: [25, 29], red: [26, 30], white: [25, 29], green: [26, 29] }
const inDeck = () => WL_MAIN_DECK.filter(c => c.copies > 0)
/** every card a Balanced room plays or shows: the main deck, the Black Lantern sides, the Super-Villains, the commanders */
const played = (): DcCard[] => [...inDeck(), ...WL_BACKS, ...WLB_VILLAINS, ...WL_COMMANDERS]
// (`top`, a villain's While on top, has its own line in the text)
const dataOf = (c: DcCard) => { const { unlock: _u, top: _t, ...rest } = (c.wl ?? {}) as Record<string, unknown>; return JSON.stringify(rest) }

describe('War of Light Balanced: the cards', () => {
  it('each colour keeps War of Light\'s shape, within one design and one copy', () => {
    for (const col of COLOURS) {
      const own = inDeck().filter(c => c.wl?.colour === col)
      const [d, n] = SHAPE[col]
      expect(Math.abs(own.length - d), `${col} designs ${own.length}`).toBeLessThanOrEqual(1)
      expect(Math.abs(own.reduce((t, c) => t + c.copies, 0) - n), `${col} copies`).toBeLessThanOrEqual(1)
    }
    expect(inDeck().filter(c => !COLOURS.includes(c.wl!.colour))).toEqual([])
  })
  it('nine Construct copies a colour (the user\'s ruling), none of them a Location', () => {
    for (const col of COLOURS) {
      const k = inDeck().filter(c => c.wl?.colour === col && c.ongoing && c.type !== 'location')
      expect(k.reduce((t, c) => t + c.copies, 0), col).toBe(9)
    }
  })
  it('20 or more copies of each colour\'s keyword, and of Surveil, Entomb and Ember across their side (the user\'s ruling)', () => {
    // a card has a keyword when its own data does it (an Ongoing too), not when it only reacts to it ("each time you Entomb": `when`)
    const ops = (c: DcCard) => { const { unlock: _u, ...rest } = (c.wl ?? {}) as Record<string, unknown>; return JSON.stringify(rest) }
    const has: Record<string, (c: DcCard) => boolean> = {
      madness: c => !!c.wl?.madness?.length, recall: c => !!(c.wl as { recall?: number })?.recall, undying: c => !!c.wl?.undying,
      delve: c => !!(c.wl as { delve?: unknown })?.delve, resurrect: c => /"k":"resurrect"/.test(ops(c)),
      // Green's keyword is spending Will (a plain effect, or Will N for a bigger one; an Ongoing that spends it), not gaining it
      will: c => !!(c.wl as { will?: unknown })?.will || /"cost":\{"k":"will"/.test(ops(c)),
      surveil: c => /"k":"surveil"/.test(ops(c)), entomb: c => /"k":"entomb"/.test(ops(c)), ember: c => !!(c.wl as { ember?: unknown[] })?.ember?.length,
    }
    const copies = (cols: WlColour[], kw: string) => inDeck().filter(c => cols.includes(c.wl!.colour) && has[kw](c)).reduce((t, c) => t + c.copies, 0)
    const main: [WlColour, string][] = [['yellow', 'madness'], ['blue', 'recall'], ['black', 'undying'], ['red', 'delve'], ['green', 'will'], ['white', 'resurrect']]
    for (const [col, kw] of main) expect.soft(copies([col], kw), `${col} ${kw}`).toBeGreaterThanOrEqual(20)
    expect.soft(copies(['yellow', 'blue', 'black'], 'surveil'), 'surveil').toBeGreaterThanOrEqual(20)
    for (const kw of ['entomb', 'ember']) expect.soft(copies(['red', 'green', 'white'], kw), kw).toBeGreaterThanOrEqual(20)
  })
  it('draw two or more only behind a keyword (Madness, Delve, Will, Ember, Recall…), never as a card\'s plain effect', () => {
    const big = (ops: unknown) => /"k":"draw","n":([2-9])/.test(JSON.stringify(ops ?? []))
    for (const c of inDeck()) {
      expect(big(c.wl?.fx), `${c.id} draws 2+ for nothing`).toBe(false)
      for (const t of c.wl?.on ?? []) expect(big(t.ops), `${c.id} Ongoing draws 2+`).toBe(false)
    }
    // the new villains and commanders too: on, top and use
    for (const c of [...WLB_VILLAINS, ...WL_COMMANDERS]) {
      for (const t of [...(c.wl?.on ?? []), ...(c.wl?.top ?? [])]) expect(big(t.ops), `${c.id} trigger draws 2+`).toBe(false)
      expect(big(c.wl?.use?.ops), `${c.id} use draws 2+`).toBe(false)
    }
  })
  it('Entomb is 3 or more everywhere (the user\'s ruling: every Entomb 1 higher)', () => {
    for (const c of played()) for (const m of JSON.stringify(c.wl ?? {}).matchAll(/"k":"entomb","n":(\d+)/g)) expect(+m[1], c.id).toBeGreaterThanOrEqual(3)
  })
  it('every colour has its Black Lantern sides, linked both ways', () => {
    for (const col of COLOURS) expect(inDeck().filter(c => c.wl?.colour === col && c.blBack), col).toHaveLength(3)
    for (const f of inDeck().filter(c => c.blBack)) {
      const b = WL_BACKS.find(x => x.id === f.blBack)!
      expect(b.blFront).toBe(f.id)
      expect(b.wl?.colour).toBe(f.wl?.colour)
    }
  })
  it('no Mill, Delirium, Devour, Dredge or Tithe in any card (data, text or name)', () => {
    const cutData = /"(mill|milled|delirium|tithe|devour|dredge|devourLess|deliriumLess|millPlus|pileTypes|pileCryptTypes)"/
    const cutWord = /\b(Mill|Delirium|Devour|Dredge|Tithe)\b/
    for (const c of [...played(), ...WL_HEROES as unknown as DcCard[]]) {
      expect(cutData.test(JSON.stringify(c.wl ?? {})), `${c.id} data`).toBe(false)
      expect(cutWord.test(`${c.name}\n${c.text}\n${c.firstAppearance ?? ''}`), `${c.id} text`).toBe(false)
    }
  })
  it('a keyword named in a card\'s text is in its data, and the other way round', () => {
    const words: [string, RegExp, RegExp][] = [
      ['Madness', /Madness/, /"madness"/],
      ['Undying', /Undying/, /undying/i],
      ['Recall', /Recall/i, /recall/i],
      ['Delve', /Delve/, /delve/i],
      ['Will', /\bWill\b/, /"will"/],
      ['Ember', /Ember/, /"ember"/],
      ['Entomb', /Entomb/, /entomb/i],
      ['Resurrect', /Resurrect/, /"resurrect"/],
      ['Surveil', /surveil/i, /"surveil"/],
    ]
    for (const c of played()) for (const [w, inText, inData] of words) {
      // a Super-Villain's "While on top" lines and a First Appearance are rules text of their own
      const text = c.text.replace(/While on top:[^\n]*/g, '')
      expect(inText.test(text), `${c.id}: ${w} in the text`).toBe(inData.test(dataOf(c)))
    }
  })
  it('no Violet: no card, hero or Super-Villain of that colour', () => {
    for (const c of played()) expect(c.wl?.colour, c.id).not.toBe('violet')
    for (const h of WL_HEROES) expect(h.wl.colour, h.id).not.toBe('violet')
    for (const c of WLB_VILLAINS) expect(COLOURS, c.id).toContain(c.wl!.colour)
  })
  it('eighteen Super-Villains: three a colour, priced at the table, no First Appearance and no strike effect', () => {
    expect(WLB_VILLAINS).toHaveLength(18)
    for (const col of COLOURS) {
      const own = WLB_VILLAINS.filter(c => c.wl?.colour === col)
      expect(own, col).toHaveLength(3)
    }
    for (const c of WLB_VILLAINS) {
      expect([c.cost, c.vp], c.id).toEqual([WLB_SV_NOMINAL.cost, WLB_SV_NOMINAL.vp])
      expect(c.superVillain, c.id).toBe(true)
      expect(c.firstAppearance, c.id).toBeUndefined()
      expect(c.wl?.fx, c.id).toBeUndefined()
      // it works on top (data or a hook) and once owned (an in-play key, `on` or `use`)
      expect(c.text, c.id).toContain('While on top:')
      expect(passiveKindOf(c.id), c.id).toBe(c.id)
      const w = c.wl as unknown as Record<string, unknown>
      expect(!!(w.on || w.use || w.slotsPlus || w.recallPlus || w.recallLess || w.undyingPlus || w.delvePlus), `${c.id} owned`).toBe(true)
      if (w.top) expect(PASSIVES[c.id] ?? {}, c.id).toBeDefined()
    }
  })
  it('every commander is unlocked by a keyword; Green has two', () => {
    const kws: WlbKw[] = ['madness', 'undying', 'recall', 'delve', 'will', 'resurrect', 'construct', 'ember', 'entomb']
    expect(WL_COMMANDERS).toHaveLength(12)
    for (const c of WL_COMMANDERS) {
      expect(c.wl?.unlock, c.id).toBeDefined()
      expect(kws).toContain(c.wl!.unlock!.kw)
    }
    // of a colour's two, one asks two different things and the other three (decision 659: the costs are no longer 4 and 6)
    for (const col of COLOURS) expect(WL_COMMANDERS.filter(c => c.wl?.colour === col).map(c => c.wl!.unlock!.terms!.length).sort(), col).toEqual([2, 3])
    // the two of a colour ask for nothing alike
    for (const col of COLOURS) {
      const asks = WL_COMMANDERS.filter(c => c.wl?.colour === col).flatMap(c => c.wl!.unlock!.terms!.map(({ n: _n, ...t }) => JSON.stringify(t)))
      expect(new Set(asks).size, col).toBe(asks.length)
    }
    expect(WL_COMMANDERS.filter(c => c.wl?.colour === 'green').map(c => c.name).sort()).toEqual(['Jessica Cruz', 'Simon Baz'])
    expect(WL_HEROES.filter(h => h.wl.colour === 'green').map(h => h.name).sort()).toEqual(['Jessica Cruz', 'Simon Baz'])
    for (const h of WL_HEROES) expect(h.text, h.id).toContain(`call for ${WL_COMMANDERS.find(c => c.id === h.cmd)!.cost} Power`)
  })
  it('a card\'s Attack and Defense flags match what its data does', () => {
    for (const c of played()) {
      const json = dataOf(c)
      if (c.attack) expect(/"k":"attack"/.test(json), `${c.id} attack`).toBe(true)
      if (c.defense) expect(c.wl?.defend?.length, `${c.id} defense`).toBeGreaterThan(0)
    }
  })
})

describe('War of Light Balanced: whole games with the real cards', () => {
  const bots: [string, Bot][] = [['random', RANDOM], ['greedy', GREEDY], ['expert', botFor('expert', 'wol') as Bot]]
  for (const players of [2, 3, 5]) for (const [name, bot] of bots) {
    it(`${players} players, ${name}: the game ends without a stall or a refused answer`, () => {
      const rec = runGame({ set: 'wol', players, seed: 1200 + players, game: 1, bots: bot, roundTripEvery: 3, moveCap: 8000, setup: { balanced: true } })
      expect(['superVillains', 'mainDeck']).toContain(rec.endReason)
      expect(rec.answerFallbacks).toEqual([])
      expect(rec.issues.map(i => `${i.kind}: ${i.message}`)).toEqual([])
    }, 90000)
  }
})

describe('War of Light Balanced: every Construct can be played', () => {
  it('has an effect on the way in, or one to play it once for', () => {
    for (const c of inDeck().filter(c => c.ongoing && c.type !== 'location')) {
      expect((c.wl?.fx?.length ?? 0) + (c.wl?.play?.length ?? 0), c.id).toBeGreaterThan(0)
    }
  })
})
