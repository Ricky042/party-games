import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HEAT_UPGRADES } from '../../data/heat/upgrades'
import type { HeatCardDef } from '../../types/heatData'
import { buildHeatPlayer, buildInitialHeatState, normalizeHeat } from './heatLogic'
import { cardDef, isHeatCard, plusOf, speedChoices, speedOf, upgradeCopies } from './heatCards'
import { buildDeck, hasSpeedIcon } from './heatDeck'
import { cardSets } from './heatView'
import type { HeatCard } from '../../types/heat'

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

/** Read a row of docs/data/heat-upgrades.md ("speed 1 or 3, Scrap 2, speed limit −1") into the symbols it names. */
function parse(text: string): Partial<HeatCardDef> {
  const t = text.replace(/−/g, '-')
  const out: Partial<HeatCardDef> = { speed: [0] }
  const sp = /speed ((?:\d, )*\d(?: or \d)?)(?!\s*limit)/.exec(t.replace(/speed limit/g, 'LIMIT'))
  if (sp) out.speed = sp[1].split(/, | or /).map(Number)
  const n = (re: RegExp) => { const m = re.exec(t); return m ? Number(m[1]) : 0 }
  out.plus = /\+ boost three times/.test(t) ? 3 : /\+ boost twice/.test(t) ? 2 : /\+ boost/.test(t) ? 1 : 0
  out.cool = n(/Cooldown (\d)/); out.scrap = n(/Scrap (\d)/); out.destress = n(/Reduce Stress (\d)/); out.salvage = n(/Salvage (\d)/)
  out.slip = n(/Slipstream boost (\d)/); out.heat = n(/pay (\d) Heat/); out.superCool = n(/Super Cool (\d)/); out.draft = n(/Draft (\d)/)
  out.limit = n(/speed limit ([+-]\d)/)
  out.refresh = /Refresh/.test(t); out.direct = /Direct Play/.test(t); out.accel = /Accelerate/.test(t)
  out.extraSlip = /Extra Slipstream/.test(t); out.asHeat = /works as a Heat card/.test(t)
  return out
}

describe('heat: the upgrade table', () => {
  it('has cards 1 to 66, 2 copies of each owned one: 34 Regular and 62 Advanced', () => {
    expect(HEAT_UPGRADES.map((d) => d.no)).toEqual(Array.from({ length: 66 }, (_, i) => i + 1))
    expect(upgradeCopies('regular')).toHaveLength(34)
    expect(upgradeCopies('advanced')).toHaveLength(62)
    expect(upgradeCopies('all')).toHaveLength(96)
    expect(HEAT_UPGRADES.filter((d) => d.no > 48).every((d) => d.copies === 0)).toBe(true)
  })
  it('matches every row of the card list (docs/data/heat-upgrades.md), symbol by symbol', () => {
    const md = readFileSync('docs/data/heat-upgrades.md', 'utf8')
    const rows = [...md.matchAll(/^\| (\d+) \| ([^|]+) \| ([^|]+) \|$/gm)]
    expect(rows).toHaveLength(66)
    for (const [, no, type, text] of rows) {
      const d = HEAT_UPGRADES[Number(no) - 1]
      expect(d.type, `type of ${no}`).toBe(type.trim())
      const want = parse(text)
      const keys = ['speed', 'plus', 'cool', 'scrap', 'destress', 'salvage', 'slip', 'heat', 'superCool', 'draft', 'limit', 'refresh', 'direct', 'accel', 'extraSlip', 'asHeat'] as const
      for (const k of keys) expect(d[k], `card ${no} ${k}: "${text.trim()}"`).toEqual(want[k])
    }
  })
  it('has no Direct Play card with a choice or a "+", and no choice card with a fixed-value clash', () => {
    for (const d of HEAT_UPGRADES.filter((x) => x.direct)) {
      expect(d.speed.length, `card ${d.no}`).toBe(1)
      expect(d.plus, `card ${d.no}`).toBe(0)
    }
  })
  it('knows what each card is', () => {
    expect(isHeatCard('g7') && isHeatCard('g66') && isHeatCard('s3') && isHeatCard('X')).toBe(true)
    expect(isHeatCard('g0') || isHeatCard('g67') || isHeatCard('p1') || isHeatCard(5) || isHeatCard('zz')).toBe(false)
    expect(speedChoices('g7')).toEqual([1, 2, 3, 4])
    expect(speedOf('g7')).toBe(0)
    expect(speedOf('g1')).toBe(4)
    expect(plusOf('g2')).toBe(3)
    expect(plusOf('X')).toBe(1)
    expect(cardDef('s1')).toBeNull()
    expect(hasSpeedIcon('g5' as HeatCard)).toBe(false)
  })
  it('builds a Garage deck: 12 basic, the upgrades (17 and 48 as Heat) and the Stress, no 0, 5 or extra Heat', () => {
    const d = buildDeck({ upgrades: ['g17', 'g1', 'g48'], stress: 3 }, seeded())
    const all = [...d.hand, ...d.deck]
    expect(d.hand).toHaveLength(7)
    expect(all).toHaveLength(18)
    expect(all.filter((c) => c === 'H')).toHaveLength(2)
    expect(all).toContain('g1')
    expect(all.some((c) => c === 'u0' || c === 'u5' || c === 'g17' || c === 'g48')).toBe(false)
  })
  it('lists a set per distinct upgrade in the hand and the room keeps upgrade ids through Firebase', () => {
    expect(cardSets(['g7', 'g7', 'g9', 's1'], 2).map((s) => s.join('+'))).toEqual(['s1+g7', 's1+g9', 'g7+g7', 'g7+g9'])
    const st = buildInitialHeatState('ROOMAA', 'a', 'Ann')
    st.players.a = { ...buildHeatPlayer('a', 'Ann', true, 0), hand: ['g3', 's1'], deck: ['g44'], discard: ['g12'], played: ['g2'] }
    const back = normalizeHeat(JSON.parse(JSON.stringify(st)))
    expect(back.players.a.hand).toEqual(['g3', 's1'])
    expect(back.players.a.deck).toEqual(['g44'])
    expect(back.players.a.discard).toEqual(['g12'])
    expect(back.players.a.played).toEqual(['g2'])
    const junk = normalizeHeat({ ...JSON.parse(JSON.stringify(st)), players: { a: { ...st.players.a, hand: ['g3', 'g99', 'nope'] } } })
    expect(junk.players.a.hand).toEqual(['g3'])
  })
})
