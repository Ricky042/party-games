// src/data/whatsNew.ts — the app-wide changelog ("What's new" on Home). Written by hand at ship time, for players.
// Not the per-game Helper news (src/helper/content/*): that card stays inside Tend, DC and War of Light.
// Rules for adding an entry are in docs/whats-new.md; src/data/whatsNew.test.ts checks the shape.

/** A game's id from GAMES (games.ts), or 'app' for app-wide changes (Home, the You sheet, sound settings). */
export type ReleaseGame = 'app' | string

/** 'game' a new game · 'cards' new cards, roles or locations · 'buff' / 'nerf' / 'gone' balance · 'feature' something new
 *  you can do · 'look' a redraw · 'sound' sound and vibration · 'fix' it works better. */
export type ReleaseKind = 'game' | 'cards' | 'buff' | 'nerf' | 'gone' | 'feature' | 'look' | 'sound' | 'fix'

export interface ReleaseItem {
  game: ReleaseGame
  /** a set or script inside the game: 'War of Light', 'Bad Moon Rising' */
  set?: string
  kind: ReleaseKind
  /** one line at 375 wide: at most 48 characters */
  title: string
  /** at most 140 characters, plain words, no internals */
  text?: string
  /** how many this item counts for in the overview (one item "12 Black Lantern cards" = 12). Default 1. */
  count?: number
}

/** A big number tile at the top of a release, chosen by hand. */
export interface ReleaseStat { game: ReleaseGame; n: string; label: string }

export interface Release {
  /** 1, 2, 3…: strictly increasing, never reused or renumbered. This is what `pg-whatsnew-seen` compares. */
  id: number
  /** YYYY-MM-DD, the ship date */
  date: string
  /** at most 32 characters */
  title: string
  /** one sentence under the title */
  lead?: string
  /** 0 to 3 big tiles. Left out: the overview makes its own from the counts. */
  stats?: ReleaseStat[]
  items: ReleaseItem[]
}

