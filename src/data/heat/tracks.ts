// Heat tracks, read from photos of the printed boards (2026-11-16; notes in docs/games/heat.md). Convention: space 1 is
// the first space after the finish line; a corner's `at` is the first space after its line. Counts and positions are
// certain, and the corner limits were confirmed by the user (USA 7, 3, 3, 2; GB 10, 6, 5, 4, 3); the positions and the 2 laps are likely, so `confirmed`
// stays false until the user checks them against the board. The laps come from the board's lap panel. The paths are traced from the board photos.
import type { HeatTrack } from '../../types/heatData'

export const HEAT_TRACKS: Record<'usa' | 'gb', HeatTrack> = {
  usa: {
    id: 'usa', name: 'USA', spaces: 69, laps: 2, heat: 6, stress: 3, confirmed: false,
    corners: [{ at: 13, limit: 7, name: 'Turn One' }, { at: 34, limit: 3, name: 'Dust Bend' }, { at: 50, limit: 3, name: 'The U-Turn' }, { at: 58, limit: 2, name: 'The Hairpin' }],
    // traced from the real board photo: a long hairpin finger up the left, a diagonal back, a big bottom straight
    path: [[77, 104], [80, 123], [71, 139], [55, 146], [31, 147], [11, 139], [9, 79], [11, 19], [24, 13], [38, 22], [57, 38], [76, 51], [88, 63], [92, 74], [86, 79], [69, 72], [54, 64], [34, 68], [50, 80], [64, 92]],
  },
  gb: {
    id: 'gb', name: 'Great Britain', spaces: 63, laps: 2, heat: 6, stress: 3, confirmed: false,
    corners: [{ at: 16, limit: 10, name: 'The Sweep' }, { at: 31, limit: 6, name: 'Far Corner' }, { at: 38, limit: 5, name: 'The S' }, { at: 44, limit: 4, name: 'Lake Hairpin' }, { at: 49, limit: 3, name: 'The Loop' }],
    // traced from the real board photo: an outer loop with a serpentine pushed up from the bottom
    path: [[91, 36], [93, 76], [92, 116], [80, 142], [56, 150], [30, 144], [10, 126], [18, 108], [38, 104], [58, 94], [64, 80], [54, 68], [38, 66], [22, 56], [12, 40], [16, 22], [38, 10], [68, 10], [86, 20]],
  },
}
