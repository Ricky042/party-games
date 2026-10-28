// Types for design.js (generated from design's route A art by tools/lotr-art/build.mjs). Every function returns SVG markup.

/** The scene kit (art/kit.js): bands, ridges, figures, fire, towers… on a 120 × 100 card window. */
export const K: Record<string, (...args: any[]) => string>
/** Card scenes by scene key (ART_KEY's values): a whole <svg>, 120 × 100, `slice`. */
export const ART: Record<string, string>
/** Landmark scenes by Landmark id: a whole <svg>, 160 × 100. */
export const LMART: Record<string, string>
/** Alliance token pictures by token id (art-v4/alliance-art.js): a whole <svg>, 120 × 100, `slice`. */
export const ALLIANCE_ART: Record<string, string>
/** A card's `art` text → its scene key. */
export const ART_KEY: Record<string, string>

export interface WorldOptions {
  bands?: string[]
  /** the horizon's y */
  hz?: number
  pal?: 'night' | 'deep' | 'dawn' | 'ember'
  seed?: number
  stars?: number
  moon?: [number, number, number] | null
  moonCol?: string
  sun?: [number, number, number, string]
  doom?: [number, number, number, { erupt?: boolean | number; calm?: boolean | number }]
  tower?: [number, number, number, (boolean | number)?]
  beacons?: [number, string, number][]
  clouds?: number
  near?: boolean
  extra?: string
}

/** The world (art/world.js): every backdrop, the map's sea and terrain. All coordinates are the screen's own px. */
export const W: {
  PAL: Record<string, Record<string, string>>
  beacon: (x: number, y: number, lit: 'y' | 'o' | '' | null, size?: number) => string
  doom: (x: number, base: number, h: number, o?: { erupt?: boolean | number; calm?: boolean | number }) => string
  tower: (...args: any[]) => string
  riders: (x: number, y: number, n: number, h: number, col: string) => string
  /** a whole backdrop: an absolutely placed <svg> w × h */
  world: (w: number, h: number, o: WorldOptions) => string
  mapTerrain: (id: string) => string
  mapSea: () => string
}
