// Heat tracks, read from photos of the printed boards (2026-11-16; notes in docs/games/heat.md). Convention: space 1 is
// the first space after the finish line; a corner's `at` is the first space after its line. Counts and positions are
// certain; the limits on the rotated circles (USA 4 and 3, GB 4 and 3) are likely, so `confirmed` stays false until the
// user checks them against the board. The laps (2) come from the board's lap panel. The paths are our own drawings.
import type { HeatTrack } from '../../types/heatData'

export const HEAT_TRACKS: Record<'usa' | 'gb', HeatTrack> = {
  usa: {
    id: 'usa', name: 'USA', spaces: 69, laps: 2, heat: 6, stress: 3, confirmed: false,
    corners: [{ at: 13, limit: 4, name: 'Turn One' }, { at: 34, limit: 3, name: 'Dust Bend' }, { at: 50, limit: 3, name: 'The U-Turn' }, { at: 58, limit: 2, name: 'The Hairpin' }],
    path: [[50, 14], [82, 20], [90, 50], [74, 78], [86, 110], [60, 146], [26, 140], [14, 104], [30, 76], [14, 48], [26, 22]],
  },
  gb: {
    id: 'gb', name: 'Great Britain', spaces: 63, laps: 2, heat: 6, stress: 3, confirmed: false,
    corners: [{ at: 16, limit: 10, name: 'The Sweep' }, { at: 31, limit: 9, name: 'Far Corner' }, { at: 38, limit: 5, name: 'The S' }, { at: 44, limit: 4, name: 'Lake Hairpin' }, { at: 49, limit: 3, name: 'The Loop' }],
    path: [[28, 16], [74, 14], [88, 40], [64, 62], [88, 92], [72, 130], [40, 148], [14, 122], [34, 94], [12, 66], [22, 38]],
  },
}
