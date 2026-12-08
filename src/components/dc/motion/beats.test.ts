// Every row of HANDOFF_DC_MOTION.md's event table plans a beat: given where things were and are drawn (two snapshots
// of data-dc anchors, as the views mark them) and the log entries the engine writes, planBatch returns steps that put
// pieces on screen. No DOM: kicks and holds need a root and do nothing here; the ghosts each beat adds are counted.
import { describe, expect, it, vi } from 'vitest'
import { isValidElement } from 'react'
import type { ReactNode } from 'react'
import type { Box, Snapshot } from './anchors'
import type { DcMotionEntry } from './logKinds'
import type { PlanCtx } from './beats'
import { planBatch } from './beats'
import { faceOf } from '../view'
import { DC_ALL_CUES } from '../../../audio/derive/dcCues'

const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h })
/** The hand screen at 375 × 812, roughly as drawn: strip, table band, hand grid, counts. */
function screen(extra: [string, Box][] = []): Snapshot {
  return new Map<string, Box>([
    ['seat:p0', box(12, 52, 80, 36)], ['seat:p1', box(100, 52, 44, 36)], ['seat:p2', box(150, 52, 44, 36)],
    ['burst', box(263, 126, 98, 98)], ['deck', box(240, 260, 50, 16)], ['discard', box(300, 260, 60, 16)],
    ['yourHand', box(12, 660, 120, 44)], ['mainDeck', box(150, 690, 90, 14)], ['kick', box(12, 600, 114, 66)],
    ['superVillain', box(132, 600, 231, 66)], ['takeover', box(0, 0, 375, 812)],
    ...extra,
  ])
}
const handTile = (k: string, i: number): [string, Box] => ['hand:' + k, box(12 + (i % 2) * 179, 300 + Math.floor(i / 2) * 125, 172, 118)]
const row = (i: number): [string, Box] => ['lineUp:' + i, box(12, 160 + i * 70, 351, 64)]

function plan(events: Partial<DcMotionEntry>[], over: Partial<PlanCtx> = {}) {
  const added: ReactNode[] = []
  const c: PlanCtx = {
    root: null, prev: screen(), now: screen(), me: 'p0', seats: ['p0', 'p1', 'p2'],
    face: inst => faceOf(inst), isWeakness: inst => inst.startsWith('weakness'),
    lineUpBefore: ['bane#0', 'kick#9', 'robin#0', 'mera#0', 'lobo#0'], lineUpNow: ['bane#0', 'kick#9', 'robin#0', 'mera#0', 'lobo#0'],
    handBefore: [], handNow: [], turnBefore: 'p0',
    ghosts: { add: n => { added.push(n); return added.length }, remove: () => {} },
    ...over,
  }
  const p = planBatch(events.map((e, i) => ({ n: i + 1, by: 'p0', ...e }) as DcMotionEntry), c)
  for (const s of [...p.steps].sort((a, b) => a.at - b.at)) s.run()
  const pieces = added.map(n => (isValidElement(n) ? (n.type as { name?: string }).name ?? '?' : '?'))
  return { ...p, pieces }
}

