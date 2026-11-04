// Each hero's colours for table talk (final_A/dc-chat §9): a dark tone (names by day, and in bubbles) at 4.5:1 or better
// on the card colour, and a light one (names at night, and the name tag under an emote) on the night band. The handoff
// gives 13; Doctor Fate, Detective Chimp, Man-Bat and Justice League Dark's Wonder Woman were picked the same way, and
// design confirmed them (#238).
import { ART_IMAGES } from '../artImages'
import { RW_TALK_COLORS } from './rwEmotes'

const COLORS: Record<string, [dark: string, light: string]> = {
  cyborg: ['#3f6475', '#a8c4cf'],
  batman: ['#3e4a66', '#aab8da'],
  wonderWoman: ['#a8242a', '#f08a7e'],
  flash: ['#b0401a', '#f2a07a'],
  greenLantern: ['#2b7a30', '#8fd36a'],
  superman: ['#1f5fb0', '#8fb8f0'],
  aquaman: ['#9a5a00', '#f0b35a'],
  swampThingJld: ['#3d7a2a', '#8fcf7a'],
  zatanna: ['#9b2f86', '#e48ad0'],
  johnConstantineCharacter: ['#8a6420', '#e0b36a'],
  madameXanaduCharacter: ['#5b3fa0', '#b49ae8'],
  ragman: ['#7a5a36', '#c9a27a'],
  deadmanCharacter: ['#aa3333', '#e57373'],
  // picked here, the same way
  wonderWomanCharacter: ['#a8242a', '#f08a7e'],
  doctorFate: ['#7a5a00', '#e8c45a'],
  doctorFateLordOfOrder: ['#7a5a00', '#e8c45a'],
  detectiveChimpCharacter: ['#8a4a1c', '#e9a670'],
  manBatCharacter: ['#5b4870', '#b9a5d4'],
  // the Rework's masked rookies, by seat (design_handoff_rework/README.md §4)
  ...RW_TALK_COLORS,
}

/** A hero's name colour: `dark` by day and in bubbles, `light` at night and on the name tag. */
export function heroTone(hero: string | undefined, which: 'dark' | 'light'): string {
  const c = hero ? COLORS[hero] : undefined
  return c ? c[which === 'dark' ? 0 : 1] : which === 'dark' ? '#2b2119' : '#f6eedb'
}

/** The hero's card picture (the disc's), for the stand-in emote. */
export function heroArtUrl(hero: string | undefined): string | undefined {
  return hero && ART_IMAGES.has(hero) ? import.meta.env.BASE_URL + 'dc-art/' + hero + '.webp' : undefined
}
