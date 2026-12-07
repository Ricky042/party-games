// The passive draft's words (passiveView.ts): each villain's banner, the moments, the introductions.
import { describe, expect, it } from 'vitest'
import type { DcLogEntry, DcState } from '../../types/dc'
import { answerNext, buildDcPlayer, buildInitialDcState, setDcBaseOptions, startDc, WL_RULES } from '../../utils/dcLogic'
import { wolTantrumPick } from '../../utils/dc/wolPassives'
import { amDamageLine, aoHoardRows, PASSIVE_NAME, passiveBanner, passiveIntro, passiveMoment, passiveMoments } from './passiveView'

const ALL = ['wlSvNekron#0', 'wlSvButcher#0', 'wlSvAtrocitus#0', 'wlSvSuperboyPrime#0', 'wlSvAgentOrange#0', 'wlSvAntiMonitor#0', 'wlSvParallax#0', 'wlSvKrona#0', 'wlSvRelic#0', 'wlSvVolthoom#0']

/** A War of Light game on p0's turn (Ann, Ben, Cat, Dev), `top` face up, empty hands. */
function table(top: string, n = 3, power = 0): DcState {
  const lobby = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    lobby.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat', 'Dev'][i], false, i)
    lobby.seatOrder.push(`p${i}`)
  }
  let st = startDc(setDcBaseOptions(lobby, { wol: true }) as DcState, 11) as DcState
  for (let g = 0; g < 10 && st.pending?.cont.card === '_draft'; g++) st = answerNext(st, pr => ({ cards: [], option: pr.options![0].id })) as DcState
  st.turn!.pid = 'p0'
  st.turn!.power = power
  st.turn!.playedIds = []
  st.turn!.gained = []
  st.superVillains = [top, ...ALL.filter(c => c !== top)]
  st.svFaceUp = true
  for (const id of st.seatOrder) { const p = st.players[id]; p.hand = []; p.discard = []; p.crypt = []; p.locations = [] }
  return st
}
const entry = (st: DcState, e: Omit<DcLogEntry, 'n'>): DcLogEntry => ({ n: st.logCount + 1, ...e } as DcLogEntry)

