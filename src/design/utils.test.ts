import { describe, it, expect } from 'vitest'
import {
  hexA, formatClock, chunkCode, spellCode, sanitizeCode, initialsFor, waitingLabel,
  revealFontSize, ovalGeometry, ovalSeatPositions,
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
    expect(min).toBeGreaterThan(64)   // room for a 64 px name label between centres
  })

  it('keeps ry at least 110', () => {
    expect(ovalGeometry(360, 100).ry).toBe(110)
  })

  it('leaves room below the bottom seat for its name', () => {
    for (const [w, h] of [[375, 420], [360, 700], [375, 812]]) {
      const g = ovalGeometry(w, h, 8)
      expect(g.cy + g.ry + 42).toBeLessThanOrEqual(h)
      expect(g.cy - g.ry - 22).toBeGreaterThanOrEqual(0)
    }
  })

  it('stays close to round on a tall screen', () => {
    const g = ovalGeometry(375, 700, 7)
    expect(g.ry / g.rx).toBeLessThan(1.1)
  })
})

describe('game flavours', () => {
  it('has a card back for every game', () => {
    for (const g of GAMES) expect(cardBackBackground(g.cardBack, g.lamp)).toContain(g.lamp.deep)
  })

  it('keeps hues at least 25° apart', () => {
    for (const a of GAMES) for (const b of GAMES) {
      if (a === b) continue
      const d = Math.abs(a.hue - b.hue) % 360
      expect(Math.min(d, 360 - d)).toBeGreaterThanOrEqual(25)
    }
  })
})
