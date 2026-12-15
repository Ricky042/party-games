// The Champion hints of War of Light and the base set, each from its own set's net (docs/ml.md, "Champion hints",
// decision 484): what the net would do for one seat, and
// its guess at that seat's share of the game. Everything here is worked out from `redactFor`'s copy of the room
// (moment.ts), which holds nothing the seat couldn't know, not even the order of a hidden pile.
import { cardOf, dcAbilities, priceOf, promptOf, wolCommanderInst } from '../../dcLogic'
import type { DcPrompt, DcState } from '../../../types/dc'
import { scoresOf } from '../core'
import { legalMoves } from '../bots/moves'
import type { Move } from '../bots/types'
import { decision, moveOpt, optKey, type Ask, type Decision } from './encode'
import { momentKey, redactFor } from './moment'
import { softmax, type Net } from './net'
import { answerStep, moveItems, pickLimits, publicOf, seatView, uniqItems } from './netBot'
import { asPlayed, habitsFor, heldBack, passiveAnswer, passiveMove } from './rules'

export type HintMove = { kind: 'move'; move: Move } | { kind: 'pick'; card: string } | { kind: 'stop' } | { kind: 'option'; id: string }

/** Where a move is made on screen (components/dc/hintAnchors.ts maps these to the screen's anchors). */
export type HintSpot =
  | { at: 'hand'; inst: string } | { at: 'lineUp'; slot: number } | { at: 'kick' } | { at: 'sv' }
  | { at: 'cmd' } | { at: 'ability'; key: string } | { at: 'pile'; inst: string }
  | { at: 'crypt'; owner: string; inst: string; own: boolean } | { at: 'cycle' } | { at: 'end' }
  | { at: 'pick'; inst: string } | { at: 'defense'; inst: string } | { at: 'option'; id: string }
  | { at: 'stop'; how: 'take' | 'skip' | 'confirm' }

export interface AdviceRow {
  move: HintMove
  label: string
  /** how strongly the net favours it, of all that could be done now (0 to 1) */
  p: number
  /** a turn move: the Power expected to be made this turn if it is played first and the net plays on (search.ts, powerOutlook) */
  power?: number
  /** a turn move: the seat's share of the game where the net would end this turn if it is played first (search.ts,
   *  turnOutlook); the hint shows it against `Advice.win` as the win change (decision 657) */
  win?: number
  /** every place on screen it can be done (two copies of a card are one choice) */
  spots: HintSpot[]
  /** a pick of several: what the net would pick after this one */
  then?: string[]
}

export interface Advice {
  /** the seat's share of the game as the net guesses it, and an even share */
  win: number
  even: number
  /** the seat's VP now, and the Power made so far this turn (spent and still to spend; none when it isn't their turn) */
  vp?: number
  made?: number
  /** the Power expected this turn if the first row is followed (that row's `power`) */
  power?: number
  /** at most three, the one advised first */
  rows: AdviceRow[]
  /** there is only one thing to do */
  forced?: true
  /** the first row is a plain rule's (rules.ts), not the net's own odds */
  ruled?: true
  /** a turn move, thinking about play order (search.ts): still at it, or done and agreeing or not with the first look */
  thought?: 'pending' | 'agrees' | 'switched'
  /** a first look whose Power is still being worked out (the base set's hints, with no play-order search): not kept */
  more?: true
}

export const ROWS = 3

/** Where the seat stands now: its VP, and the Power made so far this turn when it is its turn. */
function standing(st: DcState, pid: string): { vp?: number; made?: number } {
  const vp = scoresOf(st).find(x => x.pid === pid)?.vp
  return { ...(vp !== undefined ? { vp } : {}), ...(st.turn?.pid === pid ? { made: (st.turn.spent ?? 0) + st.turn.power } : {}) }
}

export { momentKey, redactFor }

const nameOf = (inst: string) => { try { return cardOf(inst).name } catch { return inst } }

const PASSIVE_NAMES: Record<string, string> = { 'pv:feed': 'Feed the Beast', 'pv:strike': 'Strike the Anti-Monitor' }

