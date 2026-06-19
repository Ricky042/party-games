export const FA_CATEGORIES: Record<string, string[]> = {
  'Animals': [
    'Dog', 'Cat', 'Elephant', 'Penguin', 'Giraffe', 'Tiger', 'Dolphin',
    'Eagle', 'Frog', 'Panda', 'Octopus', 'Wolf', 'Flamingo', 'Crab',
  ],
  'Food & Drink': [
    'Pizza', 'Sushi', 'Hamburger', 'Ice Cream', 'Taco', 'Ramen', 'Cake',
    'Sandwich', 'Hot Dog', 'Donut', 'Coffee', 'Croissant', 'Boba Tea',
  ],
  'Places': [
    'Beach', 'Mountain', 'Castle', 'City Skyline', 'Forest', 'Desert',
    'Volcano', 'Jungle', 'Cave', 'Lighthouse', 'Waterfall', 'Space Station',
  ],
  'Objects': [
    'Car', 'Guitar', 'Bicycle', 'Robot', 'Rocket', 'Ship', 'Clock',
    'Umbrella', 'Telescope', 'Lantern', 'Sword', 'Hot Air Balloon',
  ],
  'Activities': [
    'Swimming', 'Dancing', 'Cooking', 'Surfing', 'Climbing', 'Fishing',
    'Painting', 'Running', 'Flying', 'Juggling', 'Yoga', 'Snowboarding',
  ],
  'Fantasy': [
    'Dragon', 'Unicorn', 'Wizard', 'Ghost', 'Mermaid', 'Vampire', 'Fairy',
    'Alien', 'Zombie', 'Knight', 'Witch', 'Phoenix', 'Treasure Chest',
  ],
}

export function randomWord(): { category: string; word: string } {
  const cats = Object.keys(FA_CATEGORIES)
  const category = cats[Math.floor(Math.random() * cats.length)]
  const words = FA_CATEGORIES[category]
  const word = words[Math.floor(Math.random() * words.length)]
  return { category, word }
}