describe('DC motion: every event plans a beat', () => {
  it('play (you): the card flies from its tile to the table, +N POWER travels to the count', () => {
    const p = plan([{ kind: 'play', card: 'kick#0', power: 2 }], {
      prev: screen([handTile('kick#0', 0)]), now: screen([['table:kick#0@0', box(12, 120, 70, 104)]]), handBefore: ['kick#0'],
    })
    expect(p.pieces).toEqual(expect.arrayContaining(['FlyingCard', 'TravelTag']))
  })
  it('a hero bonus appears beside the played cards, then travels to the count', () => {
    const p = plan([{ kind: 'play', card: 'kick#0', power: 3, bonus: 1 }], {
      prev: screen([handTile('kick#0', 0)]), now: screen([['table:kick#0@0', box(12, 120, 70, 104)], ['hero', box(300, 56, 60, 30)]]), handBefore: ['kick#0'],
    })
    expect(p.pieces).toEqual(expect.arrayContaining(['TravelTag', 'BonusTag']))
  })
  it('your Location hovers over the table, then flies into its chip as the pill', () => {
    const p = plan([{ kind: 'play', card: 'watchtower#0' }], {
      prev: screen([handTile('watchtower#0', 0), ['table', box(0, 100, 375, 150)]]),
      now: screen([['table', box(0, 144, 375, 150)], ['location:watchtower', box(80, 92, 160, 44)], ['locpill:watchtower', box(80, 99, 160, 34)]]),
    })
    expect(p.pieces.filter(x => x === 'FlyingCard')).toHaveLength(2)
    expect(p.pieces).toContain('BonusTag')
  })
  it('a draw says what made it: a Location chip, or a tag beside the played cards', () => {
    const loc = plan([{ kind: 'draw', count: 1, source: 'watchtower#0' }], { now: screen([handTile('robin#0', 0), ['locpill:watchtower', box(80, 99, 160, 34)]]), handNow: ['robin#0'] })
    expect(loc.pieces).toEqual(expect.arrayContaining(['BonusTag', 'FlyingCard']))
    const card = plan([{ kind: 'draw', count: 1, source: 'kidFlash#0' }], { now: screen([handTile('robin#0', 0), ['table:kidFlash#0@0', box(12, 120, 70, 104)]]), handNow: ['robin#0'] })
    expect(card.pieces).toContain('BonusTag')
  })
  it('a drawn card arrives face down and turns over', () => {
    const p = plan([{ kind: 'draw', count: 1 }], { now: screen([handTile('kidFlash#0', 0)]), handNow: ['kidFlash#0'] })
    expect(p.pieces).toEqual(expect.arrayContaining(['FlyingCard', 'RefillFlip']))
  })
  it('a milled card lifts off your deck and turns over on its way to your pile, not from where the last card was read', () => {
    const p = plan([{ kind: 'discard', card: 'robin#0', from: 'deck' }], { prev: screen([['cover', box(100, 200, 170, 240)]]) })
    expect(p.pieces).toEqual(['MillCard'])
    const theirs = plan([{ kind: 'discard', card: 'robin#0', from: 'deck', by: 'p1' }])
    expect(theirs.pieces).toEqual([])
  })
  it('play (watching): from the player\'s token', () => {
    const p = plan([{ kind: 'play', by: 'p1', card: 'kick#0', power: 2 }], { now: screen([['table:kick#0@0', box(12, 170, 58, 92)]]) })
    expect(p.pieces).toContain('FlyingCard')
  })
  it('play a Location: to its chip', () => {
    const p = plan([{ kind: 'play', card: 'watchtower#0' }], { prev: screen([handTile('watchtower#0', 0)]), now: screen([['location:watchtower', box(80, 92, 140, 44)]]) })
    expect(p.pieces).toContain('FlyingCard')
  })
  it('buy (you): BOUGHT! on the row, into the Bought tray', () => {
    const p = plan([{ kind: 'buy', card: 'robin#0', from: 'lineUp', slot: 2 }], {
      prev: screen([row(2)]), now: screen([row(2), ['bought:0', box(12, 718, 60, 18)]]),
      lineUpNow: ['bane#0', 'kick#9', '', 'mera#0', 'lobo#0'],
    })
    expect(p.pieces).toEqual(expect.arrayContaining(['HeldCard', 'Glint']))
  })
  it('buy (watching): into JUST BOUGHT', () => {
    const p = plan([{ kind: 'buy', by: 'p1', card: 'robin#0', from: 'lineUp', slot: 2 }], {
      prev: screen([row(2)]), now: screen([row(2), ['justBought', box(200, 172, 58, 92)]]), lineUpNow: ['bane#0', 'kick#9', '', 'mera#0', 'lobo#0'],
    })
    expect(p.pieces).toContain('HeldCard')
  })
  it('a Kick bought', () => {
    const p = plan([{ kind: 'buy', card: 'kick#3', from: 'kick' }], { now: screen([['bought:0', box(12, 718, 40, 18)]]) })
    expect(p.pieces).toContain('HeldCard')
  })
  it('gain a Weakness (you): UGH, into the discard', () => {
    expect(plan([{ kind: 'gain', card: 'weakness#0', from: 'weakness' }]).pieces).toEqual(expect.arrayContaining(['FlyingCard', 'HeldCard', 'Sfx']))
  })
  it('gain (watching), and a gain from the Line-Up', () => {
    expect(plan([{ kind: 'gain', by: 'p1', card: 'weakness#1', from: 'weakness' }]).pieces.length).toBeGreaterThan(0)
    expect(plan([{ kind: 'gain', card: 'robin#0', from: 'lineUp', slot: 2 }], { prev: screen([row(2)]) }).pieces).toContain('FlyingCard')
  })
  it('destroy: the card tears', () => {
    const p = plan([{ kind: 'destroy', card: 'punch#0', from: 'hand' }], { prev: screen([handTile('punch#0', 0)]), handBefore: ['punch#0'] })
    expect(p.pieces.length).toBeGreaterThan(0)
  })
  it('discard and topdeck: from the tile', () => {
    expect(plan([{ kind: 'discard', card: 'punch#0' }], { prev: screen([handTile('punch#0', 0)]) }).pieces).toContain('FlyingCard')
    expect(plan([{ kind: 'topdeck', card: 'punch#0', from: 'discard' }], { prev: screen([handTile('punch#0', 0)]) }).pieces).toContain('FlyingCard')
  })
  it('draw: new tiles deal in from the deck', () => {
    const p = plan([{ kind: 'draw', count: 1 }], { now: screen([handTile('kidFlash#0', 0)]), handNow: ['kidFlash#0'] })
    expect(p.steps.length).toBeGreaterThan(0)
  })
  it('shuffle (you)', () => {
    expect(plan([{ kind: 'shuffle' }]).pieces.length).toBeGreaterThan(0)
  })
  it('cleanup: played cards sweep into the discard pile', () => {
    const p = plan([{ kind: 'cleanup' }], { prev: screen([['table:kick#0@0', box(12, 120, 70, 104)]]) })
    expect(p.pieces.length).toBeGreaterThan(0)
  })
  it('refill: the gaps flip in', () => {
    const p = plan([{ kind: 'refill', by: '', slots: [2] }], { now: screen([row(2)]), lineUpBefore: ['bane#0', 'kick#9', '', 'mera#0', 'lobo#0'] })
    expect(p.pieces.length).toBeGreaterThan(0)
  })
  it('turn (yours and theirs): the token pulses', () => {
    expect(plan([{ kind: 'turn' }], { turnBefore: 'p2' }).pieces).toContain('Beacon')
    expect(plan([{ kind: 'turn', by: 'p1' }]).pieces).toContain('Beacon')
  })
  it('attack (watching): POW and a line to each target', () => {
    const p = plan([{ kind: 'attack', by: 'p1', card: 'bane' }, { kind: 'hit', by: 'p2', card: 'bane' }])
    expect(p.pieces.length).toBeGreaterThan(0)
  })
  it('defend and hit (watching)', () => {
    expect(plan([{ kind: 'defend', by: 'p1', card: 'lassoOfTruth#0', to: 'bane' }]).pieces.length).toBeGreaterThan(0)
    expect(plan([{ kind: 'hit', by: 'p1', card: 'bane' }]).pieces.length).toBeGreaterThan(0)
  })
  it('defeat (you and watching)', () => {
    expect(plan([{ kind: 'defeat', card: 'rasAlGhul#0', from: 'superVillain' }], { prev: screen(), now: screen([['bought:0', box(12, 718, 60, 18)]]) }).pieces.length).toBeGreaterThan(0)
    expect(plan([{ kind: 'defeat', by: 'p1', card: 'rasAlGhul#0', from: 'superVillain' }]).pieces.length).toBeGreaterThan(0)
  })
  it('reveal, freeze, thaw', () => {
    // the reveal screen animates itself; the beat only blocks taps while it lands
    expect(plan([{ kind: 'reveal', by: '', card: 'joker#0' }]).lockUntil).toBeGreaterThan(0)
    expect(plan([{ kind: 'freeze', by: '' }]).steps.length).toBeGreaterThan(0)
    expect(plan([{ kind: 'thaw', by: '' }]).pieces).toContain('Sfx')
  })

  it('cards shown: no panel in the motion (the shown screen puts them up, Round A 5), and nothing held for them', () => {
    const p = plan([
      { kind: 'show', by: 'p1', card: 'punch#1', source: 'xRayVision#0' },
      { kind: 'show', by: 'p2', card: 'robin#0', source: 'xRayVision#0' },
      { kind: 'show', by: 'p0', card: 'kick#0', source: 'powerRing#0', note: 'Costs 1 or more: +3 Power' },
    ])
    expect(p.pieces.filter(x => x === 'ShowPanel' || x === 'HandShowPanel')).toHaveLength(0)
  })

  it('every player\'s answer to one attack plays at the same moment', () => {
    const p = plan([{ kind: 'attack', by: 'p0', card: 'bane#0' }, { kind: 'defend', by: 'p1', card: 'superSpeed#0' }, { kind: 'hit', by: 'p2', card: 'bane#0' }])
    const [, d, h] = p.beats
    expect(d.at).toBe(h.at)
  })

  it('Atrocitus: your card flies under your hero, and back onto your deck; another player\'s seat gets a tag', () => {
    const over = { prev: screen([['hero', box(12, 52, 40, 40)], handTile('punch#0', 0)]), now: screen([['hero', box(12, 52, 40, 40)]]) }
    expect(plan([{ kind: 'tuck', by: 'p0', card: 'punch#0' }], over).pieces).toEqual(expect.arrayContaining(['FlyingCard', 'BonusTag']))
    expect(plan([{ kind: 'untuck', by: 'p0', card: 'punch#0' }], over).pieces).toEqual(expect.arrayContaining(['FlyingCard', 'BonusTag']))
    expect(plan([{ kind: 'tuck', by: 'p1', card: 'punch#1' }]).pieces).toContain('FloatTag')
  })
})

