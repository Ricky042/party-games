// Tend's own look: "the farm ledger". A dark field-green table with a faint graph grid, and the game's paper on it:
// cream ledger sheets ruled in green, inked in dark green, boxes crossed out in pencil. Hue 170 matches the lamp that
// themes Home and Create room (design/games.ts); the game's screens use these instead of the shared lamp.
export const TEND = {
  field: '#0E241B',        // the table
  fieldLine: '#17382B',    // the graph grid on it
  fieldRaised: '#163429',  // a panel on the table. Chalk-ish text on it: paperText 11.9
  fieldEdge: '#23503F',    // its rim
  paper: '#EFE7CF',        // the ledger sheet. ink 12.4 · inkSoft 6.0
  paperShade: '#E0D6B6',   // a pressed or ruled area of it
  paperRule: '#BFD0B9',    // the ruled lines (non-text)
  ink: '#1B2A21',
  inkSoft: '#46574B',
  leaf: '#2D7A4F',         // a planted square (non-text on paper)
  leafDeep: '#1F5C3B',     // button ground. paper on it 7.9
  soil: '#B79F6B',         // tilled soil, striped at low alpha
  mint: '#61D7B2',         // accent on the field (9.0 on field)
  mintDim: '#2F8F74',
  paperText: '#F2EEDF',    // text on the field
  paperTextSoft: '#A9C2B5',// secondary text on the field (6.6)
  warn: '#FFB4A6',
  you: '#F6DC2E',          // the Highlighter plate, as on every paper surface
  youEdge: '#B49E10',
} as const

export const TEND_FONT = {
  display: "'Bodoni Moda', Georgia, serif",
  ui: "'Figtree', system-ui, sans-serif",
  hand: "'Recursive', 'Figtree', system-ui, sans-serif", // casual axis on: the pencil
} as const

export const HAND_VARIATION = "'CASL' 1, 'MONO' 0"

export const SAFE_TOP = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'
export const SAFE_BOTTOM = 'var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'
