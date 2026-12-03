// Clocktower's tutorial (/#/tutorials/botc), Trouble Brewing, on a rigged table of seven (seed 18171). You are Sam, the
// Fortune Teller; Dela is your red herring (the Undertaker, who reads as the Demon to you), Marcus the Poisoner and Noor
// the Imp. Part one: your role, the first night, a vote that falls short and one that puts Jo on the block. Part two:
// the second night, a death, and a nomination that finds the Imp. Part three: the other side, as the Imp. Every move
// goes through the rules engine; registry.test.ts and botc.test.ts play the whole script.
import type { GameState } from '../types/game'
import { botcDeal, botcRules, ME, type Plan } from './botcCore'
import { PLAIN_TOWN } from './botcCore'
import { beginNight, endTheDay, nightPick, nominate, seeRole, startDay, voteYes } from './botcSteps'
import { bmrPlan } from './botcBmr'
import { replay } from './replay'
import type { TutorialDef } from './types'

export const TB_SEED = 18171

const fine = (gs: GameState, id: string) => gs.players[id]?.alive

export const TB_PLAN: Plan = {
  seed: TB_SEED,
  // Marcus poisons Priya (never you, so your reading is true); Noor kills Kit on the second night
  choose: (gs, id) => {
    if (id === 'marcus') return { t1: fine(gs, 'priya') ? 'priya' : 'dela' }
    if (id === 'noor') return gs.dayNumber >= 1 && fine(gs, 'kit') ? { t1: 'kit' } : null
    return null
  },
  noms: {
    1: [
      { from: 'priya', to: 'dela', yes: ['priya', 'marcus'], sam: true },
      { from: ME, to: 'jo', yes: ['priya', 'marcus', 'noor'], sam: true },
    ],
    2: [{ from: ME, to: 'noor', yes: ['priya', 'dela'], sam: true }],
  },
}

export const TB_START = () => botcDeal(TB_SEED, 'troubleBrewing')

const S = TB_SEED

export const BOTC_TUTORIAL: TutorialDef<GameState> = {
  game: 'botc',
  title: 'Clocktower: a first night and day',
  start: TB_START,
  steps: [
    { id: 'hi', go: 'next', title: 'A town with a Demon in it',
      text: 'Most of the town is good, and does not know who is not. One player is the Demon, with Minions helping. Each night the Demon kills; each day the town votes to execute someone. Kill the Demon and the good side wins.' },
    seeRole('role', 'Your role', 'Only you can see your card. You are the Fortune Teller: each night you point at two players and learn whether either one is the Demon.'),
    { id: 'others', go: 'watch', title: 'The others look', text: 'Everyone else is reading their card too.' },
    beginNight(S, 'begin', 'Night falls', 'You are the host, so you start the first night. Everyone chooses secretly at the same time.'),
    nightPick('ft', 'Divine two players', 'Pick Dela and Jo. You will learn a single answer: yes if the Demon is one of them, no if neither is. One good player will always read as a yes to you, a red herring.', ['dela', 'jo'], S),
    { id: 'night1', go: 'watch', title: 'The night plays out', text: 'The others choose; the dark resolves.' },
    { id: 'dawn1', go: 'next', title: 'Yes', text: 'Yes. So Dela or Jo is the Demon, or one of them is your red herring. A yes does not say which. You need more: another night, or the town’s help.' },
    startDay(S, 'day1', 'The first day', 'Nobody died in the first night: the Demon does not kill on night one. As host you start the day.'),
    { id: 'talk', go: 'next', title: 'The town square', text: 'The day is for talking, and for nominating. Anyone alive may nominate one player a day; the town votes, and the most votes at or above half of the living goes on the block.' },
    { id: 'priya', go: 'watch', title: 'Priya nominates Dela', text: 'Priya nominates Dela. Priya and Marcus vote yes.' },
    voteYes('v1', 'Your vote', 'Seven are alive, so four votes are needed. Dela has two. You may vote yes too, or leave it.', S),
    { id: 'tally1', go: 'watch', title: 'The count', text: 'Three votes, short of four.' },
    { id: 'short', go: 'next', title: 'Not enough', text: 'Three is under half of seven, rounded up. Dela is not put on the block.' },
    nominate('nom', 'Nominate Jo', 'You nominate Jo, who the first night also pointed at.', 'jo', S),
    { id: 'vote2', go: 'watch', title: 'The town votes', text: 'Priya, Marcus and Noor vote yes.' },
    voteYes('v2', 'Add your vote', 'Their three yes votes, and your own, make four.', S),
    { id: 'tally2', go: 'watch', title: 'The count', text: 'Four of seven.' },
    { id: 'block', go: 'next', title: 'On the block', text: 'Four meets the bar, so Jo is on the block: whoever has the most votes at day’s end is executed.' },
    endTheDay(S, 'end1', 'End the day', 'As host you end the day, and the execution happens.'),
    { id: 'end', go: 'end', title: 'Jo is dead', text: 'Jo was the Empath, a good player: the vote was a mistake. Night two is next. Play on or start again.' },
  ],
}

const part1 = () => replay(BOTC_TUTORIAL, TB_RULES).st

