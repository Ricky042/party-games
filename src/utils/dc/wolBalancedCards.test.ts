// War of Light Balanced's cards (src/data/wolBalanced.json laid over War of Light's): the shape of each colour, the Constructs,
// no cut keyword anywhere a Balanced room plays, what each card's text says against what its data does, no Violet, every
// commander unlocked by a keyword, and whole games with the real cards.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { WL_BACKS, WL_COMMANDERS, WL_HEROES, WL_MAIN_DECK, WL_SUPER_VILLAINS, type WlbKw, type WlColour } from '../../data/dcWolCards'
import type { DcCard } from '../../types/dc'
import { GREEDY } from './bots/greedy'
import { botFor } from './bots/drive'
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
const played = (): DcCard[] => [...inDeck(), ...WL_BACKS, ...WL_SUPER_VILLAINS, ...WL_COMMANDERS]
const dataOf = (c: DcCard) => { const { unlock: _u, ...rest } = (c.wl ?? {}) as Record<string, unknown>; return JSON.stringify(rest) }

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
  it('three Constructs a colour, none of them a Location', () => {
    for (const col of COLOURS) {
      const k = inDeck().filter(c => c.wl?.colour === col && c.ongoing && c.type !== 'location')
      expect(k.map(c => c.id), col).toHaveLength(3)
    }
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
    expect(WL_SUPER_VILLAINS.find(c => c.id === 'wlSvAntiMonitor')!.wl?.colour).toBe('orange')
  })
  it('every commander is unlocked by a keyword; Green has two', () => {
    const kws: WlbKw[] = ['madness', 'undying', 'recall', 'delve', 'will', 'resurrect', 'construct', 'ember', 'entomb']
    expect(WL_COMMANDERS).toHaveLength(12)
    for (const c of WL_COMMANDERS) {
      expect(c.wl?.unlock, c.id).toBeDefined()
      expect(kws).toContain(c.wl!.unlock!.kw)
      expect(c.wl!.unlock!.n, c.id).toBeGreaterThan(0)
    }
    expect(WL_COMMANDERS.filter(c => c.wl?.colour === 'green').map(c => c.name).sort()).toEqual(['Hal Jordan', 'John Stewart'])
    expect(WL_HEROES.filter(h => h.wl.colour === 'green').map(h => h.name).sort()).toEqual(['Hal Jordan', 'John Stewart'])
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
