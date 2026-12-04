import { describe, it, expect } from 'vitest'
import {
  hexA, formatClock, chunkCode, spellCode, sanitizeCode, initialsFor, waitingLabel,
  revealFontSize, ovalGeometry, ovalSeatPositions,
} from './utils'
import {
  minSeatArc, seatLabelWidth, seatTokenSize,
} from './utils'
import { GAMES } from './games'
import { cardBackBackground } from './cardBacks'

describe('design utils', () => {
  it('converts hex to rgba', () => {
    expect(hexA('#C3AEFF', 0.5)).toBe('rgba(195,174,255,0.5)')
  })

  it('formats clocks', () => {
    expect(formatClock(252)).toBe('4:12')
    expect(formatClock(8)).toBe('0:08')
    expect(formatClock(-3)).toBe('0:00')
    expect(formatClock(7.2)).toBe('0:08') // rounds up so 0:00 only shows at the deadline
  })

  it('chunks and spells room codes for reading aloud', () => {
    expect(chunkCode('K7QM2X')).toBe('K7Q M2X')
    expect(spellCode('K7QM2X')).toBe('K 7 Q, M 2 X')
  })

  it('sanitizes typed codes: uppercases and rejects 0 O 1 I and symbols', () => {
    expect(sanitizeCode('k7q m2x')).toBe('K7QM2X')
    expect(sanitizeCode('O0I1AB')).toBe('AB')
    expect(sanitizeCode('ABCDEFGH')).toBe('ABCDEF')
  })

  it('uses two-letter initials only when first letters clash', () => {
    expect(initialsFor(['Priya', 'Sam', 'Sophie', 'dela'])).toEqual(['P', 'Sa', 'So', 'D'])
  })

  it('builds the waiting label', () => {
    expect(waitingLabel(['Priya'])).toBe('Waiting for Priya')
    expect(waitingLabel(['Priya', 'Sam'])).toBe('Waiting for Priya and 1 other')
    expect(waitingLabel(['Priya', 'Sam', 'Dela'])).toBe('Waiting for Priya and 2 others')
  })

  it('steps the reveal size down for long words', () => {
    expect(revealFontSize('Imp')).toBe(40)
    expect(revealFontSize('Scarlet Woman')).toBe(40)
    expect(revealFontSize('Undertaker')).toBe(34)
    expect(revealFontSize('Fortuneteller')).toBe(28)
  })
})

describe('seating oval', () => {
  it('puts the viewer at bottom centre and goes clockwise (left first)', () => {
    const g = ovalGeometry(360, 520)
    const p = ovalSeatPositions(4, g)
    expect(p[0].x).toBeCloseTo(g.cx, 3)
    expect(p[0].y).toBeCloseTo(g.cy + g.ry, 3)
    expect(p[1].x).toBeLessThan(g.cx) // next seat clockwise on screen is to the viewer's left
  })

  it('spaces 15 seats at equal arc length on a 360-wide screen', () => {
    const g = ovalGeometry(360, 520, 15)
    const p = ovalSeatPositions(15, g)
    const gaps = p.map((a, i) => { const b = p[(i + 1) % p.length]; return Math.hypot(b.x - a.x, b.y - a.y) })
    const min = Math.min(...gaps), max = Math.max(...gaps)
    expect(max - min).toBeLessThan(4) // chords on equal arcs differ only slightly
    expect(min).toBeGreaterThan(64)   // room for a 64 px name label between centres (still holds: 64.7 with S36, rx 136, ry 176.8)
  })

  // UPDATED: ry 110 → 3. The old 110 floor let the circle spill out of a short container; the final
  // rule is ry = min((zone − S − 34)/2, 1.3·rx), clamped only at 0, so it always fits the free zone.
  it('fits ry to the free zone, with no minimum', () => {
    expect(ovalGeometry(360, 100).ry).toBe(3) // (100 − 16 − 44 − 34) / 2
    expect(ovalGeometry(0, 0).ry).toBe(0)
  })

  it('leaves room below the bottom seat for its name', () => {
    for (const [w, h] of [[375, 420], [360, 700], [375, 812]]) {
      const g = ovalGeometry(w, h, 8)
      expect(g.cy + g.ry + 42).toBeLessThanOrEqual(h)
      expect(g.cy - g.ry - 22).toBeGreaterThanOrEqual(0)
    }
  })

  // UPDATED: ry/rx < 1.1 → ≤ 1.3. The final "near-round" cap is 1.3·rx (cv3-screens-2: 1.2 left
  // 15 players too tight); on a tall screen the cap binds, so the ratio is exactly 1.3 (181.35 / 139.5).
  it('stays near round on a tall screen', () => {
    const g = ovalGeometry(375, 700, 7)
    expect(g.ry / g.rx).toBeLessThanOrEqual(1.3 + 1e-9)
    expect(g.ry / g.rx).toBeCloseTo(1.3)
  })
})

