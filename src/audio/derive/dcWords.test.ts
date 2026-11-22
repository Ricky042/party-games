import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { DC_ALL_CUES } from './dcCues'
import { SILENT, SfxGate, cuePriority, wordCue, wordOpts } from './dcWords'

describe('wordCue', () => {
  it('maps the comic words', () => {
    const table: [string, string][] = [
      ['KA-CHING!', 'kaChing'], ['ZAP!', 'zap'], ['WHAM!', 'wham'], ['ZRAKK!', 'zrakk'], ['KLIK!', 'klik'], ['FWUMP!', 'fwump'],
      ['WHOOM!', 'whoom'], ['POW!', 'pow'], ['CLANG!', 'clang'], ['BLOCKED!', 'stamp'], ['BOUGHT!', 'stamp'], ['DEFEATED!', 'stamp'],
      ['RETURNED!', 'stamp'], ['OOF', 'oof'], ['KA-BOOM', 'kaBoom'], ['KA-BOOM!', 'kaBoom'], ['RRRIP!', 'rrrip'], ['UGH', 'ugh'],
      ['BLEGH!', 'blegh'], ['SHUFFLE!', 'shuffle'], ['FROZEN!', 'frozen'], ['THAWED!', 'thawed'], ['OMMMM…', 'ommm'], ['SEALED!', 'seal'],
      ['SURGE!', 'surge'], ['RISE!', 'rise'], ['UNDYING!', 'undying'], ['MADNESS!', 'madness'], ['FALLEN!', 'fallen'],
      ['HAUNT · THE CRYPT', 'haunt'], ['KNOCKED OUT!', 'knockedOut'], ['CALLED!', 'called'], ['REBORN!', 'reborn'], ['RESTORED!', 'restored'],
    ]
    for (const [text, cue] of table) expect(wordCue(text), text).toBe(cue)
  })
  it('strips counts and ×2', () => {
    expect(wordCue('3 SEALED!')).toBe('seal')
    expect(wordCue('MADNESS! ×2')).toBe('madness')
    expect(wordCue('SURGE! SURGE!')).toBe('surge')
  })
  it('Power tags, call chips and draw tags', () => {
    expect(wordCue('+2 POWER')).toBe('powerTag')
    expect(wordCue('+1 CYBORG')).toBe('powerTag')
    expect(wordCue('CALL +1')).toBe('chipPop')
    expect(wordCue('KID FLASH · DRAW 1')).toBe('tagPop')
  })
  it('is silent for YOUR TURN (it plays from the screen) and for tags that have a sound of their own', () => {
    for (const t of ['YOUR TURN!', '+1', '+3', '+2 VP', '+1 CARD', '+3 CARDS', '+1 DISCARD', 'REFILL', 'CYCLED']) expect(wordCue(t), t).toBeNull()
  })
  it('pitch: the second MADNESS is higher, a batch of seals climbs', () => {
    expect(wordOpts('MADNESS! ×2')).toEqual({ pitch: 3 })
    expect(wordOpts('MADNESS!')).toBeUndefined()
    expect(wordOpts('3 SEALED!')).toEqual({ pitch: 4 })
    expect(wordOpts('SEALED!')).toBeUndefined()
  })
  it('every text="..." literal in beats.tsx maps to a cue or is on the SILENT list; every cue it maps to is real', () => {
    const src = readFileSync('src/components/dc/motion/beats.tsx', 'utf8')
    const texts = [...src.matchAll(/text="([^"]+)"/g)].map(m => m[1])
    expect(texts.length).toBeGreaterThan(20)
    for (const t of texts) {
      const cue = wordCue(t)
      if (cue === null) expect(SILENT.has(t.toUpperCase()) || SILENT.has(t.replace(/[!.…]+$/, '').toUpperCase()), `"${t}" neither maps nor is silent`).toBe(true)
      else expect(DC_ALL_CUES, t).toContain(cue)
    }
  })
})

describe('SfxGate', () => {
  const run = (g: SfxGate, name: string) => { let played = false; g.offer(name, undefined, () => { played = true }); return played }
  it('lets a few through and drops past 7 calls in 500 ms, lowest priority first', () => {
    let t = 1000
    const g = new SfxGate(() => t)
    const results = ['wham', 'zap', 'stamp', 'kaChing', 'cardFly', 'cardFly', 'cardLand'].map(n => run(g, n))
    expect(results.every(Boolean)).toBe(true)
    expect(run(g, 'deal')).toBe(false)         // a tick, over the cap
    expect(run(g, 'cardFly')).toBe(false)      // fly is not above the lowest in the window
    expect(run(g, 'pow')).toBe(true)           // a priority 3 gets in
    t += 600
    expect(run(g, 'deal')).toBe(true)          // a fresh window
  })
  it('at most 4 ticks in a window', () => {
    const g = new SfxGate(() => 5000)
    const ticks = Array.from({ length: 7 }, () => run(g, 'deal'))
    expect(ticks.filter(Boolean)).toHaveLength(4)
    expect(run(g, 'zap')).toBe(true)
  })
  it('priorities', () => {
    expect(cuePriority('youWin')).toBe(3)
    expect(cuePriority('villain:joker')).toBe(3)
    expect(cuePriority('kaBoom')).toBe(3)
    expect(cuePriority('zap')).toBe(2)
    expect(cuePriority('cardFly')).toBe(1)
    expect(cuePriority('deal')).toBe(0)
  })
})
