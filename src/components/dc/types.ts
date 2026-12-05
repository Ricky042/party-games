// Plain data shapes. No game rules live here; the engine is yours.
/** 'none': Justice League Dark's Mystic Ritual, which has no card type. */
export type CardType = 'hero' | 'villain' | 'superPower' | 'equipment' | 'location' | 'starter' | 'weakness' | 'none';

export type HeroId = 'aquaman' | 'batman' | 'cyborg' | 'flash' | 'greenLantern' | 'superman' | 'wonderWoman' | 'bnAtom' | 'bnHawkman' | 'bnStarSapphire' | 'bnBlackRacer' | 'bnNightwing' | 'bnBlackCanary';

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
  /** extra words on the type line */
  tags?: string;
  /** a strip across the foot of a tile in the hand: ready to Transform, or a Weakness you can return */
  foot?: { text: string; tone: 'mystic' | 'muted' | 'gold' | 'passive' };
  /** Blackest Night: its owner's Threshold line when it isn't 7 (THRESHOLD 5), and on (gold, ✓) on your own hand's
   *  tiles while your Threshold is on */
  threshold?: { line?: number; on?: boolean; /** it has just come on: the tag turns gold after this many ms (SPEC §5) */ flash?: number };
  /** Blackest Night: one of a two-sided card's sides (a fallen hero's front, or its Black Lantern side), the other
   *  side's id and name */
  bl?: { side: 'front' | 'back'; other: string; otherName: string };
  /** Blackest Night's revised base set: this card's text isn't as printed (the REVISED mark); `printed` is the
   *  printed text, for the card view's REVISED | PRINTED switch; `rise` when the revision gave it Rise */
  revised?: { printed: string; rise?: boolean };
  /** War of Light: the card's Corps (option A, wlLook.ts); 'none' for a card with no Corps in a War of Light game
   *  (Punch, Vulnerability, Weakness, the Lantern Charge), drawn as the plain cream card */
  corps?: 'yellow' | 'black' | 'red' | 'white' | 'blue' | 'violet' | 'orange' | 'indigo' | 'green' | 'wardens' | 'runners' | 'embers' | 'ledgers' | 'none';
  /** Saltroad: a pair card's second House (its name bar is split between the two) */
  corps2?: 'wardens' | 'runners' | 'embers' | 'ledgers';
  /** War of Light: a commander's card (its text box takes the commander tint); Saltroad: a Master's Boon */
  commander?: boolean;
  /** the full card's header line in place of its type line (Saltroad: the Master's House and Vow, "WARDENS · VOW 2 / 4") */
  head?: string;
  /** War of Light, on your own hand's tiles during your turn: this turn's Mill count and whether Delirium is on, so a
   *  met tag turns gold with ✓ (README_ROUND_W.md W2); `tithe`: what your Crypt's cards cost in all (#310) */
  wlMet?: { mill: number; delirium: number; tithe: number };
}

export interface ArtLayer { d: string; fill: string; stroke?: string; strokeWidth?: number }

/** One drawing: two ray shades, up to three silhouette layers in a 100 x 100 box, optional sound effect. */
export interface CardArtData { rays: [string, string] | string[]; layers: ArtLayer[]; sfx?: string; sfxColor?: string }

export type Stamp = 'DESTROY' | 'DISCARD' | 'KEEP' | 'GIVE' | 'BOUGHT!' | 'BLOCKED!' | 'DEFEATED!' | string;
