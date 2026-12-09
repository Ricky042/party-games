import { afterEach, describe, expect, it, vi } from 'vitest'
import { THEME_IDS } from '../../components/wingspan/labParams'
import type { ThemeId } from '../../components/wingspan/labParams'
import { goalWords } from '../../components/wingspan/text'
import { parsePower, powerSentence } from '../../utils/wingspan/powers'
import { cardPowerText, logLine } from '../../utils/wingspan/wingspanView'
import { cardGroup, cardHeight } from '../../utils/wingspan/cards'
import { registerTheme, words } from '../../utils/wingspan/words'
import type { WingspanLogKind, WingspanState } from '../../types/wingspan'
import { WINGSPAN_BIRDS, WINGSPAN_GOALS } from '../wingspanCards'
import { WINGSPAN_POKEMON } from '../wingspanPokemon'
import { BESTIARY_PACK } from './bestiary'
import { BIRDS_PACK } from './birds'
import { DRAGONS_PACK } from './dragons'
import { FISH_PACK } from './fish'
import { MONSTERS_PACK } from './monsters'
import type { ThemePack } from './types'

const PACKS: Record<ThemeId, ThemePack> = { bestiary: BESTIARY_PACK, monsters: MONSTERS_PACK, birds: BIRDS_PACK, fish: FISH_PACK, dragons: DRAGONS_PACK }
const LEAKS = /\b(Pok[eé]mon|Party|Bag|Tall Grass|Day Care|Catch|caught|Battle|Train|trained|Ability|Move|Moves|XP|Honey|Apricorn|Lure|Berry|Rare Candy)\b/i
const KINDS: WingspanLogKind[] = ['play', 'draw', 'drawFood', 'eggs', 'pass', 'clear', 'power', 'skipPower', 'tuck', 'huntWin', 'huntMiss', 'layEgg', 'discard', 'gain', 'copyGreen', 'final', 'reshuffle', 'end', 'skipTurn']
const stub = { players: { p1: { name: 'Ann' } } } as unknown as WingspanState
const pokemonIds = Object.keys(WINGSPAN_POKEMON).sort()
const POKEMON_WORD_KEYS = (() => { vi.stubGlobal('window', { location: { hash: '#/' } }); const k = Object.keys(words()).sort(); vi.unstubAllGlobals(); return k })()

afterEach(() => { vi.unstubAllGlobals() })

for (const id of THEME_IDS) {
  const pack = PACKS[id]
  describe(`theme pack: ${id}`, () => {
    it('has a roster for exactly the 106 cards', () => {
      expect(Object.keys(pack.roster).sort()).toEqual(pokemonIds)
      expect(pokemonIds).toHaveLength(106)
      for (const e of Object.values(pack.roster)) expect(Object.keys(e).sort()).toEqual(['archetype', 'habitat', 'name'])
    })
    it('has a complete words dictionary for this theme', () => {
      expect(pack.words.theme).toBe(id)
      expect(Object.keys(pack.words).sort()).toEqual(POKEMON_WORD_KEYS)
      expect(Object.keys(pack.words.tabs).sort()).toEqual(['bag', 'party', 'table', 'wilds'])
      expect(pack.words.sizeFmt(50)).toMatch(/50/)
      expect(pack.words.groupGlyph('A')).not.toBe(pack.words.groupGlyph('B'))
    })
    it('leaks no Pokémon word into any power sentence, goal or log line', () => {
      vi.stubGlobal('window', { location: { hash: `#/wingspan-lab?theme=${id}` } })
      registerTheme(id, pack)
      const texts: string[] = []
      for (const s of new Set(WINGSPAN_BIRDS.map(b => b.power))) texts.push(powerSentence(parsePower(s)!))
      for (let g = 0; g < WINGSPAN_GOALS.length; g++) texts.push(goalWords(g))
      const card = WINGSPAN_BIRDS.find(b => b.foodSide.length)!.id
      for (const k of KINDS) for (const n of [undefined, -1, 1, 3]) texts.push(logLine(stub, { p: 'p1', k, c: card, n }))
      expect(texts.length).toBeGreaterThan(100)
      for (const t of texts) expect(t).not.toMatch(LEAKS)
      for (const t of Object.values(pack.words.tabs)) expect(t).not.toMatch(LEAKS)
    })
    it("uses only this theme's own nouns in every power, goal and log line (all 106 cards)", () => {
      vi.stubGlobal('window', { location: { hash: `#/wingspan-lab?theme=${id}` } })
      registerTheme(id, pack)
      const own = pack.words
      const ownSet = new Set<string>()
      for (const x of [own.creature, own.creatures, own.item, own.items, own.xpUnit, `${own.xpUnit}s`, ...own.xpN(1).split(' '), ...own.xpN(2).split(' ')]) ownSet.add(x.toLowerCase())
      const foreign = new Set<string>(['bird', 'birds', 'relic', 'relics', 'item', 'items', 'creature', 'creatures', 'pokémon', 'poke'])
      for (const p of Object.values(PACKS)) for (const x of [p.words.creature, p.words.creatures, p.words.item, p.words.items, ...p.words.xpN(1).split(' '), ...p.words.xpN(2).split(' ')]) foreign.add(x.toLowerCase())
      const strict = [...foreign].filter(n => !ownSet.has(n) && !/^\d+$/.test(n) && n !== 'any').map(n => new RegExp(`\\b${n}\\b`, 'i'))
      strict.push(/Pok[eé]/i, /\bXP\b/)
      const bad: string[] = []
      const check = (what: string, t: string) => { for (const re of strict) if (re.test(t)) bad.push(`${what}: ${re} in "${t}"`) }
      for (const cid of pokemonIds) {
        const t = cardPowerText(cid)
        if (WINGSPAN_BIRDS.find(b => b.id === cid)?.power) expect(t.length, cid).toBeGreaterThan(0)
        check(`power ${cid}`, t)
        for (const k of KINDS) check(`log ${k} ${cid}`, logLine(stub, { p: 'p1', k, c: cid, n: 2 }).split(pack.roster[cid].name).join('_'))
      }
      for (let g = 0; g < WINGSPAN_GOALS.length; g++) check(`goal ${g}`, goalWords(g))
      expect([...new Set(bad)].slice(0, 12)).toEqual([])
    })
    it('keeps the rules numbers with the engine (no size or group in the pack)', () => {
      for (const cardId of pokemonIds) { expect(cardHeight(cardId)).toBe(WINGSPAN_POKEMON[cardId].heightCm); expect(['A', 'B']).toContain(cardGroup(cardId)) }
    })
    // the names rules apply once a pack declares its own names
    it.runIf(pack.filled)('has unique, short, original names', () => {
      const names = Object.values(pack.roster).map(e => e.name)
      expect(new Set(names.map(n => n.toLowerCase())).size).toBe(names.length)
      const pk = new Set(Object.values(WINGSPAN_POKEMON).map(p => p.name.toLowerCase()))
      for (const n of names) { expect(n.length).toBeLessThanOrEqual(18); expect(n.startsWith('creature-')).toBe(false); expect(pk.has(n.toLowerCase())).toBe(false) }
    })
  })
}
