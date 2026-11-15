// Tend: the 27 season-end objective cards (9 per season). Transcribed from photos of the user's physical copy.
import type { TendObjectiveCard } from '../../types/tendData'

export const OBJECTIVE_CARDS: TendObjectiveCard[] = [
  // Season 1 End
  { id: 'obj-s1-left-sampler', name: 'Left Sampler', season: 1, text: 'Gain 6 points for each different type of good in stall 1 of your cargo manifest.', points: '6 points for each different type of good in stall 1', confidence: 'sure' },
  { id: 'obj-s1-socialite', name: 'Socialite', season: 1, text: 'Gain 3 points for each neighbor request completed.', points: '3 points for each neighbor request completed', confidence: 'sure' },
  { id: 'obj-s1-edges', name: 'Edges', season: 1, text: 'Gain 2 points for every edge covered by goods in your cargo manifest.', points: '2 points for every edge covered by goods in the cargo manifest', confidence: 'sure' },
  { id: 'obj-s1-medal-bonus', name: 'Medal Bonus', season: 1, text: 'Gain 5 points for each medal you have.', points: '5 points for each medal', confidence: 'sure' },
  { id: 'obj-s1-spacer', name: 'Spacer', season: 1, text: 'Gain 4 points for each empty area in your cargo manifest of size 1.', points: '4 points for each empty area of size 1 in the cargo manifest', confidence: 'sure' },
  { id: 'obj-s1-cruncher', name: 'Cruncher', season: 1, text: 'Gain 4 points for each energy bar collected.', points: '4 points for each energy bar collected', confidence: 'sure' },
  { id: 'obj-s1-clearer', name: 'Clearer', season: 1, text: 'Gain 2 points for each space cleared in the woods and mine.', points: '2 points for each space cleared in the woods and mine', confidence: 'sure' },
  { id: 'obj-s1-wide-spacer', name: 'Wide Spacer', season: 1, text: 'Gain 5 points for each empty area in your cargo manifest of size 2.', points: '5 points for each empty area of size 2 in the cargo manifest', confidence: 'sure' },
  { id: 'obj-s1-loner', name: 'Loner', season: 1, text: 'Gain 3 points for each good in your cargo manifest of size 1.', points: '3 points for each good of size 1 in the cargo manifest', confidence: 'sure' },
  // Season 2 End
  { id: 'obj-s2-cross-over', name: 'Cross Over', season: 2, text: 'Gain 4 points for each good that is in 2 different stalls of your cargo manifest.', points: '4 points for each good that spans 2 different stalls', confidence: 'sure' },
  { id: 'obj-s2-minimalist', name: 'Minimalist', season: 2, text: 'Gain 6 points for each empty area in your cargo manifest of size 3.', points: '6 points for each empty area of size 3 in the cargo manifest', confidence: 'sure' },
  { id: 'obj-s2-moderate', name: 'Moderate', season: 2, text: 'Gain 4 points for each good in your cargo manifest of size 3.', points: '4 points for each good of size 3 in the cargo manifest', confidence: 'sure' },
  { id: 'obj-s2-center-sampler', name: 'Center Sampler', season: 2, text: 'Gain 3 points for each different type of good in stall 2 of your cargo manifest.', points: '3 points for each different type of good in stall 2', confidence: 'sure' },
  { id: 'obj-s2-animal-handler', name: 'Animal Handler', season: 2, text: 'Gain 5 points for each animal type owned and fishing spot unlocked.', points: '5 points for each animal type owned and each fishing spot unlocked', confidence: 'sure' },
  { id: 'obj-s2-organizer', name: 'Organizer', season: 2, text: 'Gain 8 points for each completely filled column in your cargo manifest.', points: '8 points for each completely filled column in the cargo manifest', confidence: 'sure' },
  { id: 'obj-s2-merit-earner', name: 'Merit Earner', season: 2, text: 'Gain 5 points for each badge you have.', points: '5 points for each badge', confidence: 'sure' },
  { id: 'obj-s2-shrimp', name: 'Shrimp', season: 2, text: 'Gain 4 points for each good in your cargo manifest of size 2.', points: '4 points for each good of size 2 in the cargo manifest', confidence: 'sure' },
  { id: 'obj-s2-borders', name: 'Borders', season: 2, text: 'Gain 15 points for filling the left and right edges of the cargo manifest.', points: '15 points once, if the left and right edges of the cargo manifest are filled', confidence: 'sure' },
  // Season 3 End
  { id: 'obj-s3-righty', name: 'Righty', season: 3, text: 'Gain 20 points by completely filling stall 3 of your cargo manifest.', points: '20 points once, if stall 3 is completely filled', confidence: 'sure' },
  { id: 'obj-s3-variety-pack', name: 'Variety Pack', season: 3, text: 'Gain 12 points for each stall that has every type of good.', points: '12 points for each stall that holds every type of good', confidence: 'sure' },
  { id: 'obj-s3-true-friend', name: 'True Friend', season: 3, text: 'Gain 10 points for each fully completed neighbor track.', points: '10 points for each fully completed neighbor track', confidence: 'sure' },
  { id: 'obj-s3-centrist', name: 'Centrist', season: 3, text: 'Gain 20 points by completely filling stall 2 of your cargo manifest.', points: '20 points once, if stall 2 is completely filled', confidence: 'sure' },
  { id: 'obj-s3-biggen', name: 'Biggen', season: 3, text: 'Gain 4 points for each good in your cargo manifest of size 4+.', points: '4 points for each good of size 4 or more in the cargo manifest', confidence: 'sure' },
  { id: 'obj-s3-cargo-master', name: 'Cargo Master', season: 3, text: 'Gain 8 points for each completely filled row in your cargo manifest.', points: '8 points for each completely filled row in the cargo manifest', confidence: 'sure' },
  { id: 'obj-s3-lefty', name: 'Lefty', season: 3, text: 'Gain 20 points by completely filling stall 1 of your cargo manifest.', points: '20 points once, if stall 1 is completely filled', confidence: 'sure' },
  { id: 'obj-s3-packed', name: 'Packed', season: 3, text: 'Gain 20 points for filling all edges of the cargo manifest.', points: '20 points once, if all edges of the cargo manifest are filled', confidence: 'sure' },
  { id: 'obj-s3-seasoned-worker', name: 'Seasoned Worker', season: 3, text: 'Score 1 point for every level unlocked in mining and chopping.', points: '1 point for every level unlocked in mining and chopping', confidence: 'sure' },
]
