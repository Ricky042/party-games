// Justice League Dark's screens render every state a game passes through, from every seat, without throwing: the
// lobby (host and guest), the characters dealt, every few moves of random games, the end; and the set's own views.
// Server-side render only (effects don't run): it checks the screens can draw what the engine produces, not their look.
import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import type { DcAnswer, DcPrompt, DcState } from '../types/dc'
import {
  activateDcAbility, answerDc, buildDcPlayer, buildInitialDcState, buyCard, cardOf, dcAbilities, endTurn, playCard, priceOf, setDcOptions, startDc,
} from '../utils/dcLogic'
import { DcGameScreen } from './DcGameScreen'
import { DcEndScreen } from './DcEndScreen'
import { DcLobbyScreen } from './DcLobbyScreen'
import { CharactersView, ScorePileBody, SealToast, SpellSheet, SpreadView, TransformView, ZoneSheet } from '../components/dc/JldViews'
import { CardFace } from '../components/dc/CardFace'
import { LineUpGrid } from '../components/dc/LineUp'
import { DcNight } from '../components/dc/night'
import { faceOf } from '../components/dc/view'
import { JLD_CHARACTERS, JLD_MAIN_DECK, JLD_NEMESES, JLD_TRANSFORMED } from '../data/dcJldCards'

;(globalThis as { window?: unknown }).window ??= { innerWidth: 375, innerHeight: 812 }

