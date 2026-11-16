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
    // traced from the real board photo: the outer loop, and inside it the S: up the right of the grass to a hairpin (the 5), back
    // along the top to a second turn at the left (the 4), then back down the middle to a last hairpin (the 3) and out along the diagonal
    path: [[65, 14], [77, 17], [84, 26], [90, 36], [90, 90], [88, 128], [78, 141], [53, 147], [33, 144], [20, 135], [13, 118], [17, 108], [31, 106], [45, 108], [56, 108], [63, 101], [64, 88], [62, 68], [60, 54], [53, 46], [46, 47], [42, 56], [42, 66], [40, 73], [33, 81], [25, 79], [22, 70], [22, 56], [28, 42], [38, 24], [52, 16]],
  },
}
