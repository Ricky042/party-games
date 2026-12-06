// War of Light Balanced (docs/games/dc-wol-balanced.md): War of Light with the balance suite's proven changes laid over it.
// wolBalanced.json holds the changes (a WlPatch, utils/dc/wolPatch.ts); this file only types it. The original set's cards
// (dcWolCards.ts) are never edited.
import data from './wolBalanced.json'

export interface WolBalanced { version: number; name: string; patch: Record<string, unknown>; notes: string[] }
export const WOLB: WolBalanced = data as WolBalanced