describe('passiveBanner', () => {
  it('is null with no passive active', () => {
    const st = table('wlSvKrona#0')
    st.svFaceUp = false
    expect(passiveBanner(st, 'p0')).toBeNull()
    expect(passiveBanner({ ...table('wlSvKrona#0'), wol: undefined } as DcState, 'p0')).toBeNull()
  })

  it('names each of the ten, with a line that fits', () => {
    for (const sv of ALL) {
      const b = passiveBanner(table(sv), 'p0')!
      expect(b.passive).toBe(Object.values(PASSIVE_NAME).find(n => n === b.passive))
      expect(b.title.length).toBeGreaterThan(0)
      expect(b.line.length).toBeGreaterThan(0)
      expect(b.line.length).toBeLessThanOrEqual(56)
    }
  })

  it('Krona counts the clock, warns at 11, and says who is locked', () => {
    const st = table('wlSvKrona#0')
    st.wlClock = 7
    expect(passiveBanner(st, 'p0')).toMatchObject({ count: { text: `7/${WL_RULES.kronaClock}`, label: 'CLOCK', warn: false }, line: `7 of 24 played · the 24th stops its player` })
    st.wlClock = WL_RULES.kronaClock - 1
    expect(passiveBanner(st, 'p0')!.count!.warn).toBe(true)
    st.turn!.wlLocked = true
    expect(passiveBanner(st, 'p1')).toMatchObject({ count: { label: 'LOCKED' }, line: 'Ann struck 24: no more cards this turn' })
    expect(passiveBanner(st, 'p0')!.line).toBe('You struck 24: no more cards this turn')
  })

  it('the Anti-Monitor shows his health and what you struck', () => {
    const st = table('wlSvAntiMonitor#0')
    st.wlDamage = { p0: 6, p1: 6 }
    expect(passiveBanner(st, 'p0')).toMatchObject({ count: { text: '21/33' }, line: 'Health 21 / 33 · you’ve struck 6' })
    expect(passiveBanner(st, 'p2')!.line).toBe('Health 21 / 33 · strike him with your Power')
  })

  it('the Anti-Monitor: who has struck him for how much, most first', () => {
    const st = table('wlSvAntiMonitor#0')
    expect(amDamageLine(st, 'p0')).toBe('Damage dealt: no one has struck him yet.')
    st.wlDamage = { p0: 4, p1: 6, p2: 4 }
    expect(amDamageLine(st, 'p0')).toBe('Damage dealt: Ben 6 · You 4 · Cat 4')
    expect(amDamageLine(st, 'p2')).toBe('Damage dealt: Ben 6 · Ann 4 · You 4')
    st.kicked = ['p1']
    expect(amDamageLine(st, 'p0')).toBe('Damage dealt: You 4 · Cat 4')
  })

  it('Agent Orange: the Line-Up of 4, the cards under him, and what beating him wins', () => {
    const st = table('wlSvAgentOrange#0')
    st.wlHoard = ['punch#a', 'punch#b', 'punch#c']
    expect(passiveBanner(st, 'p0')).toMatchObject({ count: { text: '3', label: 'UNDER HIM' }, line: 'Line-Up of 4 · 3 stolen under him · beat him, take 2' })
    st.wlHoard = ['punch#a']
    expect(passiveBanner(st, 'p0')!.line).toBe('Line-Up of 4 · 1 stolen under him · beat him, take 1')
  })

  it('Parallax: banked, or where this turn’s share goes', () => {
    const st = table('wlSvParallax#0', 4)
    st.wlLastPower = { p1: 9, p2: 2, p3: 5 }
    expect(passiveBanner(st, 'p0')).toMatchObject({ count: { text: '1 in 5', label: 'TITHE' }, line: 'Every 5th Power you make goes to Cat' })
    expect(passiveBanner(st, 'p2')!.line).toBe('Every 5th Power Ann makes goes to you')
    st.players.p2.wlBank = 3
    expect(passiveBanner(st, 'p0')!.line).toBe('Cat has 3 Power banked from Parallax')
    expect(passiveBanner(st, 'p2')).toMatchObject({ count: { text: '+3', label: 'BANK' } })
  })
  it('Parallax: the share is a moment of its own', () => {
    const prev = table('wlSvParallax#0')
    const st = structuredClone(prev)
    st.logCount++
    st.log.push({ n: st.logCount, kind: 'keyword', by: 'p0', to: 'p2', note: 'share', power: 2 } as DcLogEntry)
    expect(passiveMoments(prev, st, prev.logCount, 'p2')[0]).toMatchObject({ shout: '+2 POWER TO YOU', line: 'Parallax takes 2 of Ann’s Power. You get it next turn.' })
  })

  it('Relic: the colours gone dark and for whom', () => {
    const st = table('wlSvRelic#0')
    expect(passiveBanner(st, 'p0')!.line).toBe('Each colour played takes 2 off his price')
    st.wlDark = ['red', 'blue']
    expect(passiveBanner(st, 'p0')).toMatchObject({ dots: ['red', 'blue'], line: 'Dark: Red, Blue · keywords off for you' })
    expect(passiveBanner(st, 'p1')!.line).toBe('Dark: Red, Blue · keywords off for Ann')
  })

  it('the Butcher counts the feedings', () => {
    const st = table('wlSvButcher#0')
    expect(passiveBanner(st, 'p0')!.line).toBe('Once a turn: destroy a card in hand for +3 Power')
    st.wlFed = 2
    expect(passiveBanner(st, 'p0')).toMatchObject({ count: { text: '+2' }, line: 'Fed 2× · he costs +2 · once a turn: +3 Power' })
  })

  it('Atrocitus names the player on your left and skips a kicked seat', () => {
    const st = table('wlSvAtrocitus#0')
    st.players.p0.hand = ['weakness#1', 'weakness#2']
    expect(passiveBanner(st, 'p0')).toMatchObject({ count: { text: '2' }, line: 'Play a Weakness: +2 Power, and Ben gets it' })
    st.kicked = ['p1']
    expect(passiveBanner(st, 'p0')!.line).toBe('Play a Weakness: +2 Power, and Cat gets it')
  })

  it('Volthoom: whose commander you use', () => {
    expect(passiveBanner(table('wlSvVolthoom#0', 4), 'p0')!.line).toBe('You use Ben’s commander · Dev uses yours')
    expect(passiveBanner(table('wlSvVolthoom#0', 2), 'p0')!.line).toBe('You and Ben use each other’s commanders')
  })

  it('Superboy-Prime: under 10, over with a card, over with none', () => {
    const st = table('wlSvSuperboyPrime#0', 3, 8)
    expect(passiveBanner(st, 'p0')).toMatchObject({ count: { text: '8/10', warn: false } })
    st.turn!.power = 12
    expect(passiveBanner(st, 'p0')!.line).toBe('Over 10, but nothing gained yet to lose')
    st.turn!.gained = ['wlCarol#50']
    expect(wolTantrumPick(st)).toBe('wlCarol#50')
    expect(passiveBanner(st, 'p0')!.line).toMatch(/^Over 10: .+ is destroyed at your turn’s end$/)
  })

  it('Nekron counts the cards in every Crypt', () => {
    const st = table('wlSvNekron#0')
    expect(passiveBanner(st, 'p0')!.line).toBe('Crypts are empty · any Crypt is for sale')
    st.players.p1.crypt = ['punch#a', 'punch#b']
    expect(passiveBanner(st, 'p0')).toMatchObject({ count: { text: '2', label: 'IN CRYPTS' } })
  })
})