function lobby(n: number): DcState {
  const st = buildInitialDcState('NGHT', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat', 'Dev', 'Eve'][i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  return setDcOptions(st, 'jld', 'standard')!
}

const fakeGame = (st: DcState, me: string) => ({
  dcGameState: st, myPlayerId: me, dcAmHost: me === 'p0',
  updateRoomPaths: async () => {}, leaveGame: async () => {}, closeRoom: async () => {},
}) as unknown as Parameters<typeof DcGameScreen>[0]['game']

function lcg(seed: number) {
  let s = seed >>> 0
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
}
function randomAnswer(pr: DcPrompt, r: () => number): DcAnswer {
  if (pr.kind === 'option') return { cards: [], option: pr.options![Math.floor(r() * pr.options!.length)].id }
  const counts = pr.counts ?? Array.from({ length: pr.max - pr.min + 1 }, (_, i) => pr.min + i)
  const n = counts[Math.floor(r() * counts.length)]
  const pool = [...pr.cards]
  const cards: string[] = []
  const key = (c: string) => (pr.distinct === 'name' ? cardOf(c).name : cardOf(c).type)
  while (cards.length < n && pool.length) {
    const c = pool.splice(Math.floor(r() * pool.length), 1)[0]
    if (!pr.distinct || !cards.some(x => key(x) === key(c))) cards.push(c)
  }
  return { cards }
}
const render = (st: DcState, id: string) => renderToString(createElement(DcGameScreen, { game: fakeGame(st, id) }))

describe('Justice League Dark screens', () => {
  it('render the lobby, night, for the host and a guest', () => {
    const st = lobby(5)
    for (const id of ['p0', 'p1']) {
      const html = renderToString(createElement(DcLobbyScreen, { game: fakeGame(st, id) }))
      expect(html).toContain('JUSTICE LEAGUE DARK')
      expect(html).toContain('EXTENDED')
    }
    expect(renderToString(createElement(DcLobbyScreen, { game: fakeGame(st, 'p1') }))).toContain('The host picks the set')
  })

  it('render the characters dealt, before and after keeping one', () => {
    let st = startDc(lobby(3), 5)!
    for (const id of st.seatOrder) expect(render(st, id)).toContain('KEEP ONE')
    st = answerDc(st, 'p0', { cards: [], option: st.players.p0.dealt![0] })!
    expect(render(st, 'p0')).toContain('WAITING FOR 2')
    expect(render(st, 'p1')).toContain('Ann has chosen')
  })

  it('render every few moves of random games from every seat, and the end', () => {
    for (let g = 0; g < 8; g++) {
      const r = lcg(g + 31)
      const n = 2 + (g % 4)
      let st = startDc(lobby(n), g * 104729 + 3)!
      let moves = 0
      while (st.phase === 'playing' && moves++ < 4000) {
        if (moves % 3 === 0) for (const id of st.seatOrder) render(st, id)
        if (moves % 5 === 0 && st.turn) renderToString(createElement(DcGameScreen, { game: fakeGame(st, st.turn.pid), lab: { view: 'rack' } }))
        if (st.pending) {
          const pid = Object.keys(st.pending.prompts).find(id => !st.pending!.answers[id])!
          st = answerDc(st, pid, randomAnswer(st.pending.prompts[pid], r)) ?? st
          continue
        }
        const pid = st.turn!.pid
        const p = st.players[pid]
        let next: DcState | null = null
        const ready = dcAbilities(st, pid).filter(a => a.ready)
        const roll = r()
        if (ready.length && roll < 0.08) next = activateDcAbility(st, pid, ready[0].key)
        else if (p.hand.length && roll < 0.75) next = playCard(st, pid, p.hand[Math.floor(r() * p.hand.length)])
        else {
          const opts = [{ from: 'superVillain' as const }, { from: 'kick' as const }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst }))]
          const ok = opts.filter(b => { const c = priceOf(st, b); return c !== null && c <= st.turn!.power })
          if (ok.length && r() < 0.8) next = buyCard(st, pid, ok[Math.floor(r() * ok.length)])
        }
        st = next ?? endTurn(st, pid) ?? st
      }
      expect(st.phase).toBe('ended')
      for (const id of st.seatOrder) expect(renderToString(createElement(DcEndScreen, { game: fakeGame(st, id) }))).toMatch(/THE FINAL COUNT/)
    }
  }, 300_000)

  it('draw every card, small and in full, and the set\'s own views', () => {
    const ids = [...JLD_MAIN_DECK, ...JLD_TRANSFORMED, ...JLD_NEMESES].map(c => c.id)
    for (const id of ids) {
      for (const variant of ['tile', 'row', 'mini', 'full'] as const) {
        renderToString(createElement(DcNight.Provider, { value: true }, createElement(CardFace, { card: faceOf(id, variant !== 'full'), variant })))
      }
    }
    for (const c of JLD_CHARACTERS) renderToString(createElement(CardFace, { card: faceOf(c.id, false), variant: 'full' }))
    expect(renderToString(createElement(CardFace, { card: { ...faceOf('billyBatsonChosen'), foot: { text: '✦ TRANSFORM READY', tone: 'mystic' } }, variant: 'tile' }))).toContain('TRANSFORM READY')
    expect(renderToString(createElement(TransformView, { kind: 'transform', from: faceOf('billyBatsonChosen', false), to: faceOf('shazamChampionOfMagic', false),
      captions: ['a', 'b'], action: 'INTO YOUR HAND ✓', onDone: () => {} }))).toContain('TRANSFORM!')
    expect(renderToString(createElement(TransformView, { kind: 'revert', from: faceOf('shazamChampionOfMagic', false), to: null, captions: [], action: 'OK', onDone: () => {} }))).toContain('REVERT')
    const night = (el: Parameters<typeof renderToString>[0]) => renderToString(createElement(DcNight.Provider, { value: true }, el)).replace(/<!-- -->/g, '')
    expect(night(createElement(ScorePileBody, { vp: 7, onCard: () => {}, rows: ['hecate', 'ember', 'shazamChampionOfMagic'].map(id => ({ key: id + '#0', card: faceOf(id), how: 'Defeated' })) }))).toContain('7 VP')
    expect(night(createElement(ScorePileBody, { vp: 0, onCard: () => {}, rows: [] }))).toContain('Nothing Sealed yet')
    expect(night(createElement(ZoneSheet, { seats: [], onCard: () => {}, onClose: () => {}, rows: JLD_TRANSFORMED.map(c => ({ key: c.id + '#0', card: faceOf(c.id, false), from: 'x', where: '1 left' })) }))).toContain('TRANSFORMATION ZONE')
    expect(renderToString(createElement(SealToast, { title: 'SEALED · EMBER', line: 'From the Line-Up', onDone: () => {} }))).toContain('EMBER')
    expect(renderToString(createElement(CharactersView, { seats: [], choices: [{ id: 'ragman', name: 'Ragman', text: 'x' }], selected: 'ragman', onSelect: () => {}, onKeep: () => {}, status: '' })).replace(/<!-- -->/g, '')).toContain('KEEP RAGMAN')
  })
  it('draw the rack Line-Up as a grid: a tile a card, dashed places, SEAL strips in Seal mode', () => {
    const night = (el: Parameters<typeof renderToString>[0]) => renderToString(createElement(DcNight.Provider, { value: true }, el)).replace(/<!-- -->/g, '')
    const base = { kick: { count: 12 }, superVillain: null, weaknessCount: 16, mainDeckCount: 90 }
    const slots = [{ kind: 'card' as const, card: { ...faceOf('ember'), surged: true }, affordable: true }, { kind: 'gap' as const }, { kind: 'card' as const, card: faceOf('fuseli') }]
    const html = night(createElement(LineUpGrid, { ...base, slots }))
    expect(html).toContain('Ember')
    expect(html).toContain('SURGED')
    expect(html).toContain('Bought · refills at the end of the turn')
    expect(html).toContain('repeat(2,')
    const sealed = night(createElement(LineUpGrid, { ...base, slots, seal: { eligible: [0], picked: [], onToggle: () => {} } }))
    expect(sealed.match(/>SEAL</g)?.length).toBe(1)
    const spell = night(createElement(SpellSheet, { name: 'Sam', power: 4, onCard: () => {}, onClose: () => {}, played: ['ember#0@0', 'fuseli#0@1'].map(key => ({ key, card: faceOf(key.split('#')[0]) })) }))
    expect(spell).toContain('SAM’S SPELL')
    expect(spell).toContain('2 played · 4 Power left')
    const piles = [{ id: 'hand', label: 'HAND', cards: [], hidden: 5 }, { id: 'discard', label: 'DISCARD', cards: [{ key: 'ember#0', card: faceOf('ember') }], note: 'Others see only this one' },
      { id: 'score', label: 'SCORE', cards: ['hecate#0', 'fuseli#0'].map(key => ({ key, card: faceOf(key.split('#')[0]), note: 'Defeated' })) }, { id: 'inPlay', label: 'IN PLAY', cards: [] }]
    const spread = night(createElement(SpreadView, { title: 'SAM’S CARDS', piles, start: 'score', onCard: () => {}, onClose: () => {} }))
    expect(spread).toContain('SCORE · 1 OF 2')
    expect(spread).toContain('EMPTY')
    expect(spread).toContain('Defeated')
    expect(night(createElement(SpreadView, { title: 'X', piles, start: 'hand', onCard: () => {}, onClose: () => {} }))).toContain('5 CARDS, HIDDEN')
  })
})