describe('game flavours', () => {
  it('has a card back for every game', () => {
    for (const g of GAMES) expect(cardBackBackground(g.cardBack, g.lamp)).toContain(g.lamp.deep)
  })

  it('keeps hues at least 25° apart', () => {
    // Coming-soon placeholders are left out until they ship.
    // TODO(DC Q1): DC's hue 40 is 20° from Two Rooms (60); both are on More games only. Kept as the handoff proposes.
    // Duel for Middle-earth's 355 is design's own (the user's call, 2026-10-27): 20° from What On Earth and Skull.
    // Tend's 170 (the user's pick) is 20° from Spyfall (150) and Prey/Neuromod (190): no hue is left that is 25° from all.
    // Heat's 28 (hidden while it is built) is 12° from DC (40) and 18° from Skull (10).
    // Last Light's 315 (the plan's pick, a prototype on More games) sits 20° from Clocktower (295) and What On Earth (335).
    // Crucible's 275 (indigo glass, a prototype on More games) sits 20° from Fake Artist (255) and Clocktower (295):
    // the indigo the night apothecary asked for lies between them.
    // Lantern Ages' 105 (a DC mode, a prototype on More games) sits 13° from Harmonies (118) and 20° from Wingspan (85).
    const allowed = (a: string, b: string) => ['dc,twoRooms', 'lotr,whatOnEarth', 'lotr,skull', 'spyfall,tend', 'prey,tend', 'heat,skull', 'dc,heat', 'botc,lastLight', 'lastLight,whatOnEarth', 'crucible,fakeArtist', 'botc,crucible', 'harmonies,wolAges', 'wingspan,wolAges'].includes([a, b].sort().join())
    const live = GAMES.filter(g => !g.comingSoon)
    for (const a of live) for (const b of live) {
      if (a === b || allowed(a.id, b.id)) continue
      const d = Math.abs(a.hue - b.hue) % 360
      expect(Math.min(d, 360 - d)).toBeGreaterThanOrEqual(25)
    }
  })
})

// ── Added with the final circle rules (cv3-screens-2) ───────────────────────────

describe('hexA', () => {
  it('expands 6- and 3-digit hex', () => {
    expect(hexA('#C3AEFF', 0.5)).toBe('rgba(195,174,255,0.5)')
    expect(hexA('#fff', 1)).toBe('rgba(255,255,255,1)')
  })
})

describe('formatClock', () => {
  it('formats m:ss and clamps negatives', () => {
    expect(formatClock(252)).toBe('4:12')
    expect(formatClock(8)).toBe('0:08')
    expect(formatClock(7.2)).toBe('0:08')
    expect(formatClock(-3)).toBe('0:00')
  })
})

describe('room codes', () => {
  it('chunks and spells', () => {
    expect(chunkCode('K7QM2X')).toBe('K7Q M2X')
    expect(chunkCode('K7')).toBe('K7')
    expect(spellCode('K7QM2X')).toBe('K 7 Q, M 2 X')
    expect(spellCode('K7Q')).toBe('K 7 Q')
  })
  it('sanitizes to upper case, drops ambiguous characters, caps length', () => {
    expect(sanitizeCode('k7q m2x')).toBe('K7QM2X')
    expect(sanitizeCode('O0I1')).toBe('')
    expect(sanitizeCode('K7QM2XZZ')).toBe('K7QM2X')
  })
})

describe('initialsFor', () => {
  it('uses one letter, two when first letters clash', () => {
    expect(initialsFor(['Priya', 'Marcus', 'Mia', 'dela'])).toEqual(['P', 'Ma', 'Mi', 'D'])
  })
})

describe('waitingLabel', () => {
  it('names the first and counts the rest', () => {
    expect(waitingLabel([])).toBe('Waiting')
    expect(waitingLabel(['Priya'])).toBe('Waiting for Priya')
    expect(waitingLabel(['Priya', 'Sam'])).toBe('Waiting for Priya and 1 other')
    expect(waitingLabel(['Priya', 'Sam', 'Jo'])).toBe('Waiting for Priya and 2 others')
  })
})

describe('revealFontSize', () => {
  it('steps down for long words', () => {
    expect(revealFontSize('Imp')).toBe(40)
    expect(revealFontSize('Submarine')).toBe(34)
    expect(revealFontSize('Ravenkeeper')).toBe(28)
  })
})

