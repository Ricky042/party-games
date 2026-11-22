// The War of Light sample bank: the manifest written by tools/audio/prep.mjs matches the files on disk, stays inside its
// budgets, and every zone and loop is well formed.
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { DC_WOL_BANK } from './dcWol'

const DIR = path.resolve(__dirname, '../../../public/audio/dc/wol')
const CREDITS = path.resolve(__dirname, '../../../public/audio/CREDITS.md')
const zones = Object.entries(DC_WOL_BANK.instruments).flatMap(([id, inst]) => inst.zones.map(z => ({ id, inst, z })))

describe('War of Light sample bank', () => {
  it('has the id and base folder the sampler expects', () => {
    expect(DC_WOL_BANK.id).toBe('dc-wol')
    expect(DC_WOL_BANK.base).toBe('/audio/dc/wol/')
  })

  it('every manifest file exists, and no file in the folder is missing from the manifest', () => {
    const listed = new Set(zones.map(({ z }) => z.file))
    for (const f of listed) expect(fs.existsSync(path.join(DIR, f)), f).toBe(true)
    const onDisk = fs.readdirSync(DIR)
    for (const f of onDisk) expect(listed.has(f), `${f} is on disk but not in the manifest`).toBe(true)
    expect(listed.size).toBe(zones.length) // no file used twice
  })

  it('stays inside the byte and seconds budgets', () => {
    const bytes = zones.reduce((a, { z }) => a + fs.statSync(path.join(DIR, z.file)).size, 0)
    const seconds = zones.reduce((a, { z }) => a + z.seconds, 0)
    const core = zones.filter(({ inst }) => inst.core).reduce((a, { z }) => a + z.seconds, 0)
    expect(bytes).toBeLessThanOrEqual(3_000_000)
    expect(seconds).toBeLessThanOrEqual(200)
    expect(core).toBeLessThanOrEqual(100)
  })

  it('every zone has lo <= hi and a root within 3 semitones of its range', () => {
    for (const { id, z } of zones) {
      expect(z.lo, `${id} ${z.file}`).toBeLessThanOrEqual(z.hi)
      expect(z.root, `${id} ${z.file}`).toBeGreaterThanOrEqual(z.lo - 3)
      expect(z.root, `${id} ${z.file}`).toBeLessThanOrEqual(z.hi + 3)
    }
  })

  it('no note is ever shifted more than 3.5 semitones from its zone root', () => {
    for (const { id, z } of zones) {
      expect(z.lo - z.root, `${id} ${z.file}`).toBeLessThanOrEqual(3.5)
      expect(z.root - z.hi, `${id} ${z.file}`).toBeLessThanOrEqual(3.5)
    }
  })

  it('zones of an instrument cover their range without gaps (round-robin takes may overlap)', () => {
    for (const [id, inst] of Object.entries(DC_WOL_BANK.instruments)) {
      const spans = [...new Map(inst.zones.map(z => [`${z.lo}-${z.hi}`, z])).values()].sort((a, b) => a.lo - b.lo)
      for (let i = 1; i < spans.length; i++) expect(spans[i].lo, `${id} before ${spans[i].file}`).toBeLessThanOrEqual(spans[i - 1].hi + 1)
      // every take of a note range is offered by the same set of round-robin numbers
      const rrs = new Set(inst.zones.map(z => z.rr ?? 1))
      for (const s of spans) {
        const same = inst.zones.filter(z => z.lo === s.lo && z.hi === s.hi)
        expect(new Set(same.map(z => z.rr ?? 1)).size, `${id} ${s.file}`).toBe(same.length)
        expect(same.length, `${id} ${s.file}`).toBeLessThanOrEqual(rrs.size)
      }
    }
  })

  it('sustain loops sit inside the sound: 0 < start < end <= seconds', () => {
    for (const { id, inst, z } of zones) {
      if (inst.kind !== 'sustain' || !z.loop) continue
      expect(z.loop[0], `${id} ${z.file}`).toBeGreaterThan(0)
      expect(z.loop[1], `${id} ${z.file}`).toBeGreaterThan(z.loop[0])
      expect(z.loop[1], `${id} ${z.file}`).toBeLessThanOrEqual(z.seconds)
    }
  })

  it('one-shots carry no loop, and every instrument names a fallback voice', () => {
    for (const [id, inst] of Object.entries(DC_WOL_BANK.instruments)) {
      expect(inst.fallback, id).toBeTruthy()
      if (inst.kind === 'oneshot') for (const z of inst.zones) expect(z.loop, `${id} ${z.file}`).toBeUndefined()
    }
  })

  it('has credits, and CREDITS.md exists and names the sources', () => {
    expect(DC_WOL_BANK.credits.length).toBeGreaterThan(0)
    expect(fs.existsSync(CREDITS)).toBe(true)
    const text = fs.readFileSync(CREDITS, 'utf8')
    expect(text).toMatch(/VSCO/)
    expect(text).toMatch(/VCSL/)
    expect(text).toMatch(/MuseScore_General/)
    expect(text).toMatch(/Permission is hereby granted/)
  })
})