export function moveLabel(st: DcState, pid: string, m: Move): string {
  switch (m.kind) {
    case 'play': return `Play ${nameOf(m.inst)}`
    case 'buy': {
      const b = m.buy
      if (b.from === 'kick') return st.wol ? 'Buy a Victory Point' : 'Buy a Kick'
      if (b.from === 'superVillain') return `Defeat ${nameOf(st.superVillains[0])}`
      if (b.from === 'lineUp') return `Buy ${nameOf(b.inst)}`
      if (b.from === 'reserve') return `Buy ${nameOf(b.inst)} from your Reserve`
      return `Buy ${nameOf(b.inst)} from ${b.owner === pid ? 'your' : `${st.players[b.owner]?.name ?? 'a'}’s`} Crypt`
    }
    case 'ability': {
      const base = m.key.split('|')[0]
      if (PASSIVE_NAMES[base]) return PASSIVE_NAMES[base]
      const source = base.slice(base.indexOf(':') + 1)
      if (base.startsWith('call:')) return `Call ${nameOf(source)}`
      if (base.startsWith('use:')) return `Use ${nameOf(source)}`
      if (base.startsWith('undying:')) return `Undying: play ${nameOf(source)}`
      return dcAbilities(st, pid).find(a => a.key === base)?.label.split(':')[0] ?? 'Use an ability'
    }
    case 'cycle': return 'Cycle the Line-Up'
    case 'end': return 'End turn'
    case 'riddler': return 'Use the Riddler'
    case 'answer': return 'Answer'
  }
}

export function moveSpot(st: DcState, m: Move): HintSpot[] {
  switch (m.kind) {
    case 'play': return [{ at: 'hand', inst: m.inst }]
    case 'buy': {
      const b = m.buy
      if (b.from === 'kick') return [{ at: 'kick' }]
      if (b.from === 'superVillain') return [{ at: 'sv' }]
      if (b.from === 'lineUp') return [{ at: 'lineUp', slot: st.lineUp.indexOf(b.inst) }]
      if (b.from === 'reserve') return []
      return [{ at: 'crypt', owner: b.owner, inst: b.inst, own: b.owner === m.pid }]
    }
    case 'ability': {
      const base = m.key.split('|')[0]
      // a commander in play keeps its place beside you: its ability is used from there too
      if (base.startsWith('call:') || (st.wol && base === `use:${wolCommanderInst(st, m.pid)}`)) return [{ at: 'cmd' }]
      if (base.startsWith('undying:')) return [{ at: 'pile', inst: base.slice('undying:'.length) }]
      return [{ at: 'ability', key: base }]
    }
    case 'cycle': return [{ at: 'cycle' }]
    case 'end': return [{ at: 'end' }]
    default: return []
  }
}

/** The net's odds over a decision's options, and its guess at the seat's share. */
function read(net: Net, st: DcState, d: Decision) {
  const ctx = net.context(d)
  return { p: softmax(net.logits(d, ctx)), win: net.value(ctx, st.seatOrder.length)[0] }
}

/** Advice on `pid`'s turn, or null when they can't act. `thought` is the move the play-order search settled on: it goes
 *  first, keeping the odds the net's first look gave it. A rule's move (rules.ts) goes before either, and a move the
 *  rules hold back is never advised. */
