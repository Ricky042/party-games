import { RoleDefinition, RoleId } from '../types/game'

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
}

export const TOWNSFOLK: RoleId[] = [
  'washerwoman','librarian','investigator','chef','empath',
  'fortuneTeller','undertaker','monk','ravenkeeper','virgin',
  'slayer','soldier','mayor',
]

export const OUTSIDERS: RoleId[] = ['butler','drunk','recluse','saint']
export const MINIONS: RoleId[] = ['poisoner','spy','scarletWoman','baron']
export const DEMONS: RoleId[] = ['imp']

export function getRoleColor(type: string): string {
  switch (type) {
    case 'townsfolk': return 'role-badge-townsfolk'
    case 'outsider':  return 'role-badge-outsider'
    case 'minion':    return 'role-badge-minion'
    case 'demon':     return 'role-badge-demon'
    default:          return ''
  }
}
