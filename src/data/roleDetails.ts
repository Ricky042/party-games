import type { RoleId } from '../types/game'

// Extended "how it actually works" notes for each role — drunk/poison behavior
// and special interactions, distinct from the short `ability` blurb in roles.ts.
// Shown on the night-phase "learn a role" card for players with no action.
export const ROLE_DETAILS: Record<RoleId, string[]> = {
  // ── Trouble Brewing: Townsfolk ─────────────────────────────────────────
  washerwoman: [
    'If drunk or poisoned: shown two random players and a random Townsfolk role — it may be completely wrong.',
    'The Spy can appear as a Townsfolk in your info; the Drunk never does.',
  ],
  librarian: [
    'If drunk or poisoned: shown two random players and a random Outsider role.',
    'The Drunk always shows up as "Drunk" to you; the Spy can appear as an Outsider.',
    'If there are no Outsiders in play, you learn that instead.',
  ],
  investigator: [
    'If drunk or poisoned: shown two random players and a random Minion role — may be entirely wrong.',
  ],
  chef: [
    'If drunk or poisoned: told a random number of pairs instead of the real count.',
    'Counts pairs of evil players sitting next to each other, including across the whole circle.',
  ],
  empath: [
    'Recalculated fresh every night as neighbours die or the seating effectively changes.',
    'If drunk or poisoned: told a random number (0–2) instead of the truth.',
  ],
  fortuneTeller: [
    'You have one permanent "red herring" — a good player who always registers as the Demon to you.',
    'You may pick yourself as one of your two targets each night; you also count as your own red herring.',
    'If drunk or poisoned: the yes/no answer is randomised regardless of who you pick.',
  ],
  undertaker: [
    'Only learns something if a player was executed that day.',
    'If drunk or poisoned: told a random role instead of the true one.',
  ],
  monk: [
    'Cannot choose yourself.',
    'If drunk or poisoned: the protection silently fails and the Demon can still kill your target.',
  ],
  ravenkeeper: [
    'Only triggers if you die at night — being executed does not wake you.',
    'If drunk or poisoned when you die: told a random role instead of the truth.',
  ],
  virgin: [
    'Only works once — the first time you are nominated.',
    'Only triggers if the nominator is a Townsfolk; Minions/Demons nominating you does nothing.',
    'If you are poisoned when nominated, the ability fails silently.',
  ],
  slayer: [
    'Only one shot for the entire game — there is no second chance.',
    'If you are drunk or poisoned when you shoot, it fails even if you correctly picked the Demon.',
  ],
  soldier: [
    'Fully passive — no action needed on your part.',
    'If poisoned or drunk, your immunity to the Demon silently disappears for that night.',
  ],
  mayor: [
    'Only matters if nobody is executed on a day with exactly 3 players left alive.',
    'If you are poisoned when that situation happens, the win is ignored.',
    'Also grants a chance to redirect a killing attack on you to someone else instead.',
  ],
  butler: [
    'Cannot choose yourself as master.',
    'If you fail to choose in time, a master is picked for you at random.',
    'You cannot vote "yes" on anything unless your master already has (or is voting the same moment).',
  ],
  drunk: [
    'You are never told you are the Drunk — you are shown a real Townsfolk role and believe that is you.',
    'Every piece of information that role would normally give you is fabricated or randomised.',
  ],
  recluse: [
    'You may register as evil to detection abilities (Empath, Investigator, Fortune Teller, etc.) at random, even though you are good.',
    'This can still happen after you die.',
  ],
  saint: [
    'Only matters if you are executed by vote — dying at night is completely safe for your team.',
  ],
  poisoner: [
    'Your target\'s ability is corrupted for that night and the following day.',
    'You may poison yourself.',
  ],
  spy: [
    'You see the full Grimoire (every true role and alive/dead status) each night.',
    'You may register as a good Townsfolk or Outsider to detection abilities instead of evil.',
  ],
  scarletWoman: [
    'Only becomes the Demon if 5 or more players are alive at the moment the real Demon dies.',
    'Triggers on any Demon death — execution or otherwise — not only night kills.',
  ],
  baron: [
    'Purely a setup effect — adds 2 Outsiders and removes 2 Townsfolk before roles are dealt.',
    'No night action of any kind afterward.',
  ],
  imp: [
    'You may kill yourself — a Minion becomes the new Imp if possible.',
    'The Soldier is always immune to your kill; a protected Mayor can redirect it instead.',
    'If you are drunk or poisoned, your kill silently fails.',
  ],

  // ── Bad Moon Rising: Townsfolk ─────────────────────────────────────────
  grandmother: [
    'Your grandchild is assigned once, at random from the living good players, on Night 1 only.',
    'If the Demon kills your grandchild, you die too — unless you are drunk at that moment.',
    'If you are drunk on Night 1, you are shown a fake grandchild and a fake role for them.',
  ],
  sailor: [
    'Each night, either you or your chosen target becomes drunk until dusk — never both, never neither.',
    'Choosing a Minion or Demon always makes YOU the drunk one instead of them.',
    'Only a sober Sailor is protected from dying at night; your target gets no such protection.',
  ],
  chambermaid: [
    'Cannot choose yourself.',
    'You only ever learn a count of how many woke — never who, even if you suspect someone.',
  ],
  exorcist: [
    'Cannot choose the same player on consecutive nights.',
    'If your target is the real Demon, they are fully blocked that night — no kill, no other ability.',
    'Targeting anyone else accomplishes nothing except spending your turn.',
  ],
  innkeeper: [
    'You may choose yourself as one of the two protected players.',
    'If the coin-flip makes YOU the drunk one, your own ability malfunctions and neither player is protected that night.',
    'You are never told which of the two ends up drunk.',
  ],
  gambler: [
    'You must act every night — skipping counts as a wrong guess and you die.',
    'If you are drunk, you are safe that night no matter whether your guess was right.',
  ],
  cannibal: [
    'You are never told which ability you gained — only the shape of the choice it needs.',
    'Eating an evil player corrupts your inherited ability until the next good player is executed.',
    'If poisoned some other way, you get a fake, meaningless prompt each night instead.',
  ],
  courtier: [
    'Once per game only — choose your moment carefully.',
    'The chosen character is drunk for three full nights and days, not just until dusk.',
    'Using this while you are drunk burns the ability with no effect.',
  ],
  professor: [
    'Once per game only, and only usable if there is a dead player to target.',
    'Only successfully resurrects a Townsfolk — targeting anyone else wastes the ability.',
    'You are told who you resurrected, but never their role.',
  ],
  minstrel: [
    'Only triggers when a Minion is executed by vote — night kills do not count.',
    'Every other living player becomes drunk until dusk the next day.',
  ],
  teaLady: [
    'Fully passive — active any time both of your living neighbours are good.',
    'Recalculated continuously as seating and survival change.',
  ],
  pacifist: [
    'Completely random and outside your control — roughly a small chance per execution that a good player is spared death.',
  ],
  fool: [
    'Only saves you the very first time you would die — execution or night kill, whichever comes first.',
    'After that one save is used, you are vulnerable like anyone else.',
  ],

  // ── Bad Moon Rising: Outsiders ───────────────────────────────────────────
  tinker: [
    'You may die at random on any night, with no warning and no way to prevent it.',
    'If you are drunk, that random death risk is suspended for the night.',
  ],
  moonchild: [
    'Only triggers the moment you learn you have died, whether by execution or at night.',
    'Your curse only lands if you were sober at the moment of death and your target was good at that moment.',
    'The curse kills the following night, not immediately.',
  ],
  goon: [
    'Only the first player to target you each night counts — anyone after that is ignored.',
    'You are never told who targeted you; if it did not actually flip your alignment, you learn nothing at all.',
  ],
  lunatic: [
    'You genuinely believe you are the real Demon and act like one, but your kills never actually happen.',
    'You are shown a fake evil-team reveal on Night 1, complete with fake minions and fake bluffs.',
    'If mimicking Po, your own "charge" state is tracked separately from the real Po\'s.',
  ],

  // ── Bad Moon Rising: Minions ──────────────────────────────────────────────
  godfather: [
    'You learn which Outsider roles are in play on Night 1.',
    'You only get a kill on the night after an Outsider dies, by execution or otherwise — no Outsider death, no kill.',
  ],
  devilsAdvocate: [
    'Cannot protect the same player on consecutive nights.',
    'The protection only matters if that exact player ends up executed the next day.',
  ],
  assassin: [
    'Once per game only, but it bypasses almost every form of protection, including the Fool and Tea Lady.',
    'Using it on the Goon still flips their alignment as normal.',
  ],
  mastermind: [
    'Only relevant when the real Demon is executed — it buys the evil team exactly one more day.',
    'If you are drunk, poisoned, or dead when that grace day\'s execution occurs, the effect fails and good wins normally.',
  ],

  // ── Bad Moon Rising: Demons ───────────────────────────────────────────────
  zombuul: [
    'The first time you would die, you instead appear dead publicly while secretly staying active and able to kill.',
    'If you are drunk or poisoned when executed during that window, the passive fails and you die for real.',
    'You cannot kill on a night immediately after a day where someone was executed.',
  ],
  pukka: [
    'Your poison is delayed — whoever you poisoned last night dies at the start of tonight, not the night you chose them.',
    'If that player is protected or otherwise saved when the poison would kill them, the poison is cured rather than merely delayed.',
    'If you are drunk, tonight\'s choice does nothing and any pending poison does not resolve either.',
  ],
  shabaloth: [
    'You attack two players every night instead of one.',
    'There is a small, once-or-twice-per-game chance that one of your recent targets comes back to life.',
    'A revived Minion teammate unlocks one extra bonus revival later in the game, but that bonus can only bring back a Townsfolk.',
  ],
  po: [
    'Choosing no one on a night charges you up to attack three players the following night.',
    'You may deliberately target an already-dead player to disguise which of your kills is the real one.',
  ],
}
