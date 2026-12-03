// Clocktower's Bad Moon Rising part (/#/tutorials/botc, part four): what is different from Trouble Brewing. A bigger
// evil toolbox (Demons that kill two, or poison, or hide in plain sight), and Townsfolk that answer them: you are the
// Exorcist, who names a player each night after the first; if it is the Demon, it does not kill. Table pinned by seed.
import type { GameState } from '../types/game'
import { botcDeal, ME, type Plan } from './botcCore'
import { beginNight, endTheDay, nightPick, seeRole, startDay } from './botcSteps'
import type { TutorialDef } from './types'

export const BMR_SEED = 702

const DEMONS = ['zombuul', 'pukka', 'shabaloth', 'po']
export const bmrDemon = (st: GameState) => st.seatOrder.find(id => DEMONS.includes(st.players[id].role))!

export const bmrPlan = (seed: number = BMR_SEED): Plan => ({
  seed,
  // the Demon is not told to kill anything by this script when exorcised; the others choose as the engine's random pick does
})

export function bmrTutorial(seed: number): TutorialDef<GameState> {
  const start = () => botcDeal(seed, 'badMoonRising')
  const demon = bmrDemon(start())
  const demonName = start().players[demon].name
  return {
    game: 'botc4',
    title: 'Clocktower: Bad Moon Rising',
    start,
    steps: [
      { id: 'hi4', go: 'next', title: 'Bad Moon Rising', text: 'Same game, same screens, a different set of roles. The Demons are crueller: one kills two a night, one poisons a victim who dies a night later, one shows up dead and is not. The Townsfolk answer with their own tricks.' },
      seeRole('role4', 'You are the Exorcist', 'Each night after the first, you choose a player. If it is the Demon, the Demon does not kill that night, and is told someone has seen through it.'),
      { id: 'others4', go: 'watch', title: 'The others look', text: 'Everyone else is reading their card too.' },
      beginNight(seed, 'begin4', 'Night falls', 'You start the first night. You have nothing to choose tonight.'),
      { id: 'night4', go: 'watch', title: 'The night plays out', text: 'The evil players meet. The Demon does not kill on night one.' },
      startDay(seed, 'day4', 'The first day', 'Dawn. Nobody has died.'),
      endTheDay(seed, 'end4', 'End the day', 'Nobody is nominated. As host you end the day.'),
      nightPick('exorcise', 'Name a player', 'You have a hunch about ' + demonName + '. Name them.', [demon], seed),
      { id: 'night4b', go: 'watch', title: 'The night plays out', text: 'The Demon is told to sit still.' },
      { id: 'dawn4', go: 'next', title: 'Nobody died', text: 'The Demon would have killed tonight, and nobody did. That is how you know. But you can’t name the same player two nights in a row, so you need to find another way next time.' },
      { id: 'end', go: 'end', title: 'That is Bad Moon Rising', text: 'Play on or start again.' },
    ],
  }
}
export const BOTC_TUTORIAL_BMR = bmrTutorial(BMR_SEED)
void ME