describe('DC motion: Justice League Dark (round 3)', () => {
  const night = { night: true }
  const medal = (): [string, Box] => ['scorePile', box(250, 300, 64, 64)]
  it('a Seal from your hand: the lift, the sigil, the glyph\'s flight, the impact', () => {
    const p = plan([{ kind: 'seal', card: 'punchJld#0', from: 'hand' }], { ...night, prev: screen([handTile('punchJld#0', 0), medal()]), now: screen([medal()]) })
    expect(p.pieces).toEqual(expect.arrayContaining(['HeldCard', 'Sigil', 'FlyingCard', 'Motes', 'Sfx', 'FloatTag']))
  })
  it('several Seals in one batch converge, fuse into one seal, and share one impact', () => {
    const cards = ['punchJld#0', 'punchJld#1', 'punchJld#2']
    const p = plan(cards.map(card => ({ kind: 'seal' as const, card, from: 'hand' as const })), { ...night, prev: screen([...cards.map(handTile), medal()]), now: screen([medal()]) })
    expect(p.pieces.filter(x => x === 'FlyingCard')).toHaveLength(3)
    expect(p.pieces.filter(x => x === 'GlyphFlight')).toHaveLength(1)
    expect(p.pieces.filter(x => x === 'Sfx')).toHaveLength(1)
    expect(p.pieces.filter(x => x === 'Motes')).toHaveLength(1)
  })
  it('a Seal off the main deck rises mid-screen and turns face up first', () => {
    const p = plan([{ kind: 'seal', card: 'ember#0', from: 'mainDeck' }], { ...night, prev: screen([medal()]), now: screen([medal()]) })
    expect(p.pieces).toEqual(expect.arrayContaining(['FlyingCard', 'RefillFlip', 'HeldCard', 'Sigil']))
  })
  it('a Surge on the rack: SURGE!, the card from the main deck pile, its flip', () => {
    const six = ['bane#0', 'kick#9', 'robin#0', 'mera#0', 'lobo#0', 'ember#0']
    const p = plan([{ kind: 'surge', card: 'ember#0', slot: 5 }], { ...night, lineUpNow: six, now: screen([0, 1, 2, 3, 4, 5].map(row)) })
    expect(p.pieces).toEqual(expect.arrayContaining(['Sfx', 'FlyingCard', 'RefillFlip']))
    expect(p.pieces.filter(x => x === 'RefillFlip')).toHaveLength(1)
  })
  it('a Surge from your table: a bolt of lightning to TO THE RACK', () => {
    const p = plan([{ kind: 'surge', card: 'ember#0', slot: 5 }], { ...night, now: screen([['toRack', box(130, 720, 230, 52)], ['table', box(0, 150, 375, 320)]]) })
    expect(p.pieces).toEqual(expect.arrayContaining(['Bolt', 'Sfx']))
  })
  it('the hand-over: a comet runs from the last player\'s pill to the next', () => {
    const p = plan([{ kind: 'turn', by: 'p1' }], { ...night, turnBefore: 'p0' })
    expect(p.pieces).toContain('Comet')
  })
  it('a card lands on the circle with a mystic ring, and your own play its SFX', () => {
    const p = plan([{ kind: 'play', card: 'ember#0', power: 2 }], { ...night, prev: screen([handTile('ember#0', 0)]), now: screen([['table:ember#0@0', box(60, 200, 58, 86)]]), handBefore: ['ember#0'] })
    expect(p.pieces).toEqual(expect.arrayContaining(['Ring', 'Sfx']))
  })
  it('someone else\'s Seal, watched, swells to the middle before it goes to their seat', () => {
    const screenWith = screen([['ribbon', box(0, 40, 375, 90)], ['seat:p1', box(100, 5, 80, 30)]])
    const p = plan([{ kind: 'seal', by: 'p1', card: 'ember#0', from: 'hand' }], { ...night, prev: screenWith, now: screenWith })
    expect(p.pieces).toEqual(expect.arrayContaining(['FlyingCard', 'Sigil', 'Sfx']))
  })
  it('a Super-Villain defeated: veil, rays, the shake, KA-BOOM!, into the pill; then its Reward is read', () => {
    const p = plan([{ kind: 'defeat', card: 'hecate#0' }], { ...night, prev: screen([medal()]), now: screen([medal()]) })
    expect(p.pieces).toEqual(expect.arrayContaining(['Veil', 'RaysBurst', 'FlyingCard', 'HeldCard', 'WhiteFlash', 'LineBurst', 'RewardRead']))
  })
  it('your buy on the rack arcs into ← Hand, a Ritual with its sigil', () => {
    const p = plan([{ kind: 'buy', card: 'mysticRitual#3', from: 'kick' }], { ...night, now: screen([['burst', box(300, 100, 90, 90)]]) })
    expect(p.pieces).toEqual(expect.arrayContaining(['HeldCard', 'Coins', 'Sigil', 'Sfx', 'FloatTag']))
  })
  it('a card paid for an ability is drawn into its chip', () => {
    const p = plan([{ kind: 'discard', card: 'punchJld#0', source: 'swampThingJld' }], { ...night, prev: screen([handTile('punchJld#0', 0)]), now: screen([['ability:swampThingJld', box(100, 96, 180, 40)]]) })
    expect(p.pieces).toEqual(expect.arrayContaining(['FlyingCard', 'Motes', 'GlyphFlight']))
  })
  it('the hand-over shows the next player turn banner on another phone', () => {
    const p = plan([{ kind: 'turn', by: 'p2' }], { ...night, turnBefore: 'p1', nameOf: () => 'Priya' })
    expect(p.pieces).toEqual(expect.arrayContaining(['Comet', 'TurnBanner']))
  })
  it('a Weakness returned shatters out of where it sat in your hand (the screen before did not show it)', () => {
    const p = plan([{ kind: 'return', card: 'weaknessJld#0' }], { ...night, handBefore: ['punchJld#0', 'weaknessJld#0', 'ankhPortal#0'], handNow: ['ankhPortal#0'],
      now: screen([handTile('ankhPortal#0', 0), ['toRack', box(130, 720, 230, 52)]]) })
    expect(p.pieces).toEqual(expect.arrayContaining(['HeldCard', 'Shatter', 'Motes', 'Stamp', 'FloatTag']))
  })
})

