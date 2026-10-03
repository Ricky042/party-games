import { BotcScript, RoleDefinition, RoleId } from '../types/game'

export const ROLES: Record<RoleId, RoleDefinition> = {
  // ── TOWNSFOLK ──────────────────────────────────────────────────────────────
  washerwoman: {
    id: 'washerwoman', name: 'Washerwoman', type: 'townsfolk', alignment: 'good',
    ability: 'You start knowing that 1 of 2 players is a particular Townsfolk.',
    firstNight: true, otherNights: false, hasNightChoice: false,
  },
  librarian: {
    id: 'librarian', name: 'Librarian', type: 'townsfolk', alignment: 'good',
    ability: 'You start knowing that 1 of 2 players is a particular Outsider. (Or that zero are in play.)',
    firstNight: true, otherNights: false, hasNightChoice: false,
  },
  investigator: {
    id: 'investigator', name: 'Investigator', type: 'townsfolk', alignment: 'good',
    ability: 'You start knowing that 1 of 2 players is a particular Minion.',
    firstNight: true, otherNights: false, hasNightChoice: false,
  },
  chef: {
    id: 'chef', name: 'Chef', type: 'townsfolk', alignment: 'good',
    ability: 'You start knowing how many pairs of evil players sit next to each other.',
    firstNight: true, otherNights: false, hasNightChoice: false,
  },
  empath: {
    id: 'empath', name: 'Empath', type: 'townsfolk', alignment: 'good',
    ability: 'Each night, you learn how many of your 2 alive neighbours are evil.',
    firstNight: true, otherNights: true, hasNightChoice: false,
  },
  fortuneTeller: {
    id: 'fortuneTeller', name: 'Fortune Teller', type: 'townsfolk', alignment: 'good',
    ability: 'Each night, choose 2 players: you learn if either is a Demon. There is a good player that always registers as a Demon to you.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  undertaker: {
    id: 'undertaker', name: 'Undertaker', type: 'townsfolk', alignment: 'good',
    ability: 'Each night*, you learn which character died by execution today.',
    firstNight: false, otherNights: true, hasNightChoice: false,
  },
  monk: {
    id: 'monk', name: 'Monk', type: 'townsfolk', alignment: 'good',
    ability: 'Each night*, choose a player (not yourself): they are safe from the Demon tonight.',
    firstNight: false, otherNights: true, hasNightChoice: true,
  },
  ravenkeeper: {
    id: 'ravenkeeper', name: 'Ravenkeeper', type: 'townsfolk', alignment: 'good',
    ability: 'If you die at night, you are woken to choose a player: you learn their character.',
    firstNight: false, otherNights: false, hasNightChoice: true,
  },
  virgin: {
    id: 'virgin', name: 'Virgin', type: 'townsfolk', alignment: 'good',
    ability: 'The 1st time you are nominated, if the nominator is a Townsfolk, they are immediately executed.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  slayer: {
    id: 'slayer', name: 'Slayer', type: 'townsfolk', alignment: 'good',
    ability: 'Once per game, during the day, publicly choose a player: if they are the Demon, they die.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  soldier: {
    id: 'soldier', name: 'Soldier', type: 'townsfolk', alignment: 'good',
    ability: 'You are safe from the Demon.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  mayor: {
    id: 'mayor', name: 'Mayor', type: 'townsfolk', alignment: 'good',
    ability: 'If only 3 players live and no execution occurs, your team wins. If you die at night, another player might die instead.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },

  // ── OUTSIDERS ──────────────────────────────────────────────────────────────
  butler: {
    id: 'butler', name: 'Butler', type: 'outsider', alignment: 'good',
    ability: 'Each night, choose a player (not yourself): tomorrow, you may only vote if they are also voting.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  drunk: {
    id: 'drunk', name: 'Drunk', type: 'outsider', alignment: 'good',
    ability: 'You do not know you are the Drunk. You think you are a Townsfolk character, but your abilities malfunction.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  recluse: {
    id: 'recluse', name: 'Recluse', type: 'outsider', alignment: 'good',
    ability: 'You might register as evil and as a Minion or Demon to other characters, even if dead.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  saint: {
    id: 'saint', name: 'Saint', type: 'outsider', alignment: 'good',
    ability: 'If you die by execution, your team loses.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },

  // ── MINIONS ────────────────────────────────────────────────────────────────
  poisoner: {
    id: 'poisoner', name: 'Poisoner', type: 'minion', alignment: 'evil',
    ability: 'Each night, choose a player: they are poisoned tonight and tomorrow day. Their ability malfunctions.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  spy: {
    id: 'spy', name: 'Spy', type: 'minion', alignment: 'evil',
    ability: 'Each night, you see the Grimoire. You might register as good and as a Townsfolk or Outsider.',
    firstNight: true, otherNights: true, hasNightChoice: false,
  },
  scarletWoman: {
    id: 'scarletWoman', name: 'Scarlet Woman', type: 'minion', alignment: 'evil',
    ability: 'If there are 5 or more players alive and the Demon dies, you become the Demon.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  baron: {
    id: 'baron', name: 'Baron', type: 'minion', alignment: 'evil',
    ability: 'There are extra Outsiders in play. [+2 Outsiders, −2 Townsfolk]',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },

  // ── DEMON ──────────────────────────────────────────────────────────────────
  imp: {
    id: 'imp', name: 'Imp', type: 'demon', alignment: 'evil',
    ability: 'Each night*, choose a player: they die. If you kill yourself, a living Minion becomes the Imp.',
    firstNight: false, otherNights: true, hasNightChoice: true,
  },

  // ── BAD MOON RISING — TOWNSFOLK ────────────────────────────────────────────
  grandmother: {
    id: 'grandmother', name: 'Grandmother', type: 'townsfolk', alignment: 'good',
    ability: 'You start knowing a good player & their character. If the Demon kills them, you die too.',
    firstNight: true, otherNights: false, hasNightChoice: false,
  },
  sailor: {
    id: 'sailor', name: 'Sailor', type: 'townsfolk', alignment: 'good',
    ability: "Each night, choose an alive player: either you or they are drunk until dusk. You can't die.",
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  chambermaid: {
    id: 'chambermaid', name: 'Chambermaid', type: 'townsfolk', alignment: 'good',
    ability: 'Each night, choose 2 alive players (not yourself): you learn how many woke tonight due to their ability.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  exorcist: {
    id: 'exorcist', name: 'Exorcist', type: 'townsfolk', alignment: 'good',
    ability: "Each night*, choose a player (different from last night): the Demon, if chosen, does not act and doesn't wake.",
    firstNight: false, otherNights: true, hasNightChoice: true,
  },
  innkeeper: {
    id: 'innkeeper', name: 'Innkeeper', type: 'townsfolk', alignment: 'good',
    ability: "Each night*, choose 2 players: they can't die tonight, but 1 is drunk until dusk.",
    firstNight: false, otherNights: true, hasNightChoice: true,
  },
  gambler: {
    id: 'gambler', name: 'Gambler', type: 'townsfolk', alignment: 'good',
    ability: 'Each night*, choose a player & guess their character: if wrong, you die.',
    firstNight: false, otherNights: true, hasNightChoice: true,
  },
  soothsayer: {
    id: 'soothsayer', name: 'Soothsayer', type: 'townsfolk', alignment: 'good',
    ability: "Each night*, you may choose a player & guess their character: if you're right, a random Townsfolk or Outsider dies. You can't guess the same player twice.",
    firstNight: false, otherNights: true, hasNightChoice: true,
  },
  cannibal: {
    id: 'cannibal', name: 'Cannibal', type: 'townsfolk', alignment: 'good',
    ability: 'You have the ability of the recently executed player. If they were evil, you are poisoned until a good player is executed.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  courtier: {
    id: 'courtier', name: 'Courtier', type: 'townsfolk', alignment: 'good',
    ability: 'Once per game, at night, choose a character: they are drunk for 3 nights & days.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  professor: {
    id: 'professor', name: 'Professor', type: 'townsfolk', alignment: 'good',
    ability: 'Once per game, at night*, choose a dead player: if they are a Townsfolk, they are resurrected.',
    firstNight: false, otherNights: true, hasNightChoice: true,
  },
  minstrel: {
    id: 'minstrel', name: 'Minstrel', type: 'townsfolk', alignment: 'good',
    ability: 'When a Minion dies by execution, all other players (except Travellers) are drunk until dusk tomorrow.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  teaLady: {
    id: 'teaLady', name: 'Tea Lady', type: 'townsfolk', alignment: 'good',
    ability: "If both your alive neighbours are good, they can't die.",
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  pacifist: {
    id: 'pacifist', name: 'Pacifist', type: 'townsfolk', alignment: 'good',
    ability: 'The first Townsfolk to be executed does not die. (Once per game.)',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  fool: {
    id: 'fool', name: 'Fool', type: 'townsfolk', alignment: 'good',
    ability: "The first time you die, you don't.",
    firstNight: false, otherNights: false, hasNightChoice: false,
  },

  // ── BAD MOON RISING — OUTSIDERS ────────────────────────────────────────────
  tinker: {
    id: 'tinker', name: 'Tinker', type: 'outsider', alignment: 'good',
    ability: 'You might die at any time.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  moonchild: {
    id: 'moonchild', name: 'Moonchild', type: 'outsider', alignment: 'good',
    ability: 'When you learn that you died, publicly choose an alive player: if good, they die.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  goon: {
    id: 'goon', name: 'Goon', type: 'outsider', alignment: 'good',
    ability: 'Each night, the first player to choose you with their ability is drunk until dusk. You become their alignment.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  lunatic: {
    id: 'lunatic', name: 'Lunatic', type: 'outsider', alignment: 'good',
    ability: 'You think you are a Demon, but you are not. The Demon knows who you are. You attack a player each night.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },

  // ── BAD MOON RISING — MINIONS ──────────────────────────────────────────────
  godfather: {
    id: 'godfather', name: 'Godfather', type: 'minion', alignment: 'evil',
    ability: 'You start knowing which Outsiders are in play. If 1 died today, choose a player tonight: they die. [-1 or +1 Outsider]',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  devilsAdvocate: {
    id: 'devilsAdvocate', name: "Devil's Advocate", type: 'minion', alignment: 'evil',
    ability: "Each night, choose a living player (different from last night): if executed tomorrow, they don't die.",
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  assassin: {
    id: 'assassin', name: 'Assassin', type: 'minion', alignment: 'evil',
    ability: 'Once per game, at night*, choose a player: they die, even if for some reason they could not.',
    firstNight: false, otherNights: true, hasNightChoice: true,
  },
  mastermind: {
    id: 'mastermind', name: 'Mastermind', type: 'minion', alignment: 'evil',
    ability: 'If the Demon is executed (ending the game), play continues secretly for 1 more day.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },

  // ── BAD MOON RISING — DEMONS ───────────────────────────────────────────────
  zombuul: {
    id: 'zombuul', name: 'Zombuul', type: 'demon', alignment: 'evil',
    ability: "Each night*, if no-one died today, choose a player: they die. You register as dead if you are not the Demon.",
    firstNight: false, otherNights: true, hasNightChoice: true,
  },
  pukka: {
    id: 'pukka', name: 'Pukka', type: 'demon', alignment: 'evil',
    ability: 'Each night, choose a player: they are poisoned. The previously poisoned player dies then becomes unpoisoned.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  shabaloth: {
    id: 'shabaloth', name: 'Shabaloth', type: 'demon', alignment: 'evil',
    ability: 'Each night*, choose 2 players: they die. You may choose a player that died tonight to not be dead.',
    firstNight: false, otherNights: true, hasNightChoice: true,
  },
  po: {
    id: 'po', name: 'Po', type: 'demon', alignment: 'evil',
    ability: "Each night*, choose a player: they die. If you chose no-one last night, choose 3 players tonight.",
    firstNight: false, otherNights: true, hasNightChoice: true,
  },

  // ── PREY — TOWNSFOLK ───────────────────────────────────────────────────────
  // Base (tier 0) abilities only — no tier 1/2/3 upgrade text exists yet. This is the locked v11
  // roster from PREY_SCRIPT_DESIGN.md (Bulwark/Cartographer/Custodian/Distiller in, Escort/Cloak/
  // Psychoscope/Analyst out). Real mechanics wired into gameLogic.ts/nightInfo.ts.
  technician: {
    id: 'technician', name: 'Technician', type: 'townsfolk', alignment: 'good',
    ability: 'Each night, choose a living player: either mint them a free neuromod, or secretly learn their exact current tier.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  psychologist: {
    id: 'psychologist', name: 'Psychologist', type: 'townsfolk', alignment: 'good',
    ability: 'Each night, choose 2 living players: learn whether they share the same alignment.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  overseer: {
    id: 'overseer', name: 'Overseer', type: 'townsfolk', alignment: 'good',
    ability: 'Each night, choose a player: they cannot be nominated tomorrow.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  volunteer: {
    id: 'volunteer', name: 'Volunteer', type: 'townsfolk', alignment: 'good',
    ability: "Once per game, choose to substitute yourself as the Nightmare's target instead of whoever it would naturally kill tonight.",
    firstNight: false, otherNights: true, hasNightChoice: true,
  },
  surveyor: {
    id: 'surveyor', name: 'Surveyor', type: 'townsfolk', alignment: 'good',
    ability: 'Each night, choose a living player: learn how many evil players are seated between the two of you (shorter arc).',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  recycler: {
    id: 'recycler', name: 'Recycler', type: 'townsfolk', alignment: 'good',
    ability: "Once per game, publicly choose a player: strip all of their installed tiers down to 0. The neuromods spent are lost, not refunded — the global tally drops by the full amount removed.",
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  operator: {
    id: 'operator', name: 'Operator', type: 'townsfolk', alignment: 'good',
    ability: "Your installed tier never counts as more than 1 for the Nightmare's targeting purposes.",
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  nullwave: {
    id: 'nullwave', name: 'Nullwave', type: 'townsfolk', alignment: 'good',
    ability: 'Each night, choose 2 living players: for the rest of that night, any ability that would target one of them targets the other instead.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  uplink: {
    id: 'uplink', name: 'Uplink', type: 'townsfolk', alignment: 'good',
    ability: 'Each night, choose a living player: learn the identities of everyone who targeted them with a night ability tonight.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  bulwark: {
    id: 'bulwark', name: 'Bulwark', type: 'townsfolk', alignment: 'good',
    ability: "Once per game, choose a player: the next time they'd die, they survive instead — but lose all installed tier progress, reset to 0.",
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  cartographer: {
    id: 'cartographer', name: 'Cartographer', type: 'townsfolk', alignment: 'good',
    ability: 'Each night, learn how many seats away, and in which direction, the current highest-tier living player is from you — without learning who it is.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  custodian: {
    id: 'custodian', name: 'Custodian', type: 'townsfolk', alignment: 'good',
    ability: "Each night, choose a player: they can't install anything tomorrow, but their next install costs 1 less neuromod.",
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  distiller: {
    id: 'distiller', name: 'Distiller', type: 'townsfolk', alignment: 'good',
    ability: 'Each night, choose a player: they become drunk until dusk.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },

  // ── PREY — OUTSIDERS ───────────────────────────────────────────────────────
  transfusion: {
    id: 'transfusion', name: 'Transfusion', type: 'outsider', alignment: 'good',
    ability: 'If you die (day or night), the Nightmare may choose 2 living players (not including itself) and swap their character tokens — they trade roles, and alignment goes with the role.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  malfunction: {
    id: 'malfunction', name: 'Malfunction', type: 'outsider', alignment: 'good',
    ability: 'You think you have a real Townsfolk ability, but it does nothing — every result you\'d get is plausible-looking but entirely fake.',
    firstNight: false, otherNights: false, hasNightChoice: false,
  },
  cryptographer: {
    id: 'cryptographer', name: 'Cryptographer', type: 'outsider', alignment: 'good',
    ability: "At the start of the game, one other random living player is secretly marked. Once per game, you may guess who it is: correct — you privately learn the Nightmare's identity; wrong — you're privately given a false identity instead.",
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  recoded: {
    id: 'recoded', name: 'Recoded', type: 'outsider', alignment: 'good',
    ability: 'Once per game, at night, choose a dead player: you become that player\'s role and alignment for the rest of the game. Until then, you have no ability at all.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },

  // ── PREY — MINIONS ─────────────────────────────────────────────────────────
  weaver: {
    id: 'weaver', name: 'Weaver', type: 'minion', alignment: 'evil',
    ability: 'Each night, force-install a neuromod into a chosen player without their consent (raises the global tally).',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  mimic: {
    id: 'mimic', name: 'Mimic', type: 'minion', alignment: 'evil',
    ability: 'At setup, secretly adds 0-2 extra Outsiders to the game. Each night, choose a living Townsfolk role currently in play: until changed, any info ability that would reveal your true identity instead shows that role.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },
  telepath: {
    id: 'telepath', name: 'Telepath', type: 'minion', alignment: 'evil',
    ability: 'Each night, choose a living player who has an active targeted night ability: you secretly choose their target for them instead of them choosing it.',
    firstNight: false, otherNights: true, hasNightChoice: true,
  },
  phantom: {
    id: 'phantom', name: 'Phantom', type: 'minion', alignment: 'evil',
    ability: 'Each night, choose a player still at tier 0 (never installed): poison them for the night — their ability, if any, fails or gives false information.',
    firstNight: true, otherNights: true, hasNightChoice: true,
  },

  // ── PREY — DEMON ───────────────────────────────────────────────────────────
  nightmare: {
    id: 'nightmare', name: 'The Nightmare', type: 'demon', alignment: 'evil',
    // Real rule: auto-targets whichever living player holds the highest EFFECTIVE installed tier
    // (Operator's passive cap applied). No free choice — hasNightChoice stays true only so the
    // generic actor/prompt machinery can surface a picker on the rare night there's a genuine tie
    // (see buildNightActors/computeAllNightInfo's nightmare-specific branches).
    ability: 'Each night, automatically kills whichever living player holds the highest installed tier. Strength scales with the global neuromod tally.',
    firstNight: false, otherNights: true, hasNightChoice: true,
  },
}

// ── TROUBLE BREWING ────────────────────────────────────────────────────────────
export const TOWNSFOLK: RoleId[] = [
  'washerwoman','librarian','investigator','chef','empath',
  'fortuneTeller','undertaker','monk','ravenkeeper','virgin',
  'slayer','soldier','mayor',
]
export const OUTSIDERS: RoleId[] = ['butler','drunk','recluse','saint']
export const MINIONS: RoleId[] = ['poisoner','spy','scarletWoman','baron']
export const DEMONS: RoleId[] = ['imp']

// ── BAD MOON RISING ────────────────────────────────────────────────────────────
export const BMR_TOWNSFOLK: RoleId[] = [
  'grandmother','sailor','chambermaid','exorcist','innkeeper',
  'gambler','soothsayer','courtier','professor','minstrel',
  'teaLady','pacifist','fool',
]
export const BMR_OUTSIDERS: RoleId[] = ['tinker','moonchild','goon','lunatic']
export const BMR_MINIONS: RoleId[] = ['godfather','devilsAdvocate','assassin','mastermind']
export const BMR_DEMONS: RoleId[] = ['zombuul','pukka','shabaloth','po']

// ── PREY ───────────────────────────────────────────────────────────────────────
export const PREY_TOWNSFOLK: RoleId[] = [
  'technician','psychologist','overseer','volunteer','surveyor',
  'recycler','operator','nullwave','uplink','bulwark',
  'cartographer','custodian','distiller',
]
export const PREY_OUTSIDERS: RoleId[] = ['transfusion','malfunction','cryptographer','recoded']
export const PREY_MINIONS: RoleId[] = ['weaver','mimic','telepath','phantom']
export const PREY_DEMONS: RoleId[] = ['nightmare']

export function getRoleArrays(script: BotcScript) {
  switch (script) {
    case 'badMoonRising':
      return { townsfolk: BMR_TOWNSFOLK, outsiders: BMR_OUTSIDERS, minions: BMR_MINIONS, demons: BMR_DEMONS }
    case 'prey':
      return { townsfolk: PREY_TOWNSFOLK, outsiders: PREY_OUTSIDERS, minions: PREY_MINIONS, demons: PREY_DEMONS }
    default:
      return { townsfolk: TOWNSFOLK, outsiders: OUTSIDERS, minions: MINIONS, demons: DEMONS }
  }
}

