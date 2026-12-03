// Prey's tutorial part (/#/tutorials/prey): the neuromod economy on a rigged table. You are the Technician: you mint
// Priya a neuromod, she installs a tier, you audit her and the Nightmare, who hunts the highest tier, takes her; she
// leaves what she had left to you, and you install a tier yourself. Pinned by seed; every move goes through the engine.
import type { GameState } from '../types/game'
import { installNeuromodTier, resolveNeuromodHeir } from '../utils/gameLogic'
import { botcDeal, botcRules, ME, type Plan } from './botcCore'
import { applyBotc } from '../screens/botcLabScenarios'
import { beginNight, endTheDay, install, nightPickOption, seeRole, startDay } from './botcSteps'
import type { TutorialDef } from './types'

export const PREY_SEED = 690

export const preyPlan = (seed: number = PREY_SEED): Plan => ({
  seed,
  extra: gs => {
    const priya = gs.players.priya
    // day one: Priya spends what you minted her on a tier
    if (gs.phase === 'day' && gs.dayNumber === 1 && priya?.alive && (priya.installedTier ?? 0) === 0 && (priya.neuromodCurrency ?? 0) >= 1) {
      const u = installNeuromodTier(gs, 'priya')
      return Object.keys(u).length ? u : null
    }
    // dying with neuromods left, Priya names you her heir
    const heir = gs.neuromodHeirPromptId
    if (heir && heir !== ME) return resolveNeuromodHeir(gs, heir, ME)
    return null
  },
})

export function preyTutorial(seed: number): TutorialDef<GameState> {
  return {
    game: 'prey',
    title: 'Prey: neuromods',
    start: () => botcDeal(seed, 'prey'),
    steps: [
      { id: 'hi5', go: 'next', title: 'Prey', text: 'A Clocktower script of its own. Everyone can install neuromods: tiers that make a role stronger. But the Nightmare, the Demon, hunts whoever has installed the most.' },
      seeRole('role5', 'You are the Technician', 'Each night you choose a player, and either mint them a free neuromod or learn their exact tier.'),
      { id: 'others5', go: 'watch', title: 'The others look', text: 'Everyone else is reading their card too.' },
      beginNight(seed, 'begin5', 'Night falls', 'You start the first night.'),
      nightPickOption('mint', 'Mint a neuromod', 'Pick Priya, choose Mint a neuromod, then send. Everyone starts with one neuromod to spend; Priya will have two.', 'priya', 'mint', 1, seed),
      { id: 'night5', go: 'watch', title: 'The night plays out', text: 'The others choose; the dark resolves.' },
      { id: 'dawn5', go: 'next', title: 'Minted', text: 'You have minted a neuromod for Priya. At dawn you hear nothing about the Nightmare: it does not kill on night one.' },
      startDay(seed, 'day5', 'The first day', 'You start the day.'),
      { id: 'priya5', go: 'watch', title: 'Priya installs', text: 'Priya spends one neuromod on a tier.' },
      { id: 'band5', go: 'next', title: 'The Nightmare’s band', text: 'Every tier installed anywhere makes the Nightmare stronger: the more there are, the more it can do (it kills a second player in band 2). The band is public. The exact number is not.' },
      endTheDay(seed, 'end5', 'End the day', 'Nobody is nominated. You end the day.'),
      nightPickOption('audit', 'Audit Priya', 'This time, choose Audit their tier on Priya. You will learn exactly what she has.', 'priya', 'audit', 2, seed),
      { id: 'night5b', go: 'watch', title: 'The night plays out', text: 'The Nightmare picks the highest tier. Nobody chooses.' },
      { id: 'dawn5b', go: 'next', title: 'Priya is dead', text: 'You learned she was at tier 1, and the Nightmare hunted her down. Dying with a neuromod left, she named you her heir, so it is yours now.' },
      startDay(seed, 'day5b', 'The second day', 'You start the day.'),
      install('install', 'Install a tier', 'You can spend one neuromod to install a tier on yourself: stronger, but it makes you the Nightmare’s next target.', seed),
      { id: 'end', go: 'end', title: 'That is Prey', text: 'Play on or start again.' },
    ],
  }
}
export const PREY_TUTORIAL = preyTutorial(PREY_SEED)
export const PREY_RULES = botcRules(() => preyPlan())
void applyBotc