describe('DC motion: the deal follows the card', () => {
  // The hand closing up under a deal still playing (Play All plays the next card): the back that turns over has to be
  // where the card is now, or the back turns over in one place and the card turns in at another, a flip twice.
  it('a drawn card\'s back turns over where its tile is when it lands, not where it was when the deal was planned', () => {
    const g = globalThis as { window?: unknown }
    const hadWindow = 'window' in g
    if (!hadWindow) g.window = {}
    try {
      const noop = () => {}
      const root = { offsetLeft: 0, offsetTop: 0, offsetParent: null, offsetWidth: 375, offsetHeight: 812, querySelector: (sel: string) => (sel.includes('hand:kidFlash#0') ? tile : null) }
      const tile = { offsetLeft: 12, offsetTop: 550, offsetWidth: 172, offsetHeight: 118, offsetParent: root, parentElement: root,
        style: { visibility: '', setProperty: noop }, classList: { add: noop, remove: noop, [Symbol.iterator]: function* () {} } }
      const added: ReactNode[] = []
      const c: PlanCtx = {
        root: root as unknown as HTMLElement, prev: screen(), now: screen([handTile('kidFlash#0', 2)]), me: 'p0', seats: ['p0', 'p1', 'p2'],
        face: inst => faceOf(inst), isWeakness: () => false, lineUpBefore: [], lineUpNow: [], handBefore: [], handNow: ['kidFlash#0'], turnBefore: 'p0',
        ghosts: { add: n => { added.push(n); return added.length }, remove: () => {} },
      }
      const p = planBatch([{ n: 1, kind: 'draw', by: 'p0', count: 1 } as DcMotionEntry], c)
      // a card played from the hand meanwhile: the tile moves up a row
      tile.offsetLeft = 191; tile.offsetTop = 425
      for (const s of [...p.steps].sort((a, b) => a.at - b.at)) s.run()
      const flip = added.find(n => isValidElement(n) && (n.type as { name?: string }).name === 'RefillFlip')
      expect(isValidElement(flip) && (flip.props as { box: Box }).box).toEqual(box(191, 425, 172, 118))
      const fly = added.find(n => isValidElement(n) && (n.type as { name?: string }).name === 'FlyingCard')
      expect(isValidElement(fly) && (fly.props as { to: Box }).to).toEqual(box(191, 425, 172, 118))
    } finally {
      if (!hadWindow) delete g.window
    }
  })

  // "the draw a card animation is janky it like flips multiple times" (the user, 2026-11-28): the card turns in once,
  // when its back has turned away, or by the fallback if the back never says so, however both of those come
  it('a drawn card turns in once, whether the back reports its turn, the fallback fires, or both', () => {
    const g = globalThis as { window?: unknown }
    const hadWindow = 'window' in g
    if (!hadWindow) g.window = {}
    try {
      const noop = () => {}
      let flips = 0
      const root = { offsetLeft: 0, offsetTop: 0, offsetParent: null, offsetWidth: 375, offsetHeight: 812, querySelector: (sel: string) => (sel.includes('hand:kidFlash#0') ? tile : null) }
      const tile = { offsetLeft: 12, offsetTop: 550, offsetWidth: 172, offsetHeight: 118, offsetParent: root, parentElement: root,
        style: { visibility: '', setProperty: noop },
        classList: { add: (...c: string[]) => { if (c.includes('dc-flip-b')) flips++ }, remove: noop, [Symbol.iterator]: function* () {} } }
      const added: ReactNode[] = []
      const c: PlanCtx = {
        root: root as unknown as HTMLElement, prev: screen(), now: screen([handTile('kidFlash#0', 2)]), me: 'p0', seats: ['p0', 'p1', 'p2'],
        face: inst => faceOf(inst), isWeakness: () => false, lineUpBefore: [], lineUpNow: [], handBefore: [], handNow: ['kidFlash#0'], turnBefore: 'p0',
        ghosts: { add: n => { added.push(n); return added.length }, remove: () => {} },
      }
      const p = planBatch([{ n: 1, kind: 'draw', by: 'p0', count: 1 } as DcMotionEntry], c)
      let flip: ReactNode = null
      for (const s of [...p.steps].sort((a, b) => a.at - b.at)) {
        s.run()
        flip = flip || added.find(n => isValidElement(n) && (n.type as { name?: string }).name === 'RefillFlip') || null
        // the back reports its turn (twice, as a remount might) before the fallback's step comes round
        if (isValidElement(flip) && flips === 0) { const end = (flip.props as { onEnd?: () => void }).onEnd; end?.(); end?.() }
      }
      expect(isValidElement(flip)).toBe(true)
      expect(flips).toBe(1)
    } finally {
      if (!hadWindow) delete g.window
    }
  })

  // "the draw a card animation still flipping multiple times it needs to be the same as base game" (the user,
  // 2026-12-08): War of Light's hand screen moves while a card is dealt (the Champion hint's advice arriving over the
  // bar), and the back turned away where the tile had been while the card turned in at its new place
  it('a dealt card\'s back keeps to its tile when the screen moves under it', () => {
    const g = globalThis as { window?: unknown }
    const hadWindow = 'window' in g
    if (!hadWindow) g.window = {}
    try {
      const noop = () => {}
      const root = { offsetLeft: 0, offsetTop: 0, offsetParent: null, offsetWidth: 375, offsetHeight: 812, querySelector: (sel: string) => (sel.includes('hand:kidFlash#0') ? tile : null) }
      const tile = { offsetLeft: 12, offsetTop: 550, offsetWidth: 172, offsetHeight: 118, offsetParent: root, parentElement: root,
        style: { visibility: '', setProperty: noop }, classList: { add: noop, remove: noop, [Symbol.iterator]: function* () {} } }
      const added: ReactNode[] = []
      const c: PlanCtx = {
        root: root as unknown as HTMLElement, prev: screen(), now: screen([handTile('kidFlash#0', 2)]), me: 'p0', seats: ['p0', 'p1', 'p2'],
        face: inst => faceOf(inst), isWeakness: () => false, lineUpBefore: [], lineUpNow: [], handBefore: [], handNow: ['kidFlash#0'], turnBefore: 'p0',
        ghosts: { add: n => { added.push(n); return added.length }, remove: () => {} },
      }
      const p = planBatch([{ n: 1, kind: 'draw', by: 'p0', count: 1 } as DcMotionEntry], c)
      for (const s of [...p.steps].sort((a, b) => a.at - b.at)) s.run()
      const flip = added.find(n => isValidElement(n) && (n.type as { name?: string }).name === 'RefillFlip')
      expect(isValidElement(flip)).toBe(true)
      const follow = isValidElement(flip) ? (flip.props as { follow?: () => { y: number } | null }).follow : undefined
      expect(typeof follow).toBe('function')
      expect(follow?.()?.y).toBe(550)
      // the hint's strip comes in over the bar: the hand moves up
      tile.offsetTop = 480
      expect(follow?.()?.y).toBe(480)
    } finally {
      if (!hadWindow) delete g.window
    }
  })
})