/** Newest first. */
export const RELEASES: Release[] = [
  {
    id: 4, date: '2026-11-24', title: 'War of Light: Delirium X',
    lead: 'Delirium now names its own number, every Defense draws a card, and Tide is now Mill.',
    stats: [
      { game: 'dc', n: '7', label: 'Defenses now draw' },
      { game: 'dc', n: '10', label: 'easier Delirium cards' },
      { game: 'dc', n: '15', label: 'cards renamed to Mill' },
    ],
    items: [
      { game: 'dc', set: 'War of Light', kind: 'feature', title: 'Delirium X', text: 'Each card names its number: X or more card types in your discard pile and Crypt. 3 on cheap cards, 4 on big ones.' },
      { game: 'dc', set: 'War of Light', kind: 'buff', title: 'Cheap Violet payoffs', count: 10, text: 'Delirium 4 → 3 on ten Violet cards.' },
      { game: 'dc', set: 'War of Light', kind: 'buff', title: 'Defenses draw a card', count: 7, text: 'Grave Chill, Laira, Entity’s Grace, Trickster, Foresight, Sapphire Gaze and Violet Shield replace themselves.' },
      { game: 'dc', set: 'War of Light', kind: 'buff', title: 'Dredge and Tithe cards', count: 5, text: '+1 Power on Dark Summons, Death’s Embrace, Skallox and the Red and White Lantern Rings.' },
      { game: 'dc', set: 'War of Light', kind: 'nerf', title: 'Black Lantern Ring', text: '+2 Power becomes +1: it was a free card.' },
      { game: 'dc', set: 'War of Light', kind: 'feature', title: 'Tide is now Mill', count: 15, text: 'Same rule, a new name, on fifteen cards.' },
    ],
  },
  {
    id: 3, date: '2026-11-22', title: 'Every game sounds like itself',
    lead: '7 Wonders Duel and the DC Deck-Building Game get their own sound, music and vibration, and Duel gets a bot to play against.',
    stats: [
      { game: 'dc', n: '200', label: 'new sounds' },
      { game: 'duel', n: '4', label: 'pieces of music' },
      { game: 'duel', n: '1', label: 'bot to play' },
    ],
    items: [
      { game: 'duel', kind: 'feature', title: 'Play against a bot', text: 'The host adds a bot in the lobby’s empty seat and plays a whole game against it.' },
      { game: 'duel', kind: 'sound', title: 'The Nile at dusk', text: 'A sound for every tap, take and Wonder, and a piece of music for each big moment.' },
      { game: 'duel', kind: 'sound', title: 'Background music', text: 'Four slow pieces with long rests between, in place of the ambience bed.' },
      { game: 'duel', kind: 'feature', title: 'A Sound panel in the menu', text: 'Sliders for the interface, the game’s sounds and the music, plus vibration.' },
      { game: 'duel', kind: 'fix', title: 'Bot buttons are easier to tap' },
      { game: 'dc', kind: 'sound', title: 'Hero and Super-Villain themes', count: 200, text: 'A theme for every hero and Super-Villain, a ring for each Lantern corps, a bed for each set.' },
      { game: 'dc', kind: 'sound', set: 'War of Light', title: 'War of Light goes comic book', text: 'Punchy drums, brass stabs, vinyl scratches and glitches, with a POW or ZAP for the big hits. The opening and every Lantern ring are new.' },
      { game: 'dc', kind: 'sound', set: 'War of Light', title: 'A riff for every commander', count: 12, text: 'Each commander has its own music when it is called into play.' },
      { game: 'dc', kind: 'sound', set: 'War of Light', title: 'Softer taps, and Play all as one run', text: 'Taps and cards are in the set’s own key, and Play all climbs one run instead of a pile of clicks.' },
      { game: 'dc', kind: 'sound', set: 'War of Light', title: 'Super-Villains get a score', count: 20, text: 'Music for each Super-Villain as it arrives and as it falls, a siren when you are attacked, and a quiet lo-fi beat behind the table.' },
      { game: 'dc', kind: 'feature', title: 'A Sound page in the menu', text: 'Set the volume of the interface, the game’s sounds and the music.' },
      { game: 'app', kind: 'sound', title: 'Sound and vibration in You', text: 'One place to turn sounds and vibration on or off.' },
      { game: 'app', kind: 'fix', title: 'Obeys the iPhone silent switch' },
    ],
  },
  {
    id: 2, date: '2026-11-21', title: '7 Wonders Duel on the Nile',
    lead: 'A new look for the whole game, from the lobby to the victory screen.',
    stats: [
      { game: 'duel', n: '73', label: 'card arts' },
      { game: 'duel', n: '26', label: 'cinematics' },
      { game: 'duel', n: '12', label: 'Wonder posters' },
    ],
    items: [
      { game: 'duel', kind: 'look', title: 'Nile Sunset cards', text: 'A corner badge, painted art and a row of effects on every card.' },
      { game: 'duel', kind: 'look', title: 'A new table', text: 'TABLE, WAR, SCIENCE, CITIES and CARDS tabs, with a painted backdrop for each Age.' },
      { game: 'duel', kind: 'feature', title: 'Every take plays out', text: 'The card lifts, flies to its place and shows what it did.' },
      { game: 'duel', kind: 'look', title: '26 cinematics', count: 26, text: 'One for each Wonder, plus the big moments.' },
      { game: 'duel', kind: 'feature', title: 'Victory screens', text: 'Overrun, Conquest and Science each get their own ending.' },
      { game: 'duel', kind: 'look', title: 'Every Wonder its own poster' },
      { game: 'duel', kind: 'fix', title: 'Fits the smallest phones', text: 'The score screen and the lifted card were squeezed on 375 × 667.' },
    ],
  },
  {
    id: 1, date: '2026-11-17', title: 'Heat: Pedal to the Metal',
    lead: 'A racing game on All games, for 1 to 6 drivers, with bots to fill the grid.',
    stats: [
      { game: 'heat', n: '2', label: 'tracks' },
      { game: 'heat', n: '1–6', label: 'drivers' },
    ],
    items: [
      { game: 'heat', kind: 'game', title: 'Heat is here', text: 'Plan your gears, react to the road, slipstream and race to the podium.' },
      { game: 'heat', kind: 'feature', title: 'Bots fill the grid' },
      { game: 'heat', kind: 'feature', title: 'USA and Great Britain tracks', count: 2, text: 'Drawn from the real boards.' },
      { game: 'heat', kind: 'feature', title: 'The Garage', text: 'Upgrade cards for your car: a quick start, or a three-round draft.' },
      { game: 'heat', kind: 'look', title: 'Cars drive the road', text: 'A following camera, spin-outs and start lights.' },
      { game: 'heat', kind: 'fix', title: 'Small-phone fixes' },
    ],
  },
]