export const BOTC_TUTORIAL_2: TutorialDef<GameState> = {
  game: 'botc2',
  title: 'Clocktower: the second night',
  start: part1,
  steps: [
    { id: 'hi2', go: 'next', title: 'Night two', text: 'Jo was good, and now he is a ghost. The Demon kills each night from now on. Divine again, with what you know.' },
    nightPick('ft2', 'Divine again', 'Dela may still be your red herring. Test Priya and Noor.', ['priya', 'noor'], S + 2),
    { id: 'night2', go: 'watch', title: 'The night plays out', text: 'The Demon chooses a victim.' },
    { id: 'dawn2', go: 'next', title: 'Yes, and a death', text: 'Kit has died in the night, so the Demon is still among you. And you get a yes on Priya or Noor: one of them is the Demon (Dela was only your red herring).' },
    startDay(S + 2, 'day2', 'The second day', 'You start the day.'),
    nominate('nom2', 'Nominate Noor', 'Jo was good, so the first yes was Dela, your red herring. That leaves Noor. Nominate her.', 'noor', S + 2),
    { id: 'vote3', go: 'watch', title: 'The town votes', text: 'Priya and Dela vote yes.' },
    voteYes('v3', 'Your vote', 'Five are alive, so three votes are needed.', S + 2),
    { id: 'tally3', go: 'watch', title: 'The count', text: 'Three of five.' },
    endTheDay(S + 2, 'end2', 'The execution', 'Noor is on the block. End the day.'),
    { id: 'end', go: 'end', title: 'The Imp is dead', text: 'Good wins: the Demon was executed. Play on or start again.' },
  ],
}


// ── part three: the Imp's side ─────────────────────────────────────────────────────────────────────────────────────────

/** the good player the Imp kills on night two: a plain Townsfolk, the first seat after you */
export function evilVictim(st: GameState): string {
  return st.seatOrder.find(id => id !== ME && PLAIN_TOWN.includes(st.players[id].role))!
}

export function evilPlan(seed: number): Plan {
  const start = botcDeal(seed, 'troubleBrewing')
  const victim = evilVictim(start)
  return {
    seed,
    // Nobody poisons or protects around your kill: the Poisoner leaves you and the victim alone, the Monk too
    choose: (gs, id) => {
      const role = gs.players[id].role
      if (role !== 'poisoner' && role !== 'monk') return null
      const t = gs.seatOrder.find(i => i !== ME && i !== victim && i !== id && gs.players[i].alive)
      return t ? { t1: t } : null
    },
  }
}

export function evilTutorial(seed: number): TutorialDef<GameState> {
  const victim = evilVictim(botcDeal(seed, 'troubleBrewing'))
  const name = (id: string) => botcDeal(seed, 'troubleBrewing').players[id].name
  return {
    game: 'botc3',
    title: 'Clocktower: the Imp’s side',
    start: () => botcDeal(seed, 'troubleBrewing'),
    steps: [
      { id: 'hi3', go: 'next', title: 'The other side', text: 'This time you are evil. The Demon and its Minions know each other, and must not be found out by day.' },
      seeRole('role3', 'You are the Imp', 'You are the Demon. Nobody else knows. Win by killing until only two players are left alive.'),
      { id: 'others3', go: 'watch', title: 'The others look', text: 'Everyone else is reading their card too.' },
      beginNight(seed, 'begin3', 'Night falls', 'You start the first night.'),
      { id: 'team', go: 'next', title: 'Your team', text: 'You are shown your Minions and three roles that are not in play: bluffs, which you can claim to be if you are asked.' },
      { id: 'night3', go: 'watch', title: 'The night plays out', text: 'The Demon does not kill on night one.' },
      startDay(seed, 'day3', 'The first day', 'Dawn. Nobody has died, as it must be on night one.'),
      { id: 'talk3', go: 'next', title: 'Keep quiet', text: 'Be careful, do not draw attention. If someone asks, claim one of your bluffs.' },
      endTheDay(seed, 'end3', 'End the day', 'Nobody has been nominated. As host you end the day.'),
      nightPick('kill', 'Choose a victim', 'Each night after the first you choose someone to kill. Pick ' + name(victim) + '.', [victim], seed),
      { id: 'night3b', go: 'watch', title: 'The night plays out', text: 'The others choose.' },
      { id: 'dawn3', go: 'next', title: name(victim) + ' is dead', text: 'Everyone sees a death at dawn, not who did it. Keep killing, and keep your head down.' },
      { id: 'end', go: 'end', title: 'That is the other side', text: 'Play on or start again.' },
    ],
  }
}

export const TB_EVIL_SEED = 1006
export const BOTC_TUTORIAL_3 = evilTutorial(TB_EVIL_SEED)

/** one set of rules for the whole Clocktower entry: the plan follows the table (script, then your role) */
export const BOTC_RULES = botcRules(st => (st.script === 'badMoonRising' ? bmrPlan() : st.players[ME]?.role === 'imp' ? evilPlan(TB_EVIL_SEED) : TB_PLAN))
export const TB_RULES = BOTC_RULES