export function adviseTurn(net: Net, st: DcState, pid: string, thought?: Move | null): Advice | null {
  const every = legalMoves(st, pid)
  if (!every.length) return null
  const rule = passiveMove(st, pid, every, habitsFor(st))
  const kept = heldBack(st, pid, every, habitsFor(st))
  const heldRule = !!rule && !kept.includes(rule)
  const legal = heldRule ? [rule, ...kept] : kept
  // only held cards could be played, and the turn can't end yet: nothing to advise
  if (!legal.length) return null
  // the net sees held junk as played, unless a rule is about to play one of those cards
  const shown = heldRule ? st : asPlayed(st, pid)
  const v = seatView(shown, pid)
  const pub = publicOf(shown, pid)
  const items = moveItems(st, pid, legal, v, pub)
  // everything that could be done: the room's moves, and the strike held junk would have blocked
  const only = moveItems(st, pid, [...every, ...kept.filter(m => !every.includes(m))], v, pub).length < 2
  const keyOf = (m: Move) => optKey(moveOpt(m, v, pub, m.kind === 'buy' ? priceOf(st, m.buy) : null))
  const { p, win } = read(net, shown, decision(v, pub, { kind: 'move' }, items.map(x => x.opt)))
  const all = legal.map(m => ({ key: keyOf(m), m }))
  const ranked = items.map((x, i) => ({ x, p: items.length < 2 ? 1 : p[i], key: optKey(x.opt) })).sort((a, b) => b.p - a.p)
  let switched = false
  const lead = rule ?? thought
  if (lead) {
    const at = ranked.findIndex(r => r.key === keyOf(lead))
    if (at > 0) { ranked.unshift(...ranked.splice(at, 1)); switched = true }
  }
  const rows = ranked.slice(0, ROWS).map(r => ({
    move: { kind: 'move' as const, move: r.x.it },
    label: moveLabel(st, pid, r.x.it),
    p: r.p,
    spots: all.filter(a => a.key === r.key).flatMap(a => moveSpot(st, a.m)),
  }))
  return {
    win, even: 1 / st.seatOrder.length, rows, ...standing(st, pid),
    ...(only ? { forced: true as const } : {}),
    ...(rule && !only ? { ruled: true as const } : {}),
    ...(thought && !rule ? { thought: switched ? 'switched' as const : 'agrees' as const } : {}),
  }
}

const verbWord = (pr: DcPrompt) => {
  if (pr.kind === 'defend') return 'Defend with'
  const v = pr.verb?.toLowerCase()
  return v ? v[0].toUpperCase() + v.slice(1) : 'Pick'
}

/** Picking nothing, as the screen's button says it. */
const noneWord = (pr: DcPrompt) => (pr.verb && pr.verb !== 'ON TOP' && pr.verb !== 'RESURRECT' ? `${verbWord(pr)} none` : 'Skip')

/** Where a card of the question is, named only when the question offers both: two Punches there are two choices. */
function whereWord(st: DcState, pid: string, pr: DcPrompt, card: string): string {
  const p = st.players[pid]
  if (!pr.cards.some(c => p.hand.includes(c)) || !pr.cards.some(c => p.discard.includes(c))) return ''
  return p.hand.includes(card) ? ' (hand)' : p.discard.includes(card) ? ' (pile)' : ''
}