describe('passiveMoment', () => {
  it('turns each passive log note into words, with You for me', () => {
    const st = table('wlSvParallax#0')
    expect(passiveMoment(st, entry(st, { kind: 'keyword', by: 'p1', to: 'p0', note: 'possessed', power: 9 }), 'p0'))
      .toMatchObject({ pv: 'parallax', shout: 'BEN IS POSSESSED!', line: 'Parallax: Ben’s first card this turn sends its Power to you.' })
    expect(passiveMoment(st, entry(st, { kind: 'keyword', by: 'p0', to: 'p2', note: 'possessed', power: 9 }), 'p0')!.shout).toBe('YOU ARE POSSESSED!')
    expect(passiveMoment(st, entry(st, { kind: 'keyword', by: 'p0', note: 'bank', power: 4 }), 'p0')).toMatchObject({ shout: 'YOU ARE PAID 4', big: '+4' })
    const k = table('wlSvKrona#0')
    expect(passiveMoment(k, entry(k, { kind: 'keyword', by: 'p1', note: 'clock' }), 'p0')!.line).toBe('Krona: Ben can play no more cards this turn. The clock starts again.')
    const r = table('wlSvRelic#0')
    expect(passiveMoment(r, entry(r, { kind: 'keyword', by: 'p0', note: 'dark:red,blue' }), 'p0')).toMatchObject({ shout: 'COLOURS GO DARK', dots: ['red', 'blue'] })
  })

  it('ignores what isn’t a passive', () => {
    const st = table('wlSvKrona#0')
    expect(passiveMoment(st, entry(st, { kind: 'keyword', by: 'p0', note: 'devour' }), 'p0')).toBeNull()
    expect(passiveMoment(st, entry(st, { kind: 'destroy', by: 'p0', card: 'punch#1', from: 'hand' }), 'p0')).toBeNull()
    expect(passiveMoment(st, entry(st, { kind: 'pass', by: 'p0', to: 'p1', card: 'weakness#1' }), 'p0')).toBeNull()
  })

  it('Nekron’s crypt buys and Atrocitus’s passes', () => {
    const n = table('wlSvNekron#0')
    expect(passiveMoment(n, entry(n, { kind: 'buy', by: 'p0', card: 'punch#1', from: 'crypt', victim: 'p1' }), 'p0')!.line).toBe('You bought Punch out of Ben’s Crypt. Ben gets 1 VP.')
    const a = table('wlSvAtrocitus#0')
    expect(passiveMoment(a, entry(a, { kind: 'pass', by: 'p0', to: 'p1', card: 'weakness#1' }), 'p0')!.line).toBe('You passed a Weakness to Ben for +2 Power.')
  })
})