describe('seat sizes', () => {
  it('token 44 up to 12 players, 36 for 13-15', () => {
    expect(seatTokenSize(5)).toBe(44)
    expect(seatTokenSize(12)).toBe(44)
    expect(seatTokenSize(13)).toBe(36)
    expect(seatTokenSize(15)).toBe(36)
  })
  it('label width follows the token', () => {
    expect(seatLabelWidth(44)).toBe(64)
    expect(seatLabelWidth(36)).toBe(56)
  })
  it('minimum arc between seats', () => {
    expect(minSeatArc(44)).toBe(71)
    expect(minSeatArc(36)).toBe(61)
  })
})

// Containers are the free zone between header and tray; the spec's zone is the container inset by 8.
// 375×812 S11: zone 163–598 → container 155–606 (451 tall), cy 370.5 → 215.5 in the container.
// 360×780 S11: zone 136–566 → container 128–574 (446 tall), cy 341 → 213.
// 375×667 S12: zone 116–487 → container 108–495 (387 tall), cy 291.5 → 183.5.
describe('ovalGeometry (final circle rules)', () => {
  it('375×812, 12 players: S44, rx 139.5, ry 178.5 (zone binds)', () => {
    const g = ovalGeometry(375, 451, 12)
    expect(g).toMatchObject({ cx: 187.5, cy: 215.5, rx: 139.5, ry: 178.5, tokenSize: 44, labelWidth: 64, labelGap: 6 })
    expect(g.poolRx).toBeCloseTo(109.5)
    expect(g.poolRy).toBeCloseTo(128.5)
  })
  it('375×812, 15 players: S36, rx 143.5, ry 182.5', () => {
    const g = ovalGeometry(375, 451, 15)
    expect(g).toMatchObject({ cx: 187.5, cy: 215.5, rx: 143.5, ry: 182.5, tokenSize: 36, labelWidth: 56, labelGap: 4 })
  })
  it('360×780: rx 132 / 136, ry capped at 1.3·rx (171.6 / 176.8)', () => {
    const a = ovalGeometry(360, 446, 5)
    expect(a.cy).toBe(213)
    expect(a.rx).toBe(132)
    expect(a.ry).toBeCloseTo(171.6)
    const b = ovalGeometry(360, 446, 15)
    expect(b.rx).toBe(136)
    expect(b.ry).toBeCloseTo(176.8)
  })
  it('375×667: ry 146.5 (S44) / 150.5 (S36)', () => {
    expect(ovalGeometry(375, 387, 8)).toMatchObject({ cy: 183.5, rx: 139.5, ry: 146.5 })
    expect(ovalGeometry(375, 387, 13)).toMatchObject({ cy: 183.5, rx: 143.5, ry: 150.5 })
  })
  it('never taller than 1.3 × wide', () => {
    const g = ovalGeometry(375, 2000, 8)
    expect(g.ry).toBeCloseTo(1.3 * g.rx)
  })
  it('tokenSize option overrides S and the label follows', () => {
    const g = ovalGeometry(375, 451, 8, { tokenSize: 36 })
    expect(g).toMatchObject({ tokenSize: 36, labelWidth: 56, rx: 143.5, ry: 182.5 })
  })
  it('clamps an unmeasured container to zero radii', () => {
    const g = ovalGeometry(0, 0, 8)
    expect(g.rx).toBe(0)
    expect(g.ry).toBe(0)
    expect(g.poolRx).toBe(0)
    expect(g.poolRy).toBe(0)
  })
})

describe('ovalSeatPositions', () => {
  const g = ovalGeometry(375, 451, 12)
  it('returns nothing for no seats', () => {
    expect(ovalSeatPositions(0, g)).toEqual([])
  })
  it('seat 0 at bottom centre, then up the left side (clockwise on screen)', () => {
    const p = ovalSeatPositions(12, g)
    expect(p[0].x).toBeCloseTo(g.cx)
    expect(p[0].y).toBeCloseTo(g.cy + g.ry)
    expect(p[1].x).toBeLessThan(g.cx)
    expect(p[11].x).toBeGreaterThan(g.cx)
    expect(p[6].x).toBeCloseTo(g.cx, 0)
    expect(p[6].y).toBeCloseTo(g.cy - g.ry, 0)
  })
  it('equal arc length between neighbours', () => {
    const p = ovalSeatPositions(12, g)
    const d = p.map((a, i) => Math.hypot(p[(i + 1) % 12].x - a.x, p[(i + 1) % 12].y - a.y))
    expect(Math.max(...d) - Math.min(...d)).toBeLessThan(2)
  })
  it('15 players on 360×780 keep the 61 px minimum arc for 36 px tokens', () => {
    const g15 = ovalGeometry(360, 446, 15)
    const p = ovalSeatPositions(15, g15)
    const d = p.map((a, i) => Math.hypot(p[(i + 1) % 15].x - a.x, p[(i + 1) % 15].y - a.y))
    expect(Math.min(...d)).toBeGreaterThanOrEqual(minSeatArc(g15.tokenSize))
  })
})