/** Advice on the question waiting on `pid`, given the cards they have picked so far; null when none is waiting. */
export function adviseAnswer(net: Net, st: DcState, pid: string, picked: readonly string[]): Advice | null {
  const found = promptOf(st, pid)
  if (!found) return null
  const pr = found.prompt
  const v = seatView(st, pid)
  const pub = publicOf(st, pid)
  // what is picked, as far as it makes an allowed pick
  const had: string[] = []
  for (const c of picked) if (answerStep(pr, had, v, pub).some(i => 'card' in i.it && i.it.card === c)) had.push(c)
  const even = 1 / st.seatOrder.length
  const rule = passiveAnswer(st, pid, pr, habitsFor(st))?.cards?.[0]
  const decide =(from: readonly string[], items: ReturnType<typeof answerStep>) => {
    const u = uniqItems(items)
    const ask: Ask = { kind: 'answer', prompt: pr, picked: [...from] }
    return { u, ...read(net, st, decision(v, pub, ask, u.map(x => x.opt))) }
  }
  // Surveil has no skip button: discarding nothing is its DONE
  const surveil = found.pending.cont.card === '_bn' && found.pending.cont.step === 'surveil'
  const stopHow = (n: number) => (pr.kind === 'defend' ? 'take' as const : n || surveil ? 'confirm' as const : 'skip' as const)
  const cardSpot = (inst: string): HintSpot => ({ at: pr.kind === 'defend' ? 'defense' : 'pick', inst })
  /** The choice open after `from`, or null when nothing more can be added. */
  const choice = (from: readonly string[]): Advice | null => {
    const items = answerStep(pr, from, v, pub)
    if (!items.length) return null
    const { u, p, win } = decide(from, items)
    const ranked = u.map((x, i) => ({ x, p: u.length < 2 ? 1 : p[i] })).sort((a, b) => b.p - a.p)
    // the rule's card goes first, with the others like it
    const likeRule = rule === undefined ? undefined : items.find(i => 'card' in i.it && i.it.card === rule)
    const at = likeRule ? ranked.findIndex(r => optKey(r.x.opt) === optKey(likeRule.opt)) : -1
    if (at > 0) ranked.unshift(...ranked.splice(at, 1))
    const rows: AdviceRow[] = ranked.slice(0, ROWS).map(({ x, p: odds }) => {
      const it = x.it
      if ('option' in it) {
        return { move: { kind: 'option', id: it.option }, label: pr.options?.find(o => o.id === it.option)?.label ?? it.option, p: odds, spots: [{ at: 'option', id: it.option }] }
      }
      if (it.card === null) {
        const how = stopHow(from.length)
        return { move: { kind: 'stop' }, label: how === 'take' ? 'Take it' : how === 'skip' ? noneWord(pr) : 'Done', p: odds, spots: [{ at: 'stop', how }] }
      }
      const key = optKey(x.opt)
      const alike = items.filter(i => optKey(i.opt) === key)
      return {
        move: { kind: 'pick', card: it.card }, label: `${verbWord(pr)} ${nameOf(it.card)}${whereWord(st, pid, pr, it.card)}`, p: odds,
        spots: alike.flatMap(i => ('card' in i.it && i.it.card ? [cardSpot(i.it.card)] : [])),
      }
    })
    // the rest of the line behind the first row: what it would pick next
    const first = rows[0].move
    if (first.kind === 'pick') {
      const line = [...from, first.card]
      const then: string[] = []
      for (;;) {
        const next = answerStep(pr, line, v, pub)
        if (!next.length) break
        const n = decide(line, next)
        let best = 0
        for (let i = 1; i < n.u.length; i++) if (n.p[i] > n.p[best]) best = i
        const it = n.u[best].it
        if (!('card' in it) || it.card === null) break
        line.push(it.card)
        then.push(nameOf(it.card))
      }
      if (then.length) rows[0].then = then
    }
    return { win, even, rows, ...standing(st, pid),...(u.length < 2 ? { forced: true as const } : at >= 0 ? { ruled: true as const } : {}) }
  }

  const full = !answerStep(pr, had, v, pub).length
  // nothing more can be added and it isn't an answer: nothing to say
  if (full && (pr.kind === 'option' || !pickLimits(pr).ok(had.length))) return null
  // how far the picks are ones the net would make itself, whatever order they were tapped in
  const line: string[] = []
  const others = [...had]
  let apart: Advice | null = null
  while (others.length && !apart) {
    const here = choice(line)!
    const top = here.rows[0]
    const i = top.move.kind === 'pick' ? others.findIndex(c => top.spots.some(s => (s.at === 'pick' || s.at === 'defense') && s.inst === c)) : -1
    if (i < 0) apart = here
    else line.push(...others.splice(i, 1))
  }
  if (!full) {
    const now = choice(had)!
    // (a pick that isn't the net's is never sent on by ringing confirm)
    if (!apart || now.rows[0].move.kind !== 'stop') return now
  }
  if (apart) {
    // the choice where they part stays up, ringing the better card. Where the better thing is to stop there, confirm
    // would send the others too: they are rung instead, to be taken back
    const [top, ...rest] = apart.rows
    if (!top.spots.some(s => s.at === 'stop' && s.how === 'confirm')) return apart
    return { ...apart, rows: [{ ...top, spots: others.map(cardSpot) }, ...rest] }
  }
  // full, and all as advised: the last choice stays up, its ring moved on to confirming
  if (line.length) {
    const last = choice(line.slice(0, -1))!
    const [top, ...rest] = last.rows
    return { ...last, rows: [{ move: top.move, label: top.label, p: top.p, spots: [{ at: 'stop', how: 'confirm' }] }, ...rest] }
  }
  const { win } = decide(had, [])
  return { win, even, ...standing(st, pid), forced: true, rows: [{ move: { kind: 'stop' }, label: 'Done', p: 1, spots: [{ at: 'stop', how: 'confirm' }] }] }
}