describe('passiveMoments', () => {
  it('the Butcher fed and the Anti-Monitor struck, from what changed', () => {
    const prev = table('wlSvButcher#0')
    const st = structuredClone(prev)
    st.wlFed = 1
    st.log.push({ n: st.logCount + 1, kind: 'destroy', by: 'p0', card: 'punch#9', from: 'hand' } as DcLogEntry)
    st.logCount++
    expect(passiveMoments(prev, st, prev.logCount, 'p0').map(m => m.line)).toEqual(['You fed him Punch for +3 Power. He costs +1 now.'])
    const a = table('wlSvAntiMonitor#0')
    a.wlDamage = { p0: 3 }
    const b = structuredClone(a)
    b.wlDamage = { p0: 8 }
    expect(passiveMoments(a, b, a.logCount, 'p1')[0]).toMatchObject({ shout: 'STRIKE! −5', line: 'Ann struck the Anti-Monitor for 5. 25 of 33 health left.' })
    // a fall (damage cleared) or an undo is no strike
    expect(passiveMoments(b, a, a.logCount, 'p1')).toEqual([])
  })

  it('groups the hoard, and nothing at or before sinceN comes up', () => {
    const prev = table('wlSvAgentOrange#0')
    prev.wlHoard = ['punch#a', 'punch#b', 'punch#c']
    const st = structuredClone(prev)
    for (const c of ['punch#a', 'punch#b']) { st.logCount++; st.log.push({ n: st.logCount, kind: 'take', by: 'p1', card: c, note: 'hoard' } as DcLogEntry) }
    const ms = passiveMoments(prev, st, prev.logCount, 'p0')
    expect(ms).toHaveLength(1)
    expect(ms[0]).toMatchObject({ shout: 'BEN TAKES THE HOARD', line: 'Out of Agent Orange’s hoard: Punch and Punch. The rest go back to their owners.' })
    expect(passiveMoments(prev, st, st.logCount, 'p0')).toEqual([])
  })
})

describe('passiveIntro', () => {
  it('has two sentences at most for each, with the rules’ numbers', () => {
    for (const sv of ALL) {
      const i = passiveIntro(sv)!
      expect(i.body.length).toBeGreaterThan(20)
      expect(i.body.split(/\.\s/).length).toBeLessThanOrEqual(2)
    }
    expect(passiveIntro('wlSvKrona#0')!.body).toContain(`${WL_RULES.kronaClock}th`)
    expect(passiveIntro('punch#1')).toBeNull()
  })
})

describe('aoHoardRows (what Agent Orange has stolen, 2026-12-08)', () => {
  it('lists each card under him, whose it was, and its cost; yours says You', () => {
    const st = table('wlSvAgentOrange#0')
    st.wlHoard = ['punch#1', 'vulnerability#2', 'weakness#3']
    st.wlHoardFrom = ['p1', 'p0', 'p2']
    const rows = aoHoardRows(st, 'p0')
    expect(rows.map(r => r.from)).toEqual(['Ben', 'You', 'Cat'])
    expect(rows.map(r => r.me)).toEqual([false, true, false])
    expect(rows[0]).toMatchObject({ name: 'Punch', cost: 0 })
    expect(rows[2].cost).toBeNull()
  })
  it('nothing under him: no rows', () => {
    expect(aoHoardRows(table('wlSvAgentOrange#0'), 'p0')).toEqual([])
  })
})
