// Wingspan Pocket's words on screen: the goals in Pokémon terms (type group instead of beak, height instead of wingspan).
// Order matches WINGSPAN_GOALS and GOAL_TESTS.
export const GOAL_WORDS: string[] = [
  'Water, Flying or Bug type',
  'any other type (not Water, Flying or Bug)',
  'worth even points (0, 2, 4, 6)',
  'worth odd points (1, 3, 5, 7)',
  'Lure or any item in its cost',
  'Berry or any item in its cost',
  'Honey in its cost',
  'egg room left (not full)',
  'egg limit of exactly 1',
  'Rare Candy or any item in its cost',
  'Apricorn or any item in its cost',
  'worth more points than every Pokémon to its left',
  'taller than every Pokémon to its left',
  'at least 1 XP card trained',
  'height 50 cm or less',
  'height 66 cm or more',
  'worth 3 points or fewer',
  'worth 4 points or more',
]

export const goalWords = (goal: number): string => GOAL_WORDS[goal] ?? 'a goal'

export const initialOf = (name: string): string => (name.trim().charAt(0) || '?').toUpperCase()
