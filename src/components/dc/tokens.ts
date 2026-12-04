// Newsstand tokens. Hex values are sRGB conversions of the OKLCH originals (in comments).
import type { CardType } from './types';

// The ink, paper, card and muted tones are custom properties with Newsstand's value as the fallback: the Rework's Direct
// Edition (rework/theme.tsx) sets them for its own screens, so the shared pieces (the frame, bars, sheets, the log, the
// takeovers, the motion layer) take its tones; nothing sets them for the base set or Justice League Dark.
export const color = {
  ink: 'var(--dc-ink, #2b2119)',
  newsprint: 'var(--dc-newsprint, #eee0c4)', // oklch(.91 .04 84)
  card: 'var(--dc-card, #f6eedb)',
  white: '#ffffff',
  gold: '#f4cd4b', // oklch(.86 .15 92)
  hint: '#35c2ff', // the Champion hint's strip and the ring on what it would do: nothing else on the table is this blue
  alarm: '#d02d27', // oklch(.56 .2 28)
  alarmDark: '#c51f1c', // oklch(.53 .2 28)
  stamp: '#b30006', // oklch(.48 .2 28)
  villainBanner: '#8c3287', // oklch(.48 .16 330)
  muted: 'var(--dc-muted, #5a4a3a)',
  mutedOnInk: 'var(--dc-muted-on-ink, #e1d6c2)', // oklch(.88 .03 84)
  // Blackest Night (design_handoff_blackest_night SPEC §1): Rise, the Black Lantern side and its moments. Light is for
  // ink grounds only; deep is decoration (the flip's second ray shade, a Black Lantern side's fallback picture).
  lantern: '#5d3fa8',
  lanternLight: '#b9a6f0',
  // Madness's tag (final_A/dc-pass, Round B 14)
  madness: '#a8173c',
  lanternDeep: '#3a2a5e',
  misregCyan: 'rgba(59,172,218,.7)',
  misregMagenta: 'rgba(222,65,129,.55)',
} as const;

/** Each card type's colour (the user's choice, both sets, #168): heroes blue, villains red, Super Powers orange,
 *  Locations pink, Equipment grey, Weaknesses green, Starters yellow. Type marks and pictureless art use it. */
export const typeColor: Record<CardType, string> = {
  hero: "#1c7abb",
  villain: "#cf2e2e",
  superPower: "#ea8a1f",
  equipment: "#8a8c90",
  location: "#d6559a",
  starter: "#e8c22e",
  weakness: "#3f9a4a",
  none: "#c5bdb0"
};

/** A solid shade of each type's colour: the ground of a card face, at every size. Light enough for ink text. */
export const typeTint: Record<CardType, string> = {
  hero: "#9fc6e6",
  villain: "#eca69e",
  superPower: "#f5bb7c",
  equipment: "#c3c1bc",
  location: "#eeabcb",
  starter: "#f0d677",
  weakness: "#a9d49c",
  none: "#e6dcc6"
};

export const typeLabel: Record<CardType, string> = {
  hero: 'Hero', villain: 'Villain', superPower: 'Super Power', equipment: 'Equipment',
  location: 'Location', starter: 'Starter', weakness: 'Weakness', none: '',
};

export const font = {
  /** names, labels, buttons, numbers: Bangers; the Rework's Direct Edition sets its own face (Barlow Condensed 800 italic) */
  display: "var(--dc-display, 'Bangers'), system-ui, sans-serif",
  body: "'Archivo Narrow', system-ui, sans-serif",
  /** sound words and takeover shouts (INCOMING!, THE END): Bangers in every edition */
  shout: "'Bangers', system-ui, sans-serif",
} as const;

export const size = {
  roomCode: 96, alarm: 60, theEnd: 66, reveal: 42, fullName: 36, zoomName: 28, screenTitle: 26,
  button: 23, label: 18, tileName: 17, rowName: 19, miniName: 13,
  costTile: 20, costRow: 25, costFull: 31,
  rulesTile: 14, rulesRow: 12, rulesSheet: 14, rulesFull: 19, meta: 11, metaMin: 10.5,
} as const;

export const space = { safeTop: 52, edge: 12, block: 10, grid: 7, row: 6, barTop: 10, barBottom: 40, barHeight: 102 } as const;

export const radius = { mini: 4, tile: 5, button: 6, cover: 8, sheet: 12, pill: 20 } as const;

export const border = { tile: 2, major: 2.5, cover: 3 } as const;

export const shadow = {
  tile: '2px 2px 0 ' + color.ink,
  major: '3px 3px 0 ' + color.ink,
  caption: '4px 4px 0 ' + color.ink,
  coverOnDark: '6px 6px 0 #000',
  stack: '2px 2px 0 ' + color.card + ', 4px 4px 0 ' + color.ink,
} as const;

export const misregShadow = '-2px 0 0 ' + color.misregCyan + ', 2px 1px 0 ' + color.misregMagenta;

/** Screen grounds. */
export const ground = {
  newsprint: { background: color.newsprint, backgroundImage: 'var(--dc-paper-screen, radial-gradient(rgba(43,33,25,.07) 1px, transparent 1.3px))', backgroundSize: 'var(--dc-paper-size, 4px 4px)' },
  ink: { background: color.ink, backgroundImage: 'var(--dc-ink-screen, radial-gradient(rgba(246,238,219,.07) 1.2px, transparent 1.5px))', backgroundSize: 'var(--dc-ink-size, 5px 5px)' },
} as const;