describe('DC motion: the sounds each beat plays (names from audio/derive/dcCues.ts)', () => {
  const names = (p: { cues: { cue: string }[] }) => p.cues.map(c => c.cue)
  const at = (p: { cues: { at: number; cue: string }[] }, cue: string) => p.cues.find(c => c.cue === cue)?.at
  it('every cue a beat plans is a real cue name', () => {
    const evs: Partial<DcMotionEntry>[] = [
      { kind: 'play', card: 'kick#0', power: 2 }, { kind: 'buy', card: 'robin#0', from: 'lineUp', slot: 2 }, { kind: 'gain', card: 'weakness#0', from: 'weakness' },
      { kind: 'attack', by: 'p1', card: 'bane#0' }, { kind: 'defend', by: 'p1', card: 'lassoOfTruth#0' }, { kind: 'hit', by: 'p2' }, { kind: 'cleanup' },
      { kind: 'turn', by: 'p1' }, { kind: 'shuffle', by: 'p1' }, { kind: 'freeze', by: '' }, { kind: 'thaw', by: '' }, { kind: 'undo', by: 'p1' }, { kind: 'kick', by: 'p2' },
      { kind: 'reveal', by: '', card: 'joker#0' }, { kind: 'tuck', by: 'p1', card: 'punch#1' },
    ]
    for (const e of evs) for (const c of plan([e], { now: screen([['table:kick#0@0', box(12, 120, 70, 104)], ['seat:p1', box(100, 52, 44, 36)]]) }).cues) {
      expect(DC_ALL_CUES.includes(c.cue) || c.cue.startsWith('villain:'), c.cue).toBe(true)
    }
  })
  it('play (you): fly at the start, the landing sound, powerTag out and powerLand (pitch = Power) in', () => {
    const p = plan([{ kind: 'play', card: 'kick#0', power: 2 }], { prev: screen([handTile('kick#0', 0)]), now: screen([['table:kick#0@0', box(12, 120, 70, 104)]]), handBefore: ['kick#0'] })
    expect(names(p)).toEqual(expect.arrayContaining(['cardFly', 'powerTag', 'powerLand']))
    expect(p.cues[0].cue).toBe('cardFly')
    expect(p.cues.find(c => c.cue === 'powerLand')?.pitch).toBe(2)
    expect(at(p, 'powerLand')!).toBeGreaterThan(at(p, 'powerTag')!)
    expect(names(p).some(n => ['zap', 'wham', 'zrakk', 'klik', 'fwump', 'cardLand'].includes(n))).toBe(true)
  })
  it('a big Power is capped at 8 semitones', () => {
    const p = plan([{ kind: 'play', card: 'kick#0', power: 12 }], { prev: screen([handTile('kick#0', 0)]), now: screen([['table:kick#0@0', box(12, 120, 70, 104)]]) })
    expect(p.cues.find(c => c.cue === 'powerLand')?.pitch).toBe(8)
  })
  it('Play All: only the rounds first card flies with a sound', () => {
    const over = { prev: screen([handTile('kick#0', 0)]), now: screen([['table:kick#0@0', box(12, 120, 70, 104)]]) }
    expect(names(plan([{ kind: 'play', card: 'kick#0', power: 1 }], { ...over, quick: true }))).not.toContain('cardFly')
    expect(names(plan([{ kind: 'play', card: 'kick#0', power: 1 }], { ...over, quick: true, firstQuick: true }))).toContain('cardFly')
  })
  it('your Location: it flies, then its own sound at the hover', () => {
    const p = plan([{ kind: 'play', card: 'watchtower#0' }], {
      prev: screen([handTile('watchtower#0', 0), ['table', box(0, 100, 375, 150)]]),
      now: screen([['table', box(0, 144, 375, 150)], ['location:watchtower', box(80, 92, 160, 44)], ['locpill:watchtower', box(80, 99, 160, 34)]]),
    })
    expect(names(p)).toEqual(['cardFly', 'location'])
  })
  it('buy: the stamp and the register; a Weakness gained says UGH', () => {
    const b = plan([{ kind: 'buy', card: 'robin#0', from: 'lineUp', slot: 2 }], { prev: screen([row(2)]), now: screen([row(2), ['bought:0', box(12, 718, 60, 18)]]), lineUpNow: ['bane#0', 'kick#9', '', 'mera#0', 'lobo#0'] })
    expect(names(b)).toEqual(expect.arrayContaining(['stamp', 'kaChing']))
    expect(names(plan([{ kind: 'gain', card: 'weakness#0', from: 'weakness' }]))).toContain('ugh')
  })
  it('Night: your own play says its word once, a Seal batch is one SEALED! that climbs', () => {
    const night = { night: true }
    const p = plan([{ kind: 'play', card: 'ember#0', power: 2 }], { ...night, prev: screen([handTile('ember#0', 0)]), now: screen([['table:ember#0@0', box(60, 200, 58, 86)]]) })
    expect(names(p).filter(n => ['zap', 'wham', 'zrakk', 'klik', 'fwump'].includes(n)).length).toBeLessThanOrEqual(1)
    const cards = ['punchJld#0', 'punchJld#1', 'punchJld#2']
    const s = plan(cards.map(card => ({ kind: 'seal' as const, card, from: 'hand' as const })), { ...night, prev: screen([...cards.map(handTile), ['scorePile', box(250, 300, 64, 64)]]), now: screen([['scorePile', box(250, 300, 64, 64)]]) })
    expect(s.cues.filter(c => c.cue === 'seal')).toEqual([expect.objectContaining({ pitch: 4 })])
  })
  it('deal: one sound per card, rising by position and never by which card it is', () => {
    const p = plan([{ kind: 'draw', count: 2 }], { now: screen([handTile('kidFlash#0', 0), handTile('robin#0', 1)]), handNow: ['kidFlash#0', 'robin#0'] })
    expect(p.cues.filter(c => c.cue === 'deal').map(c => c.pitch)).toEqual([0, 2])
    const q = plan([{ kind: 'draw', count: 2 }], { now: screen([handTile('punch#0', 0), handTile('mera#0', 1)]), handNow: ['punch#0', 'mera#0'] })
    expect(q.cues.filter(c => c.cue === 'deal').map(c => c.pitch)).toEqual([0, 2])
  })
  it('a draw tag pops; the end of a turn sweeps and refills in pitch order; the hand closes up; discard and topdeck', () => {
    expect(names(plan([{ kind: 'draw', count: 1, source: 'kidFlash#0' }], { now: screen([handTile('robin#0', 0), ['table:kidFlash#0@0', box(12, 120, 70, 104)]]), handNow: ['robin#0'] }))).toContain('tagPop')
    expect(names(plan([{ kind: 'cleanup' }], { prev: screen([['table:kick#0@0', box(12, 120, 70, 104)]]) }))).toContain('sweep')
    expect(plan([{ kind: 'refill', by: '', slots: [1, 2] }], { now: screen([row(1), row(2)]), lineUpBefore: ['bane#0', '', '', 'mera#0', 'lobo#0'] }).cues.filter(c => c.cue === 'refill').map(c => c.pitch)).toEqual([0, 2])
    const moved = plan([{ kind: 'discard', card: 'punch#0' }], { prev: screen([handTile('punch#0', 0), handTile('mera#0', 1)]), now: screen([handTile('mera#0', 0)]), handBefore: ['punch#0', 'mera#0'], handNow: ['mera#0'] })
    expect(names(moved)).toEqual(expect.arrayContaining(['discard', 'reflow']))
    expect(names(plan([{ kind: 'topdeck', card: 'punch#0', from: 'discard' }], { prev: screen([handTile('punch#0', 0)]) }))).toContain('topdeck')
  })
  it('turn: turnPass only when it is someone elses', () => {
    expect(names(plan([{ kind: 'turn', by: 'p1' }]))).toContain('turnPass')
    expect(names(plan([{ kind: 'turn', by: 'p0' }]))).not.toContain('turnPass')
  })
  it('attacks: POW on the card, OOF for the others hits and hitYou for yours, a BLOCKED stamp and CLANG', () => {
    expect(names(plan([{ kind: 'attack', by: 'p1', card: 'bane#0' }], { now: (() => { const s = screen([['table:bane#0@0', box(12, 120, 70, 104)]]); s.delete('takeover'); return s })() }))).toContain('pow')
    expect(names(plan([{ kind: 'hit', by: 'p1' }]))).toContain('oof')
    expect(names(plan([{ kind: 'hit', by: 'p0' }]))).toEqual(['hitYou'])
    expect(names(plan([{ kind: 'defend', by: 'p1', card: 'lassoOfTruth#0' }]))).toEqual(expect.arrayContaining(['stamp', 'clang']))
  })
  it('reveal: the villains own theme at the start, boom at the slam; kaBoom on a defeat', () => {
    const p = plan([{ kind: 'reveal', by: '', card: 'joker#0' }])
    expect(p.cues[0]).toMatchObject({ cue: 'villain:joker', at: 0 })
    expect(at(p, 'boom')!).toBeGreaterThan(0)
    expect(names(plan([{ kind: 'defeat', by: 'p1', card: 'rasAlGhul#0' }]))).toContain('kaBoom')
  })
  it('War of Light Super-Villains: the arrival score has its own slam, and the defeat score replaces KA-BOOM and the stamp', () => {
    expect(names(plan([{ kind: 'reveal', by: '', card: 'wlSvKrona#0' }]))).toEqual(['villain:wlSvKrona'])
    const d = plan([{ kind: 'defeat', by: 'p1', card: 'wlSvKrona#0' }])
    expect(d.cues[0]).toMatchObject({ cue: 'defeat:wlSvKrona', at: 0 })
    expect(names(d).filter(n => n === 'kaBoom' || n === 'stamp')).toEqual([])
  })
  it('a commander called: its own call, not the corps ring or the comic word, on every phone', () => {
    vi.stubGlobal('window', { innerWidth: 390, innerHeight: 844 })
    for (const by of ['p0', 'p1']) {
      const p = plan([{ kind: 'play', by, card: 'wlcSinestro#0' }])
      expect(p.cues[0]).toMatchObject({ cue: 'commander:wlcSinestro', at: 0 })
      expect(names(p).filter(n => n.startsWith('ring:') || n === 'called')).toEqual([])
    }
    vi.unstubAllGlobals()
  })
  it('freeze flips every disc; thaw; shuffle; tuck/untuck; undo (others only) and kick', () => {
    const discs: [string, Box][] = [['disc:p0', box(12, 52, 30, 30)], ['disc:p1', box(100, 52, 30, 30)]]
    const f = plan([{ kind: 'freeze', by: '' }], { now: screen(discs) })
    expect(names(f)).toEqual(expect.arrayContaining(['frozen', 'discFlip']))
    expect(f.cues.filter(c => c.cue === 'discFlip')).toHaveLength(2)
    expect(names(plan([{ kind: 'thaw', by: '' }]))).toContain('thawed')
    expect(names(plan([{ kind: 'shuffle', by: 'p1' }]))).toContain('shuffle')
    expect(names(plan([{ kind: 'tuck', by: 'p1', card: 'punch#1' }]))).toContain('tuck')
    expect(names(plan([{ kind: 'untuck', by: 'p1', card: 'punch#1' }]))).toContain('untuck')
    expect(names(plan([{ kind: 'undo', by: 'p1' }]))).toEqual(['undoSeen'])
    expect(names(plan([{ kind: 'undo', by: 'p0' }]))).toEqual([])
    expect(names(plan([{ kind: 'kick', by: 'p2' }]))).toEqual(['kicked'])
  })
  it('cards shown play one cardShown for a run of them', () => {
    const p = plan([{ kind: 'show', by: 'p1', card: 'punch#1', source: 'x#0' }, { kind: 'show', by: 'p2', card: 'robin#0', source: 'x#0' }])
    expect(names(p)).toEqual(['cardShown'])
  })
  it('every sound is a step marked sfx (a skip drops it) and runs through the ctx sfx', () => {
    const played: string[] = []
    const p = plan([{ kind: 'turn', by: 'p1' }, { kind: 'shuffle', by: 'p1' }], { sfx: n => { played.push(n) } })
    expect(p.steps.filter(s => s.sfx)).toHaveLength(p.cues.length)
    expect(played.sort()).toEqual(p.cues.map(c => c.cue).sort())
  })
})
