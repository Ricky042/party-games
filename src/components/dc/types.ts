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
}

export interface ArtLayer { d: string; fill: string; stroke?: string; strokeWidth?: number }

/** One drawing: two ray shades, up to three silhouette layers in a 100 x 100 box, optional sound effect. */
export interface CardArtData { rays: [string, string] | string[]; layers: ArtLayer[]; sfx?: string; sfxColor?: string }

export type Stamp = 'DESTROY' | 'DISCARD' | 'KEEP' | 'GIVE' | 'BOUGHT!' | 'BLOCKED!' | 'DEFEATED!' | string;
