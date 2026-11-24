// The Proposed changes tab of the War of Light artifact: the 2026-11-25 card pass, built but NOT live. Each card is
// shown as it would print, with what it was struck through. `why` is the user's own note from their list.
// The cards themselves are read from src/data/dcWolCards.ts (new) and git HEAD (old) by build.mjs.
export const PROPOSED_TITLE = 'Proposed changes'
export const PROPOSED_LEDE = 'The card pass from your list of 2026-11-25. All of it is built and tested but not live yet; the Set tab already shows the new wording. Each card shows what it prints now with what it was struck through below. Mark each Buff (yes, push it further), Leave (good as built), Nerf (too strong) or Adjust (right idea, change it).'

export const RULES = [
  ['Anything that destroys a Location or Ongoing card now discards it', 'Relic, The Anti-Monitor and Superboy-Prime put the card into its owner’s discard pile, not the Crypt. Commanders still can’t be destroyed.'],
  ['Tithe comes down across the board', 'Roughly a quarter off: 8 → 6, 10 → 7, 12 → 8 on most; Guy Gardner Tithe 8; Rage Eternal stays 12 but pays +5 Power. Please check the numbers.'],
  ['Devour costs are capped at 4', 'Bleez, Ratchet, Wrath, Atrocitus and Atrocitus Unbound (5 → 4) all fit a Crypt you can actually fill; Vice and Atrocitus’s Fury get a lower Devour with a bigger payoff.'],
  ['Every Central Battery gives +2 Power when played', 'So buying one is never a wasted turn.'],
  ['Violet Central Battery: your Delirium effects need one fewer card type', 'Replaces its old “first Delirium card +2”.'],
  ['The Zamarons and Light of Life count differently', 'The Zamarons count types in your discard pile and Crypt together; Light of Life is +2 and +1 per 2 Crypt cards (up to +4).'],
]

// id → the user's note (short). Cards with no entry get a plain line.
export const WHY = {
  wlBlackRing: 'Move to 3 cost, +2 Power.', wlGentlemanGhost: 'Ghost and Deadman should do different things.', wlGraveChill: 'Don’t let it refill.',
  wlBlackCorps: 'Should be +2 Power.', wlDeathsEmbrace: 'Should be +2 Power.', wlKidEternity: 'Two Undyings on a one-off card is poor: something unique and a payoff.',
  wlScar: 'Should be 5 cost.', wlWilliamHand: 'Too hard to get lots of Undying: something new and a payoff.', wlMartianManhunter: 'Should be +2 Power instead.',
  wlNecromancy: 'Should be 4 cost.', wlRyut: 'Just bad: do something else.', wlScythe: 'Give a one-off like +2 Power.', wlLazarusPit: 'Should be +2.',
  wlSoranik: 'Should discard cards in some way.', wlYellowBattery: 'Just bad: needs a buff that isn’t about Madness.',
  wlGravedigger: 'Doesn’t work with Dredge: easier to trigger, maybe a weaker effect.', wlBloodAltar: 'To 5 cost.', wlGuyRed: 'Needs a buff.',
  wlVice: 'Rarely devours, so it’s +1 Power and a Punch.', wlAtrocitusFury: 'Same: it does nothing.', wlYsmault: 'Rework to do something different within destroy.',
  wlAtrocitus: 'Nobody does the Devour; he’s good as +3 Power.', wlWrath: 'Same: had to hit Devour.', wlRageEternal: 'Tithe 12, +5 Power.',
  wlLifeSpark: 'Too weak, but not the same as Last Rites.', wlPossession: '+2 Power.', wlLifeEquation: 'The Tithe is impossible to reach.',
  wlAquamanReborn: 'Worse than Brightest Day: give him double Resurrect 3.', wlPurify: '+2 Power.', wlLightOfLife: 'Too strong: +1 Power for every 2 Crypt cards.',
  wlResurrection: 'Really bad: something more useful to the destroy and Resurrect plan.', wlTrickster: 'Bump to 3 cost.', wlEbbingHope: 'Mid: surveil 1 instead.',
  wlForesight: 'Move to 4 cost.', wlShadowThief: 'Give it 1 Power.', wlOdym: 'Odym, Precognition and Ebbing Hope are all just surveil: more variety.',
  wlPrecognition: 'Odym, Precognition and Ebbing Hope are all just surveil: more variety.', wlStarro: '+2 Power.', wlFatalDevotion: 'Dove and Fatal Devotion are the same.',
  wlMemory: 'Relies on card types, which is bad: something brand new.', wlEmbrace: 'Too hard to hit and too weak.', wlChamber: 'Cost 4.',
  wlAgapo: 'Typal and bad: something new and unique.', wlPredator: 'Give surveil 2.', wlZamarons: 'Should include the Crypt.', wlZamaron: 'Draw 2, discard 2.',
  wlZamaronCrystal: 'Should discard the top 2 of your deck.', wlVioletBattery: 'Make all Delirium cost 1 less.',
  wlSkallox: 'Tithe comes down.', wlDarkSummons: 'Tithe comes down.', wlRedRing: 'Tithe comes down.', wlWhiteRing: 'Tithe comes down.', wlSwampThing: 'Tithe comes down.',
  wlRatchet: 'High Devour costs are unmeetable.', wlRedBattery: 'Every battery +2 Power.', wlWhiteBattery: 'Every battery +2 Power.', wlBlueBattery: 'Every battery +2 Power.',
  wlSvRelic: 'Destroying locations should discard instead.', wlSvAntiMonitor: 'Destroying locations should discard instead.', wlSvSuperboyPrime: 'Destroying locations should discard instead.',
  wlSvAtrocitus: 'High Devour costs are unmeetable.',
}