/** Conic rays in two shades, alternating 8 deg wedges. */
export const rays = (a: string, b: string, at = '50% 50%') =>
  'repeating-conic-gradient(from -4deg at ' + at + ', ' + a + ' 0deg 8deg, ' + b + ' 8deg 16deg)';

/** Halftone of ink dots at 30%, masked clear in the middle. Spread onto an absolutely positioned layer. */
export const halftone = (dot = 4) => ({
  backgroundImage: 'radial-gradient(circle, rgba(43,33,25,.3) 1.3px, transparent 1.6px)',
  backgroundSize: dot + 'px ' + dot + 'px',
  WebkitMaskImage: 'radial-gradient(circle at 50% 50%, transparent 30%, #000 85%)',
  maskImage: 'radial-gradient(circle at 50% 50%, transparent 30%, #000 85%)',
});

/** Justice League Dark's night edition of Newsstand (final_A/dc-jld/README.md §1): an ink ground and one new colour
 *  family, mystic, which always means Seal, the score pile, Transform, or a borrowed or magical thing. */
export const night = {
  ground: '#2b2119',
  band: '#140f0b',
  bar: '#0e0a07',
  mystic: '#8fd3d0',
  mysticDeep: '#10606c',
  mysticSoft: '#d5efed',
  /** a Transformed card's ground at every size, and its black text box in full */
  tfCard: '#16110d',
  tfBox: '#0b0806',
} as const;

/** What's drawn straight on the screen's ground (not on a card): the frame sets these for the night edition. */
export const onGround = {
  muted: 'var(--dc-ground-muted, ' + color.muted + ')',
  dash: 'var(--dc-ground-dash, rgba(43,33,25,.45))',
  bar: 'var(--dc-bar, ' + color.ink + ')',
} as const;

// ── Saltroad's skin (docs/games/dc-saltroad.md) ──────────────────────────────────────────────────────────────────
// Sand and bone grounds, indigo night for the ink, gold leaf, lapis. setDcSkin('salt') puts them on the page's
// custom properties and over `color`'s plain values (kept first, so 'dc' puts them back), and renames the card types
// and the table's words. view.ts's setWolView calls it, so a past game drawn over this one puts its own back.
export const SALT_COLOR = {
  '--dc-ink': '#1e2140', '--dc-newsprint': '#e8d9b8', '--dc-card': '#f4ead3', '--dc-muted': '#5c5470', '--dc-muted-on-ink': '#ddd3bd',
  gold: '#d9a63a', lapis: '#2f4f9e',
} as const;
const DC_PLAIN = { gold: color.gold };
const DC_TYPES = { ...typeLabel };
const SALT_TYPES: Partial<Record<CardType, string>> = { hero: 'Wayfarer', villain: 'Outlaw', superPower: 'Rite', equipment: 'Wares', location: 'Oasis', starter: 'Starter', weakness: 'Thirst' };
/** The table's words, by the engine's name: what Saltroad calls them. */
export const SALT_WORDS: Record<string, string> = {
  POWER: 'WATER', Power: 'Water', VP: 'LEGEND', 'LINE-UP': 'BAZAAR', 'Line-Up': 'Bazaar', 'SUPER-VILLAIN': 'CALAMITY', 'Super-Villain': 'Calamity',
  'SUPER-VILLAINS': 'CALAMITIES', 'NEXT SUPER-VILLAIN': 'NEXT CALAMITY', Weakness: 'Thirst', 'No Weaknesses left': 'No Thirst left', 'Main deck': 'Road', 'main deck': 'Road', 'VICTORY POINT': 'WATERSKIN', 'MAIN DECK': 'ROAD', CRYPT: 'TOMB', Crypt: 'Tomb', COMMANDER: 'CARAVAN MASTER',
  'First Appearance': 'Rising', 'FIRST APPEARANCE': 'RISING', 'While on top': 'While risen', 'Super-Villain bonus': 'Calamity bonus',
};
let skin: 'dc' | 'salt' = 'dc';
export const dcSkin = () => skin;
/** A table word in the skin on screen (the engine's own word in War of Light and the base set). */
export const dcWord = (w: string): string => (skin === 'salt' ? SALT_WORDS[w] ?? w : w);
export function setDcSkin(next: 'dc' | 'salt') {
  if (next === skin) return;
  skin = next;
  const salt = next === 'salt';
  const root = typeof document !== 'undefined' ? document.documentElement : null;
  for (const [k, v] of Object.entries(SALT_COLOR)) if (k.startsWith('--')) { if (salt) root?.style.setProperty(k, v); else root?.style.removeProperty(k) }
  if (root) { if (salt) root.dataset.dcSkin = 'salt'; else delete root.dataset.dcSkin }
  (color as { gold: string }).gold = salt ? SALT_COLOR.gold : DC_PLAIN.gold;
  Object.assign(typeLabel, salt ? { ...DC_TYPES, ...SALT_TYPES } : DC_TYPES);
}
