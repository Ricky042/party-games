// Plain data shapes. No game rules live here; the engine is yours.
/** 'none': Justice League Dark's Mystic Ritual, which has no card type. */
export type CardType = 'hero' | 'villain' | 'superPower' | 'equipment' | 'location' | 'starter' | 'weakness' | 'none';

export type HeroId = 'aquaman' | 'batman' | 'cyborg' | 'flash' | 'greenLantern' | 'superman' | 'wonderWoman';

/** What a face needs. ids are camelCase from the card name without "The" (rasAlGhul, utilityBelt). */
export interface CardFaceData {
  id: string;
  name: string;
  type: CardType;
  cost: number;
  /** printed VP; '*' for a card worked out at the end of the game */
  vp: number | string;
  text: string;
  /** Super-Villains are type 'villain' with this flag; they get the ink stack tile. */
  superVillain?: boolean;
  /** The +Power shown on a played mini cover, when known. */
  power?: number;
  // Justice League Dark (final_A/dc-jld/README.md §2)
  /** a Transformed card: dark with a mystic edge at every size; `from` names the card it came from */
  transformed?: boolean;
  from?: string;
  /** a Transform card (it names what it becomes): "✦ Transforms" on its type line */
  transforms?: boolean;
  /** the blue banner: what the card does when Sealed, destroyed or discarded */
  banner?: string;
  /** a Nemesis's level, 1 to 4 */
  level?: number;
  /** a character (a choice of characters shows them as cards) */
  character?: boolean;
  /** added to the Line-Up by a Surge this turn: the row says SURGED */
  surged?: boolean;
  /** a strip across the foot of a tile in the hand: ready to Transform, or a Weakness you can return */
  foot?: { text: string; tone: 'mystic' | 'muted' };
}

export interface ArtLayer { d: string; fill: string; stroke?: string; strokeWidth?: number }

/** One drawing: two ray shades, up to three silhouette layers in a 100 x 100 box, optional sound effect. */
export interface CardArtData { rays: [string, string] | string[]; layers: ArtLayer[]; sfx?: string; sfxColor?: string }

export type Stamp = 'DESTROY' | 'DISCARD' | 'KEEP' | 'GIVE' | 'BOUGHT!' | 'BLOCKED!' | 'DEFEATED!' | string;
