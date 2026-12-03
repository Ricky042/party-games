// The moves a Clocktower tutorial asks of you (the role card, the night's choice, the nomination, the vote, the new
// day), as steps: each aims only at what can be tapped now (decision 547) and has the `play` the replayer uses, which
// is what the screen's own button writes. Shared by Trouble Brewing, Bad Moon Rising and Prey.
import type { GameState } from '../types/game'
import { addNomination, castVote, endDay, endNight, installNeuromodTier, startNight } from '../utils/gameLogic'
import { applyBotc, withSeed } from '../screens/botcLabScenarios'
import { onClock } from './clock'
import { ME } from './botcCore'
import type { Aim, TutorialStep } from './types'

type Step = TutorialStep<GameState>

const seat = (id: string) => `[data-botc="seat:${id}"] button:not([disabled])`
const pressed = (id: string) => `[data-botc="seat:${id}"] button[aria-pressed="true"]`
const tut = (k: string) => `[data-tut="${k}"]:not([disabled])`

/** an engine move for you, on the thawed table, under a seed (the engine's shuffles) */
export function mine(seed: number, f: (gs: GameState) => Partial<GameState> | null): (st: GameState) => GameState | null {
  return st => onClock(st, gs => {
    const u = withSeed(seed, () => f(gs))
    return u ? applyBotc(gs, u) : null
  })
}

export const nomOf = (st: GameState, from: string, to: string) => Object.values(st.nominations ?? {}).find(n => n.nominatorId === from && n.nominatedId === to)

/** the role card: hold it, then I've seen my role */
export function seeRole(id: string, title: string, text: string): Step {
  return {
    id, title, text, go: 'move', hint: 'Hold the card, then tap I’ve seen my role.',
    aim: () => [{ sel: [tut('role-ok')] }, { sel: ['[data-botc="reveal-card"]'], hint: 'Press and hold the card.' }],
    accept: (p, n) => !p.players[ME].roleRevealed && n.players[ME].roleRevealed,
    done: st => st.players[ME].roleRevealed,
    play: mine(1, gs => ({ players: { [ME]: { ...gs.players[ME], roleRevealed: true } } } as Partial<GameState>)),
  }
}

/** the host starts the first night */
export function beginNight(seed: number, id: string, title: string, text: string): Step {
  return {
    id, title, text, go: 'move', hint: 'Tap Start first night.',
    aim: () => [{ sel: [tut('begin-night')] }],
    accept: (p, n) => p.phase === 'roleReveal' && n.phase === 'firstNight',
    done: st => st.phase === 'firstNight',
    play: mine(seed, gs => startNight(gs)),
  }
}

/** your night choice: tap the player (or two), then send it */
export function nightPick(id: string, title: string, text: string, picks: string[], seed: number): Step {
  const aims = (): Aim[] => {
    const out: Aim[] = [{ sel: [tut('submit-choice')] }]
    if (picks.length === 2) out.push({ sel: [`body:has(${pressed(picks[0])}) ${seat(picks[1])}`] })
    out.push({ sel: [seat(picks[0])] })
    return out
  }
  return {
    id, title, text, go: 'move', hint: picks.length === 2 ? 'Tap the two lit players, then Send.' : 'Tap the lit player, then Send.',
    aim: aims,
    accept: (p, n) => !p.nightChoices?.[ME] && !!n.nightChoices?.[ME] && n.nightChoices[ME].t1 === picks[0] && (picks.length < 2 || n.nightChoices[ME].t2 === picks[1]),
    done: st => !!st.nightChoices?.[ME],
    play: mine(seed, () => ({ nightChoices: { [ME]: { t1: picks[0], t2: picks[1] ?? null, t3: null } } } as unknown as Partial<GameState>)),
  }
}

/** the host starts the day from the dawn screen */
export function startDay(seed: number, id: string, title: string, text: string): Step {
  return {
    id, title, text, go: 'move', hint: 'Tap Start the day.',
    aim: () => [{ sel: [tut('start-day')] }],
    accept: (p, n) => p.nightResolved === true && n.phase === 'day',
    done: st => st.phase === 'day',
    play: mine(seed, gs => endNight(gs)),
  }
}

/** your nomination: tap the player, then Nominate */
export function nominate(id: string, title: string, text: string, to: string, seed: number): Step {
  return {
    id, title, text, go: 'move', hint: 'Tap the lit player, then Nominate.',
    aim: () => [{ sel: [tut('nominate')] }, { sel: [seat(to)] }],
    accept: (p, n) => !nomOf(p, ME, to) && !!nomOf(n, ME, to),
    done: st => !!nomOf(st, ME, to),
    play: mine(seed, gs => addNomination(gs, ME, to)),
  }
}

/** your vote on the open nomination (the screen offers Vote yes; not voting is the other choice) */
export function voteYes(id: string, title: string, text: string, seed: number): Step {
  const open = (st: GameState) => Object.values(st.nominations ?? {}).find(n => !n.complete)
  return {
    id, title, text, go: 'move', hint: 'Tap Vote yes.',
    aim: () => [{ sel: [tut('vote-yes')] }],
    accept: (p, n) => !!open(p) && !open(p)!.votes.includes(ME) && !!open(n)?.votes.includes(ME),
    done: st => !!open(st)?.votes.includes(ME),
    play: mine(seed, gs => { const o = open(gs); return o ? castVote(gs, o.id, ME, true) : null }),
  }
}

/** the host ends the day (executing whoever is on the block) */
export function endTheDay(seed: number, id: string, title: string, text: string): Step {
  return {
    id, title, text, go: 'move', hint: 'Tap the button at the foot.',
    aim: () => [{ sel: [tut('end-day')] }],
    accept: (p, n) => p.phase === 'day' && n.phase !== 'day',
    done: st => st.phase !== 'day',
    play: mine(seed, gs => endDay(gs)),
  }
}

/** a night choice of a player and one of two chips (Prey's Technician: mint or audit); `chip` is the chip's place, from 1 */
export function nightPickOption(id: string, title: string, text: string, to: string, option: string, chip: number, seed: number): Step {
  const chipSel = `[data-part="options"] button:nth-child(${chip})[aria-checked="false"]:not([disabled])`
  return {
    id, title, text, go: 'move', hint: 'Tap the lit player and the lit choice, then Send.',
    aim: () => [{ sel: [tut('submit-choice')] }, { sel: [chipSel] }, { sel: [seat(to)] }],
    accept: (p, n) => !p.nightChoices?.[ME] && n.nightChoices?.[ME]?.t1 === to && n.nightChoices[ME].t2 === option,
    done: st => !!st.nightChoices?.[ME],
    play: mine(seed, () => ({ nightChoices: { [ME]: { t1: to, t2: option, t3: null } } } as unknown as Partial<GameState>)),
  }
}

/** your own install of a Prey neuromod tier, from the day screen */
export function install(id: string, title: string, text: string, seed: number): Step {
  return {
    id, title, text, go: 'move', hint: 'Tap Install.',
    aim: () => [{ sel: [tut('install')] }],
    accept: (p, n) => (p.players[ME].installedTier ?? 0) + 1 === (n.players[ME].installedTier ?? 0),
    done: st => (st.players[ME].installedTier ?? 0) >= 1,
    play: mine(seed, gs => installNeuromodTier(gs, ME)),
  }
}
